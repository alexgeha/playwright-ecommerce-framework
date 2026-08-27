import { test, expect, APIRequestContext } from '@playwright/test';
import {
  buildBooking,
  BookingPayload,
  BookingResponse,
  PRICE_BOUNDARIES,
} from '../../src/data/bookings';

/**
 * API coverage using Playwright's built-in request context — no browser is
 * launched for these, which is why they run as their own project.
 *
 * The emphasis is the same as the UI suite: not "does the happy path return
 * 200", but whether the service enforces its own rules when the request is
 * unauthenticated, malformed, or at a boundary.
 */

const ADMIN_CREDENTIALS = {
  username: process.env.BOOKER_USER ?? 'admin',
  password: process.env.BOOKER_PASS ?? 'password123',
};

async function getAuthToken(request: APIRequestContext): Promise<string> {
  const response = await request.post('/auth', { data: ADMIN_CREDENTIALS });
  expect(response.status(), 'auth endpoint should return 200').toBe(200);

  const body = await response.json();
  expect(body.token, 'auth response should carry a token').toBeTruthy();
  return body.token as string;
}

async function createBooking(
  request: APIRequestContext,
  payload: BookingPayload,
): Promise<BookingResponse> {
  const response = await request.post('/booking', { data: payload });
  expect(response.status()).toBe(200);
  return (await response.json()) as BookingResponse;
}

test.describe('Booking API - lifecycle', () => {
  let token: string;

  test.beforeAll(async ({ playwright, baseURL }) => {
    // A worker-scoped context so the token is fetched once, not per test.
    const context = await playwright.request.newContext({ baseURL });
    token = await getAuthToken(context);
    await context.dispose();
  });

  test('a created booking is returned unchanged when read back', async ({ request }) => {
    const payload = buildBooking();
    const created = await createBooking(request, payload);

    expect(created.bookingid).toBeGreaterThan(0);
    // The service must echo what it stored, not a normalised variant of it.
    expect(created.booking).toMatchObject(payload);

    const read = await request.get(`/booking/${created.bookingid}`);
    expect(read.status()).toBe(200);
    expect(await read.json()).toMatchObject(payload);
  });

  test('an update is persisted and reflected on the next read', async ({ request }) => {
    const created = await createBooking(request, buildBooking());
    const updated = buildBooking({ firstname: 'Updated', totalprice: 275, depositpaid: false });

    const response = await request.put(`/booking/${created.bookingid}`, {
      headers: { Cookie: `token=${token}` },
      data: updated,
    });
    expect(response.status()).toBe(200);

    const read = await request.get(`/booking/${created.bookingid}`);
    expect(await read.json()).toMatchObject(updated);
  });

  test('a partial update changes only the supplied field', async ({ request }) => {
    const original = buildBooking();
    const created = await createBooking(request, original);

    const response = await request.patch(`/booking/${created.bookingid}`, {
      headers: { Cookie: `token=${token}` },
      data: { firstname: 'Patched' },
    });
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.firstname).toBe('Patched');
    // Untouched fields must survive the patch.
    expect(body.lastname).toBe(original.lastname);
    expect(body.totalprice).toBe(original.totalprice);
  });

  test('a deleted booking is no longer retrievable', async ({ request }) => {
    const created = await createBooking(request, buildBooking());

    const deletion = await request.delete(`/booking/${created.bookingid}`, {
      headers: { Cookie: `token=${token}` },
    });
    expect([200, 201]).toContain(deletion.status());

    const read = await request.get(`/booking/${created.bookingid}`);
    expect(read.status(), 'deleted booking should return 404').toBe(404);
  });
});

test.describe('Booking API - authorisation', () => {
  test('an update without a token is rejected', async ({ request }) => {
    const created = await createBooking(request, buildBooking());

    const response = await request.put(`/booking/${created.bookingid}`, {
      data: buildBooking({ firstname: 'Unauthorised' }),
    });
    expect(response.status(), 'unauthenticated update must not succeed').toBe(403);
  });

  test('a delete without a token is rejected', async ({ request }) => {
    const created = await createBooking(request, buildBooking());

    const response = await request.delete(`/booking/${created.bookingid}`);
    expect(response.status()).toBe(403);
  });

  test('an invalid token is rejected', async ({ request }) => {
    const created = await createBooking(request, buildBooking());

    const response = await request.put(`/booking/${created.bookingid}`, {
      headers: { Cookie: 'token=not-a-real-token' },
      data: buildBooking(),
    });
    expect(response.status()).toBe(403);
  });

  test('bad credentials do not yield a token', async ({ request }) => {
    const response = await request.post('/auth', {
      data: { username: 'admin', password: 'wrong-password' },
    });

    const body = await response.json();
    expect(body.token).toBeUndefined();
    expect(body.reason).toBeTruthy();
  });
});

test.describe('Booking API - boundaries and error handling', () => {
  for (const boundary of PRICE_BOUNDARIES) {
    test(`totalprice boundary is stored accurately: ${boundary.title}`, async ({ request }) => {
      const payload = buildBooking({ totalprice: boundary.totalprice });
      const created = await createBooking(request, payload);

      expect(created.booking.totalprice).toBe(boundary.totalprice);
    });
  }

  test('requesting a non-existent booking returns 404', async ({ request }) => {
    const response = await request.get('/booking/99999999');
    expect(response.status()).toBe(404);
  });

  test('a payload missing required fields is refused', async ({ request }) => {
    const response = await request.post('/booking', {
      data: { firstname: 'Incomplete' },
    });

    // The service must not accept a booking it cannot price or schedule.
    expect(response.status(), 'incomplete payload should not be created').not.toBe(200);
  });

  test('the booking list is returned as an array of ids', async ({ request }) => {
    const response = await request.get('/booking');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(Array.isArray(body)).toBe(true);
    if (body.length > 0) {
      expect(body[0]).toHaveProperty('bookingid');
    }
  });

  test('the health endpoint reports the service is up', async ({ request }) => {
    const response = await request.get('/ping');
    expect(response.status()).toBe(201);
  });
});

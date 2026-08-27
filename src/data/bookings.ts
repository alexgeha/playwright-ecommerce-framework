/** Payload shapes for the restful-booker API under test. */
export interface BookingDates {
  checkin: string;
  checkout: string;
}

export interface BookingPayload {
  /**
   * Index signature is required by expect().toMatchObject(), which accepts
   * Record<string, unknown>. Without it the payload type is rejected at the
   * assertion call site.
   */
  [key: string]: unknown;
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds?: string;
}

export interface BookingResponse {
  bookingid: number;
  booking: BookingPayload;
}

export function buildBooking(overrides: Partial<BookingPayload> = {}): BookingPayload {
  return {
    firstname: 'Alex',
    lastname: `Test${Date.now()}`,
    totalprice: 150,
    depositpaid: true,
    bookingdates: { checkin: '2026-01-10', checkout: '2026-01-15' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}

/** Boundary values for the totalprice field. */
export const PRICE_BOUNDARIES = [
  { title: 'zero price', totalprice: 0 },
  { title: 'single unit price', totalprice: 1 },
  { title: 'large price', totalprice: 999_999 },
] as const;

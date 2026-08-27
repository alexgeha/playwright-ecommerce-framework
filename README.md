# Playwright Test Framework — UI, Checkout Calculations & REST API

![E2E Tests](https://github.com/alexgeha/playwright-ecommerce-framework/actions/workflows/e2e.yml/badge.svg)

A TypeScript test framework built with Playwright, covering a public e-commerce
storefront ([SauceDemo](https://www.saucedemo.com)) and a public REST API
([restful-booker](https://restful-booker.herokuapp.com)).

The emphasis is not test count. It is the structure a suite needs to stay
maintainable, and the kind of coverage that finds defects the happy path does
not: boundary values, reversed actions, authorisation gaps, and calculation
logic that has to be reconciled rather than eyeballed.

**51 tests** — 36 UI, 15 API — running across Chromium, Firefox, WebKit and a
mobile viewport in CI.

---

## Running it

```bash
npm ci
npx playwright install --with-deps

npm test              # everything
npm run test:ui       # browser tests only
npm run test:api      # API tests only (no browser launched)
npm run test:calc     # the checkout calculation suite
npm run test:headed   # watch it run
npm run report        # open the last HTML report
```

Type checking runs independently of the tests:

```bash
npm run typecheck
```

---

## Structure

```
src/
  pages/       Page objects — one per screen, exposing intent not selectors
  fixtures/    Custom Playwright fixtures (page object injection, auth setup)
  data/        Test data and scenario tables, kept out of the specs
tests/
  ui/          Browser tests
  api/         HTTP tests using Playwright's request context
.github/
  workflows/   CI pipeline
```

### Page Object Model

Every screen is a class exposing behaviour (`addToCart`, `orderSummary`,
`proceedToCheckout`) rather than locators. Specs never contain a selector, so
a markup change is a one-file fix instead of a search across the suite.

`BasePage` holds what genuinely is shared — the persistent header, cart badge
and sign-out — rather than being a dumping ground for helpers.

One detail worth noting: `cartCount()` handles the badge being *absent* when
the cart is empty, not showing zero. A naive `textContent` read would throw
rather than return 0, and that distinction is exactly the sort of thing that
makes a suite flaky.

### Fixtures

Page objects are injected, so a spec declares only what it uses:

```ts
test('cart lists what was added', async ({ loggedIn, cartPage }) => { ... });
```

The `loggedIn` fixture signs in and hands back an inventory page in a known
state. Authentication is a precondition of most tests, not the subject of
them, so it belongs in setup. Its teardown clears session storage — the
storefront persists the cart there, so a test that leaves items behind would
contaminate the next test running in the same worker.

### Data-driven tests

Scenario tables live in `src/data/` and generate one test per row, so a
failure points at the specific input that broke rather than at a loop
iteration:

```ts
for (const scenario of CHECKOUT_SCENARIOS) {
  test(`totals are consistent: ${scenario.title}`, async ({ ... }) => { ... });
}
```

---

## What the tests actually cover

### Checkout calculations — `tests/ui/checkout-calculations.spec.ts`

The main event. A storefront's expensive defects are rarely "the button does
not work"; they are a subtotal that is right, a tax figure that is right, and
a total that does not equal their sum. That is invisible in the interface and
only surfaces by reconciling the displayed figures against an independently
calculated expectation.

Each scenario asserts four things separately, so a failure identifies *which*
figure is wrong:

1. Subtotal matches the sum of catalogue prices
2. Tax equals the subtotal at the published 8% rate, rounded to two places
3. Total equals subtotal + tax
4. The three displayed figures reconcile with each other, independent of (1–3)

The scenarios are chosen for rounding behaviour rather than catalogue
coverage — each produces a different third decimal in the tax calculation,
which is where currency rounding defects surface:

| Subtotal | Tax before rounding | Behaviour |
|---|---|---|
| $7.99 | 0.6392 | rounds down |
| $9.99 | 0.7992 | rounds up across a tenth boundary |
| $29.99 | 2.3992 | rounds up across a tenth boundary |
| $129.94 | 10.3952 | rounds up, multi-item aggregate |

`roundCurrency()` implements half-up rounding explicitly rather than using
`toFixed()`, which rounds on the underlying binary representation and takes
`1.005` *down*. A financial assertion should not inherit that silently.

Also covered: adding then removing an item leaves no residue in the total,
required-field validation on the customer information step, over-length input
degrading safely, and a completed order emptying the cart.

### Authentication — `tests/ui/login.spec.ts`

Valid sign-in, a server-side disabled account, six data-driven negative cases
(unknown user, wrong password, empty fields, untrimmed whitespace), direct URL
access without a session, and sign-out followed by a back-navigation attempt —
because ending a session should not be undoable with the browser button.

### Cart — `tests/ui/cart.spec.ts`

Badge absence versus zero, add/remove round trips, state surviving navigation,
and the full catalogue held at once.

One test documents a **defect rather than the intended behaviour**: the
storefront allows an empty cart through to checkout. The assertion records
what the application does today, with a comment explaining why. If it is ever
fixed, the test fails and the expectation gets updated deliberately — which is
the point. A known defect that no test covers is a defect that regresses
silently.

### Sorting — `tests/ui/inventory-sorting.spec.ts`

The four sort orders, plus two cross-feature checks: re-sorting must not drop
or duplicate items (sorting is presentation, not mutation), and sorting must
preserve cart state across the re-render. Most of the harder defects in any
application sit where two individually correct features meet.

### API — `tests/api/booking.spec.ts`

Full CRUD lifecycle with read-back verification (the service must return what
it stored, not a normalised variant), partial updates leaving untouched fields
intact, and deletion confirmed by a subsequent 404.

Authorisation is tested as its own concern: update and delete without a token,
with an invalid token, and an auth request with bad credentials — all must be
refused. An endpoint that works when authenticated tells you nothing about
whether it is protected.

Boundary values on `totalprice` (zero, single unit, large), non-existent
resources, and incomplete payloads round it out.

---

## CI

`.github/workflows/e2e.yml` runs on push, pull request, nightly schedule, and
manual dispatch.

- The **API suite** runs as its own job and skips the browser download entirely
- The **UI suite** runs as a matrix across Chromium, Firefox and WebKit with
  `fail-fast: false`, so one browser failing does not hide the others
- HTML reports upload as artifacts on every run; traces upload only on failure
- `npm run typecheck` gates the build before any test executes

The nightly schedule matters for a suite pointed at a third-party site: it
catches breakage caused by the site changing under us rather than by a commit,
which is a different problem with a different fix.

Diagnostics follow the same principle — `trace: 'on-first-retry'`, screenshots
and video only on failure. Capturing everything on every run produces
artifacts nobody reads and slows the pipeline.

Retries are set to 2 on CI and **0 locally**: a flaky test should be visible
while you are working on it, not smoothed over.

---

## Notes

- The API suite targets a free public instance that is occasionally slow or
  briefly unavailable. Failures there are environmental, not framework bugs —
  which is precisely why the nightly run exists to distinguish the two.
- Credentials for both targets are public demo credentials, published by the
  sites themselves for testing purposes. They are read from environment
  variables with defaults, so nothing real would ever need to be committed.

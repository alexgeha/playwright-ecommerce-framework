import { test, expect } from '../../src/fixtures/test-fixtures';
import {
  PRODUCTS,
  CHECKOUT_SCENARIOS,
  TAX_RATE,
  expectedTax,
  expectedTotal,
  roundCurrency,
} from '../../src/data/products';

/**
 * Checkout calculation coverage.
 *
 * The interesting defects in a storefront are rarely "the button does not
 * work" — they are a subtotal that is right, a tax figure that is right, and
 * a total that does not equal their sum. Those are invisible in the interface
 * and only surface by reconciling the displayed figures against an
 * independently calculated expectation, which is what these tests do.
 */
test.describe('Checkout calculations', () => {
  for (const scenario of CHECKOUT_SCENARIOS) {
    test(`subtotal, tax and total are consistent: ${scenario.title}`, async ({
      loggedIn,
      cartPage,
      checkoutPage,
    }) => {
      const names = scenario.items.map((key) => PRODUCTS[key].name);
      await loggedIn.addAllToCart(names);
      await loggedIn.openCart();
      await cartPage.proceedToCheckout();
      await checkoutPage.fillCustomerInformation('Alex', 'Geha', '1200');

      const summary = await checkoutPage.orderSummary();

      // 1. The subtotal matches the sum of the catalogue prices.
      expect(summary.subtotal, 'item subtotal').toBe(scenario.expectedSubtotal);

      // 2. Tax is the subtotal at the published rate, rounded to two places.
      expect(summary.tax, `tax at ${TAX_RATE * 100}%`).toBe(
        expectedTax(scenario.expectedSubtotal),
      );

      // 3. The total equals subtotal + tax. Asserted separately from (2) so a
      //    failure identifies which of the two figures is wrong.
      expect(summary.total, 'order total').toBe(expectedTotal(scenario.expectedSubtotal));

      // 4. Internal consistency of the three displayed figures, independent of
      //    the expected values above. This catches the case where every figure
      //    is individually plausible but they do not reconcile with each other.
      expect(roundCurrency(summary.subtotal + summary.tax), 'displayed figures reconcile').toBe(
        summary.total,
      );
    });
  }

  test('the subtotal equals the sum of the line items shown in the cart', async ({
    loggedIn,
    cartPage,
    checkoutPage,
  }) => {
    const items = [PRODUCTS.backpack, PRODUCTS.boltTShirt, PRODUCTS.bikeLight];
    await loggedIn.addAllToCart(items.map((i) => i.name));
    await loggedIn.openCart();
    await cartPage.proceedToCheckout();
    await checkoutPage.fillCustomerInformation('Alex', 'Geha', '1200');

    const summed = roundCurrency(items.reduce((acc, item) => acc + item.price, 0));
    const summary = await checkoutPage.orderSummary();

    expect(summary.subtotal).toBe(summed);
  });

  test('adding then removing an item leaves the total unchanged', async ({
    loggedIn,
    cartPage,
    checkoutPage,
  }) => {
    /* A reversed action must not leave residue in the calculation — the
       classic symptom is a phantom line still counted in the subtotal. */
    await loggedIn.addToCart(PRODUCTS.backpack.name);
    await loggedIn.addToCart(PRODUCTS.fleeceJacket.name);
    await loggedIn.removeFromCart(PRODUCTS.fleeceJacket.name);

    await loggedIn.openCart();
    await cartPage.proceedToCheckout();
    await checkoutPage.fillCustomerInformation('Alex', 'Geha', '1200');

    const summary = await checkoutPage.orderSummary();
    expect(summary.subtotal).toBe(PRODUCTS.backpack.price);
    expect(summary.total).toBe(expectedTotal(PRODUCTS.backpack.price));
  });

  test('a completed order empties the cart', async ({ loggedIn, cartPage, checkoutPage }) => {
    await loggedIn.addToCart(PRODUCTS.onesie.name);
    await loggedIn.openCart();
    await cartPage.proceedToCheckout();
    await checkoutPage.fillCustomerInformation('Alex', 'Geha', '1200');
    await checkoutPage.finish();
    await checkoutPage.expectOrderComplete();
  });
});

test.describe('Checkout form validation', () => {
  const REQUIRED_FIELD_CASES = [
    { title: 'first name missing', first: '', last: 'Geha', postal: '1200', error: /First Name is required/i },
    { title: 'last name missing', first: 'Alex', last: '', postal: '1200', error: /Last Name is required/i },
    { title: 'postal code missing', first: 'Alex', last: 'Geha', postal: '', error: /Postal Code is required/i },
    { title: 'all fields missing', first: '', last: '', postal: '', error: /First Name is required/i },
  ];

  for (const testCase of REQUIRED_FIELD_CASES) {
    test(`customer information is rejected: ${testCase.title}`, async ({
      loggedIn,
      cartPage,
      checkoutPage,
    }) => {
      await loggedIn.addToCart(PRODUCTS.backpack.name);
      await loggedIn.openCart();
      await cartPage.proceedToCheckout();
      await checkoutPage.fillCustomerInformation(testCase.first, testCase.last, testCase.postal);
      await checkoutPage.expectStepOneError(testCase.error);
    });
  }

  test('an over-length name is accepted without breaking the summary', async ({
    loggedIn,
    cartPage,
    checkoutPage,
  }) => {
    // Boundary input: fields with no documented maximum still need to degrade safely.
    await loggedIn.addToCart(PRODUCTS.bikeLight.name);
    await loggedIn.openCart();
    await cartPage.proceedToCheckout();
    await checkoutPage.fillCustomerInformation('A'.repeat(256), 'B'.repeat(256), '9'.repeat(64));

    const summary = await checkoutPage.orderSummary();
    expect(summary.total).toBe(expectedTotal(PRODUCTS.bikeLight.price));
  });
});

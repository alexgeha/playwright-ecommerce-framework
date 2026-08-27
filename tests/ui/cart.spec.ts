import { test, expect } from '../../src/fixtures/test-fixtures';
import { PRODUCTS } from '../../src/data/products';

test.describe('Cart behaviour', () => {
  test('the badge is absent until the first item is added', async ({ loggedIn }) => {
    expect(await loggedIn.cartCount()).toBe(0);
    await expect(loggedIn.cartBadge).toHaveCount(0);
  });

  test('adding and removing an item returns the cart to empty', async ({ loggedIn }) => {
    await loggedIn.addToCart(PRODUCTS.backpack.name);
    expect(await loggedIn.cartCount()).toBe(1);

    await loggedIn.removeFromCart(PRODUCTS.backpack.name);
    expect(await loggedIn.cartCount()).toBe(0);
  });

  test('the cart lists exactly the items that were added', async ({ loggedIn, cartPage }) => {
    const expected = [PRODUCTS.backpack.name, PRODUCTS.onesie.name];
    await loggedIn.addAllToCart(expected);
    await loggedIn.openCart();

    expect(await cartPage.itemCount()).toBe(2);
    expect(await cartPage.itemNames()).toEqual(expect.arrayContaining(expected));
  });

  test('cart contents survive navigating away and back', async ({ loggedIn, cartPage }) => {
    await loggedIn.addToCart(PRODUCTS.fleeceJacket.name);
    await loggedIn.openCart();
    await cartPage.continueShoppingButton.click();
    await loggedIn.expectLoaded();

    // State is held in session storage; the badge must reflect it after a round trip.
    expect(await loggedIn.cartCount()).toBe(1);
    await expect(loggedIn.removeButton(PRODUCTS.fleeceJacket.name)).toBeVisible();
  });

  test('every catalogue item can be held in the cart at once', async ({ loggedIn, cartPage }) => {
    const all = Object.values(PRODUCTS).map((p) => p.name);
    await loggedIn.addAllToCart(all);
    expect(await loggedIn.cartCount()).toBe(all.length);

    await loggedIn.openCart();
    expect(await cartPage.itemCount()).toBe(all.length);
  });

  test('checkout is reachable with an empty cart - documented as a defect', async ({ loggedIn, cartPage, checkoutPage }) => {
    await loggedIn.openCart();
    expect(await cartPage.itemCount()).toBe(0);

    /* The storefront allows an empty cart through to the customer-information
       step. This assertion records the behaviour as it stands rather than the
       behaviour that ought to exist; if the application is fixed to block it,
       this test fails and the expectation is updated deliberately. */
    await cartPage.proceedToCheckout();
    await expect(checkoutPage.firstNameInput).toBeVisible();
  });
});

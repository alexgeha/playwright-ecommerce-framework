import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { InventoryPage } from '../pages/InventoryPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { USERS } from '../data/users';

/**
 * Page objects are injected as fixtures rather than constructed in every
 * spec, so a spec declares only what it uses and no test carries setup code
 * that belongs to the framework.
 *
 * `loggedIn` performs the sign-in once per test and hands back an inventory
 * page already in a known state — authentication is a precondition of most
 * tests, not the thing under test, so it should not be repeated by hand.
 */
interface Fixtures {
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  loggedIn: InventoryPage;
}

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  inventoryPage: async ({ page }, use) => {
    await use(new InventoryPage(page));
  },

  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },

  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },

  loggedIn: async ({ loginPage, inventoryPage }, use) => {
    await loginPage.goto();
    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await inventoryPage.expectLoaded();

    await use(inventoryPage);

    // Teardown: the storefront persists the cart in session storage, so a
    // test that leaves items behind would contaminate the next one running
    // in the same worker.
    await inventoryPage.page.evaluate(() => window.sessionStorage.clear());
  },
});

export { expect };

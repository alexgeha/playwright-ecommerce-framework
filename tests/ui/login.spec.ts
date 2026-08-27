import { test, expect } from '../../src/fixtures/test-fixtures';
import { USERS, INVALID_LOGINS } from '../../src/data/users';

test.describe('Authentication', () => {
  test('valid credentials sign the user into the storefront', async ({ loginPage, inventoryPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await inventoryPage.expectLoaded();
    await expect(inventoryPage.items).toHaveCount(6);
  });

  test('a disabled account is refused with an explanatory message', async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.lockedOut.username, USERS.lockedOut.password);
    await loginPage.expectLoginFailed(/locked out/i);
  });

  /* Data-driven negative cases — one generated test per row keeps a failure
     pointed at the specific input that broke, rather than at a loop. */
  for (const scenario of INVALID_LOGINS) {
    test(`login is rejected: ${scenario.title}`, async ({ loginPage }) => {
      await loginPage.goto();
      await loginPage.login(scenario.username, scenario.password);
      await loginPage.expectLoginFailed(scenario.expectedError);
    });
  }

  test('the inventory page cannot be reached without a session', async ({ page, loginPage }) => {
    await page.goto('/inventory.html');
    await expect(loginPage.errorMessage).toBeVisible();
    await expect(page).not.toHaveURL(/inventory\.html/);
  });

  test('signing out ends the session and returns to the login screen', async ({ loggedIn, page, loginPage }) => {
    await loggedIn.logout();
    await expect(loginPage.loginButton).toBeVisible();

    // Going back must not restore an authenticated view.
    await page.goBack();
    await expect(page).not.toHaveURL(/inventory\.html/);
  });
});

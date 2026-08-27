import { Page, Locator, expect } from '@playwright/test';

/**
 * Shared behaviour for every storefront page: the persistent header
 * (cart badge, burger menu) and common navigation helpers.
 *
 * Page objects expose intent ("open the cart", "how many items are in it")
 * rather than selectors, so a markup change is fixed in one file instead of
 * across every spec that touches it.
 */
export abstract class BasePage {
  readonly page: Page;
  readonly cartLink: Locator;
  readonly cartBadge: Locator;
  readonly burgerMenuButton: Locator;
  readonly logoutLink: Locator;

  protected constructor(page: Page) {
    this.page = page;
    this.cartLink = page.locator('.shopping_cart_link');
    this.cartBadge = page.locator('.shopping_cart_badge');
    this.burgerMenuButton = page.getByRole('button', { name: 'Open Menu' });
    this.logoutLink = page.locator('#logout_sidebar_link');
  }

  /**
   * Number of items shown on the cart badge. The badge element is absent
   * (not zero) when the cart is empty, which is why this is not a simple
   * textContent read.
   */
  async cartCount(): Promise<number> {
    if ((await this.cartBadge.count()) === 0) return 0;
    const text = (await this.cartBadge.textContent())?.trim() ?? '0';
    return Number.parseInt(text, 10);
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
    await expect(this.page).toHaveURL(/cart\.html/);
  }

  async logout(): Promise<void> {
    await this.burgerMenuButton.click();
    await this.logoutLink.click();
    await expect(this.page).toHaveURL(/saucedemo\.com\/?$/);
  }
}

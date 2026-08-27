import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export type SortOption = 'az' | 'za' | 'lohi' | 'hilo';

export class InventoryPage extends BasePage {
  readonly items: Locator;
  readonly itemNames: Locator;
  readonly itemPrices: Locator;
  readonly sortDropdown: Locator;

  constructor(page: Page) {
    super(page);
    this.items = page.locator('.inventory_item');
    this.itemNames = page.locator('.inventory_item_name');
    this.itemPrices = page.locator('.inventory_item_price');
    // Note: the CSS class is product_sort_container (underscores) but the
    // data-test attribute is product-sort-container (hyphens). Easy to conflate.
    this.sortDropdown = page.locator('[data-test="product-sort-container"]');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/inventory\.html/);
    await expect(this.items.first()).toBeVisible();
  }

  /**
   * Converts a product name into the data-test id SauceDemo uses for its buttons.
   *
   * SauceDemo only lowercases the name and turns whitespace runs into hyphens —
   * punctuation is preserved verbatim, e.g.
   *   "Test.allTheThings() T-Shirt (Red)" → "test.allthethings()-t-shirt-(red)"
   * Stripping dots or parentheses here would silently break that item alone.
   */
  private slug(productName: string): string {
    return productName.toLowerCase().replace(/\s+/g, '-');
  }

  addToCartButton(productName: string): Locator {
    return this.page.locator(`[data-test="add-to-cart-${this.slug(productName)}"]`);
  }

  removeButton(productName: string): Locator {
    return this.page.locator(`[data-test="remove-${this.slug(productName)}"]`);
  }

  async addToCart(productName: string): Promise<void> {
    await this.addToCartButton(productName).click();
    // The button must flip to Remove — proof the state change registered.
    await expect(this.removeButton(productName)).toBeVisible();
  }

  async removeFromCart(productName: string): Promise<void> {
    await this.removeButton(productName).click();
    await expect(this.addToCartButton(productName)).toBeVisible();
  }

  async addAllToCart(productNames: string[]): Promise<void> {
    for (const name of productNames) {
      await this.addToCart(name);
    }
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.sortDropdown.selectOption(option);
  }

  async displayedNames(): Promise<string[]> {
    return (await this.itemNames.allTextContents()).map((t) => t.trim());
  }

  /** Prices as numbers, stripped of the currency symbol, in display order. */
  async displayedPrices(): Promise<number[]> {
    const raw = await this.itemPrices.allTextContents();
    return raw.map((t) => Number.parseFloat(t.replace('$', '').trim()));
  }
}

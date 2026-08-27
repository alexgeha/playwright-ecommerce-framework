import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface OrderSummary {
  subtotal: number;
  tax: number;
  total: number;
}

export class CheckoutPage extends BasePage {
  // Step one — customer information
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly postalCodeInput: Locator;
  readonly continueButton: Locator;
  readonly errorMessage: Locator;

  // Step two — order summary
  readonly subtotalLabel: Locator;
  readonly taxLabel: Locator;
  readonly totalLabel: Locator;
  readonly finishButton: Locator;

  // Confirmation
  readonly completeHeader: Locator;

  constructor(page: Page) {
    super(page);
    this.firstNameInput = page.locator('[data-test="firstName"]');
    this.lastNameInput = page.locator('[data-test="lastName"]');
    this.postalCodeInput = page.locator('[data-test="postalCode"]');
    this.continueButton = page.locator('[data-test="continue"]');
    this.errorMessage = page.locator('[data-test="error"]');

    this.subtotalLabel = page.locator('.summary_subtotal_label');
    this.taxLabel = page.locator('.summary_tax_label');
    this.totalLabel = page.locator('.summary_total_label');
    this.finishButton = page.locator('[data-test="finish"]');

    this.completeHeader = page.locator('.complete-header');
  }

  async fillCustomerInformation(
    firstName: string,
    lastName: string,
    postalCode: string,
  ): Promise<void> {
    await this.firstNameInput.fill(firstName);
    await this.lastNameInput.fill(lastName);
    await this.postalCodeInput.fill(postalCode);
    await this.continueButton.click();
  }

  async expectStepOneError(expected: string | RegExp): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
    await expect(this.errorMessage).toContainText(expected);
    await expect(this.page).toHaveURL(/checkout-step-one\.html/);
  }

  /** Pulls a currency figure out of a label such as "Item total: $29.99". */
  private static parseCurrency(text: string | null): number {
    const match = text?.match(/\$\s*([\d,]+\.\d{2})/);
    if (!match) {
      throw new Error(`No currency value found in summary label: "${text}"`);
    }
    return Number.parseFloat(match[1].replace(/,/g, ''));
  }

  /**
   * The three figures the order summary claims. Every calculation assertion
   * in the suite is made against this, not against scraped strings, so the
   * parsing rule lives in exactly one place.
   */
  async orderSummary(): Promise<OrderSummary> {
    await expect(this.totalLabel).toBeVisible();
    return {
      subtotal: CheckoutPage.parseCurrency(await this.subtotalLabel.textContent()),
      tax: CheckoutPage.parseCurrency(await this.taxLabel.textContent()),
      total: CheckoutPage.parseCurrency(await this.totalLabel.textContent()),
    };
  }

  async finish(): Promise<void> {
    await this.finishButton.click();
    await expect(this.page).toHaveURL(/checkout-complete\.html/);
  }

  async expectOrderComplete(): Promise<void> {
    await expect(this.completeHeader).toHaveText(/Thank you for your order/i);
    // The cart must be emptied by a completed order.
    expect(await this.cartCount()).toBe(0);
  }
}

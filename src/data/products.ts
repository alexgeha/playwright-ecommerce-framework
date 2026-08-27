/**
 * Catalogue prices, held as data rather than hard-coded in specs so the
 * calculation scenarios below can be expressed as a table.
 */
export const PRODUCTS = {
  backpack: { name: 'Sauce Labs Backpack', price: 29.99 },
  bikeLight: { name: 'Sauce Labs Bike Light', price: 9.99 },
  boltTShirt: { name: 'Sauce Labs Bolt T-Shirt', price: 15.99 },
  fleeceJacket: { name: 'Sauce Labs Fleece Jacket', price: 49.99 },
  onesie: { name: 'Sauce Labs Onesie', price: 7.99 },
  redTShirt: { name: 'Test.allTheThings() T-Shirt (Red)', price: 15.99 },
} as const;

export type ProductKey = keyof typeof PRODUCTS;

/** The storefront applies a flat 8% sales tax to the item subtotal. */
export const TAX_RATE = 0.08;

/**
 * Currency rounding: half-up to two decimal places.
 *
 * Written explicitly rather than relying on toFixed, because toFixed uses
 * the underlying binary representation and rounds 1.005 down. Financial
 * assertions should not inherit that behaviour silently.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function expectedTax(subtotal: number): number {
  return roundCurrency(subtotal * TAX_RATE);
}

export function expectedTotal(subtotal: number): number {
  return roundCurrency(subtotal + expectedTax(subtotal));
}

export interface CheckoutScenario {
  /** Description used as the test title. */
  title: string;
  items: ProductKey[];
  expectedSubtotal: number;
}

/**
 * Data-driven checkout cases.
 *
 * These are chosen for rounding behaviour, not for coverage of the catalogue:
 * each subtotal produces a different third-decimal in the tax calculation,
 * which is where a currency rounding defect surfaces.
 *
 *   7.99  * 0.08 = 0.6392  → rounds down
 *   9.99  * 0.08 = 0.7992  → rounds up across a tenth boundary
 *   29.99 * 0.08 = 2.3992  → rounds up across a tenth boundary
 *   129.94 * 0.08 = 10.3952 → rounds up, multi-item aggregate
 */
export const CHECKOUT_SCENARIOS: CheckoutScenario[] = [
  {
    title: 'single lowest-priced item (tax rounds down)',
    items: ['onesie'],
    expectedSubtotal: 7.99,
  },
  {
    title: 'single item where tax rounds up across a tenth boundary',
    items: ['bikeLight'],
    expectedSubtotal: 9.99,
  },
  {
    title: 'single highest-priced item',
    items: ['fleeceJacket'],
    expectedSubtotal: 49.99,
  },
  {
    title: 'two items with identical prices',
    items: ['boltTShirt', 'redTShirt'],
    expectedSubtotal: 31.98,
  },
  {
    title: 'mixed basket of three items',
    items: ['backpack', 'bikeLight', 'onesie'],
    expectedSubtotal: 47.97,
  },
  {
    title: 'full catalogue — largest aggregate subtotal',
    items: ['backpack', 'bikeLight', 'boltTShirt', 'fleeceJacket', 'onesie', 'redTShirt'],
    expectedSubtotal: 129.94,
  },
];

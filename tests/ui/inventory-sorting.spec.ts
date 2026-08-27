import { test, expect } from '../../src/fixtures/test-fixtures';

test.describe('Catalogue sorting', () => {
  test('price ascending returns a non-decreasing sequence', async ({ loggedIn }) => {
    await loggedIn.sortBy('lohi');
    const prices = await loggedIn.displayedPrices();

    expect(prices.length).toBeGreaterThan(0);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('price descending returns a non-increasing sequence', async ({ loggedIn }) => {
    await loggedIn.sortBy('hilo');
    const prices = await loggedIn.displayedPrices();

    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('name ascending is alphabetical', async ({ loggedIn }) => {
    await loggedIn.sortBy('az');
    const names = await loggedIn.displayedNames();

    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  test('name descending is reverse alphabetical', async ({ loggedIn }) => {
    await loggedIn.sortBy('za');
    const names = await loggedIn.displayedNames();

    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));
  });

  test('re-sorting does not drop or duplicate catalogue items', async ({ loggedIn }) => {
    /* Cross-feature check: sorting is a presentation concern and must not
       mutate the underlying collection. */
    const original = (await loggedIn.displayedNames()).sort();

    for (const option of ['za', 'lohi', 'hilo', 'az'] as const) {
      await loggedIn.sortBy(option);
      const current = (await loggedIn.displayedNames()).sort();
      expect(current, `catalogue integrity after sorting by ${option}`).toEqual(original);
    }
  });

  test('sorting preserves items already in the cart', async ({ loggedIn }) => {
    // Two correct features meeting: cart state must survive a re-render.
    await loggedIn.addToCart('Sauce Labs Backpack');
    await loggedIn.sortBy('hilo');

    expect(await loggedIn.cartCount()).toBe(1);
    await expect(loggedIn.removeButton('Sauce Labs Backpack')).toBeVisible();
  });
});

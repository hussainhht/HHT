import { expect, test } from '@playwright/test';
import { BASE } from '../routes';

const projects = [
  { slug: 'ascii-art-web', repo: 'ascii-art-web', name: /^ascii-art-web$/i },
  { slug: 'net-cat', repo: 'net-cat', name: /^net-cat$/i },
  { slug: 'atm-management-system', repo: 'atm-management-system', name: /^atm management system$/i },
  { slug: 'shot-share', repo: 'shot_share', name: /^shot_share$/i },
] as const;

test.describe('Archive project pages', () => {
  for (const { slug, repo, name } of projects) {
    test(`${slug} opens from the Archive and supports refresh and return`, async ({ page }) => {
      const path = `${BASE}/work/${slug}/`;
      const source = `https://github.com/hussainhht/${repo}`;
      await page.goto('work/');
      const archive = page.getByRole('region', { name: 'Archive', exact: true });
      const title = archive.getByRole('link', { name });
      const row = archive.getByRole('listitem').filter({ has: page.getByRole('link', { name }) });
      await expect(title).toHaveAttribute('href', path);
      await expect(row.getByRole('link', { name: /GitHub repository/ })).toHaveAttribute('href', source);
      if (slug === 'ascii-art-web') {
        await expect(row.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
          'href', 'https://hussainhht.github.io/ascii-art-web/',
        );
      }

      await page.evaluate(() => document.fonts.ready);
      await title.evaluate((el) => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        el.focus({ preventScroll: true });
      });
      const archiveScroll = await page.evaluate(() => window.scrollY);
      expect(archiveScroll).toBeGreaterThan(0);
      await title.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      expect((await page.reload())?.status()).toBe(200);
      const nav = page.getByRole('navigation', { name: 'Project navigation' });
      await expect(nav.getByRole('link', { name: /GitHub repository/ })).toHaveAttribute('href', source);

      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${BASE}/work/$`));
      await expect.poll(() => page.evaluate((y) => Math.abs(window.scrollY - y), archiveScroll)).toBeLessThan(32);
      await expect(title).toBeInViewport();

      await title.press('Enter');
      await nav.getByRole('link', { name: 'Back to Archive' }).press('Enter');
      await expect(page).toHaveURL(new RegExp(`${BASE}/work/#archive-heading$`));
      const heading = archive.getByRole('heading', { name: 'Archive' });
      await expect(heading).toBeInViewport();
      await expect.poll(() => heading.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return document.elementFromPoint(rect.left + 4, rect.top + rect.height / 2) === element;
      })).toBe(true);
    });
  }

  test('browser Back restores the filtered catalog', async ({ page }) => {
    await page.goto('work/?q=net-cat');
    const search = page.getByRole('searchbox', { name: 'Search projects' });
    await expect(search).toHaveValue('net-cat');
    await page.getByRole('link', { name: /^net-cat$/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^net-cat$/i })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/work\/\?q=net-cat$/);
    await expect(search).toHaveValue('net-cat');
    await expect(page.getByRole('link', { name: /^net-cat$/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /^shot_share$/i })).toBeHidden();
  });
});

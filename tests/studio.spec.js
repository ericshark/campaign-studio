import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('creates, revises, reviews, and exports a complete campaign', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Build a campaign.' })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByRole('textbox', { name: 'Project name' }).fill('Desk tray launch');
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Desk tray launch' })).toBeVisible();
  await page.getByRole('textbox', { name: /Product or idea/ }).fill('A sand-colored desk tray with two wells');
  await page.getByRole('textbox', { name: 'Protected details' }).fill('Keep the sand-colored finish and two wells.');
  await page.getByRole('button', { name: 'Save intake' }).click();
  await page.getByRole('link', { name: 'Go to brief' }).click();
  await page.getByRole('button', { name: 'Generate brief' }).click();
  await page.getByRole('button', { name: 'Edit brief' }).click();
  await page.getByRole('textbox', { name: 'Objective' }).fill('Earn launch inquiries.');
  await page.getByRole('button', { name: 'Save brief' }).click();
  await expect(page.getByText('Earn launch inquiries.')).toBeVisible();
  await page.getByRole('link', { name: 'Compare creative directions' }).click();
  await page.getByRole('button', { name: 'Generate directions' }).click();
  await expect(page.getByRole('button', { name: 'Approve direction' })).toHaveCount(3);
  const direction = page.getByRole('article').filter({ hasText: 'Everything in sight' });
  await direction.getByRole('button', { name: 'Approve direction' }).click();
  await page.getByRole('link', { name: 'Go to Brand Lock' }).click();
  await page.getByRole('button', { name: 'Generate Brand Lock' }).click();
  await page.getByRole('button', { name: 'Approve Brand Lock' }).click();
  await page.getByRole('link', { name: 'Start production' }).click();
  await page.getByRole('button', { name: 'Generate section' }).click();
  await expect(page.getByText('Big idea saved.').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Big idea' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Next section' })).toBeVisible();
  const sections = ['Creator scripts', 'Product photography', 'Paid advertising', 'Landing page', 'Organic social'];
  for (const [index, section] of sections.entries()) {
    await page.getByRole('navigation', { name: 'Production sections' }).getByRole('link', { name: section }).click();
    await page.getByRole('button', { name: 'Generate section' }).click();
    await expect(page.getByText(`${index + 2} of 6 sections current`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Go to review' }).click();
  await page.getByRole('button', { name: 'Review campaign' }).click();
  await expect(page.getByText('Mention keys and earbuds.')).toBeVisible();
  await page.getByRole('link', { name: 'Open big idea' }).click();
  await page.getByText('Revise with AI').click();
  await page.getByRole('textbox', { name: 'What should change?' }).fill('Put keys and earbuds where you can see them.');
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByText('Put keys and earbuds where you can see them.')).toBeVisible();
  await page.getByRole('link', { name: 'Go to review' }).click();
  await expect(page.getByText('This draft is out of date.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Run review again' }).click();
  await page.getByRole('link', { name: 'Open handoff' }).click();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download Markdown' }).click(),
  ]);
  const markdown = await readFile(await download.path(), 'utf8');
  expect(download.suggestedFilename()).toBe('desk-tray-launch-handoff.md');
  for (const line of ['Earn launch inquiries.', 'Keep the sand-colored finish and two wells.', 'Put keys and earbuds where you can see them.', '[Add verified proof', 'Pending approvals']) {
    expect(markdown).toContain(line);
  }
  await page.reload();
  await expect(page.getByText('Ready to export')).toBeVisible();
  expect(errors).toEqual([]);
});

test('opens the example and the original walkthrough on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Open example' })).toBeVisible();
  await page.getByRole('link', { name: 'Open example' }).click();
  await expect(page.getByRole('heading', { name: 'Felt cable roll' })).toBeVisible();
  const rail = page.getByRole('navigation', { name: 'Campaign workflow' });
  await rail.getByRole('link', { name: /Production/ }).click();
  await page.getByRole('navigation', { name: 'Production sections' }).getByRole('link', { name: 'Paid advertising' }).click();
  await expect(page.getByRole('heading', { name: 'Hook bank' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBe(0);
  await rail.getByRole('link', { name: /Handoff/ }).click();
  await page.getByRole('link', { name: 'View landing-page walkthrough' }).click();
  await expect(page.getByRole('heading', { name: 'One product. One campaign.' })).toBeVisible();
});

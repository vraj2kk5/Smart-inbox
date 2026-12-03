import { test, expect } from '@playwright/test';

test.describe('Smart Inbox Module 6 E2E', () => {
  test('selects conversation, sends manual reply, and uses Smart Reply', async ({ page }) => {
    await page.goto('/inbox');
    await expect(page.getByTestId('mock-mode-badge')).toBeVisible();
    await expect(page.getByTestId('conversation-item-conv-1')).toBeVisible();

    // Send manual reply
    const composer = page.getByTestId('message-composer');
    await composer.fill('Hello Maya! Checking your order now.');
    await page.getByTestId('send-message-btn').click();
    await expect(
      page.getByTestId('chat-thread-panel').locator('.rounded-2xl', {
        hasText: 'Hello Maya! Checking your order now.',
      }),
    ).toBeVisible();

    // Open Smart Reply, generate, edit & approve
    await page.getByTestId('toggle-smart-reply-btn').click();
    await page.getByTestId('smart-reply-generate').click();
    await expect(page.getByTestId('smart-reply-card-0')).toBeVisible();
    await page.getByTestId('smart-reply-approve-0').click();
    await expect(page.getByTestId('smart-reply-panel')).not.toBeVisible();
  });

  test('creates a rule, runs simulated test, and navigates approvals', async ({ page }) => {
    await page.goto('/inbox/automation/rules');
    await page.getByTestId('new-rule-btn').click();

    await page.getByTestId('rule-name-input').fill('E2E Discount Rule');
    await page.getByTestId('rule-keyword-input').fill('discount');
    await page.getByTestId('add-keyword-btn').click();
    await page.getByTestId('rule-reply-textarea').fill('Hi {{contact.firstName}}! Use code GLOW15.');
    await page.getByTestId('save-rule-btn').click();

    await expect(page).toHaveURL(/\/inbox\/automation\/rules$/);
    await expect(page.getByText('E2E Discount Rule')).toBeVisible();

    // Test rule in builder
    await page.getByTestId('new-rule-btn').click();
    await page.getByTestId('rule-test-input').fill('Do you have a discount code?');
    await page.getByTestId('run-rule-test-btn').click();
    await expect(page.getByTestId('rule-test-result')).toContainText('E2E Discount Rule');

    // Approvals queue flow
    await page.goto('/inbox/approvals');
    await expect(page.getByTestId('approval-card-appr-1')).toBeVisible();
    await page.getByTestId('approve-btn-appr-1').click();
    await expect(page.getByTestId('approval-card-appr-1')).not.toBeVisible();
  });

  test('supports dark mode toggle and mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/inbox');

    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await expect(page.getByTestId('conversation-list-panel')).toBeVisible();
  });
});

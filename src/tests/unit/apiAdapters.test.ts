import { describe, it, expect } from 'vitest';
import { accountsApi } from '@/services/api/accountsApi';
import { conversationsApi } from '@/services/api/conversationsApi';
import { messagesApi } from '@/services/api/messagesApi';
import { injectNextSendFailure } from '@/services/mock/mockHelpers';

describe('API Adapters (Mock Mode)', () => {
  it('lists 3 connected accounts', async () => {
    const accounts = await accountsApi.list();
    expect(accounts.length).toBeGreaterThanOrEqual(3);
  });

  it('paginates 200+ conversations with cursor', async () => {
    const page1 = await conversationsApi.list({ status: 'all', limit: 50 });
    expect(page1.items.length).toBe(50);
    expect(page1.nextCursor).toBe('50');
    expect(page1.totalCount).toBeGreaterThanOrEqual(200);
  });

  it('handles injected send failure and subsequent retry', async () => {
    injectNextSendFailure(true);
    await expect(
      messagesApi.send('conv-1', { content: 'Test failure' }),
    ).rejects.toMatchObject({ code: 'SIMULATED_SEND_FAILED' });

    const sent = await messagesApi.send('conv-1', { content: 'Test retry success' });
    expect(sent.status).toBe('delivered');
    expect(sent.content).toBe('Test retry success');
  });
});

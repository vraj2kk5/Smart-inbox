import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { SmartReplyPanel } from '@/features/smart-reply/components/SmartReplyPanel';
import { ApprovalsPage } from '@/features/automation/routes/ApprovalsPage';

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('Smart Inbox Key Components', () => {
  it('generates and displays 3 Smart Reply suggestions', async () => {
    const onUse = vi.fn();
    const onApprove = vi.fn();
    renderWithProviders(
      <SmartReplyPanel
        conversationId="conv-1"
        onUseInComposer={onUse}
        onApproveAndSend={onApprove}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('smart-reply-generate'));
    expect(await screen.findByTestId('smart-reply-card-0')).toBeInTheDocument();
    expect(screen.getByTestId('smart-reply-card-1')).toBeInTheDocument();
    expect(screen.getByTestId('smart-reply-card-2')).toBeInTheDocument();
  });

  it('renders ApprovalsPage with pending items', async () => {
    renderWithProviders(<ApprovalsPage />);
    expect(await screen.findByTestId('approval-card-appr-1')).toBeInTheDocument();
  });
});

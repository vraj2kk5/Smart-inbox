import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { App } from '@/App';

describe('Phase 2 App Initialization Smoke Test', () => {
  it('renders AppShell with Mock Mode badge and navigation', async () => {
    render(<App />);
    expect(await screen.findByTestId('mock-mode-badge')).toBeInTheDocument();
    expect(screen.getByText('Inbox')).toBeInTheDocument();
    expect(screen.getByText('Approvals')).toBeInTheDocument();
  });
});

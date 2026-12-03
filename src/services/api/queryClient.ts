import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        const status = (error as { status?: number })?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const queryKeys = {
  accounts: ['accounts'] as const,
  conversations: (filters?: Record<string, unknown>) =>
    ['conversations', filters ?? {}] as const,
  conversation: (id: string) => ['conversation', id] as const,
  messages: (conversationId: string) => ['messages', conversationId] as const,
  smartReplies: (conversationId: string) => ['smart-replies', conversationId] as const,
  rules: ['automation', 'rules'] as const,
  rule: (id: string) => ['automation', 'rules', id] as const,
  automationSettings: ['automation', 'settings'] as const,
  automationLogs: (filters?: Record<string, unknown>) =>
    ['automation', 'logs', filters ?? {}] as const,
  automationSummary: (filters?: Record<string, unknown>) =>
    ['automation', 'summary', filters ?? {}] as const,
  approvals: (status?: string) => ['approvals', status ?? 'all'] as const,
  knowledgeBase: ['knowledge-base'] as const,
};

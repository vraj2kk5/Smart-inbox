import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { accountsApi } from '@/services/api/accountsApi';
import {
  conversationsApi,
  type ConversationFilters,
  type PatchConversationInput,
} from '@/services/api/conversationsApi';
import { messagesApi, type SendMessagePayload } from '@/services/api/messagesApi';
import { queryKeys } from '@/services/api/queryClient';
import type { ApiError, Message, PaginatedResponse } from '@/types/smartInbox';

export function useAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => accountsApi.list(),
    staleTime: 60_000,
  });
}

export function useConversationsInfinite(filters: ConversationFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.conversations(filters as Record<string, unknown>),
    queryFn: ({ pageParam }) =>
      conversationsApi.list({ ...filters, cursor: pageParam as string | null, limit: 50 }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useConversation(conversationId: string | null) {
  return useQuery({
    queryKey: queryKeys.conversation(conversationId ?? ''),
    queryFn: () => conversationsApi.getById(conversationId!),
    enabled: Boolean(conversationId),
  });
}

export function useMessagesInfinite(conversationId: string | null) {
  return useInfiniteQuery({
    queryKey: queryKeys.messages(conversationId ?? ''),
    queryFn: ({ pageParam }) =>
      messagesApi.list(conversationId!, pageParam as string | null, 20),
    initialPageParam: null as string | null,
    // getPreviousPageParam loads older messages when scrolling up / clicking Load Older
    getNextPageParam: () => undefined,
    getPreviousPageParam: (firstPage) => firstPage.nextCursor,
    enabled: Boolean(conversationId),
  });
}

export function usePatchConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: PatchConversationInput }) =>
      conversationsApi.patch(id, input),
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.conversation(updated.id), updated);
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err: ApiError) => {
      toast.error(err.message || 'Failed to update conversation');
    },
  });
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (payload: SendMessagePayload) => messagesApi.send(conversationId, payload),
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: queryKeys.messages(conversationId) });
      const prev = qc.getQueryData<{
        pages: PaginatedResponse<Message>[];
        pageParams: unknown[];
      }>(queryKeys.messages(conversationId));

      const optimisticId = `optimistic-${Date.now()}`;
      const optimisticMsg: Message = {
        id: optimisticId,
        conversationId,
        direction: 'outbound',
        senderType: payload.senderType ?? 'HUMAN',
        content: payload.content,
        attachments: payload.attachments,
        status: 'queued',
        createdAt: new Date().toISOString(),
        automation: payload.useHumanAgentTag ? { isHumanAgentTag: true } : undefined,
      };

      qc.setQueryData<{ pages: PaginatedResponse<Message>[]; pageParams: unknown[] }>(
        queryKeys.messages(conversationId),
        (old) => {
          if (!old || old.pages.length === 0) {
            return {
              pages: [{ items: [optimisticMsg], nextCursor: null }],
              pageParams: [null],
            };
          }
          const pages = [...old.pages];
          const lastIdx = pages.length - 1;
          pages[lastIdx] = {
            ...pages[lastIdx],
            items: [...pages[lastIdx].items, optimisticMsg],
          };
          return { ...old, pages };
        },
      );

      return { prev, optimisticId };
    },
    onSuccess: (serverMsg, _vars, ctx) => {
      qc.setQueryData<{ pages: PaginatedResponse<Message>[]; pageParams: unknown[] }>(
        queryKeys.messages(conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              items: p.items.map((m) => (m.id === ctx?.optimisticId ? serverMsg : m)),
            })),
          };
        },
      );
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: queryKeys.conversation(conversationId) });
    },
    onError: (err: ApiError, _vars, ctx) => {
      // Mark optimistic message as failed so user can click Retry
      qc.setQueryData<{ pages: PaginatedResponse<Message>[]; pageParams: unknown[] }>(
        queryKeys.messages(conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              items: p.items.map((m) =>
                m.id === ctx?.optimisticId
                  ? { ...m, status: 'failed' as const, errorMessage: err.message }
                  : m,
              ),
            })),
          };
        },
      );
      toast.error('Failed to send message', {
        description: err.message,
      });
    },
  });
}

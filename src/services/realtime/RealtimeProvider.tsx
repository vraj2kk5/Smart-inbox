import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { API_MODE, SSE_URL } from '@/services/api/apiClient';
import { queryKeys } from '@/services/api/queryClient';
import { MockRealtimeClient } from './MockRealtimeClient';
import { SseClient } from './SseClient';
import type { RealtimeClient, RealtimeConnectionState } from './types';
import type { Conversation, Message, PaginatedResponse, RealtimeEvent } from '@/types/smartInbox';

interface RealtimeContextValue {
  client: RealtimeClient;
  connectionState: RealtimeConnectionState;
}

const RealtimeContext = createContext<RealtimeContextValue | undefined>(undefined);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const client = useMemo<RealtimeClient>(
    () => (API_MODE === 'live' ? new SseClient(SSE_URL) : new MockRealtimeClient()),
    [],
  );

  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>(client.getState());
  const prevStateRef = useRef<RealtimeConnectionState>(connectionState);

  useEffect(() => {
    const unsubState = client.onStateChange((next) => {
      const prev = prevStateRef.current;
      prevStateRef.current = next;
      setConnectionState(next);

      // Refetch missed data on reconnect
      if (prev === 'reconnecting' && next === 'connected') {
        void qc.invalidateQueries({ queryKey: ['conversations'] });
        void qc.invalidateQueries({ queryKey: ['approvals'] });
      }
    });

    const unsubEvents = client.subscribe('*', (event: RealtimeEvent) => {
      switch (event.type) {
        case 'message.created': {
          const { conversationId, message } = event.payload;
          qc.setQueryData<{ pages: PaginatedResponse<Message>[]; pageParams: unknown[] }>(
            queryKeys.messages(conversationId),
            (old) => {
              if (!old) return old;
              const alreadyExists = old.pages.some((p) => p.items.some((m) => m.id === message.id));
              if (alreadyExists) return old;
              const pages = [...old.pages];
              const lastIdx = pages.length - 1;
              pages[lastIdx] = {
                ...pages[lastIdx],
                items: [...pages[lastIdx].items, message],
              };
              return { ...old, pages };
            },
          );
          void qc.invalidateQueries({ queryKey: ['conversations'] });
          void qc.invalidateQueries({ queryKey: queryKeys.conversation(conversationId) });
          break;
        }
        case 'message.status_changed': {
          const { conversationId, messageId, status, errorMessage } = event.payload;
          qc.setQueryData<{ pages: PaginatedResponse<Message>[]; pageParams: unknown[] }>(
            queryKeys.messages(conversationId),
            (old) => {
              if (!old) return old;
              return {
                ...old,
                pages: old.pages.map((p) => ({
                  ...p,
                  items: p.items.map((m) =>
                    m.id === messageId ? { ...m, status, errorMessage } : m,
                  ),
                })),
              };
            },
          );
          break;
        }
        case 'conversation.updated': {
          const updated = event.payload.conversation;
          qc.setQueryData<Conversation>(queryKeys.conversation(updated.id), (old) =>
            old ? { ...old, ...updated } : old,
          );
          void qc.invalidateQueries({ queryKey: ['conversations'] });
          break;
        }
        case 'approval.created': {
          toast.info(`New approval needed for ${event.payload.approval.contact.displayName}`, {
            description: event.payload.approval.proposedReply.slice(0, 80),
          });
          void qc.invalidateQueries({ queryKey: ['approvals'] });
          break;
        }
        case 'approval.resolved': {
          void qc.invalidateQueries({ queryKey: ['approvals'] });
          void qc.invalidateQueries({ queryKey: ['conversations'] });
          break;
        }
        case 'automation.executed': {
          void qc.invalidateQueries({ queryKey: ['automation'] });
          break;
        }
        case 'account.status_changed': {
          void qc.invalidateQueries({ queryKey: queryKeys.accounts });
          break;
        }
        case 'suggestion.ready': {
          qc.setQueryData(queryKeys.smartReplies(event.payload.conversationId), {
            requestId: event.payload.requestId,
            status: 'ready',
            suggestions: event.payload.suggestions,
          });
          break;
        }
      }
    });

    client.connect();
    return () => {
      unsubState();
      unsubEvents();
      client.disconnect();
    };
  }, [client, qc]);

  return (
    <RealtimeContext.Provider value={{ client, connectionState }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used within RealtimeProvider');
  return ctx;
}

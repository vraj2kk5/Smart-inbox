import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ConversationStatus, Platform } from '@/types/smartInbox';

export interface InboxFiltersState {
  accountId: string;
  platform: Platform | 'all';
  status: ConversationStatus | 'all';
  assignee: 'all' | 'me' | 'unassigned' | string;
  unreadOnly: boolean;
  search: string;
}

interface InboxUiState {
  selectedConversationId: string | null;
  filters: InboxFiltersState;
  composerDrafts: Record<string, string>;
  smartReplyOpen: boolean;
  mobileView: 'list' | 'chat' | 'context';
  setSelectedConversationId: (id: string | null) => void;
  setFilter: <K extends keyof InboxFiltersState>(key: K, value: InboxFiltersState[K]) => void;
  resetFilters: () => void;
  setComposerDraft: (conversationId: string, text: string) => void;
  clearComposerDraft: (conversationId: string) => void;
  setSmartReplyOpen: (open: boolean) => void;
  setMobileView: (view: 'list' | 'chat' | 'context') => void;
}

const DEFAULT_FILTERS: InboxFiltersState = {
  accountId: 'all',
  platform: 'all',
  status: 'open',
  assignee: 'all',
  unreadOnly: false,
  search: '',
};

export const useInboxUiStore = create<InboxUiState>()(
  persist(
    (set) => ({
      selectedConversationId: 'conv-1',
      filters: DEFAULT_FILTERS,
      composerDrafts: {},
      smartReplyOpen: false,
      mobileView: 'list',
      setSelectedConversationId: (id) =>
        set({ selectedConversationId: id, mobileView: id ? 'chat' : 'list' }),
      setFilter: (key, value) =>
        set((state) => ({ filters: { ...state.filters, [key]: value } })),
      resetFilters: () => set({ filters: DEFAULT_FILTERS }),
      setComposerDraft: (conversationId, text) =>
        set((state) => ({
          composerDrafts: { ...state.composerDrafts, [conversationId]: text },
        })),
      clearComposerDraft: (conversationId) =>
        set((state) => {
          const next = { ...state.composerDrafts };
          delete next[conversationId];
          return { composerDrafts: next };
        }),
      setSmartReplyOpen: (open) => set({ smartReplyOpen: open }),
      setMobileView: (view) => set({ mobileView: view }),
    }),
    {
      name: 'smart-inbox-ui-v1',
      partialize: (state) => ({
        selectedConversationId: state.selectedConversationId,
        composerDrafts: state.composerDrafts,
      }),
    },
  ),
);

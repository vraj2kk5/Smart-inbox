# Module 6: Smart Inbox, Smart Reply & Auto Reply DM — Implementation Plan

**Date:** 2026-12-03  
**Status:** Phase 1 Planning Complete  

---

## 1. Tech Stack & Version Strategy (`PROPOSED`)

All packages match the team's "Frontend Technology Stack" proposal (03 Dec 2026):

| Category | Package | Rationale |
| :--- | :--- | :--- |
| Core | `react`, `react-dom` (v19 or v18 latest compatible with shadcn/ui & testing-library), `typescript` (strict), `vite` | Fast builds, strict type safety |
| Styling & UI | `tailwindcss` (v4 via `@tailwindcss/vite`), `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` + `shadcn/ui` primitives (`@radix-ui/*`) | Accessible primitives, clean SaaS tokens, light/dark mode |
| Routing | `react-router-dom` (v7) | Lazy-loaded `/inbox/*` sub-routes for code splitting |
| Server State | `@tanstack/react-query` (v5) | Caching, cursor pagination (`useInfiniteQuery`), optimistic updates, SSE cache invalidation |
| Client State | `zustand` (v5) | UI-only state (selected conversation, filters, composer drafts, panel visibility, mock-mode toggle) |
| Forms & Validation | `react-hook-form`, `zod`, `@hookform/resolvers` | Schema-first validation; TS types inferred via `z.infer` |
| HTTP | `axios` | Interceptors, `Idempotency-Key`, normalized `ApiError` |
| Module 6 Specific | `@tanstack/react-virtual` | Virtualize 200+ conversations & long message threads |
| Platform Shared | `sonner`, `@tanstack/react-table`, `recharts`, `react-i18next`, `i18next` | Consistent notifications, tables, 1–2 dashboard charts, `smartInbox` i18n namespace |
| Testing & Lint | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test`, `eslint`, `prettier` | Unit, component, and E2E verification |

*No disallowed packages (no Tiptap, FullCalendar, Fabric.js, dnd-kit, Remotion, or MSW).*

---

## 2. Folder Structure

```text
src/
  features/
    smart-inbox/
      components/       # Three-panel layout, ConversationList, ChatPanel, MessageBubble, Composer, ContactContextPanel
      hooks/            # useConversations, useMessages, useSendMessage, useConversationMutations
      store/            # useInboxUiStore (Zustand: selectedConversationId, filters, drafts, panel state)
      types/
      routes/           # InboxWorkspacePage
    smart-reply/
      components/       # SmartReplyPanel, SuggestionCard, ToneLanguageBar
      hooks/            # useSmartReplies, useSmartReplyFeedback
    automation/
      components/       # RulesTable, RuleBuilderForm, RuleTestPanel, AutomationSettings, ExecutionHistoryTable, ApprovalsQueue, ActivityDashboard, EffectiveModeBadge, ModeExplainer
      hooks/            # useRules, useApprovals, useAutomationSettings, useAutomationLogs
      utils/            # resolveEffectiveAutomation.ts (pure function)
    knowledge-base/
      components/       # BusinessProfileForm, KnowledgeEntriesList, KnowledgeEntryModal, KnowledgeTestPreview
      hooks/            # useKnowledgeBase
  shared/
    ui/                 # shadcn/ui components (Button, Badge, Card, Dialog, Drawer/Sheet, Input, Textarea, Select, Switch, Tabs, Tooltip, Skeleton, etc.)
    layout/             # AppShell, SidebarNav, TopBar, MockModeBanner, ThemeProvider
    auth/               # MockAuthProvider, RequireAuth (SIMULATED)
    hooks/              # useDebounce, useUnsavedChangesGuard
    utils/              # cn, formatRelativeTime, exportJson
    constants/          # platforms, automationModes
  services/
    api/                # apiClient (Axios), queryClient, queryKeys, accountsApi, conversationsApi, messagesApi, smartReplyApi, automationApi, approvalsApi, knowledgeBaseApi
    mock/               # mockDb (3+ accounts, 200+ conversations), mockHandlers, mockRuleEvaluator, latency/failure helpers
    realtime/           # RealtimeClient interface, SseClient, MockRealtimeClient, RealtimeProvider
  i18n/                 # i18next config + en/smartInbox.json
  types/                # Canonical TS contracts (ConnectedAccount, Contact, Conversation, Message, AutomationRule, ApprovalRequest, etc.)
  schemas/              # Zod schemas (message, ruleBuilder, knowledgeBase, settings, approvalDecision)
  routes/               # AppRouter with lazy-loaded /inbox/* routes
  tests/                # unit/ and e2e/
```

---

## 3. Routing Architecture (`PROPOSED`)

Mounted under `/inbox/*` with `React.lazy` + `Suspense`:
- `/inbox` → `InboxWorkspacePage` (3-panel Smart Inbox)
- `/inbox/approvals` → `ApprovalsPage` (Human Approval Queue + detail drawer)
- `/inbox/automation` → `AutomationDashboardPage` (Overview + Recharts summary + recent activity)
- `/inbox/automation/rules` → `RulesListPage` (TanStack Table + priority up/down + master switch)
- `/inbox/automation/rules/new` → `RuleBuilderPage` (Create rule + live summary + Test panel)
- `/inbox/automation/rules/:ruleId` → `RuleBuilderPage` (Edit rule)
- `/inbox/automation/history` → `ExecutionHistoryPage` (Paginated TanStack Table + step trace drawer)
- `/inbox/automation/settings` → `AutomationSettingsPage` (Global + per-account + disclosure + AI Auto confirmation)
- `/inbox/knowledge-base` → `KnowledgeBasePage` (Profile, entries CRUD, import/export, test AI preview)

---

## 4. State Management Strategy

- **Server State (TanStack Query):** Accounts, Conversations, Messages (cursor-paginated `useInfiniteQuery`), Smart Reply suggestions, Rules, Settings, Approvals, Execution Logs, Knowledge Base.
- **UI/Client State (Zustand + persisted drafts):** Selected conversation ID, active filters (account, platform, status, assignee, unread, search), composer drafts keyed by `conversationId`, smart reply edit drafts, rule builder unsaved draft, mobile/tablet panel state, theme, and simulated failure/latency toggles (dev-only).
- **Forms (React Hook Form + Zod):** Rule builder, Business Profile, KB Entry, Approval Edit/Reject, Composer attachment/validation.

---

## 5. Key Risks & Mitigations

1. **Meta Policy & Window Violations:** Enforced visually in UI (24h window countdown, disabled composer when expired, `humanAgentTag` capability gate, Comment-to-DM constraints banner).
2. **n8n Licensing Uncertainty:** Frontend is 100% engine-agnostic; talks only to `/api/automation/*` and `/api/events`.
3. **Scroll Performance with 200+ Conversations & Long Threads:** Solved via `@tanstack/react-virtual` with dynamic row measurement and `useInfiniteQuery` cursor pagination.
4. **SSE Disconnects / Missed Events:** Solved via `SseClient` exponential backoff + `Last-Event-ID` + TanStack Query cache invalidation on reconnect.

---

## 6. Phase Checklist

- [x] **Phase 1:** Research & Planning (`01-research.md`, `02-implementation-plan.md`, `PROGRESS.md`)
- [ ] **Phase 2:** Project Initialization (Vite + React + TS strict + Tailwind v4 + shadcn/ui + Router + i18n + Theme + MockAuth + Mock Mode badge)
- [ ] **Phase 3:** Smart Inbox (3-panel layout, 3+ accounts, 200+ conversations, virtualized lists, cursor pagination, manual send + retry, tags/notes/assignment/mode, mock realtime, responsive)
- [ ] **Phase 4:** Smart Reply (3 variants, tone/language, KB sources, edit/regenerate/copy/approve/reject, stale warning, error/retry)
- [ ] **Phase 5:** Auto Reply DM (Rules table, Rule Builder + Comment-to-DM, Test panel, Settings + `EffectiveAutomation` precedence resolver, Approvals queue + inline card, Activity dashboard + Execution history)
- [ ] **Phase 6:** Knowledge Base (Profile, entries CRUD, search/filter, import/export JSON, Test AI preview)
- [ ] **Phase 7:** Integration Preparation (`apiClient` mock/live switch, `SseClient`, `03-api-contract.md`, `04-n8n-integration-requirements.md`)
- [ ] **Phase 8:** Testing & Hardening (Vitest unit/component tests, Playwright E2E suite, `05-testing.md`, `README.md`, final audit)

# SMART INBOX, SMART REPLY & AUTO REPLY DM (MODULE 6)
React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query & Virtual · Zustand

**GitHub Repository Link:** https://github.com/vraj2kk5/content-

---

## 1. Project Overview
The **Smart Inbox, Smart Reply & Auto Reply DM (Module 6)** frontend is a unified social messaging and audience-engagement automation workspace for the **AI-Powered Social Media Content Automation Platform**. It enables teams to manage multi-account Instagram Direct Messages from a single 3-panel inbox, generate editable AI-assisted reply drafts backed by a Business Knowledge Base, configure keyword/FAQ/Comment-to-DM automation rules, and govern outbound replies through a Human Approval Queue.

The frontend is built with an engine-agnostic API and realtime layer (`VITE_API_MODE=mock|live`). Until the backend, database, and Meta/LLM integrations are connected, all data and automation runs operate in **Mock Mode (Simulated)** with a visible `Mock Mode (Simulated)` indicator in the UI.

---

## 2. Core Capabilities
- **Unified Multi-Account Inbox** — Centralizes conversations across multiple connected Instagram accounts (`@lumina.skincare`, `@lumina.europe`, `@studio.by.lumina`) with account, status, assignee, unread, and debounced search filters, plus virtualized lists for 200+ conversations.
- **Meta Policy & Window Awareness** — Enforces and displays per-conversation 24-hour standard messaging windows, 7-day `HUMAN_AGENT` capability-gated replies, and Comment-to-DM Private Reply constraints.
- **AI Smart Reply** — Generates 3 editable reply suggestions with selectable tone and response language, Business Knowledge Base source chips, single/all regeneration, stale-draft warnings, and approve/reject feedback.
- **Rule-Based & AI Auto Reply** — Supports priority-ordered Trigger → Condition → Action rules (including Comment-to-DM), a Simulated Rule Tester, and 4 automation modes (`MANUAL`, `SMART_REPLY`, `RULE_BASED`, `AI_AUTO`) with strict precedence resolution.
- **Human Approval Queue** — Queues rule- or AI-generated drafts for review with Edit & Approve, Reject with reason, Reassign, bulk approval, and messaging-window expiry countdowns.
- **Business Knowledge Base & Analytics** — Manages brand profile, location-aware business hours, FAQs/pricing/policies CRUD, JSON import/export, execution trace logs, and an activity summary dashboard.

---

## 3. Technical Workflow

### 3.1 Initialization, Auth Wrapper & Mode Switch
On startup, `main.tsx` initializes `i18next` (`smartInbox` namespace) and renders `App.tsx`, which mounts `ThemeProvider`, `QueryClientProvider`, `MockAuthProvider` (simulated auth wrapper), `RealtimeProvider`, and `AppRouter` with lazy-loaded `/inbox/*` routes. `apiClient.ts` reads `VITE_API_MODE` (`mock` or `live`) so every API module exposes identical typed functions in both modes.

### 3.2 Unified Inbox & Virtualized Threading
`ConversationListPanel.tsx` fetches cursor-paginated conversations via `useInfiniteQuery` and renders them with `@tanstack/react-virtual`. Selecting a thread loads `ChatThreadPanel.tsx` (cursor-paginated message history with "Load older messages", day separators, sender badges `HUMAN` / `RULE` / `AI`, optimistic send with retry, and clickable file attachments) and `ContactContextPanel.tsx` (tags, autosaved internal notes, and conversation-level automation controls).

### 3.3 AI Smart Reply & Knowledge Base Matching
Opening `SmartReplyPanel.tsx` calls `smartReplyApi.generate` with tone, language, and Knowledge Base preferences. In Mock Mode, `buildSimulatedSuggestions` matches Knowledge Base entries and customer intent (pricing, shipping destinations, SPF layering, returns, restocks) to draft 3 editable options. Users can edit, copy, regenerate, reject with feedback, or click **Approve & Send**.

### 3.4 Automation Rules, Precedence & Simulated Testing
`RulesListPage.tsx` and `RuleBuilderPage.tsx` manage priority-ordered rules validated by React Hook Form + Zod. `resolveEffectiveAutomation.ts` computes the active mode per conversation using the precedence:
`Global Master Switch OFF` > `Human Pause` > `Conversation Override` > `Account Setting` > `Global Default`.
In Mock Mode, `mockRuleEvaluator.ts` simulates priority-order evaluation, and `mockIncomingSimulator.ts` (**Simulate Customer DM**) lets users test `AI_AUTO` and `RULE_BASED` auto-replies directly in the Inbox.

### 3.5 Human Approval Queue & Audit Trace
When a rule or AI action requires approval, `ApprovalsPage.tsx` and an inline thread card display the customer message, proposed reply, simulated confidence score, and window countdown. Approved or edited replies are appended to the conversation thread and recorded in history.

### 3.6 Realtime Updates (SSE / MockRealtimeClient)
`RealtimeProvider.tsx` connects either `MockRealtimeClient` (in `mock` mode) or `SseClient` (native `EventSource` with `Last-Event-ID` and exponential backoff in `live` mode) and updates/invalidates TanStack Query caches on incoming events (`message.created`, `message.status_changed`, `conversation.updated`, `suggestion.ready`, `approval.created`, `approval.resolved`, `automation.executed`, `account.status_changed`).

---

## 4. Data Models & Fields
Core TypeScript contracts are defined in `src/types/smartInbox.ts`:
- **ConnectedAccount:** `id`, `platform`, `handle`, `displayName`, `status`, `capabilities` (`supportsDm`, `supportsCommentToDm`, `supportsAttachments`, `humanAgentTag`), `automationMode`.
- **Conversation:** `id`, `accountId`, `contact`, `status` (`open` | `resolved`), `folder`, `assigneeId`, `unreadCount`, `lastMessage`, `tags`, `notes`, `messagingWindow` (`state`, `expiresAt`, `humanAgentExpiresAt`), `automation` (`effectiveMode`, `source`, `paused`, `overrideMode`).
- **Message:** `id`, `conversationId`, `direction`, `senderType` (`HUMAN` | `RULE` | `AI` | `CUSTOMER`), `content`, `attachments`, `status` (`queued` | `sent` | `delivered` | `read` | `failed`), `createdAt`, `automation`.
- **AutomationRule:** `id`, `name`, `accountIds`, `trigger`, `conditions[]`, `actions[]`, `priority`, `enabled`, `isDraft`, `requiresApproval`, `commentToDm`, `runCount`.
- **ApprovalRequest & AutomationExecution:** `proposedReply`, `source`, `confidence` (simulated), `status`, `expiresAt`, `steps[]`, `durationMs`, `errorMessage`.
- **KnowledgeBaseData:** `profile` (`businessName`, `description`, `preferredTone`, `businessHours`, `timezone`) and `entries[]` (`category`, `title`, `content`, `keywords`, `usedInAiReplies`).

---

## 5. Application Structure
| Module / Path | Responsibility |
| :--- | :--- |
| `src/App.tsx`, `src/routes/AppRouter.tsx` | Root providers and lazy-loaded `/inbox/*` routing. |
| `src/shared/layout/AppShell.tsx` | Sidebar navigation, Mock Mode badge, realtime indicator, and theme toggle. |
| `src/features/smart-inbox/` | 3-panel Inbox UI (`ConversationListPanel`, `ChatThreadPanel`, `ContactContextPanel`), Zustand store, and TanStack Query hooks. |
| `src/features/smart-reply/` | `SmartReplyPanel` for 3-variant AI suggestions, tone/language controls, and feedback. |
| `src/features/automation/` | `RulesListPage`, `RuleBuilderPage`, `AutomationSettingsPage`, `ApprovalsPage`, `AutomationDashboardPage`, `ExecutionHistoryPage`, and `resolveEffectiveAutomation`. |
| `src/features/knowledge-base/` | `KnowledgeBasePage` (profile, location-based hours, entries CRUD, JSON import/export). |
| `src/services/api/` | Axios `apiClient`, TanStack `queryClient`, and 7 typed endpoint modules (`mock` / `live` switch). |
| `src/services/mock/` | `mockDb` (3 accounts, 210 conversations), `mockHelpers`, `mockRuleEvaluator`, `mockIncomingSimulator`. |
| `src/services/realtime/` | `RealtimeClient` interface, `SseClient`, `MockRealtimeClient`, and `RealtimeProvider`. |
| `src/schemas/smartInbox.ts` | Zod validation schemas for messages, rules, Knowledge Base, and approvals. |
| `src/tests/` | Vitest + React Testing Library unit/component tests and Playwright E2E suite. |

---

## 6. Running the Application
**Step 1 — Install dependencies and configure environment:**
```bash
npm install
copy .env.example .env
```
*(Use `cp .env.example .env` on macOS/Linux.)*

**Step 2 — Start the development server:**
```bash
npm run dev
```
Open **http://localhost:5173/** in your browser (redirects to `/inbox`).

**Step 3 — Run verification checks & tests:**
```bash
npm run typecheck
npm run lint
npm run build
npm test
npm run test:e2e
```

---

## 7. Output & Simulated Mode
- **Build output:** `npm run build` compiles TypeScript (`tsc -b`) and outputs production static assets to `dist/`.
- **Mock Mode:** When `VITE_API_MODE=mock`, all data lives in-memory in `src/services/mock/mockDb.ts` (composer drafts persist in `localStorage` via Zustand).
- **Live Mode:** Setting `VITE_API_MODE=live`, `VITE_API_BASE_URL`, and `VITE_SSE_URL` in `.env` connects the exact same UI to your backend REST + SSE endpoints (`docs/smart-inbox/03-api-contract.md`).

---

## 8. Responsible Use, Platform Constraints & Limitations
- **No Live External Connections:** No real Instagram Graph API, Meta Webhooks, LLM service, or n8n instance is connected or tested in this repository; all automation and AI outputs are currently simulated.
- **Meta Platform Policies:** Production deployments require an Instagram Professional (Business/Creator) account linked to a Facebook Page, Meta App Review (`instagram_manage_messages`, `instagram_manage_comments`, `human_agent`), adherence to the 24-hour standard messaging window, 7-day `HUMAN_AGENT` manual-only limits, and 1 Private Reply per comment within 7 days.
- **n8n Licensing:** If n8n is used on the backend behind end-user rule configuration, commercial/Embed licensing must be confirmed with n8n (`license@n8n.io`).
- **Secrets Hygiene:** Access tokens, Meta App Secrets, AI API keys, and automation webhook URLs must never be stored in frontend code or `VITE_*` environment variables.

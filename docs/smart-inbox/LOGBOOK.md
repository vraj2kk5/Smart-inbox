# Module 6: Engineering Change & Decision Logbook

**Project:** AI-Powered Social Media Content Automation Platform — Module 6 (Smart Inbox, Smart Reply & Auto Reply DM)  
**Workspace:** `c:\contnet`  
**Date:** 2026-12-03  
**Purpose:** Chronological audit trail of all files created, updated, issues fixed, and architectural reasons so any future regression or integration issue can be traced quickly.

---

## 1. Chronological Change Log (By Phase)

### Phase 1 — Research & Planning
| Item | Action | Reason / Rationale |
| :--- | :--- | :--- |
| `docs/smart-inbox/01-research.md` | Created | Documented webhook lifecycle, Meta Instagram Messaging API constraints (verified 2026-12-03: 24h window, `HUMAN_AGENT` 7d tag, Private Replies 1-per-comment/7d limit, 1:1 only, 30-day Requests folder rule, App Review), n8n Sustainable Use License risk, SSE vs. Socket.IO, and competitor patterns. |
| `docs/smart-inbox/02-implementation-plan.md` | Created | Defined feature-based folder structure, lazy-loaded `/inbox/*` routes, state boundaries (TanStack Query vs. Zustand vs. RHF+Zod), and phase checklist. |
| `docs/smart-inbox/PROGRESS.md` | Created & Updated | Tracks done / simulated / pending items after each phase. |

### Phase 2 — Project Initialization & Shell
| Item | Action | Reason / Rationale |
| :--- | :--- | :--- |
| `package.json` | Created & Updated | Configured React 19, TypeScript (strict), Vite, Tailwind v4, shadcn/ui Radix primitives, React Router v7, TanStack Query/Virtual/Table, Zustand, Axios, React Hook Form + Zod, Recharts, Sonner, react-i18next, Vitest, and Playwright. |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | Created | Enabled strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) and `@/*` path alias. |
| `vite.config.ts`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `.env.example` | Created | Configured Vite + Tailwind v4 + Vitest `jsdom`, ESLint/Prettier formatting, and non-secret `VITE_*` environment variables (`VITE_API_MODE`, `VITE_API_BASE_URL`, `VITE_SSE_URL`, `VITE_ENABLE_MOCK_LATENCY`, `VITE_DEFAULT_LOCALE`). |
| `index.html`, `src/index.css` | Created | Added no-flash theme initialization script and Tailwind v4 light/dark CSS tokens + `prefers-reduced-motion` support. |
| `src/i18n/index.ts`, `src/i18n/locales/en/smartInbox.json` | Created | Isolated all Module 6 UI strings under the `smartInbox` i18n namespace (separate from Smart Reply response language). |
| `src/shared/auth/MockAuthProvider.tsx`, `src/shared/layout/ThemeProvider.tsx`, `src/shared/layout/AppShell.tsx` | Created | Provided standalone mountable auth wrapper (`SIMULATED`), theme toggle, sidebar navigation, realtime status indicator, and dev-only **Mock Mode (Simulated)** badge. |
| `src/shared/ui/*` | Created | Built accessible Radix-backed UI primitives (`button`, `badge`, `input`, `textarea`, `card`, `skeleton`, `switch`, `checkbox`, `label`, `dialog`, `select`, `tabs`, `tooltip`, `separator`). |
| `src/routes/AppRouter.tsx`, `src/App.tsx`, `src/main.tsx` | Created | Mounted lazy-loaded `/inbox/*` sub-routes with `Suspense` skeletons and live pending approvals badge count. |

### Phase 3 & Phase 4 — Smart Inbox & Smart Reply
| Item | Action | Reason / Rationale |
| :--- | :--- | :--- |
| `src/types/smartInbox.ts` | Created | Defined canonical TypeScript contracts (`ConnectedAccount`, `Conversation`, `Message`, `SmartReplySuggestion`, `AutomationRule`, `ApprovalRequest`, `KnowledgeBaseEntry`, `AutomationExecution`, `RealtimeEvent`, `PaginatedResponse`, `ApiError`). |
| `src/services/api/apiClient.ts`, `queryClient.ts` | Created | Centralized Axios client with `VITE_API_MODE=mock|live` switch, normalized `ApiError`, and TanStack Query key factory. |
| `src/services/realtime/SseClient.ts`, `MockRealtimeClient.ts`, `RealtimeProvider.tsx` | Created | Implemented `RealtimeClient` interface with `EventSource` (`Last-Event-ID` + exponential backoff) and simulated mock events that update/invalidate TanStack Query caches. |
| `src/services/mock/mockDb.ts`, `mockHelpers.ts`, `mockRuleEvaluator.ts` | Created | Seeded 3 accounts, 210 conversations, deep message history for cursor pagination, rules, KB, approvals, execution logs, latency/failure injection, and simulated rule evaluator. |
| `src/services/api/*.ts` | Created | Implemented 7 typed endpoint modules (`accountsApi`, `conversationsApi`, `messagesApi`, `smartReplyApi`, `automationApi`, `approvalsApi`, `knowledgeBaseApi`) with `Idempotency-Key` support on message sends. |
| `src/features/smart-inbox/store/useInboxUiStore.ts`, `hooks/useInboxQueries.ts` | Created | Persisted composer drafts & UI selection in Zustand; wired `useInfiniteQuery` and optimistic message sends with failure rollback/retry. |
| `src/features/smart-inbox/components/*`, `InboxWorkspacePage.tsx` | Created | Built 3-panel responsive inbox with virtualized conversation & message lists (`@tanstack/react-virtual`), Meta 24h/7d window & `HUMAN_AGENT` capability gates, handoff/pause controls, tags, and autosaved internal notes. |
| `src/features/smart-reply/components/SmartReplyPanel.tsx` | Created | Built 3-variant AI suggestion panel (tone/language, KB source chips, edit/regenerate/copy/approve/reject, stale warning, error/retry). |

### Phase 5 & Phase 6 — Auto Reply DM, Approvals & Knowledge Base
| Item | Action | Reason / Rationale |
| :--- | :--- | :--- |
| `src/features/automation/utils/resolveEffectiveAutomation.ts` | Created | Pure precedence resolver (`global_master_off` > `human_paused` > `conversation_override` > `account_setting` > `global_default`) with `aiAutoConfirmed` safety gate. |
| `src/features/automation/components/AutomationModeBadge.tsx` | Created | Consistent icon + color + label badge for `MANUAL`, `SMART_REPLY`, `RULE_BASED`, `AI_AUTO`. |
| `src/features/automation/routes/RulesListPage.tsx`, `RuleBuilderPage.tsx` | Created | TanStack Table rules list with priority up/down, master switch, preview-before-enable, RHF+Zod rule builder, Comment-to-DM constraints, and Simulated Rule Tester. |
| `src/features/automation/routes/AutomationSettingsPage.tsx`, `ApprovalsPage.tsx`, `AutomationDashboardPage.tsx`, `ExecutionHistoryPage.tsx` | Created | Global/per-account settings + disclosure, Human Approval Queue (drawer, edit & approve, reject, bulk approve, countdown), Recharts summary dashboard, and paginated execution history with step trace drawer. |
| `src/features/knowledge-base/routes/KnowledgeBasePage.tsx` | Created | Business profile form, KB entries CRUD, search/category filter, AI toggle, client-side JSON import/export, and Test AI preview. |

### Phase 7 & Phase 8 — Integration Docs & Testing
| Item | Action | Reason / Rationale |
| :--- | :--- | :--- |
| `docs/smart-inbox/03-api-contract.md`, `04-n8n-integration-requirements.md`, `05-testing.md`, `README.md` | Created | Documented full REST/SSE contracts, engine-agnostic backend requirements, testing strategy, and setup/integration checklist. |
| `src/tests/unit/*.test.ts(x)` | Created | Added 6 unit/component test suites (18 tests) covering precedence resolver, simulated rule evaluator, Zod schemas, mock API adapters + failure injection, and key UI components. |
| `playwright.config.ts`, `src/tests/e2e/smartInbox.spec.ts` | Created | Added E2E tests for manual reply, Smart Reply approve & send, rule creation + simulated test, approvals queue, dark mode, and mobile viewport. |

---

## 2. Issues Encountered & Fixes Applied (Debugging Reference)

1. **`globals@^26.0.0` not found during `npm install`:**
   - **Cause:** Latest major of `globals` on npm was `16.x`, not `26.x`.
   - **Fix:** Updated `package.json` to `"globals": "^16.0.0"` and re-ran `npm install`.
2. **TypeScript build errors for `import.meta.env`, `*.css`, and `vite.config.ts` (`path`, `__dirname`):**
   - **Cause:** Missing `src/vite-env.d.ts` and `@types/node` in devDependencies.
   - **Fix:** Added `src/vite-env.d.ts` (`/// <reference types="vite/client" />`), installed `@types/node`, and removed unused `React` imports in `AppRouter.tsx` and `AppShell.tsx`.
3. **Strict TS cast errors on TanStack Query `error` (`ApiError`):**
   - **Cause:** `useMutation.error` is typed as `Error`, which lacks `status`/`code` properties of `ApiError`.
   - **Fix:** Updated casts in `SmartReplyPanel.tsx` and `RulesListPage.tsx` to `error as unknown as ApiError`.
4. **Zod `.default()` mismatch with `@hookform/resolvers/zod` v5:**
   - **Cause:** `.default(...)` makes Zod's *input* type optional (`T | undefined`) while `z.infer` returns the *output* type (`T`), causing `Resolver` type incompatibilities in `RuleBuilderPage.tsx` and `KnowledgeBasePage.tsx`.
   - **Fix:** Removed `.default(...)` from `src/schemas/smartInbox.ts` fields where `useForm` already supplies `defaultValues`.
5. **E2E Test 2 caught silent validation block on `RuleBuilderPage` (`commentToDm.privateReplyMessage`):**
   - **Cause:** `RuleBuilderPage` initialized `commentToDm.privateReplyMessage: ''` in `defaultValues`, and `commentToDmSchema` required `min(1)` even when `trigger` was `incoming_dm` (not `comment_keyword`).
   - **Fix:** Removed `min(1)` from `commentToDmSchema.privateReplyMessage` and enforced it conditionally inside `automationRuleSchema.superRefine` only when `trigger === 'comment_keyword'`.
6. **E2E Test 1 strict-mode locator collision (`getByText`):**
   - **Cause:** Newly sent message text matched both the rendered bubble and the textarea before draft clearing completed.
   - **Fix:** Scoped assertion in `src/tests/e2e/smartInbox.spec.ts` to the message bubble inside `chat-thread-panel`.

---

## 3. Final Verification Snapshot (2026-12-03)

All checks below ran after the final code edit:
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm run lint` (`eslint .`): **Passed** (0 errors, 6 warnings)
- `npm run build` (`tsc -b && vite build`): **Passed**
- `npm test` (`vitest run`): **Passed** (6 files, 18/18 tests)
- `npm run test:e2e` (`playwright test`): **Passed** (3/3 Chromium tests)

---

## 4. Follow-Up Updates & Fixes (Post-Initial Release)

| File | Change | Reason / Rationale |
| :--- | :--- | :--- |
| `src/services/mock/mockDb.ts` | Aligned `lastMessage.createdAt` with `human_agent_only` (26h ago) and `closed` (8d ago) window states; removed `'serum'` from `kb-1` pricing keywords. | Prevented recent-looking timestamps on expired windows and prevented non-pricing serum questions (e.g., SPF layering) from matching pricing KB entries. |
| `src/services/api/smartReplyApi.ts` | Added intent-aware simulated responses (`spf`/`sunscreen`, `restock`, `human`/`agent`); replaced random 1-in-8 failure with deterministic `__simulate_error__` trigger. | Made simulated Smart Reply drafts relevant to the actual customer question and eliminated flaky test/UI failures. |
| `src/features/smart-reply/components/SmartReplyPanel.tsx` | Auto-generates suggestions when opened; added explicit banner when sending is blocked by closed 24h window. | Improved UX so clicking **AI Smart Reply** immediately drafts 3 options and explains why sending is disabled on expired threads. |
| `src/features/automation/routes/AutomationSettingsPage.tsx` | Invalidated `['conversation']` query alongside `['conversations']` on save. | Ensured the chat header badge updates immediately when automation settings change. |
| `src/features/smart-inbox/components/ContactContextPanel.tsx` | Added warning toast when `AI_AUTO` override is selected before `aiAutoConfirmed` is checked in Settings. | Clarified why `AI_AUTO` falls back to `SMART_REPLY` until safety confirmation is acknowledged. |
| `src/services/mock/mockIncomingSimulator.ts` & `src/features/smart-inbox/components/ChatThreadPanel.tsx` | Added **Simulate Customer DM** bar (`API_MODE === 'mock'`) and `simulateIncomingCustomerDm` runner; clarified 7-day Meta API closed-window banner. | Enabled end-to-end testing of `AI_AUTO` and `RULE_BASED` auto-replies directly in the Inbox in Mock Mode. |
| `src/services/api/smartReplyApi.ts` | Added specific shipping destination answers (e.g. Germany/EU, US/UK/Canada) in `buildSimulatedSuggestions`. | Gives direct yes/no answers to "Do you ship to X?" questions instead of generic shipping policy text. |
| `src/features/smart-inbox/components/ChatThreadPanel.tsx` | Added `URL.createObjectURL(file)` `previewUrl` on attached files, rendered attachment chips as clickable `<a target="_blank">` links, and cleared attachments after Smart Reply sends. | Fixed attachments in sent messages not opening when clicked. |
| `src/services/mock/mockDb.ts` | Added 6 Knowledge Base Q&A entries (`kb-5` to `kb-10`: SPF routine, vegan/cruelty-free, discount/promo, acne/rosacea/patch test, express/customs, gift cards) and 6 corresponding customer question snippets. | Expanded mock Q&A coverage for Smart Reply, AI Auto Reply, and Knowledge Base testing. |
| `docs/smart-inbox/sample-knowledge-base-import.json` | Created sample JSON file with 5 Knowledge Base entries (`products`, `pricing`, `policies`, `faq`, `custom`). | Ready-to-import test file for the Knowledge Base **Import JSON** option. |
| `src/shared/utils/timezoneHours.ts` & `src/features/knowledge-base/routes/KnowledgeBasePage.tsx` | Added Location / Timezone dropdown + **Auto-detect location** button that automatically converts **Business Hours** to the selected timezone and displays live local time. | Replaced static text timezone input with automatic location-based timing conversion. |
| `src/shared/utils/timezoneHours.ts` | Updated `formatBusinessHoursForTimezone` to format local `Mon–Fri 9:00 AM – 6:00 PM <TZ>` for the selected location instead of converting New York hours overnight. | Fixed business hours showing overnight `7:30 PM – 4:30 AM` when selecting India/Asia/Europe locations. |
| `docs/smart-inbox/PROJECT_OVERVIEW.md` | Created comprehensive project overview document (overview, capabilities, technical workflow, data models, structure, run commands, limitations). | Provided a single-file executive/developer reference matching the requested documentation format. |

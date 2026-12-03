# Module 6: Smart Inbox, Smart Reply & Auto Reply DM (Frontend)

Frontend implementation of Module 6 (**Smart Inbox & Audience Engagement Automation**) for the **AI-Powered Social Media Content Automation Platform**.

> **Important:** No real Instagram Graph API, Meta Webhooks, AI LLM service, or n8n automation engine is connected or tested in this repository. All messaging, AI suggestions, rule evaluations, approvals, and realtime events run in **Mock Mode** (`VITE_API_MODE=mock`), clearly labelled with a **Mock Mode (Simulated)** badge in the UI.

---

## Tech Stack

- **Core:** React 19, TypeScript (strict), Vite, Tailwind CSS v4, shadcn/ui (Radix primitives) + Lucide React
- **Routing & State:** React Router v7 (lazy-loaded `/inbox/*`), TanStack Query v5, Zustand v5, React Hook Form + Zod, Axios
- **Module 6 & Platform Tools:** `@tanstack/react-virtual`, SSE (`EventSource` + `Last-Event-ID`), `@tanstack/react-table`, `recharts`, `sonner`, `react-i18next`
- **Testing:** Vitest, React Testing Library, Playwright

---

## Setup & Scripts

```bash
npm install
cp .env.example .env
npm run dev
```

Available scripts:
- `npm run dev` — Start Vite dev server
- `npm run build` — `tsc -b && vite build`
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — ESLint
- `npm test` — Vitest unit & component tests
- `npm run test:e2e` — Playwright E2E tests

---

## Environment Modes (`.env.example`)

- `VITE_API_MODE=mock|live` — Switches between the in-app mock adapter (`mock`) and real backend REST + SSE (`live`) without touching UI components.
- `VITE_API_BASE_URL` — Backend REST API base URL (used in `live` mode).
- `VITE_SSE_URL` — Backend SSE stream URL (used in `live` mode).
- `VITE_ENABLE_MOCK_LATENCY=true|false` — Enables artificial latency in `mock` mode.
- `VITE_DEFAULT_LOCALE=en` — Default i18n locale (`smartInbox` namespace).

*No secrets, access tokens, or n8n webhook URLs are stored in frontend code.*

---

## Architecture & Documentation

- `src/features/smart-inbox/` — 3-panel virtualized Inbox, cursor-paginated chat thread, Meta 24h/7d window & Human Agent tag controls, tags/notes/handoff.
- `src/features/smart-reply/` — AI Smart Reply panel (tone, language, KB sources, edit/regenerate/copy/approve/reject, stale warning).
- `src/features/automation/` — Rules table, Trigger→Condition→Action Rule Builder, Comment-to-DM config, Simulated Rule Tester, Settings & `resolveEffectiveAutomation`, Human Approval Queue, Activity Dashboard, Execution History.
- `src/features/knowledge-base/` — Business profile, KB entries CRUD, JSON import/export, Test AI preview.
- `src/services/api/` & `src/services/realtime/` — Engine-agnostic REST & `RealtimeClient` (`SseClient` / `MockRealtimeClient`).

Detailed docs live under `docs/smart-inbox/`:
- [01-research.md](./docs/smart-inbox/01-research.md)
- [02-implementation-plan.md](./docs/smart-inbox/02-implementation-plan.md)
- [03-api-contract.md](./docs/smart-inbox/03-api-contract.md)
- [04-n8n-integration-requirements.md](./docs/smart-inbox/04-n8n-integration-requirements.md)
- [05-testing.md](./docs/smart-inbox/05-testing.md)
- [PROGRESS.md](./docs/smart-inbox/PROGRESS.md)

---

## Backend Integration Checklist

1. Implement REST endpoints & SSE stream documented in [03-api-contract.md](./docs/smart-inbox/03-api-contract.md).
2. Enforce Meta 24-hour window, `HUMAN_AGENT` 7-day tag, and Comment-to-DM Private Reply limits server-side.
3. Confirm n8n Embed/Enterprise licensing (`license@n8n.io`) if using n8n behind end-user rule configuration, or use an internal rule worker.
4. Set `VITE_API_MODE=live`, `VITE_API_BASE_URL`, and `VITE_SSE_URL`.

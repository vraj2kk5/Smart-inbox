# Module 6: Backend Automation Engine Integration Requirements (Engine-Agnostic)

**Status:** `PROPOSED`  
**Note:** The React frontend has **zero** dependency on n8n or any specific automation engine. It communicates exclusively with our own backend REST + SSE API.

---

## 1. End-to-End Flow

```text
Instagram Webhook ──▶ Our Backend (Verify + Normalize + Store)
                          │
                          ├──▶ Automation Engine (n8n / Worker / Queue)
                          │        ├── Evaluate Rules (priority order, first match wins)
                          │        ├── Retrieve Knowledge Base context
                          │        ├── Generate AI / Smart Reply / Predefined Reply
                          │        └── Return action or Wait-for-Approval
                          │
                          ├──▶ Meta Graph Send API (enforcing 24h / 7d Human Agent rules)
                          │
                          └──▶ SSE /api/events ──▶ React Smart Inbox UI
```

---

## 2. Required Engine Capabilities

1. **Incoming DM Processing:** Normalize inbound DM, check `paused` flag and effective mode (`MANUAL`, `SMART_REPLY`, `RULE_BASED`, `AI_AUTO`), evaluate rules.
2. **Keyword & FAQ Replies:** Deterministic rule evaluation (lower priority number first, first match wins, fallback last) with template variable substitution (`{{contact.firstName}}`, `{{business.name}}`).
3. **Smart Reply Generation:** Accept `{ conversationId, tone, language, knowledgeBaseEnabled }`, return `requestId` immediately or synchronously, and emit `suggestion.ready` over SSE when complete.
4. **AI Auto Replies:** Only execute when `effectiveMode === 'AI_AUTO'`, `aiAutoConfirmed === true`, and the 24h standard messaging window is open. Never use `HUMAN_AGENT` tag for automated sends.
5. **Human Approval (Wait-for-Approval Pattern):** When `requiresApproval === true`, create an `ApprovalRequest` in the backend DB, emit `approval.created` via SSE, and pause outbound execution until `POST /api/approvals/:id/decision` resumes or cancels it.
6. **Comment-to-DM:** On Instagram comment webhook, match `comment_keyword` rules, send **at most 1** Private Reply within 7 days of the comment, and log execution.
7. **Execution Tracking:** Record `AutomationExecution` with step-level timings, status (`success`, `failed`, `pending_approval`, `skipped`), and error details.

---

## 3. Security & Meta Platform Constraints

- **Secrets & Tokens:** All Meta App Secrets, Page/IG Access Tokens, AI API keys, and automation engine webhook secrets MUST reside on the backend only. Never expose them in `VITE_*` variables.
- **Webhook Verification:** Backend must verify Meta `X-Hub-Signature-256` on all incoming webhooks and verify signed callbacks from the automation engine.
- **Meta Policy Enforcement (Backend):**
  - Enforce 24-hour standard messaging window for automated replies.
  - Enforce `HUMAN_AGENT` tag (7-day window) strictly for manual human-authored replies on approved accounts.
  - Enforce 1 private reply per comment within 7 days.
  - Provide human escalation path and optional automated-experience disclosure.

---

## 4. n8n Licensing Risk & Fallbacks

- `VERIFIED` (2026-12-03, n8n Sustainable Use License & FAQ): Embedding n8n behind a commercial SaaS UI where end-users configure automation rules requires an Enterprise/Embed license (`license@n8n.io` / `sales@n8n.io`).
- **Fallbacks:** Because the frontend is 100% engine-agnostic, the backend can replace n8n with a custom TypeScript rule evaluator + BullMQ/Temporal + LLM SDK without any frontend changes.

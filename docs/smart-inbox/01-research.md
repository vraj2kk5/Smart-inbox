# Module 6: Smart Inbox, Smart Reply & Auto Reply DM — Research & Architecture Findings

**Date:** 2026-12-03  
**Status:** Phase 1 Research Complete  
**Scope:** Frontend architecture & domain research for Module 6 ("Smart Inbox & Audience Engagement Automation") of the AI-Powered Social Media Content Automation Platform.  
**Note:** All labels follow `VERIFIED` (source + date checked), `PROPOSED`, `ASSUMPTION`, or `SIMULATED`.

---

## 1. How Smart Inbox Systems Work (End-to-End Lifecycle)

`PROPOSED` / `VERIFIED` (general webhook-driven messaging architecture):

1. **Ingest Webhook:** The social platform (e.g., Meta Instagram Graph API) sends an HTTPS `POST` webhook event (new DM, comment, story reply, message delivery/read receipt) to our backend webhook endpoint. The backend verifies the `X-Hub-Signature-256` signature and responds `200 OK` immediately.
2. **Normalize:** The backend translates platform-specific payloads into a canonical internal schema (`Conversation`, `Message`, `Contact`, `MessagingWindow`).
3. **Store:** Canonical entities are persisted in the backend database with idempotency keys (e.g., platform `mid` / comment ID) to prevent duplicate ingestion on webhook retries.
4. **Route:** The backend evaluates account/conversation state (e.g., is automation paused? Is a human assigned?) and determines the effective automation mode (`MANUAL`, `SMART_REPLY`, `RULE_BASED`, `AI_AUTO`).
5. **Automate / Assist:**
   - **Rule-Based / AI Auto Reply:** Backend dispatches to the Automation Engine (e.g., n8n or internal worker). If human approval is required, an `ApprovalRequest` is created and pushed to the UI; otherwise, the outbound message is sent.
   - **Smart Reply:** Backend optionally pre-generates or on-demand generates 3 reply suggestions via AI + Knowledge Base and pushes `suggestion.ready` to the UI.
6. **Human Reply:** An agent views the thread, optionally edits a Smart Reply or writes a manual reply, and clicks Send (or Approves a pending automation reply).
7. **Send:** Frontend calls `POST /api/conversations/:id/messages` with an `Idempotency-Key` header. Backend enforces messaging window rules, applies `HUMAN_AGENT` tag if authorized and needed, and calls the Meta Send API.
8. **Status Webhook:** Meta emits `delivery` / `read` webhooks; backend updates message status (`queued` → `sent` → `delivered` → `read` or `failed`) and pushes `message.status_changed` via SSE to the React client.

---

## 2. How Unified Inboxes Manage Multiple Accounts

`PROPOSED`:

- **Hierarchy:** `Workspace / Tenant` → `ConnectedAccount` (e.g., `@brand_main`, `@brand_eu`, `@creator_hub`) → `Platform` (`instagram`, extensible to `facebook`, `whatsapp`, `tiktok`, etc.) → `Conversation` (1:1 thread with a `Contact`) → `Message`.
- **Per-Account Capabilities & Permissions:** Each `ConnectedAccount` carries a `capabilities` object (`supportsDm`, `supportsCommentToDm`, `supportsAttachments`, `humanAgentTag`) and connection `status` (`connected`, `reauth_required`, `disconnected`).
- **UI Filtering & Isolation:**
  - The left-panel account selector supports "All Accounts" or scoping to a specific `ConnectedAccount`.
  - Every conversation and message clearly displays which account received/sent it.
  - Features unavailable on a given account (e.g., `humanAgentTag === false` or `supportsCommentToDm === false`) remain **visible but disabled with an explanatory tooltip**, never silently hidden.

---

## 3. Competitor Comparison & Design Patterns Adopted

`VERIFIED` (public product docs & marketing pages checked 2026-12-03: ManyChat, respond.io, Meta Business Suite, Hootsuite, Buffer):

| Platform | Inbox UI | Assignment & Status | Automation Config | AI Features | Approval Flow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ManyChat** ([manychat.com](https://manychat.com)) | Lightweight live chat; focus on bot flows | Basic agent assignment, live chat takeover pauses bot | Visual node-based flow builder; famous for Comment-to-DM keyword triggers | AI Step / intent recognition in Pro flows | Minimal; bots send directly |
| **respond.io** ([respond.io](https://respond.io)) | Classic 3-column omnichannel inbox (List / Thread / Contact & Activity) | Rich agent routing, SLA timers, Open/Pending/Closed, tags | Workflow builder with triggers, conditions, branches | AI Assist (drafts), AI Prompts, AI Agent | Handoff to human; no dedicated outbound approval queue |
| **Meta Business Suite** ([business.facebook.com](https://business.facebook.com)) | 2–3 column unified IG/FB inbox; Folder tabs (Primary, General, Requests) | Assign to page admin, Done/Unread, labels | Basic FAQ / Instant Reply / Away message | Suggested replies (basic) | None |
| **Hootsuite** ([hootsuite.com](https://hootsuite.com)) | Unified Social Inbox for DMs & comments | Assignment queues, saved replies, internal notes | Auto-assignment & basic auto-responses | OwlyWriter AI for captions/replies | Strong enterprise governance approval queues for publishing |
| **Buffer** ([buffer.com](https://buffer.com)) | Engagement view (comments focus, simpler) | Basic status | Minimal | AI Assistant for post/reply ideas | Draft → Approve for publishing |

**What we adopt (`PROPOSED`):**
- **respond.io's 3-panel layout** (Conversations | Chat Thread | Contact & Automation Context) with clear internal notes vs external messages.
- **ManyChat's Comment-to-DM clarity** (keyword matching, post scope, explicit Meta constraints notice) without cloning their visual node canvas (we use an accessible Trigger → Condition → Action form builder).
- **Hootsuite's governance discipline** (explicit Human Approval Queue with edit-before-send, reject reason, and audit trail).
- **Meta Business Suite's window awareness** (clear 24h window indicator and Requests-folder awareness).
- *Original visual identity; no copied layouts, branding, or assets.*

---

## 4. Smart Reply vs. Auto Reply

`PROPOSED` (per Module 6 specification):

- **Smart Reply:** AI generates 3 draft suggestions based on conversation context, tone, language, and Business Knowledge Base. A human **always** reviews, optionally edits, and explicitly clicks Approve & Send. **Never auto-sent.**
- **Auto Reply:** The backend sends outbound replies automatically without per-message human action. Two variants:
  1. **Rule-Based (`RULE_BASED`):** Predefined template text (with variables like `{{contact.firstName}}`) sent when trigger + conditions match.
  2. **AI Auto Reply (`AI_AUTO`):** AI generates the reply and the backend sends it automatically where platform policy permits (requires explicit user confirmation + acknowledgement checkbox to enable, and can still optionally route to Human Approval per rule).

---

## 5. Instagram DM & Comment-to-DM Feasibility (Platform Facts)

All facts below were **re-verified** against Meta for Developers documentation on **2026-12-03**:

1. **24-Hour Standard Messaging Window (`VERIFIED`, Meta Messaging Policy, checked 2026-12-03):**
   - When a user sends a DM to a Professional (Business/Creator) account, a 24-hour standard messaging window opens.
   - Each new user message resets the 24-hour clock. Once expired, standard automated/bot replies are blocked by the API.
2. **Human Agent Tag (`VERIFIED`, Meta Messaging Tags, checked 2026-12-03):**
   - `HUMAN_AGENT` tag extends the reply window from 24 hours up to **7 days** from the user's last message.
   - Strictly for **manual human replies** (never automation/AI auto-send).
   - Requires Meta **App Review** and Business Verification.
3. **Private Replies / Comment-to-DM (`VERIFIED`, Meta Instagram Private Replies API, checked 2026-12-03):**
   - Allows **one** private DM per public comment (post, Reel, or Live broadcast) within **7 days** of the comment.
   - Sending a private reply does **not** open a 24h window for further automated messages; follow-up is only allowed after the user replies to that DM.
   - Live comments can only be replied to during the live broadcast.
4. **1:1 Conversations Only (`VERIFIED`, Meta IG Messaging API, checked 2026-12-03):**
   - Instagram Professional account messaging API supports 1:1 threads only; group chats are not supported.
5. **Requests Folder 30-Day Exclusion (`VERIFIED`, Meta IG Conversations API, checked 2026-12-03):**
   - Conversations in the Requests folder that remain inactive for 30 days are not returned by the API.
6. **Unsupported Features (`VERIFIED`, Meta IG Messaging API, checked 2026-12-03):**
   - Sponsored Messages and One-Time Notification (OTN) are not available for Instagram (Click-to-Direct ads open a 7-day window only when the user initiates).
7. **Automated Experience & Human Escalation (`VERIFIED`, Meta Platform Policies, checked 2026-12-03):**
   - Apps using Instagram Messaging must provide an escalation path to a human agent and inform users about automated experiences.
8. **Account & Review Requirements (`VERIFIED`, checked 2026-12-03):**
   - Requires an Instagram Professional (Business or Creator) account linked to a Facebook Page, plus Meta App Review (Advanced Access for `instagram_manage_messages`, `instagram_manage_comments`, etc.).

**UI Consequences (`PROPOSED`):**
- Per-conversation **Messaging Window indicator** (`Open · Xh Ym left` / `Closed`). When closed, composer is disabled by default with explanation; if `capabilities.humanAgentTag === true` and within 7 days, offer an explicit **"Send as Human Agent (7-day)"** toggle/action.
- Comment-to-DM builder displays inline constraints notice (1 private reply per comment, 7-day limit, may land in Requests folder, follow-up only after user replies).
- Always-visible **"Hand off to human / Pause automation"** button in every conversation header and right panel.
- Optional **Automated-experience disclosure** setting (UI badge + configurable disclosure footer for automated messages).
- Capability-gated UI controls: disabled with tooltip explaining why, never hidden.

---

## 6. Backend & Automation Engine Integration (n8n / Engine-Agnostic)

`PROPOSED`:

```
React UI  ──(REST + Idempotency-Key)──▶  Our Backend API  ──(Webhook / Queue)──▶  Automation Engine (e.g. n8n)
   ▲                                            │                                        │
   └──────────────(SSE /api/events)─────────────┴◀────(Callback / Respond to Webhook)────┘
```

- **Strict Decoupling:** The React frontend **never** calls n8n directly, **never** holds n8n webhook URLs or API keys, and **never** references n8n node types.
- **How n8n can support the backend:** Backend forwards normalized events to an n8n `Webhook` trigger node; n8n executes AI/KB/routing logic and either responds synchronously via `Respond to Webhook` (for fast rule evaluation) or posts results back to a secured internal backend callback endpoint (for async Smart Reply / Wait-for-Approval flows), which the backend then broadcasts to the React client over SSE.

---

## 7. Realtime Transport: SSE vs. Socket.IO

`PROPOSED`:

| Criterion | Server-Sent Events (SSE / `EventSource`) | Socket.IO (WebSockets + fallback) |
| :--- | :--- | :--- |
| **Directionality** | Server → Client push (commands use standard REST) | Bidirectional |
| **Protocol & Infra** | Standard HTTP/HTTPS (`text/event-stream`), works through standard proxies/CDNs | Requires WebSocket upgrade or sticky sessions for long-polling |
| **Reconnection & Replay** | Built-in `Last-Event-ID` header + browser auto-reconnect (`VERIFIED`, MDN / WHATWG) | Built-in reconnect, but missed-event replay requires custom room/offset logic |
| **Bundle & Complexity** | Zero extra dependencies (native `EventSource` + thin wrapper) | Adds `socket.io-client` (~45KB+ gzipped) |
| **Swapability** | Abstracted behind `RealtimeClient` interface | Can swap in `SocketIoClient` later if bidirectional features (e.g., live co-presence) are added |

**Recommendation (`PROPOSED`):** Use **SSE** as the primary realtime transport behind a `RealtimeClient` interface (`connect`, `disconnect`, `subscribe`, `getState`), with exponential backoff reconnection and TanStack Query cache invalidation on reconnect.

---

## 8. Human Approval Workflow Design

`PROPOSED`:

1. When a rule (with `requiresApproval: true`) or `SMART_REPLY` / gated `AI_AUTO` generates a candidate reply, the backend creates an `ApprovalRequest` (`status: 'pending'`, `expiresAt` tied to the conversation's messaging window).
2. Backend emits `approval.created` over SSE → UI shows a Sonner toast notification + updates sidebar Approvals badge count + renders an inline Approval Card in the conversation thread.
3. Reviewer can:
   - **Approve & Send** (sends as-is)
   - **Edit & Approve** (modifies text, sends, records `edited_approved`)
   - **Reject** (optional/required reason, recorded in audit history)
   - **Reassign** to another team member
4. Optimistic UI updates with rollback on error; expired requests (past messaging window) transition to `expired` and disable send actions.

---

## 9. n8n Licensing Risk (Open Risk)

`VERIFIED` (n8n Sustainable Use License & FAQ, checked 2026-12-03):

- n8n's **Sustainable Use License** allows internal business use and building automations for clients, **but prohibits** embedding n8n into a commercial product where end-users configure automation logic or access n8n's capabilities as a white-labeled SaaS feature without a commercial/Enterprise/Embed license.
- **Impact on Module 6:** Because our platform provides a Rule Builder UI where end-users configure automation logic, using n8n as the backend execution engine is **CONDITIONAL** on obtaining written licensing confirmation or an Embed/Enterprise agreement from n8n (`license@n8n.io` / `sales@n8n.io`).
- **Mitigation:** Keep the frontend 100% engine-agnostic behind our own REST + SSE Automation API so the backend team can use n8n (with license), BullMQ/Temporal, or a custom TypeScript rule engine without any frontend changes.

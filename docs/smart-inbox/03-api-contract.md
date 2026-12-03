# Module 6: Smart Inbox & Automation — Proposed API Contract

**Status:** `PROPOSED` (for coordination with the backend developer; not finalized backend requirements).  
**Base URL:** Configured via `VITE_API_BASE_URL` (e.g. `http://localhost:4000/api`).  
**Authentication (`ASSUMPTION`):** Supplied by the main platform via `HttpOnly` session cookies (`withCredentials: true`) or `Authorization: Bearer <token>`.  
**Mode Switch:** `VITE_API_MODE=mock|live` switches between the in-app mock adapter and live HTTP/SSE endpoints without touching UI components.

---

## 1. Conventions

- **Pagination:** Cursor-based (`PaginatedResponse<T>`):
  ```json
  {
    "items": [],
    "nextCursor": "50",
    "totalCount": 210
  }
  ```
- **Idempotency:** Outbound message sends (`POST /api/conversations/:id/messages`) include an `Idempotency-Key` UUID header to prevent duplicate sends on retries.
- **Normalized Errors (`ApiError`):**
  ```json
  {
    "code": "WINDOW_CLOSED",
    "message": "Standard 24h messaging window has expired.",
    "details": {}
  }
  ```
  Standard HTTP status codes: `400` validation/policy error, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict (e.g. approval already resolved), `429` rate limited, `502/503` upstream/engine error.

---

## 2. REST Endpoints

### Accounts
- `GET /api/accounts` → `ConnectedAccount[]`

### Conversations & Messages
- `GET /api/conversations?accountId=&platform=&status=&assignee=&unreadOnly=&q=&cursor=&limit=` → `PaginatedResponse<Conversation>`
- `GET /api/conversations/:id` → `Conversation`
- `PATCH /api/conversations/:id`
  - Body: `{ status?, assigneeId?, tags?, notes?, unreadCount?, automationOverride?, automationPaused? }`
  - Returns: `Conversation`
- `GET /api/conversations/:id/messages?cursor=&limit=` → `PaginatedResponse<Message>` (ordered oldest → newest; cursor paginates backwards for older messages)
- `POST /api/conversations/:id/messages`
  - Headers: `Idempotency-Key: <uuid>`
  - Body: `{ content, attachments?, useHumanAgentTag?, senderType?, approvedBy? }`
  - Returns: `Message`

### Smart Reply
- `POST /api/conversations/:id/smart-replies`
  - Body: `{ tone, language, instruction?, knowledgeBaseEnabled }`
  - Returns: `{ requestId, status: "ready" | "pending", suggestions: SmartReplySuggestion[] }`
  - Note: If `status === "pending"`, the UI awaits SSE event `suggestion.ready`.
- `POST /api/conversations/:id/smart-replies/:requestId/feedback`
  - Body: `{ suggestionId, action: "approved" | "rejected", reason? }`
  - Returns: `{ ok: true }`

### Automation Rules & Settings
- `GET /api/automation/rules` → `AutomationRule[]`
- `POST /api/automation/rules` → `AutomationRule`
- `PATCH /api/automation/rules/:id` → `AutomationRule`
- `DELETE /api/automation/rules/:id` → `{ ok: true }`
- `POST /api/automation/rules/reorder` → `{ orderedIds: string[] }` → `AutomationRule[]`
- `POST /api/automation/rules/test` → `{ sampleText, sourceType, accountId, contactFirstName? }` → `RuleTestResult`
- `GET /api/automation/settings` → `AutomationSettings`
- `PATCH /api/automation/settings` → `AutomationSettings`
- `GET /api/automation/logs?accountId=&status=&page=&pageSize=` → `PaginatedResponse<AutomationExecution>`
- `GET /api/automation/summary?accountId=` → `AutomationSummary`

### Human Approvals
- `GET /api/approvals?status=` → `ApprovalRequest[]`
- `POST /api/approvals/:id/decision`
  - Body: `{ decision: "approved" | "edited_approved" | "rejected", editedReply?, rejectionReason? }`
  - Returns: `ApprovalRequest`

### Knowledge Base
- `GET /api/knowledge-base` → `{ profile: KnowledgeBaseProfile, entries: KnowledgeBaseEntry[] }`
- `PUT /api/knowledge-base/profile` → `KnowledgeBaseProfile`
- `POST /api/knowledge-base/entries` → `KnowledgeBaseEntry`
- `PATCH /api/knowledge-base/entries/:id` → `KnowledgeBaseEntry`
- `DELETE /api/knowledge-base/entries/:id` → `{ ok: true }`

---

## 3. Realtime Event Catalog (SSE: `GET /api/events`)

Connects via `EventSource` with `Last-Event-ID` support (`SseClient`).

| Event Type | Payload | UI Effect |
| :--- | :--- | :--- |
| `message.created` | `{ conversationId, message }` | Appends message to thread cache + invalidates conversations |
| `message.status_changed` | `{ conversationId, messageId, status, errorMessage? }` | Updates delivery tick (`queued`/`sent`/`delivered`/`read`/`failed`) |
| `conversation.updated` | `{ conversation }` | Updates conversation header, tags, pause/mode state |
| `suggestion.ready` | `{ conversationId, requestId, suggestions }` | Populates async Smart Reply suggestions |
| `approval.created` | `{ approval }` | Shows Sonner toast + increments sidebar Approvals badge |
| `approval.resolved` | `{ approvalId, status, conversationId }` | Refreshes approvals queue & thread |
| `automation.executed` | `{ execution }` | Refreshes execution logs & summary |
| `account.status_changed` | `{ accountId, status }` | Refreshes account capability/auth status |

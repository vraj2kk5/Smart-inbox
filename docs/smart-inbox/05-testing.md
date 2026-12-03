# Module 6: Smart Inbox — Testing Strategy & Instructions

**Date:** 2026-12-03  
**Scope:** Unit, component, and end-to-end (E2E) testing for Module 6 in `VITE_API_MODE=mock`.

---

## 1. Test Layers

### Unit & Component Tests (`Vitest` + `React Testing Library`)
Located in `src/tests/unit/`:
- `phase2.smoke.test.tsx`: AppShell, Mock Mode badge, navigation links.
- `resolveEffectiveAutomation.test.ts`: Pure precedence resolver (`global_master_off` > `human_paused` > `conversation_override` > `account_setting` > `global_default` + `aiAutoConfirmed` gate).
- `mockRuleEvaluator.test.ts`: Simulated rule priority ordering, variable substitution (`{{contact.firstName}}`), Comment-to-DM vs DM separation.
- `schemas.test.ts`: Zod validation (`sendMessageSchema`, `automationRuleSchema`, `knowledgeBaseEntrySchema`, `approvalDecisionSchema`).
- `apiAdapters.test.ts`: Mock adapters for accounts, 200+ conversation cursor pagination, and injected send failure + retry.
- `smartInboxComponents.test.tsx`: `SmartReplyPanel` generation & `ApprovalsPage` queue rendering.

### End-to-End Tests (`Playwright`)
Located in `src/tests/e2e/smartInbox.spec.ts`:
- Select conversation → send manual message.
- Open Smart Reply → generate 3 suggestions → approve & send.
- Create automation rule → run simulated rule test → verify winning rule.
- Approvals queue flow → approve pending request.
- Mobile viewport (`390x844`) & dark mode toggle smoke test.

---

## 2. Running Tests

```bash
# Typecheck, lint, build
npm run typecheck
npm run lint
npm run build

# Unit & component tests
npm test

# E2E tests (requires Chromium installed via: npx playwright install chromium)
npm run test:e2e
```

---

## 3. Known Limitations

- All tests run against the in-app `mock` adapter (`VITE_API_MODE=mock`).
- No real Instagram Graph API, Meta Webhooks, or n8n workflows are connected or tested.

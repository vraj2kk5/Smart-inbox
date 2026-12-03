import { ENABLE_MOCK_LATENCY } from '@/services/api/apiClient';
import type { ApiError } from '@/types/smartInbox';

let injectedSendFailureOnce = false;

export function injectNextSendFailure(shouldFail = true) {
  injectedSendFailureOnce = shouldFail;
}

export function consumeInjectedSendFailure(): boolean {
  if (injectedSendFailureOnce) {
    injectedSendFailureOnce = false;
    return true;
  }
  return false;
}

export async function withMockLatency<T>(fn: () => T, minMs = 120, maxMs = 280): Promise<T> {
  if (ENABLE_MOCK_LATENCY && typeof window !== 'undefined') {
    const delay = Math.floor(minMs + Math.random() * (maxMs - minMs));
    await new Promise((r) => setTimeout(r, delay));
  }
  return fn();
}

export function makeMockError(status: number, code: string, message: string): ApiError {
  return { status, code, message };
}

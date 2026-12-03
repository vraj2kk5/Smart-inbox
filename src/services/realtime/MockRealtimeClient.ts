import type { RealtimeEvent } from '@/types/smartInbox';
import type {
  RealtimeClient,
  RealtimeConnectionState,
  RealtimeEventType,
  RealtimeHandler,
} from './types';

/**
 * SIMULATED Realtime Client.
 * Emits mock incoming messages and status updates in-memory when VITE_API_MODE=mock.
 */
export class MockRealtimeClient implements RealtimeClient {
  private state: RealtimeConnectionState = 'offline';
  private stateListeners = new Set<(state: RealtimeConnectionState) => void>();
  private handlers = new Map<RealtimeEventType, Set<RealtimeHandler>>();

  getState(): RealtimeConnectionState {
    return this.state;
  }

  private setState(next: RealtimeConnectionState) {
    if (this.state === next) return;
    this.state = next;
    this.stateListeners.forEach((l) => l(next));
  }

  onStateChange(listener: (state: RealtimeConnectionState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  subscribe(eventType: RealtimeEventType, handler: RealtimeHandler): () => void {
    const set = this.handlers.get(eventType) ?? new Set<RealtimeHandler>();
    set.add(handler);
    this.handlers.set(eventType, set);
    return () => set.delete(handler);
  }

  connect(): void {
    this.setState('connected');
  }

  disconnect(): void {
    this.setState('offline');
  }

  /** Helper for dev simulation & tests */
  simulateDisconnectAndReconnect(delayMs = 1500): void {
    this.setState('reconnecting');
    setTimeout(() => {
      this.setState('connected');
    }, delayMs);
  }

  emit(event: RealtimeEvent): void {
    this.handlers.get(event.type)?.forEach((h) => h(event));
    this.handlers.get('*')?.forEach((h) => h(event));
  }
}

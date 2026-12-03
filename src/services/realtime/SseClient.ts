import type { RealtimeEvent } from '@/types/smartInbox';
import type {
  RealtimeClient,
  RealtimeConnectionState,
  RealtimeEventType,
  RealtimeHandler,
} from './types';

const EVENT_TYPES: Array<RealtimeEvent['type']> = [
  'message.created',
  'message.status_changed',
  'conversation.updated',
  'suggestion.ready',
  'approval.created',
  'approval.resolved',
  'automation.executed',
  'account.status_changed',
];

export class SseClient implements RealtimeClient {
  private url: string;
  private source: EventSource | null = null;
  private state: RealtimeConnectionState = 'offline';
  private retryAttempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastEventId: string | null = null;
  private stateListeners = new Set<(state: RealtimeConnectionState) => void>();
  private handlers = new Map<RealtimeEventType, Set<RealtimeHandler>>();
  private manuallyDisconnected = false;

  constructor(url: string) {
    this.url = url;
  }

  getState(): RealtimeConnectionState {
    return this.state;
  }

  private setState(next: RealtimeConnectionState) {
    if (this.state === next) return;
    this.state = next;
    this.stateListeners.forEach((listener) => listener(next));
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
    return () => {
      set.delete(handler);
    };
  }

  connect(): void {
    this.manuallyDisconnected = false;
    this.openStream();
  }

  private openStream(): void {
    if (this.source) {
      this.source.close();
      this.source = null;
    }
    if (typeof EventSource === 'undefined') {
      this.setState('offline');
      return;
    }

    const targetUrl = this.lastEventId
      ? `${this.url}${this.url.includes('?') ? '&' : '?'}lastEventId=${encodeURIComponent(this.lastEventId)}`
      : this.url;

    const es = new EventSource(targetUrl, { withCredentials: true });
    this.source = es;

    es.onopen = () => {
      this.retryAttempt = 0;
      this.setState('connected');
    };

    EVENT_TYPES.forEach((type) => {
      es.addEventListener(type, (msg: MessageEvent) => {
        if (msg.lastEventId) {
          this.lastEventId = msg.lastEventId;
        }
        try {
          const payload = JSON.parse(msg.data);
          this.dispatch({ type, payload } as RealtimeEvent);
        } catch {
          // ignore malformed JSON
        }
      });
    });

    es.onerror = () => {
      es.close();
      this.source = null;
      if (this.manuallyDisconnected) {
        this.setState('offline');
        return;
      }
      this.setState('reconnecting');
      const delayMs = Math.min(30_000, 1000 * Math.pow(2, this.retryAttempt));
      this.retryAttempt += 1;
      this.retryTimer = setTimeout(() => {
        if (!this.manuallyDisconnected) {
          this.openStream();
        }
      }, delayMs);
    };
  }

  private dispatch(event: RealtimeEvent) {
    this.handlers.get(event.type)?.forEach((h) => h(event));
    this.handlers.get('*')?.forEach((h) => h(event));
  }

  disconnect(): void {
    this.manuallyDisconnected = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.source) {
      this.source.close();
      this.source = null;
    }
    this.setState('offline');
  }
}

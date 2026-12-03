import type { RealtimeEvent } from '@/types/smartInbox';

export type RealtimeConnectionState = 'connected' | 'reconnecting' | 'offline';

export type RealtimeEventType = RealtimeEvent['type'] | '*';

export type RealtimeHandler<T extends RealtimeEvent = RealtimeEvent> = (event: T) => void;

export interface RealtimeClient {
  connect(): void;
  disconnect(): void;
  getState(): RealtimeConnectionState;
  onStateChange(listener: (state: RealtimeConnectionState) => void): () => void;
  subscribe(eventType: RealtimeEventType, handler: RealtimeHandler): () => void;
}

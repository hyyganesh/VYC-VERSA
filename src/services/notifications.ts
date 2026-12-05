export type NotificationType = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
  createdAt: number;
  source?: string;
}

type Listener = (item: AppNotification) => void;
type FeedListener = (items: AppNotification[]) => void;

const listeners = new Set<Listener>();
const feedListeners = new Set<FeedListener>();
let recentFeed: AppNotification[] = [];

function emitFeed(): void {
  const snapshot = [...recentFeed];
  feedListeners.forEach((fn) => fn(snapshot));
}

export function getNotificationFeed(): AppNotification[] {
  return [...recentFeed];
}

export function clearNotificationFeed(): void {
  recentFeed = [];
  emitFeed();
}

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeNotificationFeed(listener: FeedListener): () => void {
  feedListeners.add(listener);
  listener([...recentFeed]);
  return () => {
    feedListeners.delete(listener);
  };
}

export function notify(input: Omit<AppNotification, 'id' | 'createdAt'>): AppNotification {
  const item: AppNotification = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    duration: input.duration ?? (input.type === 'error' ? 5200 : 3800),
    createdAt: Date.now(),
  };
  recentFeed = [item, ...recentFeed].slice(0, 20);
  emitFeed();
  listeners.forEach((fn) => fn(item));
  return item;
}

export type NotificationType = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
}

type Listener = (item: AppNotification) => void;

const listeners = new Set<Listener>();

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notify(input: Omit<AppNotification, 'id'>): void {
  const item: AppNotification = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    duration: input.duration ?? (input.type === 'error' ? 5200 : 3400),
  };
  listeners.forEach((fn) => fn(item));
}

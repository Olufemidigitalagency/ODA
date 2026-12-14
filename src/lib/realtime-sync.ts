import { createClient } from './supabase/client';

export type CmsScope = 'projects' | 'reviews' | 'questionnaires';

const CHANNEL_NAME = 'oda_cms_sync';
const WINDOW_EVENT_NAME = 'oda-cms-sync';

export function notifyCmsUpdate(scope: CmsScope): void {
  if (typeof window === 'undefined') return;

  const payload = { scope, timestamp: Date.now() };
  try {
    window.dispatchEvent(new CustomEvent(WINDOW_EVENT_NAME, { detail: payload }));
  } catch {
    // Ignore event dispatch failure
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    } catch {
      // Ignore BroadcastChannel unavailability
    }
  }
}

interface SubscribeOptions {
  onProjectsChange?: () => void;
  onReviewsChange?: () => void;
  onQuestionnairesChange?: () => void;
}

export function subscribeToCmsUpdates({
  onProjectsChange,
  onReviewsChange,
  onQuestionnairesChange,
}: SubscribeOptions): () => void {
  if (typeof window === 'undefined') return () => {};

  const dispatchScope = (scope?: string) => {
    if (scope === 'projects') onProjectsChange?.();
    else if (scope === 'reviews') onReviewsChange?.();
    else if (scope === 'questionnaires') onQuestionnairesChange?.();
    else {
      onProjectsChange?.();
      onReviewsChange?.();
      onQuestionnairesChange?.();
    }
  };

  const handleWindowEvent = (e: Event) => {
    const detail = (e as CustomEvent<{ scope?: string }>).detail;
    dispatchScope(detail?.scope);
  };

  const handleVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible') {
      dispatchScope();
    }
  };

  window.addEventListener(WINDOW_EVENT_NAME, handleWindowEvent);
  window.addEventListener('focus', handleVisibilityOrFocus);
  document.addEventListener('visibilitychange', handleVisibilityOrFocus);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        dispatchScope(event.data?.scope);
      };
    } catch {
      channel = null;
    }
  }

  const supabase = createClient();
  let realtimeChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  if (supabase) {
    try {
      realtimeChannel = supabase.channel(`oda-cms-realtime-${Math.random().toString(36).slice(2)}`);
      if (onProjectsChange) {
        realtimeChannel = realtimeChannel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'projects' },
          () => onProjectsChange()
        );
      }
      if (onReviewsChange) {
        realtimeChannel = realtimeChannel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'reviews' },
          () => onReviewsChange()
        );
      }
      if (onQuestionnairesChange) {
        realtimeChannel = realtimeChannel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'vision_questionnaires' },
          () => onQuestionnairesChange()
        );
      }
      realtimeChannel.subscribe();
    } catch {
      realtimeChannel = null;
    }
  }

  return () => {
    window.removeEventListener(WINDOW_EVENT_NAME, handleWindowEvent);
    window.removeEventListener('focus', handleVisibilityOrFocus);
    document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    if (channel) {
      channel.close();
    }
    if (supabase && realtimeChannel) {
      supabase.removeChannel(realtimeChannel);
    }
  };
}

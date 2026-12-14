import { PATHS } from '@/lib/paths';

export function trackActivity(eventType: string, metadata?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    let sessionId: string | undefined;
    try {
      sessionId = sessionStorage.getItem('art_session_id') || undefined;
      if (!sessionId) {
        sessionId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? `sess_${crypto.randomUUID()}`
            : `sess_${Date.now().toString(36)}`;
        sessionStorage.setItem('art_session_id', sessionId);
      }
    } catch {
      // Ignore storage access errors
    }

    fetch(PATHS.api.activity, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType,
        sessionId,
        metadata,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

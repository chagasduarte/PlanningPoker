declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackEvent(action: string, params: Record<string, unknown> = {}) {
  if (typeof window.gtag === 'function') {
    window.gtag('event', action, params);
  }
}

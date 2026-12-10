import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackEvent } from './analytics';

afterEach(() => { delete window.gtag; });

describe('trackEvent', () => {
  it('chama gtag quando existe', () => {
    window.gtag = vi.fn();
    trackEvent('vote', { card: 'P' });
    expect(window.gtag).toHaveBeenCalledWith('event', 'vote', { card: 'P' });
  });

  it('usa params vazio por padrão', () => {
    window.gtag = vi.fn();
    trackEvent('x');
    expect(window.gtag).toHaveBeenCalledWith('event', 'x', {});
  });

  it('não falha sem gtag', () => {
    expect(() => trackEvent('x')).not.toThrow();
  });
});

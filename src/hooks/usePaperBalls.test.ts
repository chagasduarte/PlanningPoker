import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePaperBalls } from './usePaperBalls';

const area = (width = 1000, height = 500) =>
  ({ current: { getBoundingClientRect: () => ({ width, height }) } }) as never;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('crypto', { randomUUID: vi.fn().mockReturnValueOnce('id1').mockReturnValueOnce('id2').mockReturnValue('idN') });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('usePaperBalls', () => {
  it('começa sem bolinhas', () => {
    const { result } = renderHook(() => usePaperBalls(area()));
    expect(result.current.balls).toEqual([]);
  });

  it('throwBall cria bolinha saindo da direita e convertendo % em pixels', () => {
    const { result } = renderHook(() => usePaperBalls(area()));
    act(() => result.current.throwBall({ x: 20, y: 40 }));
    expect(result.current.balls).toEqual([{
      id: 'id1', x: 950, y: 200, targetX: 200, targetY: 200, progress: 0, isVisible: true,
    }]);
  });

  it('throwBall sem área montada não faz nada', () => {
    const { result } = renderHook(() => usePaperBalls({ current: null }));
    act(() => result.current.throwBall({ x: 1, y: 1 }));
    expect(result.current.balls).toEqual([]);
  });

  it('acumula várias bolinhas', () => {
    const { result } = renderHook(() => usePaperBalls(area()));
    act(() => { result.current.throwBall({ x: 1, y: 1 }); result.current.throwBall({ x: 2, y: 2 }); });
    expect(result.current.balls.map((b) => b.id)).toEqual(['id1', 'id2']);
  });

  it('anima em arco: progress avança 0,03 por tick e x se aproxima do alvo', () => {
    const { result } = renderHook(() => usePaperBalls(area()));
    act(() => result.current.throwBall({ x: 20, y: 40 }));
    act(() => { vi.advanceTimersByTime(16); });
    const b = result.current.balls[0];
    expect(b.progress).toBeCloseTo(0.03);
    expect(b.x).toBeCloseTo(950 + (200 - 950) * 0.03);
    // y = startY + (target - startY)*t - curve*100, com startY = height*0.5
    const curve = 4 * 0.03 * 0.97;
    expect(b.y).toBeCloseTo(250 + (200 - 250) * 0.03 - curve * 100);
  });

  it('ao chegar ao alvo entra em impacto com velocidades; depois some', () => {
    vi.spyOn(Math, 'random').mockReturnValue(1);
    const { result } = renderHook(() => usePaperBalls(area()));
    act(() => result.current.throwBall({ x: 20, y: 40 }));

    // ~34 ticks levam progress a >= 1
    act(() => { vi.advanceTimersByTime(16 * 35); });
    let b = result.current.balls[0];
    expect(b.impacting).toBe(true);
    expect(b.vx).toBeDefined();
    expect(b.vy).toBeDefined();

    const before = { x: b.x, y: b.y, rotation: b.rotation };
    act(() => { vi.advanceTimersByTime(16); });
    b = result.current.balls[0];
    expect(b.x).not.toBe(before.x);
    expect(b.rotation).not.toBe(before.rotation);

    // progress >= 2.5 oculta a bolinha
    act(() => { vi.advanceTimersByTime(16 * 200); });
    expect(result.current.balls.every((x) => !x.isVisible)).toBe(true);
  });

  // BUG conhecido em usePaperBalls.ts: ao ocultar (progress >= 2.5) a bolinha deixa de avançar
  // e nunca chega a 2.6, então o filtro não a remove e o setInterval roda para sempre.
  // `it.fails` passa enquanto o bug existir; quando for corrigido, troque por `it`.
  it.fails('remove bolinhas ocultas e encerra o loop de animação', () => {
    const { result } = renderHook(() => usePaperBalls(area()));
    act(() => result.current.throwBall({ x: 20, y: 40 }));
    act(() => { vi.advanceTimersByTime(16 * 300); });
    expect(result.current.balls).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('limpa o intervalo ao desmontar', () => {
    const { result, unmount } = renderHook(() => usePaperBalls(area()));
    act(() => result.current.throwBall({ x: 1, y: 1 }));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sem área montada durante a animação usa dimensões 0 sem quebrar', () => {
    const ref = area();
    const { result } = renderHook(() => usePaperBalls(ref));
    act(() => result.current.throwBall({ x: 10, y: 10 }));
    (ref as { current: unknown }).current = null;
    expect(() => act(() => { vi.advanceTimersByTime(16); })).not.toThrow();
    expect(result.current.balls[0].progress).toBeCloseTo(0.03);
  });
});

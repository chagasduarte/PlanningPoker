import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import confetti from 'canvas-confetti';
import { useConfetti } from './useConfetti';
import type { User } from '../types';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const u = (id: string, role: User['role'], card?: string): User => ({ id, name: id, role, card });
const run = (users: User[]) => renderHook(() => useConfetti()).result.current(users);
beforeEach(() => vi.mocked(confetti).mockClear());

describe('useConfetti', () => {
  it('solta confete quando todos os votantes escolhem a mesma carta', () => {
    run([u('a', 'voter', 'P'), u('b', 'voter', 'P')]);
    expect(confetti).toHaveBeenCalledOnce();
    expect(confetti).toHaveBeenCalledWith(expect.objectContaining({ particleCount: 300 }));
  });

  it('ignora observadores na comparação', () => {
    run([u('a', 'voter', 'P'), u('b', 'voter', 'P'), u('o', 'observer')]);
    expect(confetti).toHaveBeenCalledOnce();
  });

  it('não solta com cartas diferentes', () => {
    run([u('a', 'voter', 'P'), u('b', 'voter', 'G')]);
    expect(confetti).not.toHaveBeenCalled();
  });

  it('não solta sem votantes', () => {
    run([]);
    run([u('o', 'observer')]);
    expect(confetti).not.toHaveBeenCalled();
  });

  it('mantém a mesma função entre renders', () => {
    const { result, rerender } = renderHook(() => useConfetti());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});

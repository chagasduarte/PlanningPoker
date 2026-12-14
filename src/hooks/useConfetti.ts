import { useCallback } from 'react';
import confetti from 'canvas-confetti';
import type { User } from '../types';

/** Solta confete quando todos os votantes escolhem a mesma carta. */
export function useConfetti() {
  return useCallback((users: User[]) => {
    const voters = users.filter((u) => u.role === 'voter');
    if (voters.length === 0 || !voters.every((u) => u.card === voters[0].card)) return;
    confetti({ particleCount: 300, spread: 180, origin: { x: 0.5, y: 0.5 }, colors: ['#ff0', '#0f0', '#0ff'] });
  }, []); 
}

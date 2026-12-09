import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Howl } from 'howler';
import type { User } from '../types';
import { loadMuted, saveMuted } from '../lib/storage';

type Offset = { x: number; y: number };

/** Confete + Harlem Shake quando todos os votantes escolhem a mesma carta. */
export function useCelebration() {
  const [isCelebrating, setIsCelebrating] = useState(false);
  const [canDrag, setCanDrag] = useState(false);
  const [isMuted, setIsMuted] = useState(loadMuted);
  const [offsets, setOffsets] = useState<Record<string, Offset>>({});

  const soundRef = useRef<Howl | null>(null);
  const mutedRef = useRef(isMuted);
  mutedRef.current = isMuted;
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    soundRef.current = new Howl({ src: ['/assets/sounds/harlem-shake.mp3'] });
    return () => {
      soundRef.current?.unload();
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  const stop = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setIsCelebrating(false);
    setCanDrag(false);
    setOffsets({});
    soundRef.current?.stop();
  }, []);

  const celebrateIfUnanimous = useCallback((users: User[]) => {
    const voters = users.filter((u) => u.role === 'voter');
    if (voters.length === 0 || !voters.every((u) => u.card === voters[0].card)) return;

    setIsCelebrating(true);
    setCanDrag(false);
    setOffsets(
      Object.fromEntries(
        users.map((u) => [u.id, { x: (Math.random() - 0.5) * 200, y: (Math.random() - 0.5) * 200 }]),
      ),
    );

    confetti({ particleCount: 300, spread: 180, origin: { x: 0.5, y: 0.5 }, colors: ['#ff0', '#0f0', '#0ff'] });
    if (!mutedRef.current) soundRef.current?.play();

    // Depois de 5s para de tremer, mantém as posições e permite arrastar.
    timersRef.current.push(
      window.setTimeout(() => {
        setIsCelebrating(false);
        setCanDrag(true);
        soundRef.current?.fade(1, 0, 1000);
        timersRef.current.push(window.setTimeout(() => soundRef.current?.stop(), 1000));
      }, 5000),
    );
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      saveMuted(!prev);
      if (!prev) soundRef.current?.stop();
      return !prev;
    });
  }, []);

  // Arrastar os jogadores após a celebração.
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragRef = useRef({ mouse: { x: 0, y: 0 }, offset: { x: 0, y: 0 } });

  const startDrag = useCallback((event: React.MouseEvent, userId: string) => {
    if (!canDrag) return;
    dragRef.current = {
      mouse: { x: event.clientX, y: event.clientY },
      offset: offsets[userId] ?? { x: 0, y: 0 },
    };
    setDraggingId(userId);
    event.preventDefault();
  }, [canDrag, offsets]);

  useEffect(() => {
    if (!draggingId) return;
    const onMove = (e: MouseEvent) => {
      const { mouse, offset } = dragRef.current;
      setOffsets((prev) => ({
        ...prev,
        [draggingId]: { x: offset.x + e.clientX - mouse.x, y: offset.y + e.clientY - mouse.y },
      }));
    };
    const onUp = () => setDraggingId(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [draggingId]);

  return { isCelebrating, canDrag, isMuted, offsets, celebrateIfUnanimous, stop, toggleMute, startDrag };
}

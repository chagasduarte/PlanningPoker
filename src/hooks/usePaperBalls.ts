import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { Coord, PaperBall } from '../types';

/** Bolinhas de papel arremessadas entre jogadores, com física simples de impacto. */
export function usePaperBalls(gameAreaRef: RefObject<HTMLDivElement | null>) {
  const [balls, setBalls] = useState<PaperBall[]>([]);
  const hasBalls = balls.length > 0;

  const throwBall = useCallback((coord: Coord) => {
    const rect = gameAreaRef.current?.getBoundingClientRect();
    if (!rect) return;
    setBalls((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        x: rect.width * 0.95,
        y: (rect.height * coord.y) / 100,
        targetX: (rect.width * coord.x) / 100,
        targetY: (rect.height * coord.y) / 100,
        progress: 0,
        isVisible: true,
      },
    ]);
  }, [gameAreaRef]);

  // O loop de animação só roda enquanto houver bolinhas.
  useEffect(() => {
    if (!hasBalls) return;
    const id = setInterval(() => {
      const rect = gameAreaRef.current?.getBoundingClientRect();
      const width = rect?.width ?? 0;
      const height = rect?.height ?? 0;

      setBalls((prev) =>
        prev
          .map((ball): PaperBall => {
            if (ball.progress >= 1 && !ball.impacting) {
              return {
                ...ball,
                impacting: true,
                vx: (Math.random() - 0.5) * 4,
                vy: -2 - Math.random() * 3,
                rotation: 0,
                vr: (Math.random() - 0.5) * 20,
              };
            }
            if (ball.progress >= 2.5) return { ...ball, isVisible: false };

            if (ball.impacting) {
              return {
                ...ball,
                x: ball.x + (ball.vx ?? 0),
                y: ball.y + (ball.vy ?? 0),
                vy: (ball.vy ?? 0) + 0.2,
                vx: (ball.vx ?? 0) * 0.98,
                rotation: (ball.rotation ?? 0) + (ball.vr ?? 0),
                progress: ball.progress + 0.03,
              };
            }

            const t = ball.progress + 0.03;
            const curve = 4 * t * (1 - t);
            const startX = width * 0.95;
            const startY = height * 0.5;
            return {
              ...ball,
              x: startX + (ball.targetX - startX) * t,
              y: startY + (ball.targetY - startY) * t - curve * 100,
              progress: t,
            };
          })
          .filter((ball) => ball.isVisible || ball.progress < 2.6),
      );
    }, 16);
    return () => clearInterval(id);
  }, [hasBalls, gameAreaRef]);

  return { balls, throwBall };
}

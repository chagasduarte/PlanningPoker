# Planning Poker (React)

Frontend em React + TypeScript + Vite. O backend (socket.io) fica em `../PlanningPoker.Api`.

## Desenvolvimento

```bash
# terminal 1 — API
cd ../PlanningPoker.Api && npm start        # porta 3000

# terminal 2 — frontend
cp .env.example .env                        # e ajuste VITE_SERVER_URL=http://localhost:3000
npm install
npm run dev                                 # http://localhost:5173
```

## Build

```bash
npm run build     # saída em dist/
npm run preview
```

## Estrutura

- `src/pages/Home.tsx`, `Room.tsx`, `UserCard.tsx` — telas e componentes
- `src/hooks/useRoom.ts` — conexão socket.io e estado da sala
- `src/hooks/usePaperBalls.ts` — bolinhas de papel
- `src/hooks/useCelebration.ts` — confete, Harlem Shake e arrastar jogadores
- `src/lib/` — localStorage e analytics

import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <div data-testid="location">{pathname + search}</div>;
}

/** Renderiza `ui` na rota `path`, com `entry` como URL inicial, e expõe a localização atual. */
export function renderAt(ui: ReactElement, { path = '/', entry }: { path?: string; entry?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[entry ?? path]}>
      <Routes>
        <Route path={path} element={ui} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

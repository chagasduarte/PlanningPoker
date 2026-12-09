import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Room from './pages/Room';
import Lobby from './pages/Lobby';
import AuthCallback from './pages/AuthCallback';
import { useAuth } from './auth';
import { saveReturnTo } from './lib/storage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { account, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return null;
  if (account) return <>{children}</>;
  saveReturnTo(pathname); // volta para cá depois do login (ex.: link de convite)
  return <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login/callback" element={<AuthCallback />} />
      <Route path="/lobby" element={<RequireAuth><Lobby /></RequireAuth>} />
      <Route path="/room/:roomId" element={<RequireAuth><Room /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

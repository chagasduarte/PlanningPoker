import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Room from './pages/Room';
import AuthCallback from './pages/AuthCallback';
import { useAuth } from './auth';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { account, loading } = useAuth();
  if (loading) return null;
  return account ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route
        path="/room"
        element={
          <RequireAuth>
            <Room />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

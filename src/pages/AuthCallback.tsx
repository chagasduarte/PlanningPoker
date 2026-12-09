import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

/** Recebe o JWT no fragmento da URL após o OAuth (/auth/callback#token=...). */
export default function AuthCallback() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token');

  useEffect(() => {
    if (!token) return;
    login(token);
    navigate('/', { replace: true }); // também remove o token da URL
  }, [token, login, navigate]);

  return token ? null : <Navigate to="/" replace />;
}

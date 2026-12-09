import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { takeReturnTo } from '../lib/storage';

/** Recebe o JWT no fragmento da URL após o OAuth (/login/callback#token=...). */
export default function AuthCallback() {
  const navigate = useNavigate();
  const { login } = useAuth();
  // useState garante uma única leitura mesmo com o StrictMode rodando o efeito duas vezes.
  const [returnTo] = useState(takeReturnTo);
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token');

  useEffect(() => {
    if (!token) return;
    login(token);
    navigate(returnTo ?? '/', { replace: true }); // também remove o token da URL
  }, [token, returnTo, login, navigate]);

  return token ? null : <Navigate to="/" replace />;
}

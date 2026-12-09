import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Role } from '../types';
import { loadRole, saveRole } from '../lib/storage';
import { SERVER_URL } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { useAuth } from '../auth';

function VoterIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="16" r="8" fill="#FFD700" />
      <rect x="22" y="28" width="20" height="28" rx="4" fill="#0077FF" />
      <g transform="translate(36, 20)">
        <rect x="0" y="0" width="12" height="18" rx="2" fill="white" stroke="black" strokeWidth="2">
          <animateTransform attributeName="transform" type="scale" values="1;1.2;1" dur="1.5s" repeatCount="indefinite" />
        </rect>
        <text x="3" y="12" fontSize="10" fontWeight="bold" fill="black">P</text>
      </g>
    </svg>
  );
}

function ObserverIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="16" r="8" fill="#FFD700" />
      <rect x="22" y="28" width="20" height="28" rx="4" fill="#2B5252" />
      <ellipse cx="32" cy="42" rx="10" ry="6" fill="white" stroke="black" strokeWidth="2">
        <animate attributeName="ry" values="6;1;6" dur="2s" begin="0s;3s;6.5s;10s" repeatCount="indefinite" />
      </ellipse>
      <circle cx="32" cy="42" r="3" fill="#0077FF">
        <animate attributeName="r" values="3;0.5;3" dur="2s" begin="0s;3s;6.5s;10s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

const PROVIDER_LABELS: Record<string, string> = { google: 'Entrar com Google', github: 'Entrar com GitHub' };
const ERROR_LABELS: Record<string, string> = {
  access_denied: 'Login cancelado.',
  invalid_state: 'Sessão de login inválida. Tente novamente.',
  oauth_failed: 'Não foi possível concluir o login. Tente novamente.',
  provider_disabled: 'Este provedor não está disponível.',
};

export default function Home() {
  const navigate = useNavigate();
  const { account, loading, logout } = useAuth();
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(loadRole);
  const [providers, setProviders] = useState<string[] | null>(null);
  const authError = params.get('authError');

  useEffect(() => {
    fetch(`${SERVER_URL}/auth/providers`)
      .then((r) => r.json())
      .then(setProviders)
      .catch(() => setProviders([]));
  }, []);

  const enterRoom = (e: FormEvent) => {
    e.preventDefault();
    saveRole(role);
    trackEvent('Entrar', { type: role });
    navigate('/lobby');
  };

  return (
    <div className="home">
      <div className="container d-flex flex-column pt-5 justify-content-center">
        <div className="d-flex justify-content-center flex-column" id="title">
          <img
            width="90"
            height="90"
            id="title-icon"
            alt=""
            src="https://images.vexels.com/media/users/3/331657/isolated/preview/7c5aee42777eadcc524c1adfa3d811a2-pair-of-aces-and-poker-chips.png?width=1040"
          />
          <h1>Planning Poker</h1>
        </div>

        {loading ? null : !account ? (
          <div id="forms" className="d-flex flex-column pt-5 align-self-center gap-2">
            {authError && <div className="alert alert-warning py-2">{ERROR_LABELS[authError] ?? 'Erro ao entrar.'}</div>}
            {providers === null ? null : providers.length === 0 ? (
              <div className="alert alert-secondary py-2">Nenhum provedor de login configurado no servidor.</div>
            ) : (
              providers.map((p) => (
                <a key={p} className="btn btn-light" href={`${SERVER_URL}/auth/${p}`}>
                  {PROVIDER_LABELS[p] ?? p}
                </a>
              ))
            )}
          </div>
        ) : (
          <form onSubmit={enterRoom} className="d-flex justify-content-center pt-5 flex-column" id="forms">
            <div className="d-flex align-items-center justify-content-center gap-2 text-white mb-3">
              {account.avatarUrl && <img src={account.avatarUrl} alt="" width="36" height="36" className="rounded-circle" />}
              <strong>{account.name}</strong>
              <button type="button" className="btn btn-link btn-sm text-white" onClick={logout}>
                sair
              </button>
            </div>
            <div className="role-selector mb-4" role="radiogroup" aria-label="Como você quer participar?">
              <div
                role="radio"
                aria-checked={role === 'voter'}
                tabIndex={0}
                className={`role-card ${role === 'voter' ? 'selected' : ''}`}
                onClick={() => setRole('voter')}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setRole('voter')}
              >
                <VoterIcon />
                <strong>Votante</strong>
                <small>Participa da votação</small>
              </div>
              <div
                role="radio"
                aria-checked={role === 'observer'}
                tabIndex={0}
                className={`role-card ${role === 'observer' ? 'selected' : ''}`}
                onClick={() => setRole('observer')}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setRole('observer')}
              >
                <ObserverIcon />
                <strong>Observador</strong>
                <small>Só acompanha</small>
              </div>
            </div>
            <button className="btn btn-primary btn-sm w-100 mt-1">Continuar</button>
          </form>
        )}
      </div>
    </div>
  );
}

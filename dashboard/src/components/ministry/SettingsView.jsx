import React from 'react';
import { isRagConfigured } from '../../utils/ragClient';
import { MAP_CONFIG } from '../../constants';

function Row({ label, children }) {
  return (
    <div className="mn-settings-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

export function SettingsView({ lang, onToggleLang, currentUser, isAuthorityUser, onOpenLogin, onLogout }) {
  const rag = isRagConfigured();
  const fr = lang === 'fr';
  return (
    <div className="mn-settings">
      <section className="mn-card">
        <h3 className="mn-card-title">{fr ? 'Préférences' : 'Preferences'}</h3>
        <Row label={fr ? 'Langue de l’interface' : 'Interface language'}>
          <button type="button" className="btn btn-secondary" onClick={onToggleLang}>
            {fr ? 'Français · passer en English' : 'English · passer en français'}
          </button>
        </Row>
      </section>

      <section className="mn-card">
        <h3 className="mn-card-title">{fr ? 'Compte' : 'Account'}</h3>
        <Row label={fr ? 'Session' : 'Session'}>
          {currentUser ? (
            <span>
              {currentUser.email} · {isAuthorityUser ? (fr ? 'autorité' : 'authority') : (fr ? 'lecture publique' : 'public read')}{' '}
              <button type="button" className="mn-link" onClick={onLogout}>{fr ? 'Déconnexion' : 'Sign out'}</button>
            </span>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onOpenLogin}>
              {fr ? 'Connexion autorité' : 'Authority sign-in'}
            </button>
          )}
        </Row>
      </section>

      <section className="mn-card">
        <h3 className="mn-card-title">{fr ? 'Services connectés' : 'Connected services'}</h3>
        <Row label="Supabase (PostgreSQL, PostgREST, Storage)">
          <span className="mn-pill-ok">{fr ? 'Configuré' : 'Configured'}</span>
        </Row>
        <Row label={fr ? 'Assistant documentaire (RAG)' : 'Document assistant (RAG)'}>
          {rag ? (
            <span className="mn-pill-ok">BGE-M3 · FAISS · Qwen2.5-7B-Instruct · k = 5</span>
          ) : (
            <span className="mn-pill-off">{fr ? 'Non connecté (VITE_RAG_API_URL vide)' : 'Not connected (VITE_RAG_API_URL empty)'}</span>
          )}
        </Row>
        <Row label={fr ? 'Fond de carte' : 'Base map'}>
          <span>{MAP_CONFIG.tileAttribution.replace(/<[^>]+>/g, '')}</span>
        </Row>
      </section>
    </div>
  );
}

export default SettingsView;

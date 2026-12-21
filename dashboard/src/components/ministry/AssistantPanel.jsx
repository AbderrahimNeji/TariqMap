import React, { useEffect, useRef, useState } from 'react';
import { Bot, MessagesSquare, Send, Lightbulb, FileText, ChevronRight } from 'lucide-react';
import { askRag, isRagConfigured, RAG_K_DEFAULT } from '../../utils/ragClient';

/** Corpus document opened from "Pour en savoir plus" (report, section 5.5). */
export const REFERENCE_DOCUMENT = 'Manuel des pathologies des routes';

export const SUGGESTED_QUESTIONS = [
  'Quelles sont les principales causes des fissures sur les routes tunisiennes ?',
  'Qu’est-ce qu’une fissure longitudinale et quelles sont ses caractéristiques ?',
  'Comment réparer un nid-de-poule de façon durable ?',
  'Quelle différence entre faïençage et fissure transversale ?',
];

function formatScore(score) {
  return Number(score).toFixed(3).replace('.', ',');
}

function Answer({ item }) {
  return (
    <div className="mn-bubble-a">
      <Bot size={22} color="#1D4ED8" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ minWidth: 0 }}>
        {item.pending && <div className="mn-answer-text">Recherche dans les documents techniques…</div>}
        {item.error && <div className="mn-error">{item.error}</div>}
        {item.answer && <div className="mn-answer-text">{item.answer}</div>}
        {item.sources?.length > 0 && (
          <div className="mn-sources">
            {item.sources.map((s, idx) => (
              <div className="mn-source" key={`${s.source}-${idx}`}>
                <div className="mn-source-head">
                  <span>{s.source}</span>
                  <span className="mn-source-score" title="Score de pertinence (similarité cosinus)">
                    {formatScore(s.score)}
                  </span>
                </div>
                <p>{s.excerpt}</p>
              </div>
            ))}
          </div>
        )}
        {item.elapsedMs != null && item.answer && (
          <div className="mn-meta">
            Réponse en {(item.elapsedMs / 1000).toFixed(1).replace('.', ',')} s · {item.sources.length} passages
          </div>
        )}
      </div>
    </div>
  );
}

export function AssistantPanel({ full = false, initialQuestion = null, onOpenReports }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(null);
  const configured = isRagConfigured();
  const asked = useRef(new Set());

  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [history]);

  async function ask(text) {
    const q = String(text || '').trim();
    if (!q || busy) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setHistory((h) => [...h, { id, question: q, pending: true }]);
    setQuestion('');
    setBusy(true);
    const started = performance.now();
    const result = await askRag({ question: q, k: RAG_K_DEFAULT });
    const elapsedMs = performance.now() - started;
    setHistory((h) =>
      h.map((item) =>
        item.id !== id
          ? item
          : result.ok
            ? { ...item, pending: false, answer: result.answer, sources: result.sources, elapsedMs }
            : { ...item, pending: false, error: result.error.message },
      ),
    );
    setBusy(false);
  }

  useEffect(() => {
    if (initialQuestion?.id && !asked.current.has(initialQuestion.id)) {
      asked.current.add(initialQuestion.id);
      ask(initialQuestion.question);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion?.id]);

  return (
    <aside className={`mn-card mn-assistant ${full ? 'full' : ''}`} aria-label="Assistant intelligent">
      <div className="mn-assistant-head">
        <div className="mn-kpi-icon blue"><MessagesSquare size={20} /></div>
        <div>
          <h3>Assistant intelligent</h3>
          <p>Posez une question sur les dégradations routières</p>
        </div>
      </div>

      <div className="mn-assistant-body" ref={bodyRef}>
        {history.length === 0 && (
          <>
            {!configured && (
              <div className="mn-error">
                Service documentaire non connecté : renseignez VITE_RAG_API_URL (API /ask BGE-M3 · FAISS ·
                Qwen2.5-7B-Instruct).
              </div>
            )}
            <div className="mn-suggestions">
              {SUGGESTED_QUESTIONS.map((s) => (
                <button key={s} type="button" className="mn-chip" onClick={() => ask(s)} disabled={busy}>
                  {s}
                </button>
              ))}
            </div>
          </>
        )}

        {history.map((item) => (
          <React.Fragment key={item.id}>
            <div className="mn-bubble-q">{item.question}</div>
            <Answer item={item} />
          </React.Fragment>
        ))}

        <div className="mn-learn">
          <strong>
            <Lightbulb size={14} color="#EAB308" style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Pour en savoir plus
          </strong>
          Vous pouvez consulter le rapport détaillé sur les pathologies des chaussées dans la rubrique
          « Rapports &amp; Synthèses ».
          <button type="button" className="mn-doc-link" onClick={onOpenReports}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={16} /> {REFERENCE_DOCUMENT}
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <form
        className="mn-assistant-form"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Posez votre question…"
          aria-label="Votre question"
          maxLength={500}
        />
        <button type="submit" className="mn-send" disabled={busy || !question.trim()} aria-label="Envoyer">
          <Send size={18} />
        </button>
      </form>
      <div className="mn-assistant-foot">L’assistant s’appuie sur les documents techniques du Ministère.</div>
    </aside>
  );
}

export default AssistantPanel;

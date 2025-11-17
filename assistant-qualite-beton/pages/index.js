import { useEffect, useState } from 'react';

export default function Home() {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [docs, setDocs] = useState([]);

  useEffect(() => {
    fetch('/api/docs')
      .then((res) => res.json())
      .then((data) => setDocs(data.docs || []))
      .catch(() => {});
  }, []);

  const handleAsk = async () => {
    if (!question.trim()) return;
    const q = question.trim();
    setQuestion('');
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: q, sources: [] },
    ]);
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            "Erreur lors de la génération de la réponse. Vérifiez le serveur ou l'API.",
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAsk();
    }
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-title">
          🏗️ Assistant Qualité Béton
          <span className="app-header-badge">chat technique</span>
        </div>
        <div className="app-header-subtitle">
          Posez vos questions sur la mise en œuvre et la qualité du béton.
          Les réponses sont basées uniquement sur les fiches techniques chargées par l&apos;administrateur.
        </div>
      </header>

      <main className="app-main">
        <div className="card">
          <div className="card-left">
            <div className="chat-window">
              {messages.length === 0 && (
                <div className="chat-empty">
                  💬 Commencez par poser une question, par exemple :
                  <div className="pill-row">
                    <span className="pill">
                      Quelle est la hauteur de chute maximale recommandée pour le béton ?
                    </span>
                    <span className="pill">
                      Comment faut-il vibrer un voile selon la procédure ?
                    </span>
                    <span className="pill">
                      Quels sont les délais avant décoffrage ?
                    </span>
                  </div>
                </div>
              )}
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={
                    'chat-message ' +
                    (m.role === 'user'
                      ? 'chat-message-user'
                      : 'chat-message-assistant')
                  }
                >
                  <div className="chat-meta">
                    <span>{m.role === 'user' ? 'Vous' : 'Assistant béton'}</span>
                  </div>
                  <div className="chat-content">{m.content}</div>
                  {m.sources && m.sources.length > 0 && (
                    <div className="chat-sources">
                      <strong>Sources :</strong>{' '}
                      {m.sources.map((s, i) => (
                        <span key={i}>
                          {s.docName}
                          {s.page ? ` (p. ${s.page})` : ''}
                          {i < m.sources.length - 1 ? ', ' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="chat-input-bar">
              <textarea
                className="chat-input"
                placeholder="Posez votre question sur la qualité du béton..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <button
                  className="button"
                  onClick={handleAsk}
                  disabled={loading}
                >
                  {loading ? 'Analyse...' : 'Envoyer'}
                </button>
                <button
                  className="button secondary"
                  type="button"
                  onClick={clearChat}
                  disabled={messages.length === 0}
                >
                  Effacer
                </button>
              </div>
            </div>
          </div>

          <div className="card-right">
            <div style={{ marginBottom: '0.5rem', fontSize: '0.85rem' }}>
              <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
                📚 Documents techniques chargés
              </div>
              <div className="hint">
                Ces fichiers sont ajoutés par l&apos;administrateur. Le chat
                ne répond que sur base de ces contenus.
              </div>
            </div>
            <div className="docs-list">
              {docs.length === 0 && (
                <div className="hint">
                  Aucun document n&apos;est encore disponible. Demandez à
                  l&apos;administrateur d&apos;en ajouter via l&apos;interface /admin.
                </div>
              )}
              {docs.map((doc) => (
                <div key={doc.id} className="doc-item">
                  <div>
                    <div className="doc-name">{doc.name}</div>
                    <div className="doc-meta">
                      {doc.pages ? `${doc.pages} page(s)` : 'Pages : n/c'} ·{' '}
                      {doc.sizeKb ? `${doc.sizeKb} ko` : ''}
                    </div>
                  </div>
                  <div className="badge-doc">PDF</div>
                </div>
              ))}
            </div>
            <div className="upload-section">
              <div className="upload-label">Accès administrateur</div>
              <div className="hint">
                L&apos;interface d&apos;administration pour charger les PDF se
                trouve à l&apos;adresse <code>/admin</code>.
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

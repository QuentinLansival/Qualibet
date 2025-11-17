import { useEffect, useState } from 'react';

export default function Admin() {
  const [docs, setDocs] = useState([]);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  const loadDocs = () => {
    fetch('/api/docs')
      .then((res) => res.json())
      .then((data) => setDocs(data.docs || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erreur upload');
      }
      setMessage('PDF importé et indexé avec succès.');
      setFile(null);
      loadDocs();
    } catch (err) {
      setMessage(err.message || "Erreur lors de l'upload.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-title">
          🏗️ Admin Assistant Qualité Béton
          <span className="app-header-badge">documents</span>
        </div>
        <div className="app-header-subtitle">
          Interface d&apos;administration pour charger les fiches techniques PDF qui alimentent le chat.
        </div>
      </header>

      <main className="app-main">
        <div className="card" style={{ maxWidth: '800px' }}>
          <div className="card-left" style={{ borderRight: 'none' }}>
            <div className="chat-window">
              <h2 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
                📂 Fichiers actuellement indexés
              </h2>
              <div className="docs-list">
                {docs.length === 0 && (
                  <div className="hint">
                    Aucun document pour l&apos;instant. Ajoutez une fiche technique PDF ci-dessous.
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
                <div className="upload-label">Ajouter une nouvelle fiche technique (PDF)</div>
                <form onSubmit={handleUpload}>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFile(e.target.files[0] || null)}
                  />
                  <div className="hint">
                    Le fichier sera stocké côté serveur et son texte sera indexé
                    pour alimenter la chatbox publique.
                  </div>
                  <div style={{ marginTop: '0.5rem' }}>
                    <button
                      className="button"
                      type="submit"
                      disabled={uploading || !file}
                    >
                      {uploading ? 'Import en cours...' : 'Importer et indexer'}
                    </button>
                  </div>
                </form>
                {message && (
                  <div className="hint" style={{ marginTop: '0.5rem' }}>
                    {message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

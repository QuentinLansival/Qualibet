import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';
import fetch from 'node-fetch';

// Charge la liste des documents à partir de data/docs.json
function readDocsMeta() {
  const dataPath = path.join(process.cwd(), 'data', 'docs.json');
  if (!fs.existsSync(dataPath)) return [];
  const raw = fs.readFileSync(dataPath, 'utf8') || '[]';
  return JSON.parse(raw);
}

// Charge le texte des PDFs référencés
async function loadDocsWithText() {
  const metas = readDocsMeta();
  const docs = [];

  for (const meta of metas) {
    try {
      const pdfPath = path.join(process.cwd(), meta.path);
      const buffer = fs.readFileSync(pdfPath);
      const pdfData = await pdfParse(buffer);

      docs.push({
        id: meta.id,
        name: meta.name || path.basename(pdfPath),
        text: pdfData.text || ''
      });
    } catch (e) {
      console.error('Erreur lecture/parse PDF', meta, e);
    }
  }

  return docs;
}

function extractRelevantChunks(question, docs) {
  const keywords = question
    .toLowerCase()
    .split(/[^a-zàâäéèêëîïôöùûüç0-9]+/i)
    .filter((w) => w.length > 3);

  const chunks = [];

  for (const doc of docs) {
    if (!doc.text) continue;
    const parts = doc.text.split(/\n\s*\n/);
    parts.forEach((p) => {
      const lower = p.toLowerCase();
      let score = 0;
      for (const k of keywords) {
        if (lower.includes(k)) score += 1;
      }
      if (score > 0) {
        chunks.push({
          docName: doc.name,
          score,
          text: p.trim()
        });
      }
    });
  }

  chunks.sort((a, b) => b.score - a.score);
  return chunks.slice(0, 6);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const { question } = req.body || {};
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'Question manquante' });
  }

  const docs = await loadDocsWithText();

  if (docs.length === 0) {
    return res.status(200).json({
      answer:
        "Aucun document technique n'est disponible pour le moment. Demandez à l'administrateur d'en ajouter dans le dépôt GitHub.",
      sources: []
    });
  }

  const chunks = extractRelevantChunks(question, docs);

  if (chunks.length === 0) {
    return res.status(200).json({
      answer:
        "Je ne trouve pas cette information dans les documents techniques disponibles.",
      sources: []
    });
  }

  const contextText = chunks
    .map(
      (c, idx) =>
        `Extrait ${idx + 1} (${c.docName}) :\n${c.text}`
    )
    .join('\n\n');

  const systemPrompt = `
Tu es un assistant spécialisé en qualité du béton et mise en oeuvre sur chantier.
Tu dois répondre UNIQUEMENT à partir des extraits de documents fournis dans le contexte.
Si une information ne figure pas dans le contexte, tu réponds explicitement :
"Je ne trouve pas cette information dans les documents techniques disponibles.".
Réponds en français, de manière claire, structurée, et adaptée à des conducteurs de chantier.
  `.trim();

  const openaiKey = process.env.OPENAI_API_KEY;

  if (!openaiKey) {
    const fallbackAnswer =
      "(Mode dégradé – aucune clé OPENAI_API_KEY définie côté serveur)\n\n" +
      "Je peux seulement te montrer les extraits trouvés :\n\n" +
      contextText;
    return res.status(200).json({
      answer: fallbackAnswer,
      sources: chunks.map((c) => ({
        docName: c.docName,
        page: null
      }))
    });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Contexte technique :\n\n${contextText}\n\nQuestion : ${question}`
          }
        ],
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('OpenAI API error', errText);
      return res.status(500).json({
        error: 'Erreur appel OpenAI',
        details: errText
      });
    }

    const data = await response.json();
    const answer =
      data.choices?.[0]?.message?.content ||
      "Je n'ai pas pu générer de réponse avec OpenAI.";

    return res.status(200).json({
      answer,
      sources: chunks.map((c) => ({
        docName: c.docName,
        page: null
      }))
    });
  } catch (e) {
    console.error('Error calling OpenAI', e);
    return res.status(500).json({
      error: 'Erreur interne lors de la génération de la réponse.'
    });
  }
}

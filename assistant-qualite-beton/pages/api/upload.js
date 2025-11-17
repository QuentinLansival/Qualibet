import fs from 'fs';
import path from 'path';
import formidable from 'formidable';
import pdfParse from 'pdf-parse';

export const config = {
  api: {
    bodyParser: false,
  },
};

function readDocs(dataPath) {
  if (!fs.existsSync(dataPath)) return [];
  const raw = fs.readFileSync(dataPath, 'utf8') || '[]';
  return JSON.parse(raw);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const uploadDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const form = formidable({
    multiples: false,
    uploadDir,
    keepExtensions: true,
  });

  form.parse(req, async (err, fields, files) => {
    if (err) {
      console.error('Form parse error', err);
      return res.status(500).json({ error: 'Erreur upload' });
    }

    const file = files.file;
    if (!file) {
      return res.status(400).json({ error: 'Aucun fichier reçu' });
    }

    try {
      const filePath = Array.isArray(file) ? file[0].filepath : file.filepath;
      const originalName = Array.isArray(file) ? file[0].originalFilename : file.originalFilename;

      const buffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(buffer);

      const text = pdfData.text || '';
      const pages = pdfData.numpages || undefined;

      const dataPath = path.join(process.cwd(), 'data', 'docs.json');
      if (!fs.existsSync(path.dirname(dataPath))) {
        fs.mkdirSync(path.dirname(dataPath), { recursive: true });
      }

      const docs = readDocs(dataPath);
      const id = Date.now().toString();

      const stats = fs.statSync(filePath);
      const sizeKb = Math.round(stats.size / 1024);

      docs.push({
        id,
        name: originalName || 'document.pdf',
        path: filePath,
        text,
        pages,
        sizeKb,
      });

      fs.writeFileSync(dataPath, JSON.stringify(docs, null, 2), 'utf8');

      return res.status(200).json({ ok: true, id });
    } catch (e) {
      console.error('Error processing PDF', e);
      return res.status(500).json({ error: 'Erreur traitement PDF' });
    }
  });
}

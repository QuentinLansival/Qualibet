import fs from 'fs';
import path from 'path';

export default function handler(req, res) {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'docs.json');
    if (!fs.existsSync(dataPath)) {
      return res.status(200).json({ docs: [] });
    }
    const raw = fs.readFileSync(dataPath, 'utf8') || '[]';
    const docs = JSON.parse(raw);
    return res.status(200).json({ docs });
  } catch (err) {
    console.error('Error reading docs.json', err);
    return res.status(500).json({ error: 'Erreur lecture docs' });
  }
}

import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize SQLite
  const db = new Database('database.db');
  db.exec(`
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      input TEXT,
      output TEXT,
      metadata TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  app.use(express.json());

  // API Routes
  app.get('/api/history', (req, res) => {
    try {
      const type = req.query.type as string;
      let stmt;
      if (type) {
        stmt = db.prepare('SELECT * FROM history WHERE type = ? ORDER BY timestamp DESC LIMIT 50');
        res.json(stmt.all(type));
      } else {
        stmt = db.prepare('SELECT * FROM history ORDER BY timestamp DESC LIMIT 50');
        res.json(stmt.all());
      }
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/history', (req, res) => {
    try {
      const { type, input, output, metadata } = req.body;
      const stmt = db.prepare('INSERT INTO history (type, input, output, metadata) VALUES (?, ?, ?, ?)');
      const result = stmt.run(type, input, output, JSON.stringify(metadata || {}));
      res.json({ id: result.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/history/:id', (req, res) => {
    try {
      const stmt = db.prepare('DELETE FROM history WHERE id = ?');
      stmt.run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/settings', (req, res) => {
    try {
      const stmt = db.prepare('SELECT * FROM settings');
      const rows = stmt.all();
      const settings: Record<string, string> = {};
      rows.forEach((row: any) => {
        settings[row.key] = row.value;
      });
      res.json(settings);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/settings', (req, res) => {
    try {
      const { key, value } = req.body;
      const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
      stmt.run(key, value);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer().catch(console.error);

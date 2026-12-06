import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import express, { type ErrorRequestHandler, type Express } from 'express';
import { DEFAULT_BOARD_ID } from '../protocol.ts';
import { createScoresStore } from './scores-store.ts';

export interface CreateAppOptions {
  database: DatabaseSync;
  development: boolean;
  browserDir?: string;
}

export function createApp({ database, development, browserDir }: CreateAppOptions): Express {
  const databaseCheck = database.prepare('PRAGMA user_version');
  const scoresStore = createScoresStore(database);
  const app = express();

  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '16kb' }));

  const jsonErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    next(error);
  };
  app.use('/api', jsonErrorHandler);

  app.get('/api/health', (_req, res) => {
    databaseCheck.get();
    res.json({ status: 'ok' });
  });

  app.post('/api/scores', (req, res) => {
    const result = scoresStore.submitScore(req.body);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json(result.data);
  });

  app.get('/api/leaderboard', (req, res) => {
    const rawBoardId = typeof req.query['boardId'] === 'string' && req.query['boardId'].trim()
      ? req.query['boardId'].trim()
      : DEFAULT_BOARD_ID;
    const result = scoresStore.getLeaderboard(rawBoardId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (!development && browserDir) {
    const indexFile = join(browserDir, 'index.html');
    if (!existsSync(indexFile)) {
      throw new Error('Angular build is missing. Run npm run build first.');
    }

    app.use(express.static(browserDir));
    app.get('/{*path}', (req, res, next) => {
      if (!extname(req.path) && req.accepts('html')) {
        res.sendFile(indexFile);
      } else {
        next();
      }
    });
  }

  return app;
}

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { nextStep } from '../shared/campaign.js';
import { AppError, newProject } from './workflow.js';

export function openStore(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      document TEXT NOT NULL
    );
  `);
  const select = db.prepare('SELECT document FROM projects WHERE id = ?');
  const insert = db.prepare('INSERT INTO projects (id, document) VALUES (?, ?)');
  const update = db.prepare('UPDATE projects SET document = ? WHERE id = ?');
  const list = db.prepare('SELECT document FROM projects ORDER BY json_extract(document, \'$.updatedAt\') DESC');

  function get(id) {
    const row = select.get(id);
    if (!row) throw new AppError(404, 'Project not found.', 'not_found');
    return JSON.parse(row.document);
  }

  function checkRevision(project, revision) {
    if (project.revision !== revision) {
      throw new AppError(409, 'This project has newer saved changes. Reload it before trying again.', 'stale_revision');
    }
  }

  return {
    get,
    checkRevision,
    close: () => db.close(),
    list: () => list.all().map(({ document }) => {
      const project = JSON.parse(document);
      return { id: project.id, name: project.name, updatedAt: project.updatedAt, nextStep: nextStep(project) };
    }),
    create(name) {
      const project = newProject(name);
      insert.run(project.id, JSON.stringify(project));
      return project;
    },
    update(id, revision, change) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const saved = get(id);
        checkRevision(saved, revision);
        const project = change(saved);
        if (!isDeepStrictEqual(project, saved)) {
          project.revision += 1;
          project.updatedAt = new Date().toISOString();
          update.run(JSON.stringify(project), id);
        }
        db.exec('COMMIT');
        return project;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

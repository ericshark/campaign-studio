import express from 'express';
import { fileURLToPath } from 'node:url';
import { exampleHandoff, exampleProject } from './example.js';
import { makeHandoff } from './handoff.js';
import { actionSchema, nameSchema } from './schema.js';
import { AppError, applyAction, generationContext, saveGeneration } from './workflow.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const localHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

function download(response, name, content) {
  const filename = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign';
  response.attachment(filename + '-handoff.md').type('text/markdown').send(content);
}

export function createApp({ store, provider }) {
  const app = express();
  const generating = new Set();
  app.disable('x-powered-by');
  app.use((request, response, next) => {
    const host = request.headers.host;
    if (!host || !localHost.test(host)) {
      throw new AppError(403, 'Open the app from its local address.', 'invalid_host');
    }
    response.set('X-Content-Type-Options', 'nosniff');
    response.set('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use('/api', (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (request.method === 'POST') {
      const origin = request.get('origin');
      if (origin && origin !== `http://${request.headers.host}`) {
        throw new AppError(403, 'Open the app directly to make changes.', 'invalid_origin');
      }
      if (!request.is('application/json')) {
        throw new AppError(415, 'Send JSON for this action.', 'invalid_content_type');
      }
    }
    next();
  });
  app.use('/api', express.json({ limit: '512kb' }));

  app.get('/api/projects', (_request, response) => {
    response.json({ projects: store.list(), generationConfigured: provider.configured, model: provider.model });
  });

  app.post('/api/projects', (request, response) => {
    const result = nameSchema.safeParse(request.body?.name);
    if (!result.success) throw new AppError(400, 'Enter a project name up to 100 characters.', 'invalid_name');
    response.status(201).json(store.create(result.data));
  });

  app.get('/api/projects/:id', (request, response) => {
    const { id } = request.params;
    response.json(id === 'example' ? exampleProject : store.get(id));
  });

  app.get('/api/projects/:id/export', (request, response) => {
    if (request.params.id === 'example') return download(response, exampleProject.name, exampleHandoff);
    const project = store.get(request.params.id);
    download(response, project.name, makeHandoff(project));
  });

  app.post('/api/projects/:id/actions', async (request, response) => {
    const { id } = request.params;
    if (id === 'example') throw new AppError(405, 'The built-in example is read-only.', 'read_only');

    const result = actionSchema.safeParse(request.body);
    if (!result.success) throw new AppError(400, 'This project action is incomplete or invalid.', 'invalid_action');
    const action = result.data;
    if (action.type !== 'generate') {
      return response.json(store.update(id, action.revision, (project) => applyAction(project, action)));
    }

    if (generating.has(id)) throw new AppError(409, 'Generation is already running for this project.', 'generation_busy');
    const project = store.get(id);
    store.checkRevision(project, action.revision);
    const context = generationContext(project, action);
    generating.add(id);
    try {
      const output = await provider.generate(action.target, context);
      response.json(store.update(id, action.revision, (saved) => saveGeneration(saved, action.target, output)));
    } finally {
      generating.delete(id);
    }
  });

  app.use('/api', (_request, _response) => {
    throw new AppError(404, 'This API address does not exist.', 'not_found');
  });

  app.get('/sample', (_request, response) => response.sendFile(root + 'sample.html'));
  app.get('/styles.css', (_request, response) => response.sendFile(root + 'styles.css'));
  app.use('/assets', express.static(root + 'assets'));
  app.use(express.static(root + 'dist', {
    setHeaders(response, filename) {
      if (filename.endsWith('.html')) {
        response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      }
    },
  }));

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof AppError) return response.status(error.status).json({ message: error.message, code: error.code });
    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ message: 'The request contains invalid JSON.', code: 'invalid_json' });
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ message: 'The request is too large. Shorten the text and try again.', code: 'request_too_large' });
    }
    console.error(request.method, request.path, error.name);
    response.status(500).json({ message: 'The local app hit an error. Your last saved changes are available.', code: 'server_error' });
  });
  return app;
}

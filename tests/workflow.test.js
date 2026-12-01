import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../server/app.js';
import { createProvider } from '../server/provider.js';
import { openStore } from '../server/store.js';
import { AppError } from '../server/workflow.js';
import { SECTIONS, workflow } from '../shared/campaign.js';
import { cta, generateFixture, intake, proofPlaceholder, protectedDetails, testProvider } from './fixtures.js';

async function start(t, provider = testProvider, store = openStore(':memory:')) {
  const server = createApp({ store, provider }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    store.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = (path, data, options = {}) => fetch(base + '/api' + path, data === undefined ? options : {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...options.headers }, body: JSON.stringify(data),
  });
  return { api, store };
}

async function withStatus(request, status) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return response;
}

async function json(request, status = 200) {
  return (await withStatus(request, status)).json();
}

function action(api, project, data) {
  return api('/projects/' + project.id + '/actions', { ...data, revision: project.revision });
}

const generate = (api, project, target, instruction) => action(api, project, { type: 'generate', target, instruction });

test('a project moves through guarded stages, revisions, review, and export', async (t) => {
  const { api } = await start(t);
  let project = await json(api('/projects', { name: 'Desk tray' }), 201);
  const submit = async (data) => { project = await json(action(api, project, data)); };
  const draft = async (target) => { project = await json(generate(api, project, target)); };

  await withStatus(generate(api, project, 'brief'), 409);
  await withStatus(generate(api, project, 'directions'), 409);
  await withStatus(generate(api, project, 'brandLock'), 409);
  await withStatus(generate(api, project, 'idea'), 409);
  await withStatus(api('/projects/' + project.id + '/export'), 409);

  await submit({ type: 'saveIntake', data: intake() });
  await draft('brief');
  project = await json(action(api, project, { type: 'saveBrief', data: { ...project.brief.data, objective: 'Earn launch inquiries.' } }));
  await draft('directions');
  assert.equal(project.directions.data.items.length, 3);
  await withStatus(generate(api, project, 'brandLock'), 409);
  await submit({ type: 'approveDirection', index: 1 });
  await draft('brandLock');
  await withStatus(generate(api, project, 'creator'), 400);
  await withStatus(generate(api, project, 'creators'), 409);
  await submit({ type: 'approveBrandLock' });

  for (const { id } of SECTIONS) await draft(id);
  assert.equal(project.sections.creators.data.items.length, 3);
  assert.equal(project.sections.photos.data.items.length, 3);
  assert.equal(project.sections.ads.data.hooks.length, 5);
  assert.equal(project.sections.ads.data.staticAds.length, 3);
  assert.equal(project.sections.ads.data.videoAds.length, 3);
  assert.equal(project.sections.social.data.items.length, 7);
  assert.equal(project.sections.landing.data.finalCTA, cta);
  assert.equal(project.sections.landing.data.proof, proofPlaceholder);
  const conflictingLanding = { ...project.sections.landing.data, finalCTA: 'Shop now.' };
  assert.equal((await json(action(api, project, { type: 'saveSection', target: 'landing', data: conflictingLanding }), 409)).code, 'locked_fields');
  await draft('review');
  assert.equal(workflow(project).handoff, true);
  const exportPath = '/projects/' + project.id + '/export';
  const download = await withStatus(api(exportPath), 200);
  assert.match(download.headers.get('content-disposition'), /desk-tray-handoff\.md/);
  const handoff = await download.text();
  for (const text of [cta, proofPlaceholder, protectedDetails, 'Earn launch inquiries.', 'Everything in sight', 'Mention keys and earbuds.']) {
    assert.ok(handoff.includes(text), text);
  }

  await submit({ type: 'saveSection', target: 'idea', data: { concept: 'A place for keys and earbuds.' } });
  assert.equal(project.review.stale, true);
  await withStatus(api(exportPath), 409);
  project = await json(generate(api, project, 'idea', 'A visible place for keys and earbuds.'));
  assert.equal(project.sections.idea.data.concept, 'A visible place for keys and earbuds.');
  await draft('review');
  await withStatus(api(exportPath), 200);

  await submit({ type: 'saveBrandLock', data: { ...project.brandLock.data, tone: 'Conversational.' } });
  assert.equal(project.lockApproved, false);
  assert.equal(project.sections.idea.stale, true);
  assert.equal(project.sections.idea.data.concept, 'A visible place for keys and earbuds.');
  await withStatus(generate(api, project, 'idea'), 409);
  await submit({ type: 'approveBrandLock' });

  await submit({ type: 'saveIntake', data: intake({ audience: 'Hybrid workers' }) });
  assert.equal(project.brief.stale, true);
  assert.equal(project.directions.stale, true);
  assert.equal(project.selectedDirection, null);
  assert.equal(project.brandLock.stale, true);
  await withStatus(generate(api, project, 'directions'), 409);
  await withStatus(api(exportPath), 409);
});

test('duplicate generation and concurrent edits leave the latest saved work intact', async (t) => {
  let release;
  const generation = Promise.withResolvers();
  const provider = {
    ...testProvider,
    async generate(target, context) {
      const output = await generateFixture(target, context);
      return new Promise((resolve) => {
        release = () => resolve(output);
        generation.resolve();
      });
    },
  };
  const { api } = await start(t, provider);
  let project = await json(api('/projects', { name: 'Busy project' }), 201);
  project = await json(action(api, project, { type: 'saveIntake', data: intake() }));
  const pending = generate(api, project, 'brief');
  await generation.promise;
  try {
    assert.equal((await json(generate(api, project, 'brief'), 409)).code, 'generation_busy');
    const save = { type: 'saveIntake', data: intake({ audience: 'A newer audience' }) };
    const updated = await json(action(api, project, save));
    assert.equal(updated.intake.audience, 'A newer audience');
    assert.equal((await json(action(api, project, save), 409)).code, 'stale_revision');
  } finally {
    release();
  }
  assert.equal((await json(pending, 409)).code, 'stale_revision');
  assert.equal((await json(api('/projects/' + project.id))).brief, null);
});

test('invalid results and provider failures preserve the previous valid document and allow a retry', async (t) => {
  let attempts = 0;
  const { api } = await start(t, {
    ...testProvider,
    async generate(target, context) {
      attempts += 1;
      if (attempts === 2) throw new AppError(503, 'Provider quota reached.', 'provider_quota');
      if (attempts === 3) return { incompatible: 'shape' };
      return generateFixture(target, context);
    },
  });
  let project = await json(api('/projects', { name: 'Retry test' }), 201);
  project = await json(action(api, project, { type: 'saveIntake', data: intake() }));
  project = await json(generate(api, project, 'brief'));
  assert.equal((await json(generate(api, project, 'brief'), 503)).code, 'provider_quota');
  assert.equal((await json(generate(api, project, 'brief'), 502)).code, 'invalid_output');
  assert.deepEqual(await json(api('/projects/' + project.id)), project);
  assert.deepEqual(await json(generate(api, project, 'brief')), project);
});

test('SQLite persists project input across reopen and keyless mode supports editing and example export', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'campaign-studio-'));
  const file = join(directory, 'projects.sqlite');
  let saved;
  let store = openStore(file);
  try {
    saved = store.create('Persistent project');
    saved = store.update(saved.id, saved.revision, (project) => ({ ...project, intake: intake() }));
  } finally {
    store.close();
  }
  store = openStore(file);
  const provider = createProvider({});
  const { api } = await start(t, provider, store);
  t.after(() => rmSync(directory, { recursive: true }));

  assert.deepEqual(await json(api('/projects/' + saved.id)), saved);
  assert.equal((await json(api('/projects'))).generationConfigured, false);
  assert.equal((await json(generate(api, saved, 'brief'), 503)).code, 'missing_key');
  const edited = await json(action(api, saved, { type: 'saveIntake', data: intake({ action: 'Join the waitlist' }) }));
  assert.equal(edited.intake.action, 'Join the waitlist');

  const example = await json(api('/projects/example'));
  assert.equal(example.example, true);
  assert.ok(example.sample.landing.includes('Visitor-facing copy'));
  assert.equal((await json(action(api, { id: 'example' }, { type: 'generate', target: 'brief' }), 405)).code, 'read_only');
  const exportResponse = await withStatus(api('/projects/example/export'), 200);
  assert.match(await exportResponse.text(), /Fictional product concept/);
});

test('the loopback API refuses cross-origin project writes', async (t) => {
  const { api } = await start(t);
  assert.equal((await json(api('/projects', { name: 'Cross-origin' }, { headers: { Origin: 'https://example.test' } }), 403)).code, 'invalid_origin');
  assert.deepEqual((await json(api('/projects'))).projects, []);
});

test('the OpenAI adapter requests strict outputs and handles a provider refusal', async () => {
  const context = { intake: intake() };
  const output = await generateFixture('brief', context);
  let refused = false;
  const provider = createProvider({
    apiKey: 'test-key-only',
    fetch: async (url, request) => {
      assert.equal(new URL(url).pathname, '/v1/responses');
      const body = JSON.parse(request.body);
      assert.equal(body.model, 'gpt-6.2-sol');
      assert.equal(body.store, false);
      assert.equal(body.text.format.strict, true);
      assert.deepEqual(JSON.parse(body.input[1].content), context);
      return Response.json({
        status: 'completed',
        output: [{
          type: 'message',
          content: refused
            ? [{ type: 'refusal', refusal: 'I cannot assist with that request.' }]
            : [{ type: 'output_text', text: JSON.stringify(output), annotations: [] }],
        }],
      });
    },
  });
  assert.deepEqual(await provider.generate('brief', context), output);
  refused = true;
  await assert.rejects(provider.generate('brief', context), { code: 'provider_refusal' });
});

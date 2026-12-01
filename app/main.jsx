import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Folder, Layers3, Plus, Settings2 } from 'lucide-react';
import { Alert } from './components.jsx';
import { request, projectLink } from './api.js';
import { Workspace } from './workspace.jsx';
import { nextStep, STEPS } from '../shared/campaign.js';
import './studio.css';

const subscribe = (update) => {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
};

const getHash = () => window.location.hash;
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function Home({ projects, loading, onCreate }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await onCreate(name);
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  }

  return <main className="home page-width" id="main">
    <header className="home-intro">
      <div>
        <h1>Build a campaign.</h1>
        <p>Take one product from a rough idea to a brief, a creative direction, and a handoff your team can produce from.</p>
      </div>
      <button className="button button-primary" type="button" aria-expanded={creating} aria-controls="create-project" onClick={() => setCreating(true)}>
        <Plus size={19} aria-hidden="true" /> New project
      </button>
    </header>

    {creating ? <form id="create-project" className="create-project" onSubmit={submit}>
      <label className="field"><span>Project name</span><input type="text" value={name} maxLength={100} required autoFocus onChange={(event) => setName(event.target.value)} /></label>
      <div className="actions">
        <button type="submit" className="button button-primary" disabled={submitting || !name.trim()}>{submitting ? 'Creating…' : 'Create project'}</button>
        <button type="button" className="button button-quiet" disabled={submitting} onClick={() => setCreating(false)}>Cancel</button>
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
    </form> : null}

    <div className="home-grid">
      <section className="projects" aria-labelledby="projects-heading">
        <div className="surface-heading">
          <h2 id="projects-heading">Your projects</h2>
          {projects.length ? <span className="count">{projects.length}</span> : null}
        </div>
        {loading ? <p className="loading-line" role="status">Loading projects…</p> : projects.length ? <ul className="project-list">
          {projects.map((project) => <li key={project.id}>
            <a href={projectLink(project.id, project.nextStep)}>
              <span className="project-icon"><Folder size={20} aria-hidden="true" /></span>
              <span className="project-name"><strong>{project.name}</strong><span>Updated {dateFormat.format(new Date(project.updatedAt))}</span></span>
              <span className="project-stage">{STEPS.find(({ id }) => id === project.nextStep)?.label}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </li>)}
        </ul> : <div className="project-empty">
          <span className="project-icon"><Folder size={23} aria-hidden="true" /></span>
          <h3>No projects yet</h3>
          <p>Add a product idea to start your first brief.</p>
          <button className="text-link" type="button" onClick={() => setCreating(true)}>Create a project <ArrowRight size={15} aria-hidden="true" /></button>
        </div>}
      </section>
      <aside className="featured" aria-labelledby="example-heading">
        <div className="featured-top"><BookOpen size={16} aria-hidden="true" /> Example campaign</div>
        <div className="featured-image">
          <img src="/assets/cable-roll-master.png" width="1536" height="1024" alt="Open charcoal felt cable roll with three elastic loops and a wrap strap." />
        </div>
        <div className="featured-body">
          <div><h2 id="example-heading">Felt cable roll</h2><p>See how a fictional product moves from brief to finished handoff.</p></div>
          <a className="featured-link" href={projectLink('example', 'handoff')}>Open example <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </aside>
    </div>
    <div className="home-footer"><ArrowDownRight size={17} aria-hidden="true" /> Projects and edits are saved on this machine.</div>
  </main>;
}

function OpenProject({ id, step, section, settings, onSaved }) {
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    request('/projects/' + id, { signal: controller.signal })
      .then(setProject)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [id]);

  if (error) return <main className="page-width standalone" id="main">
    <Alert kind="error">{error}</Alert><a className="button button-secondary" href="#projects">Back to projects</a>
  </main>;
  if (!project) return <main className="page-width standalone" id="main"><p role="status">Loading project…</p></main>;

  return <Workspace project={project} step={step} section={section}
    configured={settings.generationConfigured}
    onSaved={(saved) => {
      setProject(saved);
      onSaved(saved);
    }}
  />;
}

function Setup({ configured, model }) {
  return <main className="page-width setup standalone" id="main">
    <a className="back-link" href="#projects">Projects</a>
    <h1>AI setup</h1>
    <p>Campaign Studio stores projects here. When you request generation, it sends the relevant project text to OpenAI. Your account may be charged for each request.</p>
    <div className="setup-panel">
      <h2>{configured ? 'OpenAI is configured' : 'Connect OpenAI'}</h2>
      <ol>
        <li>Copy <code>.env.example</code> to <code>.env</code> in the project folder.</li>
        <li>Set <code>OPENAI_API_KEY</code> in <code>.env</code>. Keep the key on this machine.</li>
        <li>Restart the app with <code>npm start</code>.</li>
      </ol>
      <p>Model <code>{model || 'gpt-6.2-sol'}</code>. Set <code>OPENAI_MODEL</code> to use a different model.</p>
    </div>
    <a className="button button-primary" href="#projects">Back to projects <ArrowRight size={16} aria-hidden="true" /></a>
  </main>;
}

function Studio() {
  const hash = useSyncExternalStore(subscribe, getHash);
  const [view, id, step, section] = hash.replace(/^#/, '').split('/');
  const [settings, setSettings] = useState({ projects: [], generationConfigured: false, model: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    request('/projects', { signal: controller.signal }).then((data) => {
      setSettings(data);
      setLoading(false);
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      setError(failure.message);
      setLoading(false);
    });
    return () => controller.abort();
  }, []);

  function record(saved) {
    const summary = { id: saved.id, name: saved.name, updatedAt: saved.updatedAt, nextStep: nextStep(saved) };
    setSettings((previous) => ({ ...previous, projects: [summary, ...previous.projects.filter((item) => item.id !== saved.id)] }));
  }

  async function create(name) {
    const saved = await request('/projects', { method: 'POST', body: { name } });
    record(saved);
    window.location.hash = projectLink(saved.id, 'intake');
  }

  const projectView = view === 'project' && /^[a-z0-9-]+$/.test(id ?? '');
  return <>
    <a className="skip-link" href="#main" onClick={(event) => {
      event.preventDefault();
      const main = document.getElementById('main');
      main.tabIndex = -1;
      main.focus();
    }}>Skip to content</a>
    <header className="topbar">
      <div className="topbar-inner page-width">
        <a className="brand" href="#projects"><span className="brand-mark"><Layers3 size={21} aria-hidden="true" /></span>Campaign Studio</a>
        <nav className="topnav" aria-label="Main navigation">
          <a href="#projects" aria-current={!projectView && view !== 'setup' ? 'page' : undefined}>Projects</a>
          <a className="settings-link" href="#setup" aria-current={view === 'setup' ? 'page' : undefined}><Settings2 size={16} aria-hidden="true" />
            {settings.generationConfigured ? 'AI settings' : 'Set up AI'}
          </a>
        </nav>
      </div>
    </header>
    {error ? <div className="page-width app-error"><Alert kind="error">{error}</Alert></div> : null}
    {projectView ? <OpenProject key={id} id={id} step={step} section={section} settings={settings} onSaved={record} />
      : view === 'setup' ? <Setup configured={settings.generationConfigured} model={settings.model} />
      : <Home projects={settings.projects} loading={loading} onCreate={create} />}
  </>;
}

createRoot(document.getElementById('root')).render(<Studio />);

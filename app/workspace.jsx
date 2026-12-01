import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronRight, Download, FileText, LockKeyhole, RefreshCw } from 'lucide-react';
import { current, INTAKE_FIELDS, nextStep, SECTIONS, STEPS, workflow } from '../shared/campaign.js';
import { request, exportLink, projectLink } from './api.js';
import { Alert, Continue, Copy, DocView, EditableDocument, EmptySection, GenerateButton, StepHeading } from './components.jsx';

function Gate({ href, children }) {
  return <div className="gate">
    <LockKeyhole aria-hidden="true" size={20} />
    <div><h3>{children}</h3><a className="text-link" href={href}>Go to required step <ChevronRight size={15} aria-hidden="true" /></a></div>
  </div>;
}

function DraftNote({ document }) {
  return document?.stale ? <Alert>This draft is out of date. Generate a current version to use it in the campaign.</Alert> : null;
}

function Intake({ project, run, busy }) {
  const [draft, setDraft] = useState(() => project.intake);
  const changed = INTAKE_FIELDS.some(({ id }) => draft[id] !== project.intake[id]);
  return <>
    <StepHeading title="Intake" description="Start with the product. Add the details your team already knows." />
    <form className="intake-form" onSubmit={async (event) => {
      event.preventDefault();
      const saved = await run({ type: 'saveIntake', data: draft }, 'Saving intake', 'Intake saved.');
      if (saved) setDraft(saved.intake);
    }}>
      <fieldset className="plain-fieldset" disabled={Boolean(busy)}>
        <div className="intake-fields">
          {INTAKE_FIELDS.map(({ id, label, placeholder }) => <label className={'field ' + (id === 'product' ? 'field-wide' : '')} key={id}>
            <span>{label}{id === 'product' ? <small>Required to generate</small> : null}</span>
            <textarea rows={id === 'product' ? 4 : 3} value={draft[id]} maxLength={5000} placeholder={placeholder}
              onChange={(event) => setDraft({ ...draft, [id]: event.target.value })} />
          </label>)}
        </div>
        {changed && project.brief ? <p className="form-note">Saving changes to intake will mark the brief and downstream work as out of date.</p> : null}
        <div className="stage-footer">
          <button type="submit" className="button button-primary" disabled={!changed}>Save intake</button>
          {project.intake.product && !changed ? <Continue href={projectLink(project.id, 'brief')}>Go to brief</Continue> : null}
        </div>
      </fieldset>
    </form>
  </>;
}

function Brief({ project, configured, run, busy }) {
  const allowed = Boolean(project.intake.product);
  const document = project.brief;
  return <>
    <StepHeading title="Brief" description="Align the campaign around one message, offer, and action."
      actions={allowed ? <GenerateButton configured={configured} disabled={busy} busy={busy === 'brief'}
        onClick={() => run({ type: 'generate', target: 'brief' }, 'brief', 'Brief generated.')}>
        {document ? 'Regenerate brief' : 'Generate brief'}
      </GenerateButton> : null} />
    {!allowed ? <Gate href={projectLink(project.id, 'intake')}>Save a product or idea first.</Gate> : null}
    {allowed && !document ? <EmptySection title="Your creative brief starts here">The draft will identify what you know and flag assumptions for your review.</EmptySection> : null}
    <DraftNote document={document} />
    <EditableDocument document={document} title="brief" disabled={Boolean(busy)}
      onSave={(data) => run({ type: 'saveBrief', data }, 'Saving brief', 'Brief saved.')} />
    {current(document) ? <div className="stage-footer"><Continue href={projectLink(project.id, 'directions')}>Compare creative directions</Continue></div> : null}
  </>;
}

function Directions({ project, configured, run, busy }) {
  const { directions: document, selectedDirection } = project;
  const allowed = current(project.brief);
  return <>
    <StepHeading title="Creative directions" description="Compare three approaches and approve the one your campaign will follow."
      actions={allowed ? <GenerateButton configured={configured} disabled={busy} busy={busy === 'directions'}
        onClick={() => run({ type: 'generate', target: 'directions' }, 'directions', 'Creative directions generated.')}>
        {document ? 'Regenerate directions' : 'Generate directions'}
      </GenerateButton> : null} />
    {!allowed ? <Gate href={projectLink(project.id, 'brief')}>Create a current brief first.</Gate> : null}
    {allowed && !document ? <EmptySection title="Get three distinct options">Each direction includes a hook, a visual world, and a way to carry it through the campaign.</EmptySection> : null}
    <DraftNote document={document} />
    {document ? <>
      <div className="recommendation"><strong>Recommendation</strong><Copy text={document.data.rationale} /></div>
      <div className="direction-list">
        {document.data.items.map(({ title, idea, hook, ...details }, index) => {
          const approved = index === selectedDirection && !document.stale;
          const recommended = index + 1 === Number(document.data.recommendedIndex);
          return <article className={'direction ' + (approved ? 'direction-approved' : '')} key={index}>
            <div className="direction-title">
              <h3>{title}</h3>
              {approved ? <span className="pill complete"><Check size={13} aria-hidden="true" /> Approved</span>
                : recommended ? <span className="pill current">Recommended</span> : null}
            </div>
            <Copy text={idea} />
            <blockquote>{hook}</blockquote>
            <details className="document-details">
              <summary>Explore direction</summary>
              <DocView data={details} />
            </details>
            {!document.stale && !approved ? <button type="button" className="button button-secondary" disabled={Boolean(busy)}
              onClick={() => run({ type: 'approveDirection', index }, 'Approving direction', 'Creative direction approved.')}>
              {selectedDirection === null ? 'Approve direction' : 'Switch to this direction'}
            </button> : null}
          </article>;
        })}
      </div>
    </> : null}
    {current(document) && selectedDirection !== null ? <div className="stage-footer"><Continue href={projectLink(project.id, 'brandLock')}>Go to Brand Lock</Continue></div> : null}
  </>;
}

function BrandLock({ project, configured, run, busy }) {
  const document = project.brandLock;
  const allowed = current(project.directions) && project.selectedDirection !== null;
  return <>
    <StepHeading title="Brand Lock" description="Confirm the promise, visual identity, and protected product details before production."
      actions={allowed ? <GenerateButton configured={configured} disabled={busy} busy={busy === 'brandLock'}
        onClick={() => run({ type: 'generate', target: 'brandLock' }, 'brandLock', 'Brand Lock draft generated.')}>
        {document ? 'Regenerate Brand Lock' : 'Generate Brand Lock'}
      </GenerateButton> : null} />
    {!allowed ? <Gate href={projectLink(project.id, 'directions')}>Approve a creative direction first.</Gate> : null}
    {allowed && !document ? <EmptySection title="Set the creative rules">Every production section will use the same approved Brand Lock.</EmptySection> : null}
    <DraftNote document={document} />
    {project.lockApproved ? <p className="approval-status"><Check size={16} aria-hidden="true" /> Brand Lock approved</p> : null}
    <EditableDocument document={document} title="Brand Lock" disabled={Boolean(busy)}
      onSave={(data) => run({ type: 'saveBrandLock', data }, 'Saving Brand Lock', 'Brand Lock saved. Review and approve it before production.')} />
    {current(document) ? <div className="stage-footer">
      {project.lockApproved ? <Continue href={projectLink(project.id, 'production')}>Start production</Continue>
        : <button type="button" className="button button-primary" disabled={Boolean(busy)}
          onClick={() => run({ type: 'approveBrandLock' }, 'Approving Brand Lock', 'Brand Lock approved. Production is ready.')}>
          <Check size={17} aria-hidden="true" /> Approve Brand Lock
        </button>}
    </div> : null}
  </>;
}

function SectionNav({ project, selected }) {
  return <nav className="section-nav" aria-label="Production sections">
    {SECTIONS.map(({ id, label }) => <a key={id} href={projectLink(project.id, 'production', id)} aria-current={id === selected ? 'page' : undefined}>
      {(project.example || current(project.sections[id])) ? <Check size={14} aria-hidden="true" /> : null}
      {label}
    </a>)}
  </nav>;
}

function RevisionForm({ section, run, disabled }) {
  const [instruction, setInstruction] = useState('');
  return <details className="revision-form">
    <summary><RefreshCw size={15} aria-hidden="true" /> Revise with AI</summary>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!instruction.trim()) return;
      const saved = await run({ type: 'generate', target: section, instruction }, section, 'Section revised. Run review again when production is ready.');
      if (saved) setInstruction('');
    }}>
      <label className="field"><span>What should change?</span><textarea rows={3} maxLength={2000} required value={instruction}
        disabled={disabled} onChange={(event) => setInstruction(event.target.value)} /></label>
      <button type="submit" className="button button-secondary" disabled={disabled || !instruction.trim()}>Generate revision</button>
    </form>
  </details>;
}

function Production({ project, section, configured, run, busy }) {
  const nextSection = SECTIONS.find(({ id }) => !current(project.sections[id]));
  const [initialSection] = useState(() => nextSection ?? SECTIONS[0]);
  const selected = SECTIONS.find(({ id }) => id === section) ?? initialSection;
  const document = project.sections[selected.id];
  const allowed = current(project.brandLock) && project.lockApproved;
  const completed = SECTIONS.filter(({ id }) => current(project.sections[id])).length;

  return <>
    <StepHeading title="Production" description={completed + ' of ' + SECTIONS.length + ' sections current'} />
    {!allowed ? <Gate href={projectLink(project.id, 'brandLock')}>Approve the Brand Lock first.</Gate> : null}
    <SectionNav project={project} selected={selected.id} />
    <div className="section-title">
      <div><h3>{selected.label}</h3><p>{selected.detail}</p></div>
      {allowed ? <GenerateButton configured={configured} disabled={busy} busy={busy === selected.id}
        onClick={() => run({ type: 'generate', target: selected.id }, selected.id, selected.label + ' saved.')}>
        {document ? 'Regenerate section' : 'Generate section'}
      </GenerateButton> : null}
    </div>
    {!document ? <EmptySection title="This section is ready for a draft">Each section uses the approved direction and Brand Lock.</EmptySection> : null}
    <DraftNote document={document} />
    <EditableDocument key={selected.id + project.revision} document={document} title="section" disabled={Boolean(busy)}
      lockedFields={project.intake.evidence ? ['callToAction', 'finalCTA'] : ['callToAction', 'finalCTA', 'proof']}
      onSave={(data) => run({ type: 'saveSection', target: selected.id, data }, 'Saving section', 'Section saved.')} />
    {configured && current(document) ? <RevisionForm key={selected.id} section={selected.id} run={run} disabled={Boolean(busy)} /> : null}
    {completed === SECTIONS.length ? <div className="stage-footer"><Continue href={projectLink(project.id, 'review')}>Go to review</Continue></div>
      : current(document) ? <div className="stage-footer"><Continue href={projectLink(project.id, 'production', nextSection.id)}>Next section</Continue></div> : null}
  </>;
}

function Review({ project, configured, run, busy }) {
  const allowed = workflow(project).production;
  const document = project.review;
  const { findings = [], ...details } = document?.data ?? {};
  return <>
    <StepHeading title="Agency review" description="Check the work against the brief, the Brand Lock, and the evidence."
      actions={allowed ? <GenerateButton configured={configured} disabled={busy} busy={busy === 'review'}
        onClick={() => run({ type: 'generate', target: 'review' }, 'review', 'Campaign review complete.')}>
        {document ? 'Run review again' : 'Review campaign'}
      </GenerateButton> : null} />
    {!allowed ? <Gate href={projectLink(project.id, 'production')}>Complete all six production sections first.</Gate> : null}
    {allowed && !document ? <EmptySection title="Ready for review">The review will flag specific repairs and prepare the production checklist.</EmptySection> : null}
    <DraftNote document={document} />
    {document ? <>
      {!findings.length ? <p className="approval-status"><Check size={16} aria-hidden="true" /> No open findings in this review.</p>
        : <div className="finding-list" aria-label="Review findings">
          {findings.map((finding, index) => <article className="finding" key={index}>
            <div className="direction-title"><h3>{finding.problem}</h3></div>
            <DocView data={{ whyItMatters: finding.whyItMatters, exactRepair: finding.exactRepair }} />
            <a className="text-link" href={projectLink(project.id, 'production', finding.section)}>
              Open {SECTIONS.find(({ id }) => id === finding.section).label.toLowerCase()} <ChevronRight size={15} aria-hidden="true" />
            </a>
          </article>)}
        </div>}
      <div className="document-panel"><DocView data={details} /></div>
    </> : null}
    {current(document) ? <div className="stage-footer"><Continue href={projectLink(project.id, 'handoff')}>Open handoff</Continue></div> : null}
  </>;
}

function Handoff({ project }) {
  const ready = workflow(project).handoff;
  return <>
    <StepHeading title="Campaign handoff" description="Download the approved direction, campaign copy, prompts, and review as one Markdown file." />
    {ready ? <div className="handoff-panel">
      <span className="handoff-icon"><FileText size={27} aria-hidden="true" /></span>
      <div><h3>Ready to export</h3><p>{project.review.data.findings.length
        ? 'Open review findings are included in the handoff.' : 'Your production checklist and approval notes are included.'}</p></div>
      <a className="button button-primary" href={exportLink(project.id)}><Download size={17} aria-hidden="true" /> Download Markdown</a>
    </div> : <Gate href={projectLink(project.id, 'review')}>Complete production and run a current review first.</Gate>}
  </>;
}

function Example({ project, step, section }) {
  const selected = SECTIONS.find(({ id }) => id === section) ?? SECTIONS[0];
  const heading = step === 'handoff' ? 'Campaign handoff' : STEPS.find(({ id }) => id === step).label;

  return <>
    <StepHeading title={heading} description="A finished campaign for a fictional product."
      actions={step === 'handoff' ? <a className="button button-primary" href={exportLink(project.id)}>
        <Download size={17} aria-hidden="true" /> Download Markdown
      </a> : null} />
    {step === 'handoff' ? <figure className="example-figure">
      <img src="/assets/cable-roll-creator-frame.png" alt="A hand selecting the cream cable from the center loop of the felt cable roll." width="1122" height="1402" />
    </figure> : null}
    {step === 'production' ? <SectionNav project={project} selected={selected.id} /> : null}
    <div className="document-panel example-copy"><Copy text={project.sample[step === 'production' ? selected.id : step]} /></div>
    {step === 'handoff' ? <a className="button button-secondary" href="/sample">View landing-page walkthrough <ArrowUpRight size={16} aria-hidden="true" /></a> : null}
  </>;
}

const panels = { intake: Intake, brief: Brief, directions: Directions, brandLock: BrandLock, production: Production, review: Review, handoff: Handoff };

export function Workspace({ project, step: requestedStep, section, configured, onSaved }) {
  const step = Object.hasOwn(panels, requestedStep) ? requestedStep : nextStep(project);
  const Panel = panels[step];
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState(null);
  const content = useRef(null);
  const previousStep = useRef(step);
  const complete = project.example ? Object.fromEntries(STEPS.map(({ id }) => [id, true])) : workflow(project);
  const activeFeedback = feedback?.step === step ? feedback : null;

  useEffect(() => {
    if (previousStep.current !== step) content.current?.focus();
    previousStep.current = step;
  }, [step]);

  async function run(action, label, success) {
    if (busy) return null;
    setBusy(label);
    setFeedback(null);
    try {
      const saved = await request('/projects/' + project.id + '/actions', {
        method: 'POST',
        body: { ...action, revision: project.revision },
      });
      onSaved(saved);
      setFeedback({ step, message: success });
      return saved;
    } catch (error) {
      setFeedback({ step, message: error.message, error: true });
      return null;
    } finally {
      setBusy('');
    }
  }

  return <main className="workspace page-width" id="main">
    <a className="back-link" href="#projects"><ArrowLeft size={15} aria-hidden="true" /> Projects</a>
    <header className="project-heading">
      <h1>{project.name}</h1>
      <span className="project-context">{project.example ? 'Example project' : 'Local project'}</span>
    </header>
    <div className="workspace-grid">
      <aside className="workflow-rail">
        <nav aria-label="Campaign workflow">
          <ol className="workflow-list">
            {STEPS.map(({ id, label }, index) => <li key={id}>
              <a href={projectLink(project.id, id)} aria-current={step === id ? 'step' : undefined}>
                <span className={'step-marker' + (complete[id] ? ' step-complete' : '')} aria-hidden="true">
                  {complete[id] ? <Check size={14} /> : index + 1}
                </span>
                <span>{label}{complete[id] ? <span className="sr-only">, complete</span> : null}</span>
              </a>
            </li>)}
          </ol>
        </nav>
        {!project.example ? <p className="rail-note">{configured
          ? 'Generation sends relevant project text to OpenAI and may incur charges.'
          : <>Browse and edit locally. <a href="#setup">Set up AI</a> to generate a campaign.</>}</p> : null}
      </aside>
      <section className="workspace-content" tabIndex={-1} ref={content} aria-label="Current campaign step">
        {activeFeedback?.error ? <Alert kind="error">{activeFeedback.message}</Alert> : null}
        <p className="sr-only" role="status">{busy ? 'Project action in progress.' : activeFeedback?.message}</p>
        {activeFeedback && !activeFeedback.error ? <p className="save-status"><Check size={15} aria-hidden="true" />{activeFeedback.message}</p> : null}
        {project.example ? <Example project={project} step={step} section={section} />
          : <Panel project={project} section={section} configured={configured} run={run} busy={busy} />}
      </section>
    </div>
  </main>;
}

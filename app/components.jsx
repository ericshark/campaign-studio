import { useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, ArrowRight, LoaderCircle, Pencil, Sparkles } from 'lucide-react';
import { fieldLabel } from '../shared/campaign.js';

const markdownPlugins = [remarkGfm];
const markdownComponents = {
  a({ node, href, ...props }) {
    if (href === 'sample.html') return <a href="/sample" {...props} />;
    if (href?.startsWith('assets/')) return <a href={'/' + href} {...props} />;
    return <a href={href} rel="noreferrer" {...props} />;
  },
  h1({ children }) { return <h3>{children}</h3>; },
  h2({ children }) { return <h3>{children}</h3>; },
  img({ alt }) { return <span>{alt || 'Image reference'}</span>; },
  table({ children }) { return <div className="table-scroll" tabIndex={0} role="region" aria-label="Campaign reference table"><table>{children}</table></div>; },
};

export function Copy({ text }) {
  return <div className="copy"><Markdown remarkPlugins={markdownPlugins} components={markdownComponents}>{text}</Markdown></div>;
}

export function Alert({ children, kind = 'note' }) {
  return <div className={'notice ' + kind} role={kind === 'error' ? 'alert' : undefined}>
    <AlertCircle aria-hidden="true" size={17} /><div>{children}</div>
  </div>;
}

export function StepHeading({ title, description, actions }) {
  return <header className="step-heading">
    <div><h2>{title}</h2><p>{description}</p></div>
    {actions ? <div className="actions">{actions}</div> : null}
  </header>;
}

export function Continue({ href, children }) {
  return <a className="button button-primary" href={href}>{children}<ArrowRight size={16} aria-hidden="true" /></a>;
}

export function GenerateButton({ configured, disabled, busy, onClick, children }) {
  if (!configured) return <a className="button button-secondary" href="#setup">Set up AI</a>;
  const Icon = busy ? LoaderCircle : Sparkles;
  return <button className="button button-primary" type="button" disabled={Boolean(disabled || busy)} onClick={onClick}>
    <Icon size={16} aria-hidden="true" className={busy ? 'spin' : undefined} />
    {busy ? 'Generating…' : children}
  </button>;
}

export function EmptySection({ title, children }) {
  return <div className="empty-section"><h3>{title}</h3><p>{children}</p></div>;
}

export function DocView({ data }) {
  return <div className="document">
    {Object.entries(data).map(([key, value]) => <DocField key={key} name={key} value={value} />)}
  </div>;
}

function DocField({ name, value }) {
  if (typeof value === 'string') {
    return <div className="doc-field"><h3>{fieldLabel(name)}</h3><Copy text={value} /></div>;
  }
  if (!value.length) return null;
  if (typeof value[0] === 'string') {
    return <div className="doc-field"><h3>{fieldLabel(name)}</h3><ol className="text-list">
      {value.map((entry, index) => <li key={index}><Copy text={entry} /></li>)}
    </ol></div>;
  }
  return <div className="doc-group">
    {name === 'items' ? null : <h3>{fieldLabel(name)}</h3>}
    {value.map(({ title, ...entry }, index) => <details className="document-details" open={index === 0} key={index}>
      <summary>{title ?? 'Item ' + (index + 1)}</summary>
      <DocView data={entry} />
    </details>)}
  </div>;
}

function replaceAt(value, path, replacement) {
  if (!path.length) return replacement;
  const [first, ...rest] = path;
  const copy = Array.isArray(value) ? [...value] : { ...value };
  copy[first] = replaceAt(copy[first], rest, replacement);
  return copy;
}

function EditorFields({ data, path = [], onChange, lockedFields }) {
  return Object.entries(data).map(([key, value]) => {
    const field = [...path, key];
    const label = Array.isArray(data) ? 'Item ' + (Number(key) + 1) : fieldLabel(key);
    if (typeof value === 'string') {
      const locked = lockedFields.includes(key);
      return <label className="field" key={key}>
        <span>{label}{locked ? <small>{key === 'proof' ? 'Set in intake' : 'Set in Brand Lock'}</small> : null}</span>
        <textarea value={value} readOnly={locked} required={!locked} rows={value.length > 180 ? 5 : 2} onChange={(event) => onChange(field, event.target.value)} />
      </label>;
    }
    return <fieldset className="editor-group" key={key}>
      <legend>{value.title ?? label}</legend>
      <EditorFields data={value} path={field} onChange={onChange} lockedFields={lockedFields} />
    </fieldset>;
  });
}

export function EditableDocument({ document, title, onSave, disabled, lockedFields = [] }) {
  const [draft, setDraft] = useState(null);
  if (!document) return null;
  if (draft) {
    return <form className="document-editor" onSubmit={async (event) => {
      event.preventDefault();
      if (await onSave(draft)) setDraft(null);
    }}>
      <fieldset disabled={disabled} className="plain-fieldset">
        <EditorFields data={draft} lockedFields={lockedFields} onChange={(path, value) => setDraft((previous) => replaceAt(previous, path, value))} />
        <div className="actions editor-actions">
          <button type="submit" className="button button-primary">Save {title}</button>
          <button type="button" className="button button-quiet" onClick={() => setDraft(null)}>Cancel</button>
        </div>
      </fieldset>
    </form>;
  }
  return <div className="document-panel">
    <DocView data={document.data} />
    {!document.stale && onSave ? <div className="document-tools">
      <button className="button button-secondary button-small" type="button" disabled={disabled} onClick={() => setDraft(document.data)}>
        <Pencil size={14} aria-hidden="true" /> Edit {title}
      </button>
    </div> : null}
  </div>;
}

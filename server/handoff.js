import { fieldLabel, SECTIONS, workflow } from '../shared/campaign.js';
import { AppError } from './workflow.js';

function markdown(value, depth = 3) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    if (value.length === 0) return 'No open findings.';
    if (value.every((entry) => typeof entry === 'string')) {
      return value.map((entry, index) => `${index + 1}. ${entry}`).join('\n');
    }
    return value.map((entry, index) => {
      const { title, ...fields } = entry;
      return `${'#'.repeat(depth)} ${title ?? `Item ${index + 1}`}\n\n${markdown(fields, depth + 1)}`;
    }).join('\n\n');
  }
  return Object.entries(value).map(([key, entry]) => {
    if (key === 'items') return markdown(entry, depth);
    return `${'#'.repeat(depth)} ${fieldLabel(key)}\n\n${markdown(entry, depth + 1)}`;
  }).join('\n\n');
}

export function makeHandoff(project) {
  if (!workflow(project).handoff) {
    throw new AppError(409, 'Complete production and run a current review before exporting.', 'stage_locked');
  }
  const direction = project.directions.data.items[project.selectedDirection];
  return [
    `# ${project.name} — Campaign Handoff`,
    '## Creative brief\n\n' + markdown(project.brief.data),
    '## Approved creative direction\n\n' + markdown(direction),
    '## Brand Lock\n\n' + markdown(project.brandLock.data),
    ...SECTIONS.map(({ id, label }) => `## ${label}\n\n${markdown(project.sections[id].data)}`),
    '## Agency review and production handoff\n\n' + markdown(project.review.data),
  ].join('\n\n') + '\n';
}

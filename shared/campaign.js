export const STEPS = [
  { id: 'intake', label: 'Intake' },
  { id: 'brief', label: 'Brief' },
  { id: 'directions', label: 'Creative directions' },
  { id: 'brandLock', label: 'Brand Lock' },
  { id: 'production', label: 'Production' },
  { id: 'review', label: 'Review' },
  { id: 'handoff', label: 'Handoff' },
];

export const SECTIONS = [
  { id: 'idea', label: 'Big idea', detail: 'Campaign concept' },
  { id: 'creators', label: 'Creator scripts', detail: '3 concepts' },
  { id: 'photos', label: 'Product photography', detail: '3 shot briefs' },
  { id: 'ads', label: 'Paid advertising', detail: '5 hooks · 6 ads' },
  { id: 'landing', label: 'Landing page', detail: 'Full page copy' },
  { id: 'social', label: 'Organic social', detail: '7 posts' },
];

export const INTAKE_FIELDS = [
  { id: 'product', label: 'Product or idea', placeholder: 'What are you selling? Include what it does and what makes it different.' },
  { id: 'audience', label: 'Audience', placeholder: 'Who needs this most? What do they use today?' },
  { id: 'problem', label: 'Problem and desired outcome', placeholder: 'What’s hard today and what should change for the customer?' },
  { id: 'offer', label: 'Offer', placeholder: 'What’s included? Add confirmed terms if you have them.' },
  { id: 'action', label: 'Desired action', placeholder: 'For example, join the waitlist or request a quote.' },
  { id: 'constraints', label: 'Channels and constraints', placeholder: 'Formats, priority assets, timeline, and budget.' },
  { id: 'references', label: 'Reference notes', placeholder: 'Describe each reference and what it should control.' },
  { id: 'protectedDetails', label: 'Protected details', placeholder: 'Name, logo, product appearance, label text, or approved wording.' },
  { id: 'evidence', label: 'Verified evidence', placeholder: 'Enter approved claims and their sources or leave blank for placeholders.' },
];

const LABELS = {
  brandLock: 'Brand Lock',
  bRoll: 'B-roll',
  faq: 'FAQ',
  finalCTA: 'Final call to action',
  items: 'Items',
  staticAds: 'Static ads',
  videoAds: 'Short-form video ads',
};

export function fieldLabel(key) {
  return LABELS[key] ?? key.replace(/([a-z])([A-Z])/g, (_, before, after) => before + ' ' + after.toLowerCase())
    .replace(/^./, (letter) => letter.toUpperCase());
}

export function current(document) {
  return Boolean(document && !document.stale);
}

export function workflow(project) {
  const { intake, brief, directions, selectedDirection, brandLock, lockApproved, sections, review } = project;
  return {
    intake: Boolean(intake.product.trim()),
    brief: current(brief),
    directions: current(directions) && selectedDirection !== null,
    brandLock: current(brandLock) && lockApproved,
    production: SECTIONS.every(({ id }) => current(sections[id])),
    review: current(review),
    handoff: current(review) && SECTIONS.every(({ id }) => current(sections[id])),
  };
}

export function nextStep(project) {
  if (project.example) return 'handoff';
  const complete = workflow(project);
  return STEPS.find(({ id }) => !complete[id])?.id ?? 'handoff';
}

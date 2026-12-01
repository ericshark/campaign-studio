import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { current, INTAKE_FIELDS, SECTIONS, workflow } from '../shared/campaign.js';
import { hasCompleteOutput, schemas } from './schema.js';

export class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function newProject(name) {
  return {
    id: randomUUID(),
    name,
    updatedAt: new Date().toISOString(),
    revision: 0,
    intake: Object.fromEntries(INTAKE_FIELDS.map(({ id }) => [id, ''])),
    brief: null,
    directions: null,
    selectedDirection: null,
    brandLock: null,
    lockApproved: false,
    sections: {},
    review: null,
  };
}

const fresh = (data) => ({ data, stale: false });
const stale = (document) => document && { ...document, stale: true };
const isSection = (target) => SECTIONS.some(({ id }) => id === target);

function invalidateProduction(project) {
  project.sections = Object.fromEntries(
    Object.entries(project.sections).map(([id, document]) => [id, stale(document)]),
  );
  project.review = stale(project.review);
}

function invalidateLock(project) {
  project.brandLock = stale(project.brandLock);
  project.lockApproved = false;
  invalidateProduction(project);
}

function invalidateDirections(project) {
  project.directions = stale(project.directions);
  project.selectedDirection = null;
  invalidateLock(project);
}

function gate(allowed, message) {
  if (!allowed) throw new AppError(409, message, 'stage_locked');
}

export function generationContext(project, { target, instruction }) {
  requireStage(project, target);
  const { intake, brief, directions, brandLock, sections, selectedDirection } = project;

  if (target === 'brief') return { intake };
  if (target === 'directions') return { intake, brief: brief.data };

  const context = {
    intake,
    brief: brief.data,
    direction: directions.data.items[selectedDirection],
  };
  if (target === 'brandLock') return context;

  context.brandLock = brandLock.data;

  if (instruction) {
    gate(isSection(target) && current(sections[target]), 'Generate this section before requesting a targeted revision.');
    context.currentSection = sections[target].data;
    context.revisionInstruction = instruction;
  }
  if (target === 'review') {
    context.campaign = Object.fromEntries(Object.entries(sections).map(([id, document]) => [id, document.data]));
  }
  return context;
}

function requireStage(project, target) {
  if (target === 'brief') {
    gate(Boolean(project.intake.product), 'Save a product or idea first.');
  } else if (target === 'directions') {
    gate(current(project.brief), 'Create a current brief first.');
  } else if (target === 'brandLock') {
    gate(current(project.directions) && project.selectedDirection !== null, 'Approve a creative direction first.');
  } else {
    gate(current(project.brandLock) && project.lockApproved, 'Approve the Brand Lock first.');
    if (target === 'review') {
      gate(workflow(project).production, 'Complete all six production sections first.');
    }
  }
}

function validateDocument(target, data, generation) {
  const result = schemas[target].safeParse(data);
  if (!hasCompleteOutput(result)) {
    throw generation
      ? new AppError(502, 'The model returned an incomplete or invalid result. Your saved work is available. Try again.', 'invalid_output')
      : new AppError(400, 'Complete every field before saving this document.', 'invalid_document');
  }
  return result.data;
}

function retainLockedFields(project, target, data) {
  if (!isSection(target)) return data;
  const callToAction = project.brandLock.data.callToAction;
  const withCallToAction = (item) => ({ ...item, callToAction });

  if (target === 'creators' || target === 'social') {
    return { ...data, items: data.items.map(withCallToAction) };
  }
  if (target === 'ads') {
    return { ...data, staticAds: data.staticAds.map(withCallToAction), videoAds: data.videoAds.map(withCallToAction) };
  }
  if (target === 'landing') {
    return {
      ...data,
      finalCTA: callToAction,
      proof: project.intake.evidence ? data.proof : '[Add verified proof with an approved source.]',
    };
  }
  return data;
}

function writeDocument(project, target, data) {
  if (isSection(target)) {
    if (current(project.sections[target]) && isDeepStrictEqual(project.sections[target].data, data)) return;
    project.sections[target] = fresh(data);
    project.review = stale(project.review);
    return;
  }
  if (current(project[target]) && isDeepStrictEqual(project[target].data, data)) return;
  project[target] = fresh(data);
  if (target === 'brief') invalidateDirections(project);
  if (target === 'directions') {
    project.selectedDirection = null;
    invalidateLock(project);
  }
  if (target === 'brandLock') {
    project.lockApproved = false;
    invalidateProduction(project);
  }
}

function saveDocument(project, target, data) {
  requireStage(project, target);
  const saved = isSection(target) ? project.sections[target] : project[target];
  gate(current(saved), 'Generate a current version before editing.');
  const validated = validateDocument(target, data, false);
  if (!isDeepStrictEqual(retainLockedFields(project, target, validated), validated)) {
    throw new AppError(409, 'Change the call to action in the Brand Lock or add verified proof in intake.', 'locked_fields');
  }
  writeDocument(project, target, validated);
}

export function applyAction(saved, action) {
  const project = structuredClone(saved);

  switch (action.type) {
    case 'saveIntake':
      if (isDeepStrictEqual(project.intake, action.data)) break;
      project.intake = action.data;
      project.brief = stale(project.brief);
      invalidateDirections(project);
      break;
    case 'saveBrief':
      saveDocument(project, 'brief', action.data);
      break;
    case 'approveDirection':
      gate(current(project.directions), 'Generate current creative directions first.');
      if (project.selectedDirection === action.index) break;
      project.selectedDirection = action.index;
      invalidateLock(project);
      break;
    case 'saveBrandLock':
      saveDocument(project, 'brandLock', action.data);
      break;
    case 'approveBrandLock':
      gate(current(project.brandLock), 'Create a current Brand Lock first.');
      project.lockApproved = true;
      break;
    case 'saveSection':
      saveDocument(project, action.target, action.data);
      break;
    default:
      throw new AppError(400, 'Unknown project action.', 'invalid_action');
  }
  return project;
}

export function saveGeneration(saved, target, result) {
  const project = structuredClone(saved);
  const data = validateDocument(target, result, true);
  writeDocument(project, target, retainLockedFields(project, target, data));
  return project;
}

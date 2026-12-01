import { z } from 'zod';
import { INTAKE_FIELDS, SECTIONS } from '../shared/campaign.js';

const strings = (keys) => z.strictObject(Object.fromEntries(keys.split(' ').map((key) => [key, z.string()])));
const list = (keys, count) => z.array(strings(keys)).length(count);

const direction = strings(
  'title idea emotionalAngle hook visualWorld creatorApproach productShotApproach advertisingAngle landingPageConcept socialPotential advantage risk',
);
const adFields = 'title primaryCopy headline supportingCopy callToAction visual awarenessLevel hypothesis';

export const schemas = {
  brief: strings('objective audience problem outcome offer message reasonsToBelieve callToAction deliverables successCriteria campaignSentence assumptions'),
  directions: z.strictObject({
    items: z.array(direction).length(3),
    recommendedIndex: z.enum(['1', '2', '3']),
    rationale: z.string(),
  }),
  brandLock: strings('brandName logo productAppearance promise colors typography tone message callToAction flexible forbidden visualSpecification'),
  idea: strings('concept'),
  creators: z.strictObject({
    items: list('title hook persona setting script shotList onScreenText bRoll productInteraction callToAction imagePrompt videoPrompt', 3),
  }),
  photos: z.strictObject({
    items: list('title composition lighting camera surface protectedDetails negativeConstraints prompt', 3),
  }),
  ads: z.strictObject({
    hooks: z.array(z.string()).length(5),
    staticAds: list(adFields, 3),
    videoAds: list(adFields + ' scriptAndShotSequence', 3),
  }),
  landing: strings('hero problem outcome mechanism benefits howItWorks proof objections offer faq finalCTA'),
  social: z.strictObject({ items: list('title hook copy visual callToAction', 7) }),
  review: z.strictObject({
    findings: z.array(z.strictObject({
      section: z.enum(SECTIONS.map(({ id }) => id)),
      problem: z.string(),
      whyItMatters: z.string(),
      exactRepair: z.string(),
    })),
    assetChecklist: z.string(),
    testingHypotheses: z.string(),
    productionOrder: z.string(),
    pendingApprovals: z.string(),
    executionNotes: z.string(),
  }),
};

export const intakeSchema = z.strictObject(Object.fromEntries(
  INTAKE_FIELDS.map(({ id }) => [id, z.string().trim().max(5000)]),
));

export const nameSchema = z.string().trim().min(1).max(100);
const revision = z.number().int().nonnegative();

export const actionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('saveIntake'), revision, data: intakeSchema }),
  z.strictObject({ type: z.literal('saveBrief'), revision, data: z.unknown() }),
  z.strictObject({ type: z.literal('approveDirection'), revision, index: z.number().int().min(0).max(2) }),
  z.strictObject({ type: z.literal('saveBrandLock'), revision, data: z.unknown() }),
  z.strictObject({ type: z.literal('approveBrandLock'), revision }),
  z.strictObject({ type: z.literal('saveSection'), revision, target: z.enum(SECTIONS.map(({ id }) => id)), data: z.unknown() }),
  z.strictObject({ type: z.literal('generate'), revision, target: z.enum(Object.keys(schemas)), instruction: z.string().trim().max(2000).optional() }),
]);

function allFieldsPresent(value) {
  if (typeof value === 'string') return value.trim().length > 0;
  return Object.values(value).every(allFieldsPresent);
}

export function hasCompleteOutput(result) {
  return result.success && allFieldsPresent(result.data);
}

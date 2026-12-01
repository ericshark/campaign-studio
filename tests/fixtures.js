import { INTAKE_FIELDS } from '../shared/campaign.js';
import { schemas } from '../server/schema.js';

export const promise = 'Keep your essentials in one visible place.';
export const cta = 'Request a launch brief.';
export const protectedDetails = 'Keep the sand-colored finish and two wells.';
export const proofPlaceholder = '[Add verified proof with an approved source.]';

export function intake(overrides = {}) {
  return {
    ...Object.fromEntries(INTAKE_FIELDS.map(({ id }) => [id, ''])),
    product: 'Sand-colored desk tray with two wells',
    audience: 'People who empty their pockets at their desk',
    protectedDetails,
    ...overrides,
  };
}

const fill = (schema, fallback, overrides = {}) => ({
  ...Object.fromEntries(Object.keys(schema.shape).map((key) => [key, fallback])),
  ...overrides,
});

export async function generateFixture(target, context) {
  switch (target) {
    case 'brief':
      return fill(schemas.brief, 'Photo and copy launch for ' + context.intake.product, {
        message: promise, callToAction: cta, reasonsToBelieve: proofPlaceholder,
      });
    case 'directions':
      return {
        items: ['The empty-pocket ritual', 'Everything in sight', 'The working desk'].map((title) =>
          fill(schemas.directions.shape.items.element, title + ' creative approach', { title })),
        recommendedIndex: '2',
        rationale: 'Direction two shows both wells at once.',
      };
    case 'brandLock':
      return fill(schemas.brandLock, 'Warm daylight and matte surfaces.', {
        brandName: 'Test Studio', productAppearance: context.intake.protectedDetails, promise, message: promise, callToAction: cta,
      });
    case 'idea':
      return { concept: context.revisionInstruction || context.brandLock.promise };
    case 'creators':
      return { items: ['Desk demo', 'Founder walkthrough', 'Close-up'].map((title) =>
        fill(schemas.creators.shape.items.element, 'Show both wells in one shot.', { title, callToAction: context.brandLock.callToAction })) };
    case 'photos':
      return { items: ['Studio hero', 'Lifestyle use', 'Campaign detail'].map((title) =>
        fill(schemas.photos.shape.items.element, 'Warm light, matte desk.', { title, protectedDetails: context.brandLock.productAppearance })) };
    case 'ads':
      return {
        hooks: ['Empty your pockets.', 'Two visible wells.', 'Find your keys.', 'Show the finish.', 'Start at the desk.'],
        staticAds: Array.from({ length: 3 }, (_, index) =>
          fill(schemas.ads.shape.staticAds.element, 'See both wells.', { title: 'Static ' + (index + 1), callToAction: cta })),
        videoAds: Array.from({ length: 3 }, (_, index) =>
          fill(schemas.ads.shape.videoAds.element, 'Show the keys going in.', { title: 'Video ' + (index + 1), callToAction: cta })),
      };
    case 'landing':
      return fill(schemas.landing, 'Put the keys and earbuds in separate wells.', {
        hero: promise, proof: 'Unsupported customer claim.', finalCTA: 'Shop now.',
      });
    case 'social':
      return { items: ['Awareness', 'Problem', 'Education', 'Demonstration', 'Brand story', 'Objection', 'Offer'].map((title) =>
        fill(schemas.social.shape.items.element, 'A place for each essential.', { title, callToAction: cta })) };
    case 'review':
      return {
        findings: [{
          section: 'idea',
          problem: 'The line could show a concrete use.',
          whyItMatters: 'Founders want to see what the product does.',
          exactRepair: 'Mention keys and earbuds.',
        }],
        assetChecklist: 'Export six production sections.',
        testingHypotheses: 'Test a desk demo against a voiceover.',
        productionOrder: 'Shoot the studio hero before the creator demo.',
        pendingApprovals: 'Approve the final artwork.',
        executionNotes: 'Render creative outside the app.',
      };
    default:
      throw new Error('Unexpected fixture stage ' + target);
  }
}

export const testProvider = { configured: true, model: 'fixture', generate: generateFixture };

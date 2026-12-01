import { readFileSync } from 'node:fs';

export const exampleHandoff = readFileSync(new URL('../CAMPAIGN.md', import.meta.url), 'utf8');

const sections = new Map(
  exampleHandoff.split(/\n(?=## )/).slice(1).map((section) => {
    const [heading, ...lines] = section.trim().split('\n');
    return [heading.slice(3), lines.join('\n').trim()];
  }),
);

export const exampleProject = {
  id: 'example',
  name: 'Felt cable roll',
  example: true,
  sample: {
    intake: [
      '**Offer.** A creative sprint for one physical-product launch.',
      '**Audience.** Founders with a small team or freelance collaborators.',
      '**Goal.** Earn qualified requests for a launch brief.',
      '**Reference.** A fictional felt cable roll demonstrates the handoff.',
      '**Protected details.** Three black loops, one flat pocket, one wrap strap, and an unbranded charcoal finish.',
    ].join('\n\n'),
    brief: sections.get('Creative brief'),
    directions: [
      '### One product. One campaign.\n\n**Approved and recommended.** Show how the same product detail becomes a creator demo, ad, and page hero. The sample demonstrates what buyers will receive.',
      '### Show the reason to buy\n\nLead with one uninterrupted product demonstration. The action is easy to grasp, while the rest of the campaign needs to appear early to convey the offer.',
      '### The founder’s launch desk\n\nShow a small team turning a product promise into a brief and individual production assignments. The process is recognizable to founders, and the finished work needs equal space.',
    ].join('\n\n'),
    brandLock: sections.get('Brand Lock'),
    idea: sections.get('Campaign map'),
    creators: sections.get('Creator scripts'),
    photos: sections.get('Product photography'),
    ads: sections.get('Paid advertising'),
    landing: sections.get('Landing-page copy and walkthrough'),
    social: sections.get('Seven organic posts'),
    review: sections.get('Review and release handoff'),
    handoff: 'The finished example includes the brief, approved direction, Brand Lock, creator scripts, shot briefs, ads, landing-page copy, posts, and review. Download the Markdown to see the full production handoff.',
  },
};

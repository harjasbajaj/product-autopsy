/**
 * Failure DNA — a fixed taxonomy of recurring strategic failure patterns.
 *
 * The model may ONLY classify into these ids. A closed taxonomy keeps
 * classifications comparable across products (Compare, DNA Library) and
 * stops the model inventing ad-hoc categories.
 */
export interface FailurePattern {
  id: string;
  name: string;
  code: string;
  description: string;
  signals: string[];
}

export const FAILURE_PATTERNS: FailurePattern[] = [
  {
    id: 'no-market-need',
    code: 'NMN',
    name: 'No Market Need',
    description: 'A solution to a problem customers did not feel strongly enough to change behaviour or pay for.',
    signals: ['Low repeat usage', 'Curiosity-driven launch spike', 'Users cannot articulate the problem solved'],
  },
  {
    id: 'price-value-mismatch',
    code: 'PVM',
    name: 'Price–Value Mismatch',
    description: 'Price set well above perceived value, or a free/cheap alternative delivers most of the value.',
    signals: ['Heavy discounting soon after launch', 'Reviews dominated by price', 'Substitutes at a fraction of the cost'],
  },
  {
    id: 'unit-economics',
    code: 'UEC',
    name: 'Broken Unit Economics',
    description: 'Each additional customer or transaction loses money, so growth accelerates losses.',
    signals: ['Subsidised pricing', 'Rising burn with rising usage', 'Funding-dependent survival'],
  },
  {
    id: 'premature-scaling',
    code: 'PSC',
    name: 'Premature Scaling',
    description: 'Spending on scale (marketing, hiring, content, inventory) before product–market fit was proven.',
    signals: ['Large launch budget', 'Big-bang launch', 'Headcount ahead of traction'],
  },
  {
    id: 'distribution-failure',
    code: 'DST',
    name: 'Distribution Failure',
    description: 'A product that could not reach or convert its customers through the channels it chose.',
    signals: ['Low awareness despite spend', 'Channel conflict', 'Dependence on a single partner or store'],
  },
  {
    id: 'ecosystem-cold-start',
    code: 'ECS',
    name: 'Ecosystem Cold Start',
    description: 'Value depended on network effects, developers or content that never reached critical mass.',
    signals: ['Empty marketplaces', 'App gap', 'Developers waiting for users and users waiting for developers'],
  },
  {
    id: 'incumbent-response',
    code: 'INC',
    name: 'Incumbent Counter-Move',
    description: 'A dominant competitor copied, bundled or out-distributed the product.',
    signals: ['Feature cloned by a platform owner', 'Bundled free alternative', 'Price war'],
  },
  {
    id: 'timing',
    code: 'TMG',
    name: 'Wrong Timing',
    description: 'Too early (enabling tech, behaviour or infrastructure not ready) or too late (market already won).',
    signals: ['Enabling technology immature', 'Market already consolidated', 'Later entrants succeed with similar idea'],
  },
  {
    id: 'execution-quality',
    code: 'EXQ',
    name: 'Execution & Quality Failure',
    description: 'Product, reliability, safety or support problems that destroyed trust.',
    signals: ['Recalls or outages', 'Poor reviews on core functionality', 'Missed launch dates'],
  },
  {
    id: 'platform-dependency',
    code: 'PLD',
    name: 'Platform Dependency',
    description: 'Fate controlled by another platform’s policy, API, store or algorithm changes.',
    signals: ['API access revoked', 'Store or policy changes', 'Single-platform distribution'],
  },
  {
    id: 'strategic-drift',
    code: 'SDR',
    name: 'Strategic Drift & Org Dysfunction',
    description: 'Unclear positioning, internal conflict, leadership churn or a parent company losing interest.',
    signals: ['Repeated repositioning', 'Leadership departures', 'Deprioritised by parent'],
  },
  {
    id: 'trust-regulatory',
    code: 'TRG',
    name: 'Trust, Legal & Regulatory Collapse',
    description: 'Privacy, safety, regulatory or integrity failures that made the product untenable.',
    signals: ['Regulatory action', 'Privacy backlash', 'Misrepresentation or fraud allegations'],
  },
];

export const PATTERN_IDS = FAILURE_PATTERNS.map((p) => p.id);

export const patternById = (id: string): FailurePattern | undefined =>
  FAILURE_PATTERNS.find((p) => p.id === id);

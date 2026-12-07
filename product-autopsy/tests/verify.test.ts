import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClaimVerifier, extractFigures, extractQuotes, figureInText } from '../server/verify.js';

const seen = {
  S1: 'Quibi launched on April 6, 2020 and raised $1.75 billion. It shut down in December 2020. Critics called it "a solution in search of a problem".',
  S2: 'Hacker News commenters said the app could not be shared or screenshotted.',
};

test('extractFigures ignores small integers and keeps decimals, years and amounts', () => {
  assert.deepEqual(extractFigures('3 founders raised $1.75 billion in 2020 from 1,000 investors'), ['1.75', '2020', '1000']);
});

test('figureInText is comma-insensitive and does not match inside longer numbers', () => {
  assert.equal(figureInText('1000', 'about 1,000 users'), true);
  assert.equal(figureInText('175', 'raised $1.75 billion'), false);
  assert.equal(figureInText('2020', 'in 2020s'), true);
  assert.equal(figureInText('202', 'in 2020'), false);
});

test('extractQuotes only returns quotes of 4+ words', () => {
  assert.deepEqual(extractQuotes('He said "no" and then “this is a big deal” today'), ['this is a big deal']);
});

test('a cited fact with a figure present in the source stays a fact', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Quibi raised $1.75 billion.', type: 'fact', sourceIds: ['S1'] });
  assert.equal(c.type, 'fact');
  assert.equal(c.flags, undefined);
});

test('an uncited fact is downgraded to hypothesis', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Quibi targeted commuters.', type: 'fact', sourceIds: [] });
  assert.equal(c.type, 'hypothesis');
  assert.ok(c.flags?.includes('uncited'));
});

test('a fact whose figure is not in the cited source is downgraded', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Quibi had 9,000,000 subscribers.', type: 'fact', sourceIds: ['S1'] });
  assert.equal(c.type, 'hypothesis');
  assert.ok(c.flags?.includes('figure-not-in-source'));
});

test('a figure cited from the wrong source is downgraded', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Quibi raised $1.75 billion.', type: 'fact', sourceIds: ['S2'] });
  assert.equal(c.type, 'hypothesis');
});

test('invented source IDs are removed and flagged', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Quibi shut down in December 2020.', type: 'fact', sourceIds: ['S1', 'S42'] });
  assert.deepEqual(c.sourceIds, ['S1']);
  assert.equal(c.type, 'fact');
  assert.ok(c.flags?.includes('invalid-source-removed'));
});

test('a fabricated quote is flagged; a real quote passes', () => {
  const v = new ClaimVerifier(seen);
  const fake = v.claim({ text: 'Critics called it "the worst app ever made".', type: 'fact', sourceIds: ['S1'] });
  assert.equal(fake.type, 'hypothesis');
  assert.ok(fake.flags?.includes('quote-not-in-source'));
  const real = v.claim({ text: 'Critics called it "a solution in search of a problem".', type: 'fact', sourceIds: ['S1'] });
  assert.equal(real.type, 'fact');
});

test('hypotheses with figures absent from all evidence are flagged but keep their type', () => {
  const v = new ClaimVerifier(seen);
  const c = v.claim({ text: 'Churn was probably above 90 percent.', type: 'hypothesis', sourceIds: [] });
  assert.equal(c.type, 'hypothesis');
  assert.ok(c.flags?.includes('figure-not-in-source'));
});

test('recommendations are not figure-checked and unknown types default safely', () => {
  const v = new ClaimVerifier(seen);
  assert.equal(v.claim({ text: 'Price at $4.99 per month.', type: 'recommendation', sourceIds: [] }).flags, undefined);
  assert.equal(v.claim({ text: 'Something', type: 'certainty', sourceIds: [] }).type, 'hypothesis');
});

test('report counts claims, downgrades and cited sources', () => {
  const v = new ClaimVerifier(seen);
  v.claim({ text: 'Quibi raised $1.75 billion.', type: 'fact', sourceIds: ['S1'] });
  v.claim({ text: 'Uncited.', type: 'fact', sourceIds: [] });
  v.claim({ text: 'Do X.', type: 'recommendation', sourceIds: [] });
  const r = v.report(2, ['note']);
  assert.equal(r.totalClaims, 3);
  assert.equal(r.facts, 1);
  assert.equal(r.hypotheses, 1);
  assert.equal(r.recommendations, 1);
  assert.equal(r.downgraded, 1);
  assert.equal(r.sourcesCited, 1);
});

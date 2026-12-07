/**
 * Pipeline tests: the real server code runs against mocked Wikipedia, Hacker
 * News and Gemini (see fixtures.ts). No network, no API cost.
 */
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFetchMock } from './fixtures.js';
import { runAutopsy, clearAutopsyCache } from '../server/autopsy.js';
import { runCompare } from '../server/compare.js';
import { runPremortem } from '../server/premortem.js';
import { rateLimit, resetRateLimits, cleanText, HttpError } from '../server/http.js';
import { parseJsonLoose } from '../server/gemini.js';
import { PATTERN_IDS } from '../shared/taxonomy.js';

let restore: () => void;
before(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  restore = installFetchMock();
});
after(() => restore());
beforeEach(() => clearAutopsyCache());

test('autopsy: retrieves evidence from all three channels and assigns sequential IDs', async () => {
  const stages: string[] = [];
  const d = await runAutopsy('Acme HoloPhone', (s) => stages.push(s));
  const kinds = d.sources.map((s) => s.kind);
  assert.ok(kinds.includes('wikipedia'));
  assert.ok(kinds.includes('web'));
  assert.ok(kinds.includes('hackernews'));
  assert.deepEqual(
    d.sources.map((s) => s.id),
    d.sources.map((_, i) => `S${i + 1}`),
  );
  assert.ok(stages.length >= 4);
});

test('autopsy: verifier downgrades fabricated figures, uncited facts and fake quotes', async () => {
  const d = await runAutopsy('Acme HoloPhone', () => {});
  const all = d.rootCauses.flatMap((r) => r.claims);
  const fakeFigure = all.find((c) => c.text.includes('9,999,999'))!;
  assert.equal(fakeFigure.type, 'hypothesis');
  assert.ok(fakeFigure.flags?.includes('figure-not-in-source'));
  const uncited = all.find((c) => c.text.includes('bundled'))!;
  assert.equal(uncited.type, 'hypothesis');
  const quote = d.sentiment.themes.find((t) => t.theme === 'Hype')!.claim;
  assert.ok(quote.flags?.includes('quote-not-in-source'));
  const good = d.timeline.find((e) => e.title === 'Launch')!.claim;
  assert.equal(good.type, 'fact');
  assert.ok(d.verification.downgraded >= 3);
});

test('autopsy: PMF rationales are always hypotheses and DNA ids are restricted to the taxonomy', async () => {
  const d = await runAutopsy('Acme HoloPhone', () => {});
  assert.equal(d.pmf.scores.length, 6);
  assert.ok(d.pmf.scores.every((s) => s.rationale.type === 'hypothesis'));
  assert.ok(d.dna.every((x) => PATTERN_IDS.includes(x.patternId)));
  assert.ok(!d.dna.some((x) => x.patternId === 'not-a-real-pattern'));
});

test('autopsy: timeline is sorted chronologically', async () => {
  const d = await runAutopsy('Acme HoloPhone', () => {});
  const keys = d.timeline.map((e) => e.sortKey);
  assert.deepEqual(keys, [...keys].sort());
});

test('autopsy: second request is served from cache', async () => {
  await runAutopsy('Acme HoloPhone', () => {});
  const stages: string[] = [];
  await runAutopsy('acme holophone', (s) => stages.push(s));
  assert.deepEqual(stages, ['Retrieved from case archive']);
});

test('autopsy: grounding failure degrades gracefully with a note', async () => {
  restore();
  restore = installFetchMock({ failGrounding: true });
  const d = await runAutopsy('Acme HoloPhone', () => {});
  assert.ok(!d.sources.some((s) => s.kind === 'web'));
  assert.ok(d.verification.notes.some((n) => /quota/i.test(n)));
  restore();
  restore = installFetchMock();
});

test('autopsy: no evidence returns a helpful 404', async () => {
  await assert.rejects(() => runAutopsy('xyzzy made up', () => {}), (e: unknown) => e instanceof HttpError && e.status === 404);
});

test('compare: shared patterns are computed, lessons are forced to hypotheses with no sources', async () => {
  const a = await runAutopsy('Acme HoloPhone', () => {});
  const b = await runAutopsy('Zeta Juice Press', () => {});
  const c = await runCompare(a, b);
  assert.ok(c.sharedPatterns.includes('price-value-mismatch'));
  assert.ok(c.lessons.every((l) => l.type === 'hypothesis' && l.sourceIds.length === 0));
  assert.ok(c.differences.length >= 4);
});

test('compare: rejects malformed input', async () => {
  await assert.rejects(() => runCompare({}, { subject: {} }), (e: unknown) => e instanceof HttpError && e.status === 400);
});

test('premortem: unverifiable analogues are discarded and invalid citations dropped', async () => {
  const p = await runPremortem({ idea: 'A countertop device that suggests recipes on a monthly subscription', customer: 'Home cooks', pricing: '$15/month', channel: 'Online' }, () => {});
  const wikiTitles = p.sources.filter((s) => s.kind === 'wikipedia').map((s) => s.title);
  assert.ok(!wikiTitles.some((t) => /Made Up/i.test(t)));
  assert.ok(p.verification.notes.some((n) => /could not be verified/.test(n)));
  assert.ok(p.analogues.every((a) => p.sources.some((s) => s.id === a.sourceId)));
  assert.ok(!p.analogues.some((a) => a.name === 'Fake Analogue'));
  assert.ok(p.scenarios.every((s) => PATTERN_IDS.includes(s.patternId)));
  assert.ok(p.scenarios.every((s) => s.narrative.type === 'hypothesis'));
});

test('http: rate limiter blocks after the limit', () => {
  resetRateLimits();
  rateLimit('ip', 2);
  rateLimit('ip', 2);
  assert.throws(() => rateLimit('ip', 2), (e: unknown) => e instanceof HttpError && e.status === 429);
});

test('http: cleanText strips control characters and enforces length', () => {
  assert.equal(cleanText('  Google\u0000  Glass\n', 'q', 50), 'Google Glass');
  assert.throws(() => cleanText('x'.repeat(101), 'q', 100));
  assert.throws(() => cleanText(undefined, 'q', 100));
});

test('gemini: parseJsonLoose tolerates code fences and preamble', () => {
  assert.deepEqual(parseJsonLoose('Here you go:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('{"b":2}'), { b: 2 });
});

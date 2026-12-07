/**
 * Test fixtures: a fake `fetch` that impersonates Wikipedia, Hacker News and
 * Gemini, so the real server pipeline can be exercised offline and for free.
 *
 * All fixture products ("Acme HoloPhone", "Zeta Juice Press", …) are FICTIONAL.
 */

const fictionalWiki = (name: string) =>
  `${name} was a consumer product developed by ${name.split(' ')[0]} Labs. It was launched in March 2019 at a price of $499. ` +
  `The company raised $120 million from venture investors before launch. Reviewers praised the industrial design but criticised the price and limited use cases. ` +
  `Sales fell short of internal targets during 2020, and a cheaper competitor from Globex captured most of the market. ` +
  `The company announced that ${name} would be discontinued in October 2021, citing weak demand.`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function dossierFor(name: string) {
  const seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const s = (k: number) => ((seed * (k + 3)) % 7) + 2; // 2..8
  const claim = (text: string, type: string, sourceIds: string[] = ['S1']) => ({ text, type, sourceIds });
  return {
    subject: { name, company: `${name.split(' ')[0]} Labs`, category: 'Consumer hardware', launched: 'March 2019', ended: 'October 2021', status: 'discontinued', oneLiner: `${name} was a premium consumer device.` },
    evidence: { level: 'medium', note: 'One encyclopaedic source and limited community discussion.' },
    verdict: { headline: 'Premium price for an unproven use case', summary: claim('A $499 price combined with a narrow use case limited adoption.', 'hypothesis') },
    timeline: [
      { date: 'March 2019', sortKey: '2019-03', title: 'Launch', phase: 'launch', claim: claim(`${name} launched in March 2019 at a price of $499.`, 'fact') },
      { date: 'Before launch', sortKey: '2019-01', title: 'Funding', phase: 'concept', claim: claim('The company raised $120 million from venture investors.', 'fact') },
      { date: '2020', sortKey: '2020', title: 'Sales miss', phase: 'decline', claim: claim('Sales fell short of internal targets during 2020.', 'fact') },
      { date: 'October 2021', sortKey: '2021-10', title: 'Discontinued', phase: 'shutdown', claim: claim(`${name} was discontinued in October 2021 citing weak demand.`, 'fact') },
    ],
    rootCauses: [
      {
        title: 'Price far above perceived value', patternId: 'price-value-mismatch', severity: 5,
        claims: [
          claim('Reviewers criticised the price.', 'fact'),
          // Deliberately fabricated figure → must be downgraded by the verifier.
          claim('The device sold 9,999,999 units in its first week.', 'fact'),
        ],
      },
      {
        title: 'Cheaper competitor captured the market', patternId: 'incumbent-response', severity: 4,
        claims: [
          claim('A cheaper competitor from Globex captured most of the market.', 'fact'),
          // Deliberately uncited fact → must be downgraded.
          claim('Globex bundled its product with existing subscriptions.', 'fact', []),
        ],
      },
      { title: 'Narrow use case', patternId: 'no-market-need', severity: 3, claims: [claim('Limited use cases suggest the problem was not urgent for most buyers.', 'hypothesis')] },
    ],
    pmf: {
      overall: s(1), label: 'Weak fit',
      scores: ['Problem urgency', 'Target clarity', 'Value proposition', 'Pricing fit', 'Distribution', 'Retention'].map((d, i) => ({ dimension: d, score: s(i), rationale: claim(`${d} assessed from reported reception.`, 'fact') })),
    },
    market: {
      competitors: [{ name: 'Globex', claim: claim('Globex offered a cheaper competing product.', 'fact') }],
      pricing: [{ label: 'Launch price', claim: claim('The launch price was $499.', 'fact') }],
      context: [claim('Investors funded the category heavily before demand was proven.', 'hypothesis')],
    },
    sentiment: {
      overall: 'mixed',
      themes: [
        { theme: 'Admired design', stance: 'positive', prevalence: 'widely reported', claim: claim('Reviewers praised the industrial design.', 'fact') },
        { theme: 'Too expensive', stance: 'negative', prevalence: 'widely reported', claim: claim('Reviewers criticised the price.', 'fact', ['S1', 'S9']) },
        // Deliberately fabricated quote → must be flagged.
        { theme: 'Hype', stance: 'negative', prevalence: 'isolated', claim: claim('One commenter called it "the most pointless gadget of the decade".', 'fact', ['S2']) },
      ],
      note: 'Sentiment evidence is limited to one encyclopaedic summary and a few community comments.',
    },
    dna: [
      { patternId: 'price-value-mismatch', strength: 85, rationale: 'Price dominated criticism.' },
      { patternId: 'incumbent-response', strength: 40 + s(2) * 5, rationale: 'A cheaper rival took share.' },
      { patternId: seed % 2 ? 'premature-scaling' : 'timing', strength: 45, rationale: 'Heavy funding before demand was proven.' },
      { patternId: 'not-a-real-pattern', strength: 99, rationale: 'Must be filtered out.' },
    ],
    resurrection: {
      thesis: 'Relaunch as a focused professional tool before pursuing consumers.',
      strategies: [
        { title: 'Professional beachhead', description: 'Target one professional segment with an urgent need.', rationale: 'Higher willingness to pay.', risk: 'Smaller initial market.' },
        { title: 'Subscription bundle', description: 'Lower upfront price with a paid service tier.', rationale: 'Reduces price objection.', risk: 'Requires recurring value.' },
        { title: 'Platform licensing', description: 'License the technology to an established OEM.', rationale: 'Borrows distribution.', risk: 'Lower margins.' },
      ],
      roadmap: [
        { phase: 'Phase 1 — Validate', horizon: '0–3 months', objectives: ['Interview 30 target users'], kpis: ['Weekly active usage'] },
        { phase: 'Phase 2 — Prove', horizon: '3–9 months', objectives: ['Paid pilot'], kpis: ['Pilot conversion rate'] },
        { phase: 'Phase 3 — Scale', horizon: '9–18 months', objectives: ['Channel partnerships'], kpis: ['CAC payback'] },
      ],
    },
    openQuestions: ['How many units were actually sold?', 'What did retention look like after 90 days?'],
  };
}

function geminiReply(body: any): Response {
  const system: string = body?.systemInstruction?.parts?.[0]?.text ?? '';
  const prompt: string = body?.contents?.[0]?.parts?.[0]?.text ?? '';
  const text = (obj: unknown) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });

  if (body?.tools) {
    if (/xyzzy/i.test(prompt)) return json({ candidates: [{ content: { parts: [{ text: 'No information found.' }] } }] });
    return json({
      candidates: [
        {
          content: { parts: [{ text: 'The product launched in 2019 and was discontinued in 2021 after weak sales.' }] },
          groundingMetadata: {
            webSearchQueries: ['product failure'],
            groundingChunks: [{ web: { uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/fixture1', title: 'example-news.com' } }, { web: { uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/fixture2', title: 'example-tech.com' } }],
            groundingSupports: [
              { segment: { text: 'The product launched in 2019' }, groundingChunkIndices: [0] },
              { segment: { text: 'and was discontinued in 2021 after weak sales.' }, groundingChunkIndices: [0, 1] },
            ],
          },
        },
      ],
    });
  }
  if (system.includes('evidence-based product post-mortem')) {
    const name = prompt.match(/Product under examination: "([^"]+)"/)?.[1] ?? 'Unknown';
    return text(dossierFor(name));
  }
  if (system.includes('compare two product post-mortems')) {
    return text({
      differences: [
        { dimension: 'Pricing', a: 'Premium launch price', b: 'Premium launch price' },
        { dimension: 'Competition', a: 'Lost to a cheaper rival', b: 'Lost to a cheaper rival' },
        { dimension: 'Funding', a: 'Heavily funded', b: 'Heavily funded' },
        { dimension: 'Lifespan', a: 'About two and a half years', b: 'About two and a half years' },
      ],
      lessons: [
        { text: 'Validate willingness to pay before committing to a premium price point.', type: 'hypothesis', sourceIds: [] },
        { text: 'Expect fast followers when the core technology is not defensible.', type: 'fact', sourceIds: ['S1'] },
      ],
      verdict: 'Both products failed on price-value and competition. Neither proved an urgent use case before scaling.',
    });
  }
  if (system.includes('suggest real historical products')) {
    return text({ candidates: ['Acme HoloPhone', 'Zeta Juice Press', 'Totally Made Up Gizmo'] });
  }
  if (system.includes('pre-mortem')) {
    return text({
      summary: 'A subscription device for home cooks. The riskiest assumption is that buyers will pay monthly for recipes.',
      riskIndex: 68,
      scenarios: [
        { title: 'Nobody renewed after month three', patternId: 'no-market-need', likelihood: 4, impact: 5, narrative: { text: 'Novelty faded once the recipe library was explored.', type: 'hypothesis', sourceIds: ['S1'] }, earlyWarnings: ['Falling weekly sessions'], mitigations: ['Test retention with a concierge MVP'] },
        { title: 'Hardware margins never covered support costs', patternId: 'unit-economics', likelihood: 3, impact: 4, narrative: { text: 'Like the $499 HoloPhone, a premium price limited the market.', type: 'hypothesis', sourceIds: ['S1'] }, earlyWarnings: ['Rising support tickets'], mitigations: ['Price the service separately'] },
        { title: 'A kitchen giant shipped it free', patternId: 'incumbent-response', likelihood: 3, impact: 3, narrative: { text: 'An incumbent bundled a similar feature.', type: 'hypothesis', sourceIds: [] }, earlyWarnings: ['Incumbent job postings'], mitigations: ['Own a niche community'] },
        { title: 'Bad pattern', patternId: 'invented', likelihood: 5, impact: 5, narrative: { text: 'Filtered.', type: 'hypothesis', sourceIds: [] }, earlyWarnings: [], mitigations: [] },
      ],
      analogues: [
        { name: 'Acme HoloPhone', sourceId: 'S1', relevance: { text: 'Acme HoloPhone launched in March 2019 at a price of $499.', type: 'fact', sourceIds: ['S1'] } },
        { name: 'Fake Analogue', sourceId: 'S99', relevance: { text: 'Should be dropped.', type: 'fact', sourceIds: ['S99'] } },
      ],
      assumptions: [{ assumption: 'Home cooks will pay monthly', test: 'Landing page with pre-orders', killCriterion: 'Fewer than 2% of visitors pre-order' }],
    });
  }
  return json({ error: { message: 'fixture: unknown request' } }, 400);
}

/** Install a fetch mock. Returns a restore function. */
export function installFetchMock(opts: { failGrounding?: boolean } = {}) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    if (url.hostname === 'en.wikipedia.org') {
      const p = url.searchParams;
      if (p.get('list') === 'search') {
        const q = p.get('srsearch') ?? '';
        if (/made up|xyzzy/i.test(q)) return json({ query: { search: [] } });
        return json({ query: { search: [{ title: q.replace(/\b\w/g, (c) => c.toUpperCase()) }] } });
      }
      const title = p.get('titles') ?? '';
      return json({ query: { pages: [{ title, fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`, extract: fictionalWiki(title) }] } });
    }
    if (url.hostname === 'hn.algolia.com') {
      const q = url.searchParams.get('query') ?? '';
      if (/xyzzy/i.test(q)) return json({ hits: [] });
      if (url.searchParams.get('tags') === 'story') {
        return json({ hits: [{ objectID: '1001', title: `${q} is shutting down`, url: 'https://example.com/news', points: 412, num_comments: 233, created_at: '2021-10-04T12:00:00Z' }] });
      }
      return json({
        hits: [{ objectID: '2002', story_title: `${q} is shutting down`, created_at: '2021-10-04T13:00:00Z', comment_text: `<p>I bought a ${q} at launch. The hardware felt great but I could never justify the price for what it actually did day to day.</p>` }],
      });
    }
    if (url.hostname === 'generativelanguage.googleapis.com') {
      const body = JSON.parse(init?.body ?? '{}');
      if (body.tools && opts.failGrounding) return json({ error: { message: 'quota' } }, 429);
      await new Promise((r) => setTimeout(r, 150));
      return geminiReply(body);
    }
    return json({ error: 'unexpected host ' + url.hostname }, 500);
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

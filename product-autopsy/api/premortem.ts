/**
 * POST /api/premortem  { idea, customer?, pricing?, channel? }
 * Streams NDJSON progress events, then { type: "result", data: Premortem }.
 */
import { getConfig } from '../server/config.js';
import { HttpError, cleanText, clientIp, publicError, rateLimit, readJson, route, startStream } from '../server/http.js';
import { runPremortem } from '../server/premortem.js';

export default route('POST', async (req, res) => {
  const body = await readJson<Record<string, unknown>>(req);
  const input = {
    idea: cleanText(body.idea, 'Idea description', 1200),
    customer: cleanText(body.customer, 'Target customer', 300, false),
    pricing: cleanText(body.pricing, 'Pricing', 300, false),
    channel: cleanText(body.channel, 'Channel', 300, false),
  };
  if (input.idea.length < 20) throw new HttpError(400, 'Describe the idea in at least one full sentence (20+ characters).');
  if (!getConfig().apiKey) throw new HttpError(503, 'GEMINI_API_KEY is not configured on the server.');
  rateLimit(`analysis:${clientIp(req)}`, getConfig().rateLimitPer10Min);

  const emit = startStream(res);
  try {
    const result = await runPremortem(input, (stage, detail) => emit({ type: 'stage', stage, detail }));
    emit({ type: 'result', data: result });
  } catch (err) {
    emit({ type: 'error', error: publicError(err).message });
  }
  res.end();
});

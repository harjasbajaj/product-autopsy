/**
 * POST /api/autopsy  { query: string }
 * Streams NDJSON progress events, then { type: "result", data: Dossier }.
 */
import { runAutopsy } from '../server/autopsy.js';
import { getConfig } from '../server/config.js';
import { HttpError, cleanText, clientIp, publicError, rateLimit, readJson, route, startStream } from '../server/http.js';

export default route('POST', async (req, res) => {
  const body = await readJson<{ query?: unknown }>(req);
  const query = cleanText(body.query, 'Product name', 100);
  if (!getConfig().apiKey) throw new HttpError(503, 'GEMINI_API_KEY is not configured on the server. See README → Deploy.');
  rateLimit(`analysis:${clientIp(req)}`, getConfig().rateLimitPer10Min);

  const emit = startStream(res);
  try {
    const dossier = await runAutopsy(query, (stage, detail) => emit({ type: 'stage', stage, detail }));
    emit({ type: 'result', data: dossier });
  } catch (err) {
    emit({ type: 'error', error: publicError(err).message });
  }
  res.end();
});

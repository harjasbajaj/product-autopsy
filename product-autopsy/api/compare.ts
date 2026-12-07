/** POST /api/compare  { a: Dossier, b: Dossier }  →  Comparison */
import { runCompare } from '../server/compare.js';
import { getConfig } from '../server/config.js';
import { HttpError, clientIp, rateLimit, readJson, route, sendJson } from '../server/http.js';

export default route('POST', async (req, res) => {
  const body = await readJson<{ a?: unknown; b?: unknown }>(req);
  if (!body.a || !body.b) throw new HttpError(400, 'Two autopsy reports are required.');
  if (!getConfig().apiKey) throw new HttpError(503, 'GEMINI_API_KEY is not configured on the server.');
  rateLimit(`analysis:${clientIp(req)}`, getConfig().rateLimitPer10Min);
  sendJson(res, 200, await runCompare(body.a, body.b));
});

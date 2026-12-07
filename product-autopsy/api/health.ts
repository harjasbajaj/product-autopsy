/** GET /api/health → configuration status (never reveals the key). */
import { getConfig } from '../server/config.js';
import { route, sendJson } from '../server/http.js';

export default route('GET', async (_req, res) => {
  const c = getConfig();
  sendJson(res, 200, {
    ok: true,
    configured: Boolean(c.apiKey),
    model: c.model,
    grounding: c.groundingEnabled ? c.groundingModel : null,
  });
});

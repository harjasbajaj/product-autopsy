import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Local dev API bridge.
 *
 * On Vercel, every file in /api is deployed as a serverless function.
 * Locally, this plugin serves the very same handlers from the Vite dev server,
 * so `npm run dev` gives you the full app (frontend + API) with no Vercel CLI.
 */
function localApi(): Plugin {
  return {
    name: 'product-autopsy-local-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '';
        const match = url.match(/^\/api\/([a-z-]+)(?:\?.*)?$/);
        if (!match) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${match[1]}.ts`);
          await mod.default(req, res);
        } catch (err) {
          console.error('[local-api]', err);
          if (!res.headersSent) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
          }
          res.end(JSON.stringify({ error: 'Unknown API route' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Expose .env / .env.local values (e.g. GEMINI_API_KEY) to the local API handlers only.
  // They are never bundled into client code because they lack the VITE_ prefix.
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return {
    plugins: [react(), tailwindcss(), localApi()],
  };
});

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { Readable } from 'node:stream'
import type { ReadableStream } from 'node:stream/web'

// https://vite.dev/config/
// Dev-only routes that run the same files Vercel deploys from api/, so local and production share one implementation.
const devApiRoutes = [
  { pattern: /^\/api\/auth\/./, file: '/api/auth.ts' },
  { pattern: /^\/api\/visualizations\/claim$/, file: '/api/visualizations/claim.ts' },
  { pattern: /^\/api\/visualizations\/share$/, file: '/api/visualizations/share.ts' },
  { pattern: /^\/api\/shared\/image$/, file: '/api/shared/image.ts' },
  { pattern: /^\/api\/shared\/[^/]+$/, file: '/api/shared/[id].ts' },
  { pattern: /^\/g\/[^/]+$/, file: '/api/share-page.ts' },
  { pattern: /^\/api\/chat\/?$/, file: '/api/chat.ts' },
  { pattern: /^\/api\/visualizations\/?$/, file: '/api/visualizations/index.ts' },
  { pattern: /^\/api\/visualizations\/[^/]+$/, file: '/api/visualizations/[id].ts' },
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The API files read their settings from process.env, as they do on Vercel.
  for (const key of [
    'MONGODB_URI', 'MONGODB_DB', 'GOOGLE_GENERATIVE_AI_API_KEY',
    'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL',
  ]) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'api-routes-dev',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
            const route = devApiRoutes.find((r) => r.pattern.test(url.pathname));
            if (!route) return next();
            try {
              const mod = await server.ssrLoadModule(route.file);
              const handler = mod[req.method ?? 'GET'];
              if (typeof handler !== 'function') {
                res.statusCode = 405;
                return res.end();
              }
              const chunks: Buffer[] = [];
              for await (const chunk of req) chunks.push(chunk as Buffer);
              const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && chunks.length > 0;
              const headers = new Headers();
              for (const [key, value] of Object.entries(req.headers)) {
                if (typeof value === 'string') headers.set(key, value);
              }
              const response: Response = await handler(
                new Request(url.href, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined }),
              );
              res.statusCode = response.status;
              response.headers.forEach((value, key) => res.setHeader(key, value));
              // A login sets several cookies, and the loop above would keep only the last one.
              const cookies = response.headers.getSetCookie();
              if (cookies.length) res.setHeader('set-cookie', cookies);
              if (!response.body) return res.end();
              // Stream it, so chat answers appear word by word as they do in production.
              Readable.fromWeb(response.body as ReadableStream).on('error', (err) => res.destroy(err)).pipe(res);
            } catch (err) {
              next(err);
            }
          });
        },
      },
    ],
    define: {
      'process.env.CLIENT_ID': JSON.stringify(env.CLIENT_ID),
      'process.env.CLIENT_SECRET': JSON.stringify(env.CLIENT_SECRET),
    },
    server: {
      proxy: {
        '/api/spotify-token': {
          target: 'https://accounts.spotify.com/api/token',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/spotify-token/, ''),
        }
      }
    }
  }
})
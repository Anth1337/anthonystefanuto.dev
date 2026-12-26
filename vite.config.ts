import { defineConfig, type Connect, type Plugin } from 'vite';
import * as content from './src/content.ts';
import { minimalPage } from './src/minimal-page.ts';

const isMinimal = (url = '') => ['/minimal', '/minimal/'].includes(url.split('?')[0]);

/** The no-JavaScript page at /minimal/, made from content.ts. */
function minimal(): Plugin {
  return {
    name: 'minimal-page',
    configureServer(server) {
      // Loaded on every request, so a refresh shows the latest edits.
      // It skips transformIndexHtml on purpose: that would add Vite's client script.
      server.middlewares.use(async (req, res, next) => {
        if (!isMinimal(req.url)) return next();
        try {
          const { minimalPage } = await server.ssrLoadModule('/src/minimal-page.ts');
          const html = minimalPage(await server.ssrLoadModule('/src/content.ts'));
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(html);
        } catch (error) {
          next(error);
        }
      });
    },
    configurePreviewServer(server) {
      // Without the trailing slash, preview would fall back to the main page.
      const rewrite: Connect.NextHandleFunction = (req, _res, next) => {
        if (isMinimal(req.url)) req.url = '/minimal/index.html';
        next();
      };
      server.middlewares.use(rewrite);
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'minimal/index.html', source: minimalPage(content) });
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [minimal()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

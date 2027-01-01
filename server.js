import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const REDIRECTS = new Map([
  ['/tools/base64', '/tools/base64-encoder/'],
  ['/tools/base64/', '/tools/base64-encoder/'],
  ['/tools/merge-pdf', '/tools/pdf-merge/'],
  ['/tools/merge-pdf/', '/tools/pdf-merge/'],
  ['/tools/split-pdf', '/tools/pdf-split/'],
  ['/tools/split-pdf/', '/tools/pdf-split/'],
  ['/tools/rotate-pdf', '/tools/pdf-rotate/'],
  ['/tools/rotate-pdf/', '/tools/pdf-rotate/'],
  ['/tools/compress-image', '/tools/image-compressor/'],
  ['/tools/compress-image/', '/tools/image-compressor/'],
  ['/tools/resize-image', '/tools/image-resizer/'],
  ['/tools/resize-image/', '/tools/image-resizer/'],
  ['/tools/json-beautifier', '/tools/json-formatter/'],
  ['/tools/json-beautifier/', '/tools/json-formatter/'],
  ['/tools/word-count', '/tools/word-counter/'],
  ['/tools/word-count/', '/tools/word-counter/'],
  ['/tools/uuid', '/tools/uuid-generator/'],
  ['/tools/uuid/', '/tools/uuid-generator/'],
  ['/tools/bmi', '/tools/bmi-calculator/'],
  ['/tools/bmi/', '/tools/bmi-calculator/'],
  ['/tools/emi', '/tools/emi-calculator/'],
  ['/tools/emi/', '/tools/emi-calculator/'],
  ['/tools/mortgage', '/tools/mortgage-calculator/'],
  ['/tools/mortgage/', '/tools/mortgage-calculator/'],
  ['/tools/markdown', '/tools/markdown-preview/'],
  ['/tools/markdown/', '/tools/markdown-preview/'],
  ['/tools/yaml', '/tools/yaml-to-json/'],
  ['/tools/yaml/', '/tools/yaml-to-json/'],
  ['/tools/cron', '/tools/cron-expression-parser/'],
  ['/tools/cron/', '/tools/cron-expression-parser/'],
  ['/tools/python', '/tools/python-playground/'],
  ['/tools/python/', '/tools/python-playground/'],
  ['/tools/js', '/tools/javascript-playground/'],
  ['/tools/js/', '/tools/javascript-playground/'],
  ['/tools/javascript', '/tools/javascript-playground/'],
  ['/tools/javascript/', '/tools/javascript-playground/'],
  ['/tools/compress-pdf', '/tools/pdf-compress/'],
  ['/tools/compress-pdf/', '/tools/pdf-compress/'],
  ['/tools/invoice', '/tools/invoice-generator/'],
  ['/tools/invoice/', '/tools/invoice-generator/'],
  ['/tools/salary', '/tools/salary-calculator/'],
  ['/tools/salary/', '/tools/salary-calculator/'],
  ['/tools/sql', '/tools/sql-formatter/'],
  ['/tools/sql/', '/tools/sql-formatter/'],
  ['/tools/sign-pdf', '/tools/pdf-sign/'],
  ['/tools/sign-pdf/', '/tools/pdf-sign/'],
  ['/tools/svg', '/tools/svg-optimizer/'],
  ['/tools/svg/', '/tools/svg-optimizer/'],
  ['/tools/pomodoro', '/tools/pomodoro-timer/'],
  ['/tools/pomodoro/', '/tools/pomodoro-timer/'],
  ['/tools/gradient', '/tools/css-gradient-generator/'],
  ['/tools/gradient/', '/tools/css-gradient-generator/'],
  ['/tools/favicon', '/tools/favicon-generator/'],
  ['/tools/favicon/', '/tools/favicon-generator/'],
  ['/tools/remove-exif', '/tools/image-exif-remover/'],
  ['/tools/remove-exif/', '/tools/image-exif-remover/'],
  ['/tools/record-voice', '/tools/voice-recorder/'],
  ['/tools/record-voice/', '/tools/voice-recorder/'],
  ['/tools/md-to-pdf', '/tools/markdown-to-pdf/'],
  ['/tools/md-to-pdf/', '/tools/markdown-to-pdf/'],
]);

const BLOCKED_PREFIXES = ['/scripts', '/node_modules', '/docs', '/dist', '/.'];
const BLOCKED_EXACT = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/firebase.json',
  '/vercel.json',
  '/license',
  '/readme.md',
  '/plan.md',
  '/market-research.md',
  '/tool-audit.md',
  '/traffic-measurement.md',
  '/assets/js/registry.js',
  '/assets/js/registry-seo-content.js',
]);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (/^\/tools\/python-playground\/?$/.test(req.path) || req.path === '/assets/js/python-worker.js') {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  }
  const redirectTarget = REDIRECTS.get(req.path);
  if (redirectTarget) {
    return res.redirect(301, redirectTarget);
  }

  const normalized = req.path.toLowerCase();
  if (
    BLOCKED_EXACT.has(normalized) ||
    /^\/[^/]+\.md$/.test(normalized) ||
    BLOCKED_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))
  ) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }

  next();
});

app.use(
  express.static(__dirname, {
    dotfiles: 'ignore',
    index: 'index.html',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.mjs')) {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      } else if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      } else if (filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    },
  })
);

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`iHaveTools server running at http://${HOST}:${PORT}`);
});

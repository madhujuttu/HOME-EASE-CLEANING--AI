import app from '../backend/dist/app.js';

export default function handler(req, res) {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const rewrittenPath = url.searchParams.get('__path');
    if (rewrittenPath) {
      url.searchParams.delete('__path');
      const qs = url.searchParams.toString();
      req.url = rewrittenPath + (qs ? `?${qs}` : '');
    }
  } catch {
    // Keep original req.url if URL parsing fails
  }

  return app(req, res);
}

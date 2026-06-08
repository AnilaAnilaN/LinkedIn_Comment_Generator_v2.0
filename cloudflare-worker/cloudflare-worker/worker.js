const ALLOWED_MODELS = ['llama-3.3-70b-versatile'];
const MAX_TOKENS = 200;
const RATE_LIMIT = 10;        // max requests
const RATE_WINDOW = 60;       // per 60 seconds

export default {
  async fetch(request, env) {

    if (request.method === 'OPTIONS') {
      return corsResponse(null, 204);
    }

    if (request.method !== 'POST') {
      return corsResponse(JSON.stringify({ error: 'Method not allowed' }), 405);
    }

    // ── Rate limiting by IP ───────────────────────────────────────────────────
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const now = Math.floor(Date.now() / 1000);
    const windowKey = Math.floor(now / RATE_WINDOW);
    const kvKey = `rl:${ip}:${windowKey}`;

    let count = 0;
    try {
      const stored = await env.RATE_LIMIT_KV.get(kvKey);
      count = stored ? parseInt(stored) : 0;
    } catch {
      // KV unavailable — fail open, don't block the user
    }

    if (count >= RATE_LIMIT) {
      return corsResponse(JSON.stringify({ error: 'Too many requests. Try again in a minute.' }), 429);
    }

    try {
      await env.RATE_LIMIT_KV.put(kvKey, String(count + 1), { expirationTtl: RATE_WINDOW * 2 });
    } catch {
      // KV write failed — continue anyway
    }

    // ── Parse body ────────────────────────────────────────────────────────────
    let body;
    try {
      body = await request.json();
    } catch {
      return corsResponse(JSON.stringify({ error: 'Invalid JSON' }), 400);
    }

    // ── Secret check ──────────────────────────────────────────────────────────
    if (!body._secret || body._secret !== env.WORKER_SECRET) {
      return corsResponse(JSON.stringify({ error: 'Forbidden' }), 403);
    }
    delete body._secret;

    // ── Sanitise request ──────────────────────────────────────────────────────
    if (!ALLOWED_MODELS.includes(body.model)) {
      body.model = 'llama-3.3-70b-versatile';
    }
    if (!body.max_tokens || body.max_tokens > MAX_TOKENS) {
      body.max_tokens = MAX_TOKENS;
    }

    // ── Forward to Groq ───────────────────────────────────────────────────────
    try {
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${env.GROQ_API_KEY}`
        },
        body: JSON.stringify(body)
      });

      const data = await groqRes.json();
      return corsResponse(JSON.stringify(data), groqRes.status);

    } catch (err) {
      return corsResponse(JSON.stringify({ error: 'Upstream request failed' }), 502);
    }
  }
};

function corsResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    }
  });
}
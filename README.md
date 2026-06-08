# LinkedIn Comment Generator

A Chrome extension that generates human-like LinkedIn comments using Groq's Llama 3.3 70B model. No API key required from users — all inference runs through a Cloudflare Worker proxy.

## What it does

Paste a LinkedIn post, pick a tone, get a comment that sounds like a real person typed it. No "great post!" filler, no em dashes, no copywriter language.

## Features

- 4 tone options: casual, witty, direct, supportive
- Comments are context-aware and specific to the post
- Natural internet shorthand (fr, ngl, tbh, irl) woven in where it fits
- No API key needed for end users
- Groq key stays server-side in a Cloudflare Worker

## Tech stack

- Chrome Extension (Manifest V3)
- Cloudflare Worker (proxy layer)
- Groq API with `llama-3.3-70b-versatile`

---

## Setup

### 1. Deploy the Cloudflare Worker

Make sure you have [Node.js](https://nodejs.org) installed.

```bash
cd cloudflare-worker
npm install -g wrangler
npx wrangler login
npx wrangler secret put GROQ_API_KEY --name linkedin-comment-proxy
npx wrangler secret put WORKER_SECRET --name linkedin-comment-proxy
npx wrangler deploy
```

- `WORKER_SECRET` is any string you make up (e.g. `myapp-secret-123`)
- After deploying, copy the worker URL from the output

**Note on Rate Limiting:** This worker requires a KV namespace. Create one by running:
`npx wrangler kv:namespace create RATE_LIMIT_KV`
Then, copy the ID provided into your `wrangler.toml` under `[[kv_namespaces]]`.

### 2. Configure the extension

Open `linkedin-comment-extension/popup.js` and update the top two lines with your deployed Worker URL and the secret you chose in Step 1:

```js
const WORKER_URL = 'YOUR_WORKER_URL_HERE';
const WORKER_SECRET = 'YOUR_WORKER_SECRET_HERE';
```

### 3. Load in Chrome

1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `linkedin-comment-extension` folder

---

## Project structure

```
cloudflare-worker/
  worker.js        # Proxy that holds your Groq key
  wrangler.toml    # Cloudflare Worker config

linkedin-comment-extension/
  manifest.json    # Chrome extension config
  popup.html       # Extension UI
  popup.js         # Logic + prompt
  content.js       # Empty (no DOM injection needed)
```

---

## Usage

1. Find a LinkedIn post you want to comment on
2. Copy the post text
3. Click the extension icon
4. Paste the text, pick a tone, hit Generate
5. Copy the comment and paste it on LinkedIn

---

## Notes

- The Groq free tier allows 14,400 requests/day and 30 requests/minute
- Built-in rate limiting: The worker uses Cloudflare KV to limit requests per IP (default 10 per minute)
- The worker rejects requests without the correct `_secret` in the body

## License

MIT

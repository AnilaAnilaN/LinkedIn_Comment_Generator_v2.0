// ─── CONFIG ──────────────────────────────────────────────────────────────────
const WORKER_URL = 'YOUR_WORKER_URL_HERE';
const WORKER_SECRET = 'YOUR_WORKER_SECRET_HERE';

const WRITING_GUIDE = `
You write LinkedIn comments. Output ONLY the comment text — no explanation, no quotes, no preamble.

STYLE:
- Write like a real person typing quickly, not a copywriter
- Short punchy sentences. If a sentence needs a comma to hold it together, split it or cut it
- Contractions where they feel natural — skip them if the post is formal or technical
- 1 to 3 sentences max. tight is better than thorough

SHORTHAND (optional — only use if it genuinely fits the post's tone and content):
- "fr", "ngl", "irl", "idk", "tbh", "rn", "lowkey", "fwiw"
- A serious post about loss, layoffs, health, or heavy topics? skip these entirely
- A casual/personal/funny post? one might fit naturally
- Never force them. if you have to think about whether it fits, it doesn't

EACH COMMENT MUST:
- Reference something specific from the post — no generic reactions
- Pick ONE angle: a reaction, a follow-up question, a small pushback, a relatable observation
- Sound like a different person could have written it each time — vary the opener and structure

NEVER USE:
- Em dashes (—)
- "The truth is", "game changer", "revolutionary", "life-changing", "unlock", "supercharge"
- "At the end of the day", "Let that sink in", "This is so..."
- Storytelling openers or dramatic language
- Excessive exclamation marks
- Bullet points, headers, or any formatting
`;

// ─── TONE MAP ─────────────────────────────────────────────────────────────────
const toneInstructions = {
  casual:     'casual and relaxed, like texting a friend',
  witty:      'slightly witty or playful, not trying too hard',
  direct:     'direct and to the point, zero fluff',
  supportive: 'genuine and supportive without being over the top'
};

// ─── STATE ───────────────────────────────────────────────────────────────────
let selectedTone = 'casual';

// ─── DOM REFS ─────────────────────────────────────────────────────────────────
const pasteBtn     = document.getElementById('pasteBtn');
const generateBtn  = document.getElementById('generateBtn');
const copyBtn      = document.getElementById('copyBtn');
const postTextArea = document.getElementById('postText');
const commentOut   = document.getElementById('commentOut');
const resultDiv    = document.getElementById('result');
const statusEl     = document.getElementById('status');

// ─── TONE BUTTONS ─────────────────────────────────────────────────────────────
document.querySelectorAll('.tone-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tone-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedTone = btn.dataset.tone;
  });
});

// ─── STATUS ───────────────────────────────────────────────────────────────────
function showStatus(msg, type) {
  statusEl.textContent = msg;
  statusEl.className = 'status ' + type;
  setTimeout(() => { statusEl.className = 'status'; statusEl.textContent = ''; }, 3000);
}

// ─── PASTE ───────────────────────────────────────────────────────────────────
pasteBtn.addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text.trim()) {
      postTextArea.value = text.trim();
      pasteBtn.textContent = 'Pasted ✓';
      setTimeout(() => { pasteBtn.textContent = '📋 Paste from clipboard'; }, 1500);
    }
  } catch {
    showStatus('Could not read clipboard — paste manually.', 'error');
  }
});

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── GENERATE ────────────────────────────────────────────────────────────────
generateBtn.addEventListener('click', async () => {
  const postText = postTextArea.value.trim();
  if (!postText) {
    showStatus('Paste or type the post text first.', 'error');
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating...';
  resultDiv.style.display = 'none';

  const MAX_RETRIES = 3;
  const RETRY_DELAY = 1500;

  const payload = JSON.stringify({
    _secret: WORKER_SECRET,
    model: 'llama-3.3-70b-versatile',
    max_tokens: 150,
    temperature: 0.92,
    messages: [
      { role: 'system', content: WRITING_GUIDE },
      {
        role: 'user',
        content: `Write a ${toneInstructions[selectedTone]} comment for this LinkedIn post.\nPick ONE specific angle — reaction, question, pushback, or relatable take. Be specific to what's actually being said.\n\nPOST:\n${postText}`
      }
    ]
  });

  try {
    let res;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        if (attempt > 1) {
          generateBtn.textContent = `Retrying... (${attempt}/${MAX_RETRIES})`;
          await sleep(RETRY_DELAY);
        }
        res = await fetch(WORKER_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          signal: AbortSignal.timeout(15000)
        });
        break; // success — exit retry loop
      } catch (fetchErr) {
        if (attempt === MAX_RETRIES) throw fetchErr;
        // continue to next attempt
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Groq error');

    const comment = data.choices?.[0]?.message?.content?.trim();
    if (!comment) throw new Error('Empty response');

    commentOut.value = comment;
    resultDiv.style.display = 'block';

  } catch (err) {
    showStatus(`Something went wrong: ${err.message}`, 'error');
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generate comment';
  }
});

// ─── COPY ────────────────────────────────────────────────────────────────────
copyBtn.addEventListener('click', async () => {
  const text = commentOut.value.trim();
  if (!text) return;
  await navigator.clipboard.writeText(text);
  copyBtn.textContent = 'Copied ✓';
  setTimeout(() => { copyBtn.textContent = 'Copy comment'; }, 1500);
});
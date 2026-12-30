const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const XAI_BASE_URL = 'https://api.x.ai/v1';

function getServerKey() {
  const candidates = [
    process.env.GROQ_API_KEY,
    process.env.GROK_API_KEY,
    process.env.VITE_GROQ_API_KEY,
    process.env.VITE_GROK_API_KEY,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 10) {
      return val.trim();
    }
  }
  return null;
}

function getProviderConfig(key) {
  if (key.startsWith('gsk_')) {
    return {
      baseUrl: GROQ_BASE_URL,
      models: ['qwen/qwen3.8-27b'],
      label: 'Groq Vision (Server Secret)',
    };
  }
  return {
    baseUrl: XAI_BASE_URL,
    models: ['grok-2-vision-1212', 'grok-4'],
    label: 'xAI Grok Vision (Server Secret)',
  };
}

export default async function handler(req, res) {
  const apiKey = getServerKey();

  if (req.method === 'GET') {
    if (!apiKey) {
      return res.status(200).json({ configured: false, active: false, message: 'Server GROQ_API_KEY not set.' });
    }
    const { baseUrl, label } = getProviderConfig(apiKey);
    try {
      const checkRes = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!checkRes.ok) {
        const err = await checkRes.json().catch(() => null);
        return res.status(200).json({
          configured: true,
          active: false,
          message: err?.error?.message || err?.error || `HTTP ${checkRes.status}`,
        });
      }
      return res.status(200).json({ configured: true, active: true, label });
    } catch (err) {
      return res.status(200).json({ configured: true, active: false, message: err?.message || 'Network check failed' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!apiKey) {
    return res.status(501).json({ error: 'Server GROQ_API_KEY is not configured.' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const { imageDataUrl, prompt } = body;

  if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Invalid imageDataUrl payload.' });
  }
  if (typeof prompt !== 'string' || prompt.trim().length < 10) {
    return res.status(400).json({ error: 'Invalid prompt payload.' });
  }

  const { baseUrl, models, label } = getProviderConfig(apiKey);
  let lastError = 'Vision request failed';

  for (const model of models) {
    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: imageDataUrl } },
                { type: 'text', text: prompt },
              ],
            },
          ],
        }),
      });

      if (!upstream.ok) {
        const errBody = await upstream.json().catch(() => null);
        lastError = errBody?.error?.message || errBody?.error || `HTTP ${upstream.status}`;
        if (upstream.status === 401 || upstream.status === 403) {
          return res.status(upstream.status).json({ error: lastError });
        }
        continue;
      }

      const data = await upstream.json();
      const content = data?.choices?.[0]?.message?.content;
      if (content) {
        return res.status(200).json({ content, engine: label, model });
      }
    } catch (err) {
      lastError = err?.message || String(err);
    }
  }

  return res.status(502).json({ error: lastError });
}

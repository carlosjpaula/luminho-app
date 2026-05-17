// Vercel Serverless Function — proxy seguro para Anthropic e ElevenLabs

export const config = {
  api: {
    bodyParser: { sizeLimit: '10mb' },
  },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Service');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const service = req.headers['x-service'] || 'anthropic';

  if (service === 'elevenlabs') {
    const xiKey = process.env.ELEVENLABS_API_KEY;
    if (!xiKey) return res.status(503).json({ error: 'ELEVENLABS_API_KEY não configurada (opcional)' });

    const voiceId = req.body?.voice_id || 'EXAVITQu4vr4xnSDxMaL';
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream`, {
        method: 'POST',
        headers: { 'xi-api-key': xiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: req.body.text,
          model_id: req.body.model_id || 'eleven_multilingual_v2',
          voice_settings: req.body.voice_settings || { stability: 0.45, similarity_boost: 0.82, style: 0.3, use_speaker_boost: true },
        }),
      });
      if (!r.ok) {
        const t = await r.text();
        return res.status(r.status).json({ error: 'ElevenLabs: ' + t });
      }
      const buf = Buffer.from(await r.arrayBuffer());
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(buf);
    } catch (err) {
      return res.status(500).json({ error: 'ElevenLabs error: ' + err.message });
    }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'ANTHROPIC_API_KEY nao configurada no Vercel. Vá em Settings > Environment Variables.',
    });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(req.body),
    });
    const data = await r.json();
    return res.status(r.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: 'Erro de conexão: ' + err.message });
  }
}

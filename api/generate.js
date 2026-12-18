module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' });
  }

  // Daftar model yang akan dicoba secara berurutan jika salah satu sedang penuh
  const models = [
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash'
  ];

  let lastError = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body),
      });

      const data = await response.json();

      if (response.ok) {
        return res.status(200).json(data);
      }

      // Jika sedang high demand / overload (503 atau 429), lanjut ke model berikutnya
      if (response.status === 503 || response.status === 429) {
        lastError = data;
        continue;
      }

      return res.status(response.status).json(data);
    } catch (err) {
      lastError = { error: err.message };
    }
  }

  return res.status(503).json(
    lastError || { error: 'Semua model sedang sibuk. Silakan coba lagi beberapa saat lagi.' }
  );
};

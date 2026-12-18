module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
  const maxRetries = 5;
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body),
      });

      const data = await response.json();

      if (response.ok) {
        return res.status(200).json(data);
      }

      // Jika sibuk (503) atau kena limit sesaat (429), tunggu sebentar lalu coba lagi
      if ((response.status === 503 || response.status === 429) && attempt < maxRetries) {
        lastError = data;
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }

      return res.status(response.status).json(data);
    } catch (err) {
      lastError = { error: err.message };
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }

  return res.status(503).json(
    lastError || { error: 'Server AI sedang sibuk. Silakan coba lagi beberapa saat lagi.' }
  );
};

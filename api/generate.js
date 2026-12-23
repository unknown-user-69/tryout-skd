export default async function handler(req, res) {
  // Hanya izinkan metode POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' });
  }

  // Ambil payload dari frontend (useSmartModel tetap diabaikan agar selalu memakai model terbaru yang tersedia)
  const { useSearch, useSmartModel, ...bodyPayload } = req.body || {};

  const model = 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  // Jika mode pencarian aturan aktif, tambahkan tool Google Search & hapus responseMimeType JSON
  // (Karena API Gemini tidak mengizinkan google_search digabung langsung dengan responseMimeType: application/json)
  if (useSearch) {
    bodyPayload.tools = [{ google_search: {} }];
    if (bodyPayload.generationConfig && bodyPayload.generationConfig.responseMimeType) {
      delete bodyPayload.generationConfig.responseMimeType;
    }
  }

  const maxRetries = 5;
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = await response.json();

      if (response.ok) {
        return res.status(200).json(data);
      }

      // Jika error 429 (rate limit) atau 503 (high demand), coba lagi setelah jeda bertahap
      if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
        const delayMs = attempt * 3000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        lastError = data;
        continue;
      }

      return res.status(response.status).json(data);
    } catch (err) {
      lastError = { error: err.message || 'Terjadi kesalahan koneksi ke server AI.' };
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
        continue;
      }
    }
  }

  return res.status(503).json(lastError || { error: 'Server AI sedang sibuk setelah beberapa kali percobaan.' });
}

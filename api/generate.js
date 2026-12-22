export default async function handler(req, res) {
  // Hanya izinkan metode POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' });
  }

  // Ambil payload dan parameter tambahan dari frontend
  const { useSearch, useSmartModel, ...bodyPayload } = req.body || {};

  // TIU & TWK HOTS pakai model lebih teliti (gemini-2.5-flash), TKP & cek aturan tetap pakai flash-lite
  const model = useSmartModel ? 'gemini-2.5-flash' : 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  // Jika mode pencarian aturan aktif, tambahkan tool Google Search & hapus responseMimeType JSON
  // (Karena API Gemini tidak mengizinkan google_search digabung langsung dengan responseMimeType: application/json)
  if (useSearch) {
    bodyPayload.tools = [{ google_search: {} }];
    if (bodyPayload.generationConfig && bodyPayload.generationConfig.responseMimeType) {
      delete bodyPayload.generationConfig.responseMimeType;
    }
  }

  const maxRetries = 3;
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

      // Jika error 429 (rate limit) atau 503 (high demand), coba lagi setelah jeda
      if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
        const delayMs = attempt * 2000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        lastError = data;
        continue;
      }

      return res.status(response.status).json(data);
    } catch (err) {
      lastError = { error: err.message || 'Terjadi kesalahan koneksi ke server AI.' };
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        continue;
      }
    }
  }

  return res.status(503).json(lastError || { error: 'Server AI sedang sibuk setelah beberapa kali percobaan.' });
}

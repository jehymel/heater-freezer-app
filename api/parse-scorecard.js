// api/parse-scorecard.js
// Vercel Serverless Function: parses a golf scorecard photo using Gemini and returns structured JSON (including per-hole yardages per tee).

const MODELS_TO_TRY = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({
      error: 'Missing GEMINI_API_KEY in Vercel Environment Variables.'
    });
  }

  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'No scorecard image provided.' });
    }

    const prompt = `You are a golf scorecard parser. Extract the course details, all tee boxes (including each hole's yardage for every tee box), and the 18-hole Pars and Handicap/Stroke Indexes (SI) from this scorecard image.

Return ONLY valid JSON with this exact structure:
{
  "courseName": "Course Name (or empty string if not visible)",
  "tees": [
    {
      "name": "Blue",
      "yardage": "6,420 yds",
      "rating": "71.2",
      "slope": "128",
      "usesWomensCard": false,
      "holeYardages": [385, 512, 168, 410, 425, 190, 370, 530, 405, 395, 520, 175, 430, 360, 415, 155, 505, 410]
    }
  ],
  "mensHoles": [
    { "number": 1, "par": 4, "si": 7 }
  ],
  "womensHoles": [
    { "number": 1, "par": 4, "si": 9 }
  ]
}

Rules:
- mensHoles MUST have exactly 18 items (holes 1 through 18) with integer par (3, 4, or 5) and integer si (1 through 18).
- If the scorecard only has one Par row and one Handicap/SI row, put those in mensHoles and leave womensHoles as an empty array [].
- If the scorecard has separate Ladies/Women's Par or Handicap rows, include womensHoles (18 items) and set usesWomensCard: true on women's/forward tees.
- Include every tee box shown on the card in the tees array.
- For each tee box, holeYardages MUST be an array of 18 integers (yardage for holes 1 through 18). If a hole's yardage is not readable or not shown, use null for that hole.
- If total yardage, rating, or slope is missing, use an empty string "".`;

    let data = null;
    const errors = [];

    for (const model of MODELS_TO_TRY) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: imageBase64
                    }
                  }
                ]
              }
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1
            }
          })
        }
      );

      if (geminiRes.ok) {
        data = await geminiRes.json();
        break;
      }

      const errText = await geminiRes.text();
      console.error(`Gemini API error (${model}):`, errText);
      try {
        const errJson = JSON.parse(errText);
        errors.push(`${model}: ${errJson?.error?.message || geminiRes.status}`);
      } catch {
        errors.push(`${model}: HTTP ${geminiRes.status}`);
      }
    }

    if (!data) {
      return res.status(502).json({ error: errors.join(' | ') });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'No data returned from AI vision service.' });
    }

    const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanedText);

    const normalizeHoles = (list) => {
      if (!Array.isArray(list) || list.length === 0) return [];
      const byNum = {};
      list.forEach((h, idx) => {
        const num = Number(h?.number) || idx + 1;
        byNum[num] = {
          number: num,
          par: Math.min(5, Math.max(3, Math.round(Number(h?.par) || 4))),
          si: Math.min(18, Math.max(1, Math.round(Number(h?.si) || num)))
        };
      });
      return Array.from({ length: 18 }, (_, i) => byNum[i + 1] || { number: i + 1, par: 4, si: i + 1 });
    };

    const normalizeHoleYardages = (arr) => {
      if (!Array.isArray(arr)) return Array(18).fill(null);
      return Array.from({ length: 18 }, (_, i) => {
        const n = Number(arr[i]);
        return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
      });
    };

    const mensHoles = normalizeHoles(parsed.mensHoles);
    const womensHoles = normalizeHoles(parsed.womensHoles);
    const tees =
      Array.isArray(parsed.tees) && parsed.tees.length > 0
        ? parsed.tees.map((t) => {
            const holeYardages = normalizeHoleYardages(t?.holeYardages);
            const sumYds = holeYardages.reduce((s, y) => s + (y || 0), 0);
            const fallbackYds = sumYds > 0 ? `${sumYds.toLocaleString()} yds` : '';
            return {
              name: String(t?.name || 'Member').trim(),
              yardage: String(t?.yardage || fallbackYds).trim(),
              rating: String(t?.rating || '').trim(),
              slope: String(t?.slope || '').trim(),
              usesWomensCard: Boolean(t?.usesWomensCard),
              holeYardages
            };
          })
        : [
            {
              name: 'Standard Tees',
              yardage: '',
              rating: '',
              slope: '',
              usesWomensCard: false,
              holeYardages: Array(18).fill(null)
            }
          ];

    return res.status(200).json({
      courseName: String(parsed.courseName || '').trim(),
      tees,
      mensHoles: mensHoles.length === 18 ? mensHoles : normalizeHoles(Array.from({ length: 18 })),
      womensHoles: womensHoles.length === 18 ? womensHoles : []
    });
  } catch (err) {
    console.error('Scorecard parse error:', err);
    return res.status(500).json({ error: `Parse error: ${err.message}` });
  }
}

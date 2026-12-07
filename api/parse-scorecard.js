// api/parse-scorecard.js
// Parses a golf scorecard photo using @google/genai (gemini-4-hydrogen) and returns structured JSON.

import { GoogleGenAI, Type } from '@google/genai';
import { authenticateRequest, createRateLimiter } from './_pushCore.js';

const MODEL_NAME = 'gemini-4-hydrogen';
const scanRateLimiter = createRateLimiter(10, 60_000);

const SCORECARD_PROMPT = `You are a golf scorecard parser. Extract the course details, all tee boxes (including each hole's yardage for every tee box), and the 18-hole Pars and Handicap/Stroke Indexes (SI) from this scorecard image.

Rules:
- mensHoles MUST have exactly 18 items (holes 1 through 18) with integer par (3, 4, or 5) and integer si (1 through 18).
- If the scorecard only has one Par row and one Handicap/SI row, put those in mensHoles and leave womensHoles as an empty array [].
- If the scorecard has separate Ladies/Women's Par or Handicap rows, include womensHoles (18 items) and set usesWomensCard: true on women's/forward tees.
- Include every tee box shown on the card in the tees array.
- For each tee box, holeYardages MUST be an array of 18 integers (yardage for holes 1 through 18). If a hole's yardage is not readable or not shown, use 0 for that hole.
- If total yardage, rating, or slope is missing, use an empty string "".`;

const SCORECARD_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    courseName: {
      type: Type.STRING,
      description: 'Course name if visible on the scorecard, otherwise empty string.',
    },
    tees: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Tee box name or color (e.g., Blue, White, Gold).' },
          yardage: { type: Type.STRING, description: 'Total yardage string (e.g., 6,420 yds) or empty string.' },
          rating: { type: Type.STRING, description: 'Course rating (e.g., 71.2) or empty string.' },
          slope: { type: Type.STRING, description: 'Slope rating (e.g., 128) or empty string.' },
          usesWomensCard: {
            type: Type.BOOLEAN,
            description: 'True if this tee uses the separate womens/ladies par and stroke index row.',
          },
          holeYardages: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description: '18 hole yardages in order from hole 1 to hole 18 (0 if unreadable).',
          },
        },
        required: ['name', 'yardage', 'rating', 'slope', 'usesWomensCard', 'holeYardages'],
      },
    },
    mensHoles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          number: { type: Type.INTEGER },
          par: { type: Type.INTEGER },
          si: { type: Type.INTEGER },
        },
        required: ['number', 'par', 'si'],
      },
    },
    womensHoles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          number: { type: Type.INTEGER },
          par: { type: Type.INTEGER },
          si: { type: Type.INTEGER },
        },
        required: ['number', 'par', 'si'],
      },
    },
  },
  required: ['courseName', 'tees', 'mensHoles', 'womensHoles'],
};

function normalizeHoles(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  const byNum = {};
  list.forEach((h, idx) => {
    const num = Number(h?.number) || idx + 1;
    byNum[num] = {
      number: num,
      par: Math.min(5, Math.max(3, Math.round(Number(h?.par) || 4))),
      si: Math.min(18, Math.max(1, Math.round(Number(h?.si) || num))),
    };
  });
  return Array.from({ length: 18 }, (_, i) => byNum[i + 1] || { number: i + 1, par: 4, si: i + 1 });
}

function normalizeHoleYardages(arr) {
  if (!Array.isArray(arr)) return Array(18).fill(null);
  return Array.from({ length: 18 }, (_, i) => {
    const n = Number(arr[i]);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  });
}

async function generateWithRetry(ai, params, maxRetries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const status = Number(err?.status || err?.code || 0);
      const isRetryable = status === 429 || status >= 500 || !status;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_IMAGE_BASE64_LENGTH = 14 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authInfo = await authenticateRequest(req, res);
  if (!authInfo) return undefined;

  if (!scanRateLimiter(authInfo.uid)) {
    return res.status(429).json({
      error: 'Too many scorecard scans in a short time. Please wait a minute and try again.',
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets to verify your API key.',
    });
  }

  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'No scorecard image provided.' });
    }
    const cleanMime = String(mimeType || 'image/jpeg').trim().toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(cleanMime)) {
      return res.status(400).json({ error: 'Unsupported scorecard image format. Please upload a JPG, PNG, WebP, or HEIC photo.' });
    }
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').trim();
    if (!cleanBase64 || cleanBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      return res.status(400).json({ error: 'Scorecard image is empty or exceeds the maximum upload size.' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await generateWithRetry(ai, {
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
              data: cleanBase64,
            },
          },
          { text: SCORECARD_PROMPT },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: SCORECARD_RESPONSE_SCHEMA,
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'No data returned from scorecard scanner.' });
    }

    const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    let parsed;
    try {
      parsed = JSON.parse(cleanedText);
    } catch {
      return res.status(502).json({ error: 'Could not read structured course data from that photo. Please try a clearer image.' });
    }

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
              holeYardages,
            };
          })
        : [
            {
              name: 'Standard Tees',
              yardage: '',
              rating: '',
              slope: '',
              usesWomensCard: false,
              holeYardages: Array(18).fill(null),
            },
          ];

    return res.status(200).json({
      courseName: String(parsed.courseName || '').trim(),
      tees,
      mensHoles: mensHoles.length === 18 ? mensHoles : normalizeHoles(Array.from({ length: 18 })),
      womensHoles: womensHoles.length === 18 ? womensHoles : [],
    });
  } catch (err) {
    console.error('Scorecard parse error:', err);
    const status = Number(err?.status || 0);
    if (status === 400 || status === 403) {
      return res.status(status).json({
        error: `Gemini API key error (${status}). Please verify your API key in Settings > Secrets.`,
      });
    }
    if (status === 429) {
      return res.status(429).json({
        error: 'Rate limit reached while scanning scorecard. Please wait a moment and try again.',
      });
    }
    return res.status(502).json({ error: `Scorecard scan failed: ${err?.message || 'Unknown error'}` });
  }
}

import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, Type, LiveServerMessage, Modality } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
// Dev server and Nginx reverse proxy expects app to run on port 3000
const port = (process.env.PORT && process.env.PORT !== '8080') ? Number(process.env.PORT) : 3000;

app.use(express.json({ limit: '1mb' }));

// CORS middleware for installed Android/iOS Capacitor APK clients calling this API
const ALLOWED_ORIGIN_PATTERNS = [
  /^https?:\/\/localhost(:\d+)?$/i,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/i,
  /^capacitor:\/\/localhost$/i,
  /^ionic:\/\/localhost$/i,
  /^https:\/\/[a-z0-9.-]+\.run\.app$/i,
];

const extraAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const isAllowed =
      extraAllowedOrigins.includes(origin) ||
      ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Basic abuse protection for public API endpoints. For multi-instance deployments,
 // enforce equivalent limits at the API gateway as well.
const apiRequestWindows = new Map<string, { count: number; resetAt: number }>();
const API_WINDOW_MS = 60_000;
const API_MAX_REQUESTS_PER_WINDOW = 60;

app.use('/api', (req, res, next) => {
  const now = Date.now();
  const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
  let window = apiRequestWindows.get(clientKey);

  if (!window || now >= window.resetAt) {
    window = { count: 0, resetAt: now + API_WINDOW_MS };
    apiRequestWindows.set(clientKey, window);
  }

  window.count += 1;
  res.setHeader('RateLimit-Limit', String(API_MAX_REQUESTS_PER_WINDOW));
  res.setHeader('RateLimit-Remaining', String(Math.max(0, API_MAX_REQUESTS_PER_WINDOW - window.count)));
  res.setHeader('RateLimit-Reset', String(Math.ceil(window.resetAt / 1000)));

  if (window.count > API_MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
  }
  next();
});

// Periodically clear expired client windows so the in-memory limiter does not grow forever.
const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, window] of apiRequestWindows) {
    if (now >= window.resetAt) apiRequestWindows.delete(key);
  }
}, API_WINDOW_MS);
rateLimitCleanup.unref();

// Server-side Gemini initialization with telemetry header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const FALLBACK_INSIGHTS = [
  { title: "Stable Trends", description: "Your glucose levels are relatively stable. Keep up the good work with your diet.", severity: "low" },
  { title: "Hydration", description: "Remember to drink plenty of water to help regulate glucose levels.", severity: "low" }
];

const FALLBACK_MEAL_PLAN: Record<string, any[]> = {
  en: [
    { type: 'Breakfast', suggestion: 'Idli with Sambar (2 pcs)', calories: 300, carbs: 40, reason: 'Steamed, low fat, good protein combo.' },
    { type: 'Lunch', suggestion: 'Roti (2), Dal, Sabzi', calories: 450, carbs: 55, reason: 'Balanced meal with fiber and protein.' },
    { type: 'Snack', suggestion: 'Roasted Chana (1 cup)', calories: 150, carbs: 20, reason: 'High fiber, low glycemic index snack.' },
    { type: 'Dinner', suggestion: 'Vegetable Upma', calories: 350, carbs: 45, reason: 'Light and easy to digest.' }
  ],
  ta: [
    { type: 'Breakfast', suggestion: 'இட்லி மற்றும் சாம்பார் (2 துண்டுகள்)', calories: 300, carbs: 40, reason: 'ஆவியில் வேகவைத்தது, குறைந்த கொழுப்பு, நல்ல புரத கலவை.' },
    { type: 'Lunch', suggestion: 'ரொட்டி (2), பருப்பு, காய்கறி கூட்டு', calories: 450, carbs: 55, reason: 'நார்ச்சத்து மற்றும் புரதத்துடன் கூடிய சமச்சீர் உணவு.' },
    { type: 'Snack', suggestion: 'வறுத்த கொண்டைக்கடலை (1 கப்)', calories: 150, carbs: 20, reason: 'அதிக நார்ச்சத்து, குறைந்த கிளைசெமிக் குறியீட்டு சிற்றுண்டி.' },
    { type: 'Dinner', suggestion: 'காய்கறி உப்புமா', calories: 350, carbs: 45, reason: 'எளிதில் ஜீரணமாகக்கூடிய லேசான உணவு.' }
  ],
  hi: [
    { type: 'Breakfast', suggestion: 'इडली और सांभर (2 पीस)', calories: 300, carbs: 40, reason: 'भाप में पकी, कम वसा, उच्च प्रोटीन।' },
    { type: 'Lunch', suggestion: 'रोटी (2), दाल, हरी सब्जी और सलाद', calories: 450, carbs: 55, reason: 'फाइबर और प्रोटीन से भरपूर संतुलित भोजन।' },
    { type: 'Snack', suggestion: 'भुना चना (1 कप)', calories: 150, carbs: 20, reason: 'उच्च फाइबर, कम ग्लाइसेमिक इंडेक्स।' },
    { type: 'Dinner', suggestion: 'वेज उपमा या दलिया', calories: 350, carbs: 45, reason: 'पचने में आसान और हल्का भोजन।' }
  ],
  te: [
    { type: 'Breakfast', suggestion: 'ఇడ్లీ మరియు సాంబార్ (2 ముక్కలు)', calories: 300, carbs: 40, reason: 'ఆవిరితో ఉడికించినది, తక్కువ కొవ్వు, మంచి ప్రోటీన్.' },
    { type: 'Lunch', suggestion: 'రొట్టెలు (2), పప్పు, కూర మరియు సలాడ్', calories: 450, carbs: 55, reason: 'పీచు పదార్థం మరియు ప్రోటీన్ సమతుల్య ఆహారం.' },
    { type: 'Snack', suggestion: 'వేయించిన శనగలు (1 కప్పు)', calories: 150, carbs: 20, reason: 'ఎక్కువ పీచు, తక్కువ గ్లైసెమిక్ ఇండెక్స్.' },
    { type: 'Dinner', suggestion: 'కూరగాయల ఉప్మా', calories: 350, carbs: 45, reason: 'తేలికగా జీర్ణమయ్యే ఆరోగ్యకరమైన ఆహారం.' }
  ]
};

// Resilient generateContent helper that uses modern gemini-3.8-flash with lite fallback
async function generateContentWithFallback(params: any) {
  try {
    return await ai.models.generateContent({
      ...params,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: 'gemini-3.1-flash-lite',
      });
    } catch (fallbackErr: any) {
      console.warn('Gemini API call failed (using offline fallback data):', fallbackErr?.message || err?.message);
      throw fallbackErr || err;
    }
  }
}

async function generateContentWithTimeout(params: any, timeoutMs = 3500) {
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error('AI response timed out')), timeoutMs)
  );
  return Promise.race([
    generateContentWithFallback(params),
    timeoutPromise
  ]);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', server: 'GlyGuard AI Fullstack' });
});

// 1. Health Insights API
app.post('/api/insights', async (req, res) => {
  try {
    const { readings = [], meals = [] } = req.body;
    const glucoseSummary = readings.slice(-10).map((r: any) => `${r.value}mg/dL`).join(', ');
    const mealsSummary = meals.slice(-5).map((m: any) => m.name || m.description).join(', ');

    const response = await generateContentWithFallback({
      contents: `Analyze these glucose readings: [${glucoseSummary}] and recent meals: [${mealsSummary}]. Provide 2 short health insights for a diabetic patient. Return valid JSON.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] }
            },
            required: ['title', 'description', 'severity']
          }
        }
      }
    });

    const parsed = JSON.parse(response.text || '[]');
    res.json(Array.isArray(parsed) && parsed.length > 0 ? parsed : FALLBACK_INSIGHTS);
  } catch (err) {
    console.warn('AI Insight Error on server:', err);
    res.json(FALLBACK_INSIGHTS);
  }
});

// 2. Meal Plan Generation API
app.post('/api/meal-plan', async (req, res) => {
  const { currentGlucose = 120, language = 'en' } = req.body;
  try {
    const langDescriptions: Record<string, string> = {
      ta: 'Tamil language (Tamil script)',
      hi: 'Hindi language (Devanagari script)',
      te: 'Telugu language (Telugu script)',
      en: 'English'
    };
    const targetDesc = langDescriptions[language] || 'English';
    const isEnglish = language === 'en' || !langDescriptions[language];

    const systemInstruction = !isEnglish 
      ? `You are a specialized diabetic nutritionist for Indian patients. You MUST provide all output text in ${targetDesc} for 'suggestion' and 'reason' fields, but keep the JSON keys and 'type' enum in English.`
      : "You are a specialized diabetic nutritionist. Provide a 1-day meal plan.";

    const prompt = `Generate a 1-day diabetic meal plan for an Indian diet. 
      Current Glucose Reading: ${currentGlucose} mg/dL.
      Return exactly 4 items (Breakfast, Lunch, Snack, Dinner).
      ${!isEnglish ? `IMPORTANT: Ensure 'suggestion' and 'reason' are in clear, authentic ${targetDesc}.` : ""}`;

    const response = await generateContentWithFallback({
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, enum: ['Breakfast', 'Lunch', 'Snack', 'Dinner'] },
              suggestion: { type: Type.STRING, description: `Meal name in ${targetDesc}` },
              calories: { type: Type.INTEGER },
              carbs: { type: Type.INTEGER },
              reason: { type: Type.STRING, description: `Explanation in ${targetDesc}` }
            },
            required: ['type', 'suggestion', 'calories', 'carbs', 'reason']
          }
        }
      }
    });

    const parsed = JSON.parse(response.text || '[]');
    res.json(Array.isArray(parsed) && parsed.length > 0 ? parsed : (FALLBACK_MEAL_PLAN[language] || FALLBACK_MEAL_PLAN.en));
  } catch (err) {
    console.error('AI Meal Plan Error on server:', err);
    res.json(FALLBACK_MEAL_PLAN[language] || FALLBACK_MEAL_PLAN.en);
  }
});

// 3. Voice Input Parsing API
app.post('/api/parse-voice', async (req, res) => {
  const { transcript = '' } = req.body;
  try {
    const response: any = await generateContentWithTimeout({
      contents: `Analyze this voice command from a diabetic patient app: "${transcript}".
      
      CRITICAL INSTRUCTIONS:
      1. FILTER NOISE: Ignore background noise or irrelevant chatter.
      2. LANGUAGE SUPPORT: Input may be in English, Tamil, Hindi, or Telugu. Translate intent to English keys.
      3. Intents: 'glucose', 'insulin', 'meal', 'activity', 'blood_pressure', 'meeting', 'navigation', 'download_report', 'contact_pharmacy', 'emergency_sos', 'plan_meals', 'send_message_doctor'.
      4. For 'blood_pressure', extract numbers into data.systolic (e.g. 120), data.diastolic (e.g. 80), and data.pulse (e.g. 72). Example: {"type":"blood_pressure","data":{"systolic":130,"diastolic":85,"pulse":74}}.
      5. For 'meeting' (consultation or activity log from spoken meeting details like "மீட்டிங் லாக் பண்ணனும்", "doctor meeting", "consultation log"):
         Extract:
         - data.title: Short meeting title (e.g. "Doctor Consultation with Dr. Sharma" or "மீட்டிங் லாக்")
         - data.participant: Doctor name or meeting participant (e.g. "Dr. Anjali Sharma" or "Dr. Assigned")
         - data.meetingType: 'Consultation' | 'PatientActivity' | 'CaregiverReview'
         - data.summary: Spoken clinical/activity summary of what was discussed, checked, or decided.
         - data.duration: Meeting duration in minutes if mentioned (e.g. 30).
         - data.actionItems: Array of strings with any instructions or follow-ups mentioned.

      Return valid JSON.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            data: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER },
                units: { type: Type.NUMBER },
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                carbs: { type: Type.NUMBER },
                sugar: { type: Type.NUMBER },
                duration: { type: Type.NUMBER },
                intensity: { type: Type.STRING },
                systolic: { type: Type.NUMBER },
                diastolic: { type: Type.NUMBER },
                pulse: { type: Type.NUMBER },
                tab: { type: Type.STRING },
                message: { type: Type.STRING },
                title: { type: Type.STRING },
                participant: { type: Type.STRING },
                meetingType: { type: Type.STRING },
                summary: { type: Type.STRING },
                actionItems: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            }
          },
          required: ['type', 'data']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.warn('Voice Parse Error on server (using heuristic fallback):', err?.message);
    const text = transcript.toLowerCase();
    
    // Heuristic fallback for voice commands when AI is offline or rate-limited
    // 1. Meeting Log (Tamil & English)
    const isMeetingIntent = 
      transcript.includes('மீட்டிங்') || 
      transcript.includes('ஆலோசனை') || 
      text.includes('meeting') || 
      text.includes('consultation') || 
      text.includes('appointment log') ||
      text.includes('doctor note');

    if (isMeetingIntent) {
      const isDoctorConsultation = 
        transcript.includes('டாக்டர்') || 
        transcript.includes('மருத்துவர்') || 
        text.includes('doctor') || 
        text.includes('dr') || 
        text.includes('clinic') || 
        text.includes('hospital');

      // Extract duration if mentioned
      const durMatch = transcript.match(/(\d{1,3})\s*(?:நிமிடம்|நிமிடங்கள்|mins?|minutes?)/i);
      const duration = durMatch ? parseInt(durMatch[1], 10) : 20;

      // Clean summary from transcript
      const cleanedSummary = transcript
        .replace(/^(?:நான்\s+)?மீட்டிங்\s+லாக்\s+(?:பண்ணனும்|செய்யவும்|போடவும்)[:,\s]*/i, '')
        .replace(/^(?:please\s+)?(?:log\s+meeting|record\s+meeting|consultation\s+log)[:,\s]*/i, '')
        .trim() || transcript;

      return res.json({
        type: 'meeting',
        data: {
          title: isDoctorConsultation ? 'Doctor Consultation' : 'Health & Activity Meeting',
          participant: isDoctorConsultation ? 'Dr. Anjali Sharma' : 'Care Team',
          meetingType: isDoctorConsultation ? 'Consultation' : 'PatientActivity',
          summary: cleanedSummary,
          duration,
          actionItems: [cleanedSummary]
        }
      });
    }

    const bpMatch = text.match(/(?:blood pressure|bp|pressure)?[^\d]*(\d{2,3})[\s/-over]+(\d{2,3})(?:[^\d]*(?:pulse|heart rate|bpm)[^\d]*(\d{2,3}))?/i);
    if (bpMatch && (text.includes('pressure') || text.includes('bp') || text.includes('over') || text.includes('/') || text.includes('120') || text.includes('130') || text.includes('140'))) {
      const systolic = parseInt(bpMatch[1], 10);
      const diastolic = parseInt(bpMatch[2], 10);
      const pulse = bpMatch[3] ? parseInt(bpMatch[3], 10) : undefined;
      return res.json({
        type: 'blood_pressure',
        data: { systolic, diastolic, ...(pulse ? { pulse } : {}) }
      });
    }

    const glucoseMatch = text.match(/(?:sugar|glucose|reading)[^\d]*(\d{2,3})/i);
    if (glucoseMatch) {
      return res.json({
        type: 'glucose',
        data: { value: parseInt(glucoseMatch[1], 10) }
      });
    }

    const insulinMatch = text.match(/(?:insulin|units?)[^\d]*(\d{1,2})|(\d{1,2})\s*units?/i);
    if (insulinMatch) {
      const units = parseInt(insulinMatch[1] || insulinMatch[2], 10);
      return res.json({
        type: 'insulin',
        data: { units }
      });
    }

    if (text.includes('wound') || text.includes('ulcer') || text.includes('foot check') || text.includes('lesion') || transcript.includes('புண்')) return res.json({ type: 'navigation', data: { tab: 'wound' } });
    if (text.includes('log') || text.includes('history') || transcript.includes('பதிவு')) return res.json({ type: 'navigation', data: { tab: 'logs' } });
    if (text.includes('diet') || text.includes('meal') || text.includes('food') || transcript.includes('உணவு')) return res.json({ type: 'navigation', data: { tab: 'diet' } });
    if (text.includes('dashboard') || text.includes('home') || transcript.includes('முகப்பு')) return res.json({ type: 'navigation', data: { tab: 'dashboard' } });
    if (text.includes('report') || text.includes('download') || transcript.includes('அறிக்கை')) return res.json({ type: 'download_report', data: {} });
    if (text.includes('emergency') || text.includes('sos') || text.includes('help') || transcript.includes('அவசரம்')) return res.json({ type: 'emergency_sos', data: {} });

    res.json({ type: 'unknown', data: {} });
  }
});

// 4. Server-Side Streaming Endpoint
app.post('/api/generate-stream', async (req, res) => {
  try {
    const { prompt, contents, model = 'gemini-4-hydrogen', systemInstruction } = req.body;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const responseStream = await ai.models.generateContentStream({
        model,
        contents: contents || prompt,
        config: systemInstruction ? { systemInstruction } : undefined,
      });

      for await (const chunk of responseStream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
    } catch {
      // Fallback stream to lite model if primary fails
      const fallbackStream = await ai.models.generateContentStream({
        model: 'gemini-3.1-flash-lite',
        contents: contents || prompt,
        config: systemInstruction ? { systemInstruction } : undefined,
      });

      for await (const chunk of fallbackStream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err: any) {
    console.warn('Stream error:', err?.message || err);
    res.write(`data: ${JSON.stringify({ text: "Insight temporarily unavailable due to connectivity. Please check your logged readings." })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// 5. Live API WebSocket handling
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const urlObj = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
  if (urlObj.pathname === '/live' || urlObj.pathname === '/api/live') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  }
});

wss.on('connection', async (clientWs) => {
  try {
    const session = await ai.live.connect({
      model: 'gemini-3.8-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
        },
        systemInstruction: 'You are an Indian healthcare and diabetes assistant for GlyGuard AI. Help patients with glucose monitoring, meals, medications, and general health advice in simple, supportive terms.',
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          const text = message.serverContent?.modelTurn?.parts?.[0]?.text;
          if (audio) clientWs.send(JSON.stringify({ audio }));
          if (text) clientWs.send(JSON.stringify({ text }));
          if (message.serverContent?.interrupted) clientWs.send(JSON.stringify({ interrupted: true }));
        },
        onclose: () => {
          if (clientWs.readyState === clientWs.OPEN) {
            clientWs.close();
          }
        },
        onerror: (err) => {
          console.error('Live API session error:', err);
          if (clientWs.readyState === clientWs.OPEN) {
            clientWs.send(JSON.stringify({ error: err?.message || 'Live session error' }));
          }
        }
      },
    });

    clientWs.on('message', (data) => {
      try {
        const payload = JSON.parse(data.toString());
        if (payload.audio) {
          session.sendRealtimeInput({
            audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' }
          });
        } else if (payload.text) {
          session.sendRealtimeInput({
            text: payload.text
          });
        }
      } catch (err) {
        console.error('Error forwarding message to live session:', err);
      }
    });

    clientWs.on('close', () => {
      try {
        session.close();
      } catch {
        // ignore
      }
    });
  } catch (err: any) {
    console.error('Error initializing live connection:', err);
    if (clientWs.readyState === clientWs.OPEN) {
      clientWs.send(JSON.stringify({ error: err?.message || 'Failed to connect Live session' }));
      clientWs.close();
    }
  }
});

// Vite Middleware (Dev) or Static Files (Prod)
const isProduction = process.env.NODE_ENV === 'production';

if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: { server },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(distPath, 'index.html'));
  });
}

server.listen(port, '0.0.0.0', () => {
  console.log(`GlyGuard AI server running on port ${port} (mode: ${isProduction ? 'production' : 'development'})`);
});

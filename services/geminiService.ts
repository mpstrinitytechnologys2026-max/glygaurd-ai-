import { Capacitor } from "@capacitor/core";
import { GlucoseReading, MealLog, HealthInsight, PredictionPoint, MealPlanItem } from "../types";

const ENV_API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');

export const getApiBaseUrl = (): string => {
  if (ENV_API_BASE) return ENV_API_BASE;
  try {
    const override = localStorage.getItem('glyguard_api_base_url')?.trim().replace(/\/$/, '');
    if (override) return override;
  } catch {
    // ignore storage access issues
  }
  return '';
};

const shouldUseOfflineFallbackImmediately = (): boolean =>
  Capacitor.isNativePlatform() && !getApiBaseUrl();

// Fallback data for when offline or network error
const FALLBACK_INSIGHTS: HealthInsight[] = [
  { title: "Stable Trends", description: "Your glucose levels are relatively stable. Keep up the good work with your diet.", severity: "low" },
  { title: "Hydration", description: "Remember to drink plenty of water to help regulate glucose levels.", severity: "low" }
];

const FALLBACK_MEAL_PLAN: Record<string, MealPlanItem[]> = {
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

export const getHealthInsights = async (
  readings: GlucoseReading[],
  meals: MealLog[]
): Promise<HealthInsight[]> => {
  if (shouldUseOfflineFallbackImmediately()) {
    return FALLBACK_INSIGHTS;
  }
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ readings, meals }),
    });

    if (!response.ok) {
      throw new Error(`Insights request failed: ${response.status}`);
    }

    const data = await response.json();
    return Array.isArray(data) && data.length > 0 ? data : FALLBACK_INSIGHTS;
  } catch (e) {
    console.warn("AI Insight Error:", e);
    return FALLBACK_INSIGHTS;
  }
};

export const predictGlucose = async (readings: GlucoseReading[]): Promise<PredictionPoint[]> => {
  if (readings.length < 5) return [];
  try {
    const recent = readings.slice(-5);
    const lastTime = recent[recent.length - 1].timestamp.getTime();
    
    return [
      { value: recent[recent.length - 1].value, timestamp: new Date(lastTime + 30 * 60000) },
      { value: recent[recent.length - 1].value, timestamp: new Date(lastTime + 60 * 60000) }
    ];
  } catch {
    return [];
  }
};

export const generateMealPlan = async (currentGlucose: number, language: string): Promise<MealPlanItem[]> => {
  if (shouldUseOfflineFallbackImmediately()) {
    return FALLBACK_MEAL_PLAN[language] || FALLBACK_MEAL_PLAN.en;
  }
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/meal-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentGlucose, language }),
    });

    if (!response.ok) {
      throw new Error(`Meal plan request failed: ${response.status}`);
    }

    const data = await response.json();
    return Array.isArray(data) && data.length > 0 ? data : (FALLBACK_MEAL_PLAN[language] || FALLBACK_MEAL_PLAN.en);
  } catch (e) {
    console.error("AI Meal Plan Error:", e);
    return FALLBACK_MEAL_PLAN[language] || FALLBACK_MEAL_PLAN.en;
  }
};

export const parseVoiceInput = async (transcript: string): Promise<{ type: string; data: any }> => {
  if (shouldUseOfflineFallbackImmediately()) {
    return { type: 'unknown', data: {} };
  }
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/parse-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript }),
    });

    if (!response.ok) {
      throw new Error(`Voice parse request failed: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (e) {
    console.error("Voice Parse Error:", e);
    return { type: 'unknown', data: {} };
  }
};

/**
 * Server-Sent Events streaming client for text generation
 */
export async function* streamGeminiResponse(
  prompt: string,
  options?: { systemInstruction?: string; model?: string }
): AsyncGenerator<string, void, unknown> {
  if (shouldUseOfflineFallbackImmediately()) {
    yield "Offline Mode: Connect a live server URL to stream AI clinical insights from the mobile app.";
    return;
  }
  const response = await fetch(`${getApiBaseUrl()}/api/generate-stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, ...options }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`Stream request failed: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') return;
      try {
        const parsed = JSON.parse(dataStr);
        if (parsed.text) yield parsed.text;
      } catch {
        // partial line
      }
    }
  }
}

/**
 * Connect to the server-side Gemini Live API WebSocket endpoint
 */
export const connectLiveAssistant = (): WebSocket => {
  const apiBase = getApiBaseUrl();
  if (apiBase) {
    const wsBase = apiBase.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
    return new WebSocket(`${wsBase}/live`);
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(`${protocol}//${window.location.host}/live`);
};
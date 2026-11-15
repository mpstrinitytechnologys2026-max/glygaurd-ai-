import { GlucoseReading, InsulinLog, MealLog, User, Wound } from './types';

export const COLORS = {
  primary: '#0ea5e9', // Sky Blue
  secondary: '#10b981', // Emerald Green
  danger: '#f43f5e', // Rose Red
  warning: '#f59e0b', // Amber
  accent: '#8b5cf6', // Violet
};

export const LOGO_URL = "/icon.svg";

export const MOCK_USER: User = {
  id: 'u-1',
  name: 'Ramesh Prasad',
  phone: '+91 98765 43210',
  role: 'Patient',
  healthId: '91-2234-5567-8891',
  doctorName: 'Dr. Anjali Sharma',
  doctorPhone: '+919988776655',
  emergencyContact: '+919876500000',
  emergencyContactName: 'Mrs. Priya Prasad',
  emergencyContacts: [
    { id: 'ec-1', name: 'Mrs. Priya Prasad', phone: '+919876500000' }
  ],
  pharmacyPhone: '+919876500001'
};

export const MOCK_GLUCOSE: GlucoseReading[] = Array.from({ length: 24 }).map((_, i) => ({
  id: `g-${i}`,
  value: Math.floor(110 + Math.random() * 40),
  timestamp: new Date(Date.now() - (23 - i) * 60 * 60 * 1000),
  type: 'CGM'
}));

export const MOCK_INSULIN: InsulinLog[] = [
  { id: 'i1', name: 'Humalog', units: 5, type: 'Rapid', timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000) },
  { id: 'i2', name: 'Lantus', units: 12, type: 'Long-acting', timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000) }
];

export const MOCK_MEALS: MealLog[] = [
  { id: 'm1', description: '2 Rotis with Palak Paneer', carbs: 45, sugar: 3, timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000) },
  { id: 'm2', description: 'Masala Dosa', carbs: 60, sugar: 5, timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000) }
];

const SAMPLE_PHOTO_DAY1 = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="100%" height="100%" fill="#f8fafc"/>
  <rect x="20" y="20" width="360" height="260" rx="16" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
  <path d="M 120 70 C 140 50, 200 45, 230 65 C 260 85, 275 140, 270 190 C 265 240, 230 260, 180 260 C 140 260, 125 220, 125 180 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="3"/>
  <ellipse cx="195" cy="140" rx="42" ry="34" fill="#fecdd3" opacity="0.8"/>
  <ellipse cx="195" cy="140" rx="30" ry="24" fill="#fda4af" opacity="0.9"/>
  <ellipse cx="195" cy="140" rx="18" ry="14" fill="#b91c1c"/>
  <circle cx="190" cy="138" r="8" fill="#7f1d1d"/>
  <circle cx="202" cy="143" r="5" fill="#991b1b"/>
  <line x1="160" y1="185" x2="230" y2="185" stroke="#475569" stroke-width="1.5" stroke-dasharray="3,3"/>
  <text x="195" y="200" font-family="sans-serif" font-size="11" font-weight="bold" fill="#334155" text-anchor="middle">~2.2 cm (Day 1)</text>
  <rect x="35" y="35" width="120" height="24" rx="6" fill="#991b1b"/>
  <text x="95" y="51" font-family="sans-serif" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">BASELINE - DAY 1</text>
</svg>
`);

const SAMPLE_PHOTO_DAY10 = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="100%" height="100%" fill="#f8fafc"/>
  <rect x="20" y="20" width="360" height="260" rx="16" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
  <path d="M 120 70 C 140 50, 200 45, 230 65 C 260 85, 275 140, 270 190 C 265 240, 230 260, 180 260 C 140 260, 125 220, 125 180 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="3"/>
  <ellipse cx="195" cy="140" rx="26" ry="20" fill="#fecdd3" opacity="0.6"/>
  <ellipse cx="195" cy="140" rx="18" ry="14" fill="#fb7185" opacity="0.8"/>
  <ellipse cx="195" cy="140" rx="10" ry="8" fill="#e11d48"/>
  <circle cx="195" cy="140" r="4" fill="#be123c"/>
  <line x1="175" y1="185" x2="215" y2="185" stroke="#475569" stroke-width="1.5" stroke-dasharray="3,3"/>
  <text x="195" y="200" font-family="sans-serif" font-size="11" font-weight="bold" fill="#334155" text-anchor="middle">~1.1 cm (Day 10)</text>
  <rect x="35" y="35" width="130" height="24" rx="6" fill="#15803d"/>
  <text x="100" y="51" font-family="sans-serif" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">FOLLOW-UP - DAY 10</text>
</svg>
`);

export const INITIAL_MOCK_WOUNDS: Wound[] = [
  {
    id: 'wound-demo-1',
    name: 'Left Great Toe Plantar Ulcer',
    location: 'Left Great Toe - Plantar Surface',
    registeredDate: new Date(Date.now() - 10 * 86400000),
    status: 'Healing',
    initialNotes: 'Superficial neuropathic ulcer on plantar aspect of 1st MTP joint. Daily saline dressing and offloading boot prescribed.',
    observations: [
      {
        id: 'obs-demo-1',
        woundId: 'wound-demo-1',
        timestamp: new Date(Date.now() - 10 * 86400000),
        photoUrl: SAMPLE_PHOTO_DAY1,
        painLevel: 6,
        redness: 'Moderate',
        swelling: 'Moderate',
        discharge: 'Clear / Serous',
        warmth: true,
        odor: false,
        notes: 'Initial clinical presentation. Surrounding erythema ~1.5cm. Mild serous fluid. Offloading footwear started.',
        stage2AiAnalysis: {
          tissueType: '70% Slough / 30% Granulation',
          healingScore: 45,
          clinicalFlags: ['Neuropathic base', 'Mild peripheral erythema'],
          summary: 'Baseline observational log captured.'
        }
      },
      {
        id: 'obs-demo-2',
        woundId: 'wound-demo-1',
        timestamp: new Date(Date.now() - 2 * 86400000),
        photoUrl: SAMPLE_PHOTO_DAY10,
        painLevel: 2,
        redness: 'Mild',
        swelling: 'None',
        discharge: 'None',
        warmth: false,
        odor: false,
        notes: 'Good healthy granulation tissue forming at base. Wound edge contracting nicely. Pain reduced with strict offloading.',
        stage2AiAnalysis: {
          tissueType: '85% Healthy Granulation',
          healingScore: 78,
          clinicalFlags: ['Positive re-epithelialization'],
          summary: 'Contracting wound margins observed.'
        }
      }
    ]
  }
];
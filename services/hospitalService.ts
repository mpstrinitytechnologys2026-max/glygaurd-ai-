import { Hospital, EmergencyDispatch, RealtimeTriageEntry } from '../types';

export const DEFAULT_HOSPITALS: Hospital[] = [
  {
    id: 'hosp-1',
    name: 'Apollo 24/7 Multi-Specialty & Diabetic Emergency Care',
    nameTa: 'அப்பல்லோ 24/7 பன்னோக்கு & சர்க்கரை நோய் அவசர சிகிச்சை மையம்',
    lat: 13.0827,
    lng: 80.2707,
    address: '21 Greams Road, Thousand Lights, Chennai, Tamil Nadu 600006',
    phone: '+91 44 2829 0200',
    emergencyPhone: '1066',
    icuBedsAvailable: 8,
    generalBedsAvailable: 24,
    totalBeds: 60,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: 'Dr. R. Karthikeyan, MD (Endocrinology)',
    onDutySpecialty: 'Emergency Diabetic Ketoacidosis & Trauma',
    rating: 4.8
  },
  {
    id: 'hosp-2',
    name: 'Government Multi-Specialty Hospital & Trauma Center',
    nameTa: 'அரசு பன்னோக்கு உயர் சிறப்பு மருத்துவமனை & அவசர சிகிச்சை',
    lat: 13.0732,
    lng: 80.2609,
    address: 'Omandurar Government Estate, Anna Salai, Chennai, Tamil Nadu 600002',
    phone: '+91 44 2530 5000',
    emergencyPhone: '108',
    icuBedsAvailable: 15,
    generalBedsAvailable: 80,
    totalBeds: 250,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: 'Dr. S. Meenakshi, MS (Trauma & Critical Care)',
    onDutySpecialty: 'Government 24/7 Free Emergency & ICU',
    rating: 4.6
  },
  {
    id: 'hosp-3',
    name: 'Kauvery Hospital 24/7 Heart & Diabetes Center',
    nameTa: 'காவேரி மருத்துவமனை 24/7 இதய & நீரிழிவு பராமரிப்பு',
    lat: 13.0336,
    lng: 80.2526,
    address: '199 Luz Church Road, Mylapore, Chennai, Tamil Nadu 600004',
    phone: '+91 44 4000 6000',
    emergencyPhone: '1057',
    icuBedsAvailable: 5,
    generalBedsAvailable: 18,
    totalBeds: 45,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: 'Dr. Arvind Swaminathan, MD (Diabetologist)',
    onDutySpecialty: 'Hypoglycemia Shock & Cardiac Response',
    rating: 4.7
  },
  {
    id: 'hosp-4',
    name: 'MIOT International Institute of Diabetes & Critical Care',
    nameTa: 'மியாட் சர்வதேச சர்க்கரை நோய் & தீவிர சிகிச்சை மையம்',
    lat: 13.0232,
    lng: 80.1852,
    address: '4/112 Mount Poonamallee Road, Manapakkam, Chennai, Tamil Nadu 600089',
    phone: '+91 44 4200 2288',
    emergencyPhone: '+91 44 2249 2288',
    icuBedsAvailable: 12,
    generalBedsAvailable: 40,
    totalBeds: 120,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: 'Dr. V. Narayanan, DM (Endocrinology)',
    onDutySpecialty: 'Advanced Diabetic Complications & Nephrology',
    rating: 4.9
  },
  {
    id: 'hosp-5',
    name: 'Primary Health Centre (PHC) 24/7 Emergency Wing',
    nameTa: 'அரசு ஆரம்ப சுகாதார நிலையம் (PHC) 24/7 அவசர பிரிவு',
    lat: 13.0610,
    lng: 80.2280,
    address: 'T. Nagar Community Health Complex, Chennai, Tamil Nadu 600017',
    phone: '+91 44 2434 1122',
    emergencyPhone: '108',
    icuBedsAvailable: 3,
    generalBedsAvailable: 15,
    totalBeds: 25,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: 'Dr. Deepa Sundaram, MBBS (Emergency Medical Officer)',
    onDutySpecialty: 'First Response & Rapid Insulin Stabilization',
    rating: 4.4
  }
];

export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function calculateEta(distanceKm: number): number {
  // Average urban speed ~ 25 km/h + 3 min dispatch overhead
  const travelMinutes = Math.round((distanceKm / 25) * 60) + 3;
  return Math.max(3, travelMinutes);
}

/**
 * Generate realistic nearby hospitals centered around the user's GPS coordinates
 * if the user is in a different location than default Chennai.
 */
export function generateLocalHospitalsForCoords(lat: number, lng: number): Hospital[] {
  const offsets = [
    {
      dLat: 0.007,
      dLng: 0.006,
      name: 'LifeCare 24/7 Emergency & Critical Care Hospital',
      nameTa: 'லைஃப்கேர் 24/7 அவசர & தீவிர சிகிச்சை மருத்துவமனை',
      doctor: 'Dr. Anand Raman, MD',
      spec: 'Diabetic Crisis & Critical Care',
      icu: 7,
      gen: 22,
      phone: '1066',
      rating: 4.8
    },
    {
      dLat: -0.009,
      dLng: 0.012,
      name: 'City Central Government Multi-Specialty Hospital',
      nameTa: 'நகர மத்திய அரசு பன்னோக்கு மருத்துவமனை',
      doctor: 'Dr. Priyadarshini, MS',
      spec: '24/7 Trauma & Emergency Triage',
      icu: 14,
      gen: 55,
      phone: '108',
      rating: 4.5
    },
    {
      dLat: 0.015,
      dLng: -0.008,
      name: 'Grace Heart & Diabetic Specialty Hospital',
      nameTa: 'கிரேஸ் இதய & நீரிழிவு சிறப்பு மருத்துவமனை',
      doctor: 'Dr. Solomon Raj, DM',
      spec: 'Endocrine Emergency & ICU',
      icu: 4,
      gen: 16,
      phone: '102',
      rating: 4.7
    },
    {
      dLat: -0.014,
      dLng: -0.011,
      name: 'Community Primary Health Center (24/7 Wing)',
      nameTa: 'சமூக ஆரம்ப சுகாதார நிலையம் (24/7 பிரிவு)',
      doctor: 'Dr. R. Vignesh, MBBS',
      spec: 'Emergency First Response & Glucagon Infusion',
      icu: 2,
      gen: 12,
      phone: '108',
      rating: 4.3
    }
  ];

  return offsets.map((o, idx) => ({
    id: `local-hosp-${idx + 1}`,
    name: o.name,
    nameTa: o.nameTa,
    lat: Number((lat + o.dLat).toFixed(5)),
    lng: Number((lng + o.dLng).toFixed(5)),
    address: `Nearby Emergency Hub, Approx ${Math.round(calculateDistance(lat, lng, lat + o.dLat, lng + o.dLng) * 10) / 10} km from your GPS location`,
    phone: '+91 94444 01234',
    emergencyPhone: o.phone,
    icuBedsAvailable: o.icu,
    generalBedsAvailable: o.gen,
    totalBeds: o.icu + o.gen + 10,
    hasEmergencyICU: true,
    hasOxygenSupport: true,
    onDutyDoctor: o.doctor,
    onDutySpecialty: o.spec,
    rating: o.rating
  }));
}

export function getStoredHospitals(userCoords?: { lat: number; lng: number }): Hospital[] {
  let baseList: Hospital[] = [];

  const stored = localStorage.getItem('glyguard_hospitals');
  if (stored) {
    try {
      baseList = JSON.parse(stored);
    } catch {
      baseList = DEFAULT_HOSPITALS;
    }
  } else {
    baseList = DEFAULT_HOSPITALS;
  }

  // If user has active GPS coordinates and is more than 50km from defaults, add local synthesized hospitals
  if (userCoords) {
    const minDistanceToDefault = Math.min(
      ...DEFAULT_HOSPITALS.map(h => calculateDistance(userCoords.lat, userCoords.lng, h.lat, h.lng))
    );

    if (minDistanceToDefault > 40) {
      // User is in a different city or location! Include local generated hospitals for them
      const localHospitals = generateLocalHospitalsForCoords(userCoords.lat, userCoords.lng);
      // Merge unique by id
      const existingIds = new Set(baseList.map(h => h.id));
      localHospitals.forEach(lh => {
        if (!existingIds.has(lh.id)) {
          baseList.push(lh);
        }
      });
    }
  }

  // Calculate live distance & ETA if coordinates provided
  if (userCoords) {
    baseList = baseList.map(h => {
      const dist = calculateDistance(userCoords.lat, userCoords.lng, h.lat, h.lng);
      return {
        ...h,
        distanceKm: dist,
        etaMinutes: calculateEta(dist)
      };
    });
    // Sort nearest first
    baseList.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
  }

  return baseList;
}

export function saveHospital(newHospital: Hospital): Hospital[] {
  const current = getStoredHospitals();
  const index = current.findIndex(h => h.id === newHospital.id);
  let updated: Hospital[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = newHospital;
  } else {
    updated = [newHospital, ...current];
  }
  localStorage.setItem('glyguard_hospitals', JSON.stringify(updated));
  return updated;
}

export function updateHospitalBeds(
  hospitalId: string,
  icuBeds: number,
  generalBeds: number,
  onDutyDoctor?: string,
  specialty?: string
): Hospital[] {
  const current = getStoredHospitals();
  const updated = current.map(h => {
    if (h.id === hospitalId) {
      return {
        ...h,
        icuBedsAvailable: Math.max(0, icuBeds),
        generalBedsAvailable: Math.max(0, generalBeds),
        ...(onDutyDoctor ? { onDutyDoctor } : {}),
        ...(specialty ? { onDutySpecialty: specialty } : {})
      };
    }
    return h;
  });
  localStorage.setItem('glyguard_hospitals', JSON.stringify(updated));
  return updated;
}

export function getDispatches(): EmergencyDispatch[] {
  try {
    const raw = localStorage.getItem('glyguard_dispatches');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function createDispatch(dispatch: EmergencyDispatch): EmergencyDispatch[] {
  const current = getDispatches();
  const updated = [dispatch, ...current];
  localStorage.setItem('glyguard_dispatches', JSON.stringify(updated));
  return updated;
}

export function updateDispatchStatus(
  dispatchId: string,
  status: 'Dispatched' | 'En Route' | 'Arrived' | 'Completed'
): EmergencyDispatch[] {
  const current = getDispatches();
  const updated = current.map(d => (d.id === dispatchId ? { ...d, status } : d));
  localStorage.setItem('glyguard_dispatches', JSON.stringify(updated));
  return updated;
}

export function getTriageEntries(): RealtimeTriageEntry[] {
  try {
    const raw = localStorage.getItem('glyguard_triage');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveTriageEntry(entry: RealtimeTriageEntry): RealtimeTriageEntry[] {
  const current = getTriageEntries();
  const updated = [entry, ...current];
  localStorage.setItem('glyguard_triage', JSON.stringify(updated));
  return updated;
}

export function formatEmergencyHandoff(
  patientName: string,
  patientHealthId: string,
  currentGlucose: number,
  emergencyContact: string
): string {
  return [
    'GLYGUARD AI EMERGENCY HANDOFF',
    `Patient: ${patientName} (Health ID: ${patientHealthId})`,
    `Latest Glucose: ${currentGlucose} mg/dL`,
    `Emergency Contact: ${emergencyContact}`,
    `Timestamp: ${new Date().toLocaleString()}`
  ].join('\n');
}

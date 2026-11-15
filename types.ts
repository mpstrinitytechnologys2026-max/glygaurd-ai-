
export type UserRole = 'Patient' | 'Doctor' | 'Caregiver';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  healthId: string; // ABDM style Health ID
  doctorName?: string;
  doctorPhone?: string;
  emergencyContact?: string;
  emergencyContactName?: string;
  emergencyContacts?: { id: string; name: string; phone: string }[];
  pharmacyPhone?: string;
  patients?: User[]; // For Doctor view
}

export interface ConnectedDevice {
  id: string;
  name: string;
  connected: boolean;
  lastSync: Date;
  battery?: number;
}

export interface GlucoseReading {
  id: string;
  value: number; // mg/dL
  timestamp: Date;
  type: 'Manual' | 'CGM' | 'Bluetooth';
}

export interface PredictionPoint {
  value: number;
  timestamp: Date;
}

export interface InsulinLog {
  id: string;
  units: number;
  type: 'Rapid' | 'Long-acting' | 'Pill';
  timestamp: Date;
  name: string;
}

export interface MealLog {
  id: string;
  description: string;
  carbs: number;
  sugar: number;
  timestamp: Date;
}

export interface ActivityLog {
  id: string;
  description: string;
  duration: number; // minutes
  intensity: 'Low' | 'Medium' | 'High';
  timestamp: Date;
}

export interface MealPlanItem {
  type: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';
  suggestion: string;
  calories: number;
  carbs: number;
  reason: string;
}

export interface DoctorMessage {
  id: string;
  sender: 'user' | 'doctor' | 'caregiver';
  text: string;
  imageUrl?: string;
  timestamp: Date;
}

export interface HealthInsight {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface AppState {
  user: User | null;
  isHighContrast: boolean;
  isVoiceActive: boolean;
  glucoseReadings: GlucoseReading[];
  predictions: PredictionPoint[];
  insulinLogs: InsulinLog[];
  mealLogs: MealLog[];
  activityLogs: ActivityLog[];
}

export interface Hospital {
  id: string;
  name: string;
  nameTa?: string;
  lat: number;
  lng: number;
  address: string;
  phone: string;
  emergencyPhone: string;
  icuBedsAvailable: number;
  generalBedsAvailable: number;
  totalBeds: number;
  hasEmergencyICU: boolean;
  hasOxygenSupport: boolean;
  onDutyDoctor: string;
  onDutySpecialty: string;
  distanceKm?: number;
  etaMinutes?: number;
  rating?: number;
  isUserAdded?: boolean;
}

export interface EmergencyDispatch {
  id: string;
  hospitalId: string;
  hospitalName: string;
  vehicleType: 'Ambulance' | 'Auto-Rickshaw' | 'Emergency-Van';
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  status: 'Dispatched' | 'En Route' | 'Arrived' | 'Completed';
  etaMinutes: number;
  timestamp: string;
  patientVitals?: {
    glucose: number;
    bp?: string;
    pulse?: number;
    spo2?: number;
  };
  pickupLocation: {
    lat: number;
    lng: number;
    address?: string;
  };
}

export interface RealtimeTriageEntry {
  id: string;
  patientName: string;
  glucose: number;
  systolicBP: number;
  diastolicBP: number;
  heartRate: number;
  spo2: number;
  symptoms: string;
  priority: 'Red (Critical)' | 'Yellow (Urgent)' | 'Green (Stable)';
  timestamp: string;
  hospitalId?: string;
  hospitalName?: string;
}

export type SymptomSeverity = 'None' | 'Mild' | 'Moderate' | 'Severe';
export type DischargeType = 'None' | 'Clear / Serous' | 'Cloudy' | 'Purulent / Yellow-Green' | 'Bloody';
export type WoundStatus = 'Active' | 'Healing' | 'Stable' | 'Deteriorating' | 'Resolved';

export interface WoundObservation {
  id: string;
  woundId: string;
  timestamp: Date;
  photoUrl?: string;
  painLevel: number;
  redness: SymptomSeverity;
  swelling: SymptomSeverity;
  discharge: DischargeType;
  warmth: boolean;
  odor: boolean;
  notes?: string;
  stage2AiAnalysis?: {
    tissueType?: string;
    healingScore?: number;
    clinicalFlags?: string[];
    summary?: string;
  };
}

export interface Wound {
  id: string;
  name: string;
  location: string;
  registeredDate: Date;
  status: WoundStatus;
  initialNotes?: string;
  observations: WoundObservation[];
}

export type BloodPressureCategory = 'Normal' | 'Elevated' | 'Stage 1' | 'Stage 2' | 'Hypertensive Crisis';

export interface BloodPressureLog {
  id: string;
  systolic: number;
  diastolic: number;
  pulse?: number;
  category: BloodPressureCategory;
  notes?: string;
  timestamp: Date;
}

export interface MeetingLog {
  id: string;
  title?: string;
  participant?: string;
  duration?: number;
  summary?: string;
  timestamp: Date;
}

export interface WatchTelemetryPacket {
  glucose: number;
  heartRate?: number;
  systolicBP?: number;
  diastolicBP?: number;
  spo2?: number;
  steps?: number;
  source: 'ble-packet' | 'watch-stream' | 'simulator';
  timestamp: Date;
}

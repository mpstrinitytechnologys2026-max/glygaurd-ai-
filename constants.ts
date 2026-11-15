import { GlucoseReading, InsulinLog, MealLog, User } from './types';

export const COLORS = {
  primary: '#0ea5e9', // Sky Blue
  secondary: '#10b981', // Emerald Green
  danger: '#f43f5e', // Rose Red
  warning: '#f59e0b', // Amber
  accent: '#8b5cf6', // Violet
};

export const LOGO_URL = "https://file-service-105294337424.us-central1.run.app/upload/d3674d81-df7d-4720-bd89-8d13264c8d5a.jpg";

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
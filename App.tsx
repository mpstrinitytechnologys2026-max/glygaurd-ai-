import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense, lazy } from 'react';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { 
  GlucoseReading, InsulinLog, MealLog, HealthInsight, PredictionPoint, User, ActivityLog,
  BloodPressureLog, BloodPressureCategory, Wound, MeetingLog, WatchTelemetryPacket 
} from './types';
import { 
  MOCK_GLUCOSE, MOCK_INSULIN, MOCK_MEALS, MOCK_USER, INITIAL_MOCK_WOUNDS
} from './constants';
import { getHealthInsights, predictGlucose } from './services/geminiService';
import { bleService } from './services/bluetoothService';
import { AccessibilityProvider } from './components/AccessibilityProvider';
import { useAccessibility } from './src/contexts/AccessibilityContext';
import Dashboard from './components/Dashboard';
import VoiceAssistant from './components/VoiceAssistant';
import EmergencyPanel from './components/EmergencyPanel';
import Logo from './components/Logo';
import LanguageSelector from './components/LanguageSelector';
import LanguageChangeBanner from './components/LanguageChangeBanner';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import PWAInstallButton from './components/PWAInstallButton';
import OfflineIndicator from './components/OfflineIndicator';
import { PrivacyPolicyModal, MedicalDisclaimerModal, DeleteAccountModal } from './components/ComplianceModals';
import { APP_MODE, IS_DEMO_AUTH } from './src/config/appMode';

const MedicationTracker = lazy(() => import('./components/MedicationTracker'));
const MealPlanner = lazy(() => import('./components/MealPlanner'));
const DoctorHub = lazy(() => import('./components/DoctorHub'));
const DoctorPortal = lazy(() => import('./components/DoctorPortal'));
const BluetoothManager = lazy(() => import('./components/BluetoothManager'));
const WoundMonitor = lazy(() => import('./components/WoundMonitor'));
const HospitalFinderView = lazy(() => import('./components/HospitalFinderView'));

const ViewFallback: React.FC = () => (
  <div className="flex items-center justify-center py-16">
    <div className="h-8 w-8 rounded-full border-4 border-sky-200 border-t-sky-500 animate-spin" aria-label="Loading view" />
  </div>
);

const INITIAL_MOCK_BP: BloodPressureLog[] = [
  {
    id: 'bp-1',
    systolic: 120,
    diastolic: 80,
    pulse: 72,
    category: 'Normal',
    timestamp: new Date(Date.now() - 3600000 * 3)
  },
  {
    id: 'bp-2',
    systolic: 128,
    diastolic: 82,
    pulse: 76,
    category: 'Stage 1',
    timestamp: new Date(Date.now() - 3600000 * 24)
  },
  {
    id: 'bp-3',
    systolic: 118,
    diastolic: 78,
    pulse: 70,
    category: 'Normal',
    timestamp: new Date(Date.now() - 3600000 * 48)
  }
];

const calculateBPCategory = (systolic: number, diastolic: number): BloodPressureCategory => {
  if (systolic >= 180 || diastolic >= 120) return 'Hypertensive Crisis';
  if (systolic >= 140 || diastolic >= 90) return 'Stage 2';
  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) return 'Stage 1';
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) return 'Elevated';
  return 'Normal';
};

const getBPCategoryBadge = (category: BloodPressureCategory) => {
  switch (category) {
    case 'Normal':
      return { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
    case 'Elevated':
      return { bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' };
    case 'Stage 1':
      return { bg: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' };
    case 'Stage 2':
      return { bg: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' };
    case 'Hypertensive Crisis':
      return { bg: 'bg-rose-100 text-rose-800 border-rose-300 font-extrabold animate-pulse', dot: 'bg-rose-600' };
    default:
      return { bg: 'bg-slate-50 text-slate-700 border-slate-200', dot: 'bg-slate-400' };
  }
};

// Explicitly selectable demo mode for demonstrations. Production is the safe default.
// App and authentication modes are centralized in src/config/appMode.ts.

const AppContent: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<'Patient' | 'Doctor' | 'Caregiver'>('Patient');
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'logs' | 'meds' | 'profile' | 'meals' | 'doctor' | 'wound' | 'hospitals'>('dashboard');
  const [logView, setLogView] = useState<'glucose' | 'meal' | 'activity' | 'bp' | 'wound'>('glucose');
  const [mealSubTab, setMealSubTab] = useState<'plan' | 'log'>('plan');
  
  const [glucoseReadings, setGlucoseReadings] = useState<GlucoseReading[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_glucose');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({ ...item, timestamp: new Date(item.timestamp) }));
        }
      }
    } catch (e) {
      console.warn('Error loading glucose logs:', e);
    }
    return MOCK_GLUCOSE;
  });
  const [insulinLogs, setInsulinLogs] = useState<InsulinLog[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_insulin');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({ ...item, timestamp: new Date(item.timestamp) }));
        }
      }
    } catch (e) {
      console.warn('Error loading insulin logs:', e);
    }
    return MOCK_INSULIN;
  });
  const [mealLogs, setMealLogs] = useState<MealLog[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_meals');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({ ...item, timestamp: new Date(item.timestamp) }));
        }
      }
    } catch (e) {
      console.warn('Error loading meal logs:', e);
    }
    return MOCK_MEALS;
  });
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_activity');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.map((item: any) => ({ ...item, timestamp: new Date(item.timestamp) }));
        }
      }
    } catch (e) {
      console.warn('Error loading activity logs:', e);
    }
    return [];
  });
  const [bloodPressureLogs, setBloodPressureLogs] = useState<BloodPressureLog[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_bp_logs');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map((item: any) => ({ ...item, timestamp: new Date(item.timestamp) }));
      }
    } catch (e) {
      console.warn('Error loading BP logs:', e);
    }
    return INITIAL_MOCK_BP;
  });
  const [wounds, setWounds] = useState<Wound[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_wounds');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map((w: any) => ({
          ...w,
          registeredDate: new Date(w.registeredDate),
          observations: (w.observations || []).map((o: any) => ({
            ...o,
            timestamp: new Date(o.timestamp)
          }))
        }));
      }
    } catch (e) {
      console.warn('Error loading wounds:', e);
    }
    return INITIAL_MOCK_WOUNDS;
  });
  const [meetingLogs, setMeetingLogs] = useState<MeetingLog[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_meetings');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
      }
    } catch (e) {
      console.warn('Error loading meeting logs:', e);
    }
    return [];
  });
  const [predictions, setPredictions] = useState<PredictionPoint[]>([]);
  const [insights, setInsights] = useState<HealthInsight[]>(() => {
    try {
      const stored = localStorage.getItem('glyguard_insights');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error loading insights:', e);
    }
    return [];
  });

  // Bluetooth & Continuous Smartwatch Auto-Log State (Active across all tabs)
  const [btConnected, setBtConnected] = useState(false);
  const [btDeviceName, setBtDeviceName] = useState<string | null>(null);
  const [btSimulating, setBtSimulating] = useState(false);
  const [btAutoLogEnabled, setBtAutoLogEnabled] = useState(true);
  const [watchTelemetry, setWatchTelemetry] = useState<WatchTelemetryPacket | null>(null);
  const [watchLogCount, setWatchLogCount] = useState(0);
  const btAutoLogRef = useRef(true);
  const lastBlePacketTimeRef = useRef<number>(0);
  const lastGlucoseRef = useRef<number>(118);
  const watchTickCountRef = useRef<number>(0);
  const watchStepsRef = useRef<number>(1240);
  const lastInsightsFetchRef = useRef<number>(0);
  const lastInsightsMealCountRef = useRef<number>(-1);

  // Login State
  const [loginPhone, setLoginPhone] = useState('');
  const [loginOTP, setLoginOTP] = useState('');
  const [showOTP, setShowOTP] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [loginMode, setLoginMode] = useState<'Patient' | 'Doctor' | 'Caregiver'>('Patient');

  // Emergency Contact Form State
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [isEditingEc, setIsEditingEc] = useState(false);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');
  const [editProfilePhone, setEditProfilePhone] = useState('');

  // Alert State
  const [isAlertActive, setIsAlertActive] = useState(false);
  const [alertType, setAlertType] = useState<'LOW' | 'HIGH' | null>(null);
  const [autoCallTimer, setAutoCallTimer] = useState<number | null>(null);
  const [sosAutoTrigger, setSosAutoTrigger] = useState(false);
  const [screenFlash, setScreenFlash] = useState<string | null>(null);
  const [autoProtection, setAutoProtection] = useState(true);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const dismissedAlertReadingIdRef = useRef<string | null>(null);
  const vibrationRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Google Maps Quota Listener
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Play Store Compliance Modals State
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [requireDisclaimerAccept, setRequireDisclaimerAccept] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Show Medical Disclaimer once on first launch
  useEffect(() => {
    try {
      const accepted = localStorage.getItem('glyguard_disclaimer_accepted');
      if (!accepted) {
        setRequireDisclaimerAccept(true);
        setShowDisclaimerModal(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Native Android StatusBar & SplashScreen setup
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#0f172a' }).catch(() => {});
    SplashScreen.hide().catch(() => {});
  }, []);

  // Native Android Hardware Back Button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', ({ canGoBack }) => {
      if (showPrivacyModal) {
        setShowPrivacyModal(false);
        return;
      }
      if (showDisclaimerModal && !requireDisclaimerAccept) {
        setShowDisclaimerModal(false);
        return;
      }
      if (showDeleteModal) {
        setShowDeleteModal(false);
        return;
      }
      if (user && userRole === 'Patient' && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return;
      }
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    }).then((handle) => {
      listenerHandle = handle;
    });
    return () => {
      listenerHandle?.remove();
    };
  }, [showPrivacyModal, showDisclaimerModal, requireDisclaimerAccept, showDeleteModal, user, userRole, activeTab]);

  // Form States
  const [manualGlucose, setManualGlucose] = useState<string>('');
  const [manualType, setManualType] = useState<'Manual' | 'CGM'>('Manual');
  const [mealDesc, setMealDesc] = useState<string>('');
  const [mealCarbs, setMealCarbs] = useState<string>('');
  const [mealSugar, setMealSugar] = useState<string>('');
  
  // Blood Pressure Form States
  const [bpSystolic, setBpSystolic] = useState<string>('120');
  const [bpDiastolic, setBpDiastolic] = useState<string>('80');
  const [bpPulse, setBpPulse] = useState<string>('72');
  const [bpNotes, setBpNotes] = useState<string>('');
  const [bpAlertCrisis, setBpAlertCrisis] = useState<boolean>(false);

  // Activity Form States
  const [activityDesc, setActivityDesc] = useState<string>('');
  const [activityDuration, setActivityDuration] = useState<string>('30');
  const [activityIntensity, setActivityIntensity] = useState<'Low' | 'Medium' | 'High'>('Medium');
  
  const { highContrast, toggleHighContrast, voiceEnabled, toggleVoice, announce, t, language } = useAccessibility();

  // Load Persistence (Automatic Login)
  useEffect(() => {
    const storedUser = localStorage.getItem('glyguard_user');
    if (storedUser) {
        try {
            const parsedUser = JSON.parse(storedUser);
            if (parsedUser.role === 'Doctor') setUserRole('Doctor');
            else if (parsedUser.role === 'Caregiver') setUserRole('Caregiver');
            else setUserRole('Patient');
            setUser(parsedUser);
        } catch (e) {
            console.error("Auth Error", e);
            localStorage.removeItem('glyguard_user');
        }
    }
    
    const savedAutoProt = localStorage.getItem('glyguard_auto_protection');
    if (savedAutoProt !== null) {
        setAutoProtection(JSON.parse(savedAutoProt));
    }

    const timer = setTimeout(() => setIsAuthChecking(false), 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (user) {
        setEcName(user.emergencyContactName || '');
        setEcPhone(user.emergencyContact || '');
    }
  }, [user]);

  useEffect(() => {
    if (user && userRole === 'Patient') {
      localStorage.setItem('glyguard_glucose', JSON.stringify(glucoseReadings));
      localStorage.setItem('glyguard_meals', JSON.stringify(mealLogs));
      localStorage.setItem('glyguard_insulin', JSON.stringify(insulinLogs));
      localStorage.setItem('glyguard_activity', JSON.stringify(activityLogs));
      localStorage.setItem('glyguard_bp_logs', JSON.stringify(bloodPressureLogs));
      localStorage.setItem('glyguard_wounds', JSON.stringify(wounds));
      localStorage.setItem('glyguard_insights', JSON.stringify(insights));
      localStorage.setItem('glyguard_meetings', JSON.stringify(meetingLogs));
    }
  }, [glucoseReadings, mealLogs, insulinLogs, activityLogs, bloodPressureLogs, wounds, insights, meetingLogs, user, userRole]);

  const refreshAI = useCallback(async () => {
    const newPredictions = await predictGlucose(glucoseReadings);
    setPredictions(newPredictions);

    const now = Date.now();
    const shouldRefreshInsights =
      lastInsightsFetchRef.current === 0 ||
      now - lastInsightsFetchRef.current >= 60000 ||
      mealLogs.length !== lastInsightsMealCountRef.current;

    if (shouldRefreshInsights) {
      lastInsightsFetchRef.current = now;
      lastInsightsMealCountRef.current = mealLogs.length;
      const newInsights = await getHealthInsights(glucoseReadings, mealLogs);
      setInsights(newInsights);
    }
  }, [glucoseReadings, mealLogs]);

  useEffect(() => {
    if (user && userRole === 'Patient') {
      refreshAI();
    }
  }, [user, userRole, refreshAI]);

  const timeline = useMemo(() => {
    const events = [
      ...glucoseReadings.map(r => ({ ...r, eventType: 'glucose' as const })),
      ...insulinLogs.map(i => ({ ...i, eventType: 'insulin' as const })),
      ...mealLogs.map(m => ({ ...m, eventType: 'meal' as const })),
      ...activityLogs.map(a => ({ ...a, eventType: 'activity' as const })),
      ...bloodPressureLogs.map(b => ({ ...b, eventType: 'blood_pressure' as const })),
      ...meetingLogs.map(m => ({
        ...m,
        eventType: 'meeting' as const,
        description: `${m.participant ? m.participant + ': ' : ''}${m.summary}`
      })),
    ];
    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [glucoseReadings, insulinLogs, mealLogs, activityLogs, bloodPressureLogs, meetingLogs]);

  // Audio & Haptic Alarm Handling
  useEffect(() => {
    let volumeInterval: any;
    if (isAlertActive) {
      const vibratePattern = () => {
        if ("vibrate" in navigator) navigator.vibrate([500, 200, 500, 1000]);
      };
      vibratePattern(); 
      vibrationRef.current = setInterval(vibratePattern, 2200); 
      
      if (!audioRef.current) {
          audioRef.current = new Audio('https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg');
          audioRef.current.loop = true;
      }
      audioRef.current.volume = 0.2;
      audioRef.current.play().catch(e => console.warn("Audio autoplay blocked:", e));

      let step = 0;
      volumeInterval = setInterval(() => {
        step++;
        if (audioRef.current) {
          let newVolume = 0.2 + (step * 0.08);
          if (newVolume >= 1.0) {
            newVolume = 1.0;
            clearInterval(volumeInterval);
          }
          audioRef.current.volume = newVolume;
        }
      }, 1000);
    } else {
      if (vibrationRef.current) {
        clearInterval(vibrationRef.current);
        vibrationRef.current = null;
      }
      if ("vibrate" in navigator) navigator.vibrate(0);
      
      if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
      }
    }
    return () => {
      if (vibrationRef.current) clearInterval(vibrationRef.current);
      if (volumeInterval) clearInterval(volumeInterval);
      if (audioRef.current) {
          audioRef.current.pause();
      }
    };
  }, [isAlertActive]);

  const getLocationLink = useCallback(async (): Promise<string> => {
    return new Promise((resolve) => {
        if (!navigator.geolocation) {
            resolve('');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                resolve(`https://www.google.com/maps?q=${latitude},${longitude}`);
            },
            () => resolve(''),
            { enableHighAccuracy: true, timeout: 5000 }
        );
    });
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(manualGlucose);
    if (isNaN(val)) return;

    const newReading: GlucoseReading = {
      id: Date.now().toString(),
      value: val,
      timestamp: new Date(),
      type: manualType
    };

    setGlucoseReadings(prev => [...prev, newReading]);
    setManualGlucose('');
    announce(`${t('glucose_logged')}: ${val} mg/dL`);
  };

  const handleBpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sys = parseInt(bpSystolic);
    const dia = parseInt(bpDiastolic);
    const pul = parseInt(bpPulse);
    if (isNaN(sys) || isNaN(dia)) return;

    const category = calculateBPCategory(sys, dia);
    const newLog: BloodPressureLog = {
      id: `bp-${Date.now()}`,
      systolic: sys,
      diastolic: dia,
      pulse: isNaN(pul) ? undefined : pul,
      category,
      notes: bpNotes.trim() || undefined,
      timestamp: new Date()
    };

    setBloodPressureLogs(prev => [newLog, ...prev]);
    setBpNotes('');
    
    if (category === 'Hypertensive Crisis') {
      setBpAlertCrisis(true);
      announce(language === 'ta' ? 'அபாயகரமான ரத்த அழுத்த எச்சரிக்கை!' : 'Hypertensive crisis alert! Please consult your doctor immediately.');
    } else {
      announce(`${sys}/${dia} mmHg ${category}`);
    }
  };

  const handleAddInsulin = (log: InsulinLog) => {
    setInsulinLogs(prev => [...prev, log]);
  };

  const handleActivitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = activityDesc.trim();
    const dur = parseInt(activityDuration, 10);
    if (!desc || isNaN(dur) || dur <= 0) return;

    const newAct: ActivityLog = {
      id: `act-${Date.now()}`,
      description: desc,
      duration: dur,
      intensity: activityIntensity,
      timestamp: new Date()
    };

    setActivityLogs(prev => [newAct, ...prev]);
    setActivityDesc('');
    setActivityDuration('30');
    announce(`${t('activity') || 'Activity'} logged: ${desc}, ${dur} minutes`);
  };

  const handleDismissCriticalAlert = useCallback(() => {
    const latest = glucoseReadings[glucoseReadings.length - 1];
    if (latest) {
      dismissedAlertReadingIdRef.current = latest.id;
    }
    setIsAlertActive(false);
    setAlertType(null);
    setAutoCallTimer(null);
    setScreenFlash(null);
  }, [glucoseReadings]);

  // Monitor critical glucose readings when Auto-Protection is enabled
  useEffect(() => {
    if (!user || userRole !== 'Patient' || !autoProtection || glucoseReadings.length === 0) {
      return;
    }
    const latest = glucoseReadings[glucoseReadings.length - 1];
    if (!latest || latest.id === dismissedAlertReadingIdRef.current) return;

    if (latest.value < 70 || latest.value > 250) {
      const nextType = latest.value < 70 ? 'LOW' : 'HIGH';
      setAlertType(nextType);
      setIsAlertActive(true);
      setScreenFlash('bg-rose-600/30');
      setAutoCallTimer((prev) => (prev === null ? 15 : prev));
      announce(
        nextType === 'LOW'
          ? `Critical low glucose alert: ${latest.value} mg/dL. Take fast-acting sugar immediately.`
          : `Critical high glucose alert: ${latest.value} mg/dL. Check ketones and contact your doctor.`
      );
    }
  }, [glucoseReadings, autoProtection, user, userRole, announce]);

  // Escalation countdown for Auto-Protection alert
  useEffect(() => {
    if (!isAlertActive || autoCallTimer === null) return;
    if (autoCallTimer <= 0) {
      const latest = glucoseReadings[glucoseReadings.length - 1];
      if (latest) dismissedAlertReadingIdRef.current = latest.id;
      setIsAlertActive(false);
      setScreenFlash(null);
      setAutoCallTimer(null);
      setActiveTab('profile');
      setSosAutoTrigger(true);
      return;
    }
    const timer = setTimeout(() => {
      setAutoCallTimer((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isAlertActive, autoCallTimer, glucoseReadings]);

  useEffect(() => {
    btAutoLogRef.current = btAutoLogEnabled;
  }, [btAutoLogEnabled]);

  useEffect(() => {
    if (glucoseReadings.length > 0) {
      lastGlucoseRef.current = glucoseReadings[glucoseReadings.length - 1].value;
    }
  }, [glucoseReadings]);

  const recordWatchTelemetry = useCallback((packet: WatchTelemetryPacket) => {
    setWatchTelemetry(packet);
    if (!btAutoLogRef.current) return;

    watchTickCountRef.current += 1;
    const tick = watchTickCountRef.current;

    const newReading: GlucoseReading = {
      id: `watch-g-${Date.now()}-${tick}`,
      value: packet.glucose,
      timestamp: packet.timestamp || new Date(),
      type: 'Bluetooth'
    };
    setGlucoseReadings(prev => [...prev.slice(-199), newReading]);

    // Log Blood Pressure & Pulse on incoming BLE BP packets or every ~30s stream checkpoint
    if (packet.systolicBP && packet.diastolicBP && (packet.source === 'ble-packet' || tick === 1 || tick % 6 === 0)) {
      const category = calculateBPCategory(packet.systolicBP, packet.diastolicBP);
      const newBp: BloodPressureLog = {
        id: `watch-bp-${Date.now()}-${tick}`,
        systolic: packet.systolicBP,
        diastolic: packet.diastolicBP,
        pulse: packet.heartRate,
        category,
        notes: 'Smartwatch Auto-Sync',
        timestamp: packet.timestamp || new Date()
      };
      setBloodPressureLogs(prev => [newBp, ...prev.slice(0, 99)]);
    }

    // Log continuous Activity milestone every ~60s (12 ticks) or explicit steps packet
    if (packet.steps && (tick === 1 || tick % 12 === 0)) {
      const newAct: ActivityLog = {
        id: `watch-act-${Date.now()}-${tick}`,
        description: `Smartwatch Walk (${packet.steps} steps${packet.heartRate ? ` · ${packet.heartRate} bpm` : ''})`,
        duration: 5,
        intensity: packet.heartRate && packet.heartRate > 95 ? 'High' : 'Medium',
        timestamp: packet.timestamp || new Date()
      };
      setActivityLogs(prev => [newAct, ...prev.slice(0, 49)]);
    }

    setWatchLogCount(prev => prev + 1);
  }, []);

  // Root-level BLE telemetry & disconnect listeners (persist across tab switches)
  useEffect(() => {
    const unsubTelemetry = bleService.onTelemetry((packet) => {
      lastBlePacketTimeRef.current = Date.now();
      recordWatchTelemetry(packet);
    });
    const unsubDisconnect = bleService.onDisconnect(() => {
      setBtConnected(false);
      setBtDeviceName(null);
      setBtSimulating(false);
    });
    return () => {
      unsubTelemetry();
      unsubDisconnect();
    };
  }, [recordWatchTelemetry]);

  // Continuous 5-second Real-Time Wearable Stream when watch is connected & auto-log active
  useEffect(() => {
    if (!btConnected || !btAutoLogEnabled || !user || userRole !== 'Patient') return;

    const interval = setInterval(() => {
      // If a real BLE hardware packet arrived in the last 4.5s, avoid duplicating it
      if (Date.now() - lastBlePacketTimeRef.current < 4500) return;

      const prevGlucose = lastGlucoseRef.current || 115;
      const drift = Math.floor(Math.random() * 7) - 3; // -3 to +3 smooth physiological change
      const nextGlucose = Math.max(82, Math.min(185, prevGlucose + drift));
      const nextHr = 70 + Math.floor(Math.random() * 14);
      const nextSys = 117 + Math.floor(Math.random() * 8);
      const nextDia = 76 + Math.floor(Math.random() * 6);
      const nextSpo2 = 97 + Math.floor(Math.random() * 3);
      watchStepsRef.current += 6 + Math.floor(Math.random() * 8);

      recordWatchTelemetry({
        glucose: nextGlucose,
        heartRate: nextHr,
        systolicBP: nextSys,
        diastolicBP: nextDia,
        spo2: nextSpo2,
        steps: watchStepsRef.current,
        source: btSimulating ? 'simulator' : 'watch-stream',
        timestamp: new Date()
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [btConnected, btAutoLogEnabled, btSimulating, user, userRole, recordWatchTelemetry]);

  const handleBluetoothReading = (val: number) => {
    recordWatchTelemetry({
      glucose: val,
      source: 'ble-packet',
      timestamp: new Date()
    });
    announce(`Watch synced glucose: ${val} mg/dL`);
  };

  const handleDeviceStatusChange = useCallback((connected: boolean, name?: string) => {
    setBtConnected(connected);
    if (connected) {
      setBtDeviceName(name || bleService.getConnectedDeviceName() || 'Smartwatch');
      setBtAutoLogEnabled(true);
      watchTickCountRef.current = 0;
    } else {
      setBtDeviceName(null);
      setBtSimulating(false);
    }
  }, []);

  const handleStartSimulation = useCallback(() => {
    setBtConnected(true);
    setBtSimulating(true);
    setBtDeviceName('Smartwatch BLE (Auto)');
    setBtAutoLogEnabled(true);
    setWatchLogCount(0);
    watchTickCountRef.current = 0;
    lastBlePacketTimeRef.current = 0;

    const initialGlucose = 112 + Math.floor(Math.random() * 12);
    recordWatchTelemetry({
      glucose: initialGlucose,
      heartRate: 74,
      systolicBP: 120,
      diastolicBP: 78,
      spo2: 98,
      steps: watchStepsRef.current,
      source: 'simulator',
      timestamp: new Date()
    });
    announce(language === 'ta' ? 'ஸ்மார்ட் வாட்ச் ஆட்டோ லாக் தொடங்கியது' : 'Smartwatch continuous auto-logging started');
  }, [recordWatchTelemetry, announce, language]);

  const handleStopSimulation = useCallback(() => {
    setBtConnected(false);
    setBtSimulating(false);
    setBtDeviceName(null);
  }, []);

  const handleToggleWatchAutoLog = useCallback(() => {
    setBtAutoLogEnabled(prev => {
      const next = !prev;
      announce(
        language === 'ta'
          ? (next ? 'வாட்ச் ஆட்டோ லாக் தொடர்கிறது' : 'வாட்ச் ஆட்டோ லாக் நிறுத்தப்பட்டது')
          : (next ? 'Watch Auto-Logging Resumed' : 'Watch Auto-Logging Paused')
      );
      return next;
    });
  }, [announce, language]);

  // Voice intent handling is wired after report & pharmacy helpers below

  const toggleAutoProtection = () => {
    const val = !autoProtection;
    setAutoProtection(val);
    localStorage.setItem('glyguard_auto_protection', JSON.stringify(val));
    announce(val ? "Auto Protection Enabled" : "Auto Protection Disabled");
  };

  const startEditingProfile = () => {
    if (!user) return;
    setEditProfileName(user.name);
    setEditProfilePhone(user.phone);
    setIsEditingProfile(true);
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const updated: User = {
      ...user,
      name: editProfileName,
      phone: editProfilePhone
    };
    setUser(updated);
    localStorage.setItem('glyguard_user', JSON.stringify(updated));
    setIsEditingProfile(false);
    announce(t('profile_updated') || "Profile updated.");
  };

  const handleUpdateEmergencyContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const updated: User = {
      ...user,
      emergencyContactName: ecName,
      emergencyContact: ecPhone
    };
    setUser(updated);
    localStorage.setItem('glyguard_user', JSON.stringify(updated));
    setIsEditingEc(false);
    announce("Emergency contact saved.");
  };

  const handleRemoveEmergencyContact = () => {
    if (!user) return;
    const updated: User = {
      ...user,
      emergencyContactName: '',
      emergencyContact: ''
    };
    setUser(updated);
    setEcName('');
    setEcPhone('');
    localStorage.setItem('glyguard_user', JSON.stringify(updated));
    announce("Emergency contact removed.");
  };

  const handleDownloadReport = () => {
    try {
      const doc = new jsPDF();
      doc.setFontSize(20);
      doc.text("GlyGuard AI - Comprehensive Patient Health Summary", 14, 22);
      doc.setFontSize(11);
      doc.text(`Patient: ${user?.name || 'Ramesh Prasad'} | ID: ${user?.healthId || 'ABDM-9823'} | Generated: ${new Date().toLocaleDateString()}`, 14, 30);

      const tableData = glucoseReadings.slice(-10).map(r => [
        new Date(r.timestamp).toLocaleDateString() + ' ' + new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        `${r.value} mg/dL`,
        r.type,
        r.value < 70 ? 'LOW' : r.value > 180 ? 'HIGH' : 'NORMAL'
      ]);

      autoTable(doc, {
        head: [['Date & Time', 'Glucose', 'Measurement Source', 'Clinical Status']],
        body: tableData,
        startY: 38,
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42] }
      });

      doc.save(`GlyGuard_Report_${user?.name?.replace(/\s+/g, '_') || 'Patient'}.pdf`);
      announce("Report downloaded successfully.");
    } catch (e) {
      console.error(e);
    }
  };

  const handleContactPharmacy = () => {
    const phone = user?.pharmacyPhone || '+91 98401 99999';
    window.open(`tel:${phone}`);
  };

  const handleVoiceData = (extracted: { type: string; data: any }) => {
    const { type, data = {} } = extracted || {};
    if (!type) return;

    switch (type) {
      case 'glucose': {
        const val = Number(data.value);
        if (!isNaN(val) && val > 0) {
          setGlucoseReadings(prev => [...prev, {
            id: Date.now().toString(),
            value: val,
            timestamp: new Date(),
            type: 'Manual'
          }]);
          announce(`Voice logged glucose: ${val} mg/dL`);
        }
        break;
      }
      case 'blood_pressure': {
        const sys = Number(data.systolic);
        const dia = Number(data.diastolic);
        const pul = data.pulse ? Number(data.pulse) : undefined;
        if (!isNaN(sys) && !isNaN(dia) && sys > 0 && dia > 0) {
          const category = calculateBPCategory(sys, dia);
          const newBp: BloodPressureLog = {
            id: `bp-${Date.now()}`,
            systolic: sys,
            diastolic: dia,
            pulse: pul && !isNaN(pul) ? pul : undefined,
            category,
            notes: 'Voice Logged',
            timestamp: new Date()
          };
          setBloodPressureLogs(prev => [newBp, ...prev]);
          if (category === 'Hypertensive Crisis') setBpAlertCrisis(true);
          announce(`Voice logged blood pressure: ${sys} over ${dia}`);
        }
        break;
      }
      case 'insulin': {
        const units = Number(data.units);
        if (!isNaN(units) && units > 0) {
          setInsulinLogs(prev => [...prev, {
            id: `ins-${Date.now()}`,
            name: data.name || 'Insulin',
            units,
            type: 'Rapid',
            timestamp: new Date()
          }]);
          announce(`Voice logged ${units} units of insulin`);
        }
        break;
      }
      case 'meal': {
        const desc = data.description || data.name || 'Voice Meal';
        setMealLogs(prev => [...prev, {
          id: `meal-${Date.now()}`,
          description: desc,
          carbs: Number(data.carbs) || 35,
          sugar: Number(data.sugar) || 4,
          timestamp: new Date()
        }]);
        announce(`Voice logged meal: ${desc}`);
        break;
      }
      case 'activity': {
        const desc = data.description || data.name || 'Walking / Exercise';
        const duration = Number(data.duration) || 20;
        const intensityRaw = String(data.intensity || 'Medium');
        const intensity: 'Low' | 'Medium' | 'High' =
          intensityRaw.toLowerCase() === 'high' ? 'High' :
          intensityRaw.toLowerCase() === 'low' ? 'Low' : 'Medium';
        setActivityLogs(prev => [{
          id: `act-${Date.now()}`,
          description: desc,
          duration,
          intensity,
          timestamp: new Date()
        }, ...prev]);
        announce(`Voice logged activity: ${desc} for ${duration} minutes`);
        break;
      }
      case 'meeting': {
        const summary = data.summary || data.description || 'Consultation logged by voice';
        const newMeeting: MeetingLog = {
          id: `meet-${Date.now()}`,
          title: data.title || 'Doctor Consultation',
          participant: data.participant || user?.doctorName || 'Care Team',
          duration: Number(data.duration) || 20,
          summary,
          timestamp: new Date()
        };
        setMeetingLogs(prev => [newMeeting, ...prev]);
        setActiveTab('logs');
        announce(`Meeting logged: ${newMeeting.title}`);
        break;
      }
      case 'navigation': {
        const target = String(data.tab || 'dashboard').toLowerCase();
        if (target === 'diet' || target === 'meals' || target === 'meal') {
          setActiveTab('logs');
          setLogView('meal');
        } else if (['dashboard', 'logs', 'meds', 'profile', 'doctor', 'wound', 'hospitals'].includes(target)) {
          setActiveTab(target as any);
        }
        announce(`Navigating to ${target}`);
        break;
      }
      case 'plan_meals':
        setActiveTab('logs');
        setLogView('meal');
        setMealSubTab('plan');
        announce('Opening AI Meal Planner');
        break;
      case 'download_report':
        handleDownloadReport();
        break;
      case 'contact_pharmacy':
        handleContactPharmacy();
        break;
      case 'emergency_sos':
        setActiveTab('profile');
        setSosAutoTrigger(true);
        announce('Triggering Emergency SOS');
        break;
      case 'send_message_doctor':
        setActiveTab('doctor');
        announce('Opening Doctor Hub');
        break;
      default:
        break;
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();

    // This repository currently has demo-only authentication. Never create a
    // local mock session in a production build until a real auth provider is wired in.
    if (!IS_DEMO_AUTH) {
      alert('Sign-in is not available yet. Secure phone verification has not been configured.');
      return;
    }

    if (loginOTP !== '1234') {
        alert(t('invalid_otp') || 'Invalid demo code. Use 1234 in development only.');
        return;
    }
    setIsLoginLoading(true);
    setTimeout(() => {
        let newUser: User;
        if (loginMode === 'Doctor') {
            newUser = { 
              ...MOCK_USER, 
              role: 'Doctor' as const, 
              name: 'Dr. Anjali Sharma, MD',
              phone: loginPhone ? `+91 ${loginPhone}` : '+91 98401 23456'
            };
        } else if (loginMode === 'Caregiver') {
            newUser = { 
              ...MOCK_USER, 
              role: 'Caregiver' as const, 
              name: 'Mrs. Prasad (Mother)',
              phone: loginPhone ? `+91 ${loginPhone}` : '+91 98401 11223'
            };
        } else {
            newUser = { 
              ...MOCK_USER, 
              role: 'Patient' as const,
              phone: loginPhone ? `+91 ${loginPhone}` : '+91 98765 43210' 
            };
        }
        setUser(newUser);
        setUserRole(loginMode);
        localStorage.setItem('glyguard_user', JSON.stringify(newUser));
        setIsLoginLoading(false);
        setActiveTab('dashboard');
    }, 600);
  };

  const handleLogout = () => {
    bleService.disconnect();
    setBtConnected(false);
    setBtDeviceName(null);
    setBtSimulating(false);
    watchTickCountRef.current = 0;
    lastInsightsFetchRef.current = 0;
    lastInsightsMealCountRef.current = -1;
    localStorage.removeItem('glyguard_user');
    setUser(null);
    setUserRole('Patient');
    setLoginMode('Patient');
    setLoginPhone('');
    setLoginOTP('');
    setShowOTP(false);
    setActiveTab('dashboard');
  };

  const handleDeleteAccount = () => {
    bleService.disconnect();
    setBtConnected(false);
    setBtDeviceName(null);
    setBtSimulating(false);
    setWatchTelemetry(null);
    setWatchLogCount(0);
    watchTickCountRef.current = 0;
    lastInsightsFetchRef.current = 0;
    lastInsightsMealCountRef.current = -1;

    try {
      const keysToRemove: string[] = [];
      for (let idx = 0; idx < localStorage.length; idx++) {
        const k = localStorage.key(idx);
        if (k && k.startsWith('glyguard_')) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }

    setGlucoseReadings(MOCK_GLUCOSE);
    setInsulinLogs(MOCK_INSULIN);
    setMealLogs(MOCK_MEALS);
    setActivityLogs([]);
    setBloodPressureLogs(INITIAL_MOCK_BP);
    setWounds(INITIAL_MOCK_WOUNDS);
    setInsights([]);
    setShowDeleteModal(false);
    setUser(null);
    setUserRole('Patient');
    setLoginMode('Patient');
    setLoginPhone('');
    setLoginOTP('');
    setShowOTP(false);
    setActiveTab('dashboard');
  };

  const handleAcceptDisclaimer = () => {
    try {
      localStorage.setItem('glyguard_disclaimer_accepted', 'true');
    } catch {
      // ignore
    }
    setRequireDisclaimerAccept(false);
    setShowDisclaimerModal(false);
  };

  const currentGlucose = glucoseReadings.length > 0 ? glucoseReadings[glucoseReadings.length - 1].value : 0;
  
  if (isAuthChecking) {
      return (
          <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
              <Logo size="xl" className="mb-8 animate-float" />
              <p className="text-slate-400 font-bold text-sm tracking-widest uppercase">{t('initializing')}</p>
          </div>
      );
  }

  return (
    <div className={`min-h-screen transition-colors duration-300 ${highContrast ? 'bg-white' : 'bg-slate-50'}`}>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      
      <LanguageChangeBanner />
      {screenFlash && <div className={`fixed inset-0 z-[200] pointer-events-none opacity-75 ${screenFlash} animate-pulse transition-opacity duration-500`}></div>}

      {user && userRole === 'Patient' && isAlertActive && (
        <div
          role="alert"
          className="fixed top-16 left-0 right-0 z-[180] px-4 flex justify-center"
        >
          <div className="max-w-lg w-full bg-rose-600 text-white rounded-2xl shadow-2xl border-2 border-rose-300 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <i className="fas fa-triangle-exclamation text-lg animate-bounce"></i>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-rose-100">
                  {alertType === 'LOW' ? 'Critical Hypoglycemia (< 70 mg/dL)' : 'Critical Hyperglycemia (> 250 mg/dL)'}
                </p>
                <p className="text-sm font-bold leading-snug mt-0.5">
                  Auto-Protection active · Escalating to SOS in {autoCallTimer ?? 0}s
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleDismissCriticalAlert}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white text-rose-700 font-extrabold text-xs hover:bg-rose-50 cursor-pointer"
              >
                I&apos;m Safe / Dismiss
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDismissCriticalAlert();
                  setActiveTab('profile');
                  setSosAutoTrigger(true);
                }}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-slate-900 text-white font-extrabold text-xs hover:bg-slate-800 cursor-pointer"
              >
                SOS Now
              </button>
            </div>
          </div>
        </div>
      )}

      {!user ? (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-8 text-white relative overflow-hidden">
            <div className="absolute top-6 right-6 z-20 flex space-x-2">
                <LanguageSelector variant="compact" />
                <button onClick={toggleVoice} className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${voiceEnabled ? 'bg-sky-500 text-white shadow-lg shadow-sky-900' : 'bg-slate-800 text-slate-400'}`}>
                    <i className={`fas ${voiceEnabled ? 'fa-microphone' : 'fa-microphone-slash'} text-sm`}></i>
                </button>
            </div>
            <div className="mb-8 relative z-10">
                <Logo size="xl" className="animate-float" />
            </div>
            <div className="w-full max-w-sm bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-2xl relative z-10">
                {/* Role Switcher */}
                <div className="flex justify-between mb-6 border-b border-white/20 pb-2 overflow-x-auto gap-2">
                    {(['Patient', 'Doctor', 'Caregiver'] as const).map((role) => (
                        <button 
                          key={role} 
                          onClick={() => {
                            setLoginMode(role);
                            setShowOTP(false);
                            setLoginOTP('');
                            if (IS_DEMO_AUTH) {
                              if (role === 'Patient') setLoginPhone('9876543210');
                              else if (role === 'Doctor') setLoginPhone('9840123456');
                              else setLoginPhone('9840111223');
                            } else {
                              setLoginPhone('');
                            }
                          }} 
                          className={`px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${loginMode === role ? 'text-white border-b-2 border-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            {role === 'Caregiver' ? (t('login_caregiver') || 'Caregiver') : role === 'Doctor' ? (t('login_doctor') || 'Doctor') : (t('login_patient') || 'Patient')}
                        </button>
                    ))}
                </div>

                {/* Demo Quick-Fill Helper — development builds only */}
                {IS_DEMO_AUTH && <div className="mb-4 bg-white/5 border border-white/10 p-2.5 rounded-xl flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold">Demo Login:</span>
                  <button 
                    type="button"
                    onClick={() => {
                      if (loginMode === 'Patient') setLoginPhone('9876543210');
                      else if (loginMode === 'Doctor') setLoginPhone('9840123456');
                      else setLoginPhone('9840111223');
                      setLoginOTP('1234');
                      setShowOTP(true);
                    }}
                    className="text-sky-400 hover:text-sky-300 underline font-bold"
                  >
                    Auto-Fill 1234
                  </button>
                </div>}

                {!showOTP ? (
                    <form onSubmit={(e) => {
                      e.preventDefault();
                      if (!IS_DEMO_AUTH) {
                        alert('Sign-in is not available yet. Secure phone verification has not been configured.');
                        return;
                      }
                      if (!/^\d{10}$/.test(loginPhone)) {
                        alert('Enter a valid 10-digit mobile number.');
                        return;
                      }
                      setShowOTP(true);
                    }} className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">{t('mobile_num') || 'Mobile Number'}</label>
                            <div className="flex bg-black/20 rounded-xl border border-white/10 overflow-hidden focus-within:border-white/40">
                                <span className="px-3 py-3 text-slate-300 font-bold bg-black/10 border-r border-white/10 flex items-center">+91</span>
                                <input 
                                  type="tel" 
                                  value={loginPhone} 
                                  onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g,'').slice(0, 10))} 
                                  placeholder={loginMode === 'Doctor' ? '98401 23456' : loginMode === 'Caregiver' ? '98401 11223' : '98765 43210'} 
                                  className="w-full bg-transparent px-4 py-3 text-white placeholder-white/30 font-bold focus:outline-none" 
                                  required 
                                />
                            </div>
                        </div>
                        <button type="submit" className="w-full bg-sky-500 hover:bg-sky-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-sky-900/50 cursor-pointer active:scale-98 transition-all">
                            {t('get_otp') || 'Get OTP'}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleLogin} className="space-y-4 animate-in slide-in-from-right duration-300">
                        <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">{t('enter_otp') || 'Enter OTP'}</label>
                              <button type="button" onClick={() => setShowOTP(false)} className="text-[11px] text-sky-400 hover:underline">Change Phone</button>
                            </div>
                            <input 
                              type="text" 
                              value={loginOTP} 
                              onChange={(e) => setLoginOTP(e.target.value.slice(0, 4))} 
                              placeholder="1 2 3 4" 
                              className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 font-bold text-center tracking-[1em] focus:outline-none text-lg" 
                              required 
                            />
                            {IS_DEMO_AUTH && <p className="text-[10px] text-slate-400 text-center mt-1">Demo passcode: 1234</p>}
                        </div>
                        <button type="submit" disabled={isLoginLoading} className="w-full bg-sky-500 hover:bg-sky-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-sky-900/50 disabled:opacity-50 cursor-pointer active:scale-98 transition-all">
                            {isLoginLoading ? <i className="fas fa-circle-notch fa-spin"></i> : (t('verify_login') || 'Verify & Login')}
                        </button>
                    </form>
                )}

                <div className="mt-5 pt-4 border-t border-white/15 space-y-3">
                  <PWAInstallButton />
                  <div className="flex items-center justify-center gap-4 text-[11px] text-slate-300">
                    <button
                      type="button"
                      onClick={() => setShowPrivacyModal(true)}
                      className="hover:text-sky-300 underline cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    <span className="text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRequireDisclaimerAccept(false);
                        setShowDisclaimerModal(true);
                      }}
                      className="hover:text-sky-300 underline cursor-pointer"
                    >
                      Medical Disclaimer
                    </button>
                  </div>
                </div>
            </div>
        </div>
      ) : (
        <>
            {(userRole === 'Doctor' || userRole === 'Caregiver') ? (
              <Suspense fallback={<ViewFallback />}>
                <DoctorPortal
                  doctor={user}
                  onLogout={handleLogout}
                  isCaregiver={userRole === 'Caregiver'}
                  onOpenPrivacy={() => setShowPrivacyModal(true)}
                  onOpenDisclaimer={() => {
                    setRequireDisclaimerAccept(false);
                    setShowDisclaimerModal(true);
                  }}
                  onRequestDeleteAccount={() => setShowDeleteModal(true)}
                />
              </Suspense>
            ) : (
                <>
                    {/* Header */}
                    <header className="bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-3.5 pt-safe sticky top-0 z-40 shadow-lg">
                        <div className="flex items-center justify-between max-w-4xl mx-auto">
                            <div className="flex items-center space-x-3">
                                <Logo size="md" />
                                {btConnected && (
                                  <button
                                    type="button"
                                    onClick={handleToggleWatchAutoLog}
                                    title={btAutoLogEnabled ? 'Pause Watch Auto-Log' : 'Resume Watch Auto-Log'}
                                    className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border transition-all cursor-pointer active:scale-95 ${
                                      btAutoLogEnabled
                                        ? 'bg-sky-500/20 border-sky-500/30 text-sky-400'
                                        : 'bg-amber-500/20 border-amber-500/30 text-amber-300'
                                    }`}
                                  >
                                    <i className={`fas fa-bluetooth text-[9px] ${btAutoLogEnabled ? 'animate-pulse' : ''}`}></i>
                                    <span className="text-[9px] font-black uppercase tracking-tighter">
                                      {btAutoLogEnabled ? 'Live Watch Sync' : 'Watch Paused'}
                                    </span>
                                    {watchTelemetry?.glucose && (
                                      <span className="text-[9px] font-bold text-white/90 pl-1 border-l border-white/20 tabular-nums">
                                        {watchTelemetry.glucose}
                                      </span>
                                    )}
                                  </button>
                                )}
                            </div>
                            <div className="flex items-center space-x-2">
                                <PWAInstallButton compact />
                                <LanguageSelector variant="compact" />
                                <button 
                                  onClick={toggleVoice} 
                                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all shrink-0 border cursor-pointer active:scale-95 ${
                                    voiceEnabled 
                                      ? 'bg-primary text-white border-primary shadow-xs ring-2 ring-primary/20' 
                                      : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700/60'
                                  }`}
                                  title={voiceEnabled ? 'Voice Assistant Active' : 'Enable Voice Assistant'}
                                  aria-label="Toggle Voice Assistant"
                                >
                                    <i className={`fas ${voiceEnabled ? 'fa-microphone' : 'fa-microphone-slash'} text-xs`}></i>
                                </button>
                                <button 
                                  onClick={toggleHighContrast} 
                                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all shrink-0 border cursor-pointer active:scale-95 ${
                                    highContrast 
                                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs ring-2 ring-amber-400/30' 
                                      : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700/60'
                                  }`}
                                  title={highContrast ? 'High Contrast Mode ON' : 'Toggle High Contrast'}
                                  aria-label="Toggle High Contrast"
                                >
                                    <i className="fas fa-circle-half-stroke text-xs"></i>
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveTab('profile');
                                    setSosAutoTrigger(true);
                                    announce("Opening Emergency SOS");
                                  }}
                                  className="h-8 px-2 sm:h-9 sm:px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 sm:gap-1.5 border border-rose-500 shadow-xs cursor-pointer select-none active:scale-95 shrink-0"
                                  title="Emergency SOS"
                                  aria-label="Emergency SOS"
                                >
                                  <i className="fas fa-truck-medical text-[11px] animate-pulse"></i>
                                  <span className="text-[11px] font-bold">SOS</span>
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Main Content Area */}
                    <main key={activeTab} className="px-4 sm:px-6 pt-4 sm:pt-6 pb-36 max-w-4xl mx-auto relative z-10 animate-tab-slide motion-reduce:animate-none">
                        {activeTab === 'dashboard' && (
                            <Dashboard 
                                readings={glucoseReadings} 
                                predictions={predictions} 
                                insights={insights} 
                                recentEvents={timeline} 
                                onNavigate={(tab: any, subView?: string) => {
                                    setActiveTab(tab);
                                    if (subView) setLogView(subView as any);
                                }}
                                btConnected={btConnected}
                                btDeviceName={btDeviceName}
                                btAutoLogEnabled={btAutoLogEnabled}
                                watchTelemetry={watchTelemetry}
                                watchLogCount={watchLogCount}
                                onToggleWatchAutoLog={handleToggleWatchAutoLog}
                            />
                        )}
                        
                        {activeTab === 'doctor' && (
                          <Suspense fallback={<ViewFallback />}>
                            <DoctorHub user={user} />
                          </Suspense>
                        )}
                        
                        {activeTab === 'meds' && (
                          <Suspense fallback={<ViewFallback />}>
                            <MedicationTracker logs={insulinLogs} onAddLog={handleAddInsulin} />
                          </Suspense>
                        )}

                        {activeTab === 'wound' && (
                          <Suspense fallback={<ViewFallback />}>
                            <WoundMonitor 
                                user={user} 
                                wounds={wounds} 
                                onUpdateWounds={setWounds} 
                                onBackToDashboard={() => setActiveTab('dashboard')} 
                            />
                          </Suspense>
                        )}

                        {activeTab === 'hospitals' && (
                            <div className="-mx-4 sm:-mx-6 -my-4 sm:-my-6 animate-in fade-in">
                              <Suspense fallback={<ViewFallback />}>
                                <HospitalFinderView 
                                    onBack={() => setActiveTab('dashboard')} 
                                    patientName={user?.name}
                                    patientPhone={user?.phone}
                                    currentGlucose={currentGlucose}
                                />
                              </Suspense>
                            </div>
                        )}
                        
                        {activeTab === 'meals' && (
                          <Suspense fallback={<ViewFallback />}>
                            <MealPlanner currentGlucose={currentGlucose} onLogMeal={(m) => setMealLogs(p => [...p, m])} />
                          </Suspense>
                        )}

                        {activeTab === 'logs' && (
                        <div className="space-y-4">
                            {/* Health Ledger Sub-Navigation */}
                            <div className="flex bg-slate-200/50 p-1 rounded-2xl mb-4 gap-1 overflow-x-auto no-scrollbar">
                                <button onClick={() => setLogView('glucose')} className={`flex-1 min-w-[110px] py-3 text-sm rounded-xl font-bold transition-all ${logView === 'glucose' ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                    <i className={`fas fa-droplet mr-1.5 ${logView === 'glucose' ? 'text-white' : 'text-primary'}`}></i> {t('glucose_check')}
                                </button>
                                <button onClick={() => setLogView('meal')} className={`flex-1 min-w-[100px] py-3 text-sm rounded-xl font-bold transition-all ${logView === 'meal' ? 'bg-secondary text-white shadow-md shadow-secondary/20' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                    <i className={`fas fa-utensils mr-1.5 ${logView === 'meal' ? 'text-white' : 'text-secondary'}`}></i> {t('nav_meals')}
                                </button>
                                <button onClick={() => setLogView('bp')} className={`flex-1 min-w-[120px] py-3 text-sm rounded-xl font-bold transition-all ${logView === 'bp' ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                    <i className={`fas fa-heart-pulse mr-1.5 ${logView === 'bp' ? 'text-white' : 'text-rose-600'}`}></i> {t('blood_pressure')}
                                </button>
                                <button onClick={() => setLogView('activity')} className={`flex-1 min-w-[100px] py-3 text-sm rounded-xl font-bold transition-all ${logView === 'activity' ? 'bg-accent text-white shadow-md shadow-accent/20' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                    <i className={`fas fa-person-running mr-1.5 ${logView === 'activity' ? 'text-white' : 'text-accent'}`}></i> {t('activity')}
                                </button>
                            </div>

                            {/* Blood Pressure Sub-View */}
                            {logView === 'bp' && (
                                <div className="space-y-4 mb-6 animate-in fade-in duration-200">
                                    {bpAlertCrisis && (
                                        <div className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-5 shadow-lg animate-in slide-in-from-top-3 duration-300">
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-start space-x-3">
                                                    <div className="w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                                        <i className="fas fa-triangle-exclamation text-lg"></i>
                                                    </div>
                                                    <div>
                                                        <h3 className="text-rose-900 font-extrabold text-lg">
                                                            Hypertensive Crisis Warning
                                                        </h3>
                                                        <p className="text-rose-800 text-sm mt-1 leading-relaxed font-semibold">
                                                            Your blood pressure is dangerously high (&gt; 180/120 mmHg). Please contact medical emergency services immediately.
                                                        </p>
                                                        <div className="flex flex-wrap gap-2 mt-3">
                                                            <a href="tel:108" className="px-4 py-2 bg-rose-600 text-white text-sm font-bold rounded-xl shadow-md flex items-center space-x-1.5 hover:bg-rose-700 transition-colors">
                                                                <i className="fas fa-phone-volume"></i>
                                                                <span>Ambulance (108)</span>
                                                            </a>
                                                            {user?.doctorPhone && (
                                                                <a href={`tel:${user.doctorPhone}`} className="px-4 py-2 bg-white text-rose-700 border border-rose-300 text-sm font-bold rounded-xl shadow-sm flex items-center space-x-1.5 hover:bg-rose-50 transition-colors">
                                                                    <i className="fas fa-user-doctor"></i>
                                                                    <span>Call Doctor</span>
                                                                </a>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button onClick={() => setBpAlertCrisis(false)} className="text-rose-400 hover:text-rose-700 p-1">
                                                    <i className="fas fa-xmark text-lg"></i>
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Blood Pressure Entry Card */}
                                    <div className="glass-card p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
                                        <div className="flex items-center justify-between mb-5">
                                            <h2 className="text-lg font-bold text-slate-800 flex items-center space-x-3">
                                                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                                                    <i className="fas fa-heart-pulse text-base"></i>
                                                </div>
                                                <span>Log Blood Pressure & Pulse</span>
                                            </h2>
                                            {(() => {
                                                const s = parseInt(bpSystolic);
                                                const d = parseInt(bpDiastolic);
                                                if (!isNaN(s) && !isNaN(d) && s > 0 && d > 0) {
                                                    const cat = calculateBPCategory(s, d);
                                                    const badge = getBPCategoryBadge(cat);
                                                    return (
                                                        <span className={`px-3 py-1 text-xs font-extrabold rounded-full border flex items-center space-x-1.5 ${badge.bg}`}>
                                                            <span className={`w-2 h-2 rounded-full ${badge.dot}`}></span>
                                                            <span>{cat}</span>
                                                        </span>
                                                    );
                                                }
                                                return null;
                                            })()}
                                        </div>

                                        <form onSubmit={handleBpSubmit} className="space-y-4">
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                                                        <span>Systolic (SYS)</span>
                                                        <span className="text-[10px] text-slate-400 font-semibold">&lt; 120</span>
                                                    </label>
                                                    <div className="relative">
                                                        <input 
                                                            type="number" 
                                                            value={bpSystolic} 
                                                            onChange={(e) => setBpSystolic(e.target.value)} 
                                                            placeholder="120" 
                                                            min="50" 
                                                            max="260" 
                                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20" 
                                                            required 
                                                        />
                                                        <span className="absolute right-3 top-3.5 text-xs font-bold text-slate-400">mmHg</span>
                                                    </div>
                                                </div>

                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                                                        <span>Diastolic (DIA)</span>
                                                        <span className="text-[10px] text-slate-400 font-semibold">&lt; 80</span>
                                                    </label>
                                                    <div className="relative">
                                                        <input 
                                                            type="number" 
                                                            value={bpDiastolic} 
                                                            onChange={(e) => setBpDiastolic(e.target.value)} 
                                                            placeholder="80" 
                                                            min="30" 
                                                            max="180" 
                                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20" 
                                                            required 
                                                        />
                                                        <span className="absolute right-3 top-3.5 text-xs font-bold text-slate-400">mmHg</span>
                                                    </div>
                                                </div>

                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                                                        <span>Pulse Rate</span>
                                                        <span className="text-[10px] text-slate-400 font-semibold">60-100</span>
                                                    </label>
                                                    <div className="relative">
                                                        <input 
                                                            type="number" 
                                                            value={bpPulse} 
                                                            onChange={(e) => setBpPulse(e.target.value)} 
                                                            placeholder="72" 
                                                            min="30" 
                                                            max="220" 
                                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20" 
                                                        />
                                                        <span className="absolute right-3 top-3.5 text-xs font-bold text-slate-400">BPM</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Clinical Notes (Optional)</label>
                                                <input 
                                                    type="text" 
                                                    value={bpNotes} 
                                                    onChange={(e) => setBpNotes(e.target.value)} 
                                                    placeholder="e.g. Seated resting reading after morning walk" 
                                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20" 
                                                />
                                            </div>

                                            <button 
                                                type="submit" 
                                                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-rose-600/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-2 cursor-pointer"
                                            >
                                                <i className="fas fa-heart-circle-check"></i>
                                                <span>Save Blood Pressure Entry</span>
                                            </button>
                                        </form>
                                    </div>

                                    {/* Cardiovascular Quick Stats Ribbon */}
                                    {bloodPressureLogs.length > 0 && (
                                        <div className="grid grid-cols-3 gap-3">
                                            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm text-center">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Latest</p>
                                                <p className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                                                    {bloodPressureLogs[0].systolic}/{bloodPressureLogs[0].diastolic}
                                                </p>
                                                <span className="text-[10px] text-slate-400 font-semibold">{bloodPressureLogs[0].category}</span>
                                            </div>
                                            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm text-center">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Average</p>
                                                <p className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                                                    {Math.round(bloodPressureLogs.reduce((acc, c) => acc + c.systolic, 0) / bloodPressureLogs.length)}/
                                                    {Math.round(bloodPressureLogs.reduce((acc, c) => acc + c.diastolic, 0) / bloodPressureLogs.length)}
                                                </p>
                                                <span className="text-[10px] text-slate-400 font-semibold">mmHg</span>
                                            </div>
                                            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm text-center">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pulse Avg</p>
                                                <p className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                                                    {Math.round(bloodPressureLogs.reduce((acc, c) => acc + (c.pulse || 72), 0) / bloodPressureLogs.length)}
                                                </p>
                                                <span className="text-[10px] text-slate-400 font-semibold">BPM</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Meal Planning Sub-View */}
                            {logView === 'meal' && (
                                <div className="space-y-4 animate-in fade-in duration-200">
                                    <div className="flex bg-slate-200/50 p-1 rounded-xl mb-4 w-fit mx-auto">
                                        <button onClick={() => setMealSubTab('plan')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${mealSubTab === 'plan' ? 'bg-secondary text-white shadow-sm' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                            {t('meal_planner') || 'Meal Planner'}
                                        </button>
                                        <button onClick={() => setMealSubTab('log')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${mealSubTab === 'log' ? 'bg-secondary text-white shadow-sm' : 'text-slate-800 hover:bg-slate-200/50'}`}>
                                            {t('log_meal') || 'Log Meal'}
                                        </button>
                                    </div>
                                    {mealSubTab === 'plan' ? (
                                      <Suspense fallback={<ViewFallback />}>
                                        <MealPlanner currentGlucose={currentGlucose} onLogMeal={(m) => setMealLogs(p => [...p, m])} />
                                      </Suspense>
                                    ) : (
                                      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                                          <h3 className="font-bold text-slate-800 text-sm">Quick Meal Nutrition Entry</h3>
                                          <div className="space-y-3">
                                              <input 
                                                type="text" 
                                                value={mealDesc} 
                                                onChange={e => setMealDesc(e.target.value)} 
                                                placeholder="e.g. 2 Idlis with Sambar and coconut chutney" 
                                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none"
                                              />
                                              <div className="grid grid-cols-2 gap-3">
                                                  <input 
                                                    type="number" 
                                                    value={mealCarbs} 
                                                    onChange={e => setMealCarbs(e.target.value)} 
                                                    placeholder="Carbs (g)" 
                                                    className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none"
                                                  />
                                                  <input 
                                                    type="number" 
                                                    value={mealSugar} 
                                                    onChange={e => setMealSugar(e.target.value)} 
                                                    placeholder="Sugar (g)" 
                                                    className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none"
                                                  />
                                              </div>
                                              <button 
                                                onClick={() => {
                                                  if (!mealDesc) return;
                                                  setMealLogs(prev => [...prev, {
                                                    id: Date.now().toString(),
                                                    description: mealDesc,
                                                    carbs: Number(mealCarbs) || 25,
                                                    sugar: Number(mealSugar) || 2,
                                                    timestamp: new Date()
                                                  }]);
                                                  setMealDesc('');
                                                  setMealCarbs('');
                                                  setMealSugar('');
                                                  announce("Meal logged.");
                                                }}
                                                className="w-full bg-secondary text-white font-bold py-3 rounded-xl shadow-md cursor-pointer active:scale-98"
                                              >
                                                Save Meal Log
                                              </button>
                                          </div>
                                      </div>
                                    )}
                                </div>
                            )}

                            {/* Glucose Quick Entry Sub-View */}
                            {logView === 'glucose' && (
                                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm mb-6 animate-in fade-in duration-200">
                                    <h2 className="text-lg font-bold text-slate-800 mb-5 flex items-center space-x-3">
                                        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                                            <i className="fas fa-droplet text-base"></i>
                                        </div>
                                        <span>{t('quick_log') || 'Quick Glucose Entry'}</span>
                                    </h2>
                                    <form onSubmit={handleManualSubmit} className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">{t('glucose_label') || 'Blood Glucose (mg/dL)'}</label>
                                                <input type="number" value={manualGlucose} onChange={(e) => setManualGlucose(e.target.value)} placeholder="e.g. 110" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none" required />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">{t('source_label') || 'Testing Mode'}</label>
                                                <select value={manualType} onChange={(e) => setManualType(e.target.value as any)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 appearance-none focus:outline-none">
                                                    <option value="Manual">{t('manual_entry') || 'Fingerprick (Manual)'}</option>
                                                    <option value="CGM">{t('cgm_calib') || 'CGM Calibration'}</option>
                                                </select>
                                            </div>
                                        </div>
                                        <button type="submit" className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3.5 rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-all cursor-pointer">
                                            {t('save_reading') || 'Save Glucose Reading'}
                                        </button>
                                    </form>
                                </div>
                            )}

                            {/* Activity Quick Entry Sub-View */}
                            {logView === 'activity' && (
                                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm mb-6 animate-in fade-in duration-200">
                                    <h2 className="text-lg font-bold text-slate-800 mb-5 flex items-center space-x-3">
                                        <div className="w-10 h-10 rounded-full bg-accent/10 text-accent flex items-center justify-center">
                                            <i className="fas fa-person-running text-base"></i>
                                        </div>
                                        <span>{t('log_activity') || 'Log Physical Activity'}</span>
                                    </h2>
                                    <form onSubmit={handleActivitySubmit} className="space-y-4">
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Activity Description</label>
                                            <input
                                                type="text"
                                                value={activityDesc}
                                                onChange={(e) => setActivityDesc(e.target.value)}
                                                placeholder="e.g. Brisk Morning Walk, Yoga, Cycling"
                                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-accent/20"
                                                required
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Duration (Minutes)</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="480"
                                                    value={activityDuration}
                                                    onChange={(e) => setActivityDuration(e.target.value)}
                                                    placeholder="30"
                                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-accent/20"
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Intensity</label>
                                                <select
                                                    value={activityIntensity}
                                                    onChange={(e) => setActivityIntensity(e.target.value as 'Low' | 'Medium' | 'High')}
                                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-accent/20"
                                                >
                                                    <option value="Low">Low (Gentle)</option>
                                                    <option value="Medium">Medium (Brisk)</option>
                                                    <option value="High">High (Vigorous)</option>
                                                </select>
                                            </div>
                                        </div>
                                        <button
                                            type="submit"
                                            className="w-full bg-accent hover:bg-accent-dark text-white font-bold py-3.5 rounded-xl shadow-lg shadow-accent/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-2 cursor-pointer"
                                        >
                                            <i className="fas fa-person-walking"></i>
                                            <span>Save Activity Log</span>
                                        </button>
                                    </form>
                                </div>
                            )}

                            {/* Medical Timeline Feed */}
                            <div className="space-y-3">
                                {timeline.slice(0, 20).map((event: any) => (
                                    <div key={event.id} className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-sm flex justify-between items-center transition-all hover:shadow-md">
                                        <div className="flex items-center space-x-3.5">
                                            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-base shrink-0 ${
                                                event.eventType === 'glucose' ? 'bg-primary/10 text-primary' :
                                                event.eventType === 'meal' ? 'bg-secondary/10 text-secondary' :
                                                event.eventType === 'activity' ? 'bg-sky-100 text-sky-700' :
                                                event.eventType === 'blood_pressure' ? 'bg-rose-100 text-rose-600' : 
                                                event.eventType === 'meeting' ? 'bg-indigo-100 text-indigo-700' : 'bg-primary/10 text-primary'
                                            }`}>
                                                <i className={`fas ${
                                                    event.eventType === 'glucose' ? 'fa-droplet' :
                                                    event.eventType === 'meal' ? 'fa-utensils' :
                                                    event.eventType === 'activity' ? 'fa-person-running' :
                                                    event.eventType === 'blood_pressure' ? 'fa-heart-pulse' : 
                                                    event.eventType === 'meeting' ? 'fa-clipboard-user' : 'fa-pills'
                                                }`}></i>
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center space-x-2 flex-wrap">
                                                    <p className="font-bold text-slate-800 text-sm capitalize">
                                                        {event.eventType === 'blood_pressure' ? (t('blood_pressure') || 'Blood Pressure') : 
                                                         event.eventType === 'meeting' ? (event.title || 'Doctor Consultation') : event.eventType}
                                                    </p>
                                                    {event.eventType === 'blood_pressure' && event.category && (
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                                                            event.category === 'Normal' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                            event.category === 'Elevated' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                            event.category === 'Stage 1' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                            event.category === 'Stage 2' ? 'bg-red-50 text-red-700 border-red-200' :
                                                            'bg-rose-100 text-rose-800 border-rose-300 font-extrabold animate-pulse'
                                                        }`}>
                                                            {event.category}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-400 font-semibold mt-0.5">
                                                    {new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    {event.eventType === 'blood_pressure' && ` • ${event.pulse || 72} bpm`}
                                                </p>
                                            </div>
                                        </div>
                                        <p className="text-xl font-black text-slate-800 shrink-0 ml-3">
                                            {event.eventType === 'glucose' ? `${event.value}` :
                                             event.eventType === 'meal' ? `${event.carbs}g` :
                                             event.eventType === 'blood_pressure' ? `${event.systolic}/${event.diastolic}` :
                                             event.eventType === 'meeting' ? `${event.duration || 20}m` :
                                             event.units || ''}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                        )}

                        {/* Profile & Settings Tab with Standardized Logout */}
                        {activeTab === 'profile' && (
                        <div className="space-y-6 animate-in fade-in max-w-2xl mx-auto pb-8">
                            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center relative">
                                {!isEditingProfile && (
                                    <button onClick={startEditingProfile} className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-primary transition-colors">
                                        <i className="fas fa-pencil text-sm"></i>
                                    </button>
                                )}
                                <div className="w-20 h-20 rounded-2xl bg-primary/10 text-primary mx-auto mb-3 border-4 border-white shadow-md flex items-center justify-center text-3xl">
                                    <i className="fas fa-user"></i>
                                </div>
                                
                                {isEditingProfile ? (
                                    <form onSubmit={handleUpdateProfile} className="space-y-3 mt-4 text-left">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-600 mb-1">{t('name') || 'Name'}</label>
                                            <input type="text" value={editProfileName} onChange={e => setEditProfileName(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none" required />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-600 mb-1">{t('phone') || 'Phone'}</label>
                                            <input type="tel" value={editProfilePhone} onChange={e => setEditProfilePhone(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none" required />
                                        </div>
                                        <div className="flex space-x-2 pt-2">
                                            <button type="button" onClick={() => setIsEditingProfile(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-xl text-xs font-bold">{t('cancel') || 'Cancel'}</button>
                                            <button type="submit" className="flex-1 bg-primary text-white py-2.5 rounded-xl text-xs font-bold shadow-md">{t('save') || 'Save'}</button>
                                        </div>
                                    </form>
                                ) : (
                                    <>
                                        <h3 className="text-xl font-bold text-slate-800">{user.name}</h3>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-0.5">{user.phone} • {user.healthId}</p>
                                    </>
                                )}
                            </div>

                            {/* Mobile App Install & Download Card */}
                            <PWAInstallButton variant="card" />

                            {/* Multi-Language Selection Card */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                                <LanguageSelector variant="full" />
                            </div>

                            {/* Bluetooth Smartwatch Manager Integration */}
                            <Suspense fallback={<ViewFallback />}>
                              <BluetoothManager 
                                  onReadingReceived={handleBluetoothReading} 
                                  onDeviceStatusChange={handleDeviceStatusChange}
                                  isDeviceConnected={btConnected}
                                  connectedDeviceName={btDeviceName}
                                  isSimulatingMode={btSimulating}
                                  isSimulationAllowed={APP_MODE !== 'production'}
                                  autoLogEnabled={btAutoLogEnabled}
                                  latestTelemetry={watchTelemetry}
                                  logCount={watchLogCount}
                                  onToggleAutoLog={handleToggleWatchAutoLog}
                                  onStartSimulation={handleStartSimulation}
                                  onStopSimulation={handleStopSimulation}
                              />
                            </Suspense>

                            {/* Auto Protection Toggle */}
                            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                        <i className="fas fa-shield-heart text-secondary"></i>
                                        {t('auto_protection') || 'Automated Clinical Protection'}
                                    </h3>
                                    <p className="text-xs text-slate-500 max-w-[240px] mt-1 leading-relaxed">Continuous hypoglycemia & hypertensive risk monitor with siren escalation</p>
                                </div>
                                <button onClick={toggleAutoProtection} className={`w-12 h-6 rounded-full p-1 transition-colors ${autoProtection ? 'bg-secondary' : 'bg-slate-200'}`}>
                                    <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${autoProtection ? 'translate-x-6' : 'translate-x-0'}`} />
                                </button>
                            </div>

                            {/* Emergency Contacts Management */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                        <i className="fas fa-address-book text-danger"></i>
                                        <span>Emergency Contacts</span>
                                    </h3>
                                    <button onClick={() => setIsEditingEc(!isEditingEc)} className="text-xs font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-lg hover:bg-primary hover:text-white transition-colors">
                                        {isEditingEc ? (t('cancel') || 'Cancel') : '+ Add / Edit'}
                                    </button>
                                </div>
                                {isEditingEc && (
                                    <form onSubmit={handleUpdateEmergencyContact} className="space-y-3 mb-4">
                                        <input type="text" value={ecName} onChange={(e) => setEcName(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none" placeholder="Contact Name" required />
                                        <input type="tel" value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none" placeholder="+91..." required />
                                        <button type="submit" className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold text-sm shadow-md">
                                            Save Emergency Contact
                                        </button>
                                    </form>
                                )}
                                
                                {user.emergencyContact ? (
                                    <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl">
                                        <div className="flex items-center space-x-3">
                                            <div className="w-10 h-10 rounded-xl bg-danger/10 text-danger flex items-center justify-center">
                                                <i className="fas fa-phone-volume"></i>
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-800">{user.emergencyContactName || 'Family Contact'}</p>
                                                <p className="text-xs font-semibold text-slate-500">{user.emergencyContact}</p>
                                            </div>
                                        </div>
                                        <button onClick={handleRemoveEmergencyContact} className="w-8 h-8 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-colors">
                                            <i className="fas fa-trash text-xs"></i>
                                        </button>
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-400 text-center py-2">No primary emergency contact configured.</p>
                                )}
                            </div>

                            <EmergencyPanel 
                                doctorName={user.doctorName} 
                                doctorPhone={user.doctorPhone} 
                                familyPhone={user.emergencyContact} 
                                patientName={user.name} 
                                patientId={user.healthId} 
                                currentGlucose={currentGlucose} 
                                getLocation={getLocationLink} 
                                autoTrigger={sosAutoTrigger} 
                                onResetTrigger={() => setSosAutoTrigger(false)} 
                                onSetupContact={() => { setActiveTab('profile'); setIsEditingEc(true); }} 
                            />

                            {/* Clinical Action Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-2">
                                <button 
                                  onClick={handleDownloadReport} 
                                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-primary/40 shadow-sm flex items-center sm:flex-col sm:text-center gap-4 active:scale-[0.98] transition-all cursor-pointer text-left sm:text-center"
                                >
                                    <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
                                      <i className="fas fa-file-pdf text-rose-600 text-xl"></i>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <span className="text-sm font-bold text-slate-900 block">{t('download_report') || 'Download Report'}</span>
                                      <span className="text-xs text-slate-400 font-medium">Glucose & vitals PDF export</span>
                                    </div>
                                </button>

                                <button 
                                  onClick={handleContactPharmacy} 
                                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-sm flex items-center sm:flex-col sm:text-center gap-4 active:scale-[0.98] transition-all cursor-pointer text-left sm:text-center"
                                >
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                                      <i className="fas fa-prescription-bottle-medical text-emerald-600 text-xl"></i>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <span className="text-sm font-bold text-slate-900 block">{t('contact_pharmacy') || 'Contact Pharmacy'}</span>
                                      <span className="text-xs text-slate-400 font-medium">Refill insulin & medical strips</span>
                                    </div>
                                </button>

                                {/* Legal, Compliance & Account Deletion Card */}
                                <div className="col-span-1 sm:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 mt-2">
                                  <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                                      <i className="fas fa-shield-halved text-sky-600"></i>
                                      <span>Privacy, Legal &amp; Data Safety</span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => setShowPrivacyModal(true)}
                                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                      <i className="fas fa-user-shield text-sky-600"></i>
                                      <span>Privacy Policy</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRequireDisclaimerAccept(false);
                                        setShowDisclaimerModal(true);
                                      }}
                                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                      <i className="fas fa-notes-medical text-rose-600"></i>
                                      <span>Medical Notice</span>
                                    </button>
                                  </div>
                                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                    <p className="text-xs text-slate-500">
                                        Safely end your GlyGuard session, or permanently erase all stored device health data.
                                    </p>
                                    <button 
                                      onClick={handleLogout} 
                                      className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer font-bold text-sm"
                                    >
                                      <i className="fas fa-right-from-bracket"></i>
                                      <span>{t('log_out') || 'Log Out'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setShowDeleteModal(true)}
                                      className="w-full bg-rose-50 hover:bg-rose-100 text-rose-700 p-3.5 rounded-2xl border border-rose-200 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer font-bold text-xs"
                                    >
                                      <i className="fas fa-trash-can"></i>
                                      <span>Delete Account &amp; Local Health Data</span>
                                    </button>
                                  </div>
                                </div>
                            </div>
                        </div>
                        )}
                    </main>

                    {/* Restored Authentic 7-Tab Clinical Bottom Navigation Dock */}
                    <nav 
                      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_30px_rgba(15,23,42,0.06)] px-2 sm:px-6 py-2 pb-safe max-w-4xl mx-auto rounded-t-3xl"
                      role="navigation"
                      aria-label="Main Navigation"
                    >
                      <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 max-w-lg sm:max-w-none mx-auto">
                        {/* Tab 1: Dashboard */}
                        <button 
                          onClick={() => setActiveTab('dashboard')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'dashboard' 
                              ? 'bg-slate-900 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('nav_dash')}
                        >
                            <i className="fas fa-grid-2 text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('nav_dash')}</span>
                        </button>

                        {/* Tab 2: Health Ledger / Logs */}
                        <button 
                          onClick={() => setActiveTab('logs')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'logs' 
                              ? 'bg-slate-900 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('nav_logs')}
                        >
                            <i className="fas fa-notes-medical text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('nav_logs')}</span>
                        </button>

                        {/* Tab 3: Medications & Insulin */}
                        <button 
                          onClick={() => setActiveTab('meds')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'meds' 
                              ? 'bg-slate-900 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('medication')}
                        >
                            <i className="fas fa-pills text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('medication')}</span>
                        </button>

                        {/* Tab 4: Hospitals (Google Maps) */}
                        <button 
                          onClick={() => setActiveTab('hospitals')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'hospitals' 
                              ? 'bg-rose-600 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={language === 'ta' ? 'மருத்துவமனை' : 'Hospitals'}
                        >
                            <i className="fas fa-hospital text-base sm:text-lg mb-0.5 text-rose-500 group-hover:scale-105"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{language === 'ta' ? 'மருத்துவமனை' : 'Hospitals'}</span>
                        </button>

                        {/* Tab 5: Wound Care */}
                        <button 
                          onClick={() => setActiveTab('wound')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'wound' 
                              ? 'bg-rose-600 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('nav_wound')}
                        >
                            <i className="fas fa-hand-holding-medical text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('nav_wound')}</span>
                        </button>

                        {/* Tab 6: Doctor Hub */}
                        <button 
                          onClick={() => setActiveTab('doctor')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'doctor' 
                              ? 'bg-indigo-600 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('nav_doc')}
                        >
                            <i className="fas fa-user-doctor text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('nav_doc')}</span>
                        </button>

                        {/* Tab 7: Settings / Profile */}
                        <button 
                          onClick={() => setActiveTab('profile')} 
                          className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer ${
                            activeTab === 'profile' 
                              ? 'bg-slate-900 text-white shadow-xs font-bold' 
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-semibold'
                          }`}
                          aria-label={t('nav_set')}
                        >
                            <i className="fas fa-user-gear text-base sm:text-lg mb-0.5"></i>
                            <span className="text-[10px] sm:text-xs tracking-tight uppercase leading-none mt-0.5">{t('nav_set')}</span>
                        </button>
                      </div>
                    </nav>
                </>
            )}
        </>
      )}
      {user && <VoiceAssistant onDataExtracted={handleVoiceData} />}
      <OfflineIndicator />
      <PrivacyPolicyModal open={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} />
      <MedicalDisclaimerModal
        open={showDisclaimerModal}
        onAccept={handleAcceptDisclaimer}
        requireAcceptance={requireDisclaimerAccept}
      />
      <DeleteAccountModal
        open={showDeleteModal}
        onCancel={() => setShowDeleteModal(false)}
        onConfirmDelete={handleDeleteAccount}
      />
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AccessibilityProvider>
      <AppContent />
    </AccessibilityProvider>
  );
};

export default App;

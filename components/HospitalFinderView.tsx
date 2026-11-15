import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Hospital, EmergencyDispatch, RealtimeTriageEntry } from '../types';
import {
  getStoredHospitals,
  saveHospital,
  updateHospitalBeds,
  getDispatches,
  createDispatch,
  updateDispatchStatus,
  getTriageEntries,
  saveTriageEntry,
  calculateDistance
} from '../services/hospitalService';
import GoogleMapView from './GoogleMapView';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyDjgZlzCkGiONTsqAJ8dmATuiZqB0oV3KE';

interface HospitalFinderViewProps {
  onBack?: () => void;
  currentGlucose?: number;
  patientName?: string;
  patientPhone?: string;
}

export const HospitalFinderView: React.FC<HospitalFinderViewProps> = ({
  onBack,
  currentGlucose = 120,
  patientName = 'Patient',
  patientPhone = '+91 98765 43210'
}) => {
  const { language, announce } = useAccessibility();

  // GPS State
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Hospitals & Selection
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'icu' | 'near'>('all');

  // Modals & Realtime Data Entry State
  const [showAddHospitalModal, setShowAddHospitalModal] = useState(false);
  const [showEditBedsModal, setShowEditBedsModal] = useState(false);
  const [showTriageModal, setShowTriageModal] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [activeDispatch, setActiveDispatch] = useState<EmergencyDispatch | null>(null);

  // Edit Bed Form State
  const [editHospitalTarget, setEditHospitalTarget] = useState<Hospital | null>(null);
  const [editIcuBeds, setEditIcuBeds] = useState(0);
  const [editGenBeds, setEditGenBeds] = useState(0);
  const [editDoctor, setEditDoctor] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');

  // Add Hospital Form State
  const [newHospName, setNewHospName] = useState('');
  const [newHospNameTa, setNewHospNameTa] = useState('');
  const [newHospAddress, setNewHospAddress] = useState('');
  const [newHospPhone, setNewHospPhone] = useState('108');
  const [newHospIcu, setNewHospIcu] = useState(5);
  const [newHospGen, setNewHospGen] = useState(20);
  const [newHospDoctor, setNewHospDoctor] = useState('Dr. S. Kumar, MD');
  const [newHospSpec, setNewHospSpec] = useState('Diabetic Emergency & Trauma');
  const [newHospLat, setNewHospLat] = useState<string>('');
  const [newHospLng, setNewHospLng] = useState<string>('');

  // Triage Vitals Form State
  const [triageGlucose, setTriageGlucose] = useState<number>(currentGlucose || 120);
  const [triageSystolic, setTriageSystolic] = useState<number>(120);
  const [triageDiastolic, setTriageDiastolic] = useState<number>(80);
  const [triagePulse, setTriagePulse] = useState<number>(78);
  const [triageSpo2, setTriageSpo2] = useState<number>(98);
  const [triageSymptoms, setTriageSymptoms] = useState<string>('Severe hypoglycemia dizziness');
  const [recentTriageList, setRecentTriageList] = useState<RealtimeTriageEntry[]>([]);

  // Dispatch Form State
  const [dispatchType, setDispatchType] = useState<'Ambulance' | 'Auto-Rickshaw' | 'Emergency-Van'>('Auto-Rickshaw');
  const [dispatchTargetHospital, setDispatchTargetHospital] = useState<Hospital | null>(null);

  // Initialize and load hospitals
  const reloadHospitals = useCallback((coords?: { lat: number; lng: number }) => {
    const list = getStoredHospitals(coords);
    setHospitals(list);
  }, []);

  // Real-time GPS Tracker using Web Geolocation API
  useEffect(() => {
    let watchId: number;

    if (!('geolocation' in navigator)) {
      setGpsError(language === 'ta' ? 'ஜிபிஎஸ் ஆதரிக்கப்படவில்லை' : 'GPS not supported on this browser');
      setGpsLoading(false);
      reloadHospitals();
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(prev => {
          if (prev && Math.abs(prev.lat - coords.lat) < 0.00001 && Math.abs(prev.lng - coords.lng) < 0.00001) {
            return prev;
          }
          return coords;
        });
        setGpsLoading(false);
        setGpsError(null);
        reloadHospitals(coords);
      },
      err => {
        console.warn('GPS initial error:', err.message);
        setGpsError(err.message || 'Please enable device location permission.');
        setGpsLoading(false);
        reloadHospitals();
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );

    // Watch position continuously for real-time tracking
    try {
      watchId = navigator.geolocation.watchPosition(
        pos => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserCoords(prev => {
            if (prev && Math.abs(prev.lat - coords.lat) < 0.0001 && Math.abs(prev.lng - coords.lng) < 0.0001) {
              return prev;
            }
            return coords;
          });
          setGpsError(null);
        },
        err => console.warn('GPS watch error:', err.message),
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    } catch (e) {
      console.error(e);
    }

    // Load recent triage and dispatches
    setRecentTriageList(getTriageEntries().slice(0, 5));
    const activeDispatches = getDispatches();
    if (activeDispatches.length > 0) {
      setActiveDispatch(activeDispatches[0]);
    }

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [language, reloadHospitals]);

  // Filtered hospitals
  const filteredHospitals = useMemo(() => {
    return hospitals.filter(h => {
      const matchSearch =
        h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (h.nameTa && h.nameTa.toLowerCase().includes(searchQuery.toLowerCase())) ||
        h.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.onDutyDoctor.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;
      if (filterType === 'icu') return h.icuBedsAvailable > 0;
      if (filterType === 'near') return (h.distanceKm || 0) <= 5;
      return true;
    });
  }, [hospitals, searchQuery, filterType]);

  // Handle Edit Bed Form Open
  const handleOpenEditBeds = (hospital: Hospital) => {
    setEditHospitalTarget(hospital);
    setEditIcuBeds(hospital.icuBedsAvailable);
    setEditGenBeds(hospital.generalBedsAvailable);
    setEditDoctor(hospital.onDutyDoctor);
    setEditSpecialty(hospital.onDutySpecialty);
    setShowEditBedsModal(true);
  };

  const handleSaveBedUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editHospitalTarget) return;

    const updated = updateHospitalBeds(
      editHospitalTarget.id,
      Number(editIcuBeds),
      Number(editGenBeds),
      editDoctor,
      editSpecialty
    );
    setHospitals(updated);
    if (selectedHospital?.id === editHospitalTarget.id) {
      setSelectedHospital({
        ...selectedHospital,
        icuBedsAvailable: Number(editIcuBeds),
        generalBedsAvailable: Number(editGenBeds),
        onDutyDoctor: editDoctor,
        onDutySpecialty: editSpecialty
      });
    }
    setShowEditBedsModal(false);
    announce(language === 'ta' ? 'படுக்கை தகவல் புதுப்பிக்கப்பட்டது' : 'Hospital beds updated successfully');
  };

  // Handle Add New Hospital
  const handleSaveNewHospital = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHospName.trim()) return;

    const lat = Number(newHospLat) || (userCoords ? userCoords.lat + 0.005 : 13.0827);
    const lng = Number(newHospLng) || (userCoords ? userCoords.lng + 0.005 : 80.2707);

    const dist = userCoords ? calculateDistance(userCoords.lat, userCoords.lng, lat, lng) : 2.5;

    const newHosp: Hospital = {
      id: `custom-hosp-${Date.now()}`,
      name: newHospName,
      nameTa: newHospNameTa || newHospName,
      lat,
      lng,
      address: newHospAddress || 'Local Emergency Center',
      phone: newHospPhone,
      emergencyPhone: newHospPhone,
      icuBedsAvailable: Number(newHospIcu),
      generalBedsAvailable: Number(newHospGen),
      totalBeds: Number(newHospIcu) + Number(newHospGen),
      hasEmergencyICU: Number(newHospIcu) > 0,
      hasOxygenSupport: true,
      onDutyDoctor: newHospDoctor,
      onDutySpecialty: newHospSpec,
      distanceKm: dist,
      etaMinutes: Math.round((dist / 25) * 60) + 3,
      isUserAdded: true,
      rating: 4.8
    };

    const updated = saveHospital(newHosp);
    setHospitals(updated);
    setSelectedHospital(newHosp);
    setShowAddHospitalModal(false);
    // Reset form
    setNewHospName('');
    setNewHospNameTa('');
    setNewHospAddress('');
    announce(language === 'ta' ? 'புதிய மருத்துவமனை வரைபடத்தில் சேர்க்கப்பட்டது' : 'New hospital added to live map');
  };

  // Triage Priority Calculation
  const calculateTriagePriority = (gluc: number, spo2: number, sys: number): 'Red (Critical)' | 'Yellow (Urgent)' | 'Green (Stable)' => {
    if (gluc < 55 || gluc > 350 || spo2 < 92 || sys > 190 || sys < 85) {
      return 'Red (Critical)';
    }
    if (gluc < 70 || gluc > 250 || spo2 < 95 || sys > 160) {
      return 'Yellow (Urgent)';
    }
    return 'Green (Stable)';
  };

  const handleSaveTriage = (e: React.FormEvent) => {
    e.preventDefault();
    const priority = calculateTriagePriority(triageGlucose, triageSpo2, triageSystolic);

    const entry: RealtimeTriageEntry = {
      id: `triage-${Date.now()}`,
      patientName,
      glucose: Number(triageGlucose),
      systolicBP: Number(triageSystolic),
      diastolicBP: Number(triageDiastolic),
      heartRate: Number(triagePulse),
      spo2: Number(triageSpo2),
      symptoms: triageSymptoms,
      priority,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hospitalId: selectedHospital?.id,
      hospitalName: selectedHospital?.name
    };

    const updated = saveTriageEntry(entry);
    setRecentTriageList(updated.slice(0, 5));
    setShowTriageModal(false);
    announce(
      language === 'ta'
        ? `நோயாளி நிலை பதிவு செய்யப்பட்டது: ${priority}`
        : `Patient triage recorded: ${priority}`
    );

    // If critical, trigger dispatch recommendation
    if (priority === 'Red (Critical)' && selectedHospital) {
      setDispatchTargetHospital(selectedHospital);
      setShowDispatchModal(true);
    }
  };

  // Dispatch Emergency Auto / Ambulance
  const handleInitiateDispatch = (hospital: Hospital) => {
    setDispatchTargetHospital(hospital);
    setShowDispatchModal(true);
  };

  const handleConfirmDispatch = () => {
    if (!dispatchTargetHospital) return;

    const drivers = [
      { name: 'K. Murugan', phone: '+91 98410 77123', vehicle: 'TN 07 BE 4492 (Auto)' },
      { name: 'S. Selvaraj', phone: '+91 98402 33819', vehicle: 'TN 01 G 1088 (Ambulance)' },
      { name: 'M. Venkatesh', phone: '+91 97909 55214', vehicle: 'TN 09 CA 1120 (Quick-Cab)' }
    ];
    const pickedDriver = drivers[Math.floor(Math.random() * drivers.length)];

    const newDispatch: EmergencyDispatch = {
      id: `disp-${Date.now()}`,
      hospitalId: dispatchTargetHospital.id,
      hospitalName: dispatchTargetHospital.name,
      vehicleType: dispatchType,
      driverName: pickedDriver.name,
      driverPhone: pickedDriver.phone,
      vehicleNumber: pickedDriver.vehicle,
      status: 'Dispatched',
      etaMinutes: Math.max(3, dispatchTargetHospital.etaMinutes || 5),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      patientVitals: {
        glucose: currentGlucose,
        bp: `${triageSystolic}/${triageDiastolic}`,
        pulse: triagePulse,
        spo2: triageSpo2
      },
      pickupLocation: userCoords || { lat: 13.0827, lng: 80.2707, address: 'Current GPS Location' }
    };

    createDispatch(newDispatch);
    setActiveDispatch(newDispatch);
    setShowDispatchModal(false);
    announce(
      language === 'ta'
        ? `${dispatchType} அவசரமாக அனுப்பப்பட்டது. ஓட்டுநர்: ${pickedDriver.name}`
        : `${dispatchType} dispatched! Driver: ${pickedDriver.name}`
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans pb-20">
      {/* Top App Header */}
      <div className="bg-slate-900 text-white px-6 py-4 sticky top-0 z-40 border-b border-slate-800 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {onBack && (
              <button
                onClick={onBack}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all active:scale-95"
                title="Go back"
              >
                <i className="fas fa-arrow-left"></i>
              </button>
            )}
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg shadow-red-900/30">
              <i className="fas fa-hospital text-white text-lg"></i>
            </div>
            <div>
              <h1 className="text-lg font-black text-white leading-tight flex items-center gap-2">
                <span>{language === 'ta' ? 'அவசர மருத்துவமனை தேடல் & ஜிபிஎஸ்' : 'Emergency Hospital & GPS Map'}</span>
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                  Google Maps
                </span>
                {gpsLoading && (
                  <span className="bg-sky-500/20 text-sky-400 border border-sky-500/30 text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                    <i className="fas fa-circle-notch fa-spin text-[8px]"></i>
                    <span>GPS</span>
                  </span>
                )}
              </h1>
              <p className="text-[11px] text-slate-300 font-medium">
                {language === 'ta'
                  ? 'நேரலை ஜிபிஎஸ் • தீவிர சிகிச்சைப் படுக்கைகள் • அவசர ஆட்டோ'
                  : 'Live GPS • Realtime ICU Bed Roster • Auto / Ambulance Dispatch'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowTriageModal(true)}
              className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-400 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all active:scale-95"
              title="Realtime Patient Vitals Triage"
            >
              <i className="fas fa-heart-pulse"></i>
              <span className="hidden sm:inline">{language === 'ta' ? 'அவசர நிலை பதிவு' : 'Vitals Triage'}</span>
            </button>

            <button
              onClick={() => {
                if (userCoords) {
                  setNewHospLat(userCoords.lat.toFixed(5));
                  setNewHospLng(userCoords.lng.toFixed(5));
                }
                setShowAddHospitalModal(true);
              }}
              className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-sky-900/30 transition-all active:scale-95"
              title="Add a hospital or clinic to the map"
            >
              <i className="fas fa-plus"></i>
              <span className="hidden sm:inline">{language === 'ta' ? 'புதிய மையம்' : 'Add Hospital'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Dispatch Notification Banner if any */}
      {activeDispatch && activeDispatch.status !== 'Completed' && (
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 text-white px-6 py-3 shadow-lg flex items-center justify-between animate-in slide-in-from-top duration-300">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center animate-pulse">
              <i className="fas fa-truck-fast text-lg"></i>
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider">
                {activeDispatch.vehicleType} {activeDispatch.status} • ETA: ~{activeDispatch.etaMinutes} mins
              </p>
              <p className="text-[11px] text-amber-100 font-bold">
                {activeDispatch.driverName} ({activeDispatch.vehicleNumber}) • Destination: {activeDispatch.hospitalName}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <a
              href={`tel:${activeDispatch.driverPhone}`}
              className="bg-white text-slate-900 font-black px-3 py-1.5 rounded-lg text-xs shadow-md flex items-center gap-1 hover:bg-slate-100"
            >
              <i className="fas fa-phone"></i>
              <span>Call Driver</span>
            </a>
            <button
              onClick={() => {
                updateDispatchStatus(activeDispatch.id, 'Arrived');
                setActiveDispatch(prev => (prev ? { ...prev, status: 'Arrived' } : null));
              }}
              className="bg-black/30 text-white font-bold px-2 py-1.5 rounded-lg text-xs hover:bg-black/40"
            >
              Mark Arrived
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* GPS Alert / Fallback notice */}
        {gpsError && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center justify-between text-amber-900 text-xs shadow-sm">
            <div className="flex items-center space-x-3">
              <i className="fas fa-triangle-exclamation text-amber-500 text-base"></i>
              <span>{gpsError} (Showing surrounding emergency hospital directory).</span>
            </div>
            <button
              onClick={() => {
                setGpsLoading(true);
                navigator.geolocation.getCurrentPosition(
                  pos => {
                    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                    setUserCoords(coords);
                    setGpsLoading(false);
                    setGpsError(null);
                    reloadHospitals(coords);
                  },
                  err => {
                    setGpsError(err.message);
                    setGpsLoading(false);
                  }
                );
              }}
              className="bg-amber-600 text-white font-bold px-3 py-1.5 rounded-xl hover:bg-amber-700 transition-colors"
            >
              Retry GPS
            </button>
          </div>
        )}

        {/* Embedded Interactive Google Map */}
        <div className="bg-white rounded-3xl p-3 shadow-md border border-slate-200">
          <div className="h-[420px] sm:h-[480px] w-full rounded-2xl overflow-hidden relative">
            <GoogleMapView
              apiKey={GOOGLE_MAPS_API_KEY}
              userCoords={userCoords}
              hospitals={filteredHospitals}
              selectedHospital={selectedHospital}
              onSelectHospital={setSelectedHospital}
              onQuickDispatch={handleInitiateDispatch}
              onOpenEditBeds={handleOpenEditBeds}
              onRequestDirections={h => {
                announce(language === 'ta' ? `${h.name} வழிசெலுத்தல் திறக்கப்படுகிறது` : `Navigating to ${h.name} on Google Maps`);
              }}
              language={language}
              className="h-full w-full"
            />
          </div>
        </div>

        {/* Controls, Filters & Real-Time Action Bar */}
        <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <i className="fas fa-magnifying-glass text-slate-400 text-sm absolute left-3.5 top-1/2 -translate-y-1/2"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={language === 'ta' ? 'மருத்துவமனை பெயர் / பகுதி தேடு...' : 'Search hospital or area...'}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                <i className="fas fa-circle-xmark"></i>
              </button>
            )}
          </div>

          {/* Quick Filter Pills */}
          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                filterType === 'all'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {language === 'ta' ? 'அனைத்தும்' : 'All Centers'} ({hospitals.length})
            </button>
            <button
              onClick={() => setFilterType('icu')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                filterType === 'icu'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <i className="fas fa-bed-pulse text-xs"></i>
              <span>{language === 'ta' ? 'தீவிர சிகிச்சை படுக்கைகள் உண்டு' : 'ICU Beds Available'}</span>
            </button>
            <button
              onClick={() => setFilterType('near')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                filterType === 'near'
                  ? 'bg-sky-600 text-white shadow-md'
                  : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
              }`}
            >
              <i className="fas fa-location-arrow text-xs"></i>
              <span>{language === 'ta' ? 'அருகில் (<5 கி.மீ)' : 'Nearby (<5 km)'}</span>
            </button>
          </div>
        </div>

        {/* Two Column Layout: Hospital Directory & Real-Time Triage Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Surrounding Hospital Cards */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-black text-slate-800 text-base flex items-center gap-2">
                <i className="fas fa-list-check text-red-500"></i>
                <span>{language === 'ta' ? 'அருகிலுள்ள மருத்துவமனை பட்டியல்' : 'Nearby Hospitals & Availability'}</span>
              </h3>
              <span className="text-xs text-slate-400 font-bold">
                {filteredHospitals.length} {language === 'ta' ? 'மையங்கள்' : 'Found'}
              </span>
            </div>

            <div className="space-y-3">
              {filteredHospitals.map(h => {
                const isSelected = selectedHospital?.id === h.id;
                const hasIcu = h.icuBedsAvailable > 0;

                return (
                  <div
                    key={h.id}
                    onClick={() => setSelectedHospital(h)}
                    className={`bg-white p-5 rounded-3xl border transition-all cursor-pointer hover:shadow-lg ${
                      isSelected
                        ? 'border-red-500 ring-2 ring-red-100 shadow-md'
                        : 'border-slate-100 shadow-sm hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                      <div className="flex items-start space-x-3">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shadow-md shrink-0 ${
                            hasIcu
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                              : 'bg-red-50 text-red-600 border border-red-100'
                          }`}
                        >
                          <i className="fas fa-hospital"></i>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-black text-slate-900 text-sm leading-snug">{h.name}</h4>
                            {h.isUserAdded && (
                              <span className="bg-indigo-50 text-indigo-600 text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-indigo-100">
                                User Added
                              </span>
                            )}
                          </div>
                          {h.nameTa && language === 'ta' && (
                            <p className="text-xs text-red-800 font-bold mt-0.5">{h.nameTa}</p>
                          )}
                          <p className="text-[11px] text-slate-400 font-medium mt-1">{h.address}</p>
                        </div>
                      </div>

                      {/* Distance & ETA Pill */}
                      <div className="sm:text-right shrink-0">
                        <span className="inline-flex items-center gap-1 bg-slate-900 text-white font-black text-xs px-3 py-1.5 rounded-xl shadow-sm">
                          <i className="fas fa-route text-amber-400 text-[10px]"></i>
                          <span>{h.distanceKm !== undefined ? `${h.distanceKm} km` : 'Near'}</span>
                          <span className="opacity-60">•</span>
                          <span className="text-emerald-300">~{h.etaMinutes || 5} min</span>
                        </span>
                      </div>
                    </div>

                    {/* Vitals, Beds & Doctor Info Bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl text-xs mb-3 border border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">
                          {language === 'ta' ? 'தீவிர சிகிச்சைப் படுக்கை' : 'ICU Beds'}
                        </span>
                        <span
                          className={`font-black text-sm flex items-center gap-1 ${
                            hasIcu ? 'text-emerald-600' : 'text-red-500'
                          }`}
                        >
                          <i className="fas fa-bed-pulse"></i>
                          <span>{h.icuBedsAvailable} Available</span>
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">
                          {language === 'ta' ? 'பொது படுக்கைகள்' : 'General Beds'}
                        </span>
                        <span className="font-black text-sm text-slate-700">
                          {h.generalBedsAvailable} / {h.totalBeds}
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">
                          {language === 'ta' ? 'பணி மருத்துவர்' : 'On-Duty Doctor'}
                        </span>
                        <span className="font-bold text-xs text-indigo-700 truncate block">
                          {h.onDutyDoctor}
                        </span>
                      </div>
                    </div>

                    {/* Interactive Action Buttons */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          handleOpenEditBeds(h);
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all"
                        title="Update bed count"
                      >
                        <i className="fas fa-sliders text-slate-500"></i>
                        <span>{language === 'ta' ? 'படுக்கை மாற்று' : 'Update Beds'}</span>
                      </button>

                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all"
                      >
                        <i className="fas fa-diamond-turn-right text-emerald-600"></i>
                        <span>{language === 'ta' ? 'வழித்தடம்' : 'Directions'}</span>
                      </a>

                      <button
                        onClick={e => {
                          e.stopPropagation();
                          handleInitiateDispatch(h);
                        }}
                        className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-amber-200 transition-all active:scale-95"
                      >
                        <i className="fas fa-truck-medical"></i>
                        <span>{language === 'ta' ? 'வரவழை' : 'Dispatch Auto / Van'}</span>
                      </button>

                      <a
                        href={`tel:${h.emergencyPhone}`}
                        onClick={e => e.stopPropagation()}
                        className="bg-red-600 hover:bg-red-700 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-red-200 transition-all active:scale-95"
                      >
                        <i className="fas fa-phone-volume"></i>
                        <span>{h.emergencyPhone}</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Col: Real-time Triage Feed & Emergency Helpline Hub */}
          <div className="space-y-6">
            {/* Quick Vitals Triage Action Card */}
            <div className="bg-gradient-to-br from-red-600 via-rose-600 to-pink-700 text-white p-6 rounded-3xl shadow-xl shadow-red-200 relative overflow-hidden">
              <div className="relative z-10">
                <span className="bg-white/20 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-full backdrop-blur-sm">
                  Real-time Data Entry
                </span>
                <h3 className="text-xl font-black mt-3 leading-tight">
                  {language === 'ta' ? 'அவசர நோயாளி நிலை பரிசோதனை' : 'Emergency Patient Vitals Triage'}
                </h3>
                <p className="text-xs text-red-100 mt-2 leading-relaxed">
                  {language === 'ta'
                    ? 'சர்க்கரை, இரத்த அழுத்தம் மற்றும் ஆக்ஸிஜன் அளவை உள்ளிட்டு உடனடி மருத்துவமனை படுக்கையை உறுதிசெய்யவும்.'
                    : 'Log real-time patient vitals to automatically calculate trauma triage code and auto-alert destination hospital ICU.'}
                </p>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    onClick={() => setShowTriageModal(true)}
                    className="flex-1 bg-white text-red-700 hover:bg-red-50 font-black py-3 rounded-2xl text-xs shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <i className="fas fa-notes-medical"></i>
                    <span>{language === 'ta' ? 'இப்போதே பதிவு செய்' : 'Log Triage Now'}</span>
                  </button>
                </div>
              </div>

              {/* Background decorative circles */}
              <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none"></div>
            </div>

            {/* Recent Realtime Triage Log */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-black text-slate-800 text-sm flex items-center gap-2">
                  <i className="fas fa-clock-rotate-left text-sky-500"></i>
                  <span>{language === 'ta' ? 'சமீபத்திய அவசர பதிவுகள்' : 'Recent Triage Records'}</span>
                </h4>
                <span className="text-[10px] bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded-full">
                  Live
                </span>
              </div>

              {recentTriageList.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <i className="fas fa-heart-circle-check text-3xl mb-2 text-slate-300"></i>
                  <p>No triage records logged yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentTriageList.map(item => (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-black text-[10px] px-2 py-0.5 rounded-full ${
                            item.priority.includes('Critical')
                              ? 'bg-red-100 text-red-700'
                              : item.priority.includes('Urgent')
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.priority}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">{item.timestamp}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 font-medium">
                        <span>Glucose: <strong>{item.glucose} mg/dL</strong></span>
                        <span>BP: <strong>{item.systolicBP}/{item.diastolicBP}</strong></span>
                        <span>SpO2: <strong>{item.spo2}%</strong></span>
                      </div>
                      <p className="text-[11px] text-slate-500 italic">"{item.symptoms}"</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* National Emergency Hotlines Card */}
            <div className="bg-slate-900 text-white p-5 rounded-3xl border border-slate-800 shadow-md space-y-3">
              <h4 className="font-black text-sm text-white flex items-center gap-2">
                <i className="fas fa-tower-broadcast text-red-400"></i>
                <span>24/7 Government Emergency Hotlines</span>
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <a
                  href="tel:108"
                  className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl flex items-center justify-between font-bold"
                >
                  <span>Ambulance</span>
                  <span className="text-red-400 font-black">108</span>
                </a>
                <a
                  href="tel:102"
                  className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl flex items-center justify-between font-bold"
                >
                  <span>Maternal / Care</span>
                  <span className="text-amber-400 font-black">102</span>
                </a>
                <a
                  href="tel:112"
                  className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl flex items-center justify-between font-bold"
                >
                  <span>National All-in-1</span>
                  <span className="text-sky-400 font-black">112</span>
                </a>
                <a
                  href="tel:104"
                  className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl flex items-center justify-between font-bold"
                >
                  <span>Medical Advice</span>
                  <span className="text-emerald-400 font-black">104</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= MODAL: EDIT BED ROSTER ================= */}
      {showEditBedsModal && editHospitalTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <i className="fas fa-bed-pulse"></i>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm">Update Bed Roster</h3>
                  <p className="text-[10px] text-slate-400 font-bold truncate max-w-[200px]">
                    {editHospitalTarget.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowEditBedsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleSaveBedUpdate} className="space-y-4 text-xs font-bold text-slate-700">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Available ICU Beds</label>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => setEditIcuBeds(Math.max(0, editIcuBeds - 1))}
                      className="w-9 h-9 rounded-l-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-black text-base"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      value={editIcuBeds}
                      onChange={e => setEditIcuBeds(Math.max(0, Number(e.target.value)))}
                      className="w-full h-9 bg-slate-50 border-y border-slate-200 text-center font-black text-emerald-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditIcuBeds(editIcuBeds + 1)}
                      className="w-9 h-9 rounded-r-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-black text-base"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">General Beds</label>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => setEditGenBeds(Math.max(0, editGenBeds - 1))}
                      className="w-9 h-9 rounded-l-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-black text-base"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      value={editGenBeds}
                      onChange={e => setEditGenBeds(Math.max(0, Number(e.target.value)))}
                      className="w-full h-9 bg-slate-50 border-y border-slate-200 text-center font-black text-slate-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditGenBeds(editGenBeds + 1)}
                      className="w-9 h-9 rounded-r-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-black text-base"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">On-Duty Doctor</label>
                <input
                  type="text"
                  value={editDoctor}
                  onChange={e => setEditDoctor(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Specialty & Shift Notes</label>
                <input
                  type="text"
                  value={editSpecialty}
                  onChange={e => setEditSpecialty(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditBedsModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD NEW HOSPITAL ================= */}
      {showAddHospitalModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
                  <i className="fas fa-hospital-user"></i>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm">Add New Emergency Center</h3>
                  <p className="text-[10px] text-slate-400 font-bold">Place on Live Google Map</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddHospitalModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleSaveNewHospital} className="space-y-3.5 text-xs font-bold text-slate-700">
              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Hospital / Clinic Name</label>
                <input
                  type="text"
                  required
                  value={newHospName}
                  onChange={e => setNewHospName(e.target.value)}
                  placeholder="e.g. SRM Emergency & Diabetes Centre"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Tamil Name (தமிழ் பெயர்)</label>
                <input
                  type="text"
                  value={newHospNameTa}
                  onChange={e => setNewHospNameTa(e.target.value)}
                  placeholder="உதா: எஸ்.ஆர்.எம் அவசர சிகிச்சை மையம்"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Address / Location</label>
                <input
                  type="text"
                  value={newHospAddress}
                  onChange={e => setNewHospAddress(e.target.value)}
                  placeholder="e.g. High Road, Kattankulathur"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              {/* Coordinates with Auto-fill from GPS */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] uppercase text-slate-400">GPS Coordinates (Lat / Lng)</label>
                  {userCoords && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewHospLat(userCoords.lat.toFixed(5));
                        setNewHospLng(userCoords.lng.toFixed(5));
                      }}
                      className="text-[10px] text-sky-600 hover:underline"
                    >
                      <i className="fas fa-crosshairs mr-1"></i>Use Current GPS
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.00001"
                    value={newHospLat}
                    onChange={e => setNewHospLat(e.target.value)}
                    placeholder="Latitude (e.g. 13.082)"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.00001"
                    value={newHospLng}
                    onChange={e => setNewHospLng(e.target.value)}
                    placeholder="Longitude (e.g. 80.270)"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Emergency Phone</label>
                  <input
                    type="text"
                    value={newHospPhone}
                    onChange={e => setNewHospPhone(e.target.value)}
                    placeholder="108 or +91..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">ICU Beds</label>
                  <input
                    type="number"
                    value={newHospIcu}
                    onChange={e => setNewHospIcu(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">General Beds</label>
                  <input
                    type="number"
                    value={newHospGen}
                    onChange={e => setNewHospGen(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">On-Duty Doctor</label>
                  <input
                    type="text"
                    value={newHospDoctor}
                    onChange={e => setNewHospDoctor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Specialty</label>
                  <input
                    type="text"
                    value={newHospSpec}
                    onChange={e => setNewHospSpec(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddHospitalModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-sky-600 hover:bg-sky-700 text-white font-bold py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  Place on Map
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: VITALS TRIAGE ENTRY ================= */}
      {showTriageModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-red-100 text-red-600 flex items-center justify-center font-bold">
                  <i className="fas fa-heart-pulse"></i>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm">Realtime Patient Vitals Triage</h3>
                  <p className="text-[10px] text-slate-400 font-bold">Priority Code Calculator</p>
                </div>
              </div>
              <button
                onClick={() => setShowTriageModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleSaveTriage} className="space-y-3.5 text-xs font-bold text-slate-700">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Current Glucose (mg/dL)</label>
                  <input
                    type="number"
                    value={triageGlucose}
                    onChange={e => setTriageGlucose(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-black text-red-600 focus:outline-none"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Oxygen SpO2 (%)</label>
                  <input
                    type="number"
                    value={triageSpo2}
                    onChange={e => setTriageSpo2(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-black text-emerald-600 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Systolic BP (mmHg)</label>
                  <input
                    type="number"
                    value={triageSystolic}
                    onChange={e => setTriageSystolic(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase text-slate-400">Diastolic BP (mmHg)</label>
                  <input
                    type="number"
                    value={triageDiastolic}
                    onChange={e => setTriageDiastolic(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Heart Rate / Pulse (bpm)</label>
                <input
                  type="number"
                  value={triagePulse}
                  onChange={e => setTriagePulse(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Symptoms & Condition</label>
                <input
                  type="text"
                  value={triageSymptoms}
                  onChange={e => setTriageSymptoms(e.target.value)}
                  placeholder="e.g. Hypoglycemia fainting, cold sweat"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              {/* Dynamic Priority Evaluation preview */}
              <div
                className={`p-3 rounded-xl border text-center font-black ${
                  calculateTriagePriority(triageGlucose, triageSpo2, triageSystolic) === 'Red (Critical)'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : calculateTriagePriority(triageGlucose, triageSpo2, triageSystolic) === 'Yellow (Urgent)'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                Calculated Code: {calculateTriagePriority(triageGlucose, triageSpo2, triageSystolic)}
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTriageModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  Save & Transmit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: AUTO / AMBULANCE DISPATCH ================= */}
      {showDispatchModal && dispatchTargetHospital && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <i className="fas fa-truck-fast"></i>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm">1-Tap Emergency Dispatch</h3>
                  <p className="text-[10px] text-slate-400 font-bold truncate max-w-[200px]">
                    To: {dispatchTargetHospital.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDispatchModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <div className="space-y-4 text-xs font-bold text-slate-700">
              <div className="space-y-1">
                <label className="text-[10px] uppercase text-slate-400">Select Vehicle Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Auto-Rickshaw', 'Ambulance', 'Emergency-Van'] as const).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDispatchType(type)}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        dispatchType === type
                          ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <i
                        className={`fas text-base mb-1 block ${
                          type === 'Auto-Rickshaw'
                            ? 'fa-taxi'
                            : type === 'Ambulance'
                            ? 'fa-ambulance'
                            : 'fa-van-shuttle'
                        }`}
                      ></i>
                      <span className="text-[10px] leading-tight block">{type}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[10px] uppercase">Patient</span>
                  <span className="font-black text-slate-800">{patientName} ({patientPhone})</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[10px] uppercase">Current Glucose</span>
                  <span className="font-black text-red-600">{currentGlucose} mg/dL</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[10px] uppercase">Destination</span>
                  <span className="font-black text-slate-800 truncate max-w-[200px]">
                    {dispatchTargetHospital.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[10px] uppercase">Estimated Arrival</span>
                  <span className="font-black text-emerald-600">
                    ~{dispatchTargetHospital.etaMinutes || 5} mins
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDispatchModal(false)}
                  className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDispatch}
                  className="flex-1 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black py-3 rounded-xl shadow-lg transition-all active:scale-95"
                >
                  Confirm & Dispatch
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HospitalFinderView;

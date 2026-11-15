import React, { useState, useEffect, useMemo } from 'react';
import { Hospital } from '../types';
import { getStoredHospitals, formatEmergencyHandoff } from '../services/hospitalService';
import GoogleMapView from './GoogleMapView';

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyDjgZlzCkGiONTsqAJ8dmATuiZqB0oV3KE';

interface HospitalFinderModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientName?: string;
  patientHealthId?: string;
  currentGlucose?: number;
  emergencyContact?: string;
}

export const HospitalFinderModal: React.FC<HospitalFinderModalProps> = ({
  isOpen,
  onClose,
  patientName = 'Ramesh Prasad',
  patientHealthId = 'ABDM-9823',
  currentGlucose = 68,
  emergencyContact = '+91 98401 23456'
}) => {
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'diabetologist' | 'nearest' | 'icu'>('all');
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  // Acquire live GPS position
  const refreshLocation = () => {
    setIsLocating(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          setUserCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
          setIsLocating(false);
        },
        () => {
          setUserCoords({ lat: 13.0827, lng: 80.2707 }); // Default Chennai
          setIsLocating(false);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setUserCoords({ lat: 13.0827, lng: 80.2707 });
      setIsLocating(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshLocation();
    }
  }, [isOpen]);

  // Compute hospitals list
  const hospitals = useMemo(() => {
    return getStoredHospitals(userCoords || undefined);
  }, [userCoords]);

  // Filtered hospitals
  const filteredHospitals = useMemo(() => {
    return hospitals.filter(h => {
      if (filterType === 'diabetologist') {
        const spec = (h.onDutySpecialty || '').toLowerCase();
        return spec.includes('diabet') || spec.includes('endo');
      }
      if (filterType === 'nearest') {
        return (h.distanceKm || 0) <= 3.5;
      }
      if (filterType === 'icu') {
        return h.icuBedsAvailable > 0;
      }
      return true;
    });
  }, [hospitals, filterType]);

  const selectedHospital = useMemo(() => {
    return hospitals.find(h => h.id === selectedHospitalId) || null;
  }, [hospitals, selectedHospitalId]);

  const handleSelectHospital = (hosp: Hospital) => {
    setSelectedHospitalId(hosp.id);
  };

  const handleCopyHandoff = () => {
    const text = formatEmergencyHandoff(patientName, patientHealthId, currentGlucose, emergencyContact);
    navigator.clipboard.writeText(text);
    setCopiedHandoff(true);
    setTimeout(() => setCopiedHandoff(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hospital-finder-title"
    >
      <div className="bg-slate-900 border border-slate-700 w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white">
        
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center text-lg font-bold shrink-0">
              <i className="fas fa-hospital text-xl"></i>
            </div>
            <div>
              <h2 id="hospital-finder-title" className="text-base sm:text-lg font-bold leading-tight flex items-center gap-2">
                <span>Nearby Emergency Hospitals & Doctors</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Google Maps
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                Live doctor availability, 1-tap call & turn-by-turn navigation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshLocation}
              disabled={isLocating}
              className="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700 shrink-0"
              title="Refresh GPS Location"
            >
              <i className={`fas fa-location-crosshairs text-xs ${isLocating ? 'animate-spin text-sky-400' : ''}`}></i>
              <span className="hidden sm:inline">{isLocating ? 'Locating...' : 'Refresh GPS'}</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Close Modal"
            >
              <i className="fas fa-times text-sm"></i>
            </button>
          </div>
        </div>

        {/* Rapid Crisis SOS Alert Strip */}
        <div className="bg-rose-950/60 border-b border-rose-900/60 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-rose-200">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
            <span className="font-bold">Severe Sugar Drop Protocol:</span>
            <span className="text-rose-300/90 hidden min-[480px]:inline">
              Patient: {patientName} ({currentGlucose} mg/dL)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="tel:108"
              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
            >
              <i className="fas fa-truck-medical text-[11px] animate-pulse"></i>
              <span>108 Ambulance</span>
            </a>
            <button
              onClick={handleCopyHandoff}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
              title="Copy patient crisis note to show hospital"
            >
              <i className={`fas ${copiedHandoff ? 'fa-check text-emerald-400' : 'fa-clipboard'}`}></i>
              <span>{copiedHandoff ? 'Copied Note' : 'Share Vitals'}</span>
            </button>
          </div>
        </div>

        {/* Modal Main Body (Split View: Interactive Google Map + Hospitals List) */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
          
          {/* Left Column: Interactive Google Map */}
          <div className="w-full md:w-1/2 h-64 md:h-auto relative bg-slate-950 border-b md:border-b-0 md:border-r border-slate-800">
            <GoogleMapView
              apiKey={GOOGLE_MAPS_API_KEY}
              userCoords={userCoords}
              hospitals={filteredHospitals}
              selectedHospital={selectedHospital}
              onSelectHospital={(h) => setSelectedHospitalId(h ? h.id : null)}
              className="w-full h-full min-h-[240px]"
            />
          </div>

          {/* Right Column: Hospital Directory with Doctor Availability */}
          <div className="w-full md:w-1/2 flex flex-col overflow-hidden bg-slate-900/60">
            
            {/* Filter Pills */}
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  filterType === 'all' 
                    ? 'bg-sky-600 text-white shadow-xs' 
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                All ({hospitals.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterType('diabetologist')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  filterType === 'diabetologist' 
                    ? 'bg-emerald-600 text-white shadow-xs' 
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <i className="fas fa-stethoscope text-[10px]"></i>
                <span>Diabetologist On Duty</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterType('nearest')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  filterType === 'nearest' 
                    ? 'bg-sky-600 text-white shadow-xs' 
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Nearest
              </button>
              <button
                type="button"
                onClick={() => setFilterType('icu')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  filterType === 'icu' 
                    ? 'bg-sky-600 text-white shadow-xs' 
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ICU Ready
              </button>
            </div>

            {/* Scrollable Hospitals List */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 overscroll-contain">
              {filteredHospitals.map((hosp) => {
                const isSelected = selectedHospitalId === hosp.id;

                return (
                  <div
                    key={hosp.id}
                    onClick={() => handleSelectHospital(hosp)}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/10 shadow-lg ring-1 ring-sky-500/40'
                        : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    {/* Top Row: Name and Distance */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 block">
                          24/7 Emergency Center
                        </span>
                        <h3 className="font-bold text-sm sm:text-base text-white leading-tight truncate">
                          {hosp.name}
                        </h3>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {hosp.address}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-emerald-400 block font-mono">
                          {hosp.distanceKm !== undefined ? `${hosp.distanceKm} km` : 'Near'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          ~{hosp.etaMinutes || 5} mins
                        </span>
                      </div>
                    </div>

                    {/* Doctor Availability Live Box */}
                    {hosp.onDutyDoctor && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold shrink-0">
                            <i className="fas fa-user-doctor"></i>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-200 truncate">
                              {hosp.onDutyDoctor}
                            </p>
                            <p className="text-[10px] text-emerald-400 font-semibold truncate">
                              {hosp.onDutySpecialty}
                            </p>
                          </div>
                        </div>

                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                          ● Available Now
                        </span>
                      </div>
                    )}

                    {/* Status & Beds Chips */}
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-300">
                      <span className="flex items-center gap-1 font-medium text-emerald-400">
                        <i className="fas fa-shield-halved text-[10px]"></i>
                        <span>Hypo Protocol Ready</span>
                      </span>
                      <span>·</span>
                      <span className="text-slate-400">
                        ICU Beds: <b className="text-white">{hosp.icuBedsAvailable}</b>
                      </span>
                    </div>

                    {/* Quick Emergency Action Buttons */}
                    <div className="mt-3 pt-3 border-t border-slate-700/50 flex items-center gap-2">
                      <a
                        href={`tel:${hosp.emergencyPhone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors text-center active:scale-95"
                      >
                        <i className="fas fa-phone text-[10px]"></i>
                        <span>Call ER ({hosp.emergencyPhone})</span>
                      </a>

                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${hosp.lat},${hosp.lng}&travelmode=driving`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors text-center active:scale-95"
                      >
                        <i className="fas fa-diamond-turn-right text-[11px]"></i>
                        <span>Directions</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>In acute unconsciousness or seizure: Administer IM Glucagon / Call 108 Ambulance immediately.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

export default HospitalFinderModal;

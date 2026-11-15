import React, { useState, useEffect } from 'react';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

interface EmergencyPanelProps {
  doctorName?: string;
  doctorPhone?: string;
  familyPhone?: string;
  patientName: string;
  patientId: string;
  currentGlucose: number;
  getLocation?: () => Promise<string>;
  autoTrigger?: boolean;
  onResetTrigger?: () => void;
  onSetupContact?: () => void;
  onFindHospitals?: () => void;
}

const EmergencyPanel: React.FC<EmergencyPanelProps> = ({ 
  doctorName = "Dr. Sharma", 
  doctorPhone = "102", 
  familyPhone,
  patientName,
  patientId,
  currentGlucose,
  getLocation,
  autoTrigger = false,
  onResetTrigger,
  onSetupContact,
  onFindHospitals
}) => {
  const { t, announce, language } = useAccessibility();
  const [isAlerting, setIsAlerting] = useState(false);
  const [callingDoctor, setCallingDoctor] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Handle external triggers (e.g. from Voice Assistant)
  useEffect(() => {
    if (autoTrigger) {
      setShowConfirm(true);
      if (onResetTrigger) onResetTrigger();
    }
  }, [autoTrigger, onResetTrigger]);

  const performSOS = async () => {
    setShowConfirm(false);
    setIsAlerting(true);
    announce(t('sending'));
    
    if ("vibrate" in navigator) {
      navigator.vibrate([200, 100, 200, 100, 200]);
    }
    
    let loc = '';
    if (getLocation) {
        loc = await getLocation();
    }
    
    // Simulate API call / SMS trigger delay
    setTimeout(() => {
      const alertText = `EMERGENCY: SOS Alert sent to ${doctorName} and Family.\nLocation: ${loc || 'Fetching...'}`;
      alert(alertText);
      setIsAlerting(false);
      
      // Attempt to trigger SMS client as backup
      if (familyPhone) {
          const body = encodeURIComponent(
            `URGENT MEDICAL ALERT\nPatient: ${patientName} (ID: ${patientId})\nGlucose Level: ${currentGlucose} mg/dL\nLocation: ${loc}\nPLEASE HELP.`
          );
          window.location.href = `sms:${familyPhone}?body=${body}`;
      }
    }, 1500);
  };

  const handleCallDoctor = () => {
    setCallingDoctor(true);
    setTimeout(() => {
      window.location.href = `tel:${doctorPhone}`;
      setCallingDoctor(false);
    }, 800);
  };

  const getSMSBody = async (withLoc = false) => {
    let loc = '';
    if (withLoc && getLocation) {
        loc = await getLocation();
    }
    return encodeURIComponent(
      `URGENT MEDICAL ALERT\nPatient: ${patientName} (ID: ${patientId})\nGlucose Level: ${currentGlucose} mg/dL\nCondition: ${currentGlucose < 70 ? 'Hypoglycemia Risk' : currentGlucose > 250 ? 'Hyperglycemia Risk' : 'Critical Value'}\n${loc ? 'Location: ' + loc : ''}\nPlease assist immediately.`
    );
  };

  const handleMessageDoctor = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering the parent click if nested
    const body = await getSMSBody(true);
    window.location.href = `sms:${doctorPhone}?body=${body}`;
  };

  const handleFamilyAlert = async () => {
    if (familyPhone) {
        const body = await getSMSBody(true);
        window.location.href = `sms:${familyPhone}?body=${body}`;
    } else {
        if (onSetupContact) {
            announce(t('setup_contact'));
            onSetupContact();
        } else {
            alert("No family contact configured.");
        }
    }
  };

  return (
    <div className="bg-red-50 p-6 rounded-2xl border border-red-100 mt-6 shadow-sm relative">
      <div className="flex items-center space-x-3 mb-4">
        <div className="bg-red-500 p-2.5 rounded-xl shadow-md shadow-red-200">
          <i className="fas fa-ambulance text-white text-lg animate-pulse"></i>
        </div>
        <div>
          <h3 className="font-bold text-red-900 leading-tight">{t('emergency_center')}</h3>
          <p className="text-[10px] font-bold text-red-600 uppercase tracking-wide opacity-80">{t('quick_actions')}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* SOS Button - Opens Confirmation */}
        <button 
          onClick={() => setShowConfirm(true)}
          disabled={isAlerting}
          className={`col-span-2 py-4 rounded-xl font-bold flex items-center justify-center space-x-2 shadow-lg transition-all transform active:scale-95 ${
            isAlerting ? 'bg-red-300 text-red-800' : 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white shadow-red-200'
          }`}
        >
          <i className={`fas ${isAlerting ? 'fa-circle-notch fa-spin' : 'fa-bullhorn'}`}></i>
          <span>{isAlerting ? t('sending') : t('sos_btn')}</span>
        </button>
        
        {/* Doctor Actions */}
        <div className={`bg-white border p-3 rounded-xl flex flex-col items-center justify-between transition-all hover:shadow-md ${
             callingDoctor ? 'border-sky-300 bg-sky-50' : 'border-red-100 hover:border-sky-200'
          }`}>
          <div onClick={handleCallDoctor} className="w-full flex flex-col items-center cursor-pointer active:scale-95 transition-transform">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${callingDoctor ? 'bg-sky-100 text-sky-600' : 'bg-red-50 text-red-600'}`}>
               <i className={`fas ${callingDoctor ? 'fa-phone fa-shake' : 'fa-user-doctor'}`}></i>
            </div>
            <span className={`text-xs font-bold ${callingDoctor ? 'text-sky-700' : 'text-slate-700'}`}>
              {callingDoctor ? t('dialing') : t('call_doctor')}
            </span>
            <span className="text-[9px] text-slate-400 font-medium mt-0.5 max-w-[80px] truncate mb-2">
              {doctorName}
            </span>
          </div>
          
          <button 
            onClick={handleMessageDoctor}
            className="w-full py-1.5 mt-1 bg-sky-50 text-sky-600 rounded-lg text-[10px] font-bold border border-sky-100 hover:bg-sky-100 flex items-center justify-center space-x-1"
          >
            <i className="fas fa-message"></i>
            <span>{t('send_vitals')}</span>
          </button>
        </div>
        
        {/* Alert Family Button */}
        <button 
          onClick={handleFamilyAlert}
          className="bg-white border border-red-100 hover:border-emerald-200 p-3 rounded-xl flex flex-col items-center justify-center transition-all active:scale-95 hover:shadow-md"
        >
          <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${familyPhone ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
             <i className={`fas ${familyPhone ? 'fa-comment-medical' : 'fa-plus'}`}></i>
          </div>
          <span className="text-xs font-bold text-slate-700">{familyPhone ? t('alert_family') : t('setup_contact')}</span>
          <span className="text-[9px] text-slate-400 font-medium mt-0.5">
            {familyPhone ? t('loc_vitals') : 'Add Number'}
          </span>
        </button>

        {onFindHospitals && (
          <button 
            type="button"
            onClick={onFindHospitals}
            className="col-span-2 py-3 bg-white border-2 border-red-200 hover:border-red-500 text-red-700 hover:bg-red-50/50 rounded-xl font-black text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-95"
          >
            <i className="fas fa-location-dot text-red-500"></i>
            <span>{language === 'ta' ? 'அருகிலுள்ள மருத்துவமனைகள் (கூகுள் மேப்)' : 'Find Nearby Hospitals & Live Map'}</span>
          </button>
        )}
      </div>

      <div className="mt-4 flex items-start space-x-2 bg-red-100/50 p-3 rounded-lg border border-red-100">
        <i className="fas fa-shield-heart text-red-500 text-xs mt-0.5"></i>
        <p className="text-[10px] text-red-700 font-medium leading-relaxed">
          <span className="font-bold">{t('auto_protection')}</span> {t('auto_prot_desc')}
        </p>
      </div>

      {/* Confirmation Dialog Overlay */}
      {showConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm text-center shadow-2xl scale-100 animate-in zoom-in-95 duration-200">
             <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
               <i className="fas fa-triangle-exclamation text-4xl text-red-600"></i>
             </div>
             <h3 className="text-xl font-black text-slate-900 mb-2">{t('confirm_sos')}</h3>
             <p className="text-slate-500 font-medium mb-8 leading-relaxed">{t('sos_confirm_msg')}</p>
             <div className="grid grid-cols-2 gap-4">
               <button 
                 onClick={() => { setShowConfirm(false); announce("Alert cancelled."); }}
                 className="py-3.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300"
               >
                 {t('no_cancel')}
               </button>
               <button 
                 onClick={performSOS}
                 className="py-3.5 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 shadow-lg shadow-red-200 transition-colors focus:outline-none focus:ring-2 focus:ring-red-600"
               >
                 {t('yes_sos')}
               </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmergencyPanel;
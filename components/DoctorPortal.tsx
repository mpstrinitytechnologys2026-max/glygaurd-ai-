import React, { useState, useEffect, useMemo } from 'react';
import { User, DoctorMessage, HealthInsight } from '../types';
import { useAccessibility } from '../src/contexts/AccessibilityContext';
import { MOCK_GLUCOSE, MOCK_MEALS, MOCK_INSULIN, LOGO_URL } from '../constants';
import HospitalFinderView from './HospitalFinderView';

const MOCK_DOCTOR_PATIENTS = [
  { id: 'p1', name: 'Ramesh Prasad', age: 54, lastGlucose: 145, status: 'Stable', phone: '+919876543210' },
  { id: 'p2', name: 'Sita Devi', age: 62, lastGlucose: 210, status: 'Critical', phone: '+919876543211' },
];

const safeParseArray = (key: string): any[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn(`Error parsing ${key}:`, e);
    return [];
  }
};

interface DoctorPortalProps {
  doctor: User;
  onLogout: () => void;
  isCaregiver?: boolean;
  onOpenPrivacy?: () => void;
  onOpenDisclaimer?: () => void;
  onRequestDeleteAccount?: () => void;
}

const DoctorPortal: React.FC<DoctorPortalProps> = ({
  doctor,
  onLogout,
  isCaregiver = false,
  onOpenPrivacy,
  onOpenDisclaimer,
  onRequestDeleteAccount,
}) => {
  const { t, language, toggleLanguage, voiceEnabled, toggleVoice } = useAccessibility();
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  
  // Views for Doctor
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'chat'>('overview');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'glucose' | 'meal' | 'insulin' | 'activity' | 'blood_pressure'>('all');
  const [mainView, setMainView] = useState<'patients' | 'community' | 'hospitals' | 'profile'>('patients');

  // Views for Caregiver (Expanded with full features + real Google Maps GPS)
  const [caregiverTab, setCaregiverTab] = useState<'dashboard' | 'logs' | 'meds' | 'meals' | 'chat' | 'hospitals' | 'profile'>('dashboard');

  const [chatMessages, setChatMessages] = useState<DoctorMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [realPatient, setRealPatient] = useState<any>(null);
  const [patientInsights, setPatientInsights] = useState<HealthInsight[]>([]);

  // Feedback State
  const [insightFeedback, setInsightFeedback] = useState<Record<string, string>>({});

  // Community State
  const [communityPosts, setCommunityPosts] = useState<any[]>([]);
  const [newPostContent, setNewPostContent] = useState('');

  // Community Chat State
  const [communitySubTab, setCommunitySubTab] = useState<'feed' | 'chat'>('feed');
  const [communityChatMessages, setCommunityChatMessages] = useState<any[]>([]);
  const [communityChatInput, setCommunityChatInput] = useState('');

  // Load Persistence Data
  useEffect(() => {
    // Load Chat
    const storedChat = localStorage.getItem('glyguard_community_chat');
    if (storedChat) {
      setCommunityChatMessages(JSON.parse(storedChat));
    } else {
      setCommunityChatMessages([
        { id: 1, sender: 'Dr. Neha Gupta', text: 'Has anyone noticed an increase in Type 1 diagnoses post-COVID in their region?', timestamp: new Date(Date.now() - 3600000) },
        { id: 2, sender: 'Dr. Rajesh Kumar', text: 'Yes, absolutely. We are seeing a 15% spike in pediatric cases here in Mumbai.', timestamp: new Date(Date.now() - 3000000) },
        { id: 3, sender: 'Dr. Sarah Jenkins', text: 'Same here in London. Interesting correlation.', timestamp: new Date(Date.now() - 1800000) }
      ]);
    }

    // Load Posts
    const storedPosts = localStorage.getItem('glyguard_community_posts');
    if (storedPosts) {
      setCommunityPosts(JSON.parse(storedPosts));
    } else {
      setCommunityPosts([
        { id: 1, author: 'Dr. Neha Gupta', avatar: 'N', specialty: 'Diabetologist', time: '2h ago', content: 'New study: Autoimmune markers in Type 1 Diabetes showing correlation with Vitamin D deficiency. Thoughts?', likes: 45, comments: 12, liked: false, hasImage: false },
        { id: 2, author: 'Dr. Rajesh Kumar', avatar: 'R', specialty: 'Endocrinologist', time: '5h ago', content: 'Patient with Hashimoto’s and fluctuating glucose levels. Adjusting Levothyroxine seems to stabilize HbA1c. Anyone else observed this?', likes: 32, comments: 8, liked: true, hasImage: false }
      ]);
    }

    // Load Feedback
    const storedFeedback = localStorage.getItem('glyguard_doctor_feedback');
    if (storedFeedback) {
        setInsightFeedback(JSON.parse(storedFeedback));
    }
  }, []);

  // Polling for patient chat messages
  useEffect(() => {
    // Only poll chat if in a view that needs it
    if ((isCaregiver && caregiverTab === 'chat') || (!isCaregiver && activeTab === 'chat' && selectedPatient)) {
        const loadChats = () => {
            const stored = localStorage.getItem('glyguard_chat_history');
            if (stored) {
                setChatMessages(JSON.parse(stored));
            }
        };
        loadChats();
        const interval = setInterval(loadChats, 1000);
        return () => clearInterval(interval);
    }
  }, [selectedPatient, activeTab, caregiverTab, isCaregiver]);

  // Load Real Patient Data
  useEffect(() => {
      const loadRealData = () => {
          try {
              const u = JSON.parse(localStorage.getItem('glyguard_user') || 'null');
              // Check if there is active patient data that isn't the current doctor/caregiver user
              if (u && (u.role === 'Patient' || u.role !== doctor.role)) { 
                  const g = JSON.parse(localStorage.getItem('glyguard_glucose') || '[]');
                  const lastG = g.length > 0 ? g[g.length - 1].value : 0;
                  const lastMealTime = JSON.parse(localStorage.getItem('glyguard_meals') || '[]').pop()?.timestamp;
                  
                  // Load insights
                  const storedInsights = JSON.parse(localStorage.getItem('glyguard_insights') || '[]');
                  setPatientInsights(storedInsights);

                  setRealPatient({
                      id: 'u-real',
                      name: u.name || 'Ravi Kumar', 
                      age: 55, // Mock age if not in user obj
                      lastGlucose: lastG,
                      status: lastG < 70 || lastG > 250 ? 'Critical' : 'Stable',
                      phone: u.phone || '+91 98765 43210',
                      lastMeal: lastMealTime ? new Date(lastMealTime) : null,
                      isReal: true
                  });
              }
          } catch (e) { console.error(e); }
      };
      loadRealData();
      const interval = setInterval(loadRealData, 2000); 
      return () => clearInterval(interval);
  }, [doctor.role]);

  const patients = useMemo(() => {
    if (isCaregiver) {
      if (realPatient) return [realPatient];
      // Construct fallback ward using latest stored glucose data
      let lastG = 142;
      let lastMealTime: any = null;
      try {
        const g = JSON.parse(localStorage.getItem('glyguard_glucose') || '[]');
        if (Array.isArray(g) && g.length > 0) {
          lastG = g[g.length - 1].value || 142;
        }
        const meals = JSON.parse(localStorage.getItem('glyguard_meals') || '[]');
        if (Array.isArray(meals) && meals.length > 0) {
          lastMealTime = meals[meals.length - 1].timestamp;
        }
      } catch (e) {
        console.warn('Error reading stored patient data:', e);
      }
      return [{
        id: 'ward-ravi',
        name: 'Ravi Kumar (Ward)',
        age: 58,
        lastGlucose: lastG,
        status: (lastG < 70 || lastG > 250) ? 'Critical' : 'Stable',
        phone: '+91 98765 43210',
        lastMeal: lastMealTime ? new Date(lastMealTime) : new Date(Date.now() - 3600000 * 2),
        isReal: true
      }];
    }
    return realPatient ? [realPatient, ...MOCK_DOCTOR_PATIENTS] : MOCK_DOCTOR_PATIENTS;
  }, [realPatient, isCaregiver]);

  // Auto-select for Caregiver
  useEffect(() => {
      if (isCaregiver && patients.length > 0) {
          setSelectedPatient(prev => prev || patients[0]);
      }
  }, [isCaregiver, patients]);

  const getPatientHistory = () => {
      if (selectedPatient?.isReal) {
          const g = safeParseArray('glyguard_glucose');
          const m = safeParseArray('glyguard_meals');
          const i = safeParseArray('glyguard_insulin');
          const a = safeParseArray('glyguard_activity');
          const bp = safeParseArray('glyguard_bp_logs');
          
          return [
            ...g.map((x:any) => ({...x, type: 'glucose'})),
            ...m.map((x:any) => ({...x, type: 'meal'})),
            ...i.map((x:any) => ({...x, type: 'insulin'})),
            ...a.map((x:any) => ({...x, type: 'activity'})),
            ...bp.map((x:any) => ({...x, type: 'blood_pressure'})),
          ].sort((a:any, b:any) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
      }
      
      // Expanded Mock Data for Mock Patients
      const gLogs = MOCK_GLUCOSE.map(g => ({...g, type: 'glucose'}));
      const mLogs = MOCK_MEALS.map(m => ({...m, type: 'meal'}));
      const iLogs = MOCK_INSULIN.map(i => ({...i, type: 'insulin'}));
      const aLogs = [{ id: 'a1', description: 'Morning Walk', duration: 30, intensity: 'Medium', timestamp: new Date(Date.now() - 3600000), type: 'activity' }];
      const bpLogs = [{ id: 'bp1', systolic: 120, diastolic: 80, pulse: 72, category: 'Normal', notes: 'Routine Check', timestamp: new Date(Date.now() - 7200000), type: 'blood_pressure' }];

      return [...gLogs, ...mLogs, ...iLogs, ...aLogs, ...bpLogs].sort((a:any, b:any) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  };

  const currentHistory = getPatientHistory();
  const filteredHistory = currentHistory.filter((item: any) => 
    historyFilter === 'all' ? true : item.type === historyFilter
  );

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg: DoctorMessage = { id: Date.now().toString(), sender: isCaregiver ? 'caregiver' : 'doctor', text: chatInput, timestamp: new Date() };
    const updatedMessages = [...chatMessages, msg];
    setChatMessages(updatedMessages);
    if (selectedPatient?.isReal) {
        localStorage.setItem('glyguard_chat_history', JSON.stringify(updatedMessages));
    }
    setChatInput('');
  };

  const handleSendCommunityMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!communityChatInput.trim()) return;
    const msg = {
        id: Date.now(),
        sender: doctor.name || 'Me',
        text: communityChatInput,
        timestamp: new Date()
    };
    const updated = [...communityChatMessages, msg];
    setCommunityChatMessages(updated);
    localStorage.setItem('glyguard_community_chat', JSON.stringify(updated));
    setCommunityChatInput('');
  };

  const handleCreatePost = () => {
      if (!newPostContent.trim()) return;
      const newPost = {
          id: Date.now(), author: doctor.name || 'Dr. User', avatar: (doctor.name || 'D')[0], specialty: 'Specialist', 
          time: 'Just now', content: newPostContent, likes: 0, comments: 0, liked: false, hasImage: false
      };
      const updatedPosts = [newPost, ...communityPosts];
      setCommunityPosts(updatedPosts);
      localStorage.setItem('glyguard_community_posts', JSON.stringify(updatedPosts));
      setNewPostContent('');
  };

  const handleInsightFeedback = (insightIndex: number, feedback: 'Accurate' | 'Needs Review' | 'Incorrect') => {
      if (!selectedPatient) return;
      
      const key = `${selectedPatient.id}-insight-${insightIndex}`;
      const newFeedback = {
          ...insightFeedback,
          [key]: feedback
      };
      
      setInsightFeedback(newFeedback);
      localStorage.setItem('glyguard_doctor_feedback', JSON.stringify(newFeedback));
  };

  // ---------------- CAREGIVER RENDER LOGIC ----------------
  if (isCaregiver) {
    const patientName = selectedPatient?.name || 'My Ward';
    const patientStatus = selectedPatient?.status || 'Offline';
    const isCritical = patientStatus === 'Critical';

    return (
        <div className="min-h-screen bg-orange-50/30 pb-24 font-sans">
             {/* Caregiver Header - Warm & Family Oriented */}
             <div className="bg-teal-700 text-white p-6 rounded-b-3xl shadow-xl sticky top-0 z-20">
                 <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-3">
                        <img src={LOGO_URL} alt="GlyGuard" className="h-12 w-auto object-contain rounded-lg bg-white/10" />
                        <div>
                            <h1 className="text-xl font-bold">{t('caregiver_dash')}</h1>
                            <p className="text-xs text-teal-100 opacity-90">Monitoring: <span className="font-bold text-white">{patientName}</span></p>
                        </div>
                    </div>
                    <div className="bg-teal-600/40 text-teal-100 text-[11px] font-bold px-3 py-1.5 rounded-xl border border-teal-500/40 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>Ward Sync Active</span>
                    </div>
                 </div>
                 
                 {/* Quick Patient Status Badge */}
                 <div className={`mt-6 p-4 rounded-2xl flex items-center justify-between shadow-lg border border-white/10 ${isCritical ? 'bg-red-500' : 'bg-teal-600'}`}>
                      <div className="flex items-center space-x-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-white/20 animate-pulse`}>
                              <i className={`fas ${isCritical ? 'fa-triangle-exclamation' : 'fa-check'}`}></i>
                          </div>
                          <div>
                              <p className="text-[10px] uppercase font-bold text-white/70">{t('current_status')}</p>
                              <p className="text-lg font-black">{patientStatus}</p>
                          </div>
                      </div>
                      <div className="text-right">
                          <p className="text-[10px] uppercase font-bold text-white/70">{t('glucose_label')}</p>
                          <p className="text-2xl font-black">{selectedPatient?.lastGlucose || '--'} <span className="text-xs">mg/dL</span></p>
                      </div>
                 </div>
             </div>

             {/* Caregiver Tabs - Smooth Horizontal Scrollable with Auto-width Chips & Auto-scaled Typography */}
             <div className="px-6 py-4">
                 <div className="flex bg-white p-1.5 rounded-2xl shadow-sm border border-orange-100 overflow-x-auto no-scrollbar gap-1.5">
                     <button 
                         onClick={() => setCaregiverTab('dashboard')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'dashboard' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-grid-2"></i> <span>{t('nav_dash')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('logs')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'logs' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-list-ul"></i> <span>{t('nav_logs')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('meds')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'meds' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-pills"></i> <span>{t('medication')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('meals')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'meals' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-carrot"></i> <span>{t('nav_meals')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('chat')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'chat' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-comments"></i> <span>{t('fam_doc_chat')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('hospitals')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'hospitals' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-hospital"></i> <span>{t('nav_hospitals')}</span>
                     </button>
                     <button 
                         onClick={() => setCaregiverTab('profile')} 
                         className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                             language === 'ta' ? 'text-[11px]' : 'text-xs'
                         } ${caregiverTab === 'profile' ? 'bg-teal-100 text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                     >
                         <i className="fas fa-user-gear"></i> <span>{t('nav_set') || (language === 'ta' ? 'அமைப்புகள்' : 'Settings')}</span>
                     </button>
                 </div>
             </div>

             <div key={caregiverTab} className="px-6 space-y-6 animate-tab-slide motion-reduce:animate-none">
                 {caregiverTab === 'dashboard' && (
                     <div className="animate-in slide-in-from-bottom-4 duration-500 space-y-4">
                         
                         {/* Next Appointment */}
                         <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-4 text-white shadow-lg flex items-center justify-between">
                             <div>
                                 <p className="text-[10px] font-bold opacity-80 uppercase">{t('upcoming')}</p>
                                 <p className="font-bold text-lg">Dr. Sharma</p>
                                 <p className="text-xs opacity-90">Tomorrow, 10:00 AM</p>
                             </div>
                             <div className="bg-white/20 w-10 h-10 rounded-full flex items-center justify-center">
                                 <i className="fas fa-calendar-check"></i>
                             </div>
                         </div>

                         {/* Quick Vitals Cards */}
                         <div className="grid grid-cols-2 gap-3">
                             <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                 <p className="text-xs text-slate-400 font-bold mb-1">{t('last_meal')}</p>
                                 <div className="flex items-center space-x-2">
                                     <i className="fas fa-utensils text-orange-400"></i>
                                     <span className="font-bold text-slate-700 text-sm">
                                         {selectedPatient?.lastMeal ? new Date(selectedPatient.lastMeal).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : t('no_record')}
                                     </span>
                                 </div>
                             </div>
                             <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                 <p className="text-xs text-slate-400 font-bold mb-1">{t('activity')}</p>
                                 <div className="flex items-center space-x-2">
                                     <i className="fas fa-person-walking text-blue-400"></i>
                                     <span className="font-bold text-slate-700 text-sm">45 mins</span>
                                 </div>
                             </div>
                         </div>

                         {/* Quick Actions */}
                         <div className="grid grid-cols-2 gap-3">
                             <button onClick={() => window.location.href=`tel:${selectedPatient?.phone}`} className="bg-green-50 text-green-700 p-3 rounded-xl font-bold text-xs border border-green-100 flex items-center justify-center space-x-2 hover:bg-green-100 transition-colors">
                                 <i className="fas fa-phone"></i> <span>Call Patient</span>
                             </button>
                             <button onClick={() => setCaregiverTab('chat')} className="bg-blue-50 text-blue-700 p-3 rounded-xl font-bold text-xs border border-blue-100 flex items-center justify-center space-x-2 hover:bg-blue-100 transition-colors">
                                 <i className="fas fa-message"></i> <span>Message</span>
                             </button>
                         </div>

                         {/* Real-time GPS & Surrounding Hospitals Monitor */}
                         <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100">
                             <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-900 text-white">
                                 <div className="flex items-center space-x-2">
                                     <span className="relative flex h-2.5 w-2.5">
                                         <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                         <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                                     </span>
                                     <h3 className="font-black text-sm">{t('location_mon')}</h3>
                                 </div>
                                 <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                     Live GPS Active
                                 </span>
                             </div>
                             <div className="p-4 bg-gradient-to-br from-slate-50 to-teal-50/40 space-y-3">
                                 <div className="flex items-center justify-between text-xs">
                                     <span className="text-slate-500 font-bold">
                                         <i className="fas fa-location-dot text-red-500 mr-1.5"></i>
                                         {selectedPatient?.name} Location:
                                     </span>
                                     <span className="font-black text-slate-800">Tracking Active</span>
                                 </div>
                                 <p className="text-[11px] text-slate-500">
                                     Real-time surroundings hospital network & live bed availability linked via Google Maps Platform.
                                 </p>
                                 <button 
                                     onClick={() => setCaregiverTab('hospitals')}
                                     className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-2 shadow-md transition-all active:scale-95"
                                 >
                                     <i className="fas fa-map-location-dot"></i>
                                     <span>View Surrounding Hospitals on Google Map</span>
                                 </button>
                             </div>
                         </div>

                         {/* Sticky Note */}
                         <div className="bg-yellow-50 p-4 rounded-2xl border border-yellow-100 shadow-sm relative">
                             <i className="fas fa-thumbtack text-yellow-400 absolute top-3 right-3 transform rotate-45"></i>
                             <h3 className="font-bold text-yellow-800 text-sm mb-2">{t('msg_to')} {patientName}</h3>
                             <p className="text-xs text-yellow-700 italic">"Dad, don't forget to take your insulin after dinner! Love you."</p>
                             <button className="mt-3 text-[10px] font-bold text-yellow-600 bg-white/50 px-3 py-1.5 rounded-lg hover:bg-white transition-colors">
                                 {t('edit_note')}
                             </button>
                         </div>
                     </div>
                 )}

                 {caregiverTab === 'logs' && (
                     <div className="animate-in slide-in-from-right duration-300 space-y-3">
                         <h3 className="font-bold text-slate-700 mb-2">{t('full_history')}</h3>
                         {currentHistory.length === 0 ? (
                             <p className="text-center text-slate-400 text-sm py-10">{t('no_record')}</p>
                         ) : currentHistory.map((item: any, idx: number) => (
                            <div key={item.id || idx} className="bg-white p-4 rounded-xl border border-slate-100 flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs ${item.type === 'glucose' ? 'bg-sky-50 text-sky-600' : item.type === 'meal' ? 'bg-emerald-50 text-emerald-600' : item.type === 'insulin' ? 'bg-indigo-50 text-indigo-600' : item.type === 'blood_pressure' ? 'bg-rose-50 text-rose-600' : 'bg-orange-50 text-orange-600'}`}>
                                        <i className={`fas ${item.type === 'glucose' ? 'fa-droplet' : item.type === 'meal' ? 'fa-utensils' : item.type === 'insulin' ? 'fa-syringe' : item.type === 'blood_pressure' ? 'fa-heart-pulse' : 'fa-person-running'}`}></i>
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-700 text-xs capitalize">{item.type === 'glucose' ? 'Glucose Check' : item.type === 'blood_pressure' ? (item.notes || 'Blood Pressure') : item.description || item.name}</p>
                                        <p className="text-[9px] text-slate-400">{new Date(item.timestamp).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'})}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-slate-800 text-sm">{item.type === 'glucose' ? `${item.value} mg/dL` : item.type === 'meal' ? `${item.carbs}g` : item.type === 'insulin' ? `${item.units}u` : item.type === 'blood_pressure' ? `${item.systolic}/${item.diastolic} mmHg` : `${item.duration}m`}</p>
                                </div>
                            </div>
                        ))}
                     </div>
                 )}

                 {caregiverTab === 'meds' && (
                     <div className="animate-in slide-in-from-right duration-300 space-y-4">
                         <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                             <div className="flex justify-between items-center mb-4">
                                 <h3 className="font-bold text-slate-800">{t('active_rx')}</h3>
                                 <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-full">{t('adherent')}</span>
                             </div>
                             <div className="space-y-3">
                                 <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                                     <div className="flex items-center space-x-3">
                                         <div className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-indigo-500">
                                             <i className="fas fa-tablets"></i>
                                         </div>
                                         <div>
                                             <p className="text-xs font-bold text-slate-700">Metformin</p>
                                             <p className="text-[10px] text-slate-400">500mg • Twice Daily</p>
                                         </div>
                                     </div>
                                     <i className="fas fa-check-circle text-emerald-500"></i>
                                 </div>
                                 <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                                     <div className="flex items-center space-x-3">
                                         <div className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-sky-500">
                                             <i className="fas fa-syringe"></i>
                                         </div>
                                         <div>
                                             <p className="text-xs font-bold text-slate-700">Lantus</p>
                                             <p className="text-[10px] text-slate-400">12 Units • Nightly</p>
                                         </div>
                                     </div>
                                     <i className="fas fa-clock text-amber-500"></i>
                                 </div>
                             </div>
                         </div>
                     </div>
                 )}

                 {caregiverTab === 'meals' && (
                     <div className="animate-in slide-in-from-right duration-300 space-y-4">
                         <h3 className="font-bold text-slate-700">{t('meal_record')}</h3>
                         {currentHistory.filter((i:any) => i.type === 'meal').length === 0 ? (
                             <p className="text-center text-slate-400 text-xs">{t('no_record')}</p>
                         ) : currentHistory.filter((i:any) => i.type === 'meal').map((meal:any, idx:number) => (
                             <div key={idx} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                 <div className="flex justify-between items-start">
                                     <div>
                                         <p className="font-bold text-slate-800 text-sm">{meal.description}</p>
                                         <p className="text-[10px] text-slate-400">{new Date(meal.timestamp).toLocaleTimeString()}</p>
                                     </div>
                                     <div className="text-right">
                                         <span className="block font-bold text-emerald-600 text-sm">{meal.carbs}g Carbs</span>
                                         {meal.sugar > 0 && <span className="block text-[10px] text-red-400">{meal.sugar}g Sugar</span>}
                                     </div>
                                 </div>
                             </div>
                         ))}
                     </div>
                 )}

                 {caregiverTab === 'chat' && (
                      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 h-[500px] flex flex-col">
                           <div className="p-3 border-b border-slate-100 bg-teal-50/50 rounded-t-2xl">
                               <p className="text-xs font-bold text-teal-800 text-center">{t('fam_doc_chat')}</p>
                           </div>
                           <div className="flex-1 p-4 overflow-y-auto space-y-3">
                               {chatMessages.map(msg => (
                                    <div key={msg.id} className={`flex ${msg.sender === 'caregiver' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                                            msg.sender === 'caregiver' ? 'bg-teal-600 text-white rounded-br-none' : 
                                            msg.sender === 'doctor' ? 'bg-indigo-600 text-white rounded-bl-none' : 'bg-slate-100 text-slate-700 rounded-bl-none'
                                        }`}>
                                            {msg.sender !== 'caregiver' && <span className="block text-[9px] font-bold opacity-75 mb-1 uppercase">{msg.sender}</span>}
                                            <p>{msg.text}</p>
                                        </div>
                                    </div>
                               ))}
                           </div>
                           <div className="p-3 border-t border-slate-100 flex items-center space-x-2">
                               <input 
                                 className="flex-1 bg-slate-50 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-teal-100"
                                 placeholder={t('type_message')}
                                 value={chatInput}
                                 onChange={e => setChatInput(e.target.value)}
                               />
                               <button onClick={handleSendMessage} className="bg-teal-600 text-white w-10 h-10 rounded-xl flex items-center justify-center shadow-md">
                                   <i className="fas fa-paper-plane"></i>
                               </button>
                           </div>
                      </div>
                 )}
                 {caregiverTab === 'hospitals' && (
                     <div className="-mx-6 -my-6 animate-in fade-in">
                         <HospitalFinderView 
                             onBack={() => setCaregiverTab('dashboard')} 
                             currentGlucose={selectedPatient?.lastGlucose} 
                             patientName={selectedPatient?.name} 
                             patientPhone={selectedPatient?.phone} 
                         />
                     </div>
                 )}

                 {caregiverTab === 'profile' && (
                     <div className="space-y-6 animate-in fade-in max-w-2xl mx-auto pb-8">
                         {/* Caregiver Profile Card */}
                         <div className="bg-white p-6 rounded-2xl border border-orange-100 shadow-sm text-center relative">
                             <div className="w-20 h-20 rounded-2xl bg-teal-50 text-teal-700 mx-auto mb-3 border-4 border-white shadow-md flex items-center justify-center text-3xl">
                                 <i className="fas fa-hands-holding-child"></i>
                             </div>
                             <h3 className="text-xl font-bold text-slate-800">{doctor.name || 'Caregiver (Mother)'}</h3>
                             <p className="text-xs font-bold text-teal-700 uppercase tracking-widest mt-0.5">{doctor.phone || '+91 98401 11223'}</p>
                             <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
                                 <i className="fas fa-link text-[10px]"></i>
                                 <span>Linked Ward: {patientName} (ABDM-9823)</span>
                             </div>
                         </div>

                         {/* Monitoring Settings */}
                         <div className="bg-white p-6 rounded-2xl border border-orange-100 shadow-sm space-y-4">
                             <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                 <i className="fas fa-bell text-teal-600"></i>
                                 <span>Alert & Notification Preferences</span>
                             </h4>
                             <div className="flex items-center justify-between py-2 border-b border-slate-100">
                                 <div>
                                     <p className="text-xs font-bold text-slate-700">Critical Glucose SOS Alert</p>
                                     <p className="text-[11px] text-slate-400">Push notification & audio alarm if glucose &lt; 70 or &gt; 250 mg/dL</p>
                                 </div>
                                 <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                             </div>
                             <div className="flex items-center justify-between py-2 border-b border-slate-100">
                                 <div>
                                     <p className="text-xs font-bold text-slate-700">Voice Assistant Feedback</p>
                                     <p className="text-[11px] text-slate-400">Audio readout for patient telemetry and vitals</p>
                                 </div>
                                 <button onClick={toggleVoice} className={`w-10 h-6 rounded-full p-0.5 transition-colors ${voiceEnabled ? 'bg-teal-600' : 'bg-slate-200'}`}>
                                     <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${voiceEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                                 </button>
                             </div>
                             <div className="flex items-center justify-between py-2">
                                 <div>
                                     <p className="text-xs font-bold text-slate-700">Interface Language</p>
                                     <p className="text-[11px] text-slate-400">{language === 'en' ? 'English (ஆங்கிலம்)' : 'Tamil (தமிழ்)'}</p>
                                 </div>
                                 <button onClick={toggleLanguage} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">
                                     {language === 'en' ? 'Switch to TA' : 'Switch to EN'}
                                 </button>
                             </div>
                         </div>

                         {/* Account & Logout Card matching Patient portal */}
                         <div className="bg-white p-6 rounded-2xl border border-orange-100 shadow-sm space-y-4">
                             <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                 <i className="fas fa-shield-halved text-teal-600"></i>
                                 <span>Account, Privacy &amp; Session</span>
                             </h4>
                             <div className="grid grid-cols-2 gap-2.5">
                               {onOpenPrivacy && (
                                 <button
                                   type="button"
                                   onClick={onOpenPrivacy}
                                   className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                 >
                                   <i className="fas fa-user-shield text-teal-600"></i>
                                   <span>Privacy Policy</span>
                                 </button>
                               )}
                               {onOpenDisclaimer && (
                                 <button
                                   type="button"
                                   onClick={onOpenDisclaimer}
                                   className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                 >
                                   <i className="fas fa-notes-medical text-rose-600"></i>
                                   <span>Medical Notice</span>
                                 </button>
                               )}
                             </div>
                             <p className="text-xs text-slate-500">
                                 End your caregiver monitoring session safely. You can log in again anytime using your mobile number and OTP.
                             </p>
                             <button 
                                 onClick={onLogout} 
                                 className="w-full bg-red-50 hover:bg-red-100 p-4 rounded-2xl border border-red-200 text-red-600 font-bold text-sm text-center active:scale-98 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                             >
                                 <i className="fas fa-right-from-bracket"></i>
                                 <span>{t('log_out') || 'Log Out'}</span>
                             </button>
                             {onRequestDeleteAccount && (
                               <button
                                 type="button"
                                 onClick={onRequestDeleteAccount}
                                 className="w-full bg-rose-50 hover:bg-rose-100 p-3 rounded-xl border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                               >
                                 <i className="fas fa-trash-can"></i>
                                 <span>Delete Account &amp; Local Data</span>
                               </button>
                             )}
                         </div>
                     </div>
                 )}
             </div>
        </div>
    );
  }

  // ---------------- DOCTOR RENDER LOGIC (Legacy/Existing) ----------------
  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <header className="bg-slate-900 text-white p-6 rounded-b-3xl shadow-lg sticky top-0 z-10 transition-colors">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-3">
             <img src={LOGO_URL} alt="GlyGuard" className="h-12 w-auto object-contain rounded-lg" />
             <div>
               <h1 className="text-2xl font-black text-white">MD Portal</h1>
               <p className="text-xs text-slate-200 opacity-80">Welcome, {doctor.name}</p>
             </div>
          </div>
          <div className="bg-indigo-600/40 text-indigo-100 text-[11px] font-bold px-3 py-1.5 rounded-xl border border-indigo-500/40 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Clinical Hub Active</span>
          </div>
        </div>
        
        {/* Only show stats if not in specific patient view */}
        {!selectedPatient && mainView === 'patients' && (
          <div className="grid grid-cols-3 gap-4 animate-in fade-in duration-500">
            <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/10">
               <p className="text-[10px] uppercase font-bold opacity-70 text-slate-300">Patients</p>
               <p className="text-2xl font-black">{patients.length}</p>
            </div>
            <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/10">
               <p className="text-[10px] uppercase font-bold opacity-70 text-slate-300">Critical</p>
               <p className="text-2xl font-black text-red-400">{patients.filter(p => p.status === 'Critical').length}</p>
            </div>
            <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/10">
               <p className="text-[10px] uppercase font-bold opacity-70 text-slate-300">Reviews</p>
               <p className="text-2xl font-black">8</p>
            </div>
          </div>
        )}

        {/* Community Header Banner - Specialized for Diabetic/Autoimmune */}
        {!selectedPatient && mainView === 'community' && (
           <div className="bg-gradient-to-r from-indigo-500 to-purple-600 -mx-6 -mb-6 px-6 py-4 mt-4">
              <div className="flex items-center space-x-2">
                 <div className="bg-white/20 p-2 rounded-lg"><i className="fas fa-dna text-white"></i></div>
                 <div>
                    <p className="font-bold text-sm">Diabetic & Autoimmune</p>
                    <p className="text-[10px] opacity-80">Specialists Community Network</p>
                 </div>
              </div>
           </div>
        )}

        {/* Hospital Network Header Banner */}
        {!selectedPatient && mainView === 'hospitals' && (
           <div className="bg-gradient-to-r from-red-600 to-rose-700 -mx-6 -mb-6 px-6 py-4 mt-4">
              <div className="flex items-center space-x-2">
                 <div className="bg-white/20 p-2 rounded-lg"><i className="fas fa-hospital text-white"></i></div>
                 <div>
                    <p className="font-bold text-sm">Emergency Hospital & Bed Availability Network</p>
                    <p className="text-[10px] opacity-80">Live Google Maps GPS • ICU Roster • Triage Management</p>
                 </div>
              </div>
           </div>
        )}

        {/* Profile Header Banner */}
        {!selectedPatient && mainView === 'profile' && (
           <div className="bg-gradient-to-r from-slate-800 to-indigo-950 -mx-6 -mb-6 px-6 py-4 mt-4">
              <div className="flex items-center space-x-2">
                 <div className="bg-white/20 p-2 rounded-lg"><i className="fas fa-id-card-clip text-white"></i></div>
                 <div>
                    <p className="font-bold text-sm">Doctor Profile & Clinical Account</p>
                    <p className="text-[10px] opacity-80">Credentials • Specialty • Active Teleconsultation Settings</p>
                 </div>
              </div>
           </div>
        )}
      </header>

      <main className="p-6">
        {!selectedPatient ? (
          <>
            {/* View Switcher for Doctors - Scrollable with Auto-width Chips & Responsive Typography */}
            <div className="flex items-center bg-slate-200/70 p-1.5 rounded-2xl mb-6 shadow-inner overflow-x-auto no-scrollbar gap-1.5">
                <button 
                    onClick={() => setMainView('patients')}
                    className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                    } ${mainView === 'patients' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                    <i className="fas fa-user-injured text-indigo-600"></i>
                    <span>{language === 'ta' ? 'என் நோயாளிகள்' : 'My Patients'}</span>
                </button>
                <button 
                    onClick={() => setMainView('community')}
                    className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                    } ${mainView === 'community' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                    <i className="fas fa-globe-asia text-indigo-600"></i>
                    <span>{language === 'ta' ? 'நிபுணர் மையம்' : 'Specialist Hub'}</span>
                </button>
                <button 
                    onClick={() => setMainView('hospitals')}
                    className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                    } ${mainView === 'hospitals' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                    <i className="fas fa-hospital text-red-500"></i>
                    <span>{language === 'ta' ? 'மருத்துவமனை நெட்வொர்க்' : 'Hospital Network'}</span>
                </button>
                <button 
                    onClick={() => setMainView('profile')}
                    className={`shrink-0 px-3.5 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                    } ${mainView === 'profile' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                    <i className="fas fa-user-gear text-slate-700"></i>
                    <span>{language === 'ta' ? 'சுயவிவரம் & அமைப்புகள்' : 'Profile & Settings'}</span>
                </button>
            </div>

            <div key={mainView} className="animate-tab-slide motion-reduce:animate-none">
            {mainView === 'patients' ? (
                // PATIENT LIST VIEW
                <>
                    <div className="flex justify-between items-end mb-4">
                        <h2 className="text-lg font-bold text-slate-800">Patient List</h2>
                        <div className="bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                            <i className="fas fa-search text-slate-400 text-xs mr-2"></i>
                            <input placeholder="Search ID..." className="text-xs bg-transparent focus:outline-none w-24" />
                        </div>
                    </div>
                    <div className="space-y-4">
                    {patients.length === 0 ? (
                        <div className="text-center py-10 opacity-50">
                            <p>No active patients found.</p>
                            <p className="text-xs">Patient must log in first to generate data.</p>
                        </div>
                    ) : patients.map(p => (
                        <button 
                        key={p.id} 
                        onClick={() => setSelectedPatient(p)}
                        className="w-full bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-all hover:shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 text-left"
                        >
                        <div className="flex items-center space-x-3">
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg border-2 border-white shadow-sm ${p.status === 'Critical' ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600'}`}>
                            {p.name[0]}
                            </div>
                            <div>
                            <h3 className="font-bold text-slate-800">{p.name}</h3>
                            <p className="text-xs text-slate-400">{`Age: ${p.age} • ID: ${p.id.toUpperCase()}`}</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className={`text-xl font-black ${p.lastGlucose > 180 ? 'text-red-500' : 'text-emerald-500'}`}>
                            {p.lastGlucose}
                            </p>
                            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">mg/dL</p>
                        </div>
                        </button>
                    ))}
                    </div>
                </>
            ) : mainView === 'hospitals' ? (
                <div className="-mx-6 -my-6 animate-in fade-in">
                    <HospitalFinderView onBack={() => setMainView('patients')} />
                </div>
            ) : mainView === 'profile' ? (
                <div className="space-y-6 animate-in fade-in max-w-2xl mx-auto pb-8">
                    {/* Clinical Profile Card */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center relative">
                        <div className="w-20 h-20 rounded-2xl bg-indigo-50 text-indigo-700 mx-auto mb-3 border-4 border-white shadow-md flex items-center justify-center text-3xl font-bold">
                            {doctor.name ? doctor.name[0] : 'D'}
                        </div>
                        <h3 className="text-xl font-bold text-slate-800">{doctor.name || 'Dr. Anjali Sharma, MD'}</h3>
                        <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest mt-0.5">Senior Diabetologist & Endocrinologist</p>
                        <p className="text-xs text-slate-500 font-medium mt-1">Apollo Hospital & Diabetes Research Center • Reg ID: MCI-TN-48291</p>
                        <div className="mt-3 flex justify-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                Active on Teleconsultation Duty
                            </span>
                        </div>
                    </div>

                    {/* Doctor Clinical Preferences */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                        <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                            <i className="fas fa-stethoscope text-indigo-600"></i>
                            <span>Clinical Preferences & Telemedicine</span>
                        </h4>
                        <div className="flex items-center justify-between py-2 border-b border-slate-100">
                            <div>
                                <p className="text-xs font-bold text-slate-700">Emergency Patient Escalation</p>
                                <p className="text-[11px] text-slate-400">Direct audio notification for patients in hypertensive or hypoglycemic crisis</p>
                            </div>
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                        </div>
                        <div className="flex items-center justify-between py-2 border-b border-slate-100">
                            <div>
                                <p className="text-xs font-bold text-slate-700">Voice Assistant Feedback</p>
                                <p className="text-[11px] text-slate-400">AI audio readout for laboratory insights and vitals</p>
                            </div>
                            <button onClick={toggleVoice} className={`w-10 h-6 rounded-full p-0.5 transition-colors ${voiceEnabled ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                                <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${voiceEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                            </button>
                        </div>
                        <div className="flex items-center justify-between py-2">
                            <div>
                                <p className="text-xs font-bold text-slate-700">Interface Language</p>
                                <p className="text-[11px] text-slate-400">{language === 'en' ? 'English (ஆங்கிலம்)' : 'தமிழ் (Tamil)'}</p>
                            </div>
                            <button onClick={toggleLanguage} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">
                                {language === 'en' ? 'Switch to TA' : 'Switch to EN'}
                            </button>
                        </div>
                    </div>

                    {/* Account & Session Sign Out matching Patient portal */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                        <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                            <i className="fas fa-arrow-right-from-bracket text-red-500"></i>
                            <span>Account & Session</span>
                        </h4>
                        <div className="grid grid-cols-2 gap-2.5">
                          {onOpenPrivacy && (
                            <button
                              type="button"
                              onClick={onOpenPrivacy}
                              className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <i className="fas fa-user-shield text-indigo-600"></i>
                              <span>Privacy Policy</span>
                            </button>
                          )}
                          {onOpenDisclaimer && (
                            <button
                              type="button"
                              onClick={onOpenDisclaimer}
                              className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <i className="fas fa-notes-medical text-rose-600"></i>
                              <span>Medical Notice</span>
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                            End your physician clinical session safely. All patient records remain securely stored and synchronized.
                        </p>
                        <button 
                            onClick={onLogout} 
                            className="w-full bg-red-50 hover:bg-red-100 p-4 rounded-2xl border border-red-200 text-red-600 font-bold text-sm text-center active:scale-98 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                        >
                            <i className="fas fa-right-from-bracket"></i>
                            <span>{t('log_out') || 'Log Out'}</span>
                        </button>
                        {onRequestDeleteAccount && (
                          <button
                            type="button"
                            onClick={onRequestDeleteAccount}
                            className="w-full bg-rose-50 hover:bg-rose-100 p-3 rounded-xl border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <i className="fas fa-trash-can"></i>
                            <span>Delete Account &amp; Local Data</span>
                          </button>
                        )}
                    </div>
                </div>
            ) : (
                // COMMUNITY FEED VIEW with Tabs
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex bg-slate-200/50 p-1 rounded-xl mb-4 mx-1">
                        <button onClick={() => setCommunitySubTab('feed')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${communitySubTab === 'feed' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}>
                            <i className="fas fa-newspaper mr-2"></i> Feed
                        </button>
                        <button onClick={() => setCommunitySubTab('chat')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${communitySubTab === 'chat' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}>
                            <i className="fas fa-comments mr-2"></i> Doctor Chat
                        </button>
                    </div>

                    {communitySubTab === 'feed' ? (
                        <div className="space-y-6">
                            {/* Create Post */}
                            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold">
                                        {doctor.name ? doctor.name[0] : 'D'}
                                    </div>
                                    <div className="flex-1">
                                        <textarea 
                                            value={newPostContent}
                                            onChange={(e) => setNewPostContent(e.target.value)}
                                            placeholder="Discuss rare cases, share research on Type 1/2 diabetes..." 
                                            className="w-full bg-slate-50 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-100 focus:bg-white transition-colors resize-none h-20"
                                        />
                                        <div className="flex justify-between items-center mt-2">
                                            <div className="flex space-x-2 text-slate-400">
                                                <button className="hover:text-indigo-600"><i className="fas fa-image"></i></button>
                                                <button className="hover:text-indigo-600"><i className="fas fa-link"></i></button>
                                            </div>
                                            <button 
                                                onClick={handleCreatePost}
                                                disabled={!newPostContent.trim()}
                                                className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 hover:bg-indigo-700 transition-colors"
                                            >
                                                Post
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Feed */}
                            <div className="space-y-4">
                                {communityPosts.map(post => (
                                    <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                                        <div className="p-4 flex items-center justify-between">
                                            <div className="flex items-center space-x-3">
                                                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center font-bold">
                                                    {post.avatar}
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-slate-800 text-sm">{post.author}</h4>
                                                    <p className="text-[10px] text-slate-400">{post.specialty} • {post.time}</p>
                                                </div>
                                            </div>
                                            <button className="text-slate-300 hover:text-slate-600"><i className="fas fa-ellipsis-h"></i></button>
                                        </div>
                                        <div className="px-4 pb-2">
                                            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{post.content}</p>
                                        </div>
                                        <div className="px-4 py-3 border-t border-slate-50 flex items-center justify-between mt-2">
                                            <div className="flex space-x-4">
                                                <button className="flex items-center space-x-1 text-xs font-bold text-slate-500 hover:text-red-500 transition-colors">
                                                    <i className="far fa-heart text-lg"></i><span>{post.likes}</span>
                                                </button>
                                                <button className="flex items-center space-x-1 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors">
                                                    <i className="far fa-comment-alt text-lg"></i><span>{post.comments}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        // DOCTOR CHAT INTERFACE
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col h-[600px]">
                            {/* Chat Header */}
                            <div className="p-4 border-b border-slate-100 bg-indigo-50/30 flex justify-between items-center">
                                <div>
                                    <h3 className="font-bold text-slate-800">Specialist Group Chat</h3>
                                    <p className="text-xs text-slate-500">32 Online • Endocrinology</p>
                                </div>
                                <div className="flex -space-x-2">
                                    {[1,2,3].map(i => <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-slate-200"></div>)}
                                </div>
                            </div>
                            
                            {/* Messages */}
                            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/50">
                                {communityChatMessages.map(msg => (
                                    <div key={msg.id} className={`flex flex-col ${msg.sender === (doctor.name || 'Me') ? 'items-end' : 'items-start'}`}>
                                        <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                                            msg.sender === (doctor.name || 'Me') 
                                            ? 'bg-indigo-600 text-white rounded-br-none' 
                                            : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none shadow-sm'
                                        }`}>
                                            {msg.sender !== (doctor.name || 'Me') && (
                                                <span className="block text-[10px] font-bold text-indigo-600 mb-1">{msg.sender}</span>
                                            )}
                                            <p>{msg.text}</p>
                                        </div>
                                        <span className="text-[10px] text-slate-400 mt-1 mx-1">
                                            {new Date(msg.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {/* Input */}
                            <form onSubmit={handleSendCommunityMessage} className="p-3 bg-white border-t border-slate-100 flex items-center space-x-2">
                                <button type="button" className="p-2 text-slate-400 hover:text-indigo-600"><i className="fas fa-paperclip"></i></button>
                                <input 
                                    value={communityChatInput} 
                                    onChange={(e) => setCommunityChatInput(e.target.value)} 
                                    placeholder="Message the group..." 
                                    className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all"
                                />
                                <button type="submit" className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-md hover:bg-indigo-700 transition-colors">
                                    <i className="fas fa-paper-plane"></i>
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            )}
            </div>
          </>
        ) : (
          <div className="animate-in slide-in-from-right duration-300">
            {/* Patient Detail Header */}
            <div className="flex justify-between items-start mb-6">
                <button 
                  onClick={() => { setSelectedPatient(null); setActiveTab('overview'); }}
                  className="flex items-center text-sm font-bold text-slate-500 hover:text-indigo-600 transition-colors focus:outline-none focus:text-indigo-600"
                >
                  <i className="fas fa-arrow-left mr-2"></i> Back
                </button>
               <div className="text-right flex-1">
                  <h2 className="text-xl font-black text-slate-800">{selectedPatient.name}</h2>
                  <div className="flex items-center justify-end space-x-2">
                     <span className={`w-2 h-2 rounded-full ${selectedPatient.status === 'Critical' ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`}></span>
                     <p className="text-xs text-slate-400 font-bold">{selectedPatient.phone}</p>
                  </div>
               </div>
            </div>

            {/* Navigation Tabs - Responsive No-overlap */}
            <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-100 mb-6 overflow-x-auto no-scrollbar gap-1">
                <button 
                    onClick={() => setActiveTab('overview')} 
                    className={`flex-1 min-w-[70px] py-2 font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px]' : 'text-xs'
                    } ${activeTab === 'overview' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    {language === 'ta' ? 'மேலோட்டம்' : 'Overview'}
                </button>
                <button 
                    onClick={() => setActiveTab('history')} 
                    className={`flex-1 min-w-[70px] py-2 font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px]' : 'text-xs'
                    } ${activeTab === 'history' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    {language === 'ta' ? 'பதிவுகள்' : 'Logs'}
                </button>
                <button 
                    onClick={() => setActiveTab('chat')} 
                    className={`flex-1 min-w-[70px] py-2 font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      language === 'ta' ? 'text-[11px]' : 'text-xs'
                    } ${activeTab === 'chat' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    {language === 'ta' ? 'சாட்' : 'Chat'}
                </button>
            </div>
            
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
                <div className="space-y-6 animate-in fade-in">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Avg Glucose</p>
                            <p className="text-2xl font-black text-slate-800">
                                {Math.round(currentHistory.filter((i:any) => i.type==='glucose').reduce((a:number, b:any, _, arr:any[]) => a + b.value/arr.length, 0)) || '--'} 
                                <span className="text-xs font-medium text-slate-400"> mg/dL</span>
                            </p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Est. A1C</p>
                            <p className="text-2xl font-black text-slate-800">6.8 <span className="text-xs font-medium text-slate-400">%</span></p>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                        <h3 className="text-sm font-bold text-slate-800 mb-4">Glucose Trends (Last 20 Readings)</h3>
                        <div className="h-32 flex items-end justify-between space-x-1">
                            {currentHistory.filter((i:any) => i.type === 'glucose').slice(0, 20).reverse().map((g: any, i: number) => (
                            <div key={i} className={`w-full rounded-t-sm relative group transition-all hover:opacity-80 ${g.value > 180 ? 'bg-red-400' : g.value < 70 ? 'bg-amber-400' : 'bg-indigo-400'}`} style={{ height: `${(g.value / 300) * 100}%` }}></div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-white to-indigo-50 p-5 rounded-2xl shadow-sm border border-indigo-100">
                        <div className="flex items-center space-x-2 mb-3">
                            <i className="fas fa-wand-magic-sparkles text-indigo-500"></i>
                            <h3 className="text-sm font-bold text-indigo-900">AI Clinical Insight</h3>
                        </div>
                        <div className="space-y-4">
                            {/* Dynamically render insights if available, else show fallback */}
                            {patientInsights.length > 0 ? (
                                patientInsights.map((insight, i) => {
                                    const key = `${selectedPatient.id}-insight-${i}`;
                                    const feedback = insightFeedback[key];
                                    return (
                                        <div key={i} className="text-sm text-slate-600 leading-relaxed border-b border-indigo-100 pb-3 last:border-0 last:pb-0">
                                            <span className="font-bold text-indigo-700 block mb-1">{insight.title}</span>
                                            <p className="mb-2">{insight.description}</p>
                                            
                                            {/* Doctor Feedback Controls */}
                                            <div className="flex items-center space-x-2">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Rate Insight:</span>
                                                {(['Accurate', 'Needs Review', 'Incorrect'] as const).map(status => (
                                                    <button
                                                        key={status}
                                                        onClick={() => handleInsightFeedback(i, status)}
                                                        className={`text-[9px] px-2 py-1 rounded-md border font-bold transition-all focus:outline-none ${
                                                            feedback === status 
                                                            ? (status === 'Accurate' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 
                                                               status === 'Needs Review' ? 'bg-amber-100 text-amber-700 border-amber-200' : 
                                                               'bg-red-100 text-red-700 border-red-200')
                                                            : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        {status === 'Accurate' && <i className="fas fa-check mr-1"></i>}
                                                        {status === 'Needs Review' && <i className="fas fa-magnifying-glass mr-1"></i>}
                                                        {status === 'Incorrect' && <i className="fas fa-xmark mr-1"></i>}
                                                        {status}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="text-sm text-slate-600 leading-relaxed">
                                    Patient demonstrates <b>Dawn Phenomenon</b> patterns.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* HISTORY TAB */}
            {activeTab === 'history' && (
                <div className="space-y-4 animate-in fade-in">
                    <div className="flex flex-wrap justify-between items-center gap-2 px-1">
                        <h3 className="text-sm font-bold text-slate-800">Unified Logs</h3>
                        <div className="flex flex-wrap gap-1">
                           {['all', 'glucose', 'blood_pressure', 'meal', 'insulin', 'activity'].map(type => (
                             <button
                               key={type}
                               onClick={() => setHistoryFilter(type as any)}
                               className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                                 historyFilter === type
                                   ? 'bg-indigo-600 text-white shadow-md'
                                   : 'bg-white text-slate-500 border border-slate-100 hover:bg-slate-50'
                               }`}
                             >
                               {type === 'all' ? 'All' : type === 'blood_pressure' ? 'BP' : type}
                             </button>
                           ))}
                        </div>
                    </div>
                    <div className="space-y-3">
                        {filteredHistory.map((item: any, idx: number) => (
                            <div key={item.id || idx} className="bg-white p-4 rounded-xl border border-slate-100 flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm ${item.type === 'glucose' ? 'bg-sky-50 text-sky-600' : item.type === 'meal' ? 'bg-emerald-50 text-emerald-600' : item.type === 'insulin' ? 'bg-indigo-50 text-indigo-600' : item.type === 'blood_pressure' ? 'bg-rose-50 text-rose-600' : 'bg-orange-50 text-orange-600'}`}>
                                        <i className={`fas ${item.type === 'glucose' ? 'fa-droplet' : item.type === 'meal' ? 'fa-utensils' : item.type === 'insulin' ? 'fa-syringe' : item.type === 'blood_pressure' ? 'fa-heart-pulse' : 'fa-person-running'}`}></i>
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-700 text-xs capitalize">{item.type === 'glucose' ? 'Glucose Check' : item.type === 'blood_pressure' ? (item.notes || 'Blood Pressure') : item.description || item.name}</p>
                                        <p className="text-[9px] text-slate-400">{new Date(item.timestamp).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'})}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-slate-800">{item.type === 'glucose' ? `${item.value} mg/dL` : item.type === 'meal' ? `${item.carbs}g` : item.type === 'insulin' ? `${item.units}u` : item.type === 'blood_pressure' ? `${item.systolic}/${item.diastolic} mmHg` : `${item.duration}m`}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* CHAT TAB */}
            {activeTab === 'chat' && (
                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden flex flex-col h-[500px] animate-in fade-in">
                    <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/50">
                        {chatMessages.map(msg => (
                            <div key={msg.id} className={`flex ${msg.sender === 'doctor' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${msg.sender === 'doctor' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none shadow-sm'}`}>
                                    <p>{msg.text}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-100 flex items-center space-x-2">
                        <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type a message..." className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-100 focus:outline-none"/>
                        <button type="submit" className="p-2 bg-indigo-600 text-white rounded-xl shadow-md"><i className="fas fa-paper-plane"></i></button>
                    </form>
                </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default DoctorPortal;
import React, { useState, useEffect } from 'react';
import { User, DoctorMessage } from '../types';
import { useAccessibility } from '../src/contexts/AccessibilityContext';
import doctorAvatarImg from '../src/assets/images/doctor_anjali_avatar_1794732756359.jpg';

interface DoctorHubProps {
  user: User;
}

const DoctorHub: React.FC<DoctorHubProps> = ({ user }) => {
  const { t, announce } = useAccessibility();
  const [view, setView] = useState<'main' | 'prescriptions' | 'booking' | 'video_call'>('main');
  const [hubTab, setHubTab] = useState<'overview' | 'logs' | 'chat'>('overview');
  const [sharedLogs, setSharedLogs] = useState<any[]>([]);
  
  // Video Call State
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  
  // Chat State
  const [messages, setMessages] = useState<DoctorMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const fileUrl = URL.createObjectURL(file);
      const newMsg: DoctorMessage = {
          id: Date.now().toString(),
          sender: 'user',
          text: inputText || 'Shared an image',
          imageUrl: fileUrl,
          timestamp: new Date()
      };
      
      const updatedMessages = [...messages, newMsg];
      setMessages(updatedMessages);
      localStorage.setItem('glyguard_chat_history', JSON.stringify(updatedMessages));
      setInputText('');
      announce(t('image_shared') || 'Image sent');
      
      // reset file input
      if (fileInputRef.current) {
          fileInputRef.current.value = '';
      }
  };

  // Booking State
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [upcomingAppointment, setUpcomingAppointment] = useState<any>(null);

  const availableSlots = ['10:00 AM', '11:30 AM', '02:00 PM', '04:30 PM'];

  // Load chats and appointments
  useEffect(() => {
    const loadData = () => {
      // Chat
      const stored = localStorage.getItem('glyguard_chat_history');
      if (stored) {
        setMessages(JSON.parse(stored));
      } else {
        const initialMsg: DoctorMessage = { 
          id: 'init-1', 
          sender: 'doctor', 
          text: `Hello ${user.name}, this is Dr. ${user.doctorName?.split(' ')[1] || 'Sharma'}. Use the microphone button to send me voice updates.`, 
          timestamp: new Date() 
        };
        setMessages([initialMsg]);
        localStorage.setItem('glyguard_chat_history', JSON.stringify([initialMsg]));
      }

      // Appointments - Check for latest valid future appointment
      const appointments = JSON.parse(localStorage.getItem('glyguard_appointments') || '[]');
      if (appointments.length > 0) {
          // Just take the last one for simplicity in this demo
          setUpcomingAppointment(appointments[appointments.length - 1]);
      }
    };

    loadData();
    const interval = setInterval(loadData, 1000); // Poll for updates
    return () => clearInterval(interval);
  }, [user.name, user.doctorName]);

  useEffect(() => {
    if (view === 'video_call' && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [view, stream]);

  useEffect(() => {
    if (hubTab === 'logs') {
        const stored = localStorage.getItem('glyguard_glucose');
        if (stored) {
            // Sort by timestamp descending
            const parsed = JSON.parse(stored);
            parsed.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            setSharedLogs(parsed);
        }
    }
  }, [hubTab]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    const msg: DoctorMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputText,
      timestamp: new Date()
    };
    
    const updatedMessages = [...messages, msg];
    setMessages(updatedMessages);
    localStorage.setItem('glyguard_chat_history', JSON.stringify(updatedMessages));
    setInputText('');
    announce("Message sent.");
  };

  const confirmBooking = () => {
      if (!selectedSlot || !selectedDate) return;
      announce(t('appointment_confirmed'));
      
      const appointment = { date: selectedDate, slot: selectedSlot, doctor: user.doctorName };
      const existing = JSON.parse(localStorage.getItem('glyguard_appointments') || '[]');
      localStorage.setItem('glyguard_appointments', JSON.stringify([...existing, appointment]));

      setBookingConfirmed(true);
      setTimeout(() => {
          setView('main');
          setBookingConfirmed(false);
          setSelectedDate('');
          setSelectedSlot('');
      }, 3000);
  };

  const handleShareVitals = () => {
      announce(t('sending'));
      
      try {
          const g = JSON.parse(localStorage.getItem('glyguard_glucose') || '[]');
          const lastG = g.length > 0 ? g[g.length - 1].value + ' mg/dL' : 'N/A';
          const avgG = g.length > 0 ? Math.round(g.reduce((a:any, b:any) => a + b.value, 0) / g.length) + ' mg/dL' : 'N/A';
          
          const reportText = `📋 VITALS REPORT\nLast Glucose: ${lastG}\nAvg (24h): ${avgG}\nTime: ${new Date().toLocaleTimeString()}`;

          setTimeout(() => {
              announce(t('vitals_shared'));
              const msg: DoctorMessage = {
                  id: Date.now().toString(),
                  sender: 'user',
                  text: reportText,
                  timestamp: new Date()
              };
              const updated = [...messages, msg];
              setMessages(updated);
              localStorage.setItem('glyguard_chat_history', JSON.stringify(updated));
          }, 1000);
      } catch (e) {
          console.error(e);
      }
  };

  const handleStartVideoCall = async () => {
      announce("Requesting camera and microphone permissions for video call");
      try {
          const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          setStream(mediaStream);
          setIsVideoMuted(false);
          setIsAudioMuted(false);
          setView('video_call');
      } catch (err) {
          console.error("Error accessing media devices.", err);
          alert(t('video_call_permission_denied') || "Please allow camera and microphone access to join the video call.");
      }
  };

  const endVideoCall = () => {
      if (stream) {
          stream.getTracks().forEach(track => track.stop());
          setStream(null);
      }
      setView('main');
  };

  const toggleVideo = () => {
      if (stream) {
          stream.getVideoTracks().forEach(track => {
              track.enabled = !track.enabled;
          });
          setIsVideoMuted(!isVideoMuted);
      }
  };

  const toggleAudio = () => {
      if (stream) {
          stream.getAudioTracks().forEach(track => {
              track.enabled = !track.enabled;
          });
          setIsAudioMuted(!isAudioMuted);
      }
  };

  if (view === 'prescriptions') {
      return (
          <div className="flex flex-col bg-white rounded-2xl animate-in slide-in-from-right border border-slate-200 shadow-sm mb-24">
              <div className="p-4 border-b border-slate-200 flex items-center space-x-3">
                  <button onClick={() => setView('main')} className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200">
                      <i className="fas fa-arrow-left"></i>
                  </button>
                  <h2 className="font-bold text-base text-slate-800">{t('my_prescriptions')}</h2>
              </div>
              <div className="p-4 space-y-4 overflow-y-auto">
                  <div className="bg-primary-light/30 p-5 rounded-3xl border border-primary-light">
                      <div className="flex justify-between items-start mb-2">
                          <h3 className="font-bold text-primary-dark text-base">Metformin HCl</h3>
                          <span className="bg-white text-primary text-base font-bold px-3 py-1 rounded-full shadow-sm">500mg</span>
                      </div>
                      <p className="text-base font-semibold text-primary mb-3"><i className="fas fa-clock mr-1"></i> Twice daily after meals</p>
                      <div className="flex space-x-2 text-base font-bold text-primary-light uppercase font-bold">
                          <span className="bg-white px-3 py-1 rounded-lg">Morning</span>
                          <span className="bg-white px-3 py-1 rounded-lg">Night</span>
                      </div>
                  </div>
                  <div className="bg-secondary-light/40 p-5 rounded-3xl border border-secondary-light">
                      <div className="flex justify-between items-start mb-2">
                          <h3 className="font-bold text-secondary-dark text-base">Lantus (Insulin)</h3>
                          <span className="bg-white text-secondary text-base font-bold px-3 py-1 rounded-full shadow-sm">12 Units</span>
                      </div>
                      <p className="text-base font-semibold text-secondary-dark mb-3"><i className="fas fa-moon mr-1"></i> Before bed</p>
                      <div className="flex space-x-2 text-base font-bold text-secondary uppercase font-bold">
                          <span className="bg-white px-3 py-1 rounded-lg">Night</span>
                      </div>
                  </div>
              </div>
          </div>
      );
  }

  if (view === 'booking') {
      return (
          <div className="flex flex-col bg-white rounded-2xl animate-in slide-in-from-right border border-slate-200 shadow-sm mb-24">
             <div className="p-4 border-b border-slate-200 flex items-center space-x-3">
                  <button onClick={() => setView('main')} className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200">
                      <i className="fas fa-arrow-left"></i>
                  </button>
                  <h2 className="font-bold text-base text-slate-800">{t('book_appointment')}</h2>
              </div>
              
              {!bookingConfirmed ? (
                  <div className="p-6 space-y-6">
                      <div>
                          <label htmlFor="booking-date" className="text-base font-bold text-slate-800 uppercase tracking-wider block mb-2">{t('select_date')}</label>
                          <input 
                            id="booking-date"
                            type="date" 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                            onChange={(e) => setSelectedDate(e.target.value)}
                          />
                      </div>
                      <div>
                          <span id="slots-label" className="text-base font-bold text-slate-800 uppercase tracking-wider block mb-2">{t('available_slots')}</span>
                          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby="slots-label">
                              {availableSlots.map(slot => (
                                  <button 
                                    key={slot}
                                    role="radio"
                                    aria-checked={selectedSlot === slot}
                                    onClick={() => setSelectedSlot(slot)}
                                    className={`py-4 rounded-xl font-bold text-lg border border-slate-200 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary ${selectedSlot === slot ? 'border-primary bg-primary-light text-primary-dark' : 'border-slate-200 text-slate-800 hover:border-primary-light'}`}
                                  >
                                      {slot}
                                  </button>
                              ))}
                          </div>
                      </div>
                      <button 
                        onClick={confirmBooking}
                        disabled={!selectedDate || !selectedSlot}
                        className="w-full bg-primary text-white py-4 rounded-xl font-semibold text-lg shadow-lg shadow-primary-light disabled:opacity-100 disabled:shadow-none active:scale-[0.98] transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                      >
                          {t('confirm_booking')}
                      </button>
                  </div>
              ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-in zoom-in">
                      <div className="w-20 h-20 bg-secondary-light rounded-full flex items-center justify-center text-secondary mb-6">
                          <i className="fas fa-check text-4xl"></i>
                      </div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2">{t('confirmed')}</h3>
                      <p className="text-slate-800 mb-8">{t('booking_success_msg')}<br/><strong className="text-slate-800">{selectedDate} at {selectedSlot}</strong></p>
                      <button onClick={() => setView('main')} className="bg-slate-100 text-slate-800 px-6 py-2 rounded-xl font-bold hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300">{t('back_to_hub')}</button>
                  </div>
              )}
          </div>
      );
  }

  if (view === 'video_call') {
      return (
          <div className="h-[60vh] flex flex-col bg-slate-900 rounded-2xl overflow-hidden relative animate-in slide-in-from-bottom border border-slate-800 shadow-xl mb-24">
              {/* Remote Mock View */}
              <div className="flex-1 relative flex items-center justify-center bg-slate-800">
                   <div className="text-white flex flex-col items-center">
                       <div className="w-24 h-24 rounded-full bg-slate-700 flex items-center justify-center mb-4 overflow-hidden border-2 border-slate-600 shadow-lg">
                           <img
                             src={doctorAvatarImg}
                             alt={user.doctorName || 'Doctor avatar'}
                             referrerPolicy="no-referrer"
                             onError={(e) => {
                               (e.currentTarget as HTMLImageElement).style.display = 'none';
                             }}
                             className="w-full h-full object-cover"
                           />
                       </div>
                       <p className="font-extrabold text-xl text-white">{t('waiting_for_doctor') || "Waiting for Doctor..."}</p>
                   </div>
              </div>
              
              {/* Local Video Stream (PiP) */}
              <div className="absolute top-4 right-4 w-28 h-40 bg-slate-800 rounded-xl overflow-hidden border border-slate-200 shadow-2xl z-10">
                 {isVideoMuted ? (
                     <div className="w-full h-full flex items-center justify-center bg-slate-800 text-white">
                         <i className="fas fa-video-slash text-2xl"></i>
                     </div>
                 ) : (
                     <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
                 )}
              </div>

              {/* Controls */}
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent flex justify-center space-x-6 z-20">
                  <button onClick={toggleAudio} className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${isAudioMuted ? 'bg-danger text-white' : 'bg-slate-700/80 text-white hover:bg-slate-600'}`}>
                      <i className={`fas ${isAudioMuted ? 'fa-microphone-slash' : 'fa-microphone'}`}></i>
                  </button>
                  <button onClick={endVideoCall} className="w-16 h-16 rounded-full bg-danger animate-pulse flex items-center justify-center text-white shadow-xl shadow-danger/30 hover:bg-danger-dark transition-all">
                      <i className="fas fa-phone-slash text-2xl"></i>
                  </button>
                  <button onClick={toggleVideo} className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${isVideoMuted ? 'bg-danger text-white' : 'bg-slate-700/80 text-white hover:bg-slate-600'}`}>
                      <i className={`fas ${isVideoMuted ? 'fa-video-slash' : 'fa-video'}`}></i>
                  </button>
              </div>
          </div>
      );
  }

  return (
    <div className="flex flex-col h-full mb-28 space-y-4">
      {/* Doctor Hub Header Pill Navigation */}
      <div className="bg-slate-900 rounded-2xl p-3 shadow-md z-10">
          <div className="flex bg-slate-800/80 p-1 rounded-xl w-full max-w-sm mx-auto shadow-inner border border-slate-700">
            <button 
                onClick={() => setHubTab('overview')} 
                className={`flex-1 py-2 font-bold text-sm rounded-lg transition-all ${hubTab === 'overview' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-300 hover:text-white'}`}
            >
                {t('overview') || 'Overview'}
            </button>
            <button 
                onClick={() => setHubTab('logs')} 
                className={`flex-1 py-2 font-bold text-sm rounded-lg transition-all ${hubTab === 'logs' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-300 hover:text-white'}`}
            >
                {t('logs') || 'Logs'}
            </button>
            <button 
                onClick={() => setHubTab('chat')} 
                className={`flex-1 py-2 font-bold text-sm rounded-lg transition-all relative ${hubTab === 'chat' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-300 hover:text-white'}`}
            >
                {t('chat') || 'Chat'}
                {messages.length > 0 && hubTab !== 'chat' && <span className="absolute top-1 right-2 w-2 h-2 bg-danger rounded-full border border-slate-800"></span>}
            </button>
          </div>
      </div>

      <div className="flex-1 space-y-4">
          
      {hubTab === 'overview' && (
      <>
      {/* Doctor Header Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-md">
        <div className="flex flex-col gap-4 mb-5">
            <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-[1.25rem] bg-indigo-50 flex items-center justify-center border border-indigo-100 shadow-sm relative overflow-hidden shrink-0">
                    <img
                      src={doctorAvatarImg}
                      alt={user.doctorName || 'Doctor'}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-secondary border-2 border-white rounded-full"></span>
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="font-extrabold text-slate-900 text-lg mb-1 leading-tight break-words">{user.doctorName || 'Dr. Assigned'}</h3>
                    <p className="text-sm font-bold text-slate-600 uppercase tracking-wider leading-tight">{t('doctor_hub')}</p>
                </div>
            </div>
            
            <div className="flex items-center justify-between gap-3 w-full">
                <button 
                    onClick={handleStartVideoCall}
                    className="bg-emerald-500 flex-1 text-white py-3 rounded-xl flex items-center justify-center shadow-md active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 hover:bg-emerald-600 gap-2"
                >
                    <i className="fas fa-video text-lg"></i>
                    <span className="font-bold text-sm tracking-wide">{t('video_call') || 'Video Call'}</span>
                </button>
                <button 
                    onClick={() => setView('booking')}
                    className="bg-sky-500 flex-1 text-white py-3 rounded-xl flex items-center justify-center shadow-md active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-sky-500 hover:bg-sky-600 gap-2"
                >
                    <i className="fas fa-calendar-plus text-lg"></i>
                    <span className="font-bold text-sm tracking-wide">{t('book_appointment') || 'Book'}</span>
                </button>
            </div>
        </div>

        {/* Appointment Card (Active) */}
        <div className="bg-sky-50 p-4 rounded-xl border border-sky-100 flex flex-col gap-3">
             <div className="flex-1">
                 <p className="text-sm uppercase font-bold text-sky-700 mb-1 leading-tight">{t('upcoming')}</p>
                 <p className="text-lg font-bold text-sky-800 leading-tight break-words">
                    {upcomingAppointment ? `${upcomingAppointment.date}, ${upcomingAppointment.slot}` : 'Today, 5:00 PM'}
                 </p>
             </div>
             <button 
                onClick={handleStartVideoCall}
                className="bg-sky-500 hover:bg-sky-600 w-full text-white py-3 rounded-xl text-base font-bold shadow-md shadow-sky-500/30 flex items-center justify-center hover:scale-[1.02] transition-all focus:outline-none focus:ring-2 focus:ring-sky-500 gap-2"
             >
                 <i className="fas fa-video"></i> {t('join_call')}
             </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 shrink-0">
        <button 
            onClick={() => setView('prescriptions')}
            className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm hover:-translate-y-1 hover:border-primary transition-all text-left active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary h-full"
        >
           <div className="w-10 h-10 rounded-[1rem] bg-accent-light text-accent flex items-center justify-center mb-3">
             <i className="fas fa-clipboard-list text-lg"></i>
           </div>
           <p className="text-base font-bold text-slate-800 leading-tight">{t('prescriptions')}</p>
        </button>
        <button 
            onClick={() => {
                handleShareVitals();
                setHubTab('chat');
            }}
            className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm hover:-translate-y-1 hover:border-primary transition-all text-left active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary h-full"
        >
           <div className="w-10 h-10 rounded-[1rem] bg-primary-light text-primary flex items-center justify-center mb-3">
             <i className="fas fa-heart-pulse text-lg"></i>
           </div>
           <p className="text-base font-bold text-slate-800 leading-tight">{t('share_vitals')}</p>
        </button>
      </div>
      </>
      )}

      {hubTab === 'logs' && (
      <div className="space-y-4 animate-in slide-in-from-right duration-300">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-bold text-slate-800 text-lg">Recent Vitals</h3>
            <span className="bg-secondary-light text-secondary-dark text-sm font-bold px-3 py-1 rounded-full">Shared</span>
          </div>
          {sharedLogs.length === 0 ? (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center">
                  <i className="fas fa-file-medical text-4xl text-slate-300 mb-3"></i>
                  <p className="text-slate-500 font-bold">No recent logs recorded.</p>
              </div>
          ) : (
              sharedLogs.slice(0, 10).map((log, index) => (
                  <div key={index} className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                         <div className={`w-10 h-10 rounded-full flex items-center justify-center ${log.value > 140 ? 'bg-danger-light text-danger' : log.value < 70 ? 'bg-warning-light text-warning-dark' : 'bg-secondary-light text-secondary'}`}>
                             <i className="fas fa-tint"></i>
                         </div>
                         <div>
                             <p className="font-bold text-slate-800 text-base">{log.value} mg/dL</p>
                             <p className="text-sm font-bold text-slate-500">{new Date(log.timestamp).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'})}</p>
                         </div>
                      </div>
                      <div className="text-right">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">{log.type}</span>
                          {(log.value > 140 || log.value < 70) && <i className="fas fa-triangle-exclamation text-warning text-sm mt-1"></i>}
                      </div>
                  </div>
              ))
          )}
      </div>
      )}

      {hubTab === 'chat' && (
      <div className="flex flex-col h-[60vh] animate-in slide-in-from-right duration-300">
          {/* Chat Area */}
          <div 
            className="flex-1 bg-white rounded-3xl border border-slate-200 p-5 overflow-y-auto space-y-4 relative shadow-inner mb-4"
            role="log"
            aria-live="polite"
            aria-label="Chat history"
          >
             <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-slate-100 to-transparent h-4 pointer-events-none"></div>
             {messages.map(msg => (
               <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                 <div className={`max-w-[85%] p-3.5 rounded-2xl text-base shadow-sm flex flex-col ${
                     msg.sender === 'user' ? 'bg-primary text-white rounded-br-none' : 
                     msg.sender === 'caregiver' ? 'bg-secondary-light text-secondary-dark rounded-bl-none' :
                     'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-none'
                 }`}>
                   {msg.sender === 'caregiver' && <span className="text-sm font-bold text-secondary-dark mb-1 uppercase tracking-wide">Caregiver</span>}
                   {msg.sender === 'doctor' && <span className="text-sm font-bold text-primary mb-1 uppercase tracking-wide">Dr. Assigned</span>}
                   {msg.imageUrl && (
                       <img src={msg.imageUrl} alt="attached media" className="max-w-full h-auto rounded-lg mb-2 object-cover border border-white/20 max-h-48" />
                   )}
                   <pre className="whitespace-pre-wrap font-sans text-base">{msg.text}</pre>
                   <p className={`text-xs mt-1.5 text-right font-bold ${msg.sender === 'user' ? 'text-primary-light' : 'text-slate-400'}`}>
                     {new Date(msg.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                   </p>
                 </div>
               </div>
             ))}
          </div>

          {/* Input Area */}
          <div className="shrink-0 bg-white p-2 rounded-2xl border border-slate-200 flex items-center space-x-2 shadow-sm">
            <button 
               onClick={() => fileInputRef.current?.click()}
               aria-label="Upload photo"
               className="text-slate-400 w-10 h-10 rounded-xl flex items-center justify-center hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-200"
            >
               <i className="fas fa-camera text-xl"></i>
            </button>
            <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
            <input 
              type="text" 
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={t('type_message')}
              aria-label={t('type_message')}
              className="flex-1 bg-transparent px-3 py-2 text-base focus:outline-none"
              onKeyDown={e => e.key === 'Enter' && handleSend()}
            />
            <button 
              onClick={handleSend}
              aria-label="Send message"
              className="bg-primary text-white w-10 h-10 rounded-xl flex items-center justify-center shadow-md active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all"
            >
              <i className="fas fa-paper-plane"></i>
            </button>
          </div>
      </div>
      )}
      
      </div>
    </div>
  );
};

export default DoctorHub;
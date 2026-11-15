import React, { useMemo } from 'react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Area, ComposedChart, Line, Legend
} from 'recharts';
import { GlucoseReading, HealthInsight, PredictionPoint, WatchTelemetryPacket } from '../types';
import { COLORS } from '../constants';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

interface DashboardProps {
  readings: GlucoseReading[];
  predictions: PredictionPoint[];
  insights: HealthInsight[];
  recentEvents: any[]; // Using any[] for the unified timeline event type
  onNavigate: (tab: any) => void;
  btConnected?: boolean;
  btDeviceName?: string | null;
  btAutoLogEnabled?: boolean;
  watchTelemetry?: WatchTelemetryPacket | null;
  watchLogCount?: number;
  onToggleWatchAutoLog?: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  readings,
  predictions,
  insights,
  recentEvents,
  onNavigate,
  btConnected = false,
  btDeviceName,
  btAutoLogEnabled = true,
  watchTelemetry,
  watchLogCount = 0,
  onToggleWatchAutoLog
}) => {
  const { t, language } = useAccessibility();
  const lastReading = readings[readings.length - 1];
  
  const combinedData = useMemo(() => {
    // Process Historical Data
    const historical = (readings || []).slice(-12).map(r => ({
      time: new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actual: r.value,
      predicted: null,
      confidence: null as number[] | null
    }));
    
    // Add a bridge point to connect actual line to prediction line seamlessly
    if (historical.length > 0 && predictions.length > 0) {
      const last = historical[historical.length - 1];
      last.predicted = last.actual;
      // Start confidence interval with 0 deviation at the current moment
      last.confidence = [last.actual, last.actual];
    }

    // Process Prediction Data
    const future = (predictions || []).map((p, i) => {
       // Create a widening confidence interval to represent uncertainty over time
       const uncertainty = 15 + (i * 8); // Starts at +/-15, widens by 8 each step
       return {
        time: new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actual: null,
        predicted: p.value,
        confidence: [p.value - uncertainty, p.value + uncertainty]
       };
    });

    return [...historical, ...future];
  }, [readings, predictions]);

  const riskScore = useMemo(() => {
    const val = lastReading?.value || 100;
    if (val < 70 || val > 250) return { score: 'Critical', color: 'text-red-600', bg: 'bg-red-50' };
    if (val < 90 || val > 180) return { score: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-50' };
    return { score: 'Optimal', color: 'text-emerald-600', bg: 'bg-emerald-50' };
  }, [lastReading]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      {/* Live Smartwatch Real-Time Stream Card (shown only when connected) */}
      {btConnected && (
        <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-lg border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${btAutoLogEnabled ? 'bg-sky-500/20 text-sky-400' : 'bg-amber-500/20 text-amber-400'}`}>
                <i className={`fas fa-watch-smart text-base ${btAutoLogEnabled ? 'animate-pulse' : ''}`}></i>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{btDeviceName || 'Smartwatch'}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    btAutoLogEnabled ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {language === 'ta'
                      ? (btAutoLogEnabled ? 'ஆட்டோ லாக் ON' : 'நிறுத்தப்பட்டது')
                      : (btAutoLogEnabled ? 'Auto-Log Live' : 'Paused')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {language === 'ta'
                    ? `ரியல்-டைம் பதிவுகள்: ${watchLogCount} • கடைசி ஒத்திசைவு: ${watchTelemetry?.timestamp ? new Date(watchTelemetry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--'}`
                    : `${watchLogCount} auto-logged · Last sync: ${watchTelemetry?.timestamp ? new Date(watchTelemetry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--'}`}
                </p>
              </div>
            </div>
            {onToggleWatchAutoLog && (
              <button
                type="button"
                onClick={onToggleWatchAutoLog}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                  btAutoLogEnabled
                    ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                }`}
              >
                <i className={`fas ${btAutoLogEnabled ? 'fa-pause' : 'fa-play'} mr-1.5`}></i>
                {language === 'ta'
                  ? (btAutoLogEnabled ? 'இடைநிறுத்து' : 'தொடர்')
                  : (btAutoLogEnabled ? 'Pause Auto-Log' : 'Resume Auto-Log')}
              </button>
            )}
          </div>

          {watchTelemetry && (
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center">
              <div className="bg-slate-800/60 rounded-xl py-2 px-1">
                <p className="text-[9px] text-slate-400 uppercase font-bold">Pulse</p>
                <p className="text-xs sm:text-sm font-black text-rose-400">{watchTelemetry.heartRate ?? '--'} <span className="text-[9px] font-normal text-slate-400">bpm</span></p>
              </div>
              <div className="bg-slate-800/60 rounded-xl py-2 px-1">
                <p className="text-[9px] text-slate-400 uppercase font-bold">BP</p>
                <p className="text-xs sm:text-sm font-black text-sky-400">
                  {watchTelemetry.systolicBP && watchTelemetry.diastolicBP
                    ? `${watchTelemetry.systolicBP}/${watchTelemetry.diastolicBP}`
                    : '--/--'}
                </p>
              </div>
              <div className="bg-slate-800/60 rounded-xl py-2 px-1">
                <p className="text-[9px] text-slate-400 uppercase font-bold">SpO2</p>
                <p className="text-xs sm:text-sm font-black text-emerald-400">{watchTelemetry.spo2 ?? '--'}%</p>
              </div>
              <div className="bg-slate-800/60 rounded-xl py-2 px-1">
                <p className="text-[9px] text-slate-400 uppercase font-bold">Steps</p>
                <p className="text-xs sm:text-sm font-black text-amber-400">{watchTelemetry.steps ?? '--'}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Risk Scoring & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between ${riskScore.bg}`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('risk_level')}</p>
            <h3 className={`text-2xl font-black ${riskScore.color}`}>{riskScore.score}</h3>
          </div>
          <div className="h-12 w-12 rounded-full border-4 border-white flex items-center justify-center bg-white shadow-sm">
             <i className={`fas fa-shield-heart ${riskScore.color}`}></i>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('current_glucose')}</p>
          <div className="flex items-baseline space-x-1 mt-1">
            <h2 className="text-3xl font-bold text-sky-600">{lastReading?.value || '--'}</h2>
            <span className="text-xs text-slate-400">mg/dL</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('time_in_range')}</p>
          <div className="flex items-baseline space-x-1 mt-1">
            <h2 className="text-3xl font-bold text-emerald-600">88%</h2>
            <span className="text-xs text-slate-400">Target &gt; 70%</span>
          </div>
        </div>
      </div>

      {/* Main Prediction Chart */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="font-bold text-slate-800">{t('trends_forecast')}</h3>
            <p className="text-xs text-slate-400">{t('solid_dashed')}</p>
          </div>
          <div className="flex items-center space-x-2 text-[10px] font-bold">
            <div className="flex items-center text-slate-500">
                <span className="w-3 h-3 rounded-full bg-violet-500 opacity-20 mr-1"></span>
                {t('ai_confidence')}
            </div>
          </div>
        </div>
        <div className="h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height={288} minWidth={0} initialDimension={{ width: 520, height: 288 }}>
            <ComposedChart data={combinedData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="time" fontSize={10} tickMargin={10} minTickGap={20} />
              <YAxis domain={[40, 300]} fontSize={10} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                labelStyle={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b' }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              <ReferenceLine y={180} stroke={COLORS.danger} strokeDasharray="3 3" label={{ position: 'right', value: t('high'), fill: COLORS.danger, fontSize: 10 }} />
              <ReferenceLine y={70} stroke={COLORS.warning} strokeDasharray="3 3" label={{ position: 'right', value: t('low'), fill: COLORS.warning, fontSize: 10 }} />
              
              {/* Confidence Interval - Rendered behind lines */}
              <Area
                name={t('ai_confidence')}
                type="monotone"
                dataKey="confidence"
                stroke="none"
                fill="#8b5cf6"
                fillOpacity={0.15}
                isAnimationActive={false}
              />

              <Area 
                name={t('actual_glucose')}
                type="monotone" 
                dataKey="actual" 
                stroke={COLORS.primary} 
                strokeWidth={3}
                fillOpacity={0.1} 
                fill={COLORS.primary} 
                animationDuration={1000}
              />
              <Line 
                name={t('ai_forecast')}
                type="monotone" 
                dataKey="predicted" 
                stroke="#8b5cf6" // Violet for Prediction
                strokeWidth={3}
                strokeDasharray="5 5"
                dot={{ stroke: '#8b5cf6', strokeWidth: 2, r: 4, fill: 'white' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* AI Insights Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insights.map((insight, idx) => (
          <div 
            key={idx} 
            className={`p-4 rounded-xl border transition-all hover:shadow-md ${
              insight.severity === 'high' ? 'bg-red-50 border-red-100' : 
              insight.severity === 'medium' ? 'bg-amber-50 border-amber-100' : 'bg-white border-slate-100'
            }`}
          >
            <div className="flex items-start space-x-3">
              <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                insight.severity === 'high' ? 'bg-red-500 animate-pulse' : 
                insight.severity === 'medium' ? 'bg-amber-500' : 'bg-sky-500'
              }`} />
              <div>
                <h4 className="text-sm font-bold text-slate-800">{insight.title}</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{insight.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Doctor Chat Quick Access */}
      <div onClick={() => onNavigate('doctor')} className="bg-gradient-to-r from-indigo-500 to-purple-600 p-4 rounded-2xl shadow-md text-white flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform">
        <div className="flex items-center space-x-3">
          <div className="bg-white/20 p-2 rounded-xl">
            <i className="fas fa-user-doctor text-xl"></i>
          </div>
          <div>
            <h3 className="font-bold text-lg">{t('chat_doctor')}</h3>
            <p className="text-xs text-indigo-100 opacity-90">{t('visit_doctor')}</p>
          </div>
        </div>
        <div className="bg-white text-indigo-600 w-8 h-8 rounded-full flex items-center justify-center shadow-sm">
          <i className="fas fa-arrow-right"></i>
        </div>
      </div>

      {/* Emergency Hospital Locator Quick Banner */}
      <div 
        onClick={() => onNavigate('hospitals')}
        className="bg-gradient-to-r from-red-600 to-rose-600 p-4 rounded-2xl shadow-md text-white flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform hover:shadow-lg"
      >
        <div className="flex items-center space-x-3">
          <div className="bg-white/20 p-2 rounded-xl">
            <i className="fas fa-hospital text-xl"></i>
          </div>
          <div>
            <h3 className="font-bold text-base flex items-center gap-2">
              <span>{t('hospital_map')}</span>
              <span className="bg-white/20 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">Google Maps</span>
            </h3>
            <p className="text-xs text-red-100 opacity-90">Live GPS tracking • ICU beds • 1-Tap Auto / Ambulance dispatch</p>
          </div>
        </div>
        <div className="bg-white text-red-600 w-8 h-8 rounded-full flex items-center justify-center shadow-sm">
          <i className="fas fa-arrow-right"></i>
        </div>
      </div>

      {/* Recent Activity Mini-List */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800">{t('recent_activity')}</h3>
          <button onClick={() => onNavigate('logs')} className="text-[10px] bg-slate-100 px-2 py-1 rounded-lg text-slate-500 font-bold hover:bg-slate-200 transition-colors">{t('view_all') || 'View All'}</button>
        </div>
        <div className="space-y-3">
           {recentEvents.slice(0, 5).map(event => (
               <div key={event.id} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg transition-colors">
                 <div className="flex items-center space-x-3">
                   <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs ${
                     event.eventType === 'glucose' ? 'bg-sky-100 text-sky-600' :
                     event.eventType === 'meal' ? 'bg-emerald-100 text-emerald-600' : 
                     event.eventType === 'blood_pressure' ? 'bg-rose-100 text-rose-600' :
                     event.eventType === 'activity' ? 'bg-orange-100 text-orange-600' : 'bg-indigo-100 text-indigo-600'
                   }`}>
                     <i className={`fas ${
                       event.eventType === 'glucose' ? 'fa-droplet' :
                       event.eventType === 'meal' ? 'fa-utensils' : 
                       event.eventType === 'blood_pressure' ? 'fa-heart-pulse' :
                       event.eventType === 'activity' ? 'fa-person-running' : 'fa-pills'
                     }`}></i>
                   </div>
                   <div>
                     <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                       <span>
                         {event.eventType === 'glucose' ? `${event.value} mg/dL` :
                          event.eventType === 'blood_pressure' ? `${event.systolic}/${event.diastolic} mmHg` :
                          event.eventType === 'meal' ? event.description :
                          event.eventType === 'activity' ? event.description : event.name}
                       </span>
                       {event.type === 'Bluetooth' && (
                         <span className="text-[9px] font-bold bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded-full">Watch</span>
                       )}
                     </p>
                     <p className="text-[9px] text-slate-400">{new Date(event.timestamp).toLocaleTimeString()}</p>
                   </div>
                 </div>
                 <span className="text-[9px] font-bold text-slate-400 uppercase">
                   {event.eventType === 'blood_pressure' ? 'BP' : event.eventType}
                 </span>
               </div>
           ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
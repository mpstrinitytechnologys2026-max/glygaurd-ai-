import React, { useState } from 'react';
import { InsulinLog } from '../types';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

interface MedicationTrackerProps {
  logs: InsulinLog[];
  onAddLog: (log: InsulinLog) => void;
}

const MedicationTracker: React.FC<MedicationTrackerProps> = ({ logs, onAddLog }) => {
  const { t } = useAccessibility();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [units, setUnits] = useState('');
  const [type, setType] = useState<'Rapid' | 'Long-acting' | 'Pill'>('Rapid');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !units) return;
    
    const newLog: InsulinLog = {
      id: Date.now().toString(),
      name,
      units: parseFloat(units),
      type,
      timestamp: new Date()
    };
    
    onAddLog(newLog);
    setIsAdding(false);
    setName('');
    setUnits('');
    setType('Rapid');
  };

  return (
    <div className="space-y-4">
      {/* Reminder Card */}
      <div className="bg-slate-900 p-6 rounded-3xl text-white border border-slate-200 shadow-sm shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full translate-x-1/3 -translate-y-1/3 blur-xl"></div>
        <h3 className="text-lg font-semibold mb-1 relative z-10 text-white">{t('med_reminder')}</h3>
        <p className="text-white font-bold text-base mb-4 relative z-10">{t('next_dose')}: Lantus at 10:00 PM</p>
        <button className="bg-white text-slate-800 border border-slate-200 shadow-sm hover:bg-slate-200 px-6 py-3 rounded-2xl font-semibold text-lg relative z-10 shadow-sm active:scale-95 transition-all">
          {t('take_now')}
        </button>
      </div>

      {/* Recent Doses List */}
      <div className="space-y-3">
        <h4 className="font-semibold text-lg text-slate-800 px-1 border-b border-slate-200 pb-2">{t('recent_doses')}</h4>
        {logs.length === 0 ? (
           <p className="text-slate-800 font-semibold text-center py-6 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm border-dashed border-slate-300">No logs today</p>
        ) : logs.map(log => (
          <div key={log.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-4">
              <div className={`w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center text-xl ${
                  log.type === 'Pill' ? 'bg-slate-200 text-slate-800' : 'bg-slate-900 text-white shadow-md'
              }`}>
                <i className={`fas ${log.type === 'Pill' ? 'fa-tablets' : 'fa-syringe'}`}></i>
              </div>
              <div>
                <p className="font-bold text-slate-800 text-xl">{log.name}</p>
                <p className="text-base font-bold text-slate-800 mt-0.5">{log.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
              </div>
            </div>
            <div className="text-right bg-slate-100 px-4 py-2 rounded-xl border border-slate-200">
              <span className="text-3xl font-bold text-slate-800">{log.units}</span>
              <span className="text-base font-bold text-slate-800 ml-1 uppercase">{log.type === 'Pill' ? 'mg' : t('units_u')}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Medication Section */}
      {!isAdding ? (
        <button 
          onClick={() => setIsAdding(true)}
          className="w-full py-6 rounded-2xl border border-slate-200 shadow-sm text-slate-800 text-xl font-semibold hover:bg-slate-900 hover:text-white transition-colors bg-white shadow-sm mt-4"
        >
          {t('log_new_med')}
        </button>
      ) : (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm shadow-lg animate-in slide-in-from-bottom-2 mt-4">
            <h4 className="font-semibold text-lg text-slate-800 mb-4 flex items-center border-b border-slate-200 pb-2">
                <i className="fas fa-plus-circle text-slate-800 mr-2"></i> {t('log_new_med')}
            </h4>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="text-base font-bold text-slate-800 uppercase tracking-wider block mb-2">{t('med_name')}</label>
                    <input 
                        type="text" 
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g., Metformin"
                        className="w-full bg-slate-50 border border-slate-200 shadow-sm rounded-xl px-5 py-4 text-base font-bold focus:ring-0 focus:border-slate-200 focus:outline-none"
                        required
                    />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-base font-bold text-slate-800 uppercase tracking-wider block mb-1">{t('dose_units')}</label>
                        <input 
                            type="number" 
                            value={units}
                            onChange={e => setUnits(e.target.value)}
                            placeholder="e.g., 500"
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base focus:ring-2 focus:ring-primary focus:outline-none"
                            required
                        />
                    </div>
                    <div>
                        <label className="text-base font-bold text-slate-800 uppercase tracking-wider block mb-1">{t('med_type')}</label>
                        <select 
                            value={type}
                            onChange={e => setType(e.target.value as any)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-base focus:ring-2 focus:ring-primary focus:outline-none"
                        >
                            <option value="Pill">{t('med_tablet')}</option>
                            <option value="Rapid">{t('med_rapid')}</option>
                            <option value="Long-acting">{t('med_long')}</option>
                        </select>
                    </div>
                </div>
                <div className="flex space-x-3 pt-2">
                    <button 
                        type="button" 
                        onClick={() => setIsAdding(false)}
                        className="flex-1 bg-slate-100 text-slate-800 py-4 rounded-xl font-semibold text-lg hover:bg-slate-200 transition-colors"
                    >
                        {t('cancel')}
                    </button>
                    <button 
                        type="submit" 
                        className="flex-1 bg-primary text-white py-4 rounded-xl font-semibold text-lg shadow-lg shadow-primary/20 hover:bg-primary-dark transition-colors"
                    >
                        {t('save')}
                    </button>
                </div>
            </form>
        </div>
      )}
    </div>
  );
};

export default MedicationTracker;
import React, { useState } from 'react';
import { MealPlanItem, MealLog } from '../types';
import { generateMealPlan } from '../services/geminiService';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

interface MealPlannerProps {
  currentGlucose: number;
  onLogMeal: (meal: MealLog) => void;
}

const MealPlanner: React.FC<MealPlannerProps> = ({ currentGlucose, onLogMeal }) => {
  const { t, announce, language } = useAccessibility();
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<MealPlanItem[]>([]);
  const [error, setError] = useState(false);

  const handleGenerate = async (silent = false) => {
    setLoading(true);
    setError(false);
    if (!silent) announce(t('processing'));
    
    try {
      const generatedPlan = await generateMealPlan(currentGlucose, language);
      if (generatedPlan && generatedPlan.length > 0) {
        setPlan(generatedPlan);
        if (!silent) announce(t('plan_generated'));
      } else {
        setError(true);
        if (!silent) announce(t('plan_error'));
      }
    } catch {
      setError(true);
      if (!silent) announce(t('plan_error'));
    } finally {
      setLoading(false);
    }
  };

  const addMeal = (item: MealPlanItem) => {
    const log: MealLog = {
      id: Date.now().toString(),
      description: item.suggestion,
      carbs: item.carbs,
      sugar: 0,
      timestamp: new Date()
    };
    onLogMeal(log);
    announce(t('log_meal'));
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 rounded-3xl p-6 text-white border border-slate-200 shadow-sm shadow-lg">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-xl font-semibold">{t('meal_planner')}</h3>
            <p className="text-white text-base font-bold mt-1">{t('plan_for_glucose')} {currentGlucose} mg/dL</p>
          </div>
          <div className="w-12 h-12 border border-slate-200 shadow-sm border-white rounded-full bg-white/20 flex items-center justify-center">
             <i className="fas fa-carrot text-xl text-white"></i>
          </div>
        </div>
        
        <button 
          onClick={() => handleGenerate(false)}
          disabled={loading}
          className="w-full bg-white border border-slate-200 shadow-sm hover:bg-slate-200 text-slate-800 py-4 rounded-xl font-semibold text-lg shadow-sm active:scale-95 transition-all flex items-center justify-center space-x-3"
        >
          {loading ? (
            <><i className="fas fa-circle-notch fa-spin"></i><span>{t('processing')}...</span></>
          ) : (
            <><i className="fas fa-wand-magic-sparkles text-xl"></i><span>{t('generate_plan')}</span></>
          )}
        </button>
      </div>

      <div className="space-y-4">
        {error && (
          <div className="text-center p-5 bg-danger/10 rounded-2xl border border-slate-100 shadow-sm">
             <i className="fas fa-triangle-exclamation text-danger mb-2 text-2xl"></i>
             <p className="text-base text-danger-dark font-semibold">{t('plan_error')}</p>
          </div>
        )}

        {plan.length === 0 && !loading && !error && (
          <div className="text-center p-8 bg-white rounded-3xl border border-slate-200 shadow-sm border-dashed border-slate-300">
            <i className="fas fa-utensils text-slate-800 text-5xl mb-4 opacity-100"></i>
            <p className="text-slate-800 text-base font-semibold">{t('ai_meal_plan')}</p>
          </div>
        )}

        {plan.map((item, idx) => (
          <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm shadow-sm flex flex-col transition-all hover:bg-slate-50 animate-in slide-in-from-bottom duration-500" style={{animationDelay: `${idx * 100}ms`}}>
            <div className="flex justify-between items-start mb-3">
              <span className="bg-slate-900 text-white shadow-md px-3 py-1 rounded-lg text-base font-semibold uppercase tracking-widest border border-slate-200">
                {t(item.type)}
              </span>
              <div className="text-right">
                <span className="text-base font-bold text-slate-800">{item.calories} kcal</span>
                <span className="text-base text-slate-800 font-bold uppercase block">{item.carbs}g carbs</span>
              </div>
            </div>
            <h4 className="font-bold text-slate-800 text-lg mb-2 leading-tight">{item.suggestion}</h4>
            <p className="text-base text-slate-800 font-bold mb-4">"{item.reason}"</p>
            <button 
              onClick={() => addMeal(item)}
              className="self-end text-base font-semibold bg-white border border-slate-200 text-slate-800 px-4 py-2 rounded-xl hover:bg-slate-900 hover:text-white transition-colors"
            >
              <i className="fas fa-plus mr-1"></i> {t('log_this')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MealPlanner;
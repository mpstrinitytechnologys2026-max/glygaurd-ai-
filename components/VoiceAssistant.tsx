import React, { useState, useEffect, useRef } from 'react';
import { useAccessibility } from '../src/contexts/AccessibilityContext';
import { parseVoiceInput } from '../services/geminiService';

interface VoiceAssistantProps {
  onDataExtracted: (extracted: { type: string; data: any }) => void;
}

const VoiceAssistant: React.FC<VoiceAssistantProps> = ({ onDataExtracted }) => {
  const { voiceEnabled, announce, t, language } = useAccessibility();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (!('webkitSpeechRecognition' in window)) {
      console.warn("Speech recognition not supported in this browser.");
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition;
    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = false;
    recognitionRef.current.interimResults = false;
    const getSpeechLang = (l: string) => {
      if (l === 'ta') return 'ta-IN';
      if (l === 'hi') return 'hi-IN';
      if (l === 'te') return 'te-IN';
      return 'en-IN';
    };

    // Dynamically set language
    recognitionRef.current.lang = getSpeechLang(language);

    recognitionRef.current.onstart = () => {
      setIsListening(true);
      setFeedback(null);
    };
    recognitionRef.current.onend = () => setIsListening(false);
    
    recognitionRef.current.onresult = async (event: any) => {
      const current = event.resultIndex;
      const text = event.results[current][0].transcript;
      setTranscript(text);
      announce(t('processing'));
      
      try {
        const result = await parseVoiceInput(text);
        
        if (result && result.type && result.type !== 'unknown') {
          onDataExtracted({ type: result.type, data: result.data || {} });
          setFeedback({ type: 'success', text: t('voice_success') });
        } else {
          const msg = t('voice_unknown');
          announce(msg);
          setFeedback({ type: 'error', text: msg });
        }
      } catch (err) {
        console.error("Voice Processing Error:", err);
        const msg = t('voice_error');
        announce(msg);
        setFeedback({ type: 'error', text: msg });
      }

      // Clear feedback after 4 seconds
      setTimeout(() => setFeedback(null), 4000);
    };
  }, [announce, onDataExtracted, t, language]);

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setTranscript('');
      setFeedback(null);
      // Ensure language is updated before starting
      if (recognitionRef.current) {
        const langMap: Record<string, string> = { ta: 'ta-IN', hi: 'hi-IN', te: 'te-IN', en: 'en-IN' };
        recognitionRef.current.lang = langMap[language] || 'en-IN';
      }
      recognitionRef.current?.start();
      announce(t('listening'));
    }
  };

  if (!voiceEnabled) return null;

  const showBubble = isListening || feedback !== null;

  return (
    <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50">
      <button
        onClick={toggleListen}
        className={`w-20 h-20 rounded-full shadow-2xl flex items-center justify-center transition-all ${
          isListening ? 'bg-danger animate-pulse shadow-danger/50' : 'bg-primary hover:bg-primary-dark shadow-primary/50'
        }`}
        aria-label={isListening ? "Stop listening" : "Start voice assistant"}
      >
        <i className={`fas ${isListening ? 'fa-stop' : 'fa-microphone'} text-3xl text-white`}></i>
      </button>
      
      {showBubble && (
        <div className={`absolute bottom-full mb-4 left-1/2 transform -translate-x-1/2 px-4 py-3 rounded-xl shadow-lg border w-64 text-center transition-colors duration-300 ${
            feedback?.type === 'error' ? 'bg-danger/10 border-danger/20' :
            feedback?.type === 'success' ? 'bg-secondary/10 border-secondary/20' :
            'bg-slate-50 border-primary/20'
        }`}>
          <div className="flex items-center justify-center space-x-2 mb-1">
             {feedback?.type === 'error' && <i className="fas fa-circle-exclamation text-danger"></i>}
             {feedback?.type === 'success' && <i className="fas fa-check-circle text-secondary"></i>}
             {isListening && !feedback && <span className="flex space-x-1">
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-75"></span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-150"></span>
             </span>}
             
             <p className={`text-base font-bold uppercase tracking-wider ${
                 feedback?.type === 'error' ? 'text-danger-dark' :
                 feedback?.type === 'success' ? 'text-secondary-dark' :
                 'text-primary-dark'
             }`}>
                {feedback ? (feedback.type === 'error' ? 'Error' : 'Success') : t('listening')}
             </p>
          </div>
          <p className={`text-base font-medium leading-snug ${feedback ? 'text-slate-800' : 'text-slate-800'}`}>
             {feedback ? feedback.text : (transcript || t('try_saying'))}
          </p>
        </div>
      )}
    </div>
  );
};

export default VoiceAssistant;
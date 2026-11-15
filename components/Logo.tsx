import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  lightMode?: boolean;
  showSlogan?: boolean;
  iconOnly?: boolean;
}

const Logo: React.FC<LogoProps> = ({ 
  className = '', 
  size = 'md', 
  lightMode = false,
  showSlogan = false,
  iconOnly = false
}) => {
  const sizeClasses = {
    sm: 'h-7 w-7',
    md: 'h-8 w-8 sm:h-9 sm:w-9',
    lg: 'h-14 w-14',
    xl: 'h-20 w-20'
  };

  const textSizes = {
    sm: 'text-xs sm:text-sm',
    md: 'text-base sm:text-lg',
    lg: 'text-2xl sm:text-3xl',
    xl: 'text-4xl sm:text-5xl'
  };

  const sloganSizes = {
    sm: 'text-[8px]',
    md: 'text-[9px] sm:text-[10px]',
    lg: 'text-xs',
    xl: 'text-sm'
  };

  return (
    <div className={`flex items-center gap-2 sm:gap-2.5 select-none ${className}`}>
      {/* Precision Vector Emblem matching official uploaded GlyGuard AI artwork */}
      <div className={`relative ${sizeClasses[size]} flex items-center justify-center shrink-0`}>
        {/* Soft Ambient Cyan/Blue Glow */}
        <div className="absolute inset-0 bg-cyan-400/25 rounded-2xl blur-md scale-95 pointer-events-none"></div>
        
        {/* Emblem SVG: Shield + Circuit Drop */}
        <svg 
          viewBox="0 0 100 100" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full relative z-10 drop-shadow-[0_2px_12px_rgba(34,211,238,0.35)]"
        >
          <defs>
            {/* Cyan to Royal Blue primary gradient */}
            <linearGradient id="glyguardShieldGrad" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#00F0FF" />
              <stop offset="35%" stopColor="#22D3EE" />
              <stop offset="70%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>

            {/* Inner circuit glow gradient */}
            <linearGradient id="circuitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#60A5FA" />
            </linearGradient>

            {/* Drop fill subtle background */}
            <radialGradient id="dropInnerGlow" cx="50%" cy="60%" r="50%">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#0369A1" stopOpacity="0.05" />
            </radialGradient>
          </defs>

          {/* Outer Shield with contoured dip and rounded edges */}
          <path 
            d="M 50 12 C 60 19, 74 18, 83 23 C 84 27, 85 45, 82 58 C 78 72, 65 82, 50 89 C 35 82, 22 72, 18 58 C 15 45, 16 27, 17 23 C 26 18, 40 19, 50 12 Z" 
            stroke="url(#glyguardShieldGrad)" 
            strokeWidth="5" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            fill="rgba(6, 15, 30, 0.45)"
          />

          {/* Stylized Blood Drop inside Shield */}
          <path 
            d="M 50 28 C 50 28, 68 50, 68 62 C 68 72, 60 79, 50 79 C 40 79, 32 72, 32 62 C 32 50, 50 28, 50 28 Z" 
            stroke="url(#glyguardShieldGrad)" 
            strokeWidth="4.2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
            fill="url(#dropInnerGlow)"
          />

          {/* Circuit Trace & Microchip Nodes inside Drop */}
          {/* Top-left circuit node */}
          <circle cx="43" cy="51" r="3.2" stroke="url(#circuitGrad)" strokeWidth="2.5" fill="none" />
          
          {/* Center horizontal circuit trace to middle node */}
          <path 
            d="M 38 60 L 46 60" 
            stroke="url(#circuitGrad)" 
            strokeWidth="3" 
            strokeLinecap="round" 
          />
          <circle cx="53" cy="60" r="3.5" stroke="url(#circuitGrad)" strokeWidth="2.5" fill="none" />

          {/* Bottom circuit trace with connection node */}
          <path 
            d="M 41 68 L 47 68" 
            stroke="url(#circuitGrad)" 
            strokeWidth="2.8" 
            strokeLinecap="round" 
          />
          <circle cx="53" cy="68" r="3" stroke="url(#circuitGrad)" strokeWidth="2.2" fill="none" />

          {/* Right curvature circuit bridge trace */}
          <path 
            d="M 54 47 C 60 52, 61 63, 58 70" 
            stroke="url(#circuitGrad)" 
            strokeWidth="2.8" 
            strokeLinecap="round" 
          />
        </svg>
      </div>

      {!iconOnly && (
        <div className="flex flex-col justify-center">
          <div className="flex items-center gap-2 leading-none">
            <span className={`font-extrabold tracking-tight font-sans ${textSizes[size]} ${lightMode ? 'text-slate-900' : 'text-white'}`}>
              GlyGuard
            </span>
            <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 drop-shadow-sm font-sans">
              AI
            </span>
          </div>

          {(showSlogan || size === 'lg' || size === 'xl') ? (
            <span className={`font-semibold tracking-wider ${sloganSizes[size]} text-slate-400 mt-1 flex items-center gap-1.5`}>
              <span className="text-cyan-400 font-bold">•</span>
              <span>Predict. Prevent. Personalize.</span>
            </span>
          ) : (
            <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase text-slate-400 mt-0.5">
              Clinical Diabetes Care
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default Logo;

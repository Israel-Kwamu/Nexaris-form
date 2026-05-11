import React from 'react';

interface LogoProps {
  className?: string;
  theme?: 'dark' | 'light';
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', theme = 'dark', showText = true }) => {
  const isDark = theme === 'dark';

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <div className="relative group flex-shrink-0">
        <svg width="46" height="46" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg" className="transition-all duration-700 group-hover:scale-110">
          {/* Hexagonal Outer Frame */}
          <path 
            d="M23 4L40.32 14V34L23 44L5.68 34V14L23 4Z" 
            stroke={isDark ? "url(#hexGradientDark)" : "#333"} 
            strokeWidth="3.5" 
            strokeLinejoin="round"
            className="filter drop-shadow-sm"
          />
          
          {/* Internal Structure Paths */}
          <line x1="23" y1="23" x2="23" y2="12" stroke={isDark ? "#444" : "#ccc"} strokeWidth="3" strokeLinecap="round" />
          <line x1="23" y1="23" x2="13" y2="29" stroke={isDark ? "#444" : "#ccc"} strokeWidth="3" strokeLinecap="round" />
          
          {/* The Glowing Green Component */}
          <line x1="23" y1="23" x2="33" y2="29" stroke="#00ff9d" strokeWidth="3" strokeLinecap="round" className="drop-shadow-[0_0_10px_rgba(0,255,157,0.7)]" />
          
          {/* Center Nexus / Core */}
          <circle cx="23" cy="23" r="4" fill="#00ff9d" className="drop-shadow-[0_0_12px_rgba(0,255,157,0.9)]" />

          <defs>
            <linearGradient id="hexGradientDark" x1="23" y1="4" x2="23" y2="44" gradientUnits="userSpaceOnUse">
              <stop stopColor="white" stopOpacity="0.9" />
              <stop offset="1" stopColor="#333333" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 bg-[#00ff9d]/5 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
      </div>

      {showText && (
        <div className="flex flex-col">
          <h1 className={`text-2xl font-sans font-black tracking-tight leading-none ${isDark ? 'text-white' : 'text-black'}`}>
            Nexaris
          </h1>
          <p className={`text-[10px] uppercase tracking-[0.5em] mt-2 font-bold leading-none ${isDark ? 'text-[#666]' : 'text-[#888]'}`}>
            LABS
          </p>
        </div>
      )}
    </div>
  );
};

import React from 'react';

interface LogoProps {
  className?: string;
  theme?: 'dark' | 'light';
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', theme = 'dark', showText = true }) => {
  const isLight = theme === 'light';

  return (
    <div className={`flex items-center transition-all duration-300 ${className}`}>
      <div className="relative flex flex-col items-center">
        {/* Main Logo Text Layer */}
        <div className="flex items-center relative">
          {showText && (
            <span className={`text-4xl font-light tracking-[0.2em] ${isLight ? 'text-black' : 'text-white'}`}>
              NE
            </span>
          )}
          <div className={`relative flex items-center justify-center ${showText ? 'mx-[-0.1em]' : ''}`}>
             <span className={`${showText ? 'text-6xl pt-1' : 'text-7xl'} font-extralight ${isLight ? 'text-black' : 'text-white'} leading-none select-none`}>
               X
             </span>
          </div>
          {showText && (
            <span className={`text-4xl font-light tracking-[0.2em] ${isLight ? 'text-black' : 'text-white'} ml-[-0.1em]`}>
              ARIS
            </span>
          )}
        </div>
        
        {/* Tagline Layer */}
        {showText && (
          <div className="mt-[-0.6rem] w-full flex justify-center">
            <span className={`text-[11px] font-medium tracking-[0.85em] ${isLight ? 'text-black/50' : 'text-white/50'} translate-x-[0.4em] select-none`}>
              LABS
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

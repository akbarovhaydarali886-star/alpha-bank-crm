import React from 'react';

interface AlphaLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const AlphaLogo: React.FC<AlphaLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
}) => {
  const isLight = variant === 'light';
  const boxSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${boxSize} relative flex items-center justify-center rounded-xl ${
          isLight
            ? 'bg-white/10 ring-1 ring-white/20'
            : 'bg-lapis-800 ring-1 ring-lapis-900/10 dark:ring-lapis-600'
        }`}
      >
        <svg viewBox="0 0 40 40" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <path
            d="M4 32L14.5 13L20.5 22L27 9.5L36 32H4Z"
            fill="white"
            fillOpacity="0.16"
            stroke="white"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M22.5 18L27 9.5L31.5 18L28.5 16L27 18L25.2 16L22.5 18Z" fill="#D4A63F" />
          <path d="M10.5 20L14.5 13L18.2 18.6L15.8 17.3L14.5 18.8L12.8 17.3L10.5 20Z" fill="#FFFFFF" />
        </svg>
      </div>

      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-display font-bold tracking-tight ${textSize} ${
              isLight ? 'text-white' : 'text-slate-950 dark:text-white'
            }`}
          >
            ALPHA
          </span>
          <span
            className={`font-display font-medium tracking-widest uppercase text-xs ${
              isLight ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            BANK
          </span>
        </div>
        {showTagline && (
          <p className={`text-[11px] ${isLight ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
            CRM va bank tizimi
          </p>
        )}
      </div>
    </div>
  );
};

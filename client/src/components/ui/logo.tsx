interface LogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  variant?: 'light' | 'dark' | 'auto'
}

export function Logo({
  size = 'md',
  className = '',
  variant = 'auto',
}: LogoProps) {
  const iconSizes = {
    sm: { box: 30, rx: 8, stroke: 2, iconClass: 'h-7 w-7' },
    md: { box: 36, rx: 10, stroke: 2.2, iconClass: 'h-9 w-9' },
    lg: { box: 44, rx: 12, stroke: 2.5, iconClass: 'h-11 w-11' },
  }[size]

  const textStyles = {
    sm: { title: 'text-[13px]' },
    md: { title: 'text-[15px]' },
    lg: { title: 'text-xl' },
  }[size]

  const isLightVariant = variant === 'light'

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Dynamic Pulse Emblem */}
      <span className={`relative flex ${iconSizes.iconClass} shrink-0 items-center justify-center drop-shadow-sm transition-transform duration-200 group-hover:scale-105`}>
        <svg
          width={iconSizes.box}
          height={iconSizes.box}
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pp-logo-bg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
            <linearGradient id="pp-pulse-line" x1="0" y1="0" x2="36" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#c7d2fe" />
              <stop offset="55%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e0e7ff" />
            </linearGradient>
            <filter id="pp-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#ffffff" floodOpacity="0.4" />
            </filter>
          </defs>

          {/* Rounded Squircle Container */}
          <rect width="36" height="36" rx={iconSizes.rx} fill="url(#pp-logo-bg)" />
          
          {/* Subtle Top-edge Highlight Ring */}
          <rect
            x="1"
            y="1"
            width="34"
            height="34"
            rx={iconSizes.rx - 0.5}
            stroke="white"
            strokeOpacity="0.25"
            strokeWidth="1"
            fill="none"
          />

          {/* Activity Grid Accent (Subtle dots) */}
          <circle cx="9" cy="9" r="1" fill="white" fillOpacity="0.3" />
          <circle cx="27" cy="9" r="1" fill="white" fillOpacity="0.3" />

          {/* Heartbeat / Pulse Waveform representing Active Project Progress */}
          <path
            d="M5 18 H9.5 L12 11.5 L15 24.5 L17.5 13.5 L20 20 L22 18 H29"
            stroke="url(#pp-pulse-line)"
            strokeWidth={iconSizes.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#pp-glow)"
          />

          {/* Activity Indicator Live Node */}
          <circle cx="29" cy="18" r="2.2" fill="#38bdf8" />
          <circle cx="29" cy="18" r="1.2" fill="#ffffff" />
        </svg>
      </span>

      {/* Typography centered with the emblem */}
      <div className="flex select-none items-center leading-none">
        <div className="flex items-baseline gap-0.5">
          <span
            className={`font-black tracking-tight ${
              isLightVariant ? 'text-white' : 'text-foreground'
            } ${textStyles.title}`}
          >
            Project
          </span>
          <span
            className={`font-black tracking-tight bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-600 bg-clip-text text-transparent ${textStyles.title}`}
          >
            Pulse
          </span>
        </div>
      </div>
    </div>
  )
}

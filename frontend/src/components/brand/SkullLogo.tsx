import { useNavigate } from 'react-router-dom'

export interface SkullLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  onClick?: () => void
  showSubtitle?: boolean
  light?: boolean
  subtitle?: string
}

export function SkullSymbol({
  size = 28,
  className = '',
  light = false,
}: {
  size?: number
  className?: string
  light?: boolean
}) {
  const strokeColor = light ? '#081b41' : '#ffffff'
  const fillBg = light ? '#ffffff' : '#081b41'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`object-contain flex-shrink-0 ${className}`}
      aria-label="Docentia"
    >
      {/* Silueta geométrica cerebral con vértice de diálogo */}
      <path
        d="M52 14L75 18L95 30L106 50L101 70L85 83L64 87L68 104L47 86L28 84L16 68L13 46L25 27L52 14Z"
        stroke={strokeColor}
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Red sináptica interior */}
      <path
        d="M17 44L34 49L49 31"
        stroke={strokeColor}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 65L34 49L44 63L56 54L68 65L79 44"
        stroke={strokeColor}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M56 35L85 26M56 35L68 48L79 44L103 44"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27 81L56 76L79 44"
        stroke={strokeColor}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M56 76L98 69M79 44L99 67M64 87L56 76"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Nodos sinápticos circulares */}
      <circle cx="49" cy="30" r="6.5" fill={fillBg} stroke={strokeColor} strokeWidth="4" />
      <circle cx="57" cy="36" r="6.5" fill={fillBg} stroke="#3b82f6" strokeWidth="4" />
      <circle cx="79" cy="44" r="6.5" fill={fillBg} stroke={strokeColor} strokeWidth="4" />
      <circle cx="56" cy="76" r="6.5" fill={fillBg} stroke="#3b82f6" strokeWidth="4" />
    </svg>
  )
}

export function SkullLogo({
  size = 'md',
  className = '',
  onClick,
  showSubtitle = false,
  light = false,
  subtitle = 'PLATAFORMA PEDAGÓGICA',
}: SkullLogoProps) {
  const navigate = useNavigate()

  const config = {
    sm: { icon: 30, title: 'text-lg sm:text-xl font-black', sub: 'text-[8.5px]', dot: 5.5, gap: 'gap-2.5' },
    md: { icon: 34, title: 'text-xl sm:text-[22px] font-black', sub: 'text-[9.5px]', dot: 6.5, gap: 'gap-3' },
    lg: { icon: 38, title: 'text-2xl font-black', sub: 'text-[10px]', dot: 7, gap: 'gap-3' },
    xl: { icon: 54, title: 'text-3xl sm:text-[34px] font-black', sub: 'text-[11px]', dot: 9.5, gap: 'gap-3.5' },
  }[size]

  const handleClick = () => {
    if (onClick) {
      onClick()
    } else {
      navigate('/dashboard')
    }
  }

  return (
    <div
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleClick()
        }
      }}
      role="button"
      tabIndex={0}
      className={`inline-flex items-center ${config.gap} cursor-pointer select-none transition-opacity hover:opacity-90 ${className}`}
      aria-label="Docentia · Plataforma Pedagógica con IA"
    >
      <SkullSymbol size={config.icon} light={light} />
      <div className="flex flex-col leading-none">
        <span
          className={`font-extrabold tracking-[-0.02em] leading-none inline-flex items-baseline ${config.title} ${
            light ? 'text-[#081b41]' : 'text-white'
          }`}
        >
          <span>Docent</span>
          <span className="relative inline-block">
            <span>i</span>
            <span
              aria-hidden="true"
              style={{ width: config.dot, height: config.dot }}
              className="absolute top-[0.02em] left-1/2 -translate-x-1/2 rounded-full bg-[#3b82f6] shadow-[0_0_8px_rgba(59,130,246,0.75)]"
            />
          </span>
          <span>a</span>
        </span>
        {showSubtitle && (
          <span
            className={`font-semibold tracking-[0.12em] uppercase mt-1 ${config.sub} ${
              light ? 'text-[#1d6cdb]' : 'text-[#5b8ef8]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  )
}

export { SkullLogo as DocentiaLogo, SkullSymbol as DocentiaSymbol }
export default SkullLogo

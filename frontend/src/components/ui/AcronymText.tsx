import React from 'react'

interface AcronymTextProps {
  text: string
  className?: string
  smallClassName?: string
}

export default function AcronymText({
  text,
  className = '',
  smallClassName = 'text-[9px] sm:text-[10px] font-normal normal-case opacity-75 inline-block mx-0.5 tracking-normal',
}: AcronymTextProps) {
  if (!text || !text.includes('(')) return <span className={className}>{text}</span>

  const parts = text.split(/(\(.*?\))/g)
  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.startsWith('(') && part.endsWith(')')) {
          return (
            <span key={i} className={smallClassName}>
              {part}
            </span>
          )
        }
        return <React.Fragment key={i}>{part}</React.Fragment>
      })}
    </span>
  )
}


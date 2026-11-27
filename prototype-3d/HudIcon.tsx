import { useId } from 'react'
import { candy } from './palette.ts'

type Icon = 'back' | 'settings' | 'hint' | 'carrot' | 'undo' | 'restart'

const arrowPath = {
  back: 'M25 15H7m6-7-7 7 7 7',
  undo: 'M6.5 12H18a7 7 0 0 1 0 14h-3M11 6l-6 6 6 6',
  restart: 'M25 11a10 10 0 1 0 1 12M26 5v8h-8',
}

export function HudIcon({ kind }: { kind: Icon }) {
  const light = useId()
  const gradient = `url(#${light})`
  const arrow = kind === 'undo' || kind === 'restart' || kind === 'back'
  const colors = {
    undo: [candy.lavender, '#7355a2'], restart: [candy.aqua, '#28766d'], back: [candy.bubblegum, '#ad527d'],
    settings: [candy.sky, '#40699e'], hint: ['#fff3aa', '#bc7b1c'], carrot: [candy.lemon, '#e66f32'],
  }
  const [face, shade] = colors[kind]

  return <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={light} x2="0" y2="1">
        <stop stopColor={face} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
    </defs>
    {arrow ? <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={arrowPath[kind]} transform="translate(0 1.25)" stroke={shade} strokeWidth="5.6" />
      <path d={arrowPath[kind]} stroke={gradient} strokeWidth="5" />
    </g> : kind === 'settings' ? <>
      {Array.from({ length: 8 }, (_, tooth) => <rect key={tooth} x="13" y="2" width="6" height="8" rx="2.2" fill={gradient} transform={`rotate(${tooth * 45} 16 16)`} />)}
      <circle cx="16" cy="17" r="10" fill={shade} />
      <circle cx="16" cy="15.5" r="10" fill={gradient} />
      <circle cx="16" cy="15.5" r="4.5" fill="#f4fbff" stroke={shade} strokeWidth="1.6" />
    </> : kind === 'hint' ? <>
      <path d="M12 23h8v3a4 4 0 0 1-8 0Z" fill={shade} />
      <path d="M11 19a8 8 0 1 1 10 0c-1 1-1 2-1 4h-8c0-2 0-3-1-4Z" fill={gradient} stroke={shade} strokeWidth="1.3" />
      <path d="M16 1v2m-12 4 2 2m22-2-2 2m-12 5a4 4 0 0 1 3-3" fill="none" stroke={shade} strokeLinecap="round" strokeWidth="1.6" />
    </> : <g transform="rotate(39 16 16)">
      <path d="M16 11C9 8 9 3 12 3c2 0 3 2 4 4 0-4 2-6 4-5s1 5-4 9" fill="#479971" />
      <path d="M16 10c4-8 10-6 8-3-1 2-4 3-8 3" fill={candy.mint} />
      <path d="M16 9c10 0 7 9 2 19-1 3-3 3-4 0-5-10-8-19 2-19Z" fill={gradient} />
      <path d="m12 15 4 1m1 4 3 1" stroke={shade} strokeWidth="1.3" strokeLinecap="round" />
    </g>}
  </svg>
}

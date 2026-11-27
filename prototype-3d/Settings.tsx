import { useId, useRef, useSyncExternalStore } from 'react'
import { HudIcon } from './HudIcon.tsx'
import { audioPreferences, subscribeAudio, updateAudioPreferences } from './levelAudio.ts'
import { languages, setLanguage, t, useLanguage, type Language } from '../src/i18n.ts'
import './settings.css'

function AudioSettings() {
  const audio = useSyncExternalStore(subscribeAudio, audioPreferences)
  return <>{(['effects', 'music'] as const).map((kind) => {
    const volume = kind === 'effects' ? 'effectsVolume' : 'musicVolume'
    const title = kind === 'effects' ? 'Sound Effects' : 'Music'
    const label = kind === 'effects' ? 'Effects volume' : 'Music volume'
    return <fieldset className={`toy-settings-card toy-audio-${kind}`} key={kind}>
      <legend>{t(title)}</legend>
      <label className="toy-toggle">
        <span>{t(audio[kind] ? 'On' : 'Off')}</span>
        <input type="checkbox" aria-label={t(title)} checked={audio[kind]} onChange={(event) => updateAudioPreferences({ [kind]: event.target.checked })} />
        <span className="toy-switch" aria-hidden="true" />
      </label>
      <label className="toy-volume">
        <span className="level-sr-only">{t(label)}</span>
        <input aria-label={t(label)} type="range" min="0" max="100" value={Math.round(audio[volume] * 100)}
          onChange={(event) => updateAudioPreferences({ [volume]: Number(event.target.value) / 100 })} />
        <output>{Math.round(audio[volume] * 100)}%</output>
      </label>
    </fieldset>
  })}</>
}

export function Settings({ animate, setAnimate, replay, onOpenChange }: {
  animate: boolean; setAnimate: (value: boolean) => void; replay: () => void; onOpenChange?: (open: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const language = useLanguage()
  return <>
    <button className="level-tool hud-nav hud-settings" aria-label={t('Settings')} onClick={() => {
      onOpenChange?.(true)
      dialog.current?.showModal()
    }}><HudIcon kind="settings" /></button>
    <dialog className="level-settings settings-toy" ref={dialog} aria-labelledby={titleId} data-animate={animate}
      dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}
      onClose={() => onOpenChange?.(false)}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close()
      }}>
      <header className="toy-settings-header">
        <span aria-hidden="true"><HudIcon kind="settings" /></span>
        <h2 id={titleId}>{t('Settings')}</h2>
        <button type="button" className="toy-close" aria-label={t('Close settings')} onClick={() => dialog.current?.close()}>×</button>
      </header>
      <AudioSettings />
      <fieldset className="toy-settings-card toy-language">
        <legend>{t('Language')}</legend>
        <select aria-label={t('Language')} value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
          {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
        </select>
      </fieldset>
      <fieldset className="toy-settings-card toy-gameplay">
        <legend>{t('Gameplay')} <svg className="toy-settings-paw" aria-hidden="true" viewBox="0 0 28 28">
          <g fill="#f5afc8" stroke="#fff8eb" strokeWidth="2">
            <ellipse cx="14" cy="20" rx="8" ry="6" />
            <ellipse cx="5" cy="9" rx="3" ry="4" transform="rotate(-20 5 9)" />
            <ellipse cx="14" cy="6" rx="3" ry="4" />
            <ellipse cx="23" cy="9" rx="3" ry="4" transform="rotate(20 23 9)" />
          </g>
        </svg></legend>
        <button type="button" className="toy-replay tutorial-replay" onClick={() => { dialog.current?.close(); replay() }}>
          <HudIcon kind="undo" /><span>{t('Replay tutorial')}</span>
        </button>
        <label className="toy-animations"><span>{t('Tile animations')}</span><input type="checkbox" checked={animate} onChange={(event) => setAnimate(event.target.checked)} /></label>
      </fieldset>
      <form method="dialog"><button className="toy-done">{t('Done')}</button></form>
    </dialog>
  </>
}

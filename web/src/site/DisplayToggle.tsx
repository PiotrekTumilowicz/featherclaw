import { useEffect, useState } from 'react'

function readCrt() {
  return localStorage.getItem('fc-crt') !== 'off'
}

function readPower() {
  const raw = Number(localStorage.getItem('fc-crt-power'))
  return Number.isFinite(raw) && raw >= 1 && raw <= 100 ? raw : 38
}

function readPaused() {
  return localStorage.getItem('beza-motion') === 'paused'
}

export function applyOptics() {
  const on = readCrt()
  const power = readPower()
  document.documentElement.dataset.crt = on ? 'on' : 'off'
  document.documentElement.style.setProperty('--crt-power', String(power / 100))
  document.documentElement.dataset.motion = readPaused() ? 'paused' : 'play'
}

export function DisplayToggle({ crt }: { crt?: { on: boolean; set: (value: boolean) => void } }) {
  const [localOn, setLocalOn] = useState(readCrt)
  const on = crt?.on ?? localOn
  const setOn = crt?.set ?? setLocalOn
  const [power, setPower] = useState(readPower)
  const [paused, setPaused] = useState(readPaused)

  useEffect(() => {
    applyOptics()
    document.documentElement.dataset.crt = on ? 'on' : 'off'
    document.getElementById('beza-gain')?.setAttribute('slope', String(power / 100))
  }, [on, power, paused])

  return (
    <div className="site-optics">
      <button
        type="button"
        className="site-nav-link"
        aria-pressed={on}
        title="Efekt kineskopu"
        onClick={() => {
          const next = !on
          localStorage.setItem('fc-crt', next ? 'on' : 'off')
          setOn(next)
        }}
      >
        CRT {on ? 'włączony' : 'wyłączony'}
      </button>
      {on ? (
        <label className="site-crt-label">
          Intensywność CRT {power}%
          <input
            className="site-crt-range"
            type="range"
            min={1}
            max={100}
            value={power}
            aria-label="Intensywność CRT"
            onChange={(event) => {
              const next = event.target.valueAsNumber
              localStorage.setItem('fc-crt-power', String(next))
              localStorage.setItem('fc-crt', 'on')
              setPower(next)
              setOn(true)
            }}
          />
        </label>
      ) : null}
      <button
        type="button"
        className="site-nav-link site-motion-toggle"
        aria-pressed={paused}
        onClick={() => {
          const next = !paused
          localStorage.setItem('beza-motion', next ? 'paused' : 'play')
          document.documentElement.dataset.motion = next ? 'paused' : 'play'
          setPaused(next)
          window.dispatchEvent(new Event('beza-motion'))
        }}
      >
        {paused ? 'Wznów animacje' : 'Wstrzymaj animacje'}
      </button>
    </div>
  )
}

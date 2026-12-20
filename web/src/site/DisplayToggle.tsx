import {useEffect, useState} from 'react'

export function DisplayToggle() {
  const [on, setOn] = useState(() => localStorage.getItem('fc-crt') !== 'off')
  useEffect(() => {
    document.documentElement.dataset.crt = on ? 'on' : 'off'
  }, [on])
  return <button type="button" className="site-nav-link" aria-pressed={on}
    title="Efekt kineskopu" onClick={() => {
      localStorage.setItem('fc-crt', on ? 'off' : 'on')
      setOn(!on)
    }}>CRT {on ? '●' : '○'}</button>
}

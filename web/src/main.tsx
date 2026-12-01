import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { HomePage } from './site/HomePage.tsx'

function pathIsPlay(pathname: string): boolean {
  return pathname === '/play' || pathname.startsWith('/play/')
}

function navigate(to: string) {
  if (window.location.pathname === to) return
  window.history.pushState({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function Root() {
  const [path, setPath] = useState(
    () => window.location.pathname || '/',
  )

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.title = pathIsPlay(path)
      ? 'Featherclaw'
      : 'Piotr Tumilowicz'
  }, [path])

  if (pathIsPlay(path)) {
    return <App />
  }

  return <HomePage onOpenPlay={() => navigate('/play')} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

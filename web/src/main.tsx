import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SITE_META_TITLE, SITE_NAME } from './site/brand.ts'
import { AccountPage } from './site/AccountPage.tsx'
import { EditPage } from './site/EditPage.tsx'
import { HomePage } from './site/HomePage.tsx'
import { TapTapPage } from './site/TapTapPage.tsx'
import { WikiPage } from './site/WikiPage.tsx'
import { PasSnowPage } from './pas-snow/PasSnowPage.tsx'
import './pas-snow/index.css'
import './responsive.css'
import './site/beza-v10.css'
import './site/beza-v11.css'
import './site/beza-v12.css'
import './site/workshop.css'
import { applyOptics } from './site/DisplayToggle'

applyOptics()

function pathIsPlay(pathname: string): boolean {
  return pathname === '/play' || pathname.startsWith('/play/')
}

function pathIsEdit(pathname: string): boolean {
  return pathname === '/edit' || pathname.startsWith('/edit/')
}

function pathIsPasSnow(pathname: string): boolean {
  return pathname === '/pas-snow' || pathname.startsWith('/pas-snow/')
}

function pathIsWiki(pathname: string): boolean {
  return pathname === '/wiki' || pathname.startsWith('/wiki/')
}

function pathIsTapTap(pathname: string): boolean {
  return pathname === '/tap-tap' || pathname.startsWith('/tap-tap/')
}

function pathIsKonto(pathname: string): boolean {
  return pathname === '/konto' || pathname.startsWith('/konto/')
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
      : pathIsPasSnow(path)
        ? 'Pas Snów'
        : pathIsEdit(path)
          ? `${SITE_NAME} · edit`
          : pathIsWiki(path)
            ? `${SITE_NAME} · wiki`
            : pathIsTapTap(path)
              ? 'Tap Tap'
              : pathIsKonto(path)
                ? `${SITE_NAME} · konto`
                : SITE_META_TITLE
  }, [path])

  if (pathIsPlay(path)) {
    return <App />
  }

  if (pathIsPasSnow(path)) {
    return (
      <PasSnowPage
        onOpenHome={() => navigate('/')}
        onNavigate={navigate}
      />
    )
  }

  if (pathIsEdit(path)) {
    return <EditPage onOpenHome={() => navigate('/')} onNavigate={navigate} />
  }

  if (pathIsWiki(path)) {
    return <WikiPage onOpenHome={() => navigate('/')} onNavigate={navigate} />
  }

  if (pathIsTapTap(path)) {
    return <TapTapPage onNavigate={navigate} />
  }

  if (pathIsKonto(path)) {
    return <AccountPage onNavigate={navigate} />
  }

  return <HomePage onNavigate={navigate} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <svg aria-hidden="true" width="0" height="0" style={{position:'absolute',pointerEvents:'none'}}>
      <defs>
        <filter id="beza-phosphor" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.55" intercept="-0.68" />
            <feFuncG type="linear" slope="1.55" intercept="-0.68" />
            <feFuncB type="linear" slope="1.55" intercept="-0.68" />
          </feComponentTransfer>
          <feGaussianBlur stdDeviation="2.8 1.8" />
          <feComponentTransfer>
            <feFuncA id="beza-gain" type="linear" slope="0.5" />
          </feComponentTransfer>
          <feBlend in2="SourceGraphic" mode="screen" />
        </filter>
      </defs>
    </svg>
    <Root />
  </StrictMode>,
)

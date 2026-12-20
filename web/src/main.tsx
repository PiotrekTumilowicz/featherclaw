import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SITE_META_TITLE, SITE_NAME } from './site/brand.ts'
import { EditPage } from './site/EditPage.tsx'
import { HomePage } from './site/HomePage.tsx'
import { WikiPage } from './site/WikiPage.tsx'
import { PasSnowPage } from './pas-snow/PasSnowPage.tsx'
import './pas-snow/index.css'
import './responsive.css'
import './site/beza-v10.css'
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
            : SITE_META_TITLE
  }, [path])

  if (pathIsPlay(path)) {
    return <App />
  }

  if (pathIsPasSnow(path)) {
    return <PasSnowPage onOpenHome={() => navigate('/')} />
  }

  if (pathIsEdit(path)) {
    return <EditPage onOpenHome={() => navigate('/')} />
  }

  if (pathIsWiki(path)) {
    return <WikiPage onOpenHome={() => navigate('/')} />
  }

  return (
    <HomePage
      onOpenPlay={() => navigate('/play')}
      onOpenPasSnow={() => navigate('/pas-snow')}
      onOpenEdit={() => navigate('/edit')}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

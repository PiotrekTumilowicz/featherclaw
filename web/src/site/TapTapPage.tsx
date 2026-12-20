import { PALETTE } from './pixel/scenes'
import { SceneCanvas } from './SceneCanvas'
import { SiteChrome } from './SiteChrome'
import { SITE_DOMAIN, SITE_NAME } from './brand'
import './home.css'

type Props = {
  onNavigate?: (path: string) => void
}

export function TapTapPage({ onNavigate }: Props) {
  return (
    <div className="site-root">
      <div className="site-shell">
        <SiteChrome current="tap" onNavigate={onNavigate} />
        <section className="site-welcome" aria-labelledby="tap-title">
          <p className="site-hero-kicker">PICO-8 · wkrótce</p>
          <h1 id="tap-title" className="site-hero-title">
            Tap Tap
          </h1>
        </section>
        <SceneCanvas
          kind={3}
          label="Tap Tap, niebieski ptak"
          className="bs-banner tap-banner"
        />
        <section className="site-about" aria-labelledby="tap-soon">
          <h2 id="tap-soon">Wkrótce</h2>
          <p>
            Tap Tap powstanie na konsolę fantasy PICO-8. Tutaj pojawi się
            pierwsza grywalna wersja. Ta strona jest zapowiedzią i nie otwiera
            gry.
          </p>
          <p>
            <a
              className="site-btn outline"
              href="/"
              onClick={(e) => {
                if (!onNavigate) return
                e.preventDefault()
                onNavigate('/')
              }}
            >
              ← Blog
            </a>
          </p>
        </section>
        <footer className="site-foot">
          <span>
            {SITE_NAME} · {SITE_DOMAIN}
          </span>
          <span className="site-palette" aria-hidden>
            {PALETTE.map((color) => (
              <i key={color} style={{ background: color }} />
            ))}
          </span>
        </footer>
      </div>
    </div>
  )
}

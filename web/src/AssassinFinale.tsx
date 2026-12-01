import { useEffect, useId, useRef, useState } from 'react'
import {
  assassinDecisionForArt,
  slashEffectForArt,
  type ArtVariantId,
} from './sceneAssets'
import {
  hitArtFromPublicOutcome,
  hitArtSrc,
  type HitArtKey,
} from './assassinFinaleLogic'
import './assassinFinale.css'

export type AssassinFinalePhase =
  | 'choose'
  | 'awaiting'
  | 'strike'
  | 'result'

type PlayerOpt = { id: string; name: string }

type Props = {
  artVariant: ArtVariantId
  phase: AssassinFinalePhase
  amAssassin: boolean
  pendingTargetId: string | null
  pendingTargetName: string | null
  targets: PlayerOpt[]
  winner: string | null | undefined
  /** Lokalnie potwierdzony cel (nie odsyłaj ponownie). */
  confirmedTargetName: string | null
  reducedMotion: boolean
  onPickTarget: (id: string) => void
  onConfirm: () => void
  onClearPick: () => void
  onStrikeDone: () => void
  onDismissResult: () => void
}

export function AssassinFinale(props: Props) {
  const {
    artVariant,
    phase,
    amAssassin,
    pendingTargetId,
    pendingTargetName,
    targets,
    winner,
    confirmedTargetName,
    reducedMotion,
    onPickTarget,
    onConfirm,
    onClearPick,
    onStrikeDone,
    onDismissResult,
  } = props

  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [slashDone, setSlashDone] = useState(false)

  const hit = winner === 'evil'
  const artKey: HitArtKey = hitArtFromPublicOutcome({ winner })
  const artSrc = hitArtSrc(artKey)
  const ravenArt = assassinDecisionForArt(artVariant)
  const slashOverlay = slashEffectForArt(artVariant)

  useEffect(() => {
    if (phase !== 'strike') {
      setSlashDone(false)
      return
    }
    const ms = reducedMotion ? 280 : 1100
    const t = window.setTimeout(() => {
      setSlashDone(true)
      onStrikeDone()
    }, ms)
    return () => window.clearTimeout(t)
  }, [phase, reducedMotion, onStrikeDone])

  useEffect(() => {
    if (phase !== 'result') return
    const root = dialogRef.current
    if (!root) return
    const focusable = root.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    focusable?.focus()
  }, [phase])

  if (phase === 'choose' || phase === 'awaiting') {
    return (
      <div
        className={[
          'assassin-finale',
          'assassin-finale-choose',
          amAssassin ? 'is-assassin' : 'is-spectator',
          phase === 'awaiting' ? 'is-awaiting' : '',
          reducedMotion ? 'reduce-motion' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-live="polite"
      >
        {amAssassin ? (
          <aside className="assassin-raven-panel" aria-hidden={false}>
            <img
              className="assassin-raven-art"
              src={ravenArt}
              alt=""
              draggable={false}
            />
            <div className="assassin-choose-copy">
              <p className="assassin-instruction" id={titleId}>
                Wybierz gracza, którego podejrzewasz o bycie Puchaczem
              </p>
              {phase === 'awaiting' ? (
                <p className="assassin-await">
                  Wysyłanie decyzji… czekamy na serwer
                </p>
              ) : pendingTargetId ? (
                <div className="assassin-confirm-row">
                  <p>
                    Cel:{' '}
                    <strong>{pendingTargetName ?? '—'}</strong>
                  </p>
                  <div className="assassin-confirm-actions">
                    <button
                      type="button"
                      className="primary assassin-confirm-btn"
                      onClick={onConfirm}
                    >
                      Potwierdź atak
                    </button>
                    <button
                      type="button"
                      className="quiet"
                      onClick={onClearPick}
                    >
                      Zmień
                    </button>
                  </div>
                </div>
              ) : (
                <p className="assassin-hint">
                  Kliknij sylwetkę przy stole, potem potwierdź.
                </p>
              )}
              {targets.length > 0 ? (
                <ul
                  className="assassin-target-list"
                  aria-labelledby={titleId}
                >
                  {targets.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        className={[
                          'assassin-target-btn',
                          pendingTargetId === t.id ? 'is-pending' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        disabled={phase === 'awaiting'}
                        aria-pressed={pendingTargetId === t.id}
                        onClick={() => onPickTarget(t.id)}
                      >
                        {t.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </aside>
        ) : (
          <div className="assassin-wait-banner" role="status">
            <p>Kruk szuka Puchacza — czekaj na decyzję</p>
          </div>
        )}
      </div>
    )
  }

  if (phase === 'strike') {
    return (
      <div
        className={[
          'assassin-finale',
          'assassin-finale-strike',
          reducedMotion ? 'reduce-motion' : '',
          slashDone ? 'slash-done' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        role="status"
        aria-live="assertive"
        aria-label="Rozstrzygnięcie ataku Kruka"
      >
        <div className="assassin-strike-veil" aria-hidden />
        <div className="assassin-strike-stage">
          {artSrc ? (
            <div className="assassin-slash-wrap" aria-hidden>
              <div className="assassin-slash-half top">
                <img src={artSrc} alt="" draggable={false} />
              </div>
              <div className="assassin-slash-half bottom">
                <img src={artSrc} alt="" draggable={false} />
              </div>
              {slashOverlay ? (
                <img
                  className="assassin-slash-overlay"
                  src={slashOverlay}
                  alt=""
                  draggable={false}
                />
              ) : null}
              <span className="assassin-slash-line" />
            </div>
          ) : (
            <div className="assassin-slash-wrap assassin-slash-neutral" aria-hidden>
              <div className="assassin-neutral-mark">?</div>
              <span className="assassin-slash-line" />
            </div>
          )}
          <p className="assassin-strike-caption">
            {confirmedTargetName
              ? `Cios w stronę ${confirmedTargetName}…`
              : 'Cios Kruka…'}
          </p>
        </div>
      </div>
    )
  }

  /* result */
  const sideLabel =
    winner === 'evil' ? 'ciemna strona' : winner === 'good' ? 'jasna strona' : '—'
  return (
    <div
      className={[
        'assassin-finale',
        'assassin-finale-result',
        reducedMotion ? 'reduce-motion' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="assassin-strike-veil soft" aria-hidden />
      <div
        className="assassin-result-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={dialogRef}
      >
        <h2 id={titleId}>Koniec rady</h2>
        {amAssassin ? (
          <p>
            {hit
              ? 'Trafiłeś Puchacza. Ciemna strona wygrywa.'
              : 'Pudło — to nie był Puchacz. Jasna strona wygrywa.'}
          </p>
        ) : (
          <p>
            {hit
              ? 'Kruk trafił Puchacza. Wygrywa ciemna strona.'
              : 'Kruk spudłował. Wygrywa jasna strona.'}
          </p>
        )}
        {confirmedTargetName ? (
          <p className="assassin-result-meta">
            Cel: <strong>{confirmedTargetName}</strong>
          </p>
        ) : null}
        <p className="assassin-result-winner">
          Zwycięzca: <strong>{sideLabel}</strong>
        </p>
        <button
          type="button"
          className="primary assassin-result-close"
          onClick={onDismissResult}
        >
          Zamknij
        </button>
      </div>
    </div>
  )
}

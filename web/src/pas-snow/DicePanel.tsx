/**
 * Konfiguracja kości dla MG (zlecenie + opcjonalny rzut próbny).
 * Gracz NIE widzi tego panelu — wykonuje tylko przepis z requestu.
 */
import { useState } from 'react'
import {
  describeTotal,
  type ClassicDieSpec,
  type ClassicRollResult,
  type K64RollResult,
} from './dice'
import {
  defaultClassicSpecs,
  executeRecipe,
  type DiceRecipe,
} from './diceRecipe'

type Props = {
  recipe: DiceRecipe
  onChange: (recipe: DiceRecipe) => void
  disabled?: boolean
}

export function DicePanel({
  recipe,
  onChange,
  disabled = false,
}: Props) {
  const [k64Result, setK64Result] = useState<K64RollResult | null>(null)
  const [classicResult, setClassicResult] = useState<ClassicRollResult | null>(
    null,
  )

  function setSystem(kind: DiceRecipe['kind']) {
    if (kind === 'k6-4') {
      onChange({
        kind: 'k6-4',
        count: recipe.kind === 'k6-4' ? recipe.count : 4,
      })
      return
    }
    onChange({
      kind: 'classic',
      specs:
        recipe.kind === 'classic' ? recipe.specs : defaultClassicSpecs(),
    })
  }

  function doTrialRoll() {
    // Rzut próbny tylko na ekranie MG — bez wpisu do dziennika sesji.
    const outcome = executeRecipe(recipe)
    if (outcome.kind === 'k6-4') {
      setK64Result(outcome.result)
      setClassicResult(null)
    } else {
      setClassicResult(outcome.result)
      setK64Result(null)
    }
  }

  const desc = k64Result ? describeTotal(k64Result.total) : null
  const specs: ClassicDieSpec[] =
    recipe.kind === 'classic' ? recipe.specs : defaultClassicSpecs()

  return (
    <div className="panel dice-systems">
      <h2>Kości zlecenia</h2>
      <label>
        System{' '}
        <select
          value={recipe.kind}
          disabled={disabled}
          onChange={(e) => setSystem(e.target.value as DiceRecipe['kind'])}
        >
          <option value="k6-4">K6-4</option>
          <option value="classic">Klasyczny (K2…K100)</option>
        </select>
      </label>

      {recipe.kind === 'k6-4' ? (
        <label>
          Liczba kości (domyślnie 4)
          <input
            type="number"
            min={1}
            max={100}
            disabled={disabled}
            value={recipe.count}
            onChange={(e) =>
              onChange({
                kind: 'k6-4',
                count: Math.max(1, Math.min(100, Number(e.target.value) || 4)),
              })
            }
          />
        </label>
      ) : (
        <div className="classic-counts">
          {specs.map((spec, index) => (
            <label key={spec.sides}>
              K{spec.sides}
              <input
                type="number"
                min={0}
                max={99}
                disabled={disabled}
                value={spec.count}
                onChange={(e) => {
                  const next = [...specs]
                  next[index] = {
                    ...spec,
                    count: Math.max(0, Number(e.target.value) || 0),
                  }
                  onChange({ kind: 'classic', specs: next })
                }}
              />
            </label>
          ))}
        </div>
      )}

      <button type="button" disabled={disabled} onClick={doTrialRoll}>
        Rzut próbny (tylko MG)
      </button>

      {k64Result ? (
        <div className={'dice-outcome desc-' + (desc?.className ?? '')}>
          <p className="result">
            Suma: {k64Result.total}
            {desc ? ` — ${desc.text}` : ''}
          </p>
          <div className="k64-faces" aria-label="Wyniki kości">
            {k64Result.dice.map((die, di) => (
              <span key={di} className={'k64-die type-' + die.type}>
                {die.rolls.map((face, fi) => (
                  <span
                    key={fi}
                    className={
                      'k64-face' +
                      (face.mark === 'negative'
                        ? ' mark-negative'
                        : face.mark === 'bonus'
                          ? ' mark-bonus'
                          : '')
                    }
                  >
                    {face.value}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {classicResult ? (
        <div className="dice-outcome">
          <p className="result">Suma: {classicResult.total}</p>
          <div className="k64-faces">
            {classicResult.faces.map((face, i) => (
              <span key={i} className="k64-face">
                k{face.sides}:{face.value}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

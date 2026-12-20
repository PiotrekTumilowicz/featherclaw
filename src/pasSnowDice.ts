/**
 * Rzut kości po stronie serwera — ten sam przepis co klient (k6-4 / classic).
 * Gracz nie przysyła wyniku; serwer losuje, żeby rzut dało się zapisać raz.
 */
const CLASSIC_SIDES = [2, 4, 6, 8, 10, 12, 20, 100] as const;

export type DiceRecipe =
  | { kind: "k6-4"; count: number }
  | { kind: "classic"; specs: Array<{ sides: number; count: number }> };

function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function describeTotal(total: number): string {
  if (total === 14) return "Doskonale przeciętny rzut";
  if (total >= 15 && total <= 16) return "Górne granice normy";
  if (total >= 17 && total <= 18) return "Rzut odrobinę powyżej przeciętnej";
  if (total >= 19 && total <= 22) return "Rzut powyżej przeciętnej";
  if (total >= 23 && total <= 26) return "Rzut znacznie powyżej przeciętnej";
  if (total >= 27 && total <= 34) return "Krytycznie wysoki rzut";
  if (total >= 35 && total <= 40) return "Ekstremalnie wysoki rzut";
  if (total >= 41) {
    const repetitions = 1 + Math.ceil((total - 40) / 5);
    const words = Array(repetitions).fill("ekstremalnie");
    words[0] = "Ekstremalnie";
    return words.join(" ") + " wysoki rzut";
  }
  if (total >= 12 && total <= 13) return "Dolne granice normy";
  if (total >= 10 && total <= 11) return "Rzut odrobinę poniżej przeciętnej";
  if (total >= 6 && total <= 9) return "Rzut poniżej przeciętnej";
  if (total >= 2 && total <= 5) return "Rzut znacznie poniżej przeciętnej";
  if (total >= -6 && total <= 1) return "Krytycznie niski rzut";
  if (total >= -12 && total <= -7) return "Ekstremalnie niski rzut";
  const repetitions = 1 + Math.ceil((-12 - total) / 5);
  const words = Array(repetitions).fill("ekstremalnie");
  words[0] = "Ekstremalnie";
  return words.join(" ") + " niski rzut";
}

function rollK64(diceCount: number): { total: number; faces: number[] } {
  const n = Math.max(1, Math.min(100, Math.floor(diceCount)));
  let total = 0;
  const faces: number[] = [];
  for (let d = 0; d < n; d++) {
    const first = rollD6();
    faces.push(first);
    if (first >= 2 && first <= 5) {
      total += first;
    } else if (first === 1) {
      let ones = 1;
      for (;;) {
        const value = rollD6();
        faces.push(value);
        if (value === 1) ones++;
        else {
          total += value - 5 * ones;
          break;
        }
      }
    } else {
      let sixes = 1;
      for (;;) {
        const value = rollD6();
        faces.push(value);
        if (value === 6) sixes++;
        else {
          total += value + 5 * sixes;
          break;
        }
      }
    }
  }
  return { total, faces };
}

export function parseRecipe(raw: unknown): DiceRecipe | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as {
    kind?: string;
    count?: number;
    specs?: Array<{ sides: number; count: number }>;
    dice?: number[];
  };
  if (r.kind === "k6-4" && typeof r.count === "number") {
    return { kind: "k6-4", count: Math.max(1, Math.min(100, r.count)) };
  }
  if (r.kind === "classic" && Array.isArray(r.specs)) {
    return { kind: "classic", specs: r.specs };
  }
  if (Array.isArray(r.dice)) {
    const counts = new Map<number, number>();
    for (const size of r.dice.filter(Boolean)) {
      counts.set(size, (counts.get(size) ?? 0) + 1);
    }
    return {
      kind: "classic",
      specs: CLASSIC_SIDES.map((sides) => ({
        sides,
        count: counts.get(sides) ?? 0,
      })),
    };
  }
  return null;
}

export function executeRecipeSummary(recipe: DiceRecipe): string {
  if (recipe.kind === "k6-4") {
    const result = rollK64(recipe.count);
    return `suma ${result.total} · ${describeTotal(result.total)} · [${result.faces.join(", ")}]`;
  }
  const active = recipe.specs.filter((s) => s.count > 0 && s.sides > 1);
  const faces: Array<{ sides: number; value: number }> = [];
  let total = 0;
  for (const s of active) {
    const count = Math.max(0, Math.floor(s.count));
    for (let i = 0; i < count; i++) {
      const value = Math.floor(Math.random() * s.sides) + 1;
      faces.push({ sides: s.sides, value });
      total += value;
    }
  }
  if (faces.length < 1) {
    throw new Error("brak kości w przepisie");
  }
  const shown = faces.map((f) => `k${f.sides}:${f.value}`).join(" · ");
  return `suma ${total} · ${shown}`;
}

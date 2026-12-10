/**
 * Seed bestiariusza i klas — przykłady z notatek (wampir, złodziej, nowoprzybyły).
 */
import type { BestiaryTemplate, ClassModifier } from './types'

/** Zawsze doliczana przy computeStats — start „niskich” atrybutów. */
export const NEWCOMER_CLASS_ID = 'nowoprzybyly'

export const DEFAULT_TEMPLATES: BestiaryTemplate[] = [
  {
    id: 'human',
    name: 'Człowiek',
    description: 'Uniwersalny szablon startowy (~100 pkt).',
    attributes: { sila: 100, zrecznosc: 100, inteligencja: 100, charyzma: 100 },
    skills: {},
  },
  {
    id: 'wampir',
    name: 'Wampir',
    description: 'Pije krew.',
    attributes: { sila: 200, zrecznosc: 120, inteligencja: 110, charyzma: 90 },
    skills: { 'wyssanie krwi': 2 },
  },
]

export const DEFAULT_CLASSES: ClassModifier[] = [
  {
    id: NEWCOMER_CLASS_ID,
    name: 'Nowoprzybyły',
    description: 'Każdy bohater startuje z obniżonymi atrybutami (−20).',
    attributes: { sila: -20, zrecznosc: -20, inteligencja: -20, charyzma: -20 },
    skills: {},
  },
  {
    id: 'zlodziej',
    name: 'Złodziej',
    description: 'Szybki, cichy, zręczny.',
    attributes: { sila: -20, zrecznosc: 30, inteligencja: 10, charyzma: 20 },
    skills: {
      'otwieranie zamków': 1,
      'skradanie się': 1,
      'krótkie ostrza': 1,
    },
  },
  {
    id: 'wojownik',
    name: 'Wojownik',
    description: 'Siła i krótkie ostrza.',
    attributes: { sila: 30, zrecznosc: 10, inteligencja: -10, charyzma: 0 },
    skills: { 'krótkie ostrza': 1, 'broń dystansowa': 0 },
  },
]

/**
 * Seed ras (szablon bestiariusza), klas i bohaterów sesji (Gustaw / Imogen).
 * Rasa ≠ zawsze człowiek — elf, krasnolud, bestie itd.
 */
import type { BestiaryTemplate, ClassModifier, Hero } from './types'

/** Zawsze doliczana przy computeStats — start „niskich” atrybutów. */
export const NEWCOMER_CLASS_ID = 'nowoprzybyly'

export const DEFAULT_TEMPLATES: BestiaryTemplate[] = [
  {
    id: 'human',
    name: 'Człowiek',
    description: 'Rasa startowa (~100 pkt na atrybut).',
    attributes: { sila: 100, zrecznosc: 100, inteligencja: 100, charyzma: 100 },
    skills: {},
  },
  {
    id: 'elf',
    name: 'Elf',
    description: 'Zręczny i spostrzegawczy, mniej krzepki.',
    attributes: { sila: 85, zrecznosc: 120, inteligencja: 110, charyzma: 105 },
    skills: { spostrzegawczosc: 1, 'broń dystansowa': 1 },
  },
  {
    id: 'krasnolud',
    name: 'Krasnolud',
    description: 'Twardy i silny, mniej zwinny.',
    attributes: { sila: 120, zrecznosc: 80, inteligencja: 95, charyzma: 90 },
    skills: { 'krótkie ostrza': 1 },
  },
  {
    id: 'wampir',
    name: 'Wampir',
    description: 'Pije krew.',
    attributes: { sila: 200, zrecznosc: 120, inteligencja: 110, charyzma: 90 },
    skills: { 'wyssanie krwi': 2 },
  },
  {
    id: 'wilk',
    name: 'Wilk',
    description: 'Drapieżnik z lasu koło Cichobrzegu.',
    attributes: { sila: 140, zrecznosc: 150, inteligencja: 40, charyzma: 30 },
    skills: { tropienie: 2, ugryzienie: 2 },
  },
  {
    id: 'bandyta',
    name: 'Bandyta',
    description: 'Pospolity rabuś / najemnik.',
    attributes: { sila: 110, zrecznosc: 100, inteligencja: 70, charyzma: 60 },
    skills: { 'krótkie ostrza': 1 },
  },
  {
    id: 'duch',
    name: 'Duch',
    description: 'Nietypowy byt — trudny do trafienia.',
    attributes: { sila: 40, zrecznosc: 130, inteligencja: 120, charyzma: 80 },
    skills: { przestraszenie: 2 },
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
  {
    id: 'odkrywca',
    name: 'Odkrywca',
    description: 'Tropienie, spostrzegawczość, podróże.',
    attributes: { sila: 5, zrecznosc: 15, inteligencja: 15, charyzma: 5 },
    skills: { tropienie: 1, spostrzegawczosc: 1 },
  },
]

/** Bohaterowie sesji — Gustaw (Piter) i Imogen. Katalog v4 dopisywany niżej. */
const SESSION_HEROES: Hero[] = [
  {
    id: 'hero-gustaw',
    name: 'Gustaw',
    templateId: 'human',
    classIds: ['wojownik'],
    accountNick: 'Piter',
    tokenKey: 'G',
    role: 'player',
    hp: 20,
    hpMax: 20,
    notes: 'Gracz: Piter.',
    inventory: ['Latarnia × 1', 'Lina × 1'],
    attributeOverrides: {},
    skillOverrides: {},
  },
  {
    id: 'hero-imogen',
    name: 'Imogen',
    templateId: 'human',
    classIds: ['odkrywca'],
    accountNick: 'Asia',
    tokenKey: 'I',
    role: 'player',
    hp: 18,
    hpMax: 18,
    notes: 'Gracz: Asia.',
    inventory: ['Notes × 1'],
    attributeOverrides: {},
    skillOverrides: {},
  },
]

/** Katalog v4: NPC i potwory jako karty, bez fikcyjnych statystyk makiety. */
const V4_CAST_HEROES: Hero[] = [
  ['cultist', 'Wyznawca', 'CU', 'npc', 'human'],
  ['captain', 'Kapitan', 'CP', 'npc', 'human'],
  ['guard', 'Strażnik', 'GD', 'npc', 'human'],
  ['herbalist', 'Zielarka', 'ZL', 'npc', 'human'],
  ['smith', 'Kowal', 'KW', 'npc', 'human'],
  ['innkeeper', 'Karczmarka', 'KR', 'npc', 'human'],
  ['merchant', 'Kupiec', 'KC', 'npc', 'human'],
  ['witch', 'Wiedźma', 'WD', 'npc', 'human'],
  ['hunter', 'Łowca', 'LW', 'npc', 'human'],
  ['priestess', 'Kapłanka', 'KP', 'npc', 'human'],
  ['pirate', 'Pirat', 'PR', 'npc', 'human'],
  ['alchemist', 'Alchemiczka', 'AL', 'npc', 'human'],
  ['dwarf', 'Krasnolud', 'DZ', 'npc', 'krasnolud'],
  ['elf', 'Elfka', 'EL', 'npc', 'elf'],
  ['knight', 'Rycerz', 'RY', 'npc', 'human'],
  ['queen', 'Królowa', 'QN', 'npc', 'human'],
  ['monk', 'Mnich', 'MN', 'npc', 'human'],
  ['bard', 'Bardka', 'BA', 'npc', 'human'],
  ['necromancer', 'Nekromanta', 'NK', 'npc', 'human'],
  ['oracle', 'Wyrocznia', 'OR', 'npc', 'human'],
  ['bandit', 'Bandyta', 'BD', 'npc', 'bandyta'],
  ['druid', 'Druidka', 'DR', 'npc', 'human'],
  ['wolf', 'Wilk', 'WF', 'monster', 'wilk'],
  ['spider', 'Pająk', 'PJ', 'monster', 'human'],
  ['ghost', 'Duch', 'DH', 'monster', 'human'],
  ['slime', 'Szlam', 'SZ', 'monster', 'human'],
  ['bat', 'Nietoperz', 'NT', 'monster', 'human'],
  ['skeleton', 'Szkielet', 'SK', 'monster', 'human'],
  ['goblin', 'Goblin', 'GB', 'monster', 'human'],
  ['dragon', 'Smok', 'SM', 'monster', 'human'],
].map(([avatarId, name, tokenKey, role, templateId]) => ({
  id: 'hero-v4-' + avatarId,
  name,
  templateId,
  classIds: [],
  tokenKey,
  role: role as 'npc' | 'monster',
  avatarId,
  hp: 10,
  hpMax: 10,
  inventory: [],
}))

export const DEFAULT_HEROES: Hero[] = [...SESSION_HEROES, ...V4_CAST_HEROES]

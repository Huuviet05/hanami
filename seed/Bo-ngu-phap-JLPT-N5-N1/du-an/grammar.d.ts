export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
export interface GrammarEntry {
  id: string
  level: JlptLevel
  unit: number
  unit_title_vi: string
  stt: number
  stt_unit: number
  structure: string
  meaning_vi: string
  example_ja: string
  example_vi: string
}
export type GrammarList = GrammarEntry[]

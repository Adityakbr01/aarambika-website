import type { MouseEvent } from 'react'

export type SpaceFocus = 'hall' | 'rooftop'

export interface JourneyHomeOptions {
  activeStage: number
  stageActive: boolean
  spaceFocus: SpaceFocus
  diningDusk: boolean
  reducedMotion: boolean
}

/** Handler factory for in-page journey anchors. */
export type JumpTo = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => void

export interface StageFact {
  label: string
  value: string
}

export interface DetailNote {
  n: string
  title: string
  text: string
}

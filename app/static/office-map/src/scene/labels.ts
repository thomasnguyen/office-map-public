// 3D labels (drei <Html>) render into a layer React owns, next to the canvas. With drei's default target they try
// to remove themselves from the canvas wrapper after R3F has already torn it down, which throws on unmount.
import { createContext, useContext, type RefObject } from 'react'

export const LabelLayer = createContext<RefObject<HTMLDivElement | null> | null>(null)
/** drei types `portal` as RefObject<HTMLElement>; the layer is mounted before any label renders */
export const useLabelLayer = () => (useContext(LabelLayer) ?? undefined) as RefObject<HTMLElement> | undefined

// 3D labels (drei <Html>) render into a layer React owns, next to the canvas. With drei's default target they try
// to remove themselves from the canvas wrapper after R3F has already torn it down, which throws on unmount.
import { createContext, useContext, type RefObject } from 'react'
import { Vector3, type Camera, type Object3D } from 'three'

export const LabelLayer = createContext<RefObject<HTMLDivElement | null> | null>(null)
/** drei types `portal` as RefObject<HTMLElement>; the layer is mounted before any label renders */
export const useLabelLayer = () => (useContext(LabelLayer) ?? undefined) as RefObject<HTMLElement> | undefined

const v = new Vector3()
/** where a label goes on screen, on whole pixels: text set on half a pixel looks soft */
export function crisp(el: Object3D, camera: Camera, size: { width: number; height: number }): [number, number] {
  v.setFromMatrixPosition(el.matrixWorld).project(camera)
  return [Math.round((v.x * size.width) / 2 + size.width / 2), Math.round((-v.y * size.height) / 2 + size.height / 2)]
}

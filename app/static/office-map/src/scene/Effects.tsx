// The two full-screen passes: soft contact shading and edge smoothing. In a file of their own so their code (a
// fifth of the bundle) is fetched beside the rest instead of in front of it; the map's first frames draw without
// them and they join as soon as they arrive.
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing'
import { useEffect } from 'react'
import * as THREE from 'three'
import { wake } from './motion'

export default function Effects({ ao, aoColor, aoRadius }: { ao: number; aoColor: string; aoRadius: number }) {
  useEffect(() => wake(300), [])
  return (
    <EffectComposer multisampling={4} enableNormalPass={false} frameBufferType={THREE.UnsignedByteType}>
      <N8AO halfRes aoRadius={aoRadius} distanceFalloff={1} intensity={ao} quality="high" color={aoColor} />
      <SMAA />
    </EffectComposer>
  )
}

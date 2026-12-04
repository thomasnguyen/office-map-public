// The builder's live 3D preview: the app's own scene (scene/Scene.tsx), mounted as it is. The draft is
// already the page's office (setOffice in builder/state.ts), so this is exactly what the queue page will
// show after Save. The scene works its walls out when it mounts, so a pause after an edit remounts it.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { officeRev, onOfficeChange, type FloorId } from '../data/office'
import { Scene } from '../scene/Scene'
import { useStore } from '../store'

export const useOfficeRev = () => useSyncExternalStore(onOfficeChange, officeRev)

/** how long the plan has to sit still before the preview redraws, ms */
const SETTLE = 350

export function Preview({ floor }: { floor: FloorId }) {
  const rev = useOfficeRev()
  const [shown, setShown] = useState(rev)
  useEffect(() => {
    const t = setTimeout(() => setShown(rev), SETTLE)
    return () => clearTimeout(t)
  }, [rev])
  // the preview shows the floor being edited, from the overview
  useEffect(() => {
    useStore.setState((s) => ({ view: floor, selectedRoom: null, selectedTicket: null, activeInsight: null, focus: null, focusN: s.focusN + 1 }))
  }, [floor])
  return (
    <div className="b-preview-canvas" data-testid="builder-preview" data-rev={shown}>
      <Scene key={shown} />
    </div>
  )
}

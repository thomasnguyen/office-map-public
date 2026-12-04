// Whether the "Repeat problems" list is tucked away as a pill. Shared by the list (ui/Insights.tsx) and the
// request list (ui/Queue.tsx): inside Jira the map is about 720px wide, so the two lists take turns.
import { create } from 'zustand'

/** the app's frame in Jira is about 1040px wide; from 1280px the map has room for both lists */
export const NARROW = () => window.innerWidth < 1280

export const useRepeatList = create<{ hidden: boolean; setHidden: (hidden: boolean) => void }>((set) => ({
  hidden: NARROW(),
  setHidden: (hidden) => set({ hidden }),
}))

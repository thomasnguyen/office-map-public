// Whether the "Repeat problems" list is tucked away as a pill. Shared by the list (ui/Insights.tsx) and the
// request list (ui/Queue.tsx): inside Jira the map is about 720px wide, so the two lists take turns.
import { create } from 'zustand'

/** the app's frame in Jira is about 1040px wide (about 1360px with Jira's sidebar folded); from 1500px the map has room for both lists without the model shrinking */
export const NARROW = () => window.innerWidth < 1500

export const useRepeatList = create<{ hidden: boolean; setHidden: (hidden: boolean) => void }>((set) => ({
  hidden: NARROW(),
  setHidden: (hidden) => set({ hidden }),
}))

# 36-one-click-tour: One click to try it, and a tour inside the app

Owner's call, 2026-12-04: "That's too long. Make it shorter, make the judges' job easier; they have a thousand
entries." Goal: a judge never needs to read a guide. Install, open the queue page, one click, and the app shows them
around.

1. **One-click start.** On the queue page, when no space is chosen and the person can administer the space, replace
   the setup prompt's first impression with one primary button: **Try it with sample data**. It chooses this space and
   the best request type (brief 31/33's `pickRequestType` order: a fillable maintenance-like type), then loads the
   sample office (brief 05/21/33 code). One quiet secondary link keeps the manual path ("Choose a request type
   instead"). Non-admins see nothing new. On a space that already has the sample office, nothing changes.
2. **The tour.** After the sample loads (and whenever the sample office is present, until dismissed), a small,
   calm checklist panel: "Take the tour · 5 steps", each a one-line action that does it when clicked and ticks when
   done:
   1. **See both floors** (switches to Both floors)
   2. **Find the repeat problem** (opens the Level 2 Bathrooms pipe view, with the hedged hint)
   3. **Read a room note** (opens Harbour's panel; if no approved note exists, its line says so and offers Resolve)
   4. **Report from the help center** (opens the space's help center report form in a new tab, with one line: "click
      the Kitchen, pick Plumbing")
   5. **Ask Office Map** (opens the chat with "What keeps breaking in the office?" sent)
   Dismissable ("Hide tour"), remembered per person (Forge KVS or localStorage), reopenable from the bar menu. No
   tooltips chasing the mouse, no confetti; at home in Jira (prototype DESIGN.md, eye-candy and craft-floor rules).
3. **Docs, last:** after the orchestrator syncs main into this lane (lane 35 adds the public guide), cut
   `docs/devpost/story.md`'s "How to test it" to three numbered lines plus the guide link, and put the same short
   start at the top of `docs/judges.md` (the full guide stays below as reference). Rebuild the guide page with
   `node docs/legal/build-judges.mjs`.

Prove it on the demo site with the env lock: FAC must keep working, the one-click start shown by clearing the space
setting (`space:clear`) and putting it back to FAC request type 44 after; the tour's five steps clicked through with
screenshots. Add drive actions (`try`, `tour:<n>`) and a feature-map section.

Done when:
- On the demo site, from no space chosen: one click loads the sample office and the tour appears; all five tour steps
  work (screenshots); FAC setting restored; the gate passes; the Devpost "How to test it" is three lines.

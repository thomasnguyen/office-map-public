# 11-design-pass: Design pass on the real app against the prototype

Bring the Forge app up to the prototype's finish (`../office-map-poc/DESIGN.md`, `../office-map-poc/.design/shots/after-fable-2/`). Use the eye-candy critic: `node ../office-map-poc/.kiro/skills/eye-candy/scripts/critique.mjs --critic astra ...` on judge-path shots.

Done when:
- Astra's camera-readiness score on the judge-path shots is at least 8, saved in the report.

### Icons and app icon (added 2026-12-04)
- Port the prototype's icon set: `../office-map-poc/src/ui/icons.tsx` (25 icons on a 20px grid, 1.5px stroke; request kinds use their own icons, not dots; room note is the green checked note). Preview: `office-map-poc/public/art/icons/sheet.png`.
- App icon is direction B (two floor plates, teal marker, navy tile): `office-map-poc/public/art/app-icon.svg` for the UI header, `office-map-poc/public/art/app-icon-1024.png` for the Forge app icon. Setting the app's icon in the developer console is a human step; say so in the report.


### Coordinator note (2026-12-04T07:19)
Merged in speed mode at Astra 7/10; the remaining faults were scene-only and went to lane 15, which carries the >= 8 target. Gate 2026-12-04T07-17-11 PASS. Owner: upload app/assets/app-icon-1024.png in the developer console.

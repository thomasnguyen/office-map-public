# 01-forge-hello-3d: Forge app: the prototype's 3D office on a JSM queue page, deployed to the dev site

The riskiest unknown first: does the 3D map run well inside a Forge Custom UI iframe on a real site?

- Create the Forge app in `app/` (Custom UI, React + Vite, TypeScript). Module: `jiraServiceManagement:queuePage` titled "Office Map". Keep the manifest minimal.
- Port the 3D scene from `../office-map-poc/src/scene/` and the sample office from `../office-map-poc/src/data/office.ts` with the sample tickets. No Jira data yet; sample data is fine.
- `app/package.json` scripts: `typecheck`, `build` (builds the Custom UI into the resource folder), `test` (can be a placeholder that passes).
- Deploy to development and install on the dev site (`forge install --non-interactive --site <devSite from factory/config.local.json> --product jira`; if install needs a human, say so).

Done when:
- `forge lint` passes, `npm run typecheck` and `npm run build` pass in `app/`.
- `forge deploy -e development` succeeds.
- The report states the installed URL of the queue page, or the exact human step still needed.
- Frame rate note: the report states whether the scene renders and roughly how smooth it is, from a screenshot or the deploy logs. Unknown is allowed but must be said.

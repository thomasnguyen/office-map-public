# 32-judges-doc

`docs/judges.md`: the judges' setup doc, 8 parts in the brief's order. Linked from README.md (under the intro, and in
the project map) and FOR-REVIEWERS.md (replaces the "DRAFT: an install link" line).

Checks:
- `node factory/copy-lint.mjs`: clean.
- Every button label was checked against the code: `ui/Queue.tsx`, `ui/Insights.tsx`, `ui/RoomNotes.tsx`,
  `ui/AgentChat.tsx`, `builder/Builder.tsx`, `builder/Upload.tsx`, `portal/PortalPanel.tsx`,
  `portal/PortalRoomNote.tsx`, `App.tsx`. Permissions are copied from `app/manifest.yml`, one line each.
- The 5 screenshots it reuses from `app/proof/` exist and show what a judge sees with the sample office loaded.

Still open:
- The install link (from `factory/state/install-link.txt`) is in docs/judges.md, README.md and FOR-REVIEWERS.md as a reference link `[install]`, so the 1,475-character URL sits once at the bottom of each file.
- Part 3 is written from brief 31 ("Use this space for Office Map", "Office Map uses <Space> · Change"), which wasn't
  merged when this was written. Check the labels once it is.
- Five TODO screenshots (`docs/img/judges-consent.png`, `-space-picker`, `-sample-loaded`, `-upload`, `-chat-panel`)
  wait for brief 33's fresh-site run.
- Not checked on a site: the Jira uninstall path label ("Settings › Apps › Manage apps") and the Confluence insert
  label, which are Atlassian's, not ours.

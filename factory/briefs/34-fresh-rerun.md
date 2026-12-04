# 34-fresh-rerun: Fresh site, re-run what failed; chat fills only what it should

Follow-up to 33 (merged; production deployed with its fixes at the start of this lane).

1. On thomasnguyen.atlassian.net (space Workplace, WOR), production queue page from `app/proof/33-REPORT.md`:
   **Remove sample requests › Delete 25 sample requests › Load sample office**. Expect some samples moved to a Done
   status and the bar saying "Workplace". Then tour step 3: Resolve a Harbour request, "What fixed it?", **Approve and
   save**, the green note mark. Leave the note there (it's sample data on the owner's test site; the note text starts
   with "Sample:" if the form allows).
2. Re-shoot `docs/img/judges-sample-loaded.png` (and any judges shot that now differs); in `docs/judges.md` make part 4's
   empty-space line use the space's name; make sure the doc matches what production now does.
3. Hardening from the 33 review, in code (unit tests, local only): when create-request (chat/Rovo) fills required
   fields, fill a required text field only if its name looks like a place (where/location/room/area/floor); otherwise
   fall back to a plain issue as before. The chat's confirm card names any values Office Map fills in for you
   ("Also sets: What type of maintenance issue is it? Minor repair · Priority: Medium"). The sample loader may keep
   filling as it does now.
4. Report; I deploy production; then you try the chat's raise request once on WOR, delete what it made by key, and
   finish the report.

Done when:
- Sample office on WOR shows resolved samples, a room note saved through Resolve, re-shot judges screenshots, the
  hardening tested, and (after my deploy) a chat raise request on WOR that lands as a help-center request.

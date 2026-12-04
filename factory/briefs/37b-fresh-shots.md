# 37b-fresh-shots: brief 37 item 6, the guide screenshots from the fresh site

Follow-up to 36 (merged, production deployed). From the Fable review, ranked by what a judge notices first:

1. **The wait.** While the sample office loads (up to a minute), the loading line says what to do meanwhile ("Meanwhile,
   try See both floors"), and that step is clickable.
2. **Step 3 shows a note in one click.** The sample office seeds one approved room note for Harbour, labelled sample
   ("Sample note: …", from one of its resolved sample requests), and Remove sample requests deletes it with the rest
   (only notes the sample made, tracked like the sample requests). Keep the Resolve offer for when there's no note.
3. **Step 5 opens at the start of the answer**, not scrolled to the bottom mid-sentence.
4. **Step 4's line** fits one row at 1040 px (cut the "Add me" clause).
5. **First steps everywhere:** README.md, FOR-REVIEWERS.md ("Thirty seconds in the app") and docs/pitch/one-pager.md
   give the new short start (install, Queues › Office Map, Try it with sample data, the tour). Rebuild the guide page.
6. **Fresh-site shots:** re-shoot `docs/img/judges-try-it.png` and `judges-tour.png` on thomasnguyen.atlassian.net
   (production, after the orchestrator deploys this lane), so no 70-week-old demo requests show. To get the start
   there, clear the space setting the way 36's `space:clear` does (Workplace, WOR), use Try it, and leave the site with
   the sample office loaded and WOR chosen.

Done when: 1-5 proven on the demo site with the env lock (FAC request type 44 restored, census unchanged) and the gate
passes; then, after the orchestrator's production deploy, 6 on the fresh site.

# 16-judge-path-restore: The test robot leaves real requests as it found them

The judge-path test's "place on map" step puts a pin on the first real open request on the demo site (FAC-272, then FAC-268) and leaves the `officeMap.location` property there. The gate runs it on every lane, so real requests keep getting changed.

- Before placing, read the request's current `officeMap.location` (or note it's absent). After the reload check, put it back exactly: restore the old value, or delete the property if there wasn't one. Do this in a `finally`, so a failed run restores too.
- Prefer a sample request (summary starts "Sample:", label `office-map-sample`) when one is open; fall back to a real one only with the restore.
- Same for `drive.mjs place:` when it's pointed at a request that isn't sample: print a warning and restore with `--restore`, or refuse without `--force`.
- Clean up what's there now: list FAC requests that have `officeMap.location` (JQL `officeMapRoom IS NOT EMPTY`), and for the ones the test robot placed (FAC-272, FAC-268 and any other non-sample request whose spot is Level 1 · Open office from a test run), ask the coordinator in the report rather than deleting, unless the report trail clearly shows the robot placed it.

Done when:
- Two gate-style runs of judge-path leave the census of `officeMap.location` values on FAC identical before and after.


### Coordinator note (2026-12-04T07:22)
Merged: the coordinator resolved conflicts with 11 (kept both: the restore wrapper plus 11's showList; drive flags and finally blocks combined). Gate PASS with 'read officeMap.location on 21 listed ... put back'. The last leftover (FAC-272 from the 07:17 gate run for 11) was removed by the coordinator under the lock; the census is 0 locations, SAME as census-final.

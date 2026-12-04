# 05-sample-office: "Load sample office" button for an empty judge site

Judges install on an empty site. One button creates the sample office's requests (from `../office-map-poc/src/data/tickets.ts`) in the site's Facilities project, with spots and a few resolved ones, labelled "Sample" in their summary or a label. A second button removes exactly what it created.

Done when:
- On the dev site, one click makes the map look like the prototype's sample office; undo removes only those requests.

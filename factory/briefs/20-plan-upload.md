# 20-plan-upload: Upload a floor plan; the rooms come back traced

Builds on 19's room builder. In the builder, "Upload a floor plan" takes a PNG, JPEG or one-page PDF. A vision model traces the rooms (rectangles, names where the plan has labels, a guessed kind) and doors, scaled to the footprint the admin enters. The result opens in the builder as a draft for the admin to fix, never saved without their review.

- The model call needs a key and external egress from Forge: declare the external fetch permission in the manifest and keep the key in an encrypted Forge variable (`forge variables set --encrypt`). Never in code, logs or the repo. Setting the key is the owner's step; say exactly which command.
- Honest UI: "Traced automatically, check every room before saving." Show the uploaded image faintly under the grid so the admin can compare.

Done when:
- On the demo site, uploading a test floor-plan image gives a draft with roughly the right rooms in the builder (shot of the image beside the traced draft), the admin can fix and save it, and the 3D view shows it.

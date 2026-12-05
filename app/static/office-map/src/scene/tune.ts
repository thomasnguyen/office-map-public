// The look's numbers in one place (design round 3, lane A): light, heat wash, pins, and the two-floor view.
// Chosen on two taste sheets (.design/sheets/scene-r3-pipe, .design/sheets/scene-r3-rest): variant C won both.

export const TUNE = {
  /** how much of the map's height the stacked pair fills in the two-floor view */
  pairFill: 0.72,
  /** the camera's glide into the two-floor view, ms */
  pairMs: 640,
  /** the glass office in the two-floor view: the wall-top caps go (at part strength they smeared), navy hairlines stay */
  ghostCaps: 0,
  ghostLines: 0.8,
  ghostEdge: 0.7,
  /** the teal wash on the pair's floors: half what it was, so teal pins stand off it */
  pairWash: 0.11,
  /** the riser's radius, metres */
  pipeR: 0.125,
  // light: a firmer key shadow and a little less fill than round 2, so white furniture has an edge on white floors
  hemi: 0.33,
  sun: 3.3,
  shadow: 0.84,
  ao: 4.4,
  /** the soft shadow the base board lays on the mat */
  boardShadow: 0.6,
  // heat: amber, orange, red. fill is the wash over the floor; line is a keyline just inside the walls, which is
  // what makes a heated room read as marked on a drawing and not as a floor finish
  heat: ['#000000', '#ffb000', '#ff6f0f', '#f02d2d'],
  heatFill: [0, 0.26, 0.34, 0.42],
  heatLine: 0.9,
  /** a pin's head, CSS pixels (24 before: smaller than the room labels) */
  pinPx: 31,
  /** and in the two-floor views, where eight of them stand in two small rooms and each has to be counted */
  pairPinPx: 27,
}

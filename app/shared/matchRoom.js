// Which room a request is about, from its words alone (brief 43). Plain JS on the SAVED plan (the room
// builder's, or the sample office), so the backend (src/placeOnMap.js) and the page can share it. Types: matchRoom.d.ts.
//
// Three kinds of evidence, strongest first:
//   1. a room's own name ("Harbour", "Boardroom")                    confidence 0.9
//   2. a word for a kind of room ("loo", "restroom", "kitchenette")  confidence 0.7
//   3. a fixture that only lives in some kinds ("sink", "fridge")    confidence 0.5
// Floor words ("upstairs", "level 2", "ground floor", a floor's own name) narrow it down. If more than one room is
// still left (the same name on two floors and no floor word), it's a guess, so it returns null: no pin is better
// than the wrong pin.

/** words people use for each kind of room (plan.js ROOM_KINDS) */
export const KIND_WORDS = {
  bath: ['bathroom', 'bathrooms', 'toilet', 'toilets', 'loo', 'loos', 'restroom', 'restrooms', 'washroom', 'washrooms', 'wc', 'lavatory', 'gents', 'ladies'],
  kitchen: ['kitchen', 'kitchenette', 'pantry', 'break room', 'breakroom', 'canteen', 'cafeteria'],
  meeting: ['meeting room', 'conference room', 'boardroom'],
  reception: ['reception', 'front desk', 'lobby'],
  open: ['open office', 'open plan', 'desks'],
  booth: ['phone booth', 'phone booths', 'booth', 'booths', 'pod', 'pods'],
  utility: ['print room', 'printer room', 'storage', 'store room', 'storeroom', 'server room', 'it room', 'comms room'],
  lounge: ['lounge', 'breakout', 'break-out'],
  wellness: ['wellness room', 'wellness', 'mothers room', 'first aid room'],
  library: ['library', 'quiet room'],
  hall: ['stairs', 'stairwell', 'staircase', 'hallway', 'corridor', 'lift', 'elevator'],
}

/** things that only live in some kinds of room: a "sink" is in a bathroom or a kitchen */
const FIXTURES = [
  [/\b(sinks?|taps?|faucets?)\b/, ['bath', 'kitchen']],
  [/\b(urinals?|showers?|hand ?dryers?|cisterns?|flush\w*)\b/, ['bath']],
  [/\b(fridges?|dishwashers?|microwaves?|kettles?|coffee machines?|oven|hob)\b/, ['kitchen']],
]

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')
/** whole words only, so "upstairs" isn't the Stairs and "it" isn't the IT room */
const hasWord = (t, w) => new RegExp(`(^|[^a-z0-9])${esc(w.toLowerCase())}($|[^a-z0-9])`).test(t)

const ORDINAL = { first: 1, second: 2, third: 3, fourth: 4 }

/** The floor someone means: { floor, word } or null. Floor ids come from the plan. */
export function floorIn(text, plan) {
  const t = String(text ?? '').toLowerCase()
  const ids = (plan?.floors ?? []).map((f) => f.id).sort((a, b) => a - b)
  if (!ids.length) return null
  const top = ids[ids.length - 1]
  const bottom = ids[0]
  const known = (n, word) => (ids.includes(n) ? { floor: n, word } : null)
  // a floor's own name first ("Level 2", "Mezzanine"), longest first so "Level 2" beats "Level"
  for (const f of [...plan.floors].sort((a, b) => b.name.length - a.name.length)) if (f.name && hasWord(t, f.name)) return { floor: f.id, word: f.name }
  let m = t.match(/\b(?:level|floor|lvl|l)\s*(\d)\b/)
  if (m) return known(Number(m[1]), m[0])
  m = t.match(/\b(first|second|third|fourth|1st|2nd|3rd|4th)\s+floor\b/)
  if (m) return known(ORDINAL[m[1]] ?? Number(m[1][0]), m[0])
  if (/\b(upstairs|up ?stairs|top floor)\b/.test(t)) return ids.length > 1 ? { floor: top, word: 'upstairs' } : null
  if (/\b(downstairs|ground floor|ground level|bottom floor)\b/.test(t)) return ids.length > 1 ? { floor: bottom, word: t.match(/\b(downstairs|ground floor|ground level|bottom floor)\b/)[1] } : null
  return null
}

/**
 * The room a request is about, from its text and the saved plan.
 * Returns { roomId, floor, confidence, reason }, or null when nothing matches or it's ambiguous.
 */
export function matchRoom(text, plan) {
  const t = String(text ?? '').toLowerCase().slice(0, 2000)
  const rooms = plan?.rooms ?? []
  if (!t.trim() || !rooms.length) return null
  const fl = floorIn(t, plan)
  const floorCount = new Set(rooms.map((r) => r.floor)).size

  const tiers = [
    { confidence: 0.9, find: () => rooms.filter((r) => hasWord(t, r.name)).map((r) => ({ room: r, word: r.name })) },
    {
      confidence: 0.7,
      find: () =>
        rooms.flatMap((r) => {
          const w = (KIND_WORDS[r.kind] ?? []).find((k) => hasWord(t, k))
          return w ? [{ room: r, word: w }] : []
        }),
    },
    {
      confidence: 0.5,
      find: () => {
        for (const [re, kinds] of FIXTURES) {
          const m = t.match(re)
          if (m) {
            const hits = rooms.filter((r) => kinds.includes(r.kind)).map((r) => ({ room: r, word: m[1] }))
            // a fixture on a floor that has none of those rooms says nothing; try the next fixture
            if (hits.some((h) => !fl || h.room.floor === fl.floor)) return hits
          }
        }
        return []
      },
    },
  ]

  for (const tier of tiers) {
    let hits = tier.find()
    if (!hits.length) continue
    // the stairs only when nothing else was named ("the lift upstairs" is the stairs; "the loo by the stairs" isn't)
    if (hits.some((h) => h.room.kind !== 'hall')) hits = hits.filter((h) => h.room.kind !== 'hall')
    // a floor word keeps only that floor's rooms; none left there means this tier didn't find it
    if (fl) hits = hits.filter((h) => h.room.floor === fl.floor)
    if (hits.length !== 1) {
      if (hits.length > 1) return null // the same name or kind twice on the floor, or on two floors with no floor word
      continue
    }
    const { room, word } = hits[0]
    const floorName = plan.floors?.find((f) => f.id === room.floor)?.name ?? `Level ${room.floor}`
    const where = `${floorName} ${room.name}`
    const why = fl ? `"${word}" and "${fl.word}"` : floorCount > 1 ? `"${word}" (only one on the plan)` : `"${word}"`
    return { roomId: room.id, floor: room.floor, confidence: fl || floorCount === 1 || tier.confidence === 0.9 ? tier.confidence : tier.confidence - 0.1, reason: `The request says ${why}: ${where}.` }
  }
  return null
}

// Facilities requests as they'd come out of a Jira Service Management project (key FAC).
// Status names are JSM's defaults. "Participants" are JSM request participants: JSM Cloud has no
// vote or "me too" on the portal, so joining a request means being added as a participant.
// x/z are plan metres. A request from the map has an exact spot; one raised by email has
// only a room (from the Location field) or nothing, and an agent places it.

export type Category = 'hvac' | 'plumbing' | 'electrical' | 'cleaning' | 'av' | 'furniture' | 'other'
export type Status = 'open' | 'progress' | 'done'
export type Channel = 'portal' | 'email' | 'rovo'

export interface Ticket {
  key: string
  summary: string
  category: Category
  status: Status
  /** the request's own status name from Jira (real requests only); the pill shows it */
  statusName?: string
  roomId: string | null
  x: number | null
  z: number | null
  daysAgo: number
  reporter: string
  /** people added to the request besides the reporter */
  participants: number
  channel: Channel
  /** a request "Load sample office" created on the site: invented, its summary starts "Sample:" */
  sample?: boolean
}

export const CATEGORIES: Record<Category, { label: string; color: string; noun: string }> = {
  hvac: { label: 'Heating & cooling', color: '#2f7bf5', noun: 'heating & cooling' },
  plumbing: { label: 'Plumbing', color: '#0e9f9f', noun: 'plumbing' },
  electrical: { label: 'Electrical', color: '#d99a00', noun: 'electrical' },
  cleaning: { label: 'Cleaning', color: '#8e5cd9', noun: 'cleaning' },
  av: { label: 'AV & screens', color: '#e4632a', noun: 'AV' },
  furniture: { label: 'Furniture', color: '#8a6a4a', noun: 'furniture' },
  other: { label: 'Other', color: '#6b778c', noun: 'other' },
}

export const STATUS_LABEL: Record<Status, string> = { open: 'Waiting for support', progress: 'In progress', done: 'Resolved' }

const t = (
  key: string,
  summary: string,
  category: Category,
  status: Status,
  roomId: string | null,
  x: number | null,
  z: number | null,
  daysAgo: number,
  reporter: string,
  participants = 0,
  channel: Channel = 'portal',
): Ticket => ({ key, summary, category, status, roomId, x, z, daysAgo, reporter, participants, channel })

export const SEED_TICKETS: Ticket[] = [
  // Level 1
  t('FAC-131', 'Harbour is freezing again', 'hvac', 'open', 'l1-harbour', 17.5, 2.0, 1, 'Priya N.', 2),
  t('FAC-127', 'Aircon blasting in Harbour during client call', 'hvac', 'done', 'l1-harbour', 16.6, 1.2, 12, 'Marco D.'),
  t('FAC-119', 'Harbour too cold, people in jackets', 'hvac', 'done', 'l1-harbour', 18.4, 2.9, 30, 'Sam W.'),
  t('FAC-104', 'Harbour cold in the mornings', 'hvac', 'done', 'l1-harbour', 16.8, 3.1, 58, 'Priya N.'),
  t('FAC-133', 'Water stain spreading on bathroom ceiling', 'plumbing', 'open', 'l1-bath', 11.8, 9.6, 2, 'Lena K.', 1),
  t('FAC-125', 'Drip from the ceiling above the sinks', 'plumbing', 'progress', 'l1-bath', 10.9, 9.4, 9, 'Tom H.'),
  t('FAC-130', "Summit screen won't pick up HDMI", 'av', 'open', 'l1-summit', 17.5, 6.0, 3, 'Ava R.'),
  t('FAC-128', 'Light flickering above pod 3', 'electrical', 'open', 'l1-open', 12.5, 2.6, 4, 'Jordan P.'),
  t('FAC-122', 'Dishwasher not draining', 'plumbing', 'done', 'l1-kitchen', 1.3, 0.9, 21, 'Mei L.'),
  t('FAC-132', 'Coffee machine leaking onto the bench', 'plumbing', 'open', 'l1-kitchen', 4.2, 0.9, 1, 'Chris B.'),
  t('FAC-117', 'Reception chair has a broken wheel', 'furniture', 'done', 'l1-reception', 4.7, 10.5, 35, 'Nina S.'),
  t('FAC-134', 'Front door badge reader is slow', 'electrical', 'open', 'l1-reception', 3.0, 11.3, 0, 'Reception'),
  // raised by email: the agent set the Location field to the room, but there's no exact spot
  t('FAC-137', 'Kitchen tap drips all night', 'plumbing', 'open', 'l1-kitchen', null, null, 0, 'cleaners@ (email)', 0, 'email'),

  // Level 2
  t('FAC-135', 'Toilet 2 blocked again', 'plumbing', 'open', 'l2-bath', 11.4, 10.9, 0, 'Dev M.', 3),
  t('FAC-129', 'Toilet 2 blocked', 'plumbing', 'done', 'l2-bath', 12.5, 10.7, 8, 'Ana G.'),
  t('FAC-123', 'Toilets slow to drain', 'plumbing', 'done', 'l2-bath', 10.8, 10.2, 19, 'Ben T.'),
  t('FAC-118', 'Blocked toilet on level 2', 'plumbing', 'done', 'l2-bath', 12.9, 11.2, 33, 'Sara V.'),
  t('FAC-111', 'Water on the bathroom floor', 'plumbing', 'done', 'l2-bath', 11.9, 9.3, 47, 'Kai O.'),
  t('FAC-106', 'Toilet 2 overflowing', 'plumbing', 'done', 'l2-bath', 12.2, 9.9, 71, 'Dev M.'),
  t('FAC-126', 'Boardroom projector bulb dead', 'av', 'progress', 'l2-board', 17.5, 4.0, 10, 'Exec assistant'),
  t('FAC-124', 'Desk 2.14 wobbles, needs a bolt', 'furniture', 'open', 'l2-open', 8.9, 5.5, 15, 'Luis F.'),
  t('FAC-120', 'Too warm by the north windows', 'hvac', 'open', 'l2-open', 11.2, 0.9, 6, 'Hana Y.'),
  t('FAC-121', "Lounge bins weren't emptied", 'cleaning', 'done', 'l2-lounge', 1.1, 4.1, 25, 'Omar A.'),
  t('FAC-136', 'Lounge sofa has a big stain', 'cleaning', 'open', 'l2-lounge', 3.0, 2.2, 5, 'Ivy C.'),
  // raised by email with no location at all: an agent has to place it
  t('FAC-138', 'Something smells burnt near the printers', 'electrical', 'open', null, null, null, 0, 'j.park@ (email)', 0, 'email'),
]

export function ageLabel(daysAgo: number): string {
  if (daysAgo <= 0) return 'today'
  if (daysAgo === 1) return 'yesterday'
  if (daysAgo < 14) return `${daysAgo}d ago`
  return `${Math.round(daysAgo / 7)}w ago`
}

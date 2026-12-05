// The chat panel's presentation helpers (static/office-map/src/agent/present.ts): they may set words in bold and
// order cards, but the agent's text must come through character for character.
import test from 'node:test'
import assert from 'node:assert/strict'

const { answerParts, cardOrder, kindKey, namesIn, statusTone } = await import('../static/office-map/src/agent/present.ts')

const UPSTAIRS =
  '5 open requests in Level 2. Worth a look: 8 plumbing requests in Level 2 Bathrooms and Level 1 Bathrooms directly below. Bathrooms are usually stacked on the same pipes, so these may be one problem: worth a plumber checking the drain stack.'
const NAMES = ['Level 2 Bathrooms', 'Level 1 Bathrooms', 'Level 2 Breakout lounge']
const joined = (p) => [...p.lead, ...p.rest].map((x) => x.text).join('')
const strong = (parts) => parts.filter((x) => x.strong).map((x) => x.text)

test('the parts joined are the agent\'s text, unchanged', () => {
  for (const text of [UPSTAIRS, 'No room has 3 or more requests of one kind in the last 90 days.', "I'm not sure I followed. I can tell you what keeps breaking.", 'One line with no full stop', '']) {
    assert.equal(joined(answerParts(text, NAMES)), text)
  }
})

test('the opening sentence leads; counts and named rooms are the strong runs', () => {
  const p = answerParts(UPSTAIRS, NAMES)
  assert.equal(p.lead.map((x) => x.text).join(''), '5 open requests in Level 2.')
  assert.deepEqual(strong(p.lead), ['5'])
  assert.deepEqual(strong(p.rest), ['8', 'Level 2 Bathrooms', 'Level 1 Bathrooms'])
})

test('a number that is not a count of requests stays plain', () => {
  const p = answerParts('No room has 3 or more requests of one kind in the last 90 days.', [])
  assert.deepEqual(strong([...p.lead, ...p.rest]), [])
})

test('a room name with regex characters is matched as written', () => {
  const p = answerParts('2 open requests in Level 1 Copy & IT (east).', ['Level 1 Copy & IT (east)'])
  assert.deepEqual(strong(p.lead), ['2', 'Level 1 Copy & IT (east)'])
})

test('kinds map from the agent\'s labels, unknown ones to other', () => {
  assert.equal(kindKey('Plumbing'), 'plumbing')
  assert.equal(kindKey('Heating & cooling'), 'hvac')
  assert.equal(kindKey('AV & screens'), 'av')
  assert.equal(kindKey('Lifts'), 'other')
  assert.equal(kindKey(undefined), 'other')
})

test('status names fall into Jira\'s three lozenge colours', () => {
  assert.equal(statusTone('Waiting for support'), 'todo')
  assert.equal(statusTone('To Do'), 'todo')
  assert.equal(statusTone('In progress'), 'progress')
  assert.equal(statusTone('Waiting for customer'), 'progress')
  assert.equal(statusTone('Resolved'), 'done')
  assert.equal(statusTone('Canceled'), 'done')
})

test('repeat problems come before the request list; other cards and every index keep their place', () => {
  const cards = [{ type: 'notes', notes: [{ room: 'Level 1 Harbour', text: 'x' }] }, { type: 'requests', requests: [{ room: 'Level 2 Bathrooms' }] }, { type: 'insights', insights: [] }, { type: 'confirm' }]
  const out = cardOrder(cards)
  assert.deepEqual(out.map((x) => x.card.type), ['notes', 'insights', 'requests', 'confirm'])
  assert.deepEqual(out.map((x) => x.i), [0, 2, 1, 3])
  assert.deepEqual(namesIn(cards), ['Level 1 Harbour', 'Level 2 Bathrooms'])
})

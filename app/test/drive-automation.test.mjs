import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAction, AUTOMATION_RULE } from '../e2e/drive.mjs'

test('automation is a known read-only drive action', () => {
  assert.deepEqual(parseAction('automation'), { name: 'automation' })
})

test('the rule name matches docs/setup.md', async () => {
  const { readFileSync } = await import('node:fs')
  const setup = readFileSync(new URL('../../docs/setup.md', import.meta.url), 'utf8')
  assert.ok(setup.includes(AUTOMATION_RULE))
  assert.equal(AUTOMATION_RULE, 'Office Map agent: note on new requests')
})

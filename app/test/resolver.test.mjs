// The backend entry point loads as an ES module the way Node resolves its CommonJS dependencies, and
// exposes a handler. Catches the default-import bug that broke the first real-site run
// ("Resolver is not a constructor").
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('src/index.js loads and exports a resolver handler', async () => {
  const m = await import('../src/index.js')
  assert.equal(typeof m.handler, 'function')
})

// The manifest asks for exactly what the map needs: read the requests, write their spot,
// and index the spot for JQL. Plain text checks, no YAML library.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8')
const block = (name) => manifest.split(/\n(?=\S)|\n(?=  \S)/).find((b) => b.trimStart().startsWith(`${name}:`)) ?? ''

test('scopes: read and write Jira work, app storage, read and write service desk requests, create a space (brief 38), Confluence space read and page write, nothing else', () => {
  const scopes = [...block('scopes').matchAll(/^\s+- ([\w:-]+)\s*$/gm)].map((m) => m[1])
  assert.deepEqual(scopes, ['read:jira-work', 'write:jira-work', 'storage:app', 'read:servicedesk-request', 'write:servicedesk-request', 'manage:jira-configuration', 'read:space:confluence', 'write:page:confluence'])
})

test('Apps › Office Map is a Jira global page on the queue page\'s resource and resolver (brief 38)', () => {
  const page = block('jira:globalPage')
  assert.match(page, /key: office-map-home/)
  assert.match(page, /resource: main/)
  assert.match(page, /function: resolver/)
  assert.match(page, /title: Office Map/)
})

test('officeMap.location is indexed for JQL: room, x, z', () => {
  const ep = block('jira:entityProperty')
  assert.match(ep, /entityType: issue/)
  assert.match(ep, /propertyKey: officeMap\.location/)
  for (const [path, type, alias] of [['roomId', 'string', 'officeMapRoom'], ['x', 'number', 'officeMapX'], ['z', 'number', 'officeMapZ']]) {
    assert.match(ep, new RegExp(`- path: ${path}\\n\\s+type: ${type}\\n\\s+searchAlias: ${alias}`))
  }
})

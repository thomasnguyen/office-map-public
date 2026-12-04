// Office Map's only backend: app storage for "Load sample office". It keeps, per project, the ids of
// the sample requests the app created, so "Remove sample requests" can delete those and nothing else.
// The Jira calls themselves run in the page as the signed-in user (static/office-map/src/data/sample.ts).
import Resolver from '@forge/resolver'
import { kvs } from '@forge/kvs'

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ISSUE_ID = /^\d{1,18}$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const MAX_RECORD = 200

/** The project the queue page is on. A payload that names a different one is refused. */
function projectKeyOf(req) {
  const fromPage = req.context?.extension?.project?.key
  const asked = req.payload?.projectKey
  if (typeof fromPage === 'string' && asked !== undefined && asked !== fromPage) throw new Error('project key does not match the page')
  const key = typeof fromPage === 'string' ? fromPage : asked
  if (typeof key !== 'string' || !PROJECT_KEY.test(key)) throw new Error('not a Jira project key')
  return key
}

const storageKey = (projectKey) => `sample-office:${projectKey}`

function checkRecord(record, projectKey) {
  if (!record || typeof record !== 'object' || record.v !== 1 || record.projectKey !== projectKey) throw new Error('not a sample record for this project')
  if (!Array.isArray(record.issues) || record.issues.length > MAX_RECORD) throw new Error('bad issue list')
  const issues = record.issues.map((i) => {
    if (!i || !ISSUE_ID.test(String(i.id)) || !ISSUE_KEY.test(String(i.key))) throw new Error('bad issue in record')
    return { id: String(i.id), key: String(i.key) }
  })
  return { v: 1, projectKey, labelled: record.labelled !== false, issues, createdAt: String(record.createdAt ?? '') }
}

const resolver = new Resolver()

resolver.define('getSampleRecord', async (req) => {
  const projectKey = projectKeyOf(req)
  return (await kvs.get(storageKey(projectKey))) ?? null
})

resolver.define('setSampleRecord', async (req) => {
  const projectKey = projectKeyOf(req)
  const record = req.payload?.record
  if (record === null) await kvs.delete(storageKey(projectKey))
  else await kvs.set(storageKey(projectKey), checkRecord(record, projectKey))
  return true
})

export const handler = resolver.getDefinitions()

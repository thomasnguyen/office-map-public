// Office Map's backend.
// - handler: app storage for "Load sample office" (see sampleStorage.js). The Jira calls themselves
//   run in the page as the signed-in user (static/office-map/src/data/sample.ts).
// - portalHandler: the help center panel's "already reported?" check and "Add me". The lookup runs
//   as the app, because portal customers can't search issues; what the caller is shown is checked as
//   the caller (portal.js). Its own function, so the help center
//   can't reach the sample-office storage calls.
// - room notes (notes.js): written, approved and deleted from the queue page; approved ones read by the
//   help center too.
// - agentAsk / agentRun and the rovo* exports: the Office Map agent (rovo.js), in Rovo and in the
//   queue page's chat panel.
// - the office plan (officePlan.js): the room builder's saved plan, read by every map; saved and reset
//   from the queue page by admins and the project's agents.
// - copySpotHandler: trigger that copies a help center request's spot to officeMap.location (portal.js), or,
//   with none, has the agent place it by its words (placeOnMap.js, brief 43).
// Named imports only: @forge/resolver is CommonJS, and a default import of it from this ES module
// gives the module object, not the class ("Resolver is not a constructor" on the demo site, 4.3.0).
import { makeResolver } from '@forge/resolver'
import { kvs, WhereConditions } from '@forge/kvs'
import { asApp, asUser, assumeTrustedRoute } from '@forge/api'
import { sampleStorage } from './sampleStorage.js'
import { copySpot, portalResolvers } from './portal.js'
import { notesStore } from './notes.js'
import { DEFAULT_PROJECT, ask, officeAgent, run } from './rovo.js'
import { projectFor, readSpace, spaceStore } from './space.js'
import { officePlanStore, readPlan } from './officePlan.js'
import { homeStore } from './home.js'
import { setOffice } from '../shared/office.js'
import { Queue } from '@forge/events'
import { planTrace, proxyFromEnv } from './planTrace.js'
import { placeOnMap } from './placeOnMap.js'

// every path portal.js builds encodes its variable parts (keys, ids) itself
const jiraAsApp = (path, init) => asApp().requestJira(assumeTrustedRoute(path), init)
// as the person using the help center: decides what they may be shown (portal.js)
const jiraAsUser = (path, init) => asUser().requestJira(assumeTrustedRoute(path), init)

const notes = notesStore(kvs, WhereConditions)
const plan = officePlanStore(kvs, jiraAsUser)
/** the Rovo actions and the chat panel talk about the company's own rooms once a plan is saved */
const usePlan = async () => setOffice((await readPlan(kvs).catch(() => null))?.plan ?? null)
const confluenceAsUser = (path, init) => asUser().requestConfluence(assumeTrustedRoute(path), init)
// brief 31: the service space an admin chose on the queue page (src/space.js)
const space = spaceStore(kvs, jiraAsUser)

/**
 * The Office Map agent for one caller: every Jira and Confluence call as that person (src/rovo.js).
 * Its project: the page's (the chat on a queue page), else the chosen service space, else FAC (the demo site).
 */
async function agentFor(accountId, pageKey) {
  const chosen = await readSpace(kvs)
  const { projectKey, requestType } = projectFor(pageKey, chosen, DEFAULT_PROJECT)
  console.log(`[office-map] agent on ${projectKey} (${pageKey ? "the page's space" : chosen ? 'the space Office Map uses' : 'nothing chosen: the default'}${requestType ? `, request type ${requestType.requestTypeId}` : ''})`)
  return officeAgent({
    jira: jiraAsUser,
    confluence: confluenceAsUser,
    notes: { list: () => notes.listNotes({ payload: {} }), addDraft: notes.addDraft },
    accountId,
    projectKey,
    requestType,
  })
}

// the in-app chat panel on the queue page: the same actions as the Rovo agent, for sites without Rovo
const chat = {
  agentAsk: async (req) => (await usePlan(), ask(await agentFor(req.context?.accountId, req.context?.extension?.project?.key), req.payload?.text)),
  agentRun: async (req) => (await usePlan(), run(await agentFor(req.context?.accountId, req.context?.extension?.project?.key), req.payload?.action, req.payload?.inputs)),
}

// "Upload a floor plan" (brief 20): the page queues a picture, the consumer traces it, the page polls
const trace = planTrace({ kvs, queue: new Queue({ key: 'office-map-plan-trace' }), jiraAsUser, provider: () => proxyFromEnv() })
export const planTraceConsumer = trace.consume

// brief 38: Apps › Office Map lists the service spaces and, for a Jira admin, makes a Facilities one (src/home.js)
const home = homeStore(kvs, jiraAsUser)

export const handler = makeResolver({ ...sampleStorage(kvs, WhereConditions), ...notes, ...chat, ...plan, ...trace.resolvers, ...space, ...home })
// the help center reads approved room notes only (getRoomNotes, listNotes); it can't write them
export const portalHandler = makeResolver({ ...portalResolvers(jiraAsApp, jiraAsUser, { chosenSpace: () => readSpace(kvs) }), getRoomNotes: notes.getRoomNotes, listNotes: notes.listNotes, getOfficePlan: plan.getOfficePlan })
// brief 43: a request with no help center spot is placed by its words, in a Facilities project only (src/placeOnMap.js)
const isFacilities = async (project) => {
  const chosen = await readSpace(kvs).catch(() => null)
  if (chosen?.projectKey) return project.key === chosen.projectKey
  return project.key === DEFAULT_PROJECT || /facilit/i.test(`${project.key ?? ''} ${project.name ?? ''}`)
}
export const copySpotHandler = copySpot(jiraAsApp, {
  isFacilities,
  place: async (args) => placeOnMap({ jira: jiraAsApp, plan: (await readPlan(kvs).catch(() => null))?.plan ?? null })(args),
})

// Rovo `action` modules (manifest.yml), one function each. Rovo passes the inputs as the payload; who is
// asking comes from the invocation context, never from an input the model filled in.
const callerOf = (payload, context) => context?.principal?.accountId ?? payload?.context?.accountId ?? null
const rovoAction = (key) => async (payload, context) => {
  const inputs = { ...(payload ?? {}) }
  delete inputs.context
  try {
    await usePlan()
    return await (await agentFor(callerOf(payload, context))).actions[key](inputs)
  } catch (e) {
    console.error(`[office-map] rovo ${key} failed: ${e?.message ?? e}`)
    return { answer: `Office Map couldn't do that: ${String(e?.message ?? e).slice(0, 200)}` }
  }
}
export const rovoGetRepeatProblems = rovoAction('get-repeat-problems')
export const rovoGetOpenRequests = rovoAction('get-open-requests')
export const rovoFindMatchingRequest = rovoAction('find-matching-request')
export const rovoGetRoomNotes = rovoAction('get-room-notes')
export const rovoDraftRoomNote = rovoAction('draft-room-note')
export const rovoDraftContractorBrief = rovoAction('draft-contractor-brief')
export const rovoCreateRequest = rovoAction('create-request')
export const rovoAddParticipant = rovoAction('add-participant')
export const rovoSaveRoomNote = rovoAction('save-room-note')
export const rovoSaveConfluencePage = rovoAction('save-confluence-page')
export const rovoPlaceOnMap = rovoAction('place-on-map')

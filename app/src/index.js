// Office Map's backend.
// - handler: app storage for "Load sample office" (see sampleStorage.js). The Jira calls themselves
//   run in the page as the signed-in user (static/office-map/src/data/sample.ts).
// - portalHandler: the help center panel's "already reported?" check and "Add me". The lookup runs
//   as the app, because portal customers can't search issues; what the caller is shown is checked as
//   the caller (portal.js). Its own function, so the help center
//   can't reach the sample-office storage calls.
// - room notes (notes.js): written, approved and deleted from the queue page; approved ones read by the
//   help center too.
// - copySpotHandler: trigger that copies a help center request's spot to officeMap.location (portal.js).
// Named imports only: @forge/resolver is CommonJS, and a default import of it from this ES module
// gives the module object, not the class ("Resolver is not a constructor" on the demo site, 4.3.0).
import { makeResolver } from '@forge/resolver'
import { kvs, WhereConditions } from '@forge/kvs'
import { asApp, asUser, assumeTrustedRoute } from '@forge/api'
import { sampleStorage } from './sampleStorage.js'
import { copySpot, portalResolvers } from './portal.js'
import { notesStore } from './notes.js'

// every path portal.js builds encodes its variable parts (keys, ids) itself
const jiraAsApp = (path, init) => asApp().requestJira(assumeTrustedRoute(path), init)
// as the person using the help center: decides what they may be shown (portal.js)
const jiraAsUser = (path, init) => asUser().requestJira(assumeTrustedRoute(path), init)

const notes = notesStore(kvs, WhereConditions)
export const handler = makeResolver({ ...sampleStorage(kvs, WhereConditions), ...notes })
// the help center reads approved room notes only (getRoomNotes, listNotes); it can't write them
export const portalHandler = makeResolver({ ...portalResolvers(jiraAsApp, jiraAsUser), getRoomNotes: notes.getRoomNotes, listNotes: notes.listNotes })
export const copySpotHandler = copySpot(jiraAsApp)

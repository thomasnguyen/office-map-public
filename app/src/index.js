// Office Map's only backend: app storage for "Load sample office" (see sampleStorage.js). The Jira calls
// themselves run in the page as the signed-in user (static/office-map/src/data/sample.ts).
// Named imports only: @forge/resolver is CommonJS, and a default import of it from this ES module
// gives the module object, not the class ("Resolver is not a constructor" on the demo site, 4.3.0).
import { makeResolver } from '@forge/resolver'
import { kvs, WhereConditions } from '@forge/kvs'
import { sampleStorage } from './sampleStorage.js'

export const handler = makeResolver(sampleStorage(kvs, WhereConditions))

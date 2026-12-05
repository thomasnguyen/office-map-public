// What the public preview build gets in place of @forge/bridge (vite.config.ts aliases it): nothing. The preview
// never runs inside Forge, so none of this is ever called; if it is, that's a bug worth a clear message.
const no = (what: string) => async (): Promise<never> => {
  throw new Error(`The preview has no Jira: ${what} only works in the real app.`)
}

export const invoke = no('invoke')
export const requestJira = no('requestJira')
export const view = { getContext: no('view.getContext'), submit: no('view.submit') }
export const router = { open: no('router.open'), navigate: no('router.navigate') }
export const rovo = { isEnabled: async () => false, open: no('rovo.open') }

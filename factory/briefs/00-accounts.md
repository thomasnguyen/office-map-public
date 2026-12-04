# 00-accounts: Atlassian account, dev site, API token, forge login, Rovo demo site

Owner does this by hand; agents skip it.

1. Atlassian account (id.atlassian.com).
2. Free developer site: https://go.atlassian.com/cloud-dev (Jira, Jira Service Management, Confluence).
3. API token: https://id.atlassian.com/manage-profile/security/api-tokens
4. In Terminal: `forge login` (email + token; the CLI keeps them in the keychain).
5. Tell the lead. The lead then runs `forge site provision` for the 90-day Rovo demo site and marks this row done.

Done when:
- `forge whoami` prints the owner's account.
- The dev site URL and the demo site URL are written in `factory/config.local.json` as "devSite" and "demoSite".

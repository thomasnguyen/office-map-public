# 09-automation-note: Rovo in Automation: an internal note on new requests (read-only actions)

Document and, where the platform allows, ship the Automation rule: "Request created in FAC → Office Map agent → Add internal comment". Agents in Automation can only call GET actions. Setup steps go in `docs/setup.md`.

Done when:
- `docs/setup.md` has the rule's steps; on the demo site a new request gets the agent's note (shot), or the report says exactly what blocked it.


### Coordinator note (2026-12-04T07:01)
Merged in speed mode on the Done-when's second branch (the report says exactly what blocked it): the 'Use agent' step needs the owner to click Connect (Automation to Rovo, per person). Owner steps: docs/setup.md steps 5, 6, 9. Gate 2026-12-04T06-59-32 PASS.

# Keeping dependencies up to date

d4 is built on other people's packages. They need updates for two reasons: to fix
security holes, and to avoid one big, painful upgrade later. GitHub's Dependabot
opens the PRs, CI tests them, and you merge. Expect a few minutes a month.

## What arrives, and what to do

| You get                                                       | When                       | Do                                          |
| ------------------------------------------------------------- | -------------------------- | ------------------------------------------- |
| PR "bump the minor-and-patch group"                           | Monthly                    | CI green: merge. Red: hand to an agent.     |
| PR for one package, a GitHub Action, or the react-major group | Monthly, if a major is out | Hand to an agent. It may need code changes. |
| Security PR                                                   | Any day                    | CI green: merge this week. Red: agent.      |
| Security alert by email, but no PR                            | Any day                    | Hand to an agent.                           |
| Nothing for two months                                        | —                          | Check that it still runs, see below.        |

To hand over, tell any coding agent: "Handle Dependabot PR #12", or "Fix Dependabot
alert #3", following `docs/agents/updating-dependencies.md`.

## Before you merge

- **Merging deploys** to d4.chuangcaleb.com. Open the site afterwards, type in the
  editor and check the diagram.
- **Merge one PR at a time.** Before merging the next, comment `@dependabot rebase` on
  it and wait for CI, because two green PRs can still break together. If an agent has
  pushed to that PR, ask the agent to update it instead. `@dependabot recreate` would
  delete the agent's work.
- **If the site breaks**, press "Revert" on the merged PR and merge the revert.
- **Green means low risk, not no risk.** CI only catches what our tests cover.

## Good to know

- **Major, minor, patch**: in `4.2.1`, a new first number (major) may break our code.
  The other two (minor, patch) should not.
- **New versions wait 3 days** before Dependabot offers them, because malicious
  releases are often caught early. Security fixes skip the wait.
- **Many alerts do not affect visitors.** d4 is a static site, and build and test
  tools never reach it. Still merge the fix; just don't panic.
- **To refuse a major**, comment `@dependabot ignore this major version` on its PR.
  This can also block a later security PR that needs that major. You would still get
  the alert.
- **Don't leave PRs open.** If you ignore them for 90 days, Dependabot pauses itself,
  security PRs included. Merging or closing one wakes it.

## Check that it still runs

Silence can mean "up to date" or "broken". On GitHub, open Insights → Dependency
graph → Dependabot → Recent update jobs. A failed job shows its log, and "Check for
updates" runs it again. A failed security PR has "Try again" on its alert instead. If
Dependabot has paused itself, a banner on its open PRs says so.

Known risk: Dependabot can fail when our pnpm version (`packageManager` in
`package.json`) differs from its own
([bug report](https://github.com/dependabot/dependabot-core/issues/17187)). If every
job fails at downloading pnpm, ask an agent for a manual update each month instead.
Alerts do not depend on those jobs.

## Not covered

Dependabot is not set up to update these. Ask an agent about twice a year:

- Node
- pnpm
- `prism-react-editor`, which we patch

## Settings

- Schedule and grouping: [`.github/dependabot.yml`](../.github/dependabot.yml).
- Alerts and security PRs: the repository's Settings → Advanced Security. Both
  must be on.

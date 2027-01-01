# Keeping dependencies up to date

This guide is for the maintainer. Agents follow
[`docs/agents/updating-dependencies.md`](agents/updating-dependencies.md).

d4 is built on other people's packages. They need updates for two reasons: to fix
security holes, and to avoid one big, painful upgrade later. Dependabot (GitHub's
update bot) opens the PRs, CI tests them, and the maintainer merges. Expect a few
minutes a month.

## What arrives, and what to do

| What arrives                                                  | When                       | Maintainer does                                   |
| ------------------------------------------------------------- | -------------------------- | ------------------------------------------------- |
| PR "bump the minor-and-patch group"                           | Monthly                    | CI green: merge. Red: hand to an agent.           |
| PR for one package, a GitHub Action, or the react-major group | Monthly, if a major is out | Hand to an agent. It may need code changes.       |
| Security PR                                                   | Any day                    | CI green: merge this week. Red: hand to an agent. |
| Security alert by email, but no PR                            | Any day                    | Hand to an agent.                                 |
| Nothing for two months                                        | —                          | Check that Dependabot still runs, see below.      |

To hand over, tell any coding agent: "Handle Dependabot PR #12", or "Fix Dependabot
alert #3".

## Before merging

- **Merging deploys** to d4.chuangcaleb.com. Open the site afterwards, type in the
  editor and check the diagram.
- **Merge one PR at a time.** Before merging the next, comment `@dependabot rebase` on
  that PR and wait for CI, because two green PRs can still break together. If an agent
  has pushed to the PR, ask an agent to update the branch instead. The comment
  `@dependabot recreate` would delete the agent's work.
- **If the site breaks**, press "Revert" on the merged PR and merge the revert.
- **Green means low risk, not no risk.** CI only catches what d4's tests cover.

## Good to know

- **Major, minor, patch**: in `4.2.1`, a new first number (major) may break d4's code.
  The other two (minor, patch) should not.
- **New versions wait 3 days** before Dependabot offers them, because malicious
  releases are often caught early. Security fixes skip the wait.
- **Many alerts do not affect visitors.** d4 is a static site, and build and test
  tools never reach it. Still merge the fix; just don't panic.
- **To refuse a major**, comment `@dependabot ignore this major version` on its PR.
  This can also block a later security PR that needs that major. The alert still
  arrives.
- **Don't leave PRs open.** After 90 days without a merge, close or comment from
  a person, Dependabot pauses, security PRs included. Merging or closing one of its PRs
  wakes it.

## Check that Dependabot still runs

Silence can mean "up to date" or "broken". On GitHub, open Insights → Dependency
graph → Dependabot → Recent update jobs. A failed job shows its log, and "Check for
updates" runs the job again. For a failed security PR, open its alert and press "Try
again". If Dependabot has paused, a banner on its open PRs says so.

Known risk: Dependabot can fail when d4's pnpm version (`packageManager` in
`package.json`) differs from Dependabot's own
([bug report](https://github.com/dependabot/dependabot-core/issues/17187)). If every
job fails at downloading pnpm, ask an agent for a manual update each month instead.
Security PRs fail the same way, but alerts still arrive: hand those to an agent.

## Not covered

Dependabot is not set up to update these. Ask an agent about twice a year:

- Node
- pnpm
- `prism-react-editor`, which d4 patches

## Settings

- Schedule and grouping: [`.github/dependabot.yml`](../.github/dependabot.yml).
- Alerts and security PRs: the repository's Settings → Advanced Security. Both
  must be on.

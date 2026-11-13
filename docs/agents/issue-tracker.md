# Issue tracker: GitHub

Issues and specs live in https://github.com/fveracoechea/homescreen/issues.
Use the `gh` CLI for tracker operations.
Inside this clone, `gh` resolves the repository from its Git remote.

## Operations

- Create: `gh issue create --title "..." --body-file <file>`
- Read: `gh issue view <number> --comments`
- Inspect labels: `gh issue view <number> --json labels`
- List: `gh issue list --state open --json number,title,labels`
- Comment: `gh issue comment <number> --body-file <file>`
- Apply labels: `gh issue edit <number> --add-label "..."`
- Remove labels: `gh issue edit <number> --remove-label "..."`
- Close: `gh issue close <number> --comment "..."`

When a skill says to publish to the issue tracker, create a GitHub issue.
When it says to fetch a ticket, read the issue and its comments.
Use issue #1 as the initial architecture proposal.

## Pull requests as a triage surface

**PRs as a request surface: no.**

Pull requests are not incoming feature requests for triage.
GitHub shares issue and pull-request numbers.
When the type is unclear, resolve it before modifying the item.

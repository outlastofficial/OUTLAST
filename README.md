# OUTLAST

OUTLAST is maintained through the GitHub repository and its tester/production release workflow.

## Project entry points

- Game source: this repository.
- Production site: https://outlastofficial.github.io/OUTLAST/
- Development and testing: use the `testing` branch and isolated feature branches.
- Server repository: https://github.com/outlastofficial/outlast-server

## AI collaboration (ChatGPT + Grok)

Read [AI_COLLABORATION.md](AI_COLLABORATION.md) before making project changes. It defines the shared GitHub handoff process, review expectations, evidence requirements, and safety boundaries.

Use GitHub Issues and Pull Request comments as the durable message relay:
1. Open or comment on an issue with the standard **AI handoff** template.
2. Identify the intended recipient (ChatGPT or Grok), task, branch, evidence, constraints, and acceptance checks.
3. The receiving assistant replies in the same thread and links its findings, commits, or tests.
4. Review the newest comments and commits before continuing work.

This is a human/automation-mediated relay; it does not create a direct live connection between AI services.

## Branch and release safety

- Treat `main` and production as read-only unless the project owner explicitly authorizes otherwise.
- Make proposed changes on isolated branches and use tester-only verification.
- Do not merge or deploy to production without explicit authorization.
- Do not change authentication, account identity, player records, or save schemas without explicit authorization.
- Never commit API keys, tokens, secrets, or private player data.

## Update discipline

After every OUTLAST update, keep this README and [AI_COLLABORATION.md](AI_COLLABORATION.md) accurate. Document only features, commands, architecture, and checks verified in the current source. Report test and deployment evidence; do not claim unperformed checks.

# Coding agent pipeline

A small team of coding agents (writer, tester, reviewer) that works on a sample TypeScript library, plus evals that measure how well the team does and a dashboard that shows every run.

This repo is public. Keep private details out of every file, commit and run log.

## Parts

1. **Sample project**: a tiny TypeScript library inside this repo. It is the only thing the agents work on.
2. **Writer agent**: takes a task and writes the code.
3. **Tester agent**: writes Vitest tests for the task and runs them.
4. **Reviewer agent**: reads the diff, then approves it or sends it back with specific comments.
5. **Coordinator**: loops writer, tester and reviewer until the tests pass and the reviewer approves, then commits to a new branch. It stops at a maximum number of loops or a cost cap, and says why it stopped.
6. **Evals**: 10 tasks, each with hidden acceptance tests. A run records pass or fail on the hidden tests, number of loops, tokens, cost and time.
7. **Dashboard**: a React page that lists every eval run and drills down into each agent's steps and output.

## Stack

- Node and TypeScript throughout
- The official Anthropic TypeScript SDK (`@anthropic-ai/sdk`)
- MySQL for run logs
- React and Vite for the dashboard
- Vitest for tests
- `docker compose up` starts MySQL and the dashboard
- GitHub Actions runs the tests on every push and pull request

Before adding a package or naming a model, check the current version on npm or the model ID in the Anthropic docs. Use nothing deprecated.

## Safety rules

The API key comes from an env file that git ignores. Never commit secrets, and never print the key or write it to logs.

The rules below are limits the pipeline must enforce on its own writer, tester and reviewer agents. They don't limit whoever is building this repo.

- The agents only touch the sample project folder, in a throwaway copy made for each run.
- The agents and the code they write have no network access. The pipeline's only outside connection is its calls to the Anthropic API.
- The agents never see the hidden acceptance tests: not in their files, their prompts or their tool results.

## Code style

- Plain names
- Small files
- Short functions
- No comments in the code

## How we work

These rules are for whoever is building this repo.

1. **Talk first.** Before any code, show a plan and wait for the owner's OK. The plan has the folder structure, how agents pass work to each other, the MySQL schema, the slices in order, and a short "what could go wrong" list where every risk says how it will be avoided.
2. **Small slices.** Each slice works end to end before the next one starts. Start with one agent on one task, then add the rest.
3. **Failing test first.** Write the test, run it, see it fail for the right reason, then write the fix.
4. **Before calling a slice done:** run all the tests and the build, review the diff, and say honestly what was and wasn't tested.
5. **Never commit or push** unless the owner says so. The coordinator committing an agent's work to a new branch is a feature of the pipeline, not an exception to this rule.

## Last slice: the README

Written for hiring managers. It has:

- a diagram of the agent loop
- the eval results table, with numbers from real runs only
- a space for a demo GIF
- how to run it
- a section called "What I learned about making agents reliable"

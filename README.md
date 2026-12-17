# Coding agent pipeline

A small team of AI coding agents that takes a task, writes the code, tests it and reviews it, then commits the work to a new branch. Evals measure how well the team does, and a dashboard shows every run step by step.

**[Open the live dashboard preview](https://bethashcroft.github.io/coding-agent-pipeline/)** — built from a real scripted demo run, with every loop, prompt handoff, tool call, check result and diff.

The agents use Claude (`claude-opus-5-5`) through the official Anthropic TypeScript SDK. The agents can only change a small TypeScript pricing library in this repo, and the code they write runs in a locked-down container.

## How the agents work together

```mermaid
flowchart TD
    task([Task]) --> writer["Writer agent<br/>changes files in src/"]
    writer --> tester["Tester agent<br/>adds Vitest tests in tests/"]
    tester --> checks["Checks in a locked-down container<br/>type check, every test, tests that must fail"]
    checks --> reviewer["Reviewer agent<br/>reads the diff and the check results"]
    reviewer --> approved{"Reviewer approves,<br/>checks pass and<br/>more tests pass?"}
    approved -- "No: comments for the writer" --> writer
    approved -- "No: comments only for the tester" --> tester
    approved -- Yes --> branch(["Commit to a new branch"])
```

Work passes between the agents in written handoffs. Each agent gets the task, the change so far, the last check results and any review comments meant for it. In later loops, the writer and the tester take another turn only if a comment is meant for them. The checks and the reviewer run every loop.

The coordinator stops early and records why in any of these cases:
- 4 loops pass without approval
- the next call to Claude could go over the cost cap
- an agent stops early, or its reply can't be read
- the change is empty

## Eval results

There are 10 eval tasks:
- 4 add new pricing rules
- 3 change existing behaviour
- 3 fix bugs

Each task has hidden acceptance tests that the agents never see. An eval runs each task through the loop above, then runs the hidden tests on a separate copy of the work. A task passes only if the reviewer approved it and every hidden test passed.

No eval has run against Claude yet. Every number in this table will come from a real run.

| Task | What it asks for | Hidden tests | Result | Loops | Tokens | Cost | Time |
|---|---|---|---|---|---|---|---|
| buy-one-get-one | A buy-one-get-one-free rule | 14 | Not run yet | | | | |
| bulk-discount | A discount for buying many of one item | 20 | Not run yet | | | | |
| cheapest-item-free | A "cheapest item free" rule | 15 | Not run yet | | | | |
| spend-threshold | A rule that applies only above a spend | 13 | Not run yet | | | | |
| percentage-off-cap | A cap on how much a percentage rule takes off | 14 | Not run yet | | | | |
| round-down-percent | Percentage discounts that never round up | 14 | Not run yet | | | | |
| total-discount | The total a cart saves | 10 | Not run yet | | | | |
| reject-bad-items | Refuse cart lines that make no sense | 15 | Not run yet | | | | |
| negative-discount | Stop hiding rules that take off a negative amount | 10 | Not run yet | | | | |
| protect-cart | Stop rules from changing the caller's cart | 14 | Not run yet | | | | |

## Demo

[Browse the live dashboard preview on GitHub Pages](https://bethashcroft.github.io/coding-agent-pipeline/), built automatically from `npm run demo`.

<!-- Demo GIF goes here: ![The scripted demo and the dashboard](docs/demo.gif) -->

`npm run demo` runs the whole loop on one task, using agent replies written in advance instead of Claude. It shows the writer, tester and reviewer at work, a first try that fails a test and goes back for another loop, the hidden tests, the commit to a new branch, and the saved run in the dashboard. It needs no API key and costs nothing. The dashboard marks the run as scripted, and it never counts as an eval result.

## How to run it

You need Node 26 and Docker.

1. Clone the repo and install:

   ```sh
   git clone https://github.com/Bethashcroft/coding-agent-pipeline.git
   cd coding-agent-pipeline
   npm ci
   ```

2. Copy `.env.example` to `.env`. Set `MYSQL_PASSWORD` to a password of your own. For real runs, also set `ANTHROPIC_API_KEY`. Git ignores `.env`.

3. Build the container the agents' code runs in, then start MySQL and the dashboard:

   ```sh
   npm run sandbox
   docker compose up --detach --wait
   ```

4. Run the scripted demo, then open the dashboard at http://localhost:8080:

   ```sh
   npm run demo
   ```

5. With an API key, run one task, or the eval:

   ```sh
   npm run task -- buy-one-get-one
   npm run eval
   npm run eval -- bulk-discount protect-cart
   ```

   A task stops at $2 and a whole eval at $15. The pipeline checks the most the next call could cost before making it.

To run the tests:

```sh
npm run typecheck
npm test
npm run test:sandbox
npm run test:database
```

The sandbox tests need `npm run sandbox` first. The database tests start their own MySQL container. GitHub Actions runs all of these on every push and pull request.

## What's in the repo

| Folder | What it holds |
|---|---|
| `sample-project/` | The small TypeScript pricing library that the agents work on |
| `pipeline/` | The agents, the coordinator, the sandbox, the checks, the evals and the MySQL run log |
| `evals/tasks/` | The 10 tasks. Each has its brief, hidden tests, how many must pass, and a reference solution |
| `dashboard/` | A read-only API (Hono) and React pages (Vite) for browsing every run |

The stack is Node and TypeScript throughout, the Anthropic TypeScript SDK, MySQL, React with Vite, Vitest, Docker Compose and GitHub Actions.

## What I learned about making agents reliable

**Enforce limits in code, not just in the prompt.** The prompts tell each agent what it may change. The code enforces it:
- The writer can only change files in `src/`, and the tester only files in `tests/`.
- Paths must be short and use plain names.
- The agents' code runs in a container with no network, a read-only file system, no Linux capabilities, and caps on memory, CPU and processes.
- Every run works on a throwaway copy of the project.

**Check that the tests can fail.** A green test run means nothing if the code under test changes how tests are judged. After every passing run, the pipeline adds tests that must fail. If they pass, the checks fail. The type check also rejects `@ts-ignore` and its relatives, and a skipped test or a `.only` test makes the checks fail.

**Don't let "approved" just mean the reviewer said so.** Approval needs three things: the reviewer approves, every check passes, and more tests pass than before the task started. Each review comment goes to the agent that owns the file. If the reviewer's reply can't be read, the run stops instead of guessing.

**Judge the work with tests the agents never see.** The hidden tests never appear in the agents' files, prompts or tool results. They run afterwards on a separate copy of the work, under a random file name, so the agents' code can't tell them apart from any other test.

**Stop before overspending, not after.** Before every call, the pipeline works out the most that call could cost. If that could go over the cap, it stops and says so. Each task has its own cap inside the eval's cap. Every run ends with a named reason: approved, loop limit, cost cap, nothing changed, agent stopped or error.

**Record everything.** Every call to Claude, every tool call and every check goes into MySQL, with tokens, cost and time. When an agent goes wrong, the dashboard shows exactly what it was handed and what it did.

**Test the pipeline without the model.** Scripted replies drive the whole loop in tests, so every stopping rule and every handoff is tested without spending anything. To check that the tests themselves work, I broke the code on purpose in many places and confirmed a test failed each time.

**Know where the gaps are.** When a task changes behaviour that an old test checks, the tester may update that test, and only that test. In an eval, the hidden tests still catch wrong code that a weakened test let through, wherever they cover it. But nothing checks the weakened test itself, and outside evals only the reviewer agent stands between a weakened test and a wrong change.

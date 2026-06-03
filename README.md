# ZK Skills Testing

This repository contains end-to-end evaluations for zero-knowledge application-building skills.

The goal is to test whether a skill can guide an agent from an empty workspace to a working prototype, then capture concrete feedback about what the skill should add, remove, or clarify.

## Test Areas

```text
rln/          RLN skill eval apps, notes, artifacts, and reports
semaphore/    Semaphore skill eval apps, notes, artifacts, and reports
tlsnotary/    TLSNotary skill eval apps, notes, artifacts, and reports
reports/      cross-skill summaries and final feedback
```

## Current Plan

Start with RLN only.

The first RLN eval tests whether an RLN skill can help an agent:

- create a local app environment from scratch;
- build an anonymous chat/posting prototype;
- implement registration, epochs, message submission, and duplicate detection;
- attempt the most realistic available RLN proof/artifact path;
- create a clean frontend that can be manually reviewed;
- run automated tests;
- run the app locally and use browser automation for end-to-end QA;
- produce a final skill feedback report.

Contract and full zk artifact generation are desired, but should be treated as feasibility findings if upstream RLN paths are not production-ready. The test should clearly report what worked, what failed, and what the skill should change.

## Rules For Eval Threads

- Keep generated app code inside the matching test area, for example `rln/`.
- Keep skill feedback in a report file.
- Prefer real verification over optimistic claims.
- Clearly distinguish a real protocol integration from mocks or scaffolding.

# GitHub Actions – low-usage fork policy

The fork deliberately does not run expensive builds and test matrices on each
push or PR. This is a usage-control measure, not a waiver of regression checks.
GitHub can still suspend Actions; a maintainer must re-enable them when required.

## Before merging an integration or releasing a version

Moving a draft PR to Ready for review runs full Linux validation once for
that transition. Opening, updating or pushing to a PR does not trigger it.
Windows remains opt-in: apply the `ci:windows` label to a ready PR from this
repository to run full Windows validation without repeating Linux. Other labels
skip all Windows jobs. Remove and reapply the label to request a new run.
Manual dispatch remains available. If the candidate changes after validation, dispatch
Linux again manually. The commands for the actual candidate branch or tag are:

```sh
gh workflow run linux-smoke.yml --ref YOUR_BRANCH --field mode=full
gh workflow run windows-smoke.yml --ref YOUR_BRANCH --field mode=full
```

Wait for both workflows to pass on the candidate commit (or its current PR merge ref). For intermediate work,
use Linux `mode=build` (default; lint, dead code, build, bundle budget and
platform checks), `mode=tests` (build plus all unit shards), or `mode=browser`
(build plus all Chromium shards). Windows `mode=build` validates native
installation, lint and production build; `mode=full` adds the complete suite.
No tests are removed. Full Linux runs phases in order; at most two matrix jobs
run at once within each workflow. Superseded runs on the same ref are canceled.

Run dependency audit manually as needed; the weekly and lockfile-change audit
remain lightweight automatic checks. Addon catalog checks are limited to PRs
changing the catalog, with platform starts serialized. Badge statistics, Docker publishing and automatic stable-branch movement are
intentionally disabled on this fork, including manual runs. The workflow code
is retained for a future deliberate maintainer decision to restore it. Do not
publish or promote an unvalidated release. Do not start multiple full matrices across
branches or repositories unnecessarily.

The GitHub UI exposes the mode selector under Actions → Run workflow. If Actions
are suspended at the fork level, first use Enable workflows in the repository.

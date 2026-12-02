# Pull requests

How a change goes from a task branch to a PR ready for review. [AGENTS.md](../AGENTS.md)
holds the rules and the writing guide the reviews check against.

## Carry a request to its end point

A request names or implies where the work ends: a diagnosis, a ready PR, a merge. Work to
that point in one go and report there. For example, "the Japanese support page links to the
English privacy policy" ends at a ready PR that fixes it, and "fix it and merge when green"
ends at the merge.

- A report of something wrong ends at its fix. Fix the defect in the same turn you reproduce
  it or find it in the code, and report beside the fix whatever you could not reproduce. For
  example, when the report says "the store buttons overlap on a phone" and the home page at
  a narrow width shows the two buttons on one line, fix the layout; the question "was it
  this?" travels with the PR. A question such as "why is the Traditional Chinese page
  missing from the sitemap?" ends at the diagnosis.
- Take the steps this guide already decides as you reach them: open the draft PR and mark it
  ready when [its conditions](#publishing) hold.
- When a step of a plan the owner adopted has merged, start the next step and say so in the
  report, as long as it is work this guide lets an agent do, and carry it to a ready PR.
  Adopting the plan was the owner's agreement to its steps. For example, after the step that
  rewrites the home page merges, begin the step that rewrites the support page. Publishing
  waits for the owner's word.
- Ask when the answers lead to different products, once, with your recommendation. "Should
  the home page name the price of a Leaf pack?" changes what the site says; "Should I mark
  the PR ready?" does not. While the question is open, finish everything that does not depend
  on its answer.
- Merging and publishing happen on the owner's word. The word for a merge may come with the
  request ("merge when green"); then merge once the PR is ready, the affected localized
  routes have been inspected when pages or layout changed, and
  [hosted CI](../.github/workflows/ci.yml) is green on the same head.
- Work that grows materially beyond the request is described to the owner first and built
  once they agree. For example, a fix that turns out to need a new page, or a change to a
  product, privacy or release-policy claim.

## Before the PR

1. Work on a task branch from `origin/main`; `mise run wt:new -- <branch>` makes a fresh
   worktree. Branch names never begin with `codex` (any case, including `codex/` and
   `codex-`).
2. Run the task's own checks: `mise run check`, or `mise run verify:docs` when only prose
   guides changed.
3. Commit only the task's files.

## Publishing

Push the task branch and open a draft PR against `main`, so hosted CI starts on it. Then run
these at the same time on the pushed commit, not one after another:

- `mise run verify` (`mise run verify:docs` when only prose guides changed), in the
  background;
- for page or layout changes, an inspection of the affected localized routes at narrow and
  wide widths, including keyboard navigation; and
- both [review passes](#review-passes) on `git diff origin/main...HEAD`, as two fresh
  contexts side by side. A pass reads; it runs no build in the checkout, where a second
  build would write over the output of the one verify is running.

Resolve what they find, push the fixes and run `mise run verify` again in the background
while you update the PR description; after material edits, repeat both passes beside it. A
full check counts for the commit it ran on: the PR records `mise run verify` for its current
head.

The description gives the problem and resulting behaviour, the checks that ran with their
results, the review results, and anything not checked, such as visual or browser evidence.
Mark the PR ready for review once `mise run verify` passes for the pushed commit and neither
pass has an open blocker. A blocker that needs a product decision keeps the PR a draft, and
the description names that decision.

Merging and publishing each happen when the owner asks for them. When the owner asked for
the merge with the request ("merge when green"), merge as soon as the PR is ready, the
affected localized routes have been inspected when pages or layout changed, and hosted CI is
green on the same head.

## Review passes

Run each pass in a fresh context, such as a subagent or a new session, that reads the diff
itself rather than the author's summary. Each pass returns its blockers with `file:line`, the
rule or scenario each breaks and a fix, then smaller notes.

### Contract pass

- All four locales (`src/i18n/en.ts`, `ja.ts`, `zh-hans.ts`, `zh-hant.ts`) say the same
  thing, each written natively, with routes, navigation, canonical URLs and metadata
  consistent.
- Wording follows the [writing and terminology guide](../AGENTS.md#writing-and-terminology-guide):
  parallel store verbs, the retired terms it lists, and Japanese orthography.
- Store, X and Discord links come only from `src/i18n/routes.ts`, and the page adds no
  testimonials, usage figures, compatibility badges, availability promises or restricted
  product assets.
- Product, privacy and support claims match the kokage documentation and release records;
  a change that Kokage Cloud's privacy or account pages also state names its follow-up in
  kokage-cloud or kokage.cloud.

### Adversarial pass

- Failure paths: missing translations, empty fields, long strings at narrow widths, broken
  relative links and anchors, and pages that only work with JavaScript.
- Accessibility: headings, link text, focus order and keyboard navigation on the changed
  pages.
- Test integrity: skipped static tests and weakened or deleted assertions.
- Evidence: each claim in the PR description matches a command that ran and its output;
  visual and browser checks that did not run are listed as open.

## Local hooks

`mise run setup` installs `lefthook` hooks for the clone and all of its worktrees. A commit
is refused on `main`, on a `codex*` branch, or with staged whitespace errors. A push is
refused when it targets or deletes `main`, names a `codex*` branch, or its commits carry
whitespace errors. The hooks run only where lefthook is installed and are skipped by
`--no-verify` or `LEFTHOOK=0`; this repository's GitHub plan offers no branch protection, so
they guard the local machine only.

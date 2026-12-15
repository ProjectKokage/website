# Working on the Kokage website

This is Kokage's multilingual static Astro site. Routes exist for English (`/`),
Japanese (`/ja/`), Simplified Chinese (`/zh-hans/`), and Traditional Chinese
(`/zh-hant/`); each locale has a home page, privacy policy (`privacy/`), and
support page (`support/`).

## Start here

Read [README](README.md) and [package.json](package.json). For product claims,
consult the sibling [Kokage documentation index](../kokage/docs/README.md),
current constraints and release records. Preserve current owner decisions and
identify any mismatch with older documentation before changing public claims.
Inspect the working tree, preserve unrelated work and state scope and checks.

## Essential rules

- Keep changes focused and use existing Astro components/styles. Preserve the
  static site, route structure, accessibility and all four language versions.
- Keep translations, navigation, canonical URLs, metadata, privacy and support
  pages consistent. Verify copy against its source rather than inventing claims.
- Link only to the approved App Store and Google Play listings, `kokage.cloud`,
  and Kokage's X and Discord links defined in `src/i18n/routes.ts`. Do not add
  testimonials, usage figures, compatibility badges or unverified availability
  promises without approval in the owning release record.
- Preserve the branding sources recorded in README. Curated real in-app
  screenshots under `public/screenshots/` and the real in-app Cloud Motion
  screen recording under `public/media/` are permitted with owner approval; do
  not add synthetic VRM renders, non-in-app mockups, VRM binaries, raw motion
  data, model weights, voices or other restricted product assets.
- Use the Node version required by package.json and the committed npm lockfile.
  Do not upgrade packages as routine setup. Keep credentials out of Git and
  client-side code.
- Production builds require the approved `KOKAGE_SITE_URL`. Keep development
  and tests on their documented non-public origins; do not invent a live URL.

## Writing and terminology guide

Keep wording parallel across paired elements and consistent within each locale
(`src/i18n/ja.ts`, `src/i18n/en.ts`, `src/i18n/zh-hans.ts`,
`src/i18n/zh-hant.ts`):

- **Store actions and listing links**: Use parallel verbs for the App Store and
  Google Play instead of mixing store badge slogans.
  - Primary download buttons (`hero.appStoreAction` / `hero.googlePlayAction`):
    - Japanese: `App Storeからダウンロード` / `Google Playからダウンロード`
      (do not use `Google Playで手に入れよう` or typo `ダンロード`)
    - English: `Download on the App Store` / `Download on Google Play` (do not
      use `Get it on Google Play`)
    - Simplified Chinese: `在 App Store 下载` / `在 Google Play 下载` (do not
      use `在 Google Play 获取`)
    - Traditional Chinese: `在 App Store 下載` / `在 Google Play 下載` (do not
      use `在 Google Play 取得`)
  - Store listing links (`status.platforms` and `support.sections`):
    - Japanese: `App Storeで見る` / `Google Playで見る` (do not mix with
      `App Storeのこかげ` / `Google Playのこかげ`)
    - English: `View on the App Store` / `View on Google Play` (do not mix with
      `Kokage on the App Store` / `Kokage on Google Play`)
    - Simplified & Traditional Chinese: `在 App Store 查看` /
      `在 Google Play 查看` (do not mix with `App Store 上的 Kokage` /
      `Google Play 上的 Kokage`)
- **Platform and service names**:
  - Pair Apple mobile devices as `iPhoneとiPad` in Japanese (not
    `iPhone・iPad`), `iPhone and iPad` in English, and `iPhone 和 iPad` in
    Chinese.
  - Write `Apple Home` in Japanese and English (`Apple 家庭` in Chinese); do not
    mix `Apple Home` with `Appleの「ホーム」`.
- **Product and feature terms**:
  - Brand name: `こかげ` on Japanese pages (never Latin `Kokage` by itself in
    visible Japanese prose) and `Kokage` on English and Chinese pages. The
    service is `Kokage Cloud` in every language, with a half-width space
    between it and Japanese or Chinese characters (`Kokage Cloud の機能`).
  - Credits and packs: `言の葉` (`Leaf` in English), `言の葉のパック`
    (`Leaf packs`, `言の葉礼包` / `言の葉禮包`).
  - Cloud features: `クラウド会話` (`cloud chat`, `云端对话` / `雲端對話`),
    `クラウドの声` (`cloud voices`, `云端声音` / `雲端聲音`),
    `新しい見た目を作る` / `3Dアバター作成` (`Create a new look` /
    `3D avatar creation`, `制作新形象` / `3D 虚拟形象制作`, `製作新形象` /
    `3D 虛擬形象製作`), `クラウドモーション` (`Cloud Motion`, `云端动作` /
    `雲端動作`).
  - On-device character card setting: `「端末内のみ」` (`on-device only`,
    `仅限设备端` / `僅限裝置端`); do not mix with `端末内推論のみ`
    (`on-device inference only`, `仅限设备端推理` / `僅限裝置端推論`).
  - Report identifier: `受付ID` in Japanese and `Reference ID` in English
    (`参考编号` / `參考編號` in Chinese).
  - Privacy policy link label: `プライバシーポリシーを読む` /
    `Read the privacy policy` / `阅读隐私政策` / `閱讀隱私權政策`.
  - Retired terms: Never use `相棒`, `コンパニオン`, `companion`, or `伙伴` /
    `夥伴` / `陪伴` / `同伴` / `伴侣` / `伴侶`; use `AIキャラクター` /
    `AI character` / `AI 角色`.
- **Japanese orthography**:
  - Katakana long vowel marks: Write `メモリ` (not `メモリー`), and keep
    trailing `ー` on `サーバー`, `ブラウザー`, `ユーザー`, `センサー`.
  - Hiragana vs. Kanji: Write standalone `あと` / `あとから` (not `後から`),
    `ほか`, `すべて`, `すでに`, `すぐ`, `とき`, `こと`, `ため`, `など`,
    `および`, `または`, `とおり`, `わかる`, `できる`, `ください` in hiragana.
  - Numerals: Use Arabic numerals for counts and quantities (`1つ`, `1回`,
    `1件`, `2枚`, `2分`, `3つ`, `6桁`, `7日間`, `24時間`, `60秒`), reserving
    kanji numerals for fixed idioms (`一度`, `一言`, `一時`, `一切`, `一覧`,
    `一部`, `一定`).
  - Website self-reference: Use `このウェブサイト` consistently (not
    `本ウェブサイト`).

## Commands and verification

All checks run through `mise.toml` (pins Node 24 and `lefthook`):

```sh
mise run setup        # npm ci && lefthook install
mise run check        # astro check, the task's own check before the draft PR
mise run verify       # whitespace && npm test (astro check, build, static tests)
mise run verify:docs  # fast gate for prose-only repository guides
mise run wt:new -- <branch>  # create a fresh worktree from origin/main
```

From the repository root without `mise`, install with `npm ci` and run `npm test`.
The test runner owns static tests and the build checks. Use `npm run dev` for
local inspection. For page/layout changes, also inspect the affected localized
routes at narrow and wide widths, including keyboard navigation. A successful
build does not establish visual correctness.

For prose-only repository guides or agent instructions, check relative links,
referenced commands and `mise run verify:docs` (whitespace); rebuilding
the site is unnecessary. Report the checks run and any missing visual or browser
evidence.

### Agent skills (`apm.yml`)

With [APM](https://github.com/microsoft/apm) installed, `apm install` (or
`apm install --frozen`) deploys `design-taste-frontend` (`Leonxlnx/taste-skill`)
and the shared review, worktree, store-listing and cross-repo-impact skills
(`ProjectKokage/agent-workflow`, pinned to one commit) from [`apm.yml`](apm.yml)
and [`apm.lock.yaml`](apm.lock.yaml) into git-ignored `.agents/skills/` and
`.claude/skills/`.

When `design-taste-frontend` is active, this file's rules win over the skill's
greenfield defaults:

- Keep existing Astro components, `src/styles/` tokens, and `SiteLayout.astro`
  head/SEO tags; do not copy `<skill>/assets` into `public/assets` or add
  `starter.html` `page-type` / `site-kind` meta tags.
- Never use `photos.mjs` stand-in photography, `data-assumed` placeholder facts,
  coined names, or `.example` contacts. Only real product facts, links from
  `src/i18n/routes.ts`, and approved captures under `public/screenshots/` and
  `public/media/` belong on the site.
- Run the skill's layout/consistency scripts on demand against local builds
  rather than relying on unreviewed `Stop`-hook waivers; keep `.taste-skill/`
  uncommitted.

## Delivery

Branch names must not begin with `codex` (case-insensitive), including
`codex/` and `codex-`. Rename tool-generated defaults before committing or
pushing; use a descriptive name such as `docs-agent-guides`. Base every PR on
`main`.

Follow [docs/pr-review.md](docs/pr-review.md): when the task's own checks pass,
push only the task files on the task branch and open a draft PR; then run
`mise run verify` (or `mise run verify:docs` for prose-only guides) and both
review passes on `git diff origin/main...HEAD` at the same time. Mark the PR
ready for review once verify has passed on its current head, the affected
routes have been inspected there for a page or layout change, and both
passes have returned with no open blocker.

Carry a request to the end point it names or implies (a diagnosis, a ready
PR, or a merge when the request asks for one in words) in one go. Ask when
the answers lead to different products or the work would grow materially
beyond the request; otherwise decide, and keep working on what does not
depend on an open answer. The guide lists
[the cases](docs/pr-review.md#carry-a-request-to-its-end-point).

Merging and publishing each happen when the owner asks for them. The ask for
a merge, which the guide treats as publishing the site, may come with the
request ("merge when green"), under
[the guide's conditions](docs/pr-review.md#publishing). A PR that needs a
product, privacy or release-policy change says so instead of making it.
Update the owning documentation for lasting behavior changes.

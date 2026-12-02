import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEVELOPMENT_SITE_ORIGIN,
  resolveSiteOrigin,
  TEST_SITE_ORIGIN,
} from "../scripts/site-origin.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const siteOrigin = new URL(process.env.KOKAGE_SITE_URL ?? TEST_SITE_ORIGIN)
  .origin;
const retiredProductTerms = [/相棒/, /コンパニオン/, /companion/i];
const storeLinks = [
  /href="https:\/\/apps\.apple\.com\/app\/id6792312333" rel="external"/,
  /href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.orcalogy\.kokage" rel="external"/,
];

async function read(relativePath) {
  return readFile(new URL(relativePath, `file://${root}/`), "utf8");
}

async function digest(relativePath) {
  const bytes = await readFile(new URL(relativePath, `file://${root}/`));
  return createHash("sha256").update(bytes).digest("hex");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const localeCodes = [
  { locale: "en", hreflang: "en", ogLocale: "en_US", prefix: "" },
  { locale: "ja", hreflang: "ja", ogLocale: "ja_JP", prefix: "/ja" },
  { locale: "zh-hans", hreflang: "zh-Hans", ogLocale: "zh_CN", prefix: "/zh-hans" },
  { locale: "zh-hant", hreflang: "zh-Hant", ogLocale: "zh_TW", prefix: "/zh-hant" },
];

function localizedPath(prefix, page = "") {
  return `${prefix}/${page ? `${page}/` : ""}`;
}

function assertLanguageLinks(html, { locale, page = "" }) {
  const urls = Object.fromEntries(
    localeCodes.map(({ locale: code, prefix }) => [
      code,
      localizedPath(prefix, page),
    ]),
  );
  assert.ok(
    html.includes(
      `data-language-urls="${JSON.stringify(urls).replaceAll('"', "&quot;")}"`,
    ),
  );

  for (const { hreflang, prefix } of localeCodes) {
    assert.match(
      html,
      new RegExp(
        `hreflang="${hreflang}" href="${escapeRegExp(`${siteOrigin}${localizedPath(prefix, page)}`)}"`,
      ),
    );
  }
  assert.match(
    html,
    new RegExp(
      `hreflang="x-default" href="${escapeRegExp(`${siteOrigin}${localizedPath("", page)}`)}"`,
    ),
  );

  const current = localeCodes.find((entry) => entry.locale === locale);
  assert.match(
    html,
    new RegExp(`property="og:locale" content="${current.ogLocale}"`),
  );
  for (const { locale: code, ogLocale } of localeCodes) {
    const alternate = new RegExp(
      `property="og:locale:alternate" content="${ogLocale}"`,
    );
    if (code === locale) {
      assert.doesNotMatch(html, alternate);
    } else {
      assert.match(html, alternate);
    }
  }

  const languageSwitch = html.match(
    /<nav class="language-switch"[\s\S]*?<\/nav>/,
  )?.[0];
  assert.ok(languageSwitch);
  assert.match(languageSwitch, /<details class="language-menu">/);
  assert.match(languageSwitch, /<summary class="language-menu__toggle">/);
  for (const { locale: code, hreflang, prefix } of localeCodes) {
    assert.match(
      languageSwitch,
      new RegExp(
        `href="${escapeRegExp(localizedPath(prefix, page))}" hreflang="${hreflang}" lang="${hreflang}" data-language-option="${code}"`,
      ),
    );
  }
  assert.equal((languageSwitch.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(
    languageSwitch,
    new RegExp(`data-language-option="${locale}" aria-current="page"`),
  );
}

function assertPage(
  html,
  {
    locale,
    autoDetect,
    lang,
    canonical,
    title,
    description,
  },
) {
  assert.match(html, new RegExp(`<html lang="${lang}"`));
  assert.match(html, new RegExp(`data-site-locale="${locale}"`));
  assert.match(
    html,
    new RegExp(`data-language-auto-detect="${String(autoDetect)}"`),
  );
  assertLanguageLinks(html, { locale });
  assert.match(html, /<main id="main">/);
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
  assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}"`));
  assert.match(html, new RegExp(`<title>${escapeRegExp(title)}</title>`));
  assert.match(
    html,
    new RegExp(
      `<meta name="description" content="${escapeRegExp(description)}">`,
    ),
  );
  assert.match(html, new RegExp(`"inLanguage":"${lang}"`));
  assert.match(html, /"@type":"WebSite"/);
  assert.doesNotMatch(html, /href="#"/);
  assert.doesNotMatch(html, /Lorem ipsum|example\.com|TODO|placeholder/i);
  for (const term of retiredProductTerms) {
    assert.doesNotMatch(html, term);
  }

  const primaryNavigation = html.match(
    /<nav class="site-nav"[\s\S]*?<\/nav>/,
  )?.[0];
  assert.ok(primaryNavigation);
  assert.equal((primaryNavigation.match(/<a /g) ?? []).length, 2);
  assert.match(html, /data-theme-toggle/);

  assert.match(html, /class="device-frame"/);
  assert.doesNotMatch(html, /class="vrm-stage"/);
  assert.doesNotMatch(html, /class="chapter-stage"/);
  assert.doesNotMatch(html, /data-sky-stage/);
  assert.doesNotMatch(html, /kokochan-/);
  assert.doesNotMatch(html, /\/_image\//);
  for (const shot of [
    "chat-day.webp",
    "chat-night.webp",
    "photo.webp",
    "personality.webp",
    "characters.webp",
    "voice.webp",
    "newlook.webp",
  ]) {
    assert.match(
      html,
      new RegExp(`src="/screenshots/${locale}/${shot}"`),
      `${locale} ${shot}`,
    );
  }
  assert.match(html, /poster="\/media\/cloud-motion-poster\.webp"/);
  assert.match(html, /src="\/media\/cloud-motion\.mp4" type="video\/mp4"/);
  assert.match(html, /src="\/media\/cloud-motion\.webm" type="video\/webm"/);
  assert.doesNotMatch(html, /<video[^>]*\bautoplay\b/);
  assert.match(html, /data-motion-toggle/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tab"/);
  assert.match(html, /role="tabpanel"/);
  assert.ok(html.indexOf('id="features"') < html.indexOf('id="cloud"'));
  assert.ok(html.indexOf('id="cloud"') < html.indexOf('id="privacy"'));
  assert.match(html, /<ul class="editorial-list" role="list">/);
  assert.match(html, /<ul class="privacy-points" role="list">/);
  for (const link of storeLinks) {
    assert.equal((html.match(new RegExp(link, "g")) ?? []).length, 2);
  }

  for (const id of ["features", "cloud", "privacy", "status"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
}

test("English and Japanese pages emit localized metadata and complete navigation", async () => {
  const [english, japanese] = await Promise.all([
    read("dist/index.html"),
    read("dist/ja/index.html"),
  ]);

  assertPage(english, {
    locale: "en",
    autoDetect: true,
    lang: "en",
    canonical: `${siteOrigin}/`,
    title: "Kokage | Talk with a 3D AI character",
    description:
      "Kokage is an app for talking with a 3D AI character on iPhone, iPad, and Android. Chat for free on your device, or use Kokage Cloud for instant chat, custom voices, 3D avatars, and Cloud Motion.",
  });
  assertPage(japanese, {
    locale: "ja",
    autoDetect: false,
    lang: "ja",
    canonical: `${siteOrigin}/ja/`,
    title: "こかげ | 3DのAIキャラクターと話せるアプリ",
    description:
      "こかげは、iPhone、iPad、Androidで3DのAIキャラクターと会話できるアプリです。ローカルで無料で話せるほか、Kokage Cloud を使って、キャラクターの声や3Dアバター、自然な動きを作れます。",
  });

  assert.match(english, /Talk with a 3D AI character/);
  assert.match(english, /Download on the App Store/);
  assert.match(english, /Download on Google Play/);
  assert.doesNotMatch(english, /Get it on Google Play/);
  assert.equal(
    (english.match(/<span class="brand__name">Kokage<\/span>/g) ?? []).length,
    2,
  );
  assert.match(
    japanese.replaceAll(/<[^>]+>/g, ""),
    /3DのAIキャラクターと、話そう。/,
  );
  assert.match(japanese, /App Storeからダウンロード/);
  assert.match(japanese, /Google Playからダウンロード/);
  assert.doesNotMatch(
    japanese,
    /手に入れよう|ダンロード|iPhone・iPad|メモリー|後から|二枚の葉|クラウドでの会話|新しい3Dの見た目/,
  );
  assert.equal(
    (japanese.match(/<span class="brand__name">こかげ<\/span>/g) ?? []).length,
    2,
  );
  assert.doesNotMatch(japanese, /\bKokage\b(?! Cloud)/);
  assert.doesNotMatch(english, /internal prerelease|not currently distributed/);
  assert.doesNotMatch(japanese, /内部開発中|プレリリース|配布していません/);
  assert.doesNotMatch(english, /reach testers|distributed to testers/);
  assert.doesNotMatch(japanese, /テスト配信を始め|テスターに配信しています/);
  assert.match(english, /Japanese, English, or Chinese/);
  assert.match(english, /Hugging Face/);
  assert.match(english, /VRM/);
  assert.match(japanese, /日本語・英語・中国語/);
  assert.match(japanese, /Hugging Face/);
  assert.match(japanese, /VRM/);
  assert.doesNotMatch(
    `${english}\n${japanese}`,
    /current dependency graph|ONNX Runtime|API 36|署名済み配布|sherpa_onnx|Silero|SenseVoice|fllamer|flvtterm|misakid|fonix|Irodori-TTS|VoxCPM2|NVIDIA ARDY|TRELLIS|FLUX/,
  );
  assert.doesNotMatch(
    japanese,
    /ConversationCoordinator|単調増加|プロジェクター|再生済みサンプル|開発者ゲート|マイクのPCM/,
  );
  assert.doesNotMatch(`${english}\n${japanese}`, /Apple Speech|AVFAudio/);
  assert.doesNotMatch(english, /Voice input is unavailable in this release/);
  assert.doesNotMatch(japanese, /音声入力はこのリリースでは利用できません/);

  for (const name of ["Cloud chat", "Cloud voices", "Create a new look", "Cloud Motion"]) {
    assert.match(english, new RegExp(`<h3>${name}</h3>`));
  }
  assert.match(english, /Optional pay-as-you-go Leaf/);
  assert.match(english, /href="https:\/\/kokage\.cloud\/" rel="external"/);
  assert.doesNotMatch(english, /does not include Kokage Cloud/);
  assert.match(english, /Local chats stay on your device/);
  assert.match(english, /No ads or tracking/);
  assert.doesNotMatch(
    english,
    /remote inference|telemetry|unavailable in this release|persistent history|remains unavailable|Conversation processing stays on your device/,
  );
  for (const name of ["クラウド会話", "クラウドの声", "新しい見た目を作る", "クラウドモーション"]) {
    assert.match(japanese, new RegExp(`<h3>${name}</h3>`));
  }
  assert.match(japanese, /使う分だけの言の葉/);
  assert.match(japanese, /href="https:\/\/kokage\.cloud\/ja\/" rel="external"/);
  assert.doesNotMatch(japanese, /Kokage Cloud は含まれません/);
  assert.match(japanese, /ローカルモデルでの会話は外へ送信されません/);
  assert.match(japanese, /広告もトラッキングもありません/);
  assert.doesNotMatch(japanese, /アクセス解析/);
  assert.doesNotMatch(
    japanese,
    /外部推論|テレメトリー|このリリースでは利用できません|端末内だけに残り|会話履歴にも残しません|報告機能は利用できません|会話の処理は端末の中で/,
  );

  for (const html of [english, japanese]) {
    assert.doesNotMatch(html, /class="privacy-grid"/);
    assert.doesNotMatch(html, /class="network-note"/);
    assert.match(
      html,
      /class="privacy-policy-link" href="\/(?:ja\/)?privacy\/"/,
    );
    assert.match(html, /<nav class="footer-nav"/);
    assert.match(html, /href="\/(?:ja\/)?support\/"/);
  }
});

test("privacy policy pages are localized, indexable, and linked across languages", async () => {
  const [english, japanese] = await Promise.all([
    read("dist/privacy/index.html"),
    read("dist/ja/privacy/index.html"),
  ]);

  const cases = [
    {
      html: english,
      locale: "en",
      lang: "en",
      canonical: `${siteOrigin}/privacy/`,
      title: "Privacy Policy | Kokage",
      description:
        "How Kokage handles on-device and cloud chat, Kokage Cloud motion, voices, speech and avatars, saved conversations, memory, reports, crash reports, feedback, accounts, downloads, and website data.",
      heading:
        "What Kokage keeps on your device and what its cloud features send",
      siteName: "Kokage",
      date: "December 1, 2026",
      homePath: "/",
    },
    {
      html: japanese,
      locale: "ja",
      lang: "ja",
      canonical: `${siteOrigin}/ja/privacy/`,
      title: "プライバシーポリシー | こかげ",
      description:
        "こかげにおけるローカルモデルでの会話とクラウド会話、Kokage Cloud のモーション、声、読み上げ、アバター、会話の保存、記憶、報告、クラッシュレポート、フィードバック、アカウント、ダウンロード、ウェブサイトのデータの扱いを説明します。",
      heading: "こかげが端末に保存するデータと、クラウド機能が送信するデータ",
      siteName: "こかげ",
      date: "2026年12月1日",
      homePath: "/ja/",
    },
  ];

  for (const policy of cases) {
    const { html } = policy;
    assert.match(html, new RegExp(`<html lang="${policy.lang}"`));
    assert.match(html, new RegExp(`data-site-locale="${policy.locale}"`));
    assertLanguageLinks(html, { locale: policy.locale, page: "privacy" });
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="${policy.canonical}"`),
    );
    assert.match(
      html,
      new RegExp(`<title>${escapeRegExp(policy.title)}</title>`),
    );
    assert.match(
      html,
      new RegExp(
        `<meta name="description" content="${escapeRegExp(policy.description)}">`,
      ),
    );
    assert.match(html, /<main id="main" class="policy-page">/);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
    assert.match(
      html,
      new RegExp(`<h1[^>]*>${escapeRegExp(policy.heading)}</h1>`),
    );
    assert.match(
      html,
      new RegExp(
        `<time datetime="2026-12-01">${escapeRegExp(policy.date)}</time>`,
      ),
    );
    assert.match(html, /"@type":"WebPage"/);
    assert.match(
      html,
      new RegExp(
        `"isPartOf":\\{"@type":"WebSite","name":"${policy.siteName}"`,
      ),
    );
    assert.match(html, new RegExp(`class="brand" href="${policy.homePath}"`));
    assert.match(
      html,
      /aria-current="page">[^<]*Privacy policy|aria-current="page">[^<]*プライバシーポリシー/,
    );

    for (const id of [
      "scope",
      "chat",
      "cloud-motion",
      "cloud-voices",
      "avatar-creation",
      "local-data",
      "memory",
      "smart-home",
      "notifications",
      "characters",
      "cloud-account",
      "retention",
      "network",
      "reports",
      "crash-reports",
      "feedback",
      "permissions",
      "website",
      "changes",
    ]) {
      assert.match(html, new RegExp(`href="#${id}"`));
      assert.match(html, new RegExp(`id="${id}"`));
    }

    assert.match(html, /https:\/\/huggingface\.co\/privacy/);
    assert.match(html, /https:\/\/docs\.github\.com\//);
    assert.match(
      html,
      /https:\/\/developers\.google\.com\/fonts\/faq\/privacy/,
    );
    assert.match(html, /https:\/\/formspark\.io\/legal\/privacy-policy\//);
    assert.match(html, /href="https:\/\/openrouter\.ai\/privacy"/);
    assert.match(html, /href="https:\/\/www\.revenuecat\.com\/privacy"/);
    assert.match(html, /href="https:\/\/sentry\.io\/privacy\/"/);
    assert.match(html, /kokage-language/);
    assert.match(html, /kokage-theme/);
    assert.match(html, /user_support@orcalogy\.com/);
    assert.match(html, /Orcalogy LLC/);
    assert.doesNotMatch(html, /Lorem ipsum|TODO|placeholder|\[insert/i);
    assert.doesNotMatch(html, /href="#"/);
    for (const term of retiredProductTerms) {
      assert.doesNotMatch(html, term);
    }
  }

  assert.doesNotMatch(japanese, /\bKokage\b(?! Cloud)/);
  assert.match(japanese, /Kokage Cloud/);

  // Cloud features are disclosed.
  assert.match(english, /or, on supported versions, Kokage Cloud/);
  assert.match(
    english,
    /When replies are made on your device, your conversation stays on your device/,
  );
  assert.match(english, /Kokage Cloud is operated by Orcalogy LLC on Google Cloud/);
  assert.match(english, /own API first, and to the same model through OpenRouter when that fails/);
  assert.match(english, /sends nothing to Cohere, StepFun or StreamLake/);
  assert.match(english, /Cloud Motion is off until you choose Kokage Cloud or turn it on in Settings; once on, it also works when replies are made on your device\./);
  assert.match(english, /Delete Kokage Cloud account/);
  assert.match(english, /Chat with the downloaded model when Leaf runs out/);
  assert.match(english, /Redeem a code/);
  assert.doesNotMatch(english, /transfer code/);
  assert.match(english, /Signing in with Apple \(on iPhone and iPad\) or Google/);
  assert.match(english, /Google Play on Android, together with RevenueCat/);
  assert.match(english, /Removing a character from your library/);
  assert.match(english, /have no fixed deletion date/);
  assert.match(english, /there is no fixed retention period/);
  assert.match(japanese, /対応バージョンでのクラウド会話を選べます/);
  assert.match(japanese, /ローカルモデルで会話するとき、やり取りは端末の外へ送信されません/);
  assert.match(
    japanese,
    /Kokage Cloud はOrcalogy LLCがGoogle Cloud上で運用しています/,
  );
  assert.match(japanese, /まずその会社自身の API に送り/);
  assert.match(japanese, /Cohere、StepFun、StreamLake には会話を送りません/);
  assert.match(japanese, /クラウドモーションは、Kokage Cloud を選ぶか、設定でオンにするまではオフです。/);
  assert.match(japanese, /Kokage Cloud のアカウントを削除/);
  assert.match(japanese, /言の葉が足りないときはダウンロードしたモデルで会話する/);
  assert.match(japanese, /コードを使う/);
  assert.doesNotMatch(japanese, /引き継ぎコード/);
  assert.match(japanese, /Apple（iPhoneとiPad）またはGoogleでサインインすると/);
  assert.match(japanese, /「ライブラリから取り除く」と一覧からは外れますが/);
  assert.match(japanese, /一定の削除期日は設けていません/);
  assert.match(japanese, /保管期間は定めておらず/);

  // Microphone recognition stays on the device; only a confirmed voice-clone
  // recording is uploaded.
  assert.match(english, /Speech recognition runs on your device/);
  assert.match(
    english,
    /Microphone audio and in-progress transcription drafts are discarded immediately/,
  );
  assert.match(japanese, /音声認識はお使いの端末で行います/);
  assert.match(japanese, /その場限りで破棄され、保存・ログ記録・アップロードは一切行いません/);

  // The report reference and the permission prompts are named as the app
  // names and asks for them.
  assert.match(english, /a random Reference ID/);
  assert.match(english, /with the Reference ID shown in the app/);
  assert.doesNotMatch(english, /report reference/);
  assert.match(japanese, /ランダムな受付 ID/);
  assert.match(japanese, /アプリに表示された受付 ID を添えて/);
  assert.doesNotMatch(japanese, /参照ID|報告番号|受付ID/);
  assert.match(english, /when you take a photo for a message or a new avatar/);
  assert.match(english, /Kokage reads only the photo you pick/);
  assert.match(english, /before voice input or voice-clone recording/);
  assert.match(english, /Send crash reports to Sentry\?/);
  assert.match(english, /email user_support@orcalogy\.com with its Reference ID/);
  assert.match(english, /deletes them after 30 days/);
  assert.match(english, /To ask for your crash reports to be deleted sooner, email user_support@orcalogy\.com/);
  assert.match(english, /stores them in the European Union/);
  assert.match(english, /retention page lists no period for the per-launch records/);
  assert.doesNotMatch(english, /not yet set/);
  assert.match(english, /Reports already sent stay with Sentry/);
  assert.match(english, /Feedback carries no installation ID or account identifier/);
  assert.match(english, /with Kokage Cloud, which of its presets makes them/);
  assert.match(english, /A model or Kokage Cloud preset you added yourself appears only as a fixed word/);
  assert.match(japanese, /（Kokage Cloud の場合は使っているプリセット）/);
  assert.match(english, /Kokage then sends one item to Sentry, which stores it in the European Union for Orcalogy LLC and passes your message, without the other facts below, to AI models that mark spam, give the message a title and label its topic; a sample is checked for spam a second time together with its Reference ID\./);
  assert.match(english, /When we read feedback in Sentry, it may also pass recent messages together to an AI model to sum them up and group them\. These models may run outside the European Union\./);
  assert.match(english, /Sentry says it does not use your message to train generative AI models unless we allow it, and we have not\./);
  assert.match(english, /When a report arrives, or when we look into it in Sentry, Sentry may pass it to AI models to group it with similar crashes, sum it up and look for its cause\. These models may run outside the European Union\./);
  assert.match(japanese, /Sentry は Orcalogy LLC に代わってこれを EU 内に保管し、メッセージを、ほかの情報を付けずに AI モデルに渡して、迷惑な投稿かどうかの判定、件名の作成、話題ごとの分類を行います。/);
  assert.match(japanese, /最近のメッセージをまとめて AI モデルに渡し、要約やグループ分けをすることもあります。これらの AI モデルは EU の外で動く場合があります。/);
  assert.match(japanese, /運営が許可しない限りメッセージを生成 AI モデルの学習に使わないとしており、運営は許可していません。/);
  assert.match(japanese, /レポートが届いたときや、運営が Sentry でレポートを調べるときに、Sentry がレポートを AI モデルに渡し、似たクラッシュとまとめたり、要約したり、原因を調べたりする場合があります。これらの AI モデルは EU の外で動く場合があります。/);
  assert.doesNotMatch(
    english,
    /automatic crash reporting|no advertising, analytics|does not measure how you use/,
  );
  assert.match(japanese, /クラッシュレポートを Sentry に送りますか？/);
  assert.match(japanese, /受付 ID を添えて user_support@orcalogy\.com までメール/);
  assert.match(japanese, /レポートは EU 内に保存されます/);
  assert.match(japanese, /30日後に削除されます/);
  assert.match(japanese, /レポートを特定できる情報をお知らせいただいた場合に限り対応できます/);
  assert.match(japanese, /起動ごとの記録の保存期間は、Sentry の保存期間のページに記載がありません/);
  assert.doesNotMatch(japanese, /まだ決まっていません/);
  assert.match(japanese, /フィードバックにはインストール ID もアカウントの識別子も付かず/);
  assert.doesNotMatch(japanese, /クラッシュ情報の自動送信機能|アプリの使い方も計測しません/);
  assert.match(english, /describe the versions of the app that ask/);
  assert.match(english, /The app includes no advertising and records no screen views, taps, or feature counts; crash reports, with one short record per launch, are sent only if you choose to send them/);
  assert.match(english, /The app includes no advertising and records no screen views, taps, or feature counts\. Reports, crash reports, and feedback go to Sentry only as the sections below describe\./);
  assert.match(english, /A summary Sentry makes of a report can remain for up to seven days from when it is made, even if the report is deleted before then\./);
  assert.match(english, /Other screens that show free Leaf, such as Kokage Cloud in Settings and the chat(?:'|&#39;)s message when Leaf runs out, ask for it the same way, also without an account\./);
  assert.match(english, /Versions before 1\.3\.1 turn it on by default when Kokage Cloud is available\./);
  assert.equal(english.match(/a sample is checked for spam a second time together with its Reference ID\./g)?.length, 2);
  assert.doesNotMatch(english, /Cloud Motion is on by default/);
  assert.match(japanese, /アプリに広告はなく、画面の表示、タップ、機能の利用回数は記録しません。クラッシュレポートと起動ごとの短い記録は、送ると答えた場合にだけ送ります/);
  assert.match(japanese, /報告、クラッシュレポート、フィードバックは、以下の項目に記載した場合にだけ Sentry へ送ります。/);
  assert.match(japanese, /Sentry がレポートから作った要約は、作られてから最長7日間保持され/);
  assert.match(japanese, /最初の設定ページが開くと、「返事の作り方」を選ぶ前に/);
  assert.match(japanese, /問い合わせはアプリを起動するたびに1回です。/);
  assert.doesNotMatch(japanese, /設定ページを開くたびに/);
  assert.match(japanese, /言の葉がなくなったときのチャットの案内など、無料の言の葉を表示するほかの画面も、同じようにアカウントなしで問い合わせます。/);
  assert.match(japanese, /1\.3\.1 より前のバージョンでは、Kokage Cloud が使える環境で初期状態からオンになっています。/);
  assert.match(japanese, /一部の報告は、受付 ID を付けて、迷惑な投稿かどうかをもう一度判定されます。/);
  assert.match(japanese, /一部のメッセージは、受付 ID を付けて、迷惑な投稿かどうかをもう一度判定されます。/);
  assert.doesNotMatch(japanese, /Kokage Cloud が使える環境では初期状態でオン/);
  assert.match(english, /Kokage then sends the report to Sentry, the service that also receives crash reports; Sentry stores it in the European Union for Orcalogy LLC and passes the reported text, without the other details below, to AI models that mark spam, give the report a title and label its topic; a sample is checked for spam a second time together with its Reference ID\./);
  assert.match(english, /the first time you use one of its features, such as cloud chat, a cloud voice, Cloud Motion, or the Leaf wallet/);
  assert.match(english, /When the first-run setup page opens, before you choose how replies are made, the app asks Kokage Cloud how much free Leaf a signed-in account gets each day and what Cloud Motion costs per second, once each time the app starts\. These requests carry no account, device identifier, or conversation content/);
  assert.doesNotMatch(english, /Each time the first-run setup page opens/);
  assert.match(english, /opening Settings or chatting only on your device creates none/);
  assert.match(english, /Kokage Cloud receives only standard connection information such as your IP address\. Because they come before your choice, they are sent even if you then chat only on your device\./);
  assert.doesNotMatch(english, /asks Kokage Cloud once/);
  assert.match(english, /with no voice audio, voice description, or account ID/);
  assert.doesNotMatch(english, /creates an account tied to your device automatically|text alone|message alone/);
  assert.match(english, /When we read reports in Sentry, it may pass recent reports and feedback together to an AI model to sum them up and group them\. These models may run outside the European Union\./);
  assert.match(english, /Sentry says it does not use the text to train generative AI models unless we allow it, and we have not\./);
  assert.match(english, /add a note \(optional for a reply, required for voice misuse\)/);
  assert.match(english, /the reported reply is the only chat text Kokage sends to Sentry/);
  assert.match(english, /Sentry keeps a report for 30 days/);
  assert.match(english, /Earlier versions of the app send reports through Formspark instead; their Reference IDs begin with report_\./);
  assert.equal(
    english.match(/A summary or grouping that Sentry already made from it can remain for up to two days\./g)?.length,
    2,
  );
  assert.doesNotMatch(english, /Reports are submitted through Formspark|optional short note|as do submitted reports/);
  assert.match(japanese, /とたずねるバージョンのアプリに適用されます/);
  assert.match(japanese, /報告は、クラッシュレポートの送り先でもある Sentry に届きます。Sentry は Orcalogy LLC に代わって報告を EU 内に保管し、報告した文章を、下に挙げるほかの情報を付けずに AI モデルに渡して、迷惑な投稿かどうかの判定、件名の作成、話題ごとの分類を行います。/);
  assert.match(japanese, /声の作成画面の「声の悪用を報告」から/);
  assert.match(japanese, /声の音声、声のイメージ説明、アカウント ID は含まれません/);
  assert.match(japanese, /Kokage Cloud の機能をはじめて使ったときに、端末に紐づくかたちで作られます/);
  assert.match(japanese, /サインインしたアカウントが毎日もらえる無料の言の葉の量と、クラウドモーションの1秒あたりの料金を、アプリが Kokage Cloud に問い合わせます。/);
  assert.match(japanese, /設定を開いたり、ローカルモデルだけで会話したりしても、アカウントは作られません。/);
  assert.match(japanese, /Kokage Cloud が受け取るのは IP アドレスなどの通常の通信情報だけです。「返事の作り方」を選ぶ前に行うため、ローカルモデルだけで会話する場合にも行われます。/);
  assert.doesNotMatch(japanese, /一度だけ問い合わせます/);
  assert.doesNotMatch(japanese, /件名づけ|端末に紐づくアカウントが自動で作られます/);
  assert.match(japanese, /運営が Sentry で報告を読むときには、最近の報告やフィードバックをまとめて AI モデルに渡し、要約やグループ分けをすることもあります。/);
  assert.match(japanese, /運営が許可しない限り文章を生成 AI モデルの学習に使わないとしており、運営は許可していません。/);
  assert.match(japanese, /返答の報告では任意、声の報告では必須/);
  assert.match(japanese, /Sentry は報告を30日間保管します/);
  assert.match(japanese, /以前のバージョンのアプリは、報告を Formspark に送ります。その受付 ID は report_ で始まります。/);
  assert.equal(japanese.match(/最長2日間残ることがあります/g)?.length, 2);
  assert.doesNotMatch(japanese, /Formspark経由で運営へ報告|任意の短いメモ/);
  assert.match(japanese, /アバター作成用の写真を撮るときにカメラの許可/);
  assert.match(japanese, /声の複製のための録音を始める前にマイクの許可/);

  // Statements the app no longer supports, and draft-only notes, stay out.
  assert.doesNotMatch(
    english,
    /No Kokage account|developer-operated inference|no Kokage login|without a persistent chat log|unavailable in this release|remains? unavailable|must be (?:completed|added)|before publication|before this policy is published|Check:|on-device inference only/i,
  );
  assert.doesNotMatch(
    japanese,
    /アカウント機能と、?開発者が運用する推論|永続的な会話ログへ書き込まず|このリリースでは利用できません|報告機能を利用できない状態|公開前に|Check:|iPhone・iPad|メモリー|後から|端末内推論|Appleの「ホーム」|本ウェブサイト|ダンロード/,
  );
});

test("support pages are bilingual, indexable, and privacy-conscious", async () => {
  const [english, japanese] = await Promise.all([
    read("dist/support/index.html"),
    read("dist/ja/support/index.html"),
  ]);

  const cases = [
    {
      html: english,
      locale: "en",
      lang: "en",
      canonical: `${siteOrigin}/support/`,
      title: "Support | Kokage",
      description:
        "How to download Kokage, helpful tips when something is not working, managing Kokage Cloud and Leaf, your data on device, and how to contact us.",
      heading: "Support for Kokage",
      homePath: "/",
      privacyPath: "/privacy/",
    },
    {
      html: japanese,
      locale: "ja",
      lang: "ja",
      canonical: `${siteOrigin}/ja/support/`,
      title: "サポート | こかげ",
      description:
        "こかげのダウンロード方法、困ったときの確認事項、Kokage Cloud と言の葉の使い方、データの管理、お問い合わせ方法を案内します。",
      heading: "サポートのご案内",
      homePath: "/ja/",
      privacyPath: "/ja/privacy/",
    },
  ];

  for (const support of cases) {
    const { html } = support;
    assert.match(html, new RegExp(`<html lang="${support.lang}"`));
    assert.match(html, new RegExp(`data-site-locale="${support.locale}"`));
    assertLanguageLinks(html, { locale: support.locale, page: "support" });
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="${support.canonical}"`),
    );
    assert.match(
      html,
      new RegExp(`<title>${escapeRegExp(support.title)}</title>`),
    );
    assert.match(
      html,
      new RegExp(
        `<meta name="description" content="${escapeRegExp(support.description)}">`,
      ),
    );
    assert.match(html, /<main id="main" class="support-page">/);
    assert.match(html, /<details class="support-faq"/);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
    assert.match(
      html,
      new RegExp(`<h1[^>]*>${escapeRegExp(support.heading)}</h1>`),
    );
    assert.match(html, /"@type":"WebPage"/);
    assert.match(html, new RegExp(`class="brand" href="${support.homePath}"`));
    assert.match(
      html,
      support.locale === "en"
        ? /To delete a report, or feedback you sent from Settings, email user_support@orcalogy\.com with its Reference ID\./
        : /報告や、設定から送ったフィードバックの削除は、受付 ID を添えて上記メールへご連絡ください。/,
    );
    assert.match(
      html,
      new RegExp(`href="${support.privacyPath}">[^<]*(?:privacy|プライバシー)`),
    );
    assert.match(
      html,
      /href="mailto:user_support@orcalogy\.com\?subject=Kokage%20support"/,
    );
    assert.match(html, /aria-current="page">[^<]*(?:Support|サポート)/);

    for (const id of [
      "availability",
      "troubleshooting",
      "kokage-cloud",
      "permissions",
      "local-data",
      "contact",
    ]) {
      assert.match(html, new RegExp(`href="#${id}"`));
      assert.match(html, new RegExp(`id="${id}"`));
    }

    assert.doesNotMatch(html, /Lorem ipsum|TODO|placeholder|\[insert/i);
    assert.doesNotMatch(html, /href="#"/);
    for (const term of retiredProductTerms) {
      assert.doesNotMatch(html, term);
    }
    for (const link of storeLinks) {
      assert.match(html, link);
    }
  }

  assert.match(english, /cloud features send only what the privacy policy describes/);
  assert.match(english, /use the in-app Report option/);
  assert.doesNotMatch(english, /remains unavailable/);
  assert.match(
    japanese,
    /クラウド機能はプライバシーポリシーに記載したデータだけを送信します/,
  );
  assert.match(japanese, /アプリ内の報告ボタンからお知らせいただけます/);
  assert.doesNotMatch(japanese, /有効にするまで利用できません|\bKokage\b(?!%20support| Cloud)/);
  assert.match(english, /cannot promise a specific response time/);
  assert.match(japanese, /個別の返信時期についてはお約束しておりません/);
  assert.match(
    english,
    /the Google Play version for Android include free on-device chat and optional Kokage Cloud features/,
  );
  assert.doesNotMatch(english, /transfer code/);
  assert.match(english, /Delete Kokage Cloud account/);
  assert.match(japanese, /Android向けのGoogle Play版のどちらでも、無料のオフライン会話に加えて Kokage Cloud/);
  assert.match(japanese, /設定の「Kokage Cloud のアカウントを削除」から/);
  assert.match(english, /microphone access before voice input/);
  assert.match(english, /Retry voice input or check that microphone/);
  assert.match(japanese, /録音を始める前にだけ求めます/);
  assert.match(japanese, /音声入力を再試行するか、OSの設定でマイク/);
  assert.match(japanese, /App Storeで見る/);
  assert.match(japanese, /Google Playで見る/);
  assert.doesNotMatch(
    japanese,
    /手に入れよう|ダンロード|iPhone・iPad|メモリー|後から|App Storeのこかげ|Google Playのこかげ/,
  );
  assert.doesNotMatch(
    english,
    /Get it on Google Play|Kokage on the App Store|Kokage on Google Play/,
  );
});

test("Chinese pages are complete, script-consistent, and free of retired terms", async () => {
  const chineseLocales = [
    {
      locale: "zh-hans",
      lang: "zh-Hans",
      prefix: "/zh-hans",
      // Characters that only appear in the other script.
      otherScript: /[這為們說時會發應頁設備帳戶隱關對話聲雲記憶]/,
      policyClaims: [
        /要把崩溃报告发送给 Sentry 吗？/,
        /反馈不带安装 ID 或账户标识符/,
      ],
    },
    {
      locale: "zh-hant",
      lang: "zh-Hant",
      prefix: "/zh-hant",
      otherScript: /[这为们说时会发应页设备账户隐关对话声云记忆]/,
      policyClaims: [
        /要把當機報告傳送給 Sentry 嗎？/,
        /意見回饋不帶安裝 ID 或帳戶識別碼/,
      ],
    },
  ];
  const retiredChineseTerms = /伙伴|夥伴|陪伴|同伴|伴侣|伴侶|companion/i;

  for (const {
    locale,
    lang,
    prefix,
    otherScript,
    policyClaims,
  } of chineseLocales) {
    for (const page of ["", "privacy", "support"]) {
      const html = await read(`dist${localizedPath(prefix, page)}index.html`);
      const label = `${locale} ${page || "home"}`;
      // Text outside the language menu, whose options name each language in
      // its own script.
      const text = html
        .replace(/<nav class="language-switch"[\s\S]*?<\/nav>/, "")
        .replace(/<script[\s\S]*?<\/script>/g, "")
        .replace(/<[^>]+>/g, " ");

      assert.match(html, new RegExp(`<html lang="${lang}"`), label);
      assert.match(html, new RegExp(`data-site-locale="${locale}"`), label);
      assertLanguageLinks(html, { locale, page });
      assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, label);
      assert.match(html, new RegExp(`"inLanguage":"${lang}"`), label);
      assert.match(
        html,
        new RegExp(`class="brand" href="${escapeRegExp(localizedPath(prefix))}"`),
        label,
      );
      assert.equal(
        (html.match(/<span class="brand__name">Kokage<\/span>/g) ?? []).length,
        2,
        label,
      );
      assert.doesNotMatch(text, retiredChineseTerms, label);
      assert.doesNotMatch(text, otherScript, label);
      assert.doesNotMatch(
        text,
        /在 Google Play (?:获取|取得)|(?:App Store|Google Play) 上的 Kokage|仅限设备端推理|僅限裝置端推論/,
        label,
      );
      // Japanese kana only appears inside the product term 言の葉.
      assert.doesNotMatch(
        text.replaceAll("言の葉", ""),
        /[\u3040-\u309f\u30a0-\u30ff]/,
        label,
      );
      assert.doesNotMatch(html, /Lorem ipsum|TODO|placeholder|href="#"/i, label);
      assert.doesNotMatch(html, /ONNX Runtime/, label);
      if (page !== "privacy") {
        for (const link of storeLinks) {
          assert.match(html, link, label);
        }
      }
    }

    const home = await read(`dist${localizedPath(prefix)}index.html`);
    for (const id of ["features", "cloud", "privacy", "status"]) {
      assert.match(home, new RegExp(`id="${id}"`));
    }
    for (const shot of [
      "chat-day.webp",
      "chat-night.webp",
      "photo.webp",
      "personality.webp",
      "characters.webp",
      "voice.webp",
      "newlook.webp",
    ]) {
      assert.match(
        home,
        new RegExp(`src="/screenshots/${locale}/${shot}"`),
        `${locale} ${shot}`,
      );
    }
    assert.match(home, /poster="\/media\/cloud-motion-poster\.webp"/);
    assert.match(home, /src="\/media\/cloud-motion\.mp4" type="video\/mp4"/);
    assert.match(home, /src="\/media\/cloud-motion\.webm" type="video\/webm"/);
    assert.doesNotMatch(home, /<video[^>]*\bautoplay\b/);
    assert.match(home, /data-motion-toggle/);
    assert.match(home, /role="tablist"/);
    assert.match(home, /role="tab"/);
    assert.match(home, /role="tabpanel"/);
    assert.doesNotMatch(home, /kokochan-/);
    const expectedCloudUrl =
      locale === "zh-hant"
        ? "https://kokage.cloud/zh-hant/"
        : "https://kokage.cloud/zh/";
    assert.match(
      home,
      new RegExp(`href="${escapeRegExp(expectedCloudUrl)}" rel="external"`),
    );
    const privacy = await read(`dist${localizedPath(prefix, "privacy")}index.html`);
    assert.match(privacy, /<time datetime="2026-12-01">2026年12月1日<\/time>/);
    for (const id of ["crash-reports", "feedback"]) {
      assert.match(privacy, new RegExp(`href="#${id}"`));
      assert.match(privacy, new RegExp(`id="${id}"`));
    }
    assert.match(privacy, /href="https:\/\/sentry\.io\/privacy\/"/);
    for (const claim of policyClaims) {
      assert.match(privacy, claim);
    }
    const zs = locale === "zh-hans";
    assert.match(privacy, zs ? /参考编号发送至 user_support@orcalogy\.com/ : /參考編號寄至 user_support@orcalogy\.com/);
    assert.match(privacy, zs ? /存储在欧盟境内/ : /儲存在歐盟境內/);
    const aiClaims = locale === "zh-hans"
      ? [
          /Sentry 代 Orcalogy LLC 将其存储在欧盟境内，并把你的消息（不含其他信息）交给 AI 模型，用来判断是否为垃圾信息、为消息生成标题并按话题分类；/,
          /举报会发送到 Kokage 用来接收崩溃报告的 Sentry。Sentry 代 Orcalogy LLC 将举报存储在欧盟境内，并把被举报的文字（不含下文所列的其他信息）交给 AI 模型，用来判断是否为垃圾信息、生成标题并按话题分类；/,
          /不包含声音音频、声音描述或账户 ID/,
          /应用不包含任何广告，也不记录你打开了哪些界面、点了什么或各功能用了多少次；只有在你选择发送时，才会发送崩溃报告和每次启动的一条简短记录/,
          /举报、崩溃报告和反馈只会按下文各节所述发送给 Sentry。/,
          /Sentry 根据报告生成的汇总，从生成起最多可能保留七天，即使报告已被提前删除。/,
          /在你选择 Kokage Cloud 或在设置中开启之前，云端动作保持关闭/,
          /言の葉用完时聊天中的提示等显示免费言の葉的其他界面，也会以同样的方式、在不带账户的情况下进行查询。/,
          /1\.3\.1 之前的版本在 Kokage Cloud 可用时会默认开启云端动作。/,
          /其中一部分举报会连同参考编号再做一次垃圾信息判断。/,
          /其中一部分消息会连同参考编号再做一次垃圾信息判断。/,
          /你首次使用 Kokage Cloud 的功能（例如云端对话、云端声音、云端动作或言の葉钱包）时，Kokage Cloud 会创建与你的设备绑定的账户/,
          /首次设置页面打开时，在你选择“回复的生成方式”之前，应用会向 Kokage Cloud 查询：已登录的账户每天可获得多少免费言の葉，以及云端动作每秒的价格；每次启动应用，只会查询一次。这些请求不包含账户、设备标识符或对话内容/,
          /只是打开“设置”或只用本地模型对话，不会创建账户。/,
          /Kokage Cloud 只会收到 IP 地址等常规连接信息。由于查询发生在这一选择之前，即使你之后只用本地模型对话，也会发送这些请求。/,
          /我们在 Sentry 中查看举报时，它还可能把近期的举报和反馈一起交给 AI 模型进行汇总和分组。/,
          /举报回复时可选，举报声音滥用时必填/,
          /Sentry 会将举报保存 30 天/,
          /更早版本的应用会通过 Formspark 提交举报，其参考编号以 report_ 开头。/,
          /它还可能把近期的多条消息一起交给 AI 模型进行汇总和分组。这些模型可能在欧盟以外运行。/,
          /除非我们允许，它不会用你的消息训练生成式 AI 模型，而我们没有允许。/,
          /报告到达时，或我们在 Sentry 中查看报告时，Sentry 可能会把报告交给 AI 模型，用来与类似的崩溃归为一组、进行汇总并查找原因。这些模型可能在欧盟以外运行。/,
        ]
      : [
          /Sentry 代 Orcalogy LLC 將其儲存在歐盟境內，並把你的訊息（不含其他資訊）交給 AI 模型，用來判斷是否為垃圾訊息、為訊息產生標題並依話題分類；/,
          /檢舉會傳送到 Kokage 用來接收當機報告的 Sentry。Sentry 代 Orcalogy LLC 將檢舉儲存在歐盟境內，並把被檢舉的文字（不含下文所列的其他資訊）交給 AI 模型，用來判斷是否為垃圾訊息、產生標題並依話題分類；/,
          /不包含聲音音訊、聲音描述或帳戶 ID/,
          /App 不包含任何廣告，也不記錄你開啟了哪些畫面、點了什麼或各功能用了多少次；只有在你選擇傳送時，才會傳送當機報告和每次啟動的一筆簡短紀錄/,
          /檢舉、當機報告和意見回饋只會依下文各節所述傳送給 Sentry。/,
          /Sentry 根據報告產生的彙整，從產生起最多可能保留七天，即使報告已被提前刪除。/,
          /在你選擇 Kokage Cloud 或在設定中開啟之前，雲端動作會保持關閉/,
          /言の葉用完時聊天中的提示等顯示免費言の葉的其他畫面，也會以同樣的方式、在不帶帳戶的情況下進行查詢。/,
          /1\.3\.1 之前的版本，在 Kokage Cloud 可以使用時會預設開啟雲端動作。/,
          /其中一部分檢舉會連同參考編號再做一次垃圾訊息判斷。/,
          /其中一部分訊息會連同參考編號再做一次垃圾訊息判斷。/,
          /你第一次使用 Kokage Cloud 的功能（例如雲端對話、雲端聲音、雲端動作或言の葉錢包）時，Kokage Cloud 會建立與你的裝置綁定的帳戶/,
          /首次設定頁面開啟時，在你選擇「回覆的產生方式」之前，App 會向 Kokage Cloud 查詢：已登入的帳戶每天可獲得多少免費言の葉，以及雲端動作每秒的價格；每次啟動 App，只會查詢一次。這些請求不包含帳戶、裝置識別碼或對話內容/,
          /只是開啟「設定」或只用本機模型對話，不會建立帳戶。/,
          /Kokage Cloud 只會收到 IP 位址等一般連線資訊。由於查詢發生在這個選擇之前，即使你之後只用本機模型對話，也會傳送這些請求。/,
          /我們在 Sentry 中查看檢舉時，它也可能把近期的檢舉和意見回饋一起交給 AI 模型進行彙整和分組。/,
          /檢舉回覆時選填，檢舉聲音濫用時必填/,
          /Sentry 會將檢舉保存 30 天/,
          /較早版本的 App 會透過 Formspark 送出檢舉，其參考編號以 report_ 開頭。/,
          /它也可能把近期的多筆訊息一起交給 AI 模型進行彙整和分組。這些模型可能在歐盟以外執行。/,
          /除非我們允許，否則不會用你的訊息訓練生成式 AI 模型，而我們沒有允許。/,
          /報告送達時，或我們在 Sentry 中查看報告時，Sentry 可能會把報告交給 AI 模型，用來與類似的當機歸為一組、進行彙整並查找原因。這些模型可能在歐盟以外執行。/,
        ];
    aiClaims.push(
      locale === "zh-hans" ? /（由 Kokage Cloud 生成时，还包括所选的预设）/ : /（由 Kokage Cloud 產生時，還包括所選的預設）/,
    );
    for (const claim of aiClaims) {
      assert.match(privacy, claim, locale);
    }
    assert.match(privacy, zs ? /30 天后删除/ : /30 天後刪除/);
    assert.match(privacy, zs ? /更早删除你的崩溃报告/ : /更早刪除你的當機報告/);
    assert.match(privacy, zs ? /数据保留期限页面没有列出/ : /資料保留期限頁面沒有列出/);
    assert.equal(privacy.match(zs ? /最多可能保留两天/g : /最多可能保留兩天/g)?.length, 2, locale);
    assert.doesNotMatch(privacy, /查询一次：|查詢一次：|每次打开首次设置页面|每次開啟首次設定頁面/);
    assert.doesNotMatch(privacy, /举报通过 Formspark 提交|檢舉會透過 Formspark 送出|可选的简短备注|選填的簡短備註/);
    assert.match(home, locale === "zh-hans" ? /无广告，无追踪。/ : /無廣告，無追蹤。/);
    assert.doesNotMatch(home, /无分析|無分析/);
    assert.doesNotMatch(privacy, /会自动创建与你的设备绑定的账户|會自動建立與你的裝置綁定的帳戶|并只把|並只把|云端动作默认开启|雲端動作預設為開啟/);
    const support = await read(`dist${localizedPath(prefix, "support")}index.html`);
    assert.match(
      support,
      /href="mailto:user_support@orcalogy\.com\?subject=Kokage%20support"/,
    );
    assert.match(
      support,
      locale === "zh-hans"
        ? /如需删除举报或你在“设置”中发送的反馈，请将参考编号发至上述邮箱。/
        : /如需刪除檢舉或你在「設定」中傳送的意見回饋，請將參考編號寄至上述信箱。/,
    );
    assert.doesNotMatch(privacy, /尚未确定|尚未確定/);
    assert.doesNotMatch(
      privacy,
      /自动崩溃报告|自動當機回報|广告、分析或|廣告、分析工具或|不统计你如何使用|不統計你如何使用/,
    );
    assert.match(privacy, /kokage-language/);
    assert.match(privacy, /kokage-theme/);
    assert.match(privacy, /user_support@orcalogy\.com/);
    assert.doesNotMatch(privacy, /contact@orcalogy\.com/);
    assert.match(privacy, /Orcalogy LLC/);
    assert.match(privacy, /zh-hans/);
  }
});

test("site origins distinguish development, test, and production builds", () => {
  assert.equal(
    resolveSiteOrigin({ command: "development" }),
    DEVELOPMENT_SITE_ORIGIN,
  );
  assert.equal(
    resolveSiteOrigin({
      command: "build",
      value: TEST_SITE_ORIGIN,
      allowTestOrigin: true,
    }),
    TEST_SITE_ORIGIN,
  );
  assert.equal(
    resolveSiteOrigin({ command: "build", value: "https://astro.build" }),
    "https://astro.build",
  );

  for (const value of [
    undefined,
    "http://localhost:4321",
    "https://localhost",
    TEST_SITE_ORIGIN,
    "https://www.example.com",
    "https://kokage.local",
    "https://internal",
    "https://user:password@astro.build",
    "https://astro.build/path",
    "https://astro.build?preview=true",
    "https://astro.build#preview",
  ]) {
    assert.throws(() => resolveSiteOrigin({ command: "build", value }));
  }
});

test("sitemap and robots output point to the configured production origin", async () => {
  const [sitemap, robots] = await Promise.all([
    read("dist/sitemap-0.xml"),
    read("dist/robots.txt"),
  ]);

  assert.match(sitemap, new RegExp(`${siteOrigin}/ja/`));
  assert.match(sitemap, new RegExp(`${siteOrigin}/privacy/`));
  assert.match(sitemap, new RegExp(`${siteOrigin}/ja/privacy/`));
  assert.match(sitemap, new RegExp(`${siteOrigin}/support/`));
  assert.match(sitemap, new RegExp(`${siteOrigin}/ja/support/`));
  for (const { hreflang, prefix } of localeCodes) {
    assert.match(sitemap, new RegExp(`hreflang="${hreflang}"`));
    for (const page of ["", "privacy", "support"]) {
      assert.match(
        sitemap,
        new RegExp(`<loc>${escapeRegExp(`${siteOrigin}${localizedPath(prefix, page)}`)}</loc>`),
      );
    }
  }
  assert.match(robots, new RegExp(`${siteOrigin}/sitemap-index\.xml`));

  const urlBlocks = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
  for (const page of ["privacy", "support"]) {
    for (const { prefix: locationPrefix } of localeCodes) {
      const location = `${siteOrigin}${localizedPath(locationPrefix, page)}`;
      const block = urlBlocks.find((entry) =>
        entry.includes(`<loc>${location}</loc>`),
      );
      assert.ok(block, location);
      for (const { hreflang, prefix } of localeCodes) {
        assert.match(
          block,
          new RegExp(
            `hreflang="${hreflang}" href="${escapeRegExp(`${siteOrigin}${localizedPath(prefix, page)}`)}"`,
          ),
        );
      }
    }
  }
});

function jsonLd(html) {
  const text = html.match(
    /<script type="application\/ld\+json">([^<]*)<\/script>/,
  )?.[1];
  assert.ok(text, "the page carries schema.org data");
  return JSON.parse(text);
}

test("schema.org data names the app, its stores and its publisher", async () => {
  for (const { prefix, hreflang } of localeCodes) {
    const home = jsonLd(await read(`dist${localizedPath(prefix)}index.html`));
    const byType = Object.fromEntries(
      home["@graph"].map((node) => [node["@type"], node]),
    );
    const app = byType.MobileApplication;
    assert.equal(byType.WebSite.url, `${siteOrigin}${localizedPath(prefix)}`);
    assert.equal(byType.WebSite.inLanguage, hreflang);
    assert.deepEqual(byType.WebSite.about, { "@id": app["@id"] });
    assert.equal(app.operatingSystem, "iOS, iPadOS, Android");
    assert.equal(app.isAccessibleForFree, true);
    assert.deepEqual(app.installUrl, [
      "https://apps.apple.com/app/id6792312333",
      "https://play.google.com/store/apps/details?id=com.orcalogy.kokage",
    ]);
    assert.ok(app.featureList.length > 0);
    assert.deepEqual(app.sameAs, [
      "https://apps.apple.com/app/id6792312333",
      "https://play.google.com/store/apps/details?id=com.orcalogy.kokage",
      "https://x.com/KokageApp",
      "https://discord.gg/srvMM3DyGT",
    ]);
    assert.equal(byType.Organization["@id"], "https://orcalogy.com/#organization");
    assert.equal(app.publisher["@id"], byType.Organization["@id"]);

    for (const page of ["privacy", "support"]) {
      const data = jsonLd(
        await read(`dist${localizedPath(prefix, page)}index.html`),
      );
      assert.equal(data["@type"], "WebPage");
      assert.equal(data.url, `${siteOrigin}${localizedPath(prefix, page)}`);
      assert.equal(data.isPartOf["@id"], byType.WebSite["@id"]);
      assert.equal(data.about["@id"], app["@id"]);
      assert.equal(data.publisher["@id"], byType.Organization["@id"]);
      assert.equal(data.dateModified !== undefined, page === "privacy");
    }
  }
});

test("every page's footer links Kokage's X account and Discord server", async () => {
  const footerLabels = {
    en: ["Kokage on X", "Kokage Discord server"],
    ja: ["こかげのX", "こかげのDiscordサーバー"],
    "zh-hans": ["Kokage 的 X 账号", "Kokage Discord 服务器"],
    "zh-hant": ["Kokage 的 X 帳號", "Kokage Discord 伺服器"],
  };
  for (const { locale, prefix } of localeCodes) {
    const [xLabel, discordLabel] = footerLabels[locale];
    for (const page of ["", "privacy", "support"]) {
      const html = await read(`dist${localizedPath(prefix, page)}index.html`);
      const footer = html.match(/<footer[^>]*>[\s\S]*<\/footer>/)?.[0] ?? "";
      assert.match(
        footer,
        new RegExp(`href="https://x\\.com/KokageApp" rel="external me" aria-label="${xLabel}"`),
        `${locale}/${page}`,
      );
      assert.match(
        footer,
        new RegExp(`href="https://discord\\.gg/srvMM3DyGT" rel="external" aria-label="${discordLabel}"`),
        `${locale}/${page}`,
      );
      assert.match(html, /<meta name="twitter:site" content="@KokageApp"/);
    }
  }
});

test("llms.txt describes Kokage and lists every page in every language", async () => {
  const llms = await read("dist/llms.txt");
  assert.match(llms, /^- \[Kokage on X\]\(https:\/\/x\.com\/KokageApp\): @KokageApp$/m);
  assert.match(llms, /^- \[Kokage Discord server\]\(https:\/\/discord\.gg\/srvMM3DyGT\)$/m);
  assert.match(llms, /^# Kokage\n\n> Kokage is an app for talking with a 3D AI character/);
  assert.match(llms, /\(https:\/\/apps\.apple\.com\/app\/id6792312333\)/);
  assert.match(llms, /\(https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.orcalogy\.kokage\)/);
  for (const { prefix } of localeCodes) {
    for (const page of ["", "privacy", "support"]) {
      assert.ok(
        llms.includes(`](${siteOrigin}${localizedPath(prefix, page)}): `),
        `${prefix}/${page}`,
      );
    }
  }
  for (const term of retiredProductTerms) {
    assert.doesNotMatch(llms, term);
  }
  assert.doesNotMatch(llms, /undefined|\[object /);
});

test("published branding stays byte-identical to Kokage source assets", async () => {
  const expected = new Map([
    [
      "public/brand/kokage-app-icon.svg",
      "27c812d40608e79746f142924cdf98fc5a7d9c8c311d93e2f605293c64b0c1dc",
    ],
    [
      "public/brand/kokage-app-icon.png",
      "3aa093afc19c43be5154b55c13cd3ab4394942629f07d34bce3eb72db9103189",
    ],
    [
      "public/brand/kokage-leaves.svg",
      "e2fd58ce0a1992b73ad1eec538575b3a63306c7e685938b61bc95cd2e76473bc",
    ],
    [
      "public/brand/kokage-large-leaf.svg",
      "a2d0d496959771c6701060c560838f76b854f2f52e4875d0ff55ced1ff940240",
    ],
    [
      "public/brand/kokage-large-leaf-with-petiole.svg",
      "766f7d1f5644d849123818990026444fce3db45bb02bdf5657096dbe1f5d68e5",
    ],
  ]);

  for (const [path, expectedDigest] of expected) {
    assert.equal(await digest(path), expectedDigest, path);
  }
});

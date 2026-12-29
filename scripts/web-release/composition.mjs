import assert from "node:assert/strict";

// Shared by the browser probes and the dependency-free candidate reader.
// Inputs come from this scenario, never from the report under review.
const author = "ليلى 山田";
const handle = "@layla.yamada";
const body = "مرحبا 日本語 — Packed post body stays available.";
const iso = "2026-11-01T19:45:47.123456+00:00";
export const postcardCases = [
  ["default-320", ["Likes: 42", "Replies: 0", "Reposts: 14"], "Post by " + author],
  ["updated-320", ["Likes: 7", "Replies: 3", "Reposts: 0"], "Post by " + author],
  ["translated-320", ["7 إعجاب", "Replies: 3", "再共有 0 件"], author + " の投稿"],
  ["formatted-rtl-320", ["١٬٢٣٤ إعجاب", "Replies: ٠", "再共有 ١٤ 件"], author + " の投稿", "rtl"],
  ["formatted-rtl-240", ["١٬٢٣٤ إعجاب", "Replies: ٠", "再共有 ١٤ 件"], author + " の投稿", "rtl", 240],
  ["fallback-rtl-240", ["Likes: ١٬٢٣٤", "Replies: ٠", "Reposts: ١٤"], "Post by " + author, "rtl", 240],
  ["expanded-rtl-240", ["Anzahl der Gefällt-mir-Markierungen: ١٬٢٣٤", "Anzahl der Antworten auf diesen Beitrag: ٠", "Anzahl der Weiterveröffentlichungen: ١٤"], "Veröffentlichung von ليلى التصميم — Internationalization 日本語", "rtl", 240, "ليلى التصميم — Internationalization 日本語", "@internationalization.design.systems.日本語", "de"],
].map(([stage, stats, name, direction = "ltr", width = 320, displayName = author, username = handle, language = "en"]) =>
  ({ stage, stats, name, direction, width, displayName, username, language, body, iso }));

function checkWidth(viewport, width, language, label) {
  assert.equal(viewport?.language, language, label);
  assert.ok(Math.abs(viewport.width - width) <= 1 && viewport.clientWidth > 0 &&
    viewport.scrollWidth > 0 && viewport.scrollWidth <= viewport.clientWidth + 1, label);
}

export function checkPostcard(stages, label) {
  assert.deepEqual(stages?.map(row => row?.stage), postcardCases.map(row => row.stage), label);
  for (const [i, facts] of stages.entries()) {
    const { stats, name, direction, width, displayName, username, language } = postcardCases[i];
    const { article, viewport, textGeometry } = facts;
    assert.deepEqual([facts.width, article?.tag, article?.label, article?.direction, article?.fontSize],
      [width, "ARTICLE", name, direction, "16px"], label);
    assert.match(article.fontFamily, /Arial/, label);
    assert.deepEqual(facts.stats?.map(text => text.trim()), stats, label);
    assert.equal(facts.body?.trim(), body, label);
    assert.deepEqual(facts.timestamp, { datetime: iso, text: iso }, label);
    checkWidth(viewport, width, language, label);
    assert.ok(Math.abs(viewport.right - viewport.left - width) <= 1, label);
    assert.deepEqual(textGeometry?.map(item => item.text.trim()).sort(),
      [displayName, username, iso, body, ...stats].sort(), label);
    for (const item of textGeometry) {
      assert.ok(item.width > 0 && item.height > 0 && item.visibility === "visible" && item.rects?.length > 0, label);
      assert.ok(item.scrollWidth <= item.clientWidth + 1, label);
      assert.deepEqual(item.clipping, [], label);
      for (const rect of item.rects) {
        assert.ok(rect.left >= viewport.left - 1 && rect.right >= rect.left && rect.right <= viewport.right + 1, label);
      }
    }
  }
}

export const crumbLabels = { a: "الرئيسية", b: "製品", c: "現在" };
export const hostileSeparator = String.fromCodePoint(0x754c, 0x22, 0x5c, 0x0a);
export const breadcrumbCases = [
  ["initial", "abc"], ["pipe", "abc", "|"], ["empty", "abc", ""], ["hostile", "abc", hostileSeparator],
  ["default", "abc"], ["reorder", "cab"], ["translated", "cab", "/", "ja"], ["one", "a", "/", "ja"],
  ["none", "", "/", "ja"], ["three", "abc", "/", "ja"],
].map(([stage, order, separator = "/", language = "ar"]) => ({
  stage, ids: [...order], separator, language, label: language === "ar" ? "مسار التنقل" : "パンくず経路",
}));

export function decorativeText(content) {
  const match = content.match(/^("(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*')\s*\/\s*(?:""|'')$/);
  assert.ok(match, "Separator content requires a CSS string and explicit empty alternative: " + content);
  return match[1].slice(1, -1).replace(/\\([0-9a-f]{1,6})(?:\r\n|[ \t\r\n\f])?|\\([\s\S])/gi,
    (_whole, hex, character) => hex ? String.fromCodePoint(parseInt(hex, 16)) : character);
}

export function checkBreadcrumbs(stages, framework, label) {
  assert.deepEqual(stages?.map(row => row?.stage), breadcrumbCases.map(row => row.stage), label);
  for (const [i, facts] of stages.entries()) {
    const { stage, ...expected } = breadcrumbCases[i];
    const { ids, separator, language } = expected;
    assert.deepEqual(facts.expected, expected, label);
    assert.deepEqual(facts.structure, { tag: "NAV", direction: "rtl", list: "OL", ids }, label);
    checkWidth(facts.consumer, 240, language, label);
    assert.equal(facts.roots?.length, ids.length, label);
    for (const [index, id] of ids.entries()) {
      const root = facts.roots[index];
      assert.equal(root.tag, framework === "lit" && id === "b" ? "FSDS-BREADCRUMBS-ITEM" : "LI", label);
      assert.ok(root.className?.split(/\s+/).includes("crumb-" + id), label);
      assert.deepEqual(root.link, { text: crumbLabels[id], href: "#crumb-" + id, title: "Authored " + id,
        language: "ar", current: id === "c" ? "page" : null }, label);
      assert.deepEqual(root.pseudo?.map(node => decorativeText(node.content)), index && separator ? [separator] : [], label);
    }
    const roles = role => facts.ax.filter(node => !node.ignored && node.role?.value === role);
    assert.ok(Array.isArray(facts.ax), label);
    assert.deepEqual(roles("navigation").map(node => node.name?.value), [expected.label], label);
    assert.equal(roles("list").length, 1, label);
    assert.equal(roles("listitem").length, ids.length, label);
    assert.deepEqual(roles("link").map(node => node.name?.value), ids.map(id => crumbLabels[id]), label);
    assert.deepEqual(roles("StaticText").map(node => node.name?.value).sort(), ids.map(id => crumbLabels[id]).sort(), label);
    if (stage === "initial") assert.equal(facts.nativeTabAndEnter, true, label);
  }
}

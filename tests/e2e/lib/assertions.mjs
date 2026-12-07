/**
 * Strict, opaque-box assertions for the JAGUAR SPK 4-Tier E2E Suite.
 *
 * Integrity rule:
 * - AssertionFailure is raised whenever any product/UX/SEO/brand requirement fails.
 * - SkipTestError is raised ONLY for legitimate environment guards (e.g. missing
 *   live credentials or live non-destructive mutation protection) — NEVER when an
 *   expected product feature or UI element is missing.
 */

export class AssertionFailure extends Error {
  constructor(message, details = undefined) {
    super(message);
    this.name = "AssertionFailure";
    this.details = details;
  }
}

export class SkipTestError extends Error {
  constructor(reason) {
    super(reason);
    this.name = "SkipTestError";
  }
}

export function assert(condition, message, details) {
  if (!condition) {
    throw new AssertionFailure(message, details);
  }
}

export function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new AssertionFailure(
      `${message} (expected: ${JSON.stringify(expected)}, actual: ${JSON.stringify(actual)})`,
      { actual, expected },
    );
  }
}

export function assertMatch(text, regex, message) {
  const str = String(text ?? "");
  if (!regex.test(str)) {
    const preview = str.length > 220 ? `${str.slice(0, 220)}...` : str;
    throw new AssertionFailure(
      `${message} (pattern: ${regex}, actual: ${JSON.stringify(preview)})`,
      { pattern: String(regex), actual: preview },
    );
  }
}

export function assertCleanRuntime(telemetry, opts = {}) {
  const {
    label = "page",
    allowConsolePatterns = [],
    allowServer5xx = false,
  } = opts;

  const pageErrors = telemetry?.pageErrors || [];
  const consoleErrors = (telemetry?.consoleErrors || []).filter(
    (msg) => !allowConsolePatterns.some((re) => re.test(msg)),
  );
  const server5xx = allowServer5xx ? [] : telemetry?.server5xx || [];

  if (pageErrors.length > 0) {
    throw new AssertionFailure(
      `[${label}] Uncaught pageerror(s) detected (${pageErrors.length}): ${pageErrors.slice(0, 3).join(" | ")}`,
      { pageErrors },
    );
  }
  if (consoleErrors.length > 0) {
    throw new AssertionFailure(
      `[${label}] Console error(s) detected (${consoleErrors.length}): ${consoleErrors.slice(0, 3).join(" | ")}`,
      { consoleErrors },
    );
  }
  if (server5xx.length > 0) {
    throw new AssertionFailure(
      `[${label}] HTTP 5xx server error(s) detected (${server5xx.length}): ${server5xx
        .slice(0, 3)
        .map((e) => `${e.status} ${e.url}`)
        .join(" | ")}`,
      { server5xx },
    );
  }
}

/**
 * Unicode emoji matcher catching pictorial emojis, regional-indicator flags (🇹🇭), and
 * keycap emojis (1️⃣) while excluding plain non-emoji glyphs (©®™↔↩↪▶◀▪▫ without U+FE0F),
 * Thai script, ฿, ✓, ✕, •, ·, —, →, digits.
 */
export const EMOJI_PATTERN_SOURCE =
  "(?:(?![©®™↔↩↪▶◀▪▫](?!\\uFE0F))\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic})*|\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3)";

export function findEmojisInText(str) {
  if (!str) return [];
  const re = new RegExp(EMOJI_PATTERN_SOURCE, "gu");
  const matches = String(str).match(re);
  return matches ? [...new Set(matches)] : [];
}

/**
 * Audits BOTH visible document text AND CSS ::before / ::after pseudo-element content
 * across the entire document (including html/body) for any Unicode emojis.
 */
export async function assertZeroEmojis(page, label = "page", rootSelector = null) {
  const result = await page.evaluate(
    ({ emojiSource, selector }) => {
      const re = new RegExp(emojiSource, "gu");
      const findings = [];

      const isPlatformChrome = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const tag = el.tagName?.toLowerCase() || "";
        if (tag.startsWith("grok-")) return true;
        const id = el.id || "";
        if (id.startsWith("grok-") || id.startsWith("__grok")) return true;
        return Boolean(
          el.closest?.("[data-grok-extension], [id^='grok-'], [id^='__grok']"),
        );
      };

      const scopeRoot = selector
        ? document.querySelector(selector)
        : document.body;

      if (!scopeRoot) {
        return { missingRoot: true, findings: [] };
      }

      // 1. Visible text nodes within scopeRoot
      const walker = document.createTreeWalker(scopeRoot, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const parent = node.parentElement;
        if (
          parent &&
          !isPlatformChrome(parent) &&
          !["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(parent.tagName)
        ) {
          const style = window.getComputedStyle(parent);
          if (style.display !== "none" && style.visibility !== "hidden") {
            const text = (node.nodeValue || "").trim();
            if (text) {
              const found = text.match(re);
              if (found && found.length > 0) {
                findings.push({
                  source: "text",
                  tag: parent.tagName.toLowerCase(),
                  id: parent.id || "",
                  emojis: [...new Set(found)],
                  snippet: text.slice(0, 80),
                });
              }
            }
          }
        }
        node = walker.nextNode();
      }

      // 2. CSS ::before and ::after pseudo-elements (document.querySelectorAll("*") includes <html> once)
      const elements = selector
        ? [scopeRoot, ...scopeRoot.querySelectorAll("*")]
        : [...document.querySelectorAll("*")];

      for (const el of elements) {
        if (
          isPlatformChrome(el) ||
          ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)
        ) {
          continue;
        }
        const baseStyle = window.getComputedStyle(el);
        if (baseStyle.display === "none" || baseStyle.visibility === "hidden") {
          continue;
        }
        for (const pseudo of ["::before", "::after"]) {
          const content = window.getComputedStyle(el, pseudo).content;
          if (!content || content === "none" || content === '""' || content === "''") {
            continue;
          }
          const found = content.match(re);
          if (found && found.length > 0) {
            findings.push({
              source: `css${pseudo}`,
              tag: el.tagName.toLowerCase(),
              id: el.id || "",
              emojis: [...new Set(found)],
              snippet: content.slice(0, 80),
            });
          }
        }
      }

      return { missingRoot: false, findings: findings.slice(0, 20) };
    },
    { emojiSource: EMOJI_PATTERN_SOURCE, selector: rootSelector },
  );

  assert(
    !result.missingRoot,
    `[${label}] Emoji audit root selector not found: ${rootSelector}`,
  );
  assert(
    result.findings.length === 0,
    `[${label}] Found forbidden emoji(s) in UI/CSS (${result.findings.length}): ${result.findings
      .slice(0, 5)
      .map(
        (f) =>
          `${f.source}@${f.tag}${f.id ? `#${f.id}` : ""}=[${f.emojis.join(",")}]("${f.snippet}")`,
      )
      .join("; ")}`,
    result.findings,
  );
}

/**
 * Verifies document has no horizontal overflow beyond the viewport width.
 */
export async function assertNoHorizontalOverflow(page, label = "page", tolerancePx = 1) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.clientWidth + tolerancePx,
    `[${label}] Horizontal overflow detected: scrollWidth=${metrics.scrollWidth}px > clientWidth=${metrics.clientWidth}px (innerWidth=${metrics.innerWidth}px)`,
    metrics,
  );
  return metrics;
}

/**
 * Verifies every visible <input>, <select>, and <textarea> has computed font-size >= 16px
 * (prevents iOS Safari auto-zoom and enforces mobile ergonomics).
 */
export async function assertMobileInputFontSizes(page, label = "page", minPx = 16) {
  const offenders = await page.evaluate((minSize) => {
    const fields = [...document.querySelectorAll("input, select, textarea")];
    const bad = [];
    for (const el of fields) {
      const type = (el.getAttribute("type") || "").toLowerCase();
      if (["hidden", "checkbox", "radio", "range", "file", "color"].includes(type)) {
        continue;
      }
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const fontSize = Number.parseFloat(style.fontSize || "0");
      if (fontSize < minSize - 0.1) {
        bad.push({
          tag: el.tagName.toLowerCase(),
          id: el.id || "",
          ariaLabel: el.getAttribute("aria-label") || "",
          placeholder: el.getAttribute("placeholder") || "",
          fontSize,
        });
      }
    }
    return bad;
  }, minPx);

  assert(
    offenders.length === 0,
    `[${label}] Found ${offenders.length} visible input(s) with font-size < ${minPx}px: ${offenders
      .slice(0, 6)
      .map(
        (o) =>
          `${o.tag}${o.id ? `#${o.id}` : ""}(${o.ariaLabel || o.placeholder || "unnamed"}): ${o.fontSize}px`,
      )
      .join(", ")}`,
    offenders,
  );
}

/**
 * Verifies visible interactive elements matching `selector` meet minimum touch target size.
 */
export async function assertTapTargets(
  page,
  selector,
  { minWidth = 44, minHeight = 44, label = selector, requireAtLeastOne = true } = {},
) {
  const result = await page.evaluate(
    ({ sel, minW, minH }) => {
      const nodes = [...document.querySelectorAll(sel)];
      let checked = 0;
      const failures = [];
      for (const el of nodes) {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        checked += 1;
        if (rect.width < minW - 0.5 || rect.height < minH - 0.5) {
          failures.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || "",
            text: (el.getAttribute("aria-label") || el.textContent || "")
              .trim()
              .slice(0, 40),
            width: Math.round(rect.width * 10) / 10,
            height: Math.round(rect.height * 10) / 10,
          });
        }
      }
      return { checked, failures };
    },
    { sel: selector, minW: minWidth, minH: minHeight },
  );

  if (requireAtLeastOne) {
    assert(
      result.checked > 0,
      `[${label}] Expected at least 1 visible tap target matching "${selector}", found 0.`,
    );
  }
  assert(
    result.failures.length === 0,
    `[${label}] Tap target(s) below ${minWidth}x${minHeight}px (${result.failures.length}/${result.checked}): ${result.failures
      .slice(0, 6)
      .map((f) => `${f.tag}${f.id ? `#${f.id}` : ""}("${f.text}")=${f.width}x${f.height}px`)
      .join(", ")}`,
    result,
  );
  return result.checked;
}

/**
 * Confirms every visible nav/category item inside `containerSelector` renders a loaded
 * raster brand PNG/WebP <img> (rejecting .svg / data:image/svg+xml images and missing
 * icons) and ZERO flat inline <svg> icons (permitting <=24px directional Lucide
 * chevrons/arrows ONLY when paired with a loaded raster brand <img>).
 */
export async function assertNoFlatNavOrCategorySvgs(
  page,
  containerSelector,
  label = containerSelector,
) {
  await page
    .waitForFunction(
      (sel) =>
        [...document.querySelectorAll(sel)].some((el) => {
          const st = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            st.display !== "none" &&
            st.visibility !== "hidden" &&
            r.width > 0 &&
            r.height > 0
          );
        }),
      containerSelector,
      { timeout: 5000 },
    )
    .catch(() => {});

  const audit = await page.evaluate(async (sel) => {
    const isVisEl = (el) => {
      if (!el) return false;
      const st = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return (
        st.display !== "none" &&
        st.visibility !== "hidden" &&
        r.width > 0 &&
        r.height > 0
      );
    };

    const container =
      [...document.querySelectorAll(sel)].find(isVisEl) ||
      document.querySelector(sel);
    if (!container) return { missing: true };

    const items = [
      ...container.querySelectorAll("a, button, [role='tab']"),
    ].filter(isVisEl);

    const pendingLoads = [];
    for (const item of items) {
      for (const img of item.querySelectorAll("img")) {
        const st = window.getComputedStyle(img);
        if (st.display === "none" || st.visibility === "hidden") continue;
        const src = img.getAttribute("src") || img.src || "";
        if (/\.svg(\?|$|#)/i.test(src) || /^data:image\/svg\+xml/i.test(src)) {
          continue;
        }
        if (!img.complete) {
          pendingLoads.push(
            new Promise((resolve) => {
              const timer = setTimeout(resolve, 2500);
              const done = () => {
                clearTimeout(timer);
                resolve();
              };
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            }),
          );
        }
      }
    }
    if (pendingLoads.length > 0) {
      await Promise.all(pendingLoads);
    }

    const svgImgItems = [];
    const brokenImgItems = [];
    const missingImgItems = [];
    const flatSvgItems = [];
    let loadedImgCount = 0;

    for (const item of items) {
      const text = (item.getAttribute("aria-label") || item.textContent || "")
        .trim()
        .slice(0, 40);

      const imgs = [...item.querySelectorAll("img")].filter((img) => {
        const st = window.getComputedStyle(img);
        return st.display !== "none" && st.visibility !== "hidden";
      });

      let itemLoadedRasterImgs = 0;
      for (const img of imgs) {
        const src = img.getAttribute("src") || img.src || "";
        if (/\.svg(\?|$|#)/i.test(src) || /^data:image\/svg\+xml/i.test(src)) {
          svgImgItems.push({ id: item.id || "", text, src });
        } else if (!img.complete || img.naturalWidth === 0) {
          brokenImgItems.push({ id: item.id || "", text, src });
        } else {
          const r = img.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            itemLoadedRasterImgs += 1;
            loadedImgCount += 1;
          }
        }
      }

      if (itemLoadedRasterImgs === 0) {
        missingImgItems.push({ id: item.id || "", text });
      }

      const svgs = [...item.querySelectorAll("svg")].filter((svg) => {
        const st = window.getComputedStyle(svg);
        const r = svg.getBoundingClientRect();
        return st.display !== "none" && r.width >= 10 && r.height >= 10;
      });

      const badSvgs = svgs.filter((svg) => {
        const r = svg.getBoundingClientRect();
        const cls = String(svg.getAttribute("class") || "");
        const isDirectionalAffordance =
          /\blucide-(?:arrow-up-right|chevron-(?:right|left|down|up)|arrow-right|external-link)\b/i.test(
            cls,
          ) &&
          r.width <= 24 &&
          r.height <= 24;
        return !(itemLoadedRasterImgs > 0 && isDirectionalAffordance);
      });

      if (badSvgs.length > 0) {
        flatSvgItems.push({ id: item.id || "", text, svgCount: badSvgs.length });
      }
    }

    return {
      missing: false,
      itemCount: items.length,
      loadedImgCount,
      svgImgItems,
      brokenImgItems,
      missingImgItems,
      flatSvgItems,
    };
  }, containerSelector);

  assert(
    !audit.missing,
    `[${label}] Navigation/category container not found: "${containerSelector}"`,
  );
  assert(
    audit.itemCount > 0,
    `[${label}] Container "${containerSelector}" has 0 visible interactive items.`,
  );
  assert(
    audit.svgImgItems.length === 0,
    `[${label}] Found forbidden SVG <img> source(s) inside nav/category chrome (${audit.svgImgItems.length}): ${audit.svgImgItems
      .map((x) => `"${x.text}" -> ${x.src}`)
      .join(", ")}`,
    audit,
  );
  assert(
    audit.brokenImgItems.length === 0,
    `[${label}] Broken brand <img> icon(s) inside nav/category chrome: ${audit.brokenImgItems
      .map((x) => `"${x.text}" -> ${x.src}`)
      .join(", ")}`,
    audit,
  );
  assert(
    audit.missingImgItems.length === 0,
    `[${label}] Nav/category item(s) missing loaded raster brand <img> medallion (${audit.missingImgItems.length}/${audit.itemCount}): ${audit.missingImgItems
      .map((x) => `${x.id ? `#${x.id}` : ""}"${x.text}"`)
      .join(", ")}`,
    audit,
  );
  assert(
    audit.flatSvgItems.length === 0,
    `[${label}] Found flat inline <svg> icon(s) inside nav/category chrome (${audit.flatSvgItems.length}): ${audit.flatSvgItems
      .map((x) => `${x.id ? `#${x.id}` : ""}"${x.text}"(${x.svgCount} svg)`)
      .join(", ")}`,
    audit,
  );
  assert(
    audit.loadedImgCount > 0,
    `[${label}] Expected custom brand PNG/WebP <img> medallion(s) inside "${containerSelector}", found 0 loaded images.`,
    audit,
  );
  return audit;
}

/**
 * Verifies every visible <img> on the page is loaded (complete && naturalWidth > 0).
 */
export async function assertAllVisibleImagesLoaded(page, label = "page") {
  const audit = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll("img")];
    const broken = [];
    let visibleCount = 0;

    for (const img of imgs) {
      const style = window.getComputedStyle(img);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = img.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      // Only require images inside or near the viewport unless eager; eager/loaded must never be broken.
      const isNearViewport =
        rect.bottom >= -100 &&
        rect.top <= window.innerHeight + 300 &&
        rect.right >= -100 &&
        rect.left <= window.innerWidth + 300;
      const isLazy = img.getAttribute("loading") === "lazy";
      if (isLazy && !isNearViewport && !img.complete) continue;

      visibleCount += 1;
      if (!img.complete) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 2500);
          img.addEventListener(
            "load",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
          img.addEventListener(
            "error",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
      }
      if (!img.complete || img.naturalWidth === 0) {
        broken.push({
          src: img.getAttribute("src") || "",
          alt: img.getAttribute("alt") || "",
        });
      }
    }
    return { visibleCount, broken };
  });

  assert(
    audit.broken.length === 0,
    `[${label}] Found ${audit.broken.length} broken visible image(s): ${audit.broken
      .slice(0, 6)
      .map((b) => `${b.src} (alt="${b.alt}")`)
      .join(", ")}`,
    audit,
  );
  return audit;
}

/**
 * Verifies a generated VIP Slip Card PNG rendered inside an <img> locator:
 * - src starts with data:image/png or blob:
 * - image finishes loading with exact expectedWidth (default 1080) and naturalHeight >= minHeight
 * - underlying binary bytes begin with genuine PNG magic header [0x89, 0x50, 0x4E, 0x47]
 * - payload size >= minBytes (proves non-empty real artwork)
 * - offscreen 64x64 pixel sample contains >= minDistinctColors quantized colors (rejects blank/single-color canvases)
 */
export async function assertPngImageSpec(
  page,
  imgLocator,
  {
    expectedWidth = 1080,
    minHeight = 900,
    minBytes = 15000,
    minDistinctColors = 4,
    label = "VIP Slip PNG",
  } = {},
) {
  await imgLocator.waitFor({ state: "visible", timeout: 15000 });
  const handle = await imgLocator.elementHandle();
  assert(Boolean(handle), `[${label}] <img> handle not found.`);

  const info = await page.evaluate(async (img) => {
    const src = img.getAttribute("src") || img.src || "";
    if (!img.complete || img.naturalWidth === 0) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 5000);
        img.addEventListener(
          "load",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
        img.addEventListener(
          "error",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });
    }

    let bytes = null;
    let magic = null;
    let fetchError = null;
    let byteSampleHash = 0;

    if (src.startsWith("data:image/png;base64,")) {
      try {
        const b64 = src.slice("data:image/png;base64,".length);
        const bin = atob(b64);
        bytes = bin.length;
        magic =
          bin.length >= 4
            ? [
                bin.charCodeAt(0),
                bin.charCodeAt(1),
                bin.charCodeAt(2),
                bin.charCodeAt(3),
              ]
            : null;
        for (let i = 0; i < bin.length; i += Math.max(1, Math.floor(bin.length / 256))) {
          byteSampleHash = (byteSampleHash * 31 + bin.charCodeAt(i)) >>> 0;
        }
      } catch (err) {
        fetchError = String(err?.message || err);
      }
    } else if (src.startsWith("blob:")) {
      try {
        const res = await fetch(src);
        const buf = new Uint8Array(await res.arrayBuffer());
        bytes = buf.byteLength;
        magic = buf.byteLength >= 4 ? [buf[0], buf[1], buf[2], buf[3]] : null;
        for (let i = 0; i < buf.byteLength; i += Math.max(1, Math.floor(buf.byteLength / 256))) {
          byteSampleHash = (byteSampleHash * 31 + buf[i]) >>> 0;
        }
      } catch (err) {
        fetchError = String(err?.message || err);
      }
    }

    let distinctColors = null;
    let pixelCheckError = null;
    if (img.complete && img.naturalWidth > 0) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          pixelCheckError = "Failed to acquire 2D canvas context for pixel audit";
        } else {
          ctx.drawImage(img, 0, 0, 64, 64);
          const { data } = ctx.getImageData(0, 0, 64, 64);
          const seen = new Set();
          for (let i = 0; i < data.length; i += 4) {
            const key =
              ((data[i] >> 4) << 12) |
              ((data[i + 1] >> 4) << 8) |
              ((data[i + 2] >> 4) << 4) |
              (data[i + 3] >> 4);
            seen.add(key);
            if (seen.size >= 64) break;
          }
          distinctColors = seen.size;
        }
      } catch (err) {
        pixelCheckError = String(err?.message || err);
      }
    }

    return {
      srcPrefix: src.slice(0, 48),
      isPngOrBlob: src.startsWith("data:image/png") || src.startsWith("blob:"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      bytes,
      magic,
      fetchError,
      byteSampleHash,
      distinctColors,
      pixelCheckError,
    };
  }, handle);

  assert(
    info.isPngOrBlob,
    `[${label}] Expected img src to be data:image/png or blob:, got "${info.srcPrefix}"`,
    info,
  );
  assert(
    info.complete && info.naturalWidth > 0,
    `[${label}] PNG image failed to finish loading (complete=${info.complete}, naturalWidth=${info.naturalWidth}).`,
    info,
  );
  assertEqual(
    info.naturalWidth,
    expectedWidth,
    `[${label}] PNG naturalWidth mismatch`,
  );
  assert(
    info.naturalHeight >= minHeight,
    `[${label}] PNG naturalHeight ${info.naturalHeight}px is below minimum ${minHeight}px.`,
    info,
  );
  assert(
    !info.fetchError,
    `[${label}] Failed to read PNG bytes: ${info.fetchError}`,
    info,
  );
  const validMagic =
    Array.isArray(info.magic) &&
    info.magic[0] === 0x89 &&
    info.magic[1] === 0x50 &&
    info.magic[2] === 0x4e &&
    info.magic[3] === 0x47;
  assert(
    validMagic,
    `[${label}] Binary payload does not start with PNG signature [0x89, 0x50, 0x4E, 0x47], got ${JSON.stringify(info.magic)}`,
    info,
  );
  assert(
    typeof info.bytes === "number" && info.bytes >= minBytes,
    `[${label}] PNG binary size ${info.bytes} bytes is below minimum ${minBytes} bytes (possible blank canvas).`,
    info,
  );
  assert(
    !info.pixelCheckError &&
      typeof info.distinctColors === "number" &&
      info.distinctColors >= minDistinctColors,
    `[${label}] PNG visual entropy too low (distinctColors=${info.distinctColors}, min=${minDistinctColors}, err=${info.pixelCheckError || "none"}) — possible blank or single-color canvas.`,
    info,
  );

  return info;
}

export const DEFAULT_FORBIDDEN_ENGLISH = [
  /\bSomething went wrong\b/i,
  /\bYour order\b/i,
  /\bTonight['’]s Menu\b/i,
  /\bTonight['’]s Deals\b/i,
  /\bExecutive Overview\b/i,
  /\bVIP Shift Closing\b/i,
];

/**
 * Verifies untranslated English placeholder/legacy copy does not appear in visible UI text.
 */
export async function assertNoUntranslatedEnglish(
  page,
  forbiddenPatterns = DEFAULT_FORBIDDEN_ENGLISH,
  label = "page",
) {
  const bodyText = await page.evaluate(() => document.body?.innerText || "");
  const hits = [];
  for (const re of forbiddenPatterns) {
    const m = bodyText.match(re);
    if (m) hits.push(m[0]);
  }
  assert(
    hits.length === 0,
    `[${label}] Untranslated English copy found: ${hits.map((h) => JSON.stringify(h)).join(", ")}`,
    { hits },
  );
}

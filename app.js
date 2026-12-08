/**
 * 黄果短剧新站 v2 — 全新左栏影评刊架构前端交互
 * 特性：
 * - 30 秒剧荒选剧器（心情 + 篇幅实时推荐）
 * - 口碑总榜响应式数据表（sticky 表头/行头 + 容器查询堆叠卡片）
 * - 首页严格去重（shownOnHome Set 确保首页零重复剧集与封面）
 * - 12 篇深度原创长剧评频道 + 8 大场景专题榜 + 120 部多维检索片库
 * - 原生 <dialog closedby="any"> + popover="manual" Toast + 原生 <details> 手风琴
 */

const CONFIG = window.XINZHAN_CONFIG || {};
const DRAMAS = Array.isArray(window.XINZHAN_DRAMAS) ? window.XINZHAN_DRAMAS : [];
const COLLECTIONS = Array.isArray(window.XINZHAN_COLLECTIONS) ? window.XINZHAN_COLLECTIONS : [];
const REVIEWS = Array.isArray(window.XINZHAN_REVIEWS) ? window.XINZHAN_REVIEWS : [];
const FAQS = Array.isArray(window.XINZHAN_FAQS) ? window.XINZHAN_FAQS : [];
const DRAMA_MAP = new Map(DRAMAS.map((d) => [d.id, d]));

const SAVED_KEY = "hg_xinzhan_v2_saved";
const PAGE_SIZE = 16;

if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
}

const state = {
  route: "discover",
  reviewId: null,
  matcherMood: "deep",
  matcherLen: "all",
  rankSort: "rating",
  category: "全部",
  lengthType: "all",
  sort: "rating",
  keyword: "",
  page: 1,
  saved: loadSaved()
};

let toastTimer = null;
const toastEl = document.getElementById("appToast");
const toastMsgEl = document.getElementById("toastMessage");
const liveAnnouncer = document.getElementById("liveAnnouncer");
const detailDialog = document.getElementById("detailDialog");

function loadSaved() {
  try { return new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]")); } catch { return new Set(); }
}

function saveSaved() {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify([...state.saved])); } catch {}
  for (const id of ["savedBadgeSide", "savedBadgeMob"]) {
    const b = document.getElementById(id);
    if (b) b.textContent = String(state.saved.size);
  }
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "className") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const c of list) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  ta.remove();
  return ok;
}

function announce(msg) {
  if (typeof document.ariaNotify === "function") { document.ariaNotify(msg); return; }
  if (liveAnnouncer) {
    liveAnnouncer.textContent = "";
    requestAnimationFrame(() => { liveAnnouncer.textContent = msg; });
  }
}

function showToast(msg) {
  if (detailDialog && detailDialog.open) {
    const fb = document.getElementById("detailInlineFeedback");
    if (fb) fb.textContent = msg;
    announce(msg);
    return;
  }
  if (!toastEl || !toastMsgEl) return;
  toastMsgEl.textContent = msg;
  announce(msg);
  if (typeof toastEl.showPopover === "function") {
    try { if (!toastEl.matches(":popover-open")) toastEl.showPopover(); } catch { toastEl.classList.add(":popover-open"); }
  } else {
    toastEl.classList.add(":popover-open");
  }
  clearTimeout(toastTimer);
  const dismiss = () => {
    if (toastEl.contains(document.activeElement)) { toastTimer = setTimeout(dismiss, 3200); return; }
    try { if (toastEl.matches(":popover-open")) toastEl.hidePopover(); } catch { toastEl.classList.remove(":popover-open"); }
  };
  toastTimer = setTimeout(dismiss, 3200);
}

function toggleSaved(d) {
  if (state.saved.has(d.id)) {
    state.saved.delete(d.id);
    showToast(`已从追剧单移除《${d.title}》`);
  } else {
    state.saved.add(d.id);
    showToast(`已加入追剧单：《${d.title}》`);
  }
  saveSaved();
  document.querySelectorAll(`[data-save-id="${CSS.escape(d.id)}"]`).forEach((btn) => {
    const active = state.saved.has(d.id);
    btn.classList.toggle("is-saved", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.textContent = btn.dataset.saveStyle === "text" ? (active ? "♥ 已在追剧单" : "♡ 加入追剧单") : (active ? "♥" : "♡");
  });
  if (state.route === "saved") renderView();
}

function makeScoreBars(scores) {
  const s = scores || { story: 9.0, production: 9.0, acting: 9.0 };
  const rows = [
    ["剧情逻辑", s.story],
    ["视听制作", s.production],
    ["演技情绪", s.acting]
  ];
  return el("div", { className: "score-bars" }, rows.map(([label, val]) =>
    el("div", { className: "score-bar-item" }, [
      el("div", { className: "score-bar-top" }, [el("span", { text: label }), el("span", { text: val.toFixed(1) })]),
      el("div", { className: "score-bar-track" }, [el("div", { className: "score-bar-fill", style: `width:${Math.min(100, val * 10)}%` })])
    ])
  ));
}

function createAdaptiveCard(d) {
  const isSaved = state.saved.has(d.id);
  const first = (d.links || [])[0];
  return el("div", { className: "drama-card-host" }, [
    el("article", { className: "drama-card" }, [
      el("button", { type: "button", className: "card-poster", "aria-label": `查看《${d.title}》详评`, onClick: () => openDetail(d) }, [
        el("img", { src: d.cover, alt: `《${d.title}》定制艺术封面`, loading: "lazy", decoding: "async" })
      ]),
      el("div", { className: "card-body" }, [
        el("a", {
          href: `./drama/${encodeURIComponent(d.id)}.html`,
          className: "card-title",
          text: d.title,
          onClick: (e) => {
            if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); openDetail(d); }
          }
        }),
        el("div", { className: "card-sub" }, [
          el("span", { text: `${d.category} · ★ ${d.rating.toFixed(1)}` }),
          el("span", { text: `${d.year} · ${d.episodes}` })
        ]),
        el("p", { className: "card-quote", text: `“${d.quote}”` }),
        el("div", { className: "card-actions" }, [
          first
            ? el("a", { className: "card-watch-btn", href: first.url, target: "_blank", rel: "noopener noreferrer nofollow", text: `${first.platform} ↗` })
            : el("button", { type: "button", className: "card-watch-btn", text: "查看详评", onClick: () => openDetail(d) }),
          el("button", {
            type: "button",
            className: `card-save-btn${isSaved ? " is-saved" : ""}`,
            "data-save-id": d.id,
            "aria-pressed": String(isSaved),
            "aria-label": isSaved ? `移除 ${d.title}` : `收藏 ${d.title}`,
            text: isSaved ? "♥" : "♡",
            onClick: () => toggleSaved(d)
          })
        ])
      ])
    ])
  ]);
}

if (detailDialog) {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = detailDialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let downOut = false;
    detailDialog.addEventListener("pointerdown", (e) => { downOut = outside(e); });
    detailDialog.addEventListener("pointerup", (e) => { if (downOut && outside(e)) detailDialog.close(); downOut = false; });
  }
  detailDialog.addEventListener("close", () => {
    detailDialog.returnValue = "";
    const body = document.getElementById("detailDialogBody");
    if (body) body.replaceChildren();
  });
}

function openDetail(d) {
  if (!detailDialog) return;
  const body = document.getElementById("detailDialogBody");
  if (!body) return;
  body.replaceChildren();

  const isSaved = state.saved.has(d.id);
  const watchBtns = (d.links || []).map((lk, i) =>
    el("a", {
      className: i === 0 ? "btn btn-primary" : "btn btn-gold",
      ...(i === 0 ? { autofocus: "" } : {}),
      href: lk.url,
      target: "_blank",
      rel: "noopener noreferrer nofollow",
      text: `${lk.platform} ↗`
    })
  );
  watchBtns.push(
    el("button", {
      type: "button",
      className: "btn btn-ghost",
      text: "📋 复制剧名（App 搜剧）",
      onClick: async () => {
        const ok = await copyText(d.title);
        showToast(ok ? `✓ 已复制《${d.title}》，可直接去抖音 / 红果 / B站 App 粘贴搜正片！` : d.title);
      }
    }),
    el("a", { className: "btn btn-ghost", href: "https://huangguoai.com/", target: "_blank", rel: "noopener noreferrer nofollow", text: "黄果短剧 ↗" })
  );

  body.append(
    el("div", { className: "dialog-top" }, [
      el("h1", { id: "detailTitle", className: "dialog-title", text: `《${d.title}》` }),
      el("button", { type: "button", className: "dialog-close", "aria-label": "关闭详情", text: "×", onClick: () => detailDialog.close("close") })
    ]),
    el("div", { className: "dialog-hero" }, [
      el("div", { className: "dialog-poster" }, [el("img", { src: d.cover, alt: `《${d.title}》艺术海报` })]),
      el("div", {}, [
        el("div", { className: "pill-row" }, [
          el("span", { className: "pill is-gold", text: `★ ${d.rating.toFixed(1)} 口碑` }),
          el("span", { className: "pill is-emerald", text: `${d.category} · ${d.episodes}` }),
          el("span", { className: "pill is-seal", text: `${d.year}年 · ${d.status}` }),
          el("span", { className: "pill", text: `主演/阵容：${d.cast}` })
        ]),
        el("p", { className: "story-quote", text: `“${d.quote}”` }),
        el("p", { style: "margin:0 0 12px;font-size:0.9rem;color:var(--ink-secondary);", text: d.summary }),
        makeScoreBars(d.scores),
        el("div", { className: "action-row" }, [
          el("button", {
            type: "button",
            className: `btn btn-ghost btn-sm${isSaved ? " is-saved" : ""}`,
            "data-save-id": d.id,
            "data-save-style": "text",
            "aria-pressed": String(isSaved),
            text: isSaved ? "♥ 已在追剧单" : "♡ 加入追剧单",
            onClick: () => toggleSaved(d)
          }),
          el("a", { className: "btn btn-ghost btn-sm", href: `./drama/${encodeURIComponent(d.id)}.html`, text: "独立长评档案页 ↗" })
        ])
      ])
    ]),
    el("ul", { className: "deep-review-list" }, (d.highlights || []).map((h) => el("li", { text: h }))),
    el("div", { className: "deep-box-grid" }, [
      el("div", { className: "deep-box" }, [el("strong", { text: "制作风格与节奏" }), d.styleNote || ""]),
      el("div", { className: "deep-box" }, [el("strong", { text: "编辑避坑与观剧建议" }), d.watchTip || ""])
    ]),
    el("div", { className: "watch-box" }, [
      el("p", { className: "watch-box-label", text: "官方正版多平台观看与搜剧入口：" }),
      el("div", { className: "action-row" }, watchBtns),
      el("p", { id: "detailInlineFeedback", className: "inline-feedback", role: "status", "aria-live": "polite" })
    ])
  );

  if (!detailDialog.open) detailDialog.showModal();
  detailDialog.scrollTop = 0;
}

function buildRankingTable(rows, captionText, captionId) {
  return el("div", { tabindex: "0", role: "region", "aria-labelledby": captionId, className: "table-wrapper" }, [
    el("table", { className: "rank-table" }, [
      el("caption", { id: captionId, text: captionText }),
      el("thead", {}, [
        el("tr", {}, [
          el("th", { scope: "col", text: "排名与剧名" }),
          el("th", { scope: "col", text: "题材与集数" }),
          el("th", { scope: "col", text: "口碑总分" }),
          el("th", { scope: "col", text: "主演 / 亮点" }),
          el("th", { scope: "col", text: "编辑一句话定调" }),
          el("th", { scope: "col", text: "操作" })
        ])
      ]),
      el("tbody", {}, rows.map((d, idx) =>
        el("tr", {}, [
          el("th", { scope: "row" }, [
            el("div", { className: "rank-title-cell" }, [
              el("span", { className: `rank-no${idx < 3 ? " is-top3" : ""}`, text: String(idx + 1) }),
              el("div", { className: "rank-mini-poster" }, [el("img", { src: d.cover, alt: d.title, loading: "lazy" })]),
              el("a", {
                href: `./drama/${encodeURIComponent(d.id)}.html`,
                className: "rank-link",
                text: d.title,
                onClick: (e) => {
                  if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); openDetail(d); }
                }
              })
            ])
          ]),
          el("td", { text: `${d.category} · ${d.episodes}` }),
          el("td", {}, [el("span", { className: "pill is-gold", text: `★ ${d.rating.toFixed(1)}` })]),
          el("td", { text: d.cast }),
          el("td", { text: d.note }),
          el("td", {}, [
            el("button", { type: "button", className: "btn btn-primary btn-sm", text: "详评/观看", onClick: () => openDetail(d) })
          ])
        ])
      ))
    ])
  ]);
}

function renderDiscover(main) {
  // 严格首页去重集合：确保整张首页绝不出现任何重复的剧名或封面！
  const shown = new Set();

  // 1. 头版 Bento：左封面主推 + 右 30 秒剧荒选剧器
  const lead = DRAMA_MAP.get("xz-016") || DRAMAS[0];
  if (lead) shown.add(lead.id);

  const matcherBox = el("aside", { className: "matcher-card", "aria-label": "30 秒剧荒选剧器" });
  const renderMatcher = () => {
    matcherBox.replaceChildren();
    const moods = [
      ["deep", "细腻走心"],
      ["burn", "爽燃烧脑"],
      ["fun", "爆笑下饭"]
    ];
    const lens = [
      ["all", "篇幅不限"],
      ["short", "24集内精短"],
      ["long", "60集+长爽"]
    ];
    let pool = DRAMAS.filter((d) => d.id !== lead?.id && d.mood === state.matcherMood);
    if (state.matcherLen !== "all") pool = pool.filter((d) => d.lengthType === state.matcherLen);
    pool.sort((a, b) => b.rating - a.rating || b.hot - a.hot);
    const picks = pool.slice(0, 3);

    matcherBox.append(
      el("div", { className: "matcher-head" }, [
        el("h2", { text: "30 秒剧荒选剧器" }),
        el("p", { text: "点选当下心情与篇幅，实时从 120 部片库精准匹配" })
      ]),
      el("div", { className: "matcher-chips" }, moods.map(([val, label]) =>
        el("button", {
          type: "button",
          className: "m-chip",
          "aria-pressed": String(state.matcherMood === val),
          text: label,
          onClick: () => { state.matcherMood = val; renderMatcher(); }
        })
      )),
      el("div", { className: "matcher-chips" }, lens.map(([val, label]) =>
        el("button", {
          type: "button",
          className: "m-chip",
          "aria-pressed": String(state.matcherLen === val),
          text: label,
          onClick: () => { state.matcherLen = val; renderMatcher(); }
        })
      )),
      el("div", { className: "matcher-results" }, picks.map((p) =>
        el("button", { type: "button", className: "matcher-row", onClick: () => openDetail(p) }, [
          el("div", { className: "matcher-thumb" }, [el("img", { src: p.cover, alt: p.title, loading: "lazy" })]),
          el("div", {}, [
            el("div", { className: "matcher-name", text: p.title }),
            el("div", { className: "matcher-meta", text: `${p.category} · ${p.episodes} · ${p.cast}` })
          ]),
          el("span", { className: "matcher-score", text: p.rating.toFixed(1) })
        ])
      ))
    );
  };
  renderMatcher();

  // 记录默认选剧器 3 部到 shown，避免紧接着下方的排行榜/橱窗撞封面
  DRAMAS.filter((d) => d.id !== lead?.id && d.mood === state.matcherMood)
    .sort((a, b) => b.rating - a.rating || b.hot - a.hot)
    .slice(0, 3)
    .forEach((p) => shown.add(p.id));

  if (lead) {
    const first = (lead.links || [])[0];
    main.append(
      el("section", { className: "bento-front" }, [
        el("article", { className: "cover-story" }, [
          el("div", { className: "story-poster", onClick: () => openDetail(lead) }, [
            el("img", { src: lead.cover, alt: `《${lead.title}》头版艺术封面`, loading: "eager" })
          ]),
          el("div", {}, [
            el("span", { className: "kicker", text: `本期封面头版 · 全库 120 部真实严选` }),
            el("h1", { className: "story-title", text: `《${lead.title}》` }),
            el("div", { className: "pill-row" }, [
              el("span", { className: "pill is-gold", text: `★ ${lead.rating.toFixed(1)} 口碑` }),
              el("span", { className: "pill is-emerald", text: `${lead.category} · ${lead.episodes}` }),
              el("span", { className: "pill", text: lead.cast })
            ]),
            el("p", { className: "story-quote", text: `“${lead.quote}”` }),
            el("p", { style: "margin:0 0 12px;font-size:0.88rem;color:var(--ink-secondary);", text: lead.summary }),
            makeScoreBars(lead.scores),
            el("div", { className: "action-row" }, [
              first ? el("a", { className: "btn btn-primary", href: first.url, target: "_blank", rel: "noopener noreferrer nofollow", text: `前往 ${first.platform} ↗` }) : null,
              el("button", { type: "button", className: "btn btn-gold", text: "阅读完整详评", onClick: () => openDetail(lead) }),
              el("button", { type: "button", className: "btn btn-ghost", text: "📋 复制剧名", onClick: async () => { await copyText(lead.title); showToast(`✓ 已复制《${lead.title}》`); } })
            ])
          ])
        ]),
        matcherBox
      ])
    );
  }

  // 2. 口碑总榜 Top 10 数据表（全部挑选未在首屏出现过的高分神作！）
  const top10 = DRAMAS.filter((d) => !shown.has(d.id))
    .sort((a, b) => b.rating - a.rating || b.hot - a.hot)
    .slice(0, 10);
  top10.forEach((d) => shown.add(d.id));

  main.append(
    el("section", { className: "section-block" }, [
      el("div", { className: "section-head" }, [
        el("h2", {}, ["2026 口碑总榜 · 精选数据表", el("span", { className: "kicker", text: "多维打分 · 零重复" })]),
        el("a", { className: "link-more", href: "#ranking", text: "查看完整 TOP 30 排行榜 →" })
      ]),
      buildRankingTable(top10, "按综合口碑分与完播热度精选 10 部未重复代表作（窄屏自动切换卡片流）", "homeRankCaption")
    ])
  );

  // 3. 深度原创长剧评专栏（展示 4 篇精选，全部 12 篇在 #reviews）
  main.append(
    el("section", { className: "section-block" }, [
      el("div", { className: "section-head" }, [
        el("h2", {}, ["深度原创剧评专栏", el("span", { className: "kicker", text: `共 ${REVIEWS.length} 篇长文` })]),
        el("a", { className: "link-more", href: "#reviews", text: "阅读全部 12 篇长剧评 →" })
      ]),
      el("div", { className: "review-grid" }, REVIEWS.slice(0, 4).map((r) =>
        el("a", { className: "review-card", href: `./reviews/${r.id}.html` }, [
          el("div", { className: "review-meta" }, [
            el("span", { className: "pill is-emerald", text: r.tag }),
            el("span", { text: `${r.date} · ${r.readTime}` })
          ]),
          el("h3", { text: r.title }),
          el("p", { text: r.excerpt }),
          el("span", { className: "link-more", style: "margin-top:auto;", text: "展开深度长评全文 →" })
        ])
      ))
    ])
  );

  // 4. 四大场景画报橱窗（每组 6 部，严格扣除 shown，整页绝对零重复封面！）
  const showcaseGroups = [
    ["古装精品与东方美学", (d) => d.category === "古装精品"],
    ["都市情感与清醒大女主", (d) => d.category === "都市情感"],
    ["年代烟火与民国悬爱", (d) => d.category === "年代烟火" || d.category === "民国悬爱"],
    ["悬疑烧脑、爆笑轻喜与 AI 漫剧", (d) => d.category === "悬疑探案" || d.category === "甜宠轻喜" || d.category === "AI漫剧"]
  ];

  for (const [heading, pred] of showcaseGroups) {
    const picks = DRAMAS.filter((d) => !shown.has(d.id) && pred(d))
      .sort((a, b) => b.hot - a.hot)
      .slice(0, 6);
    picks.forEach((d) => shown.add(d.id));
    if (!picks.length) continue;

    main.append(
      el("section", { className: "section-block" }, [
        el("div", { className: "section-head" }, [
          el("h2", {}, [heading, el("span", { className: "kicker", text: "横排画报橱窗" })]),
          el("a", { className: "link-more", href: "#library", text: "进入 120 部全库筛选 →" })
        ]),
        el("div", { className: "editorial-strip-grid" }, picks.map((d) => createAdaptiveCard(d)))
      ])
    );
  }

  // 5. 八大场景专题合集入口
  main.append(
    el("section", { className: "section-block" }, [
      el("div", { className: "section-head" }, [
        el("h2", {}, ["八大场景专题片单", el("span", { className: "kicker", text: "100% 覆盖 120 部片库" })]),
        el("a", { className: "link-more", href: "#collections", text: "查看全部专题 →" })
      ]),
      el("div", { className: "collection-grid" }, COLLECTIONS.map((c) =>
        el("a", { className: "collection-card", href: `./collections/${c.id}.html` }, [
          el("span", { className: "pill is-gold", style: "align-self:flex-start;", text: `${c.badge} · ${c.dramaIds.length} 部` }),
          el("h3", { text: c.title }),
          el("p", { text: c.desc }),
          el("span", { className: "link-more", style: "margin-top:auto;", text: "打开独立专题页 →" })
        ])
      ))
    ])
  );

  // 6. 原生 <details> 手风琴选片问答（无 heading 嵌套在 summary 中）
  if (FAQS.length) {
    main.append(
      el("section", { className: "section-block", "aria-labelledby": "faqHeading" }, [
        el("div", { className: "section-head" }, [
          el("h2", { id: "faqHeading" }, ["追剧选片常见问答", el("span", { className: "kicker", text: "使用指南" })])
        ]),
        el("div", { className: "accordion-group" }, FAQS.map((item, i) =>
          el("details", i === 0 ? { open: "" } : {}, [
            el("summary", { text: item.q }),
            el("p", { className: "accordion-body", text: item.a })
          ])
        ))
      ])
    );
  }
}

function renderRanking(main) {
  const sorts = [
    ["rating", "综合口碑最高"],
    ["story", "剧情逻辑最强"],
    ["production", "制作质感最佳"],
    ["hot", "全网热度最高"]
  ];
  const sorted = [...DRAMAS].sort((a, b) => {
    if (state.rankSort === "story") return (b.scores?.story || 0) - (a.scores?.story || 0) || b.hot - a.hot;
    if (state.rankSort === "production") return (b.scores?.production || 0) - (a.scores?.production || 0) || b.hot - a.hot;
    if (state.rankSort === "hot") return b.hot - a.hot;
    return b.rating - a.rating || b.hot - a.hot;
  }).slice(0, 30);

  main.append(
    el("div", { className: "section-head" }, [
      el("h1", {}, ["2026 精品短剧口碑总榜 TOP 30", el("span", { className: "kicker", text: "多维排序" })]),
      el("div", { className: "action-row" }, sorts.map(([key, label]) =>
        el("button", {
          type: "button",
          className: `btn btn-sm ${state.rankSort === key ? "btn-primary" : "btn-ghost"}`,
          text: label,
          onClick: () => { state.rankSort = key; renderView(); }
        })
      ))
    ]),
    buildRankingTable(sorted, `当前按「${sorts.find((x) => x[0] === state.rankSort)?.[1]}」排序，共展示前 30 部`, "fullRankCaption")
  );
}

function renderReviews(main) {
  main.append(
    el("div", { className: "section-head" }, [
      el("h1", {}, [`深度原创剧评刊（共 ${REVIEWS.length} 篇）`, el("span", { className: "kicker", text: "拆解剧情、审美与选片逻辑" })])
    ]),
    el("div", { className: "review-grid" }, REVIEWS.map((r) =>
      el("article", { className: "review-card" }, [
        el("div", { className: "review-meta" }, [
          el("span", { className: "pill is-emerald", text: r.tag }),
          el("span", { text: `${r.date} · ${r.readTime}` })
        ]),
        el("h3", {}, [el("a", { href: `./reviews/${r.id}.html`, text: r.title })]),
        el("p", { text: r.excerpt }),
        el("div", { className: "pill-row", style: "margin-top:4px;" }, (r.dramaIds || []).map((id) => {
          const d = DRAMA_MAP.get(id);
          return d ? el("button", { type: "button", className: "pill", style: "cursor:pointer;", text: `《${d.title}》`, onClick: () => openDetail(d) }) : null;
        })),
        el("a", { className: "link-more", style: "margin-top:auto;", href: `./reviews/${r.id}.html`, text: "阅读独立长文版 →" })
      ])
    ))
  );
}

function renderCollections(main) {
  main.append(
    el("div", { className: "section-head" }, [
      el("h1", {}, [`八大场景专题片单（覆盖全部 ${DRAMAS.length} 部）`])
    ]),
    el("div", { className: "collection-grid" }, COLLECTIONS.map((c) =>
      el("a", { className: "collection-card", href: `./collections/${c.id}.html` }, [
        el("span", { className: "pill is-gold", style: "align-self:flex-start;", text: `${c.badge} · ${c.dramaIds.length} 部严选` }),
        el("h3", { text: c.title }),
        el("p", { text: c.desc }),
        el("span", { className: "link-more", style: "margin-top:auto;", text: "进入专题完整片单 →" })
      ])
    ))
  );
}

function renderLibrary(main) {
  const cats = ["全部", ...(CONFIG.categories || [])];
  main.append(
    el("div", { className: "section-head" }, [
      el("h1", {}, [`全部真实片库（共 ${DRAMAS.length} 部）`]),
      el("button", { type: "button", className: "btn btn-ghost btn-sm", text: "重置筛选", onClick: () => { state.category = "全部"; state.lengthType = "all"; state.sort = "rating"; state.keyword = ""; state.page = 1; renderView(); } })
    ]),
    el("section", { className: "filter-panel" }, [
      el("div", { className: "filter-grid" }, [
        el("div", { className: "filter-field" }, [
          el("label", { for: "libCat", text: "八大题材分类" }),
          el("select", { id: "libCat", className: "filter-select", onChange: (e) => { state.category = e.target.value; state.page = 1; renderLibraryGrid(); } },
            cats.map((c) => el("option", { value: c, text: c, ...(c === state.category ? { selected: "" } : {}) }))
          )
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "libLen", text: "篇幅偏好" }),
          el("select", { id: "libLen", className: "filter-select", onChange: (e) => { state.lengthType = e.target.value; state.page = 1; renderLibraryGrid(); } }, [
            el("option", { value: "all", text: "全部篇幅", ...(state.lengthType === "all" ? { selected: "" } : {}) }),
            el("option", { value: "short", text: "精短横屏（30集以内）", ...(state.lengthType === "short" ? { selected: "" } : {}) }),
            el("option", { value: "long", text: "长爽追更（40集+/多季）", ...(state.lengthType === "long" ? { selected: "" } : {}) })
          ])
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "libSort", text: "排序方式" }),
          el("select", { id: "libSort", className: "filter-select", onChange: (e) => { state.sort = e.target.value; state.page = 1; renderLibraryGrid(); } }, [
            el("option", { value: "rating", text: "口碑评分最高", ...(state.sort === "rating" ? { selected: "" } : {}) }),
            el("option", { value: "hot", text: "全网热度最高", ...(state.sort === "hot" ? { selected: "" } : {}) }),
            el("option", { value: "date", text: "最新收录优先", ...(state.sort === "date" ? { selected: "" } : {}) })
          ])
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "libKw", text: "剧名 / 主演 / 金句关键词" }),
          el("input", { id: "libKw", className: "filter-input", type: "search", placeholder: "搜刘萧旭、王格格、豆瓣...", value: state.keyword, onInput: (e) => { state.keyword = e.target.value.trim(); state.page = 1; renderLibraryGrid(); } })
        ])
      ])
    ]),
    el("div", { id: "libGridWrap" })
  );
  renderLibraryGrid();
}

function renderLibraryGrid() {
  const wrap = document.getElementById("libGridWrap");
  if (!wrap) return;
  wrap.replaceChildren();
  const kw = state.keyword.toLowerCase();
  let list = DRAMAS.filter((d) => {
    if (state.category !== "全部" && d.category !== state.category) return false;
    if (state.lengthType !== "all" && d.lengthType !== state.lengthType) return false;
    if (kw && !`${d.title} ${d.cast} ${d.category} ${d.quote} ${d.summary} ${(d.tags || []).join(" ")}`.toLowerCase().includes(kw)) return false;
    return true;
  });

  if (state.sort === "hot") list.sort((a, b) => b.hot - a.hot);
  else if (state.sort === "date") list.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.hot - a.hot);
  else list.sort((a, b) => b.rating - a.rating || b.hot - a.hot);

  if (!list.length) {
    wrap.append(el("div", { className: "empty-state" }, [el("h3", { text: "没有找到匹配的短剧" }), el("p", { text: "请尝试更换关键词或点击「重置筛选」。" })]));
    return;
  }

  const totalPages = Math.ceil(list.length / PAGE_SIZE);
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const pageItems = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

  wrap.append(
    el("p", { style: "margin:0 0 14px;font-size:0.85rem;color:var(--ink-secondary);", text: `共检索到 ${list.length} 部精品短剧 · 第 ${state.page} / ${totalPages} 页` }),
    el("div", { className: "library-grid" }, pageItems.map((d) => createAdaptiveCard(d)))
  );

  if (totalPages > 1) {
    const pager = el("nav", { className: "pagination", "aria-label": "片库分页" });
    pager.append(el("button", { type: "button", className: "page-btn", text: "上一页", disabled: state.page <= 1, onClick: () => { state.page--; renderLibraryGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); } }));
    for (let p = 1; p <= totalPages; p++) {
      pager.append(el("button", { type: "button", className: "page-btn", text: String(p), ...(p === state.page ? { "aria-current": "page" } : {}), onClick: () => { state.page = p; renderLibraryGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); } }));
    }
    pager.append(el("button", { type: "button", className: "page-btn", text: "下一页", disabled: state.page >= totalPages, onClick: () => { state.page++; renderLibraryGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); } }));
    wrap.append(pager);
  }
}

function renderSaved(main) {
  const items = DRAMAS.filter((d) => state.saved.has(d.id));
  main.append(
    el("div", { className: "section-head" }, [
      el("h1", {}, [`我的本地追剧单（${items.length}）`]),
      items.length ? el("button", { type: "button", className: "btn btn-ghost btn-sm", text: "清空追剧单", onClick: () => { state.saved.clear(); saveSaved(); renderView(); } }) : null
    ])
  );
  if (!items.length) {
    main.append(el("div", { className: "empty-state" }, [
      el("h3", { text: "我的追剧单还是空的" }),
      el("p", { text: "在任意短剧卡片上点击「♡」即可免登录保存在本地，随时回来继续追更。" }),
      el("a", { className: "btn btn-primary", href: "#library", text: `去逛 ${DRAMAS.length} 部全部片库` })
    ]));
    return;
  }
  main.append(el("div", { className: "editorial-strip-grid" }, items.map((d) => createAdaptiveCard(d))));
}

function initShell() {
  const fc = document.getElementById("footerCollections");
  if (fc) {
    fc.replaceChildren();
    for (const c of COLLECTIONS) {
      fc.append(el("a", { className: "footer-pill", href: `./collections/${c.id}.html`, text: c.title }));
    }
  }
  const fp = document.getElementById("footerPartners");
  if (fp) {
    fp.replaceChildren();
    for (const p of CONFIG.partners || []) {
      fp.append(el("a", { className: "footer-pill", href: p.url, target: "_blank", rel: "noopener noreferrer nofollow", text: `${p.name} ↗` }));
    }
  }
  const notice = document.getElementById("footerNotice");
  if (notice) notice.textContent = CONFIG.footerNotice || "";

  const form = document.getElementById("globalSearchForm");
  const input = document.getElementById("globalSearchInput");
  if (form && input) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      state.keyword = input.value.trim();
      state.category = "全部";
      state.lengthType = "all";
      state.page = 1;
      location.hash = "#library";
      renderView();
    });
  }
  saveSaved();
}

function renderView() {
  const main = document.getElementById("appMain");
  if (!main) return;
  main.replaceChildren();
  document.querySelectorAll(".rail-link[data-route]").forEach((a) => {
    if (a.dataset.route === state.route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (state.route === "ranking") renderRanking(main);
  else if (state.route === "reviews") renderReviews(main);
  else if (state.route === "collections") renderCollections(main);
  else if (state.route === "library") renderLibrary(main);
  else if (state.route === "saved") renderSaved(main);
  else { state.route = "discover"; renderDiscover(main); }
}

function onHash() {
  const raw = location.hash.replace(/^#/, "");
  const valid = new Set(["discover", "ranking", "reviews", "collections", "library", "saved"]);
  state.route = valid.has(raw) ? raw : "discover";
  renderView();
  window.scrollTo({ top: 0 });
}

initShell();
window.addEventListener("hashchange", onHash);
onHash();

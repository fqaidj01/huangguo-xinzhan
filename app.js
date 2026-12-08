/**
 * 黄果短剧新站 - 前端交互逻辑
 */

const CONFIG = window.XINZHAN_CONFIG || {};
const DRAMAS = Array.isArray(window.XINZHAN_DRAMAS) ? window.XINZHAN_DRAMAS : [];
const COLLECTIONS = Array.isArray(window.XINZHAN_COLLECTIONS) ? window.XINZHAN_COLLECTIONS : [];
const SAVED_KEY = "hg_xinzhan_saved_v1";
const PAGE_SIZE = 12;

if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
}

const state = {
  route: "home",
  category: "全部",
  status: "全部",
  sort: "date",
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
  const b = document.getElementById("savedBadge");
  if (b) b.textContent = String(state.saved.size);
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

function toggleSaved(drama) {
  if (state.saved.has(drama.id)) {
    state.saved.delete(drama.id);
    showToast(`已从我的片单移除《${drama.title}》`);
  } else {
    state.saved.add(drama.id);
    showToast(`已收藏《${drama.title}》`);
  }
  saveSaved();
  document.querySelectorAll(`[data-save-id="${CSS.escape(drama.id)}"]`).forEach((btn) => {
    const active = state.saved.has(drama.id);
    btn.classList.toggle("is-favorited", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.textContent = btn.dataset.saveStyle === "text" ? (active ? "♥ 已在片单" : "♡ 加入片单") : (active ? "♥" : "♡");
  });
  if (state.route === "saved") renderView();
}

function createCard(d) {
  const isSaved = state.saved.has(d.id);
  const first = (d.links || [])[0];
  return el("article", { className: "drama-card" }, [
    el("button", { type: "button", className: "card-poster", "aria-label": `查看《${d.title}》详情`, onClick: () => openDetail(d) }, [
      el("img", { src: d.cover, alt: `《${d.title}》封面`, loading: "lazy", decoding: "async" }),
      el("span", { className: "badge-tl", text: d.category }),
      el("span", { className: "badge-tr", text: d.rating.toFixed(1) }),
      el("span", { className: "badge-br", text: d.episodes })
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
        el("span", { text: `${d.year} · ${d.status}` }),
        el("span", { text: d.releaseDate })
      ]),
      el("div", { className: "card-actions" }, [
        first
          ? el("a", { className: "card-watch-btn", href: first.url, target: "_blank", rel: "noopener noreferrer nofollow", text: `${first.platform} ↗` })
          : el("button", { type: "button", className: "card-watch-btn", text: "查看详情", onClick: () => openDetail(d) }),
        el("button", {
          type: "button",
          className: `card-fav-btn${isSaved ? " is-favorited" : ""}`,
          "data-save-id": d.id,
          "aria-pressed": String(isSaved),
          "aria-label": isSaved ? `移除 ${d.title}` : `收藏 ${d.title}`,
          text: isSaved ? "♥" : "♡",
          onClick: () => toggleSaved(d)
        })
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
      className: i === 0 ? "btn btn-primary" : "btn btn-secondary",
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
        showToast(ok ? `✓ 已复制《${d.title}》，可直接打开抖音 / 红果 / B站 App 粘贴搜索！` : d.title);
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
      el("div", { className: "dialog-poster" }, [el("img", { src: d.cover, alt: `《${d.title}》海报` })]),
      el("div", {}, [
        el("div", { className: "pill-row" }, [
          el("span", { className: "pill is-score", text: `★ ${d.rating.toFixed(1)} 口碑` }),
          el("span", { className: "pill is-status", text: `${d.status} · ${d.episodes}` }),
          el("span", { className: "pill is-brand", text: d.category }),
          el("span", { className: "pill", text: `${d.year}年` })
        ]),
        el("p", { className: "lead-summary", text: d.summary }),
        el("p", { className: "editorial-quote", text: `编辑简评：${d.note}` }),
        el("div", { className: "action-row" }, [
          el("button", {
            type: "button",
            className: `btn btn-ghost btn-sm${isSaved ? " is-favorited" : ""}`,
            "data-save-id": d.id,
            "data-save-style": "text",
            "aria-pressed": String(isSaved),
            text: isSaved ? "♥ 已在片单" : "♡ 加入片单",
            onClick: () => toggleSaved(d)
          }),
          el("a", { className: "btn btn-ghost btn-sm", href: `./drama/${encodeURIComponent(d.id)}.html`, text: "独立详情页 ↗" })
        ])
      ])
    ]),
    el("ul", { className: "deep-review-list" }, (d.highlights || []).map((h) => el("li", { text: h }))),
    el("div", { className: "deep-box-grid" }, [
      el("div", { className: "deep-box" }, [el("strong", { text: "制作风格与节奏" }), d.styleNote || ""]),
      el("div", { className: "deep-box" }, [el("strong", { text: "追剧建议" }), d.watchTip || ""])
    ]),
    el("div", { className: "watch-box" }, [
      el("p", { className: "watch-box-label", text: "官方多平台观看与搜剧入口：" }),
      el("div", { className: "action-row" }, watchBtns),
      el("p", { id: "detailInlineFeedback", className: "inline-feedback", role: "status", "aria-live": "polite" })
    ])
  );

  if (!detailDialog.open) detailDialog.showModal();
  detailDialog.scrollTop = 0;
}

function renderHome(main) {
  const lead = DRAMAS.find((d) => d.featured) || DRAMAS[0];
  const weekPicks = [...DRAMAS].filter((d) => d.id !== lead?.id).sort((a, b) => b.rating - a.rating || b.hot - a.hot).slice(0, 6);

  if (lead) {
    const first = (lead.links || [])[0];
    main.append(
      el("section", { className: "editorial-hero" }, [
        el("article", { className: "lead-card" }, [
          el("div", { className: "lead-poster", onClick: () => openDetail(lead) }, [
            el("img", { src: lead.cover, alt: `《${lead.title}》海报`, loading: "eager" })
          ]),
          el("div", {}, [
            el("span", { className: "issue-kicker", text: `本期封面主推 · 共收录 ${DRAMAS.length} 部真实热播短剧` }),
            el("h1", { className: "lead-title", text: `《${lead.title}》` }),
            el("div", { className: "pill-row" }, [
              el("span", { className: "pill is-score", text: `★ ${lead.rating.toFixed(1)}` }),
              el("span", { className: "pill is-status", text: `${lead.status} · ${lead.episodes}` }),
              el("span", { className: "pill is-brand", text: lead.category }),
              el("span", { className: "pill", text: lead.releaseDate })
            ]),
            el("p", { className: "lead-summary", text: lead.summary }),
            el("p", { className: "editorial-quote", text: `编辑推荐：${lead.note}` }),
            el("div", { className: "action-row" }, [
              first ? el("a", { className: "btn btn-primary", href: first.url, target: "_blank", rel: "noopener noreferrer nofollow", text: `前往 ${first.platform} 观看 ↗` }) : null,
              el("button", { type: "button", className: "btn btn-secondary", text: "查看深度点评", onClick: () => openDetail(lead) }),
              el("button", { type: "button", className: "btn btn-ghost", text: "📋 复制剧名", onClick: async () => { await copyText(lead.title); showToast(`✓ 已复制《${lead.title}》`); } })
            ])
          ])
        ]),
        el("aside", { className: "side-picks", "aria-label": "本周编辑必追 6 选" }, [
          el("div", { className: "side-picks-head" }, [
            el("h2", { text: "本周编辑必追 6 选" }),
            el("a", { className: "link-more", href: "#calendar", text: "完整日历 →" })
          ]),
          el("ul", { className: "pick-list" }, weekPicks.map((p) =>
            el("li", {}, [
              el("button", { type: "button", className: "pick-item", onClick: () => openDetail(p) }, [
                el("div", { className: "pick-thumb" }, [el("img", { src: p.cover, alt: p.title, loading: "lazy" })]),
                el("div", {}, [
                  el("div", { className: "pick-name", text: p.title }),
                  el("div", { className: "pick-sub", text: `${p.category} · ${p.episodes}` })
                ]),
                el("span", { className: "pick-score", text: p.rating.toFixed(1) })
              ])
            ])
          ))
        ])
      ])
    );
  }

  // 编辑精选专题合集
  main.append(
    el("section", { className: "section-block" }, [
      el("div", { className: "section-head" }, [
        el("h2", {}, ["编辑精选专题合集", el("span", { className: "section-tag", text: `${COLLECTIONS.length} 大主题片单` })]),
        el("a", { className: "link-more", href: "#collections", text: "全部专题 →" })
      ]),
      el("div", { className: "collection-grid" }, COLLECTIONS.map((c) =>
        el("a", { className: "collection-card", href: `./collections/${c.id}.html` }, [
          el("span", { className: "section-tag", style: "align-self:flex-start;", text: `${c.badge} · ${c.dramaIds.length} 部` }),
          el("h3", { text: c.title }),
          el("p", { text: c.desc }),
          el("span", { className: "link-more", style: "margin-top:auto;", text: "进入专题片单 →" })
        ])
      ))
    ])
  );

  // 最新上架速递 + 分类精选
  const latest = [...DRAMAS].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.hot - a.hot).slice(0, 12);
  main.append(
    el("section", { className: "section-block" }, [
      el("div", { className: "section-head" }, [
        el("h2", {}, ["近期新剧与口碑速递", el("span", { className: "section-tag", text: "高分完结优先" })]),
        el("a", { className: "link-more", href: "#library", text: `查看全部 ${DRAMAS.length} 部 →` })
      ]),
      el("div", { className: "drama-grid" }, latest.map((d) => createCard(d)))
    ])
  );

  for (const cat of CONFIG.categories || []) {
    const items = DRAMAS.filter((d) => d.category === cat).sort((a, b) => b.hot - a.hot);
    if (!items.length) continue;
    main.append(
      el("section", { className: "section-block" }, [
        el("div", { className: "section-head" }, [
          el("h2", {}, [cat, el("span", { className: "section-tag", text: `${items.length} 部` })]),
          el("a", { className: "link-more", href: "#library", text: "片库筛选 →", onClick: (e) => { e.preventDefault(); state.category = cat; state.page = 1; location.hash = "#library"; renderView(); } })
        ]),
        el("div", { className: "drama-grid" }, items.slice(0, 6).map((d) => createCard(d)))
      ])
    );
  }
}

function renderCalendar(main) {
  const sorted = [...DRAMAS].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.hot - a.hot);
  const groups = new Map();
  for (const d of sorted) {
    if (!groups.has(d.releaseDate)) groups.set(d.releaseDate, []);
    groups.get(d.releaseDate).push(d);
  }
  main.append(el("div", { className: "section-head" }, [el("h1", { style: "margin:0;font-family:var(--font-serif);font-size:1.6rem;", text: "2026 新剧更新与收录日历" })]));
  for (const [dt, items] of groups.entries()) {
    main.append(el("section", { className: "date-group" }, [
      el("h2", { className: "date-badge", text: `${dt} · 上新 ${items.length} 部` }),
      el("div", { className: "drama-grid" }, items.map((d) => createCard(d)))
    ]));
  }
}

function renderCollections(main) {
  main.append(
    el("div", { className: "section-head" }, [el("h1", { style: "margin:0;font-family:var(--font-serif);font-size:1.6rem;", text: "编辑精选专题合集" })]),
    el("div", { className: "collection-grid" }, COLLECTIONS.map((c) =>
      el("a", { className: "collection-card", href: `./collections/${c.id}.html` }, [
        el("span", { className: "section-tag", style: "align-self:flex-start;", text: `${c.badge} · ${c.dramaIds.length} 部精选` }),
        el("h3", { text: c.title }),
        el("p", { text: c.desc }),
        el("span", { className: "link-more", style: "margin-top:auto;", text: "查看完整专题页 →" })
      ])
    ))
  );
}

function renderLibrary(main) {
  const cats = ["全部", ...(CONFIG.categories || [])];
  const statuses = ["全部", "已完结", "连载中"];
  main.append(
    el("div", { className: "section-head" }, [
      el("h1", { style: "margin:0;font-family:var(--font-serif);font-size:1.6rem;", text: `全部真实片单（共 ${DRAMAS.length} 部）` }),
      el("button", { type: "button", className: "btn btn-ghost btn-sm", text: "重置筛选", onClick: () => { state.category = "全部"; state.status = "全部"; state.sort = "date"; state.keyword = ""; state.page = 1; renderView(); } })
    ]),
    el("section", { className: "filter-panel" }, [
      el("div", { className: "filter-grid" }, [
        el("div", { className: "filter-field" }, [
          el("label", { for: "lCat", text: "题材分类" }),
          el("select", { id: "lCat", className: "filter-select", onChange: (e) => { state.category = e.target.value; state.page = 1; renderLibraryGrid(); } },
            cats.map((c) => el("option", { value: c, text: c, ...(c === state.category ? { selected: "" } : {}) }))
          )
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "lStatus", text: "更新状态" }),
          el("select", { id: "lStatus", className: "filter-select", onChange: (e) => { state.status = e.target.value; state.page = 1; renderLibraryGrid(); } },
            statuses.map((s) => el("option", { value: s, text: s, ...(s === state.status ? { selected: "" } : {}) }))
          )
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "lSort", text: "排序方式" }),
          el("select", { id: "lSort", className: "filter-select", onChange: (e) => { state.sort = e.target.value; state.page = 1; renderLibraryGrid(); } }, [
            el("option", { value: "date", text: "最新收录优先", ...(state.sort === "date" ? { selected: "" } : {}) }),
            el("option", { value: "rating", text: "评分最高优先", ...(state.sort === "rating" ? { selected: "" } : {}) }),
            el("option", { value: "hot", text: "热度最高优先", ...(state.sort === "hot" ? { selected: "" } : {}) })
          ])
        ]),
        el("div", { className: "filter-field" }, [
          el("label", { for: "lKw", text: "关键词过滤" }),
          el("input", { id: "lKw", className: "filter-input", type: "search", placeholder: "输入剧名或看点...", value: state.keyword, onInput: (e) => { state.keyword = e.target.value.trim(); state.page = 1; renderLibraryGrid(); } })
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
    if (state.status !== "全部" && d.status !== state.status) return false;
    if (kw && !`${d.title} ${d.category} ${d.summary} ${(d.tags || []).join(" ")}`.toLowerCase().includes(kw)) return false;
    return true;
  });

  if (state.sort === "rating") list.sort((a, b) => b.rating - a.rating || b.hot - a.hot);
  else if (state.sort === "hot") list.sort((a, b) => b.hot - a.hot);
  else list.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.hot - a.hot);

  if (!list.length) {
    wrap.append(el("div", { className: "empty-state" }, [el("h3", { text: "没有找到匹配的短剧" }), el("p", { text: "请尝试更换关键词或重置筛选。" })]));
    return;
  }

  const totalPages = Math.ceil(list.length / PAGE_SIZE);
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const pageItems = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

  wrap.append(
    el("p", { style: "margin:0 0 14px;font-size:0.86rem;color:var(--ink-secondary);", text: `共找到 ${list.length} 部短剧 · 第 ${state.page} / ${totalPages} 页` }),
    el("div", { className: "drama-grid" }, pageItems.map((d) => createCard(d)))
  );

  if (totalPages > 1) {
    const pager = el("nav", { className: "pagination", "aria-label": "片单分页" });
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
      el("h1", { style: "margin:0;font-family:var(--font-serif);font-size:1.6rem;", text: `我的追剧片单（${items.length}）` }),
      items.length ? el("button", { type: "button", className: "btn btn-ghost btn-sm", text: "清空片单", onClick: () => { state.saved.clear(); saveSaved(); renderView(); } }) : null
    ])
  );
  if (!items.length) {
    main.append(el("div", { className: "empty-state" }, [
      el("h3", { text: "我的片单还是空的" }),
      el("p", { text: "看到想追的新剧，点一下卡片右下角的「♡」即可在本地收藏。" }),
      el("a", { className: "btn btn-primary", href: "#library", text: `去逛 ${DRAMAS.length} 部片单` })
    ]));
    return;
  }
  main.append(el("div", { className: "drama-grid" }, items.map((d) => createCard(d))));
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
  document.querySelectorAll(".nav-link[data-route]").forEach((a) => {
    if (a.dataset.route === state.route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (state.route === "calendar") renderCalendar(main);
  else if (state.route === "collections") renderCollections(main);
  else if (state.route === "library") renderLibrary(main);
  else if (state.route === "saved") renderSaved(main);
  else { state.route = "home"; renderHome(main); }
}

function onHash() {
  const raw = location.hash.replace(/^#/, "");
  const valid = new Set(["home", "calendar", "collections", "library", "saved"]);
  state.route = valid.has(raw) ? raw : "home";
  renderView();
  window.scrollTo({ top: 0 });
}

initShell();
window.addEventListener("hashchange", onHash);
onHash();

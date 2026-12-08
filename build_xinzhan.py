# -*- coding: utf-8 -*-
"""
黄果短剧新站 v2 — 141 页全静态 SEO 多页面构建器
生成：
  1. drama/xz-001.html ... drama/xz-120.html（120 个单剧独立长评档案页 + JSON-LD）
  2. reviews/rev-01.html ... reviews/rev-12.html（12 篇深度原创长剧评文章页 + JSON-LD Article）
  3. collections/col-01.html ... collections/col-08.html（8 大场景专题片单页 + JSON-LD CollectionPage）
  4. 更新 index.html 的 SEO_HOME_HEAD 与 SEO_STATIC_INDEX
  5. 生成 sitemap.xml（141 个 URL）与 robots.txt
"""
import datetime
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_JS = ROOT / "data.js"
INDEX_HTML = ROOT / "index.html"
DRAMA_DIR = ROOT / "drama"
REV_DIR = ROOT / "reviews"
COL_DIR = ROOT / "collections"
TODAY = datetime.date.today().isoformat()


def extract_json_var(src: str, var_name: str):
    m = re.search(rf"window\.{re.escape(var_name)}\s*=\s*", src)
    if not m:
        raise ValueError(f"Missing window.{var_name} in data.js")
    obj, _ = json.JSONDecoder().raw_decode(src[m.end():])
    return obj


def esc(s) -> str:
    return html.escape(str(s or ""), quote=True)


def jsonld(obj) -> str:
    txt = json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{txt}</script>'


def render_shell_start(prefix: str, active_route: str, total_dramas: int, total_reviews: int, total_cols: int) -> str:
    def cur(r):
        return ' aria-current="page"' if r == active_route else ""

    return f'''  <div class="app-shell">
    <aside class="side-rail" aria-label="站内频道导览">
      <a class="rail-brand" href="{prefix}index.html#discover" aria-label="返回黄果短剧新站首页">
        <span class="rail-emblem" aria-hidden="true">刊</span>
        <div>
          <div class="rail-brand-title">黄果短剧新站</div>
          <div class="rail-brand-sub">2026 精品影评刊</div>
        </div>
      </a>
      <nav class="rail-nav" aria-label="主导航">
        <a class="rail-link" href="{prefix}index.html#discover"{cur("discover")}><span>头版精选</span><span class="rail-count">Bento</span></a>
        <a class="rail-link" href="{prefix}index.html#ranking"{cur("ranking")}><span>口碑总榜</span><span class="rail-count">TOP 30</span></a>
        <a class="rail-link" href="{prefix}index.html#reviews"{cur("reviews")}><span>深度剧评刊</span><span class="rail-count">{total_reviews} 篇</span></a>
        <a class="rail-link" href="{prefix}index.html#collections"{cur("collections")}><span>场景专题榜</span><span class="rail-count">{total_cols} 辑</span></a>
        <a class="rail-link" href="{prefix}index.html#library"{cur("library")}><span>全部片库</span><span class="rail-count">{total_dramas} 部</span></a>
        <a class="rail-link" href="{prefix}index.html#saved"{cur("saved")}><span>我的追剧单</span><span class="rail-count">本地</span></a>
      </nav>
      <div class="rail-divider" aria-hidden="true"></div>
      <div class="rail-box">
        <strong>精品短剧影评档案</strong>
        {total_dramas} 部真实热播与豆瓣高分短剧 · {total_reviews} 篇原创长剧评 · {total_cols} 大场景专题。
      </div>
      <a class="rail-ext-btn" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">前往黄果短剧 ↗</a>
    </aside>

    <div class="workspace">
      <div class="mobile-bar">
        <div class="mobile-bar-top">
          <a class="rail-brand" href="{prefix}index.html#discover" style="padding:0;">
            <span class="rail-emblem" style="width:32px;height:32px;font-size:1rem;" aria-hidden="true">刊</span>
            <span class="rail-brand-title" style="font-size:1rem;">黄果短剧新站</span>
          </a>
          <a class="btn btn-gold btn-sm" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>
        </div>
        <nav class="mobile-nav-scroll" aria-label="移动端导航">
          <a class="rail-link" href="{prefix}index.html#discover">头版</a>
          <a class="rail-link" href="{prefix}index.html#ranking">口碑榜</a>
          <a class="rail-link" href="{prefix}index.html#reviews">深度剧评</a>
          <a class="rail-link" href="{prefix}index.html#collections">专题</a>
          <a class="rail-link" href="{prefix}index.html#library">全片库({total_dramas})</a>
        </nav>
      </div>
      <header class="masthead">
        <div class="masthead-info">
          <span class="issue-pill">VOL.2026 · 影评专刊</span>
          <span>{total_dramas} 部严选片库 · {total_reviews} 篇长剧评 · {total_cols} 大主题辑</span>
        </div>
        <a class="btn btn-primary btn-sm" href="{prefix}index.html#library">去全库搜剧 →</a>
      </header>
      <main class="page-body">'''


def render_shell_end(prefix: str, cfg: dict, collections: list) -> str:
    col_pills = "".join(f'<a class="footer-pill" href="{prefix}collections/{esc(c["id"])}.html">{esc(c["title"])}</a>' for c in collections)
    partner_pills = "".join(
        f'<a class="footer-pill" href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(p["name"])} ↗</a>'
        for p in cfg.get("partners", [])
    )
    return f'''      </main>
      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-grid">
            <div>
              <h2 class="footer-title">八大场景专题片单</h2>
              <div class="footer-pills">{col_pills}</div>
            </div>
            <div>
              <h2 class="footer-title">官方正版观剧平台入口</h2>
              <div class="footer-pills">{partner_pills}</div>
              <p class="footer-notice">{esc(cfg.get("footerNotice", ""))}</p>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© 2026 {esc(cfg.get("siteName", "黄果短剧新站"))}</span>
            <span><a href="{prefix}sitemap.xml">站点地图 (Sitemap)</a> · 原创影评与正版导览</span>
          </div>
        </div>
      </footer>
    </div>
  </div>'''


def render_drama_card_html(d: dict, prefix: str) -> str:
    first = (d.get("links") or [None])[0]
    btn = (
        f'<a class="card-watch-btn" href="{esc(first["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(first["platform"])} ↗</a>'
        if first
        else f'<a class="card-watch-btn" href="{prefix}drama/{esc(d["id"])}.html">查看详评</a>'
    )
    return f'''        <div class="drama-card-host">
          <article class="drama-card">
            <a class="card-poster" href="{prefix}drama/{esc(d["id"])}.html" aria-label="查看《{esc(d["title"])}》详评">
              <img src="{prefix}images/{esc(d["id"])}.jpg" alt="《{esc(d["title"])}》定制艺术封面" loading="lazy" decoding="async">
            </a>
            <div class="card-body">
              <a class="card-title" href="{prefix}drama/{esc(d["id"])}.html">{esc(d["title"])}</a>
              <div class="card-sub"><span>{esc(d["category"])} · ★ {d["rating"]:.1f}</span><span>{d["year"]} · {esc(d["episodes"])}</span></div>
              <p class="card-quote">“{esc(d["quote"])}”</p>
              <div class="card-actions">{btn}</div>
            </div>
          </article>
        </div>'''


def render_drama_page(d: dict, all_dramas: list, cfg: dict, collections: list, reviews: list) -> str:
    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    page_url = f'{site_url}/drama/{d["id"]}.html'
    cover_abs = f'{site_url}/images/{d["id"]}.jpg'

    sc = d.get("scores", {"story": 9.0, "production": 9.0, "acting": 9.0})
    score_bars = "".join(
        f'<div class="score-bar-item"><div class="score-bar-top"><span>{lbl}</span><span>{val:.1f}</span></div>'
        f'<div class="score-bar-track"><div class="score-bar-fill" style="width:{min(100, val * 10):.0f}%"></div></div></div>'
        for lbl, val in [("剧情逻辑", sc["story"]), ("视听制作", sc["production"]), ("演技情绪", sc["acting"])]
    )
    tags_html = "".join(f'<span class="pill">{esc(t)}</span>' for t in d.get("tags", []))
    highlights_html = "".join(f'<li>{esc(h)}</li>' for h in d.get("highlights", []))
    watch_btns = []
    for i, lk in enumerate(d.get("links", [])):
        cls = "btn btn-primary" if i == 0 else "btn btn-gold"
        watch_btns.append(f'<a class="{cls}" href="{esc(lk["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(lk["platform"])} ↗</a>')
    watch_btns.append(f'<button type="button" class="btn btn-ghost" id="copyTitleBtn" data-copy="{esc(d["title"])}">📋 复制剧名（App 搜剧）</button>')
    watch_btns.append('<a class="btn btn-ghost" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>')

    related = [x for x in all_dramas if x["category"] == d["category"] and x["id"] != d["id"]]
    related.sort(key=lambda x: (-x["rating"], -x["hot"]))
    related_html = "\n".join(render_drama_card_html(r, "../") for r in related[:6])

    tv_ld = {
        "@context": "https://schema.org",
        "@type": "TVSeries",
        "name": d["title"],
        "url": page_url,
        "image": cover_abs,
        "genre": [d["category"], *d.get("tags", [])],
        "datePublished": str(d["year"]),
        "description": d["summary"],
        "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": f'{d["rating"]:.1f}',
            "bestRating": "10",
            "worstRating": "1",
            "ratingCount": max(150, int(d["hot"] // 35)),
        },
    }

    title_tag = f'《{d["title"]}》深度影评、三维评分与正版观看指南 - {site_name}'
    meta_desc = f'{d["title"]}（{d["year"]}·{d["category"]}·{d["episodes"]}·{d["cast"]}）：{d["summary"]}'

    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title_tag)}</title>
  <meta name="description" content="{esc(meta_desc[:165])}">
  <link rel="canonical" href="{esc(page_url)}">
  <meta property="og:type" content="video.tv_show">
  <meta property="og:title" content="{esc(title_tag)}">
  <meta property="og:description" content="{esc(meta_desc[:165])}">
  <meta property="og:url" content="{esc(page_url)}">
  <meta property="og:image" content="{esc(cover_abs)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="../favicon.svg">
  {jsonld(tv_ld)}
  <link rel="stylesheet" href="../styles.css">
</head>
<body>
{render_shell_start("../", "library", len(all_dramas), len(reviews), len(collections))}
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="../index.html#discover">头版首页</a><span>/</span>
          <a href="../index.html#library">{esc(d["category"])}</a><span>/</span>
          <span aria-current="page">《{esc(d["title"])}》</span>
        </nav>

        <article class="static-card">
          <div class="dialog-hero">
            <div class="dialog-poster">
              <img src="../images/{esc(d["id"])}.jpg" alt="《{esc(d["title"])}》定制艺术海报" loading="eager">
            </div>
            <div>
              <span class="kicker">NO.{d["issueNo"]:03d} · {esc(d["category"])} · {esc(d["releaseDate"])}</span>
              <h1 class="story-title">《{esc(d["title"])}》</h1>
              <div class="pill-row">
                <span class="pill is-gold">★ {d["rating"]:.1f} 口碑总分</span>
                <span class="pill is-emerald">{esc(d["status"])} · {esc(d["episodes"])}</span>
                <span class="pill is-seal">{d["year"]}年</span>
                <span class="pill">阵容：{esc(d["cast"])}</span>
                {tags_html}
              </div>
              <p class="story-quote">“{esc(d["quote"])}”</p>
              <p style="margin:0 0 14px;color:var(--ink-secondary);font-size:0.93rem;">{esc(d["summary"])}</p>
              <div class="score-bars">{score_bars}</div>
            </div>
          </div>

          <h2 style="font-family:var(--font-serif);font-size:1.18rem;margin:18px 0 10px;">深度看点与口碑拆解</h2>
          <ul class="deep-review-list">{highlights_html}</ul>

          <div class="deep-box-grid">
            <div class="deep-box"><strong>制作风格与节奏</strong>{esc(d.get("styleNote", ""))}</div>
            <div class="deep-box"><strong>编辑避坑与观剧建议</strong>{esc(d.get("watchTip", ""))}</div>
          </div>

          <div class="watch-box">
            <p class="watch-box-label">官方正版多平台观看与搜剧入口：</p>
            <div class="action-row">{"".join(watch_btns)}</div>
            <p id="copyFeedback" class="inline-feedback" role="status" aria-live="polite"></p>
          </div>
        </article>

        <section class="section-block">
          <div class="section-head">
            <h2>同题材精选推荐 <span class="kicker">{esc(d["category"])}</span></h2>
            <a class="link-more" href="../index.html#library">浏览全部 {len(all_dramas)} 部片库 →</a>
          </div>
          <div class="editorial-strip-grid">
{related_html}
          </div>
        </section>
{render_shell_end("../", cfg, collections)}
  <script>
    (function () {{
      var btn = document.getElementById("copyTitleBtn");
      var fb = document.getElementById("copyFeedback");
      if (!btn) return;
      btn.addEventListener("click", function () {{
        var txt = btn.getAttribute("data-copy") || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {{
          navigator.clipboard.writeText(txt).then(function () {{
            if (fb) fb.textContent = "✓ 已复制《" + txt + "》，可直接打开抖音 / 红果 / B站 App 粘贴搜正片！";
          }}).catch(function () {{ if (fb) fb.textContent = "剧名：" + txt; }});
        }}
      }});
    }})();
  </script>
</body>
</html>
'''


def render_review_page(rev: dict, drama_map: dict, all_dramas: list, cfg: dict, collections: list, reviews: list) -> str:
    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    page_url = f'{site_url}/reviews/{rev["id"]}.html'
    linked = [drama_map[x] for x in rev.get("dramaIds", []) if x in drama_map]
    cover_abs = f'{site_url}/images/{linked[0]["id"]}.jpg' if linked else f'{site_url}/images/xz-016.jpg'

    prose_html = "".join(f'<h2>{esc(h)}</h2><p>{esc(p)}</p>' for h, p in rev.get("sections", []))
    linked_cards = "\n".join(render_drama_card_html(d, "../") for d in linked)
    other_revs = "".join(
        f'<a class="footer-pill" href="./{esc(r["id"])}.html">{esc(r["title"])}</a>'
        for r in reviews if r["id"] != rev["id"]
    )

    art_ld = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": rev["title"],
        "description": rev["excerpt"],
        "datePublished": rev["date"],
        "image": cover_abs,
        "author": {"@type": "Organization", "name": site_name},
        "mainEntityOfPage": page_url,
    }

    title_tag = f'{rev["title"]} - {site_name}深度剧评刊'
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title_tag)}</title>
  <meta name="description" content="{esc(rev["excerpt"][:165])}">
  <link rel="canonical" href="{esc(page_url)}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="{esc(title_tag)}">
  <meta property="og:description" content="{esc(rev["excerpt"][:165])}">
  <meta property="og:url" content="{esc(page_url)}">
  <meta property="og:image" content="{esc(cover_abs)}">
  <link rel="icon" type="image/svg+xml" href="../favicon.svg">
  {jsonld(art_ld)}
  <link rel="stylesheet" href="../styles.css">
</head>
<body>
{render_shell_start("../", "reviews", len(all_dramas), len(reviews), len(collections))}
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="../index.html#discover">头版首页</a><span>/</span>
          <a href="../index.html#reviews">深度剧评刊</a><span>/</span>
          <span aria-current="page">{esc(rev["tag"])}</span>
        </nav>

        <article class="static-card article-prose">
          <div class="pill-row">
            <span class="pill is-emerald">{esc(rev["tag"])}</span>
            <span class="pill">{esc(rev["date"])}</span>
            <span class="pill is-gold">{esc(rev["readTime"])}</span>
          </div>
          <h1 class="story-title" style="margin-bottom:14px;">{esc(rev["title"])}</h1>
          <p class="story-quote">{esc(rev["excerpt"])}</p>
          {prose_html}
        </article>

        <section class="section-block">
          <div class="section-head">
            <h2>本文重点提及片单 <span class="kicker">点击看详评与正版入口</span></h2>
          </div>
          <div class="editorial-strip-grid">
{linked_cards}
          </div>
        </section>

        <section class="static-card">
          <h2 class="footer-title">继续阅读其他深度剧评</h2>
          <div class="footer-pills">{other_revs}</div>
        </section>
{render_shell_end("../", cfg, collections)}
</body>
</html>
'''


def render_collection_page(col: dict, drama_map: dict, all_dramas: list, cfg: dict, collections: list, reviews: list) -> str:
    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    page_url = f'{site_url}/collections/{col["id"]}.html'
    items = [drama_map[did] for did in col["dramaIds"] if did in drama_map]
    cover_abs = f'{site_url}/images/{items[0]["id"]}.jpg' if items else f'{site_url}/images/xz-016.jpg'

    cards_html = "\n".join(render_drama_card_html(d, "../") for d in items)
    other_cols = "".join(
        f'<a class="footer-pill" href="./{esc(c["id"])}.html">{esc(c["title"])}</a>'
        for c in collections if c["id"] != col["id"]
    )
    col_ld = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": col["title"],
        "description": col["desc"],
        "url": page_url,
        "mainEntity": {
            "@type": "ItemList",
            "itemListElement": [
                {"@type": "ListItem", "position": i, "name": d["title"], "url": f'{site_url}/drama/{d["id"]}.html'}
                for i, d in enumerate(items, start=1)
            ],
        },
    }
    title_tag = f'{col["title"]}（精选 {len(items)} 部） - {site_name}'

    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title_tag)}</title>
  <meta name="description" content="{esc(col["desc"][:165])}">
  <link rel="canonical" href="{esc(page_url)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{esc(title_tag)}">
  <meta property="og:description" content="{esc(col["desc"][:165])}">
  <meta property="og:url" content="{esc(page_url)}">
  <meta property="og:image" content="{esc(cover_abs)}">
  <link rel="icon" type="image/svg+xml" href="../favicon.svg">
  {jsonld(col_ld)}
  <link rel="stylesheet" href="../styles.css">
</head>
<body>
{render_shell_start("../", "collections", len(all_dramas), len(reviews), len(collections))}
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="../index.html#discover">头版首页</a><span>/</span>
          <a href="../index.html#collections">场景专题榜</a><span>/</span>
          <span aria-current="page">{esc(col["title"])}</span>
        </nav>

        <section class="static-card">
          <span class="kicker">{esc(col["badge"])} · 本辑严选 {len(items)} 部</span>
          <h1 class="story-title">{esc(col["title"])}</h1>
          <p class="story-quote">{esc(col.get("intro") or col["desc"])}</p>
          <div class="action-row">
            <a class="btn btn-primary btn-sm" href="../index.html#library">浏览全部 {len(all_dramas)} 部片库</a>
            <a class="btn btn-ghost btn-sm" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>
          </div>
        </section>

        <section class="section-block">
          <div class="section-head">
            <h2>本专题入选片单 <span class="kicker">共 {len(items)} 部 · 零重复封面</span></h2>
          </div>
          <div class="editorial-strip-grid">
{cards_html}
          </div>
        </section>

        <section class="static-card">
          <h2 class="footer-title">浏览其他场景专题片单</h2>
          <div class="footer-pills">{other_cols}</div>
        </section>
{render_shell_end("../", cfg, collections)}
</body>
</html>
'''


def inject_block(text: str, start_marker: str, end_marker: str, payload: str) -> str:
    pattern = re.compile(rf"({re.escape(start_marker)})(.*?)({re.escape(end_marker)})", re.S)
    if not pattern.search(text):
        raise ValueError(f"Markers {start_marker} .. {end_marker} not found in index.html")
    return pattern.sub(lambda m: f"{m.group(1)}\n{payload}\n  {m.group(3)}", text, count=1)


def main():
    src = DATA_JS.read_text(encoding="utf-8")
    cfg = extract_json_var(src, "XINZHAN_CONFIG")
    dramas = extract_json_var(src, "XINZHAN_DRAMAS")
    collections = extract_json_var(src, "XINZHAN_COLLECTIONS")
    reviews = extract_json_var(src, "XINZHAN_REVIEWS")
    drama_map = {d["id"]: d for d in dramas}

    for folder in (DRAMA_DIR, REV_DIR, COL_DIR):
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.html"):
            old.unlink()

    for d in dramas:
        (DRAMA_DIR / f'{d["id"]}.html').write_text(
            render_drama_page(d, dramas, cfg, collections, reviews), encoding="utf-8"
        )
    for r in reviews:
        (REV_DIR / f'{r["id"]}.html').write_text(
            render_review_page(r, drama_map, dramas, cfg, collections, reviews), encoding="utf-8"
        )
    for c in collections:
        (COL_DIR / f'{c["id"]}.html').write_text(
            render_collection_page(c, drama_map, dramas, cfg, collections, reviews), encoding="utf-8"
        )

    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    website_ld = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": site_name,
        "url": f"{site_url}/",
        "description": f"{site_name}：120 部真实热播与豆瓣高分精品短剧、12 篇深度原创剧评与 8 大主题片单。",
    }
    home_head = "\n".join([
        f'  <link rel="canonical" href="{esc(site_url)}/">',
        '  <meta property="og:type" content="website">',
        f'  <meta property="og:title" content="{esc(site_name)} - 精品短剧影评刊、120 部口碑片库与深度剧评">',
        f'  <meta property="og:description" content="收录 {len(dramas)} 部真实精品短剧、{len(reviews)} 篇深度原创长剧评与 {len(collections)} 大场景专题片单。">',
        f'  <meta property="og:url" content="{esc(site_url)}/">',
        f'  <meta property="og:image" content="{esc(site_url)}/images/xz-016.jpg">',
        '  <meta name="twitter:card" content="summary_large_image">',
        f'  {jsonld(website_ld)}',
    ])

    rev_links = "".join(f'<li><a href="./reviews/{esc(r["id"])}.html">{esc(r["title"])}</a></li>' for r in reviews)
    col_links = "".join(f'<li><a href="./collections/{esc(c["id"])}.html">{esc(c["title"])}</a></li>' for c in collections)
    drama_links = "".join(f'<li><a href="./drama/{esc(d["id"])}.html">《{esc(d["title"])}》（{d["year"]}·{esc(d["category"])}·{d["rating"]:.1f}分）</a></li>' for d in dramas)
    static_index = (
        '      <section class="visually-hidden" aria-label="全站静态片库与长评索引">\n'
        f'        <h2>{esc(site_name)}深度剧评专栏（{len(reviews)} 篇）</h2><ul>{rev_links}</ul>\n'
        f'        <h2>{esc(site_name)}八大场景专题（{len(collections)} 辑）</h2><ul>{col_links}</ul>\n'
        f'        <h2>{esc(site_name)}全部收录精品短剧（{len(dramas)} 部）</h2><ul>{drama_links}</ul>\n'
        '      </section>'
    )

    idx_text = INDEX_HTML.read_text(encoding="utf-8")
    idx_text = inject_block(idx_text, "<!-- SEO_HOME_HEAD_START -->", "<!-- SEO_HOME_HEAD_END -->", home_head)
    idx_text = inject_block(idx_text, "<!-- SEO_STATIC_INDEX_START -->", "<!-- SEO_STATIC_INDEX_END -->", static_index)
    INDEX_HTML.write_text(idx_text, encoding="utf-8")

    urls = [(f"{site_url}/", "1.0", "daily")]
    for r in reviews:
        urls.append((f'{site_url}/reviews/{r["id"]}.html', "0.9", "weekly"))
    for c in collections:
        urls.append((f'{site_url}/collections/{c["id"]}.html', "0.9", "weekly"))
    for d in dramas:
        urls.append((f'{site_url}/drama/{d["id"]}.html', "0.8", "weekly"))

    sm_lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, prio, freq in urls:
        sm_lines.append(f"  <url><loc>{esc(u)}</loc><lastmod>{TODAY}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")
    sm_lines.append("</urlset>\n")
    (ROOT / "sitemap.xml").write_text("\n".join(sm_lines), encoding="utf-8")

    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {site_url}/sitemap.xml\n", encoding="utf-8")
    print(f"V2 SEO BUILD COMPLETE: {len(dramas)} drama pages + {len(reviews)} review pages + {len(collections)} collection pages = {len(urls)} sitemap URLs.")


if __name__ == "__main__":
    main()

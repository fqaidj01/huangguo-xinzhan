# -*- coding: utf-8 -*-
"""
黄果短剧新站 - 静态 SEO 多页面构建脚本
从 data.js 读取配置、84 部剧集与 6 大专题合集，生成：
  1. drama/xz-01.html ... drama/xz-84.html（84 个独立详情页 + JSON-LD）
  2. collections/col-01.html ... collections/col-06.html（6 个专题合集页 + JSON-LD）
  3. 更新 index.html 中的 SEO_HOME_HEAD 与 SEO_STATIC_INDEX
  4. 生成 sitemap.xml（91 个 URL）与 robots.txt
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
COL_DIR = ROOT / "collections"
TODAY = datetime.date.today().isoformat()


def extract_json_var(src: str, var_name: str):
    m = re.search(rf"window\.{re.escape(var_name)}\s*=\s*", src)
    if not m:
        raise ValueError(f"Missing window.{var_name} in data.js")
    decoder = json.JSONDecoder()
    obj, _ = decoder.raw_decode(src[m.end():])
    return obj


def esc(s) -> str:
    return html.escape(str(s or ""), quote=True)


def jsonld(obj) -> str:
    txt = json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{txt}</script>'


def render_header(prefix: str, total_count: int) -> str:
    return f'''  <header class="site-header">
    <div class="container header-row">
      <a class="brand" href="{prefix}index.html#home" aria-label="返回黄果短剧新站首页">
        <span class="brand-mark" aria-hidden="true">新</span>
        <span>黄果短剧新站</span>
        <span class="brand-issue">2026 新剧特辑</span>
      </a>
      <nav class="primary-nav" aria-label="主导航">
        <a class="nav-link" href="{prefix}index.html#home">新剧速递</a>
        <a class="nav-link" href="{prefix}index.html#calendar">追剧日历</a>
        <a class="nav-link" href="{prefix}index.html#collections">专题合集</a>
        <a class="nav-link" href="{prefix}index.html#library">全部片单({total_count})</a>
        <a class="nav-link" href="{prefix}index.html#saved">我的片单</a>
        <a class="nav-link nav-link-ext" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>
      </nav>
    </div>
  </header>'''


def render_footer(prefix: str, cfg: dict, collections: list) -> str:
    col_pills = "".join(
        f'<a class="footer-pill" href="{prefix}collections/{esc(c["id"])}.html">{esc(c["title"])}</a>'
        for c in collections
    )
    partner_pills = "".join(
        f'<a class="footer-pill" href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(p["name"])} ↗</a>'
        for p in cfg.get("partners", [])
    )
    return f'''  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <h2 class="footer-title">编辑精选专题合集</h2>
          <div class="footer-pills">{col_pills}</div>
        </div>
        <div>
          <h2 class="footer-title">常用官方看剧入口</h2>
          <div class="footer-pills">{partner_pills}</div>
          <p class="footer-notice">{esc(cfg.get("footerNotice", ""))}</p>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© 2026 {esc(cfg.get("siteName", "黄果短剧新站"))}</span>
        <span><a href="{prefix}sitemap.xml">站点地图 (Sitemap)</a> · 2026 精品短剧口碑导览</span>
      </div>
    </div>
  </footer>'''


def render_drama_page(d: dict, all_dramas: list, cfg: dict, collections: list) -> str:
    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    page_url = f'{site_url}/drama/{d["id"]}.html'
    cover_abs = f'{site_url}/images/{d["id"]}.jpg'
    cover_rel = f'../images/{d["id"]}.jpg'

    tags_html = "".join(f'<span class="pill">{esc(t)}</span>' for t in d.get("tags", []))
    highlights_html = "".join(f'<li>{esc(h)}</li>' for h in d.get("highlights", []))
    watch_btns = []
    for idx, lk in enumerate(d.get("links", [])):
        cls = "btn btn-primary" if idx == 0 else "btn btn-secondary"
        watch_btns.append(
            f'<a class="{cls}" href="{esc(lk["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(lk["platform"])} ↗</a>'
        )
    watch_btns.append(
        f'<button type="button" class="btn btn-ghost" id="copyTitleBtn" data-copy="{esc(d["title"])}">📋 复制剧名（App 搜剧）</button>'
    )
    watch_btns.append(
        '<a class="btn btn-ghost" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>'
    )

    related = [x for x in all_dramas if x["category"] == d["category"] and x["id"] != d["id"]]
    related.sort(key=lambda x: (-x["rating"], -x["hot"]))
    related_cards = []
    for r in related[:6]:
        r_first = (r.get("links") or [None])[0]
        r_btn = (
            f'<a class="card-watch-btn" href="{esc(r_first["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(r_first["platform"])} ↗</a>'
            if r_first
            else f'<a class="card-watch-btn" href="./{esc(r["id"])}.html">查看详情</a>'
        )
        related_cards.append(f'''        <article class="drama-card">
          <a class="card-poster" href="./{esc(r["id"])}.html" aria-label="查看《{esc(r["title"])}》详情">
            <img src="../images/{esc(r["id"])}.jpg" alt="《{esc(r["title"])}》封面" loading="lazy" decoding="async">
            <span class="badge-tl">{esc(r["category"])}</span>
            <span class="badge-tr">{r["rating"]:.1f}</span>
            <span class="badge-br">{esc(r["episodes"])}</span>
          </a>
          <div class="card-body">
            <a class="card-title" href="./{esc(r["id"])}.html">{esc(r["title"])}</a>
            <div class="card-sub"><span>{r["year"]} · {esc(r["status"])}</span><span>{esc(r["releaseDate"])}</span></div>
            <div class="card-actions">{r_btn}</div>
          </div>
        </article>''')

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
            "ratingCount": max(120, int(d["hot"] // 40)),
        },
    }
    bc_ld = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": site_name, "item": f"{site_url}/"},
            {"@type": "ListItem", "position": 2, "name": d["category"], "item": f"{site_url}/#library"},
            {"@type": "ListItem", "position": 3, "name": d["title"], "item": page_url},
        ],
    }

    title_tag = f'《{d["title"]}》短剧口碑影评与观看指南 - {site_name}'
    meta_desc = f'{d["title"]}（{d["year"]}·{d["category"]}·{d["episodes"]}）：{d["summary"]} {d["note"]}'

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
  {jsonld(bc_ld)}
  <link rel="stylesheet" href="../styles.css">
</head>
<body>
{render_header("../", len(all_dramas))}
  <main class="container main-content">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="../index.html#home">首页</a>
      <span>/</span>
      <a href="../index.html#library">{esc(d["category"])}</a>
      <span>/</span>
      <span aria-current="page">《{esc(d["title"])}》</span>
    </nav>

    <article class="static-detail-card">
      <div class="dialog-hero">
        <div class="dialog-poster">
          <img src="{esc(cover_rel)}" alt="《{esc(d["title"])}》竖版海报" loading="eager">
        </div>
        <div>
          <span class="issue-kicker">{esc(d["category"])} · 收录日期 {esc(d["releaseDate"])}</span>
          <h1 class="lead-title">《{esc(d["title"])}》</h1>
          <div class="pill-row">
            <span class="pill is-score">★ {d["rating"]:.1f} 口碑</span>
            <span class="pill is-status">{esc(d["status"])} · {esc(d["episodes"])}</span>
            <span class="pill is-brand">{d["year"]}年</span>
            {tags_html}
          </div>
          <p class="lead-summary">{esc(d["summary"])}</p>
          <p class="editorial-quote">编辑简评：{esc(d["note"])}</p>
        </div>
      </div>

      <h2 style="font-family:var(--font-serif);font-size:1.15rem;margin:18px 0 10px;">核心看点拆解</h2>
      <ul class="deep-review-list">{highlights_html}</ul>

      <div class="deep-box-grid">
        <div class="deep-box"><strong>制作风格与节奏</strong>{esc(d.get("styleNote", ""))}</div>
        <div class="deep-box"><strong>追剧建议</strong>{esc(d.get("watchTip", ""))}</div>
      </div>

      <div class="watch-box">
        <p class="watch-box-label">官方多平台观看与搜剧入口：</p>
        <div class="action-row">{"".join(watch_btns)}</div>
        <p id="copyFeedback" class="inline-feedback" role="status" aria-live="polite"></p>
      </div>
    </article>

    <section class="section-block">
      <div class="section-head">
        <h2>同题材精品推荐 <span class="section-tag">{esc(d["category"])}</span></h2>
        <a class="link-more" href="../index.html#library">返回全部 {len(all_dramas)} 部片单 →</a>
      </div>
      <div class="drama-grid">
{chr(10).join(related_cards)}
      </div>
    </section>
  </main>
{render_footer("../", cfg, collections)}
  <script>
    (function () {{
      var btn = document.getElementById("copyTitleBtn");
      var fb = document.getElementById("copyFeedback");
      if (!btn) return;
      btn.addEventListener("click", function () {{
        var txt = btn.getAttribute("data-copy") || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {{
          navigator.clipboard.writeText(txt).then(function () {{
            if (fb) fb.textContent = "✓ 已复制《" + txt + "》，可直接打开抖音 / 红果 / B站 App 粘贴搜索！";
          }}).catch(function () {{
            if (fb) fb.textContent = "请手动复制剧名：" + txt;
          }});
        }} else {{
          var ta = document.createElement("textarea");
          ta.value = txt;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try {{ document.execCommand("copy"); }} catch (e) {{}}
          ta.remove();
          if (fb) fb.textContent = "✓ 已复制《" + txt + "》，可直接去视频 App 粘贴搜索！";
        }}
      }});
    }})();
  </script>
</body>
</html>
'''


def render_collection_page(col: dict, drama_map: dict, all_dramas: list, cfg: dict, collections: list) -> str:
    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    page_url = f'{site_url}/collections/{col["id"]}.html'
    items = [drama_map[did] for did in col["dramaIds"] if did in drama_map]
    cover_abs = f'{site_url}/images/{items[0]["id"]}.jpg' if items else f'{site_url}/images/xz-01.jpg'

    cards = []
    list_ld_items = []
    for pos, d in enumerate(items, start=1):
        first = (d.get("links") or [None])[0]
        btn = (
            f'<a class="card-watch-btn" href="{esc(first["url"])}" target="_blank" rel="noopener noreferrer nofollow">{esc(first["platform"])} ↗</a>'
            if first
            else f'<a class="card-watch-btn" href="../drama/{esc(d["id"])}.html">查看详情</a>'
        )
        cards.append(f'''        <article class="drama-card">
          <a class="card-poster" href="../drama/{esc(d["id"])}.html" aria-label="查看《{esc(d["title"])}》详情">
            <img src="../images/{esc(d["id"])}.jpg" alt="《{esc(d["title"])}》封面" loading="lazy" decoding="async">
            <span class="badge-tl">{esc(d["category"])}</span>
            <span class="badge-tr">{d["rating"]:.1f}</span>
            <span class="badge-br">{esc(d["episodes"])}</span>
          </a>
          <div class="card-body">
            <a class="card-title" href="../drama/{esc(d["id"])}.html">{esc(d["title"])}</a>
            <div class="card-sub"><span>{d["year"]} · {esc(d["status"])}</span><span>{esc(d["releaseDate"])}</span></div>
            <p style="margin:2px 0 4px;font-size:0.78rem;color:var(--ink-secondary);line-height:1.45;">{esc(d["note"])}</p>
            <div class="card-actions">{btn}</div>
          </div>
        </article>''')
        list_ld_items.append({
            "@type": "ListItem",
            "position": pos,
            "name": d["title"],
            "url": f'{site_url}/drama/{d["id"]}.html',
        })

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
        "mainEntity": {"@type": "ItemList", "itemListElement": list_ld_items},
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
{render_header("../", len(all_dramas))}
  <main class="container main-content">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="../index.html#home">首页</a>
      <span>/</span>
      <a href="../index.html#collections">专题合集</a>
      <span>/</span>
      <span aria-current="page">{esc(col["title"])}</span>
    </nav>

    <section class="static-detail-card">
      <span class="issue-kicker">{esc(col["badge"])} · 编辑严选 {len(items)} 部</span>
      <h1 class="lead-title">{esc(col["title"])}</h1>
      <p class="lead-summary">{esc(col.get("intro") or col["desc"])}</p>
      <p class="editorial-quote">追剧指南：{esc(col.get("whyWatch") or col["desc"])}</p>
      <div class="action-row">
        <a class="btn btn-primary btn-sm" href="../index.html#library">浏览全部 {len(all_dramas)} 部片库</a>
        <a class="btn btn-ghost btn-sm" href="https://huangguoai.com/" target="_blank" rel="noopener noreferrer nofollow">黄果短剧 ↗</a>
      </div>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2>本期专题入选剧单 <span class="section-tag">共 {len(items)} 部</span></h2>
      </div>
      <div class="drama-grid">
{chr(10).join(cards)}
      </div>
    </section>

    <section class="static-detail-card">
      <h2 class="footer-title">继续浏览其他编辑专题</h2>
      <div class="footer-pills">{other_cols}</div>
    </section>
  </main>
{render_footer("../", cfg, collections)}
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
    drama_map = {d["id"]: d for d in dramas}

    DRAMA_DIR.mkdir(parents=True, exist_ok=True)
    COL_DIR.mkdir(parents=True, exist_ok=True)
    for old in DRAMA_DIR.glob("*.html"):
        old.unlink()
    for old in COL_DIR.glob("*.html"):
        old.unlink()

    for d in dramas:
        (DRAMA_DIR / f'{d["id"]}.html').write_text(
            render_drama_page(d, dramas, cfg, collections),
            encoding="utf-8",
        )

    for c in collections:
        (COL_DIR / f'{c["id"]}.html').write_text(
            render_collection_page(c, drama_map, dramas, cfg, collections),
            encoding="utf-8",
        )

    site_url = cfg["siteUrl"].rstrip("/")
    site_name = cfg["siteName"]
    lead = next((d for d in dramas if d.get("featured")), dramas[0])

    website_ld = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": site_name,
        "url": f"{site_url}/",
        "description": f"{site_name}：收录 {len(dramas)} 部 2022-2026 年真实热播与高分口碑短剧，提供追剧日历、编辑专题合集与多平台官方搜索直达。",
    }
    itemlist_ld = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": f"{site_name}精选片单",
        "numberOfItems": len(dramas),
        "itemListElement": [
            {"@type": "ListItem", "position": i, "name": d["title"], "url": f'{site_url}/drama/{d["id"]}.html'}
            for i, d in enumerate(dramas[:24], start=1)
        ],
    }

    home_head = "\n".join([
        f'  <link rel="canonical" href="{esc(site_url)}/">',
        '  <meta property="og:type" content="website">',
        f'  <meta property="og:title" content="{esc(site_name)} - 2026 精品短剧推荐、追剧日历与编辑精选片单">',
        f'  <meta property="og:description" content="精选 {len(dramas)} 部真实热播与豆瓣高分短剧、{len(collections)} 大编辑专题合集与四维深度口碑影评。">',
        f'  <meta property="og:url" content="{esc(site_url)}/">',
        f'  <meta property="og:image" content="{esc(site_url)}/images/{esc(lead["id"])}.jpg">',
        '  <meta name="twitter:card" content="summary_large_image">',
        f'  {jsonld(website_ld)}',
        f'  {jsonld(itemlist_ld)}',
    ])

    col_links = "".join(f'<li><a href="./collections/{esc(c["id"])}.html">{esc(c["title"])}</a></li>' for c in collections)
    drama_links = "".join(
        f'<li><a href="./drama/{esc(d["id"])}.html">《{esc(d["title"])}》（{d["year"]}·{esc(d["category"])}·{d["rating"]:.1f}分）</a></li>'
        for d in dramas
    )
    static_index = (
        '  <section class="visually-hidden" aria-label="全站静态片单与专题索引">\n'
        f'    <h2>{esc(site_name)}全部专题合集（{len(collections)} 个）</h2>\n'
        f'    <ul>{col_links}</ul>\n'
        f'    <h2>{esc(site_name)}全部收录精品短剧（{len(dramas)} 部）</h2>\n'
        f'    <ul>{drama_links}</ul>\n'
        '  </section>'
    )

    idx_text = INDEX_HTML.read_text(encoding="utf-8")
    idx_text = inject_block(idx_text, "<!-- SEO_HOME_HEAD_START -->", "<!-- SEO_HOME_HEAD_END -->", home_head)
    idx_text = inject_block(idx_text, "<!-- SEO_STATIC_INDEX_START -->", "<!-- SEO_STATIC_INDEX_END -->", static_index)
    INDEX_HTML.write_text(idx_text, encoding="utf-8")

    # sitemap.xml + robots.txt
    urls = [(f"{site_url}/", "1.0", "daily")]
    for c in collections:
        urls.append((f'{site_url}/collections/{c["id"]}.html', "0.9", "weekly"))
    for d in dramas:
        urls.append((f'{site_url}/drama/{d["id"]}.html', "0.8", "weekly"))

    sm_lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, prio, freq in urls:
        sm_lines.append(f"  <url><loc>{esc(u)}</loc><lastmod>{TODAY}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")
    sm_lines.append("</urlset>\n")
    (ROOT / "sitemap.xml").write_text("\n".join(sm_lines), encoding="utf-8")

    robots = f"User-agent: *\nAllow: /\n\nSitemap: {site_url}/sitemap.xml\n"
    (ROOT / "robots.txt").write_text(robots, encoding="utf-8")

    print(f"SEO BUILD COMPLETE: {len(dramas)} drama pages + {len(collections)} collection pages + {len(urls)} sitemap URLs.")


if __name__ == "__main__":
    main()

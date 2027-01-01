import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://caldodedragon.es";
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(str = "") {
  return escapeHtml(str);
}

function stripHtml(raw = "") {
  return String(raw)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function slugifyCategory(cat = "") {
  return String(cat)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildExcerpt(article, maxLen = 165) {
  const sum = stripHtml(article.summary || "").replace(/[*_#`]+/g, "").trim();
  const body = stripHtml(article.content || "").replace(/\s+/g, " ").trim();
  const base = sum.length >= 35 ? sum : body || `${article.title} en la Dracopedia de Caldo de Dragón.`;
  if (base.length <= maxLen) return base;
  const cut = base.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 90 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function resolveOgImage(article) {
  const img = (article?.image_url || "").trim();
  if (!img) return `${SITE_URL}/images/og/preview-home.jpg`;
  if (img.startsWith("http://") || img.startsWith("https://")) return img;
  if (img.startsWith("/")) return `${SITE_URL}${img}`;
  return `${SITE_URL}/${img}`;
}

function writeBoth(relPath, content) {
  const targets = [path.join(PUBLIC_DIR, relPath)];
  if (fs.existsSync(DIST_DIR)) {
    targets.push(path.join(DIST_DIR, relPath));
  }
  for (const target of targets) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf-8");
  }
}

function injectPageIntoTemplate(templateHtml, { title, description, canonicalUrl, ogImage, ogType = "website", jsonLd, bodyHtml }) {
  let html = templateHtml;

  // Replace <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);

  // Replace or insert meta description
  const descTag = `<meta name="description" content="${escapeHtml(description)}" />`;
  if (/<meta\s+name="description"[^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+name="description"[^>]*>/i, descTag);
  } else {
    html = html.replace("</head>", `    ${descTag}\n  </head>`);
  }

  // Replace canonical
  const canonTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
  if (/<link\s+rel="canonical"[^>]*>/i.test(html)) {
    html = html.replace(/<link\s+rel="canonical"[^>]*>/i, canonTag);
  } else {
    html = html.replace("</head>", `    ${canonTag}\n  </head>`);
  }

  // Replace OpenGraph & Twitter tags
  const replacements = [
    [/<meta\s+property="og:type"[^>]*>/i, `<meta property="og:type" content="${escapeHtml(ogType)}" />`],
    [/<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`],
    [/<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${escapeHtml(title)}" />`],
    [/<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${escapeHtml(description)}" />`],
    [/<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${escapeHtml(ogImage)}" />`],
    [/<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${escapeHtml(title)}" />`],
    [/<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${escapeHtml(description)}" />`],
    [/<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`],
  ];
  for (const [regex, tag] of replacements) {
    if (regex.test(html)) {
      html = html.replace(regex, tag);
    }
  }

  // Inject JSON-LD structured data for Google & AI crawlers
  if (jsonLd) {
    const ldTag = `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;
    html = html.replace("</head>", `    ${ldTag}\n  </head>`);
  }

  // Inject semantic HTML inside <div id="root">...</div>
  // Googlebot, GPTBot, ChatGPT, ClaudeBot & Perplexity read this immediately without needing JS.
  // When a real user opens the page, React mounts cleanly into #root replacing the static fallback.
  html = html.replace(
    /<div\s+id="root"><\/div>/i,
    `<div id="root">\n${bodyHtml}\n    </div>`
  );

  return html;
}

function main() {
  const articlesPath = path.join(ROOT, "src", "data", "articles.json");
  const mapsPath = path.join(ROOT, "src", "data", "maps.json");

  const rawArticles = JSON.parse(fs.readFileSync(articlesPath, "utf-8"));
  const articles = (Array.isArray(rawArticles) ? rawArticles : rawArticles.articles || [])
    .filter((a) => a && a.slug && a.title);

  const rawMaps = fs.existsSync(mapsPath) ? JSON.parse(fs.readFileSync(mapsPath, "utf-8")) : { maps: [] };
  const maps = Array.isArray(rawMaps) ? rawMaps : rawMaps.maps || [];

  // Group articles by category
  const byCategory = new Map();
  for (const a of articles) {
    const cat = (a.category || "Otros").trim();
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat).push(a);
  }
  const sortedCategories = Array.from(byCategory.keys()).sort((a, b) => a.localeCompare(b, "es"));
  const today = new Date().toISOString().slice(0, 10);

  // 1. robots.txt (explicitly welcomes Google + ChatGPT / Claude / Perplexity / AI bots)
  const robotsTxt = `# Caldo de Dragón — Dracopedia (caldodedragon.es)
# Indexación abierta para buscadores e inteligencias artificiales

User-agent: *
Allow: /
Disallow: /dm
Disallow: /admin

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: Meta-ExternalAgent
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
# Índice optimizado para modelos de lenguaje (LLMs):
# ${SITE_URL}/llms.txt
# ${SITE_URL}/llms-full.txt
`;
  writeBoth("robots.txt", robotsTxt);

  // 2. sitemap.xml
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE_URL}/mundo`, lastmod: today, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE_URL}/grafo`, lastmod: today, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE_URL}/libro-de-hechizos`, lastmod: today, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_URL}/llms.txt`, lastmod: today, priority: "0.7", changefreq: "weekly" },
  ];

  for (const cat of sortedCategories) {
    urls.push({
      loc: `${SITE_URL}/categoria/${encodeURIComponent(slugifyCategory(cat))}`,
      lastmod: today,
      priority: "0.75",
      changefreq: "weekly",
    });
  }

  for (const art of articles) {
    const mod = (art.updated_date || art.created_date || today).slice(0, 10);
    urls.push({
      loc: `${SITE_URL}/articulo/${encodeURIComponent(art.slug)}`,
      lastmod: /^\d{4}-\d{2}-\d{2}$/.test(mod) ? mod : today,
      priority: "0.8",
      changefreq: "monthly",
    });
  }

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;
  writeBoth("sitemap.xml", sitemapXml);

  // 3. llms.txt (compact AI index) & llms-full.txt (full plain-text wiki compendium for ChatGPT/Claude/Perplexity)
  const llmsLines = [
    "# Caldo de Dragón — Dracopedia (Enciclopedia Oficial)",
    "",
    "> Enciclopedia viva del universo de fantasía oscura y rol Caldo de Dragón (Kaliria, Aeros, Avalon, Svartalnheim y los Planos Interiores). Contiene artículos canónicos de personajes, reinos, dragones, dioses, magias, objetos, eventos y mapas interactivos.",
    "",
    `- Web principal: ${SITE_URL}/`,
    `- Explorar Mundo (Mapas): ${SITE_URL}/mundo`,
    `- Compendio de Grafos: ${SITE_URL}/grafo`,
    `- Libro de Hechizos: ${SITE_URL}/libro-de-hechizos`,
    `- Compendio completo en texto plano para IAs: ${SITE_URL}/llms-full.txt`,
    `- Sitemap XML: ${SITE_URL}/sitemap.xml`,
    `- Total de artículos indexados: ${articles.length}`,
    "",
  ];

  const fullLines = [
    "# Caldo de Dragón — Dracopedia (Compendio Completo)",
    `Fuente oficial: ${SITE_URL}/`,
    `Actualizado: ${today}`,
    `Total de artículos: ${articles.length}`,
    "",
    "---",
    "",
  ];

  for (const cat of sortedCategories) {
    const catArticles = byCategory
      .get(cat)
      .slice()
      .sort((a, b) => (a.title || "").localeCompare(b.title || "", "es"));
    llmsLines.push(`## ${cat} (${catArticles.length})`);
    for (const art of catArticles) {
      const url = `${SITE_URL}/articulo/${encodeURIComponent(art.slug)}`;
      const ex = buildExcerpt(art, 150);
      llmsLines.push(`- [${art.title}](${url}): ${ex}`);

      // Full text entry
      fullLines.push(`## ${art.title}`);
      fullLines.push(`- Categoría: ${cat}`);
      fullLines.push(`- URL: ${url}`);
      if (art.infobox && typeof art.infobox === "object") {
        const pairs = Object.entries(art.infobox)
          .map(([k, v]) => `${k}: ${stripHtml(String(v || "")).replace(/\s+/g, " ").trim()}`)
          .filter((p) => !p.endsWith(": "));
        if (pairs.length > 0) {
          fullLines.push(`- Ficha: ${pairs.join(" | ")}`);
        }
      }
      const cleanSummary = stripHtml(art.summary || "").replace(/[*_#`]+/g, "").trim();
      if (cleanSummary) {
        fullLines.push(`\n${cleanSummary}`);
      }
      const cleanBody = stripHtml(art.content || "");
      if (cleanBody) {
        fullLines.push(`\n${cleanBody}`);
      }
      fullLines.push("\n---\n");
    }
    llmsLines.push("");
  }

  writeBoth("llms.txt", llmsLines.join("\n"));
  writeBoth("llms-full.txt", fullLines.join("\n"));

  // 4. Static Pre-Rendering (SSG) into dist/ so Googlebot, ChatGPT, Claude & Perplexity read real HTML without JS!
  const distIndexPath = path.join(DIST_DIR, "index.html");
  if (!fs.existsSync(distIndexPath)) {
    console.log("[SEO/SSG] dist/index.html no encontrado; generados robots.txt, sitemap.xml, llms.txt y llms-full.txt en public/.");
    return;
  }

  const baseTemplate = fs.readFileSync(distIndexPath, "utf-8");
  let renderedCount = 0;

  // 4a. Pre-render Home (dist/index.html)
  const homeBody = `<main style="max-width:960px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <header>
    <h1>Caldo de Dragón — Dracopedia</h1>
    <p>Explora ${articles.length} artículos canónicos de lore, personajes, reinos, dragones, dioses, magias, planos y mapas interactivos de Kaliria, Aeros, Avalon y Svartalnheim.</p>
    <nav aria-label="Secciones principales">
      <a href="/mundo">Explorar Mundo (Mapas)</a> ·
      <a href="/grafo">Compendio de Grafos</a> ·
      <a href="/libro-de-hechizos">Libro de Hechizos</a> ·
      <a href="/llms.txt">Índice IA (llms.txt)</a>
    </nav>
  </header>
  <section>
    <h2>Categorías de la Dracopedia</h2>
    <ul>
      ${sortedCategories
        .map(
          (cat) =>
            `<li><a href="/categoria/${encodeURIComponent(slugifyCategory(cat))}">${escapeHtml(cat)} (${byCategory.get(cat).length})</a></li>`
        )
        .join("\n      ")}
    </ul>
  </section>
  <section>
    <h2>Artículos del Archivo</h2>
    <ul>
      ${articles
        .slice(0, 120)
        .map(
          (a) =>
            `<li><a href="/articulo/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a> — ${escapeHtml(buildExcerpt(a, 120))}</li>`
        )
        .join("\n      ")}
    </ul>
  </section>
</main>`;

  const homeHtml = injectPageIntoTemplate(baseTemplate, {
    title: "Caldo de Dragón | Dracopedia",
    description: `Enciclopedia oficial del universo Caldo de Dragón (Dracopedia) con ${articles.length} artículos de lore, personajes, reinos, dragones, planos, hechizos y mapas interactivos.`,
    canonicalUrl: `${SITE_URL}/`,
    ogImage: `${SITE_URL}/images/og/preview-home.jpg`,
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Caldo de Dragón",
      alternateName: ["Dracopedia", "El Libro de Tarot"],
      url: `${SITE_URL}/`,
      inLanguage: "es",
      description: "Enciclopedia oficial del universo de fantasía Caldo de Dragón (Dracopedia).",
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/buscar?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    bodyHtml: homeBody,
  });
  fs.writeFileSync(distIndexPath, homeHtml, "utf-8");
  renderedCount++;

  // 4b. Pre-render every single article: dist/articulo/<slug>/index.html
  for (const art of articles) {
    const slug = String(art.slug).trim();
    if (!slug || slug.includes("/") || slug.includes("\\") || slug.includes("..")) continue;

    const canonical = `${SITE_URL}/articulo/${encodeURIComponent(slug)}`;
    const excerpt = buildExcerpt(art, 165);
    const ogImg = resolveOgImage(art);

    const infoboxHtml =
      art.infobox && typeof art.infobox === "object" && Object.keys(art.infobox).length > 0
        ? `<aside aria-label="Ficha"><h2>Ficha</h2><dl>${Object.entries(art.infobox)
            .map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(stripHtml(String(v || "")))}</dd>`)
            .join("")}</dl></aside>`
        : "";

    const bodyParagraphs = stripHtml(art.content || "")
      .split(/\n+/)
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("\n    ");

    const artBody = `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <nav><a href="/">Dracopedia</a> / <a href="/categoria/${encodeURIComponent(slugifyCategory(art.category || "Otros"))}">${escapeHtml(art.category || "Otros")}</a></nav>
  <article>
    <h1>${escapeHtml(art.title)}</h1>
    ${art.summary ? `<p><strong>${escapeHtml(stripHtml(art.summary).replace(/[*_#`]+/g, ""))}</strong></p>` : ""}
    ${infoboxHtml}
    <section>
    ${bodyParagraphs}
    </section>
  </article>
</main>`;

    const artHtml = injectPageIntoTemplate(baseTemplate, {
      title: `${art.title} | Caldo de Dragón`,
      description: excerpt,
      canonicalUrl: canonical,
      ogImage: ogImg,
      ogType: "article",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: art.title,
        description: excerpt,
        image: ogImg,
        inLanguage: "es",
        articleSection: art.category || "Lore",
        dateModified: art.updated_date || art.created_date || today,
        mainEntityOfPage: canonical,
        publisher: {
          "@type": "Organization",
          name: "Caldo de Dragón",
          url: `${SITE_URL}/`,
        },
      },
      bodyHtml: artBody,
    });

    const outDir = path.join(DIST_DIR, "articulo", slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "index.html"), artHtml, "utf-8");
    renderedCount++;
  }

  // 4c. Pre-render every category: dist/categoria/<slug>/index.html
  for (const cat of sortedCategories) {
    const catSlug = slugifyCategory(cat);
    if (!catSlug) continue;
    const catArts = byCategory.get(cat);
    const canonical = `${SITE_URL}/categoria/${encodeURIComponent(catSlug)}`;
    const catBody = `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <nav><a href="/">Dracopedia</a></nav>
  <h1>${escapeHtml(cat)}</h1>
  <p>Artículos de la categoría ${escapeHtml(cat)} en la Dracopedia de Caldo de Dragón (${catArts.length} entradas).</p>
  <ul>
    ${catArts
      .map(
        (a) =>
          `<li><a href="/articulo/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a> — ${escapeHtml(buildExcerpt(a, 140))}</li>`
      )
      .join("\n    ")}
  </ul>
</main>`;

    const firstWithImg = catArts.find((a) => (a.image_url || "").trim());
    const catOgImage = firstWithImg ? resolveOgImage(firstWithImg) : `${SITE_URL}/images/og/preview-home.jpg`;

    const catHtml = injectPageIntoTemplate(baseTemplate, {
      title: `${cat} | Caldo de Dragón`,
      description: `Explora los ${catArts.length} artículos de ${cat} en la Dracopedia de Caldo de Dragón.`,
      canonicalUrl: canonical,
      ogImage: catOgImage,
      ogType: "website",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `${cat} — Caldo de Dragón`,
        url: canonical,
        inLanguage: "es",
      },
      bodyHtml: catBody,
    });

    const outDir = path.join(DIST_DIR, "categoria", catSlug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "index.html"), catHtml, "utf-8");
    renderedCount++;
  }

  // 4d. Pre-render key interactive hubs (/mundo, /grafo, /libro-de-hechizos)
  const staticHubs = [
    {
      route: "mundo",
      title: "Explorar Mundo | Caldo de Dragón",
      ogImage: `${SITE_URL}/images/og/preview-mundo.jpg`,
      description: `Atlas interactivo de Caldo de Dragón con ${maps.length} mapas explorables: Mundo Conocido, Kaliria, Aeros, Avalon, Svartalnheim, Drangleic y Planos Interiores.`,
      body: `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <h1>Explorar Mundo — Atlas de Caldo de Dragón</h1>
  <p>Mapas interactivos del universo Caldo de Dragón (${maps.length} mapas disponibles).</p>
  <ul>${maps.map((m) => `<li>${escapeHtml(m.name || m.id)}</li>`).join("")}</ul>
</main>`,
    },
    {
      route: "grafo",
      title: "Compendio de Grafos | Caldo de Dragón",
      ogImage: `${SITE_URL}/images/og/preview-grafo.jpg`,
      description: "Atlas interactivos de cosmología de Caldo de Dragón: Magias Primordiales, Bóveda Celeste del Cosmos y Planos Interiores.",
      body: `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <h1>Compendio de Grafos — Caldo de Dragón</h1>
  <p>Explora las Magias Primordiales (Divina, Arcana, Natural, Profana, Salvaje, Extraplanar, Áurea y Qliphática), la Bóveda Celeste del Cosmos y los 24 Planos Interiores.</p>
</main>`,
    },
    {
      route: "libro-de-hechizos",
      title: "Libro de Hechizos | Caldo de Dragón",
      ogImage: `${SITE_URL}/images/og/preview-hechizos.jpg`,
      description: "Grimorio arcano de Caldo de Dragón con conjuros filtrables por magia primordial, nivel y escuela.",
      body: `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <h1>Libro de Hechizos — Grimorio Arcano</h1>
  <p>Catálogo interactivo de conjuros y hechizos de Caldo de Dragón.</p>
</main>`,
    },
    {
      route: "spellbook",
      title: "Libro de Hechizos | Caldo de Dragón",
      ogImage: `${SITE_URL}/images/og/preview-hechizos.jpg`,
      description: "Grimorio arcano de Caldo de Dragón con conjuros filtrables por magia primordial, nivel y escuela.",
      body: `<main style="max-width:860px;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif;color:#e2e8f0;background:#05080f">
  <h1>Libro de Hechizos — Grimorio Arcano</h1>
  <p>Catálogo interactivo de conjuros y hechizos de Caldo de Dragón.</p>
</main>`,
    },
  ];

  for (const hub of staticHubs) {
    const canonical = `${SITE_URL}/${hub.route}`;
    const hubHtml = injectPageIntoTemplate(baseTemplate, {
      title: hub.title,
      description: hub.description,
      canonicalUrl: canonical,
      ogImage: hub.ogImage || `${SITE_URL}/images/og/preview-home.jpg`,
      ogType: "website",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: hub.title,
        description: hub.description,
        url: canonical,
        inLanguage: "es",
      },
      bodyHtml: hub.body,
    });
    const outDir = path.join(DIST_DIR, hub.route);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "index.html"), hubHtml, "utf-8");
    renderedCount++;
  }

  console.log(
    `[SEO/SSG] Completado: robots.txt, sitemap.xml (${urls.length} URLs), llms.txt, llms-full.txt (${Math.round(
      Buffer.byteLength(fullLines.join("\n"), "utf8") / 1024
    )} KB) y ${renderedCount} páginas HTML prerenderizadas en dist/.`
  );
}

main();

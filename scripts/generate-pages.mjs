import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const SITE_URL = 'https://www.rhizomaab.com';
const TODAY = new Date().toISOString().slice(0, 10);

const masterHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// Extract PRODUCTS & HOME_GROW_PRODUCTS arrays directly from index.html (single source of truth)
function extractJsArray(source, varName) {
  const marker = `const ${varName} = [`;
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`Cannot find ${varName}`);
  let idx = start + marker.length - 1;
  let depth = 0;
  let inStr = null;
  let esc = false;
  for (let i = idx; i < source.length; i++) {
    const ch = source[i];
    if (esc) { esc = false; continue; }
    if (inStr) {
      if (ch === '\\') { esc = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        const arrLiteral = source.slice(idx, i + 1);
        return new Function(`return (${arrLiteral});`)();
      }
    }
  }
  throw new Error(`Unterminated array ${varName}`);
}

const PRODUCTS = extractJsArray(masterHtml, 'PRODUCTS');
const HOME_GROW_PRODUCTS = extractJsArray(masterHtml, 'HOME_GROW_PRODUCTS');
const ALL_PRODUCTS = [...PRODUCTS, ...HOME_GROW_PRODUCTS];

const PRODUCT_SLUGS = {
  'bio-power': 'geonex-soil-power',
  'bio-booster': 'geonex-bio-booster',
  'grow-gold': 'geonex-grow-gold',
  'bio-potash-bag': 'geonex-bio-potash-granules',
  'bio-potash-liq': 'geonex-bio-potash-liquid',
  'mycorrhiza': 'geonex-mycorrhiza',
  'growth-promotor': 'geonex-growth-promoter',
  'hg-stage-1': 'home-grow-stage-1',
  'hg-stage-2': 'home-grow-stage-2',
  'hg-stage-3': 'home-grow-stage-3'
};

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function absolutizeAssets(html) {
  return html
    .replace(/(src|href)="assets\//g, '$1="/assets/')
    .replace(/(src|href)='assets\//g, "$1='/assets/")
    .replace(/href="favicon\.ico/g, 'href="/favicon.ico')
    .replace(/url\('assets\//g, "url('/assets/")
    .replace(/url\("assets\//g, 'url("/assets/')
    .replace(/url\(assets\//g, 'url(/assets/')
    // Rewrite JS string literal asset paths so dynamically rendered shelves/crops/docks load cleanly from subfolders
    .replace(/'assets\//g, "'/assets/")
    .replace(/"assets\//g, '"/assets/');
}

function replaceSeoHead(html, { title, description, canonicalUrl, ogImage, ogImageAlt, ogType = 'website', jsonLd }) {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escHtml(title)}</title>`);
  out = out.replace(/<meta name="description" content="[\s\S]*?" \/>/i, `<meta name="description" content="${escHtml(description)}" />`);
  out = out.replace(/<link rel="canonical" href="[\s\S]*?" \/>/i, `<link rel="canonical" href="${escHtml(canonicalUrl)}" />`);
  out = out.replace(/<meta property="og:type" content="[\s\S]*?" \/>/i, `<meta property="og:type" content="${escHtml(ogType)}" />`);
  out = out.replace(/<meta property="og:title" content="[\s\S]*?" \/>/i, `<meta property="og:title" content="${escHtml(title)}" />`);
  out = out.replace(/<meta property="og:description" content="[\s\S]*?" \/>/i, `<meta property="og:description" content="${escHtml(description)}" />`);
  out = out.replace(/<meta property="og:url" content="[\s\S]*?" \/>/i, `<meta property="og:url" content="${escHtml(canonicalUrl)}" />`);
  out = out.replace(/<meta property="og:image" content="[\s\S]*?" \/>/i, `<meta property="og:image" content="${escHtml(ogImage)}" />`);
  out = out.replace(/<meta property="og:image:secure_url" content="[\s\S]*?" \/>/i, `<meta property="og:image:secure_url" content="${escHtml(ogImage)}" />`);
  out = out.replace(/<meta property="og:image:alt" content="[\s\S]*?" \/>/i, `<meta property="og:image:alt" content="${escHtml(ogImageAlt || title)}" />`);
  out = out.replace(/<meta name="twitter:title" content="[\s\S]*?" \/>/i, `<meta name="twitter:title" content="${escHtml(title)}" />`);
  out = out.replace(/<meta name="twitter:description" content="[\s\S]*?" \/>/i, `<meta name="twitter:description" content="${escHtml(description)}" />`);
  out = out.replace(/<meta name="twitter:image" content="[\s\S]*?" \/>/i, `<meta name="twitter:image" content="${escHtml(ogImage)}" />`);
  out = out.replace(/<meta name="twitter:image:alt" content="[\s\S]*?" \/>/i, `<meta name="twitter:image:alt" content="${escHtml(ogImageAlt || title)}" />`);
  if (jsonLd) {
    out = out.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n  </script>`
    );
  }
  return out;
}

// Extract each page block cleanly using exact comment boundaries
function getMarkers(html) {
  const names = [
    { key: 'home',       re: /\s*<!-- =+ -->\s*<!-- PAGE 1: HOME[\s\S]*?-->/ },
    { key: 'science',    re: /\s*<!-- =+ -->\s*<!-- PAGE 2: OUR SCIENCE[\s\S]*?-->/ },
    { key: 'products',   re: /\s*<!-- =+ -->\s*<!-- PAGE 3: SOLUTIONS[\s\S]*?-->/ },
    { key: 'validation', re: /\s*<!-- =+ -->\s*<!-- PAGE 4: FIELD PROOF[\s\S]*?-->/ },
    { key: 'export',     re: /\s*<!-- =+ -->\s*<!-- PAGE 5: ABOUT US[\s\S]*?-->/ },
    { key: 'contact',    re: /\s*<!-- =+ -->\s*<!-- PAGE 6: CONTACT US[\s\S]*?-->/ },
    { key: 'footer',     re: /\s*<!-- COMPACT INTERACTIVE BOTANICAL FOOTER -->/ }
  ];
  const positions = {};
  for (const m of names) {
    const match = html.match(m.re);
    if (!match || match.index === undefined) throw new Error(`Marker missing: ${m.key}`);
    positions[m.key] = match.index;
  }
  return positions;
}

const pos = getMarkers(masterHtml);
const pageBlocks = {
  home:       masterHtml.slice(pos.home, pos.science),
  science:    masterHtml.slice(pos.science, pos.products),
  products:   masterHtml.slice(pos.products, pos.validation),
  validation: masterHtml.slice(pos.validation, pos.export),
  export:     masterHtml.slice(pos.export, pos.contact),
  contact:    masterHtml.slice(pos.contact, pos.footer)
};

const beforePages = masterHtml.slice(0, pos.home);
const afterPages = masterHtml.slice(pos.footer);

// Build crawlable catalog index for /solutions/
function buildSolutionsDirectoryHtml() {
  const geonexLinks = PRODUCTS.map(p => {
    const slug = PRODUCT_SLUGS[p.id];
    return `
      <a href="/products/${slug}/" class="group flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/12 hover:border-champagne-400/50 transition-all no-underline">
        <img loading="lazy" decoding="async" src="/${p.image}" alt="${escHtml(p.name)}" class="w-12 h-16 object-contain shrink-0 drop-shadow" />
        <div class="min-w-0 flex-1">
          <div class="font-display text-sm font-bold text-white group-hover:text-champagne-300 transition-colors truncate">${escHtml(p.name)}</div>
          <div class="text-[11px] text-white/65 truncate mt-0.5">${escHtml(p.solves)}</div>
          <div class="text-[10px] font-bold uppercase tracking-wider text-champagne-400 mt-1">${escHtml(p.pack)}</div>
        </div>
        <i data-lucide="arrow-up-right" class="w-4 h-4 text-white/40 group-hover:text-champagne-300 shrink-0 transition-colors"></i>
      </a>`;
  }).join('');

  const hgLinks = HOME_GROW_PRODUCTS.map(p => {
    const slug = PRODUCT_SLUGS[p.id];
    return `
      <a href="/products/${slug}/" class="group flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-emerald-400/20 hover:border-emerald-300/60 transition-all no-underline">
        <img loading="lazy" decoding="async" src="/${p.image}" alt="${escHtml(p.name)}" class="w-12 h-16 object-contain shrink-0 drop-shadow" />
        <div class="min-w-0 flex-1">
          <div class="font-display text-sm font-bold text-white group-hover:text-emerald-300 transition-colors truncate">${escHtml(p.name)}</div>
          <div class="text-[11px] text-white/65 truncate mt-0.5">${escHtml(p.solves)}</div>
          <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mt-1">${escHtml(p.stage || '')} &bull; ${escHtml(p.pack)}</div>
        </div>
        <i data-lucide="arrow-up-right" class="w-4 h-4 text-white/40 group-hover:text-emerald-300 shrink-0 transition-colors"></i>
      </a>`;
  }).join('');

  return `
  <section class="bg-[#05110b] border-t border-white/10 py-12 lg:py-14">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span class="font-display text-[10px] font-bold uppercase tracking-[0.22em] text-champagne-400">Direct Product Pages</span>
          <h3 class="font-display text-2xl sm:text-3xl font-bold text-white mt-1">Browse All 10 Formulations</h3>
        </div>
        <p class="text-xs text-white/65">Open any product for complete specs, dosage, visual guides, and direct ordering.</p>
      </div>
      <div class="space-y-6">
        <div>
          <div class="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-champagne-300 mb-3">Geonex&trade; Commercial Agriculture (7 Products)</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">${geonexLinks}</div>
        </div>
        <div>
          <div class="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300 mb-3">Home Grow&trade; Urban Gardening Kit (3 Stages)</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">${hgLinks}</div>
        </div>
      </div>
    </div>
  </section>`;
}

function extractFaqBlock(html) {
  const m = html.match(/<!-- Technical & Buyer FAQ Accordion[\s\S]*?(?=\s*<\/div>\s*<\/section>)/);
  if (!m) return '';
  return `
  <section class="bg-alabaster text-forest-950 border-t border-stone-200 py-9 lg:py-11">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      ${m[0].replace('mt-8 lg:mt-10 pt-8 border-t border-stone-200/90', '')}
    </div>
  </section>`;
}

const ORG_JSONLD = {
  '@type': ['Organization', 'LocalBusiness'],
  '@id': `${SITE_URL}/#organization`,
  name: 'Rhizoma Advance Biotech',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/assets/favicon-192.png`,
  telephone: '+91-90003-81005',
  email: 'rhizomaadvancebiotech@gmail.com',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Jay Industrial Park, 2B Plot no. 12/13, Dhoraji Road, Makhiyala',
    addressLocality: 'Junagadh',
    addressRegion: 'Gujarat',
    addressCountry: 'IN'
  }
};

const SECTION_PAGES = [
  {
    key: 'science',
    dir: 'science',
    name: 'Our Science',
    title: 'Our Science | Rhizoma Advance Biotech',
    description: 'US-patented agricultural science: 5 NCBI GenBank verified strains surviving 5°C–50°C, pH 4.5–9.0, high salinity, and pesticide compatibility.',
    ogImage: `${SITE_URL}/assets/og/science.jpg?v=1`,
    lightTop: true,
    topPad: 'pt-[68px] sm:pt-[76px]',
    bgClass: 'bg-alabaster'
  },
  {
    key: 'products',
    dir: 'solutions',
    name: 'Solutions',
    title: 'Geonex & Home Grow Solutions | Rhizoma Advance Biotech',
    description: 'Explore 7 Geonex™ commercial organic and biological formulations plus 3 Home Grow™ chemical-free urban gardening stages from Rhizoma.',
    ogImage: `${SITE_URL}/assets/og/solutions.jpg?v=1`,
    lightTop: false,
    topPad: 'pt-[68px] sm:pt-[78px]',
    bgClass: 'bg-forest-950'
  },
  {
    key: 'validation',
    dir: 'field-results',
    name: 'Field Results',
    title: 'Field Results Across 7 States | Rhizoma Advance Biotech',
    description: 'Documented crop results across Gujarat, Rajasthan, MP, Tamil Nadu, J&K, Maharashtra, and UP in cotton, potato, apple, groundnut, and more.',
    ogImage: `${SITE_URL}/assets/og/field-results.jpg?v=1`,
    lightTop: true,
    topPad: 'pt-[68px] sm:pt-[76px]',
    bgClass: 'bg-alabaster'
  },
  {
    key: 'export',
    dir: 'about',
    name: 'About Us',
    title: 'About Us | Rhizoma Advance Biotech',
    description: 'Meet the leadership and R&D team in Junagadh, Gujarat building resilient soil restoration solutions for Indian and global agriculture.',
    ogImage: `${SITE_URL}/assets/og/about.jpg?v=1`,
    lightTop: false,
    topPad: 'pt-[68px] sm:pt-[76px]',
    bgClass: 'bg-[#06130c]'
  },
  {
    key: 'contact',
    dir: 'contact',
    name: 'Contact Us',
    title: 'Contact Us | Rhizoma Advance Biotech',
    description: 'Contact Rhizoma Advance Biotech for dealership, bulk supply, custom R&D, and export inquiries. Call +91 90003 81005 or email us today.',
    ogImage: `${SITE_URL}/assets/og/contact.jpg?v=1`,
    lightTop: true,
    topPad: 'pt-[68px] sm:pt-[76px]',
    bgClass: 'bg-alabaster'
  }
];

const sitemapEntries = [
  { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' }
];

// Generate the 5 dedicated section pages
for (const page of SECTION_PAGES) {
  const canonicalUrl = `${SITE_URL}/${page.dir}/`;
  // Promote the primary section <h2> to a semantic <h1> on standalone pages (identical CSS/layout)
  let block = pageBlocks[page.key].replace(
    /<h2(\b[^>]*)>([\s\S]*?)<\/h2>/i,
    '<h1$1>$2</h1>'
  );

  // Add top clearance wrapper so the constant floating menu pill never crowds the top heading
  const extraBlock = page.key === 'products' ? extractFaqBlock(masterHtml) : '';
  const bodyHtml = `${beforePages}\n  <div class="${page.topPad} ${page.bgClass}">\n${block}\n${extraBlock}\n  </div>\n${afterPages}`;

  let out = bodyHtml;
  // Keep FAQPage JSON-LD only on pages that actually render the visible FAQ (/, /science/, /solutions/)
  if (page.key !== 'science' && page.key !== 'products') {
    out = out.replace(/\s*<script id="faqJsonLd" type="application\/ld\+json">[\s\S]*?<\/script>/i, '');
  }
  // Set body route attribute & background
  out = out.replace(
    /<body([^>]*)>/,
    (_, attrs) => `<body${attrs} data-page-route="${page.key}"${page.lightTop ? ' data-header-pinned="true"' : ''}>`
  );
  // Pre-pin header-scrolled class on light-background standalone pages so logo & pill are instantly razor-sharp
  if (page.lightTop) {
    out = out.replace(
      'id="siteHeader" class="fixed top-0 inset-x-0 z-50 pointer-events-none"',
      'id="siteHeader" class="fixed top-0 inset-x-0 z-50 pointer-events-none header-scrolled"'
    );
    out = out.replace(
      'if (siteHeader) siteHeader.classList.toggle(\'header-scrolled\', scrolled);',
      'if (siteHeader) siteHeader.classList.toggle(\'header-scrolled\', scrolled || (document.body && document.body.dataset.headerPinned === \'true\'));'
    );
  }

  out = absolutizeAssets(out);
  out = replaceSeoHead(out, {
    title: page.title,
    description: page.description,
    canonicalUrl,
    ogImage: page.ogImage,
    ogImageAlt: page.name,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ORG_JSONLD,
        {
          '@type': 'WebPage',
          name: page.title,
          url: canonicalUrl,
          description: page.description,
          isPartOf: { '@type': 'WebSite', url: `${SITE_URL}/`, name: 'Rhizoma Advance Biotech' }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: page.name, item: canonicalUrl }
          ]
        }
      ]
    }
  });

  const outDir = path.join(ROOT, page.dir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), out, 'utf8');
  sitemapEntries.push({ loc: canonicalUrl, priority: page.key === 'products' ? '0.9' : '0.8', changefreq: 'monthly' });
  console.log(`Generated: /${page.dir}/index.html`);
}

// Extract shared <head> CSS + Tailwind block, header, dock, footer, modals, toast from masterHtml
const headMatch = masterHtml.match(/<head>([\s\S]*?)<\/head>/i);
if (!headMatch) throw new Error('Cannot extract <head>');
const baseHead = headMatch[1];

const headerStart = masterHtml.indexOf('<header id="siteHeader"');
const fabEndMarker = '<!-- ======================================================== -->\n  <!-- PAGE 1:';
const fabEnd = masterHtml.indexOf('<!-- ======================================================== -->\n  <!-- PAGE 1:');
if (headerStart === -1 || fabEnd === -1) throw new Error('Cannot extract header/mobile dock');
const sharedHeaderHtml = absolutizeAssets(masterHtml.slice(headerStart, fabEnd));

const footerStart = masterHtml.indexOf('<footer id="siteFooter"');
const lightboxEnd = masterHtml.indexOf('<!-- ON-SITE BRAND FILM LIGHTBOX MODAL -->');
if (footerStart === -1 || lightboxEnd === -1) throw new Error('Cannot extract footer/modals');
const sharedFooterAndModalsHtml = absolutizeAssets(masterHtml.slice(footerStart, lightboxEnd));

// Extract toast markup
const toastMatch = masterHtml.match(/<div id="toast"[\s\S]*?<\/div>\s*<\/div>/);
const sharedToastHtml = toastMatch ? toastMatch[0] : '';

// Extract CSS from masterHtml's head for clean standalone product page head
const cssAndFonts = baseHead
  .replace(/<title>[\s\S]*?<\/title>/i, '')
  .replace(/<meta name="description"[\s\S]*?\/>/i, '')
  .replace(/<meta name="keywords"[\s\S]*?\/>/i, '')
  .replace(/<link rel="canonical"[\s\S]*?\/>/i, '')
  .replace(/<meta property="og:[\s\S]*?\/>/gi, '')
  .replace(/<meta name="twitter:[\s\S]*?\/>/gi, '')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i, '')
  .replace(/<script id="faqJsonLd" type="application\/ld\+json">[\s\S]*?<\/script>/i, '');

function getShortDockName(name) {
  return name
    .replace('Geonex ', '')
    .replace('Home Grow ', 'HG ')
    .replace('Plant Food ', '')
    .replace(' (PMB)', '');
}

function getPackUnit(packStr) {
  const s = (packStr || '').toLowerCase();
  if (s.includes('bag')) return 'Bags';
  if (s.includes('bottle')) return 'Bottles';
  if (s.includes('pouch')) return 'Pouches';
  return 'Units';
}

// Generate all 10 individual standalone product pages
for (const p of ALL_PRODUCTS) {
  const slug = PRODUCT_SLUGS[p.id];
  if (!slug) throw new Error(`Missing slug for ${p.id}`);
  const isHomeGrow = HOME_GROW_PRODUCTS.some(x => x.id === p.id);
  const siblings = isHomeGrow ? HOME_GROW_PRODUCTS : PRODUCTS;
  const canonicalUrl = `${SITE_URL}/products/${slug}/`;
  const ogImageUrl = `${SITE_URL}/assets/og/${slug}.jpg?v=1`;
  const isSoilPower = p.id === 'bio-power';
  const categoryLabel = isSoilPower
    ? 'Organic Fertilizer & Soil Conditioning'
    : isHomeGrow
      ? 'Home Grow™ Chemical-Free Urban Plant Nutrition'
      : (p.badge || 'Geonex™ Agricultural Formulation');

  const pageTitle = `${p.name} (${p.pack}) | Rhizoma Advance Biotech`;
  const pageDesc = p.shortDesc.length > 158 ? p.shortDesc.slice(0, 155).replace(/\s+\S*$/, '') + '...' : p.shortDesc;

  const allMedia = [{ src: `/${p.image}`, label: 'Packshot' }, ...(p.gallery || []).map(g => ({ src: `/${g.src}`, label: g.label }))];

  const desktopDockHtml = siblings.map(s => {
    const sSlug = PRODUCT_SLUGS[s.id];
    const isAct = s.id === p.id;
    return `<a href="/products/${sSlug}/" class="mdock-v-btn ${isAct ? 'is-active' : ''}" aria-label="${escHtml(s.name)} (${escHtml(s.pack)})" ${isAct ? 'aria-current="page"' : ''}>
      <img loading="eager" decoding="async" src="/${s.image}" alt="${escHtml(s.name)}" class="w-full h-full object-contain pointer-events-none select-none" />
      <span class="mdock-tooltip">${escHtml(getShortDockName(s.name))}<span class="mdock-tip-pack">${escHtml(s.pack)}</span></span>
    </a>`;
  }).join('\n');

  const mobileDockHtml = siblings.map(s => {
    const sSlug = PRODUCT_SLUGS[s.id];
    const isAct = s.id === p.id;
    return `<a href="/products/${sSlug}/" class="mdock-m-btn ${isAct ? 'is-active' : ''}" aria-label="${escHtml(s.name)}" ${isAct ? 'aria-current="page"' : ''}>
      <img loading="eager" decoding="async" src="/${s.image}" alt="${escHtml(s.name)}" class="w-full h-full object-contain pointer-events-none select-none" />
    </a>`;
  }).join('\n');

  const thumbStripHtml = allMedia.map((m, idx) => `
    <button type="button" data-prod-media="${idx}" data-src="${escHtml(m.src)}" data-label="${escHtml(m.label)}" class="p-1.5 rounded-xl border transition-all bg-white flex flex-col items-center gap-1 shadow-sm ${idx === 0 ? 'border-forest-800 ring-1 ring-forest-800/35' : 'border-stone-200 hover:border-stone-400'}">
      <img loading="lazy" decoding="async" src="${escHtml(m.src)}" alt="${escHtml(m.label)}" class="w-full h-14 object-cover rounded-lg bg-stone-50" />
      <span class="text-[9px] font-semibold text-stone-700 truncate w-full text-center">${idx === 0 ? 'Pack' : idx === 1 ? 'Benefits' : idx === 2 ? 'Results' : 'Science'}</span>
    </button>
  `).join('');

  const cropsHtml = (p.idealCrops || []).map(c =>
    `<span class="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">${escHtml(c)}</span>`
  ).join('');

  const benefitsHtml = (p.benefits || []).map(b =>
    `<li class="flex items-start gap-2.5"><span class="w-5 h-5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold">&#10003;</span><span>${escHtml(b)}</span></li>`
  ).join('');

  const compHtml = (p.composition || []).map(x =>
    `<li class="flex items-start gap-2"><span class="text-emerald-700 font-bold mt-0.5">&bull;</span><span>${escHtml(x)}</span></li>`
  ).join('');

  const modeHtml = (p.modeOfAction || []).map((x, idx) =>
    `<li class="flex items-start gap-2.5"><span class="w-5 h-5 rounded-full bg-champagne-100 border border-champagne-400/60 text-champagne-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">0${idx + 1}</span><span>${escHtml(x)}</span></li>`
  ).join('');

  const appHtml = (p.application || []).map(x =>
    `<li class="flex items-start gap-2"><span class="text-champagne-600 mt-0.5">&#9656;</span><span>${escHtml(x)}</span></li>`
  ).join('');

  const safeHtml = (p.safety || []).map(x =>
    `<li class="flex items-start gap-2"><span class="text-emerald-700 font-bold">&#10003;</span><span>${escHtml(x)}</span></li>`
  ).join('');

  const galleryHtml = (p.gallery || []).map((g, gi) => `
    <button type="button" data-open-prod-lb="${gi}" data-src="/${escHtml(g.src)}" data-label="${escHtml(p.name + ' - ' + g.label)}" class="group text-left rounded-2xl overflow-hidden bg-white border border-stone-200 hover:border-champagne-500 transition-all shadow-sm hover:shadow-md flex flex-col">
      <div class="relative overflow-hidden bg-stone-50 aspect-square">
        <img loading="lazy" decoding="async" src="/${escHtml(g.src)}" alt="${escHtml(g.label)}" class="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105" />
        <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-forest-950/85 text-champagne-300 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
          <i data-lucide="maximize-2" class="w-3 h-3"></i> View
        </span>
      </div>
      <div class="p-3.5 text-xs font-semibold text-forest-950 group-hover:text-champagne-600 transition-colors">${escHtml(g.label)}</div>
    </button>
  `).join('');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_JSONLD,
      {
        '@type': 'Product',
        name: p.name,
        image: ogImageUrl,
        description: p.shortDesc,
        category: categoryLabel,
        brand: { '@type': 'Brand', name: isHomeGrow ? 'Home Grow' : 'Geonex' },
        manufacturer: { '@id': `${SITE_URL}/#organization` },
        url: canonicalUrl,
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          availability: 'https://schema.org/InStock',
          priceCurrency: 'INR',
          seller: { '@id': `${SITE_URL}/#organization` }
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Solutions', item: `${SITE_URL}/solutions/` },
          { '@type': 'ListItem', position: 3, name: p.name, item: canonicalUrl }
        ]
      }
    ]
  };

  // Patch header inside standalone product page to pre-pin header-scrolled for crisp readability on alabaster background
  const productHeaderHtml = sharedHeaderHtml.replace(
    'id="siteHeader" class="fixed top-0 inset-x-0 z-50 pointer-events-none"',
    'id="siteHeader" class="fixed top-0 inset-x-0 z-50 pointer-events-none header-scrolled"'
  );

  // Exclude the modal wrapper itself from sharedFooterAndModalsHtml (we keep Order, Inquire, Lightbox, Contact Drawer, Footer)
  const footerClean = sharedFooterAndModalsHtml.replace(
    /<!-- DEDICATED FULL-PAGE PRODUCT DETAIL VIEW -->[\s\S]*?(?=<!-- FULLSCREEN IMAGE ZOOM LIGHTBOX FOR PRODUCT INFOGRAPHICS -->)/,
    ''
  );

  const productPageHtml = `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <title>${escHtml(pageTitle)}</title>
  <meta name="description" content="${escHtml(pageDesc)}" />
  <link rel="canonical" href="${escHtml(canonicalUrl)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="Rhizoma Advance Biotech" />
  <meta property="og:title" content="${escHtml(pageTitle)}" />
  <meta property="og:description" content="${escHtml(pageDesc)}" />
  <meta property="og:url" content="${escHtml(canonicalUrl)}" />
  <meta property="og:locale" content="en_IN" />
  <meta property="og:image" content="${escHtml(ogImageUrl)}" />
  <meta property="og:image:secure_url" content="${escHtml(ogImageUrl)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escHtml(p.name)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${escHtml(ogImageUrl)}" />
  <meta name="twitter:image:alt" content="${escHtml(p.name)}" />
  <meta name="twitter:title" content="${escHtml(p.name)} - ${escHtml(p.pack)}" />
  <meta name="twitter:description" content="${escHtml(pageDesc)}" />
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
${absolutizeAssets(cssAndFonts)}
</head>
<body class="bg-alabaster text-forest-950 font-sans antialiased overflow-x-hidden" data-page-route="products" data-header-pinned="true">
  ${productHeaderHtml}

  <!-- Laptop Vertical Floating Mac-style Product Dock -->
  <nav id="modalDesktopDock" class="hidden lg:flex flex-col items-center gap-2.5" aria-label="Switch product within series">
    ${desktopDockHtml}
  </nav>

  <main class="pt-[74px] sm:pt-[86px] pb-16 sm:pb-20 min-h-screen bg-alabaster">
    <!-- Compact Mobile Horizontal Product Dock -->
    <div class="lg:hidden border-b border-stone-200/70 bg-white/90 px-2.5 py-1.5 mb-4 sticky top-[58px] sm:top-[68px] z-20 backdrop-blur-md">
      <div class="mdock-m-strip flex items-center justify-start sm:justify-center gap-2 overflow-x-auto px-1 py-1" role="navigation" aria-label="Switch product">
        ${mobileDockHtml}
      </div>
    </div>

    <div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:pl-[156px] lg:pr-8 space-y-10 sm:space-y-12">
      <!-- Breadcrumb & Back to Solutions -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
        <a href="/solutions/" class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-forest-950 text-xs font-bold uppercase tracking-wider transition-all shadow-sm no-underline">
          <i data-lucide="arrow-left" class="w-4 h-4 text-forest-700"></i>
          <span>Back to All Solutions</span>
        </a>
        <span class="px-3.5 py-1 rounded-full bg-champagne-100 border border-champagne-400/50 text-champagne-600 text-[11px] font-bold uppercase tracking-wider">${escHtml(p.badge)}</span>
      </div>

      <!-- Main Hero Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div class="lg:col-span-5 space-y-3.5">
          <div id="prodMainStage" class="group relative rounded-3xl bg-gradient-to-b from-white to-stone-100/90 border border-stone-200/90 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[380px] sm:min-h-[430px] shadow-md overflow-hidden cursor-zoom-in">
            <img loading="eager" decoding="async" id="prodMainImg" src="/${escHtml(p.image)}" alt="${escHtml(p.name)}" data-caption="${escHtml(p.name + ' (' + p.pack + ')')}" class="relative z-10 max-h-[340px] sm:max-h-[380px] w-auto object-contain rounded-xl drop-shadow-[0_18px_24px_rgba(7,22,15,0.16)] transition-transform duration-500 group-hover:scale-[1.03]" />
            <div class="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2">
              <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-forest-950 border border-forest-800 shadow-sm">
                <i data-lucide="package" class="w-3.5 h-3.5 text-champagne-300"></i>
                <span class="text-xs font-bold uppercase tracking-wider text-champagne-300">Packaging: ${escHtml(p.pack)}</span>
              </span>
              <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200 text-[10px] font-semibold uppercase tracking-wider text-forest-900 shadow-sm">
                <i data-lucide="zoom-in" class="w-3 h-3 text-emerald-700"></i> Zoom
              </span>
            </div>
          </div>
          <div class="grid grid-cols-4 gap-2.5">${thumbStripHtml}</div>
        </div>

        <div class="lg:col-span-7 space-y-5">
          <div>
            <div class="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-700 mb-2">${escHtml(isHomeGrow ? `Home Grow™ Urban Series • ${p.stage || 'Living Soil Kit'}` : 'Geonex™ Commercial Agriculture Series')}</div>
            <h1 class="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-forest-950 leading-tight tracking-[-0.02em]">${escHtml(p.name)}</h1>
            <p class="font-serif text-lg sm:text-xl italic text-champagne-600 mt-1.5">${escHtml(p.solves)}</p>
          </div>
          <p class="text-sm sm:text-base text-stone-600 leading-relaxed">${escHtml(p.shortDesc)}</p>
          <div>
            <div class="font-display text-[10px] font-bold uppercase tracking-[0.22em] text-stone-500 mb-2">Ideal For Crops</div>
            <div class="flex flex-wrap gap-2">${cropsHtml}</div>
          </div>
          <div class="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200/90 shadow-sm">
            <h2 class="font-display text-xs font-bold uppercase tracking-[0.22em] text-champagne-600 mb-3.5">Key Agronomic Benefits</h2>
            <ul class="space-y-2.5 text-sm text-stone-700">${benefitsHtml}</ul>
          </div>
          <div class="flex flex-col sm:flex-row sm:flex-nowrap items-stretch sm:items-center gap-3 pt-1">
            <button id="openOrderModalBtn" type="button" class="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-forest-900 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider whitespace-nowrap transition-all shadow-md hover:-translate-y-0.5">
              <i data-lucide="shopping-bag" class="w-4 h-4"></i>
              <span>Order Now</span>
            </button>
            <button id="openInquireModalBtn" type="button" class="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-white hover:bg-stone-50 border border-forest-900/30 hover:border-forest-900 text-forest-950 font-bold text-xs uppercase tracking-wider whitespace-nowrap transition-all shadow-sm">
              <i data-lucide="message-square-text" class="w-4 h-4 text-champagne-600"></i>
              <span>Inquire About Product</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Technical Dossier Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="p-6 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center"><i data-lucide="flask-conical" class="w-4 h-4"></i></span>
            <h2 class="font-display text-sm font-bold uppercase tracking-wider text-forest-950">Composition &amp; Standards</h2>
          </div>
          <ul class="space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed">${compHtml}</ul>
        </div>
        <div class="p-6 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-champagne-100 border border-champagne-400/50 text-champagne-600 flex items-center justify-center"><i data-lucide="dna" class="w-4 h-4"></i></span>
            <h2 class="font-display text-sm font-bold uppercase tracking-wider text-forest-950">Mode of Action</h2>
          </div>
          <ol class="space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed">${modeHtml}</ol>
        </div>
        <div class="p-6 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-4">
          <div class="space-y-2.5">
            <div class="flex items-center gap-2.5">
              <span class="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center"><i data-lucide="sprout" class="w-4 h-4"></i></span>
              <h2 class="font-display text-sm font-bold uppercase tracking-wider text-forest-950">Application &amp; Dosage</h2>
            </div>
            <ul class="space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed">${appHtml}</ul>
          </div>
          <div class="pt-3 border-t border-stone-200/80">
            <div class="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700 mb-2">Safety &amp; Sustainability</div>
            <ul class="space-y-1.5 text-xs text-stone-600 leading-snug">${safeHtml}</ul>
          </div>
        </div>
      </div>

      <!-- Visual Product Guide -->
      <div class="space-y-4">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span class="font-display text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-700">Visual Product Guide</span>
            <h2 class="font-display text-xl sm:text-2xl font-bold text-forest-950 mt-1">Benefits, Science &amp; Visible Results</h2>
          </div>
          <span class="text-xs text-stone-500">Click any visual card to view full size</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">${galleryHtml}</div>
      </div>
    </div>
  </main>

  ${footerClean}
  ${sharedToastHtml}

  <script>
    (function () {
      const CURRENT_PRODUCT = ${JSON.stringify({ name: p.name, pack: p.pack, unit: getPackUnit(p.pack) })};
      const ROUTE_MAP = { home: '/', science: '/science/', products: '/solutions/', validation: '/field-results/', export: '/about/', contact: '/contact/' };

      // Living soil header pill canvas (exact same animation as homepage)
      function startHeaderSoilAnimation() {
        const canvas = document.getElementById('headerSoilCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const pill = document.getElementById('headerPill');
        function resize() {
          const r = pill.getBoundingClientRect();
          canvas.width = Math.max(1, Math.round(r.width * (window.devicePixelRatio || 1)));
          canvas.height = Math.max(1, Math.round(r.height * (window.devicePixelRatio || 1)));
        }
        resize();
        window.addEventListener('resize', resize);
        const particles = Array.from({ length: 24 }, () => ({
          x: Math.random(), y: Math.random(), r: 0.7 + Math.random() * 1.4, vx: 0.00018 + Math.random() * 0.00025
        }));
        function frame(t) {
          const w = canvas.width, h = canvas.height;
          const phase = (Math.sin(t * 0.00055) + 1) * 0.5;
          const g = ctx.createLinearGradient(0, 0, w, 0);
          g.addColorStop(0, phase < 0.5 ? 'rgba(65,50,36,0.22)' : 'rgba(18,62,40,0.24)');
          g.addColorStop(0.5, 'rgba(18,66,42,0.18)');
          g.addColorStop(1, 'rgba(200,160,69,0.18)');
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          particles.forEach(pt => {
            pt.x = (pt.x + pt.vx) % 1;
            ctx.beginPath();
            ctx.arc(pt.x * w, pt.y * h, pt.r * (window.devicePixelRatio || 1), 0, Math.PI * 2);
            ctx.fillStyle = pt.x > 0.5 ? 'rgba(52,211,153,0.48)' : 'rgba(235,210,150,0.34)';
            ctx.fill();
          });
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }

      // Constant menu pill active highlight & magnetic hover pill
      function positionActivePill(instant) {
        const pill = document.getElementById('headerPill');
        const glide = document.getElementById('navGlidePill');
        const btn = document.querySelector('header .nav-item[data-nav="products"]');
        if (pill && glide && btn && window.innerWidth >= 1024) {
          if (instant) glide.style.transition = 'none';
          glide.style.width = btn.offsetWidth + 'px';
          glide.style.height = btn.offsetHeight + 'px';
          let left = 0, top = 0, node = btn;
          while (node && node !== pill) { left += node.offsetLeft; top += node.offsetTop; node = node.offsetParent; }
          glide.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
          glide.style.opacity = '1';
          if (instant) { void glide.offsetWidth; glide.style.transition = ''; }
        }
        const dock = document.getElementById('mobileDock');
        const mGlide = document.getElementById('mobileDockGlidePill');
        const mBtn = dock ? dock.querySelector('.dock-item[data-nav="products"]') : null;
        if (dock && mGlide && mBtn && window.innerWidth < 1024) {
          mGlide.style.width = mBtn.offsetWidth + 'px';
          mGlide.style.transform = 'translate3d(' + mBtn.offsetLeft + 'px,0,0)';
          mGlide.style.opacity = '1';
        }
        document.querySelectorAll('header .nav-item').forEach(el => {
          const act = el.dataset.nav === 'products';
          el.classList.toggle('nav-active', act);
          el.classList.toggle('nav-inactive', !act);
        });
        document.querySelectorAll('#mobileDock .dock-item').forEach(el => {
          el.classList.toggle('dock-active', el.dataset.nav === 'products');
        });
      }

      function initHoverPill() {
        const pill = document.getElementById('headerPill');
        const hover = document.getElementById('navHoverPill');
        if (!pill || !hover) return;
        pill.querySelectorAll('.nav-item').forEach(btn => {
          btn.addEventListener('mouseenter', () => {
            if (window.innerWidth < 1024) return;
            let left = 0, top = 0, node = btn;
            while (node && node !== pill) { left += node.offsetLeft; top += node.offsetTop; node = node.offsetParent; }
            hover.style.width = btn.offsetWidth + 'px';
            hover.style.height = btn.offsetHeight + 'px';
            hover.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
            hover.style.opacity = '1';
          });
        });
        pill.addEventListener('mouseleave', () => { hover.style.opacity = '0'; });
      }

      function showToast(msg) {
        const t = document.getElementById('toast');
        const tm = document.getElementById('toastMsg');
        if (!t || !tm) return;
        tm.textContent = msg;
        t.classList.remove('hidden');
        setTimeout(() => t.classList.add('hidden'), 3200);
      }

      // Lightbox & thumbnail switcher
      function openLb(src, cap) {
        const lb = document.getElementById('productLightbox');
        const img = document.getElementById('lightboxImg');
        const c = document.getElementById('lightboxCaption');
        if (!lb || !img) return;
        img.src = src; img.alt = cap || '';
        if (c) c.textContent = cap || '';
        lb.classList.remove('hidden');
      }
      function closeLb() {
        const lb = document.getElementById('productLightbox');
        if (lb) lb.classList.add('hidden');
      }

      // Shared validation helpers (exact same rules as homepage forms)
      const countLetters = (v) => (v.match(/\\p{L}/gu) || []).length;
      const sanitizeName = (v) => v.replace(/[^\\p{L}\\p{M} .'-]/gu, '').replace(/^\\s+/, '').replace(/\\s{2,}/g, ' ');
      const sanitizeDigits = (v) => v.replace(/\\D/g, '').slice(0, 6);
      const valName = (raw) => {
        const v = raw.trim();
        if (!v) return 'Full name is required.';
        if (!/^[\\p{L}\\p{M} .'-]+$/u.test(v)) return 'Full name can only contain letters, spaces, dots, hyphens, or apostrophes.';
        if (v.length < 2 || countLetters(v) < 2) return 'Please enter a valid full name (at least 2 letters).';
        return v.length > 80 ? 'Full name must be 80 characters or fewer.' : '';
      };
      const valCompany = (raw) => {
        const v = raw.trim();
        if (!v) return '';
        if (v.length < 2) return 'Company name must be at least 2 characters.';
        if (v.length > 100) return 'Company name must be 100 characters or fewer.';
        return !/^[\\p{L}\\p{M}\\p{N} &.,'()/\\-]+$/u.test(v) ? 'Please remove unsupported special characters.' : '';
      };
      const valLocation = (raw) => {
        const v = raw.trim();
        if (!v) return 'City / Country is required.';
        if (v.length < 2 || countLetters(v) < 2) return 'Please enter a valid city / country (letters required).';
        return v.length > 100 ? 'Must be 100 characters or fewer.' : '';
      };
      const valQty = (raw) => {
        const v = raw.trim();
        if (!v) return 'Quantity is required (numbers only).';
        if (!/^\\d+$/.test(v)) return 'Enter whole numbers only (e.g., 10).';
        const n = parseInt(v, 10);
        if (isNaN(n) || n < 1) return 'Quantity must be at least 1.';
        return n > 100000 ? 'Maximum quantity per order is 100,000. Contact us for bulk orders.' : '';
      };
      const valAddr = (raw) => {
        const v = raw.trim();
        if (!v) return 'Full delivery address is required.';
        if (v.length < 10 || countLetters(v) < 4) return 'Please enter a complete delivery address (at least 10 characters).';
        return v.length > 300 ? 'Address must be 300 characters or fewer.' : '';
      };
      const valMsg = (raw) => {
        const v = raw.trim();
        if (!v) return 'Requirement / Message is required.';
        if (v.length < 10 || countLetters(v) < 3) return 'Please enter at least 10 characters.';
        return v.length > 600 ? 'Must be 600 characters or fewer.' : '';
      };
      function setErr(inp, errEl, msg) {
        if (!inp || !errEl) return;
        const bad = Boolean(msg);
        inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
        inp.classList.toggle('border-red-500', bad);
        inp.classList.toggle('ring-2', bad);
        inp.classList.toggle('ring-red-200', bad);
        inp.classList.toggle('border-stone-300', !bad);
        errEl.textContent = msg;
        errEl.classList.toggle('hidden', !bad);
      }
      function bindForm(defs, summaryEl) {
        defs.forEach(f => {
          const inp = document.getElementById(f.id);
          const err = document.getElementById(f.errId);
          const cnt = f.countId ? document.getElementById(f.countId) : null;
          if (!inp) return;
          inp.addEventListener('input', () => {
            if (f.san) {
              const c = f.san(inp.value);
              if (c !== inp.value) inp.value = c;
            }
            if (cnt && f.max) cnt.textContent = inp.value.length + ' / ' + f.max;
            if (inp.getAttribute('aria-invalid') === 'true') setErr(inp, err, f.val(inp.value));
          });
          inp.addEventListener('blur', () => {
            if (inp.value.trim() || inp.getAttribute('aria-invalid') === 'true') setErr(inp, err, f.val(inp.value));
          });
        });
        return {
          check() {
            let first = null;
            defs.forEach(f => {
              const inp = document.getElementById(f.id);
              const err = document.getElementById(f.errId);
              const msg = f.val(inp.value);
              setErr(inp, err, msg);
              if (msg && !first) first = inp;
            });
            if (first) {
              if (summaryEl) { summaryEl.textContent = 'Please fix the highlighted fields above before continuing.'; summaryEl.classList.remove('hidden'); }
              first.focus();
              return false;
            }
            if (summaryEl) { summaryEl.textContent = ''; summaryEl.classList.add('hidden'); }
            return true;
          },
          reset() {
            defs.forEach(f => {
              const inp = document.getElementById(f.id);
              const err = document.getElementById(f.errId);
              const cnt = f.countId ? document.getElementById(f.countId) : null;
              setErr(inp, err, '');
              if (cnt && f.max && inp) cnt.textContent = inp.value.length + ' / ' + f.max;
            });
            if (summaryEl) { summaryEl.textContent = ''; summaryEl.classList.add('hidden'); }
          }
        };
      }

      document.addEventListener('DOMContentLoaded', () => {
        if (window.lucide) lucide.createIcons();
        startHeaderSoilAnimation();
        initHoverPill();
        positionActivePill(true);
        window.addEventListener('resize', () => positionActivePill(true));

        // macOS-style floating vertical dock wave magnification on hover
        const desktopDock = document.getElementById('modalDesktopDock');
        if (desktopDock) {
          const resetDock = () => {
            desktopDock.querySelectorAll('.mdock-v-btn').forEach(b => {
              b.style.transform = '';
              b.style.zIndex = '';
            });
          };
          desktopDock.addEventListener('mousemove', (e) => {
            desktopDock.querySelectorAll('.mdock-v-btn').forEach(b => {
              const r = b.getBoundingClientRect();
              const centerY = r.top + r.height / 2;
              const dist = Math.abs(e.clientY - centerY);
              const sigma = 82;
              const boost = Math.exp(-(dist * dist) / (2 * sigma * sigma));
              const scale = 1 + boost * 0.34;
              const shiftX = boost * 8;
              b.style.transform = 'translate3d(' + shiftX.toFixed(1) + 'px, 0, 0) scale(' + scale.toFixed(3) + ')';
              b.style.zIndex = boost > 0.35 ? '20' : '';
            });
          });
          desktopDock.addEventListener('mouseleave', resetDock);
          desktopDock.addEventListener('blur', resetDock, true);
        }

        document.querySelectorAll('[data-scroll-top]').forEach(btn => {
          btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        });

        // Drawer
        const drawer = document.getElementById('contactDrawer');
        const openDrawer = () => {
          if (!drawer) return;
          drawer.classList.remove('hidden');
          requestAnimationFrame(() => drawer.classList.add('drawer-open'));
          document.body.style.overflow = 'hidden';
        };
        const closeDrawer = () => {
          if (!drawer) return;
          drawer.classList.remove('drawer-open');
          setTimeout(() => { drawer.classList.add('hidden'); document.body.style.overflow = ''; }, 320);
        };
        const fab = document.getElementById('floatingContactBtn');
        const closeDBtn = document.getElementById('closeDrawerBtn');
        if (fab) fab.addEventListener('click', openDrawer);
        if (closeDBtn) closeDBtn.addEventListener('click', closeDrawer);
        if (drawer) drawer.addEventListener('click', (e) => { if (e.target === drawer) closeDrawer(); });

        // Media thumbnails & lightbox
        const mainImg = document.getElementById('prodMainImg');
        const mainStage = document.getElementById('prodMainStage');
        if (mainStage && mainImg) {
          mainStage.addEventListener('click', () => openLb(mainImg.src, mainImg.dataset.caption || CURRENT_PRODUCT.name));
        }
        document.querySelectorAll('[data-prod-media]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (!mainImg) return;
            mainImg.src = btn.dataset.src;
            mainImg.alt = btn.dataset.label;
            mainImg.dataset.caption = CURRENT_PRODUCT.name + ' - ' + btn.dataset.label;
            document.querySelectorAll('[data-prod-media]').forEach(b => {
              const act = b === btn;
              b.classList.toggle('border-forest-800', act);
              b.classList.toggle('ring-1', act);
              b.classList.toggle('ring-forest-800/35', act);
              b.classList.toggle('border-stone-200', !act);
            });
          });
        });
        document.querySelectorAll('[data-open-prod-lb]').forEach(btn => {
          btn.addEventListener('click', () => openLb(btn.dataset.src, btn.dataset.label));
        });
        const closeLbBtn = document.getElementById('closeLightboxBtn');
        const lbEl = document.getElementById('productLightbox');
        if (closeLbBtn) closeLbBtn.addEventListener('click', closeLb);
        if (lbEl) lbEl.addEventListener('click', (e) => { if (e.target === lbEl) closeLb(); });

        // Order Now modal
        const orderModal = document.getElementById('orderProductModal');
        const orderForm = document.getElementById('orderProductForm');
        const orderUnit = document.getElementById('orderQtyUnit');
        const orderV = bindForm([
          { id: 'orderFullName', errId: 'orderFullNameErr', san: sanitizeName, val: valName },
          { id: 'orderQuantity', errId: 'orderQuantityErr', san: sanitizeDigits, val: valQty },
          { id: 'orderAddress', errId: 'orderAddressErr', countId: 'orderAddressCount', max: 300, val: valAddr }
        ], document.getElementById('orderFormError'));
        document.getElementById('openOrderModalBtn').addEventListener('click', () => {
          document.getElementById('orderProductField').value = CURRENT_PRODUCT.name + ' - ' + CURRENT_PRODUCT.pack;
          if (orderUnit) orderUnit.textContent = CURRENT_PRODUCT.unit;
          orderV.reset();
          orderModal.classList.remove('hidden');
          document.getElementById('orderFullName').focus();
        });
        const closeOrder = () => { orderModal.classList.add('hidden'); orderV.reset(); };
        document.getElementById('closeOrderModalBtn').addEventListener('click', closeOrder);
        orderModal.addEventListener('click', (e) => { if (e.target === orderModal) closeOrder(); });
        orderForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!orderV.check()) return;
          const msg = [
            'New Product Order Inquiry - Rhizoma Advance Biotech',
            'Product: ' + CURRENT_PRODUCT.name + ' - ' + CURRENT_PRODUCT.pack,
            'Name: ' + document.getElementById('orderFullName').value.trim(),
            'Quantity: ' + parseInt(document.getElementById('orderQuantity').value.trim(), 10) + ' ' + CURRENT_PRODUCT.unit,
            'Delivery Address: ' + document.getElementById('orderAddress').value.trim()
          ].join('\\n');
          window.open('https://wa.me/919000381005?text=' + encodeURIComponent(msg), '_blank', 'noopener,noreferrer');
          orderForm.reset();
          closeOrder();
          showToast('Opening your order request.');
        });

        // Inquire About Product modal
        const inqModal = document.getElementById('inquireProductModal');
        const inqForm = document.getElementById('inquireProductForm');
        const inqV = bindForm([
          { id: 'inqFullName', errId: 'inqFullNameErr', san: sanitizeName, val: valName },
          { id: 'inqCompany', errId: 'inqCompanyErr', val: valCompany },
          { id: 'inqCity', errId: 'inqCityErr', val: valLocation },
          { id: 'inqMessage', errId: 'inqMessageErr', countId: 'inqMessageCount', max: 600, val: valMsg }
        ], document.getElementById('inqFormError'));
        document.getElementById('openInquireModalBtn').addEventListener('click', () => {
          document.getElementById('inqProductField').value = CURRENT_PRODUCT.name + ' - ' + CURRENT_PRODUCT.pack;
          inqV.reset();
          inqModal.classList.remove('hidden');
          document.getElementById('inqFullName').focus();
        });
        const closeInq = () => { inqModal.classList.add('hidden'); inqV.reset(); };
        document.getElementById('closeInquireModalBtn').addEventListener('click', closeInq);
        inqModal.addEventListener('click', (e) => { if (e.target === inqModal) closeInq(); });
        inqForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!inqV.check()) return;
          const comp = document.getElementById('inqCompany').value.trim() || 'N/A';
          const msg = [
            'Product Inquiry - Rhizoma Advance Biotech',
            'Product: ' + CURRENT_PRODUCT.name + ' - ' + CURRENT_PRODUCT.pack,
            'Name: ' + document.getElementById('inqFullName').value.trim(),
            'Company: ' + comp,
            'Location: ' + document.getElementById('inqCity').value.trim(),
            'Message: ' + document.getElementById('inqMessage').value.trim()
          ].join('\\n');
          window.open('https://wa.me/919000381005?text=' + encodeURIComponent(msg), '_blank', 'noopener,noreferrer');
          inqForm.reset();
          closeInq();
          showToast('Opening your product inquiry.');
        });

        // Escape closes open modals/lightbox
        window.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') { closeLb(); closeOrder(); closeInq(); closeDrawer(); }
        });

        // Footer spotlight glow
        const footer = document.getElementById('siteFooter');
        if (footer) {
          footer.addEventListener('pointermove', (e) => {
            const r = footer.getBoundingClientRect();
            footer.style.setProperty('--mx', (e.clientX - r.left) + 'px');
            footer.style.setProperty('--my', (e.clientY - r.top) + 'px');
            footer.classList.add('is-hovered');
          }, { passive: true });
          footer.addEventListener('pointerleave', () => footer.classList.remove('is-hovered'));
        }
      });
    })();
  </script>
</body>
</html>`;

  const outDir = path.join(ROOT, 'products', slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), productPageHtml, 'utf8');
  sitemapEntries.push({ loc: canonicalUrl, priority: '0.85', changefreq: 'monthly' });
  console.log(`Generated: /products/${slug}/index.html`);
}

// Write updated sitemap.xml
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map(e => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(`Updated: sitemap.xml (${sitemapEntries.length} URLs)`);

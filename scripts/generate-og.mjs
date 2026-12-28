import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'assets', 'og');
fs.mkdirSync(OUT_DIR, { recursive: true });

const ITEMS = [
  { slug: 'geonex-soil-power',         img: 'assets/prod_bio_power.webp',           eyebrow: 'GEONEX ORGANIC SERIES',        title: 'Geonex Soil Power',        sub: 'Complete Granular Plant Food & Soil Revival',       pack: '25 KG BAG',      gold: true },
  { slug: 'geonex-bio-booster',        img: 'assets/prod_bio_booster.webp',         eyebrow: 'GEONEX LIQUID BIOFERTILIZER',  title: 'Geonex Bio Booster',       sub: 'Rapid Germination, Root Vigor & Yield Boost',       pack: '1 LTR BOTTLE',   gold: true },
  { slug: 'geonex-grow-gold',          img: 'assets/prod_grow_gold.webp',           eyebrow: 'GEONEX PREMIUM SERIES',        title: 'Geonex Grow Gold',         sub: 'Organic Carbon, Amino Acids & Yield Enhancer',      pack: '1 LTR BOTTLE',   gold: true },
  { slug: 'geonex-bio-potash-granules',img: 'assets/prod_bio_potash_bag.webp',      eyebrow: 'GEONEX POTASH MOBILIZER',      title: 'Geonex Bio Potash',        sub: 'Unlocks Fixed Soil Potash For Strong Crops',        pack: '25 KG BAG',      gold: true },
  { slug: 'geonex-bio-potash-liquid',  img: 'assets/prod_bio_potash_liq.webp',      eyebrow: 'GEONEX LIQUID POTASH',         title: 'Geonex Bio Potash Liquid', sub: 'High-Viability Drip & Foliar Potash Mobilizer',     pack: '1 LTR BOTTLE',   gold: true },
  { slug: 'geonex-mycorrhiza',         img: 'assets/prod_mycorrhiza.webp',          eyebrow: 'GEONEX ROOT SYMBIOSIS',        title: 'Geonex Mycorrhiza',        sub: 'Deep White Root Expansion & Drought Resilience',    pack: '1 KG POUCH',     gold: true },
  { slug: 'geonex-growth-promoter',    img: 'assets/prod_growth_promotor.webp',     eyebrow: 'GEONEX VIGOR ENHANCER',        title: 'Geonex Growth Promoter',   sub: 'Balanced Flowering, Fruit Set & Shoot Vigor',       pack: '500 ML BOTTLE',  gold: true },
  { slug: 'home-grow-stage-1',         img: 'assets/homegrow_stage1_granules.webp', eyebrow: 'HOME GROW  •  STAGE 01',       title: 'Home Grow Stage 1',        sub: '100% Chemical-Free Granular Soil Foundation',       pack: '1 KG POUCH',     gold: false },
  { slug: 'home-grow-stage-2',         img: 'assets/homegrow_stage2_liquid.webp',   eyebrow: 'HOME GROW  •  STAGE 02',       title: 'Home Grow Stage 2',        sub: 'Living Liquid Nutrition For Pots & Kitchen Gardens',pack: '250 ML BOTTLE',  gold: false },
  { slug: 'home-grow-stage-3',         img: 'assets/homegrow_stage3_stimulant.webp',eyebrow: 'HOME GROW  •  STAGE 03',       title: 'Home Grow Stage 3',        sub: 'Natural Growth Stimulant For Blooms & Harvests',    pack: '250 ML BOTTLE',  gold: false }
];

// Build reusable Rhizoma frosted logo badge once
const tmpBadge = '/tmp/rhizoma_og_badge.png';
const tmpLogo = '/tmp/rhizoma_og_logo.png';
const tmpPack = '/tmp/rhizoma_og_pack.png';
const tmpGlow = '/tmp/rhizoma_og_glow.png';

execFileSync('convert', [path.join(ROOT, 'assets/logo.webp'), '-trim', '+repage', '-resize', '172x94', tmpLogo]);
const logoDims = execFileSync('identify', ['-format', '%w %h', tmpLogo]).toString().trim().split(' ').map(Number);
const bw = logoDims[0] + 38;
const bh = logoDims[1] + 24;
execFileSync('convert', [
  '-size', `${bw + 2}x${bh + 2}`, 'xc:none',
  '-fill', 'rgba(255,255,255,0.95)', '-stroke', 'rgba(200,160,69,0.5)', '-strokewidth', '1.5',
  '-draw', `roundrectangle 1,1 ${bw},${bh} 18,18`,
  tmpBadge
]);
execFileSync('convert', [tmpBadge, tmpLogo, '-gravity', 'center', '-composite', tmpBadge]);

for (const item of ITEMS) {
  const accent = item.gold ? '#ebd296' : '#6ee7b7';
  const glowColor = item.gold ? 'rgba(235,210,150,0.28)' : 'rgba(52,211,153,0.26)';
  const outPath = path.join(OUT_DIR, `${item.slug}.jpg`);

  // Soft radial studio spotlight behind product
  execFileSync('convert', [
    '-size', '520x520', `radial-gradient:${glowColor}-none`,
    tmpGlow
  ]);

  // Scale packshot cleanly preserving aspect ratio
  execFileSync('convert', [
    path.join(ROOT, item.img),
    '-resize', '380x475',
    tmpPack
  ]);

  const tmpPill = '/tmp/rhizoma_og_pill.png';
  const pillW = Math.max(176, item.pack.length * 13 + 44);
  execFileSync('convert', [
    '-size', `${pillW}x44`, 'xc:none',
    '-fill', item.gold ? 'rgba(235,210,150,0.18)' : 'rgba(52,211,153,0.18)',
    '-stroke', item.gold ? 'rgba(235,210,150,0.65)' : 'rgba(110,231,183,0.65)', '-strokewidth', '1.5',
    '-draw', `roundrectangle 1,1 ${pillW - 2},42 21,21`,
    '-stroke', 'none',
    '-gravity', 'Center',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '16', '-fill', accent,
    '-annotate', '+0+0', item.pack,
    tmpPill
  ]);

  execFileSync('convert', [
    '-size', '1200x630',
    item.gold ? 'gradient:#123322-#06130c' : 'gradient:#133827-#06150d',
    // Subtle corner gold/emerald line frame
    '-fill', 'none', '-stroke', item.gold ? 'rgba(235,210,150,0.22)' : 'rgba(110,231,183,0.25)', '-strokewidth', '2',
    '-draw', 'roundrectangle 22,22 1178,608 26,26',
    // Soft floor glow
    '-fill', item.gold ? 'rgba(235,210,150,0.10)' : 'rgba(52,211,153,0.10)', '-stroke', 'none',
    '-draw', 'ellipse 910,548 165,24 0,360',
    // Radial glow behind packshot
    tmpGlow, '-gravity', 'NorthWest', '-geometry', '+650+55', '-composite',
    // Crisp packshot on right
    tmpPack, '-gravity', 'Center', '-geometry', '+310+10', '-composite',
    // Brand logo badge top-left
    tmpBadge, '-gravity', 'NorthWest', '-geometry', '+62+56', '-composite',
    // Pack pill composite (pixel-perfect centered text)
    tmpPill, '-gravity', 'NorthWest', '-geometry', '+66+406', '-composite',
    // Eyebrow
    '-gravity', 'NorthWest',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '18', '-fill', accent,
    '-annotate', '+66+238', item.eyebrow,
    // Title
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '46', '-fill', '#ffffff',
    '-annotate', '+64+274', item.title,
    // Subtitle
    '-font', 'DejaVu-Sans', '-pointsize', '22', '-fill', 'rgba(255,255,255,0.82)',
    '-annotate', '+66+346', item.sub,
    // Domain footer
    '-font', 'DejaVu-Sans', '-pointsize', '18', '-fill', 'rgba(255,255,255,0.58)',
    '-annotate', '+66+548', 'www.rhizomaab.com  •  Junagadh, Gujarat, India',
    '-quality', '90', '-strip',
    outPath
  ]);
  if (fs.existsSync(tmpPill)) fs.unlinkSync(tmpPill);
  console.log('Generated:', path.relative(ROOT, outPath));
}

[tmpBadge, tmpLogo, tmpPack, tmpGlow].forEach((f) => {
  if (fs.existsSync(f)) fs.unlinkSync(f);
});

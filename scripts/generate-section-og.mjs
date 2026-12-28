import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'assets', 'og');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Reusable frosted Rhizoma logo badge in top-left (same visual style as homepage & product OG cards)
const tmpLogo = '/tmp/sec_og_logo.png';
const tmpBadge = '/tmp/sec_og_badge.png';
execFileSync('convert', [path.join(ROOT, 'assets/logo.webp'), '-trim', '+repage', '-resize', '172x94', tmpLogo]);
const [lw, lh] = execFileSync('identify', ['-format', '%w %h', tmpLogo]).toString().trim().split(' ').map(Number);
const bw = lw + 38;
const bh = lh + 24;
execFileSync('convert', [
  '-size', `${bw + 2}x${bh + 2}`, 'xc:none',
  '-fill', 'rgba(255,255,255,0.95)',
  '-stroke', 'rgba(200,160,69,0.5)', '-strokewidth', '1.5',
  '-draw', `roundrectangle 1,1 ${bw},${bh} 18,18`,
  tmpBadge
]);
execFileSync('convert', [tmpBadge, tmpLogo, '-gravity', 'center', '-composite', tmpBadge]);

// Dark left-to-right readability scrim (keeps right-side photography bright & rich)
const tmpScrim = '/tmp/sec_og_scrim.png';
execFileSync('convert', [
  '-size', '630x1200',
  'gradient:rgba(5,22,14,0.90)-rgba(5,22,14,0.18)',
  '-rotate', '-90',
  tmpScrim
]);

function makePhotoCard({ slug, bgImg, eyebrow, title, sub }) {
  const outPath = path.join(OUT_DIR, `${slug}.jpg`);
  const tmpBg = `/tmp/sec_bg_${slug}.png`;
  execFileSync('convert', [
    path.join(ROOT, bgImg),
    '-resize', '1200x630^',
    '-gravity', 'Center',
    '-extent', '1200x630',
    tmpBg
  ]);
  execFileSync('convert', [
    tmpBg,
    tmpScrim, '-composite',
    // Subtle gold frame accent
    '-fill', 'none', '-stroke', 'rgba(235,210,150,0.28)', '-strokewidth', '2',
    '-draw', 'roundrectangle 22,22 1178,608 24,24',
    // Rhizoma frosted logo top-left
    tmpBadge, '-gravity', 'NorthWest', '-geometry', '+58+50', '-composite',
    // Copy stack
    '-gravity', 'NorthWest',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '18', '-fill', '#ebd296',
    '-annotate', '+62+250', eyebrow,
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '52', '-fill', '#ffffff',
    '-annotate', '+60+286', title,
    '-font', 'DejaVu-Sans', '-pointsize', '23', '-fill', 'rgba(255,255,255,0.88)',
    '-annotate', '+62+370', sub,
    // Domain footer pill
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '17', '-fill', 'rgba(235,210,150,0.9)',
    '-annotate', '+62+548', 'www.rhizomaab.com  •  Junagadh, Gujarat, India',
    '-quality', '90', '-strip',
    outPath
  ]);
  if (fs.existsSync(tmpBg)) fs.unlinkSync(tmpBg);
  console.log('Generated:', path.relative(ROOT, outPath));
}

// 4 photography-based menu OG cards
makePhotoCard({
  slug: 'science',
  bgImg: 'assets/biotech_lab.webp',
  eyebrow: 'OUR SCIENCE  •  US-PATENTED TECH',
  title: 'Resilient Soil Science',
  sub: '5 NCBI GenBank strains engineered for 5°C–50°C & pH 4.5–9.0'
});

makePhotoCard({
  slug: 'field-results',
  bgImg: 'assets/indian_farmers_field.webp',
  eyebrow: 'FIELD RESULTS  •  7 STATES & 25+ CROPS',
  title: 'Proven In Indian Fields',
  sub: 'Multi-climate crop performance across cotton, potato, apple & more'
});

makePhotoCard({
  slug: 'about',
  bgImg: 'assets/brand_film_poster.jpg',
  eyebrow: 'ABOUT RHIZOMA ADVANCE BIOTECH',
  title: 'Science In Our Roots',
  sub: 'Leadership, vision & sustainable agriculture from Gujarat to the world'
});

makePhotoCard({
  slug: 'contact',
  bgImg: 'assets/contact/contact_email_bg.jpg',
  eyebrow: 'CONTACT US  •  BUSINESS & SUPPORT',
  title: 'Partner With Rhizoma',
  sub: 'Dealership, bulk supply, custom R&D & export inquiries'
});

// Solutions menu card: lush emerald studio backdrop showcasing both Geonex & Home Grow packshots
{
  const outPath = path.join(OUT_DIR, 'solutions.jpg');
  const p1 = '/tmp/sol_p1.png';
  const p2 = '/tmp/sol_p2.png';
  const p3 = '/tmp/sol_p3.png';
  const p4 = '/tmp/sol_p4.png';
  const glow = '/tmp/sol_glow.png';

  execFileSync('convert', ['-size', '620x620', 'radial-gradient:rgba(235,210,150,0.28)-none', glow]);
  execFileSync('convert', [path.join(ROOT, 'assets/prod_grow_gold.webp'), '-resize', '150x255', p1]);
  execFileSync('convert', [path.join(ROOT, 'assets/prod_bio_power.webp'), '-resize', '248x344', p2]);
  execFileSync('convert', [path.join(ROOT, 'assets/prod_bio_booster.webp'), '-resize', '150x255', p3]);
  execFileSync('convert', [path.join(ROOT, 'assets/homegrow_stage1_granules.webp'), '-resize', '145x218', p4]);

  execFileSync('convert', [
    '-size', '1200x630', 'gradient:#123322-#06130c',
    '-fill', 'none', '-stroke', 'rgba(235,210,150,0.26)', '-strokewidth', '2',
    '-draw', 'roundrectangle 22,22 1178,608 24,24',
    '-fill', 'rgba(235,210,150,0.10)', '-stroke', 'none',
    '-draw', 'ellipse 910,512 225,26 0,360',
    glow, '-gravity', 'NorthWest', '-geometry', '+615+25', '-composite',
    // Layered packshot family on right with clear margin from headline
    p1, '-gravity', 'NorthWest', '-geometry', '+688+238', '-composite',
    p3, '-gravity', 'NorthWest', '-geometry', '+968+238', '-composite',
    p4, '-gravity', 'NorthWest', '-geometry', '+1028+285', '-composite',
    p2, '-gravity', 'NorthWest', '-geometry', '+786+148', '-composite',
    // Logo top-left
    tmpBadge, '-gravity', 'NorthWest', '-geometry', '+58+50', '-composite',
    // Copy stack
    '-gravity', 'NorthWest',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '18', '-fill', '#ebd296',
    '-annotate', '+62+222', 'SOLUTIONS  •  10 FORMULATIONS',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '52', '-fill', '#ffffff',
    '-annotate', '+60+260', 'Geonex &',
    '-annotate', '+60+318', 'Home Grow',
    '-font', 'DejaVu-Sans', '-pointsize', '21', '-fill', 'rgba(255,255,255,0.85)',
    '-annotate', '+62+396', 'Commercial agriculture nutrition &',
    '-annotate', '+62+426', 'chemical-free urban gardening kits',
    '-font', 'DejaVu-Sans-Bold', '-pointsize', '17', '-fill', 'rgba(235,210,150,0.9)',
    '-annotate', '+62+548', 'www.rhizomaab.com  •  Junagadh, Gujarat, India',
    '-quality', '90', '-strip',
    outPath
  ]);
  [p1, p2, p3, p4, glow].forEach((f) => { if (fs.existsSync(f)) fs.unlinkSync(f); });
  console.log('Generated:', path.relative(ROOT, outPath));
}

[tmpLogo, tmpBadge, tmpScrim].forEach((f) => { if (fs.existsSync(f)) fs.unlinkSync(f); });

// Generates 1200x630 social/OG images for every blog post plus a default
// site image, and optimizes the oversized profile photo in place.
// Runs automatically before `npm run build` (prebuild). Uses sharp (already
// a project dependency) to render SVG cards to JPEG.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const posts = JSON.parse(readFileSync(join(root, 'src/data/blog.json'), 'utf8'));
const outDir = join(root, 'public/images/og');
mkdirSync(outDir, { recursive: true });

const W = 1200, H = 630;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; }
    else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function cardSvg({ kicker, titleLines, footerName, footerUrl }) {
  const startY = 250;
  const title = titleLines.map((l, i) =>
    `<text x="84" y="${startY + i * 62}" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="47" font-weight="bold" fill="#f1f5f9">${esc(l)}</text>`).join('');
  return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#0a0e17"/>
  <rect x="0" y="0" width="10" height="${H}" fill="#00ff41"/>
  <rect x="84" y="120" width="${kicker.length * 17 + 64}" height="44" rx="22" fill="none" stroke="#00ff41" stroke-width="2"/>
  <text x="${84 + (kicker.length * 17 + 64) / 2}" y="150" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="21" letter-spacing="3" fill="#00ff41">${esc(kicker.toUpperCase())}</text>
  ${title}
  <text x="84" y="560" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="24" fill="#94a3b8">${esc(footerName)}</text>
  <text x="1116" y="560" text-anchor="end" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="24" fill="#00d4ff">${esc(footerUrl)}</text>
</svg>`;
}

// 1. Optimize profile.jpg in place (it ships as a 548 KB mislabelled PNG).
const profilePath = join(root, 'public/images/profile.jpg');
const pMeta = await sharp(profilePath).metadata();
if (pMeta.width > 900) {
  const buf = await sharp(profilePath).resize({ width: 800 }).jpeg({ quality: 82 }).toBuffer();
  writeFileSync(profilePath, buf);
  console.log(`profile.jpg: ${pMeta.width}px PNG -> 800px JPEG (${(buf.length / 1024).toFixed(0)} KB)`);
}

// 2. Per-post OG cards.
for (const post of posts) {
  const svg = cardSvg({
    kicker: post.category,
    titleLines: wrap(post.title, 38),
    footerName: 'M Hasan',
    footerUrl: 'hasanofmars.github.io/blog',
  });
  const out = join(outDir, `${post.slug}.jpg`);
  await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toFile(out);
}
console.log(`og: wrote ${posts.length} post images to public/images/og/`);

// 3. Default OG image: photo right, name/title left.
const photoBuf = await sharp(profilePath).resize({ width: 470, height: H }).jpeg({ quality: 85 }).toBuffer();
const defaultSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#0a0e17" stop-opacity="1"/>
    <stop offset="1" stop-color="#0a0e17" stop-opacity="0"/>
  </linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#0a0e17"/>
  <rect x="0" y="0" width="10" height="${H}" fill="#00ff41"/>
  <text x="84" y="215" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="68" font-weight="bold" fill="#f1f5f9">M Hasan</text>
  <text x="84" y="283" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="34" font-weight="bold" fill="#00ff41">Full Stack Developer &amp;</text>
  <text x="84" y="328" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="34" font-weight="bold" fill="#00ff41">Cybersecurity Expert</text>
  <text x="84" y="392" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="25" fill="#94a3b8">Secure web apps · Linux · Penetration testing</text>
  <text x="84" y="560" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="24" fill="#00d4ff">hasanofmars.github.io</text>
  <rect x="640" y="0" width="180" height="${H}" fill="url(#fade)"/>
</svg>`;
await sharp(Buffer.from(defaultSvg))
  .composite([{ input: photoBuf, left: W - 470, top: 0 }])
  .jpeg({ quality: 85 })
  .toFile(join(outDir, '..', 'og-default.jpg'));
console.log('og: wrote public/images/og-default.jpg');

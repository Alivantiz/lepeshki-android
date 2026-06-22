/*
 * generate-icons.mjs
 *
 * Рисует исходные изображения для @capacitor/assets:
 *   assets/icon-only.png        (1024) — лепёшка на тёмном фоне (legacy-иконка)
 *   assets/icon-foreground.png  (1024) — лепёшка с прозрачным фоном (adaptive)
 *   assets/icon-background.png  (1024) — сплошной тёмный фон (adaptive)
 *   assets/splash.png           (2732) — экран загрузки (светлая/тёмная — одинаково тёмные)
 *   assets/splash-dark.png      (2732)
 *
 * Затем запустите:  npx @capacitor/assets generate --android
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(__dirname, '..', 'assets');
fs.mkdirSync(ASSETS, { recursive: true });

const BG = '#0f1117';      // тёмный фон приложения
const RIM = '#a96416';     // тёмный кант лепёшки

// Лепёшка с традиционным штампом (чекич) — масштабируется параметром r.
function bread(cx, cy, r) {
  const inner = r * 0.5;
  let dots = '';

  // кольцо точек по краю штампа
  const ringCount = 16;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2;
    const rr = inner * 0.74;
    const dx = cx + Math.cos(a) * rr;
    const dy = cy + Math.sin(a) * rr;
    dots += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${(r * 0.022).toFixed(1)}" fill="${RIM}" opacity="0.8"/>`;
  }
  // внутреннее кольцо точек
  const ringCount2 = 8;
  for (let i = 0; i < ringCount2; i++) {
    const a = (i / ringCount2) * Math.PI * 2 + Math.PI / 8;
    const rr = inner * 0.4;
    const dx = cx + Math.cos(a) * rr;
    const dy = cy + Math.sin(a) * rr;
    dots += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${(r * 0.018).toFixed(1)}" fill="${RIM}" opacity="0.85"/>`;
  }
  // центральная точка
  dots += `<circle cx="${cx}" cy="${cy}" r="${(r * 0.03).toFixed(1)}" fill="${RIM}"/>`;

  return `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#bread)" stroke="${RIM}" stroke-width="${r * 0.03}"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.96}" fill="none" stroke="#f6c878" stroke-width="${r * 0.018}" opacity="0.55"/>
    <circle cx="${cx}" cy="${cy}" r="${inner}" fill="#d98f2c"/>
    <circle cx="${cx}" cy="${cy}" r="${inner}" fill="none" stroke="${RIM}" stroke-width="${r * 0.025}"/>
    ${dots}
  `;
}

function gradient() {
  return `
    <radialGradient id="bread" cx="50%" cy="42%" r="62%">
      <stop offset="0%" stop-color="#f3b65a"/>
      <stop offset="68%" stop-color="#e8a13a"/>
      <stop offset="100%" stop-color="#c97e26"/>
    </radialGradient>`;
}

function svgIcon({ size, bg, r }) {
  const c = size / 2;
  const bgRect = bg
    ? `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${BG}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>${gradient()}</defs>
    ${bgRect}
    ${bread(c, c, r)}
  </svg>`;
}

function svgSolid(size, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="${color}"/></svg>`;
}

function svgSplash(size) {
  const c = size / 2;
  const r = size * 0.13;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>${gradient()}</defs>
    <rect width="${size}" height="${size}" fill="${BG}"/>
    ${bread(c, c - size * 0.04, r)}
    <text x="${c}" y="${c + size * 0.16}" font-family="sans-serif" font-size="${size * 0.05}"
          font-weight="700" fill="#e8a13a" text-anchor="middle">Лепёшки</text>
  </svg>`;
}

async function png(svg, file) {
  await sharp(Buffer.from(svg)).png().toFile(path.join(ASSETS, file));
  console.log('  ✓', file);
}

async function main() {
  console.log('[icons] Генерация исходников в assets/');
  // adaptive foreground: лепёшка в безопасной зоне (~60% диаметра)
  await png(svgIcon({ size: 1024, bg: false, r: 300 }), 'icon-foreground.png');
  await png(svgSolid(1024, BG), 'icon-background.png');
  // legacy / полная иконка
  await png(svgIcon({ size: 1024, bg: true, r: 330 }), 'icon-only.png');
  // splash
  await png(svgSplash(2732), 'splash.png');
  await png(svgSplash(2732), 'splash-dark.png');
  console.log('[icons] Готово. Дальше: npx @capacitor/assets generate --android');
}

main();

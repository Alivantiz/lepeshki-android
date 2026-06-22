/*
 * prepare-www.mjs
 *
 * Готовит каталог www/ для Capacitor БЕЗ изменения оригинального проекта.
 *
 * Шаги:
 *   1. Находит исходники оригинального проекта (Alivantiz/tracker):
 *        - переменная окружения TRACKER_SRC, или
 *        - соседняя папка ../tracker, или
 *        - клонирует репозиторий в .tracker-src/
 *   2. Собирает его (npm install + npm run build) -> dist/
 *   3. Копирует dist/ в ./www (оригинал не трогается — работаем с копией)
 *   4. Внедряет биометрический шлюз в КОПИЮ www/index.html:
 *        - убирает авто-загрузку bundle приложения
 *        - добавляет gate/bio-gate.js, передавая ему путь к bundle
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const GATE_SRC = path.join(ROOT, 'gate', 'bio-gate.js');
const REPO_URL = 'https://github.com/Alivantiz/tracker.git';

function log(msg) { console.log(`[prepare-www] ${msg}`); }
function run(cmd, cwd) {
  log(`$ ${cmd}  (cwd: ${cwd})`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// 1. Найти исходники оригинального проекта -------------------------------------
function resolveTrackerSrc() {
  if (process.env.TRACKER_SRC && fs.existsSync(process.env.TRACKER_SRC)) {
    log(`Использую TRACKER_SRC: ${process.env.TRACKER_SRC}`);
    return path.resolve(process.env.TRACKER_SRC);
  }
  const sibling = path.resolve(ROOT, '..', 'tracker');
  if (fs.existsSync(path.join(sibling, 'package.json'))) {
    log(`Использую соседнюю папку: ${sibling}`);
    return sibling;
  }
  const cloned = path.join(ROOT, '.tracker-src');
  if (!fs.existsSync(path.join(cloned, 'package.json'))) {
    rmrf(cloned);
    log(`Клонирую оригинальный проект: ${REPO_URL}`);
    run(`git clone --depth 1 ${REPO_URL} "${cloned}"`, ROOT);
  } else {
    log(`Использую ранее клонированный: ${cloned}`);
  }
  return cloned;
}

// 2-3. Собрать и скопировать ---------------------------------------------------
function buildTracker(srcDir) {
  const hasLock = fs.existsSync(path.join(srcDir, 'package-lock.json'));
  run(hasLock ? 'npm ci' : 'npm install', srcDir);
  run('npm run build', srcDir);
  const dist = path.join(srcDir, 'dist');
  if (!fs.existsSync(dist)) throw new Error(`Сборка не создала dist/: ${dist}`);
  return dist;
}

// 4. Внедрить биометрический шлюз ---------------------------------------------
function injectGate() {
  const indexPath = path.join(WWW, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  // Найти главный module-скрипт приложения (Vite: <script type="module" ... src="...">)
  const re = /<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/i;
  const m = html.match(re);
  if (!m) {
    throw new Error('Не найден <script type="module" src="..."> в index.html — структура сборки изменилась.');
  }
  const appSrc = m[1];
  log(`Bundle приложения: ${appSrc}`);

  // Убрать авто-загрузку bundle
  html = html.replace(re, '');

  // Скопировать сам шлюз в www/
  fs.copyFileSync(GATE_SRC, path.join(WWW, 'bio-gate.js'));

  // Подключить шлюз перед </body>, передав путь к bundle
  const tag = `<script src="bio-gate.js" data-app-src="${appSrc}"></script>`;
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `  ${tag}\n  </body>`);
  } else {
    html += `\n${tag}\n`;
  }

  fs.writeFileSync(indexPath, html, 'utf8');
  log('Биометрический шлюз внедрён в www/index.html');
}

// --- main --------------------------------------------------------------------
function main() {
  const srcDir = resolveTrackerSrc();
  const dist = buildTracker(srcDir);

  log(`Очищаю ${WWW}`);
  rmrf(WWW);
  copyDir(dist, WWW);
  log(`Скопировано: dist -> www`);

  injectGate();
  log('Готово. www/ собран и готов для Capacitor.');
}

main();

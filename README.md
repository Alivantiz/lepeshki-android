# Лепёшки — Android (APK)

Нативное Android-приложение для веб-проекта **[Alivantiz/tracker](https://github.com/Alivantiz/tracker)**,
собранное через [Capacitor](https://capacitorjs.com/).

**Оригинальный проект не изменяется.** Эта папка — отдельная обёртка: она собирает
веб-приложение, упаковывает его в APK и заменяет вход по паролю на **Face ID / Touch ID /
отпечаток пальца**.

---

## Вход (с декабря 2026)

В трекере теперь у каждого свой логин и пароль (владелец и развозчики), данные защищены в Supabase.
Биометрия осталась замком перед приложением; логин и пароль вводятся один раз — дальше сессия сохраняется.
Флаг `bt_auth`, который ставит шлюз, новой версией трекера не используется и ни на что не влияет.

## Как работает биометрия

Вместо ввода пароля при запуске приложение показывает системный биометрический запрос:

1. При старте оригинальный bundle приложения **не загружается сразу**.
2. Показывается экран блокировки и вызывается Face ID / отпечаток
   (плагин `capacitor-native-biometric`).
3. При успехе ставится флаг авторизации (`sessionStorage['bt_auth'] = '1'` — тот же
   ключ, что использует `App.jsx`), после чего загружается приложение — экран пароля
   **не появляется**.
4. Если биометрии на устройстве нет (или приложение открыто в обычном браузере) —
   загружается штатный экран с паролем. Пользователь не может оказаться заблокирован.

Вся эта логика живёт в [`gate/bio-gate.js`](gate/bio-gate.js) и внедряется скриптом
[`scripts/prepare-www.mjs`](scripts/prepare-www.mjs) в **копию** сборки (`www/`).
Исходники оригинального проекта при этом не правятся.

---

## Сборка APK в облаке (GitHub Actions) — рекомендуется

Локально ничего ставить не нужно.

1. Создайте новый репозиторий на GitHub (например `lepeshki-android`) и запушьте туда
   содержимое этой папки:

   ```bash
   cd tracker-android
   git init
   git add .
   git commit -m "Android wrapper for Лепёшки"
   git branch -M main
   git remote add origin https://github.com/<ВАШ_ЛОГИН>/lepeshki-android.git
   git push -u origin main
   ```

2. (Необязательно) Добавьте секреты в **Settings → Secrets and variables → Actions**,
   чтобы ключи попали в сборку:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_PASSWORD`

3. Откройте вкладку **Actions → Build Android APK → Run workflow**
   (или просто запушьте в `main` — сборка стартует автоматически).

4. После завершения скачайте артефакт **`lepeshki-apk`** — внутри `lepeshki.apk`.

5. Перекиньте `lepeshki.apk` на телефон и установите
   (включите «Установка из неизвестных источников»).

---

## Сборка APK локально (если поставите тулчейн)

Требуется: **Node 18+**, **JDK 17**, **Android SDK** (compileSdk 34), переменная
`ANDROID_HOME`.

```bash
cd tracker-android
npm install
npm run build:apk        # Windows (gradlew.bat)
# или
npm run build:apk:unix   # macOS / Linux
```

Готовый файл: `android/app/build/outputs/apk/debug/app-debug.apk`.

Ключи Supabase можно задать перед сборкой через переменные окружения
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_APP_PASSWORD`).

---

## Где брать исходники оригинального проекта

`scripts/prepare-www.mjs` ищет их в таком порядке:

1. переменная окружения `TRACKER_SRC` (путь к папке проекта);
2. соседняя папка `../tracker`;
3. если не найдено — клонирует `https://github.com/Alivantiz/tracker`.

---

## Структура

```
tracker-android/
├── .github/workflows/build-apk.yml   # облачная сборка APK
├── android/                          # нативный проект (Capacitor), биометр. разрешения
├── gate/bio-gate.js                  # биометрический шлюз (внедряется в www)
├── scripts/prepare-www.mjs           # сборка оригинала + внедрение шлюза
├── capacitor.config.json             # appId, имя «Лепёшки», webDir=www
├── package.json
└── www/                              # генерируется (в git не входит)
```

## Иконка / название

- Имя приложения: **Лепёшки** (`capacitor.config.json` → `app_name`).
- Для своей иконки положите `icon.png` (1024×1024) и используйте
  [`@capacitor/assets`](https://github.com/ionic-team/capacitor-assets):
  `npx @capacitor/assets generate --android`.
- 2026-12-11: пересборка под новый дизайн трекера (d01c624)
- 2026-12-26: пересборка: сдача денег, напоминания, копии (a9281dc)

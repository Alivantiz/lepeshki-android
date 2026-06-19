/*
 * Биометрический шлюз для приложения «Лепёшки».
 *
 * Этот файл НЕ часть оригинального проекта Alivantiz/tracker.
 * Он внедряется в СГЕНЕРИРОВАННУЮ копию сборки (www/index.html) скриптом
 * scripts/prepare-www.mjs. Исходный код проекта при этом не меняется.
 *
 * Логика:
 *   1. Оригинальный bundle приложения НЕ загружается автоматически
 *      (prepare-www убирает <script type="module" src="/assets/...">
 *       и подставляет этот файл, передавая путь к bundle через data-app-src).
 *   2. Показываем полноэкранный экран блокировки.
 *   3. Запрашиваем Face ID / Touch ID / отпечаток через capacitor-native-biometric.
 *   4. При успехе ставим sessionStorage['bt_auth']='1' (тот же ключ, что в App.jsx)
 *      и затем подгружаем bundle — React видит, что пользователь уже авторизован,
 *      и НЕ показывает экран ввода пароля.
 *   5. Если биометрия недоступна на устройстве или вне нативной среды —
 *      просто грузим приложение как есть (останется штатный вход по паролю,
 *      пользователь никогда не окажется заблокирован).
 */
(function () {
  var APP_SRC = (document.currentScript && document.currentScript.getAttribute('data-app-src')) || null;
  var AUTH_KEY = 'bt_auth';
  var loaded = false;

  function boot(msg) {
    try { (window.__bootlog || (window.__bootlog = [])).push('[gate] ' + msg); } catch (e) {}
  }
  boot('script running, app-src=' + APP_SRC);

  // ---------- загрузка оригинального приложения ----------
  function loadApp() {
    if (loaded || !APP_SRC) return;
    loaded = true;
    var s = document.createElement('script');
    s.type = 'module';
    s.src = APP_SRC;
    document.body.appendChild(s);
  }

  function unlockAndLoad() {
    try { sessionStorage.setItem(AUTH_KEY, '1'); } catch (e) {}
    removeOverlay();
    loadApp();
  }

  // ---------- экран блокировки ----------
  var overlay, statusEl, btn, pwBtn;

  function buildOverlay() {
    overlay = document.createElement('div');
    overlay.id = 'bio-gate';
    overlay.style.cssText = [
      'position:fixed', 'top:0', 'left:0', 'right:0', 'bottom:0',
      'width:100%', 'height:100%', 'z-index:99999',
      'background:#0f1117', 'color:#e7e9ee',
      "font-family:Manrope, system-ui, -apple-system, sans-serif",
      'display:flex', 'flex-direction:column',
      'align-items:center', 'justify-content:center',
      'gap:22px', 'padding:32px', 'text-align:center'
    ].join(';');

    var emoji = document.createElement('div');
    emoji.textContent = '🫓';
    emoji.style.cssText = 'font-size:58px';

    var title = document.createElement('div');
    title.textContent = 'Лепёшки';
    title.style.cssText = 'font-size:24px;font-weight:800;color:#e8a13a';

    var face = document.createElement('div');
    face.textContent = '🔒';
    face.style.cssText = 'font-size:40px;opacity:.85';

    statusEl = document.createElement('div');
    statusEl.textContent = 'Подтвердите вход';
    statusEl.style.cssText = 'font-size:15px;opacity:.75;min-height:20px';

    btn = document.createElement('button');
    btn.textContent = 'Войти';
    btn.style.cssText = [
      'display:none', 'margin-top:4px', 'padding:13px 28px',
      'font-size:16px', 'font-weight:700', 'border:none', 'border-radius:14px',
      'background:#e8a13a', 'color:#0f1117', 'cursor:pointer'
    ].join(';');
    btn.onclick = runBiometric;

    pwBtn = document.createElement('button');
    pwBtn.textContent = 'Войти по паролю';
    pwBtn.style.cssText = [
      'display:none', 'padding:10px 18px', 'font-size:13px',
      'border:1px solid #2a2f3a', 'border-radius:12px',
      'background:transparent', 'color:#9aa1ad', 'cursor:pointer'
    ].join(';');
    pwBtn.onclick = function () { removeOverlay(); loadApp(); };

    overlay.appendChild(emoji);
    overlay.appendChild(title);
    overlay.appendChild(face);
    overlay.appendChild(statusEl);
    overlay.appendChild(btn);
    overlay.appendChild(pwBtn);
    document.body.appendChild(overlay);
  }

  function removeOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  function setStatus(text, isError) {
    if (statusEl) {
      statusEl.textContent = text;
      statusEl.style.color = isError ? '#e5484d' : '#9aa1ad';
    }
  }

  function showRetry() {
    if (btn) btn.style.display = 'inline-block';
    if (pwBtn) pwBtn.style.display = 'inline-block';
  }

  function hideRetry() {
    if (btn) btn.style.display = 'none';
    if (pwBtn) pwBtn.style.display = 'none';
  }

  // ---------- ожидание нативного моста Capacitor ----------
  function waitForCapacitor(timeoutMs) {
    return new Promise(function (resolve) {
      var start = Date.now();
      (function poll() {
        var cap = window.Capacitor;
        var native = cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform();
        var plugin = cap && cap.Plugins && cap.Plugins.NativeBiometric;
        if (native && plugin) return resolve(plugin);
        if (Date.now() - start > timeoutMs) return resolve(null);
        setTimeout(poll, 60);
      })();
    });
  }

  // ---------- биометрия ----------
  function runBiometric() {
    hideRetry();
    setStatus('Подтвердите вход');

    waitForCapacitor(5000).then(function (NativeBiometric) {
      var cap = window.Capacitor;
      var isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
      boot('native=' + isNative + ' plugin=' + (!!NativeBiometric));

      if (!NativeBiometric) {
        // Нативная среда есть, но плагин не зарегистрирован — даём войти по паролю.
        if (isNative) {
          setStatus('Биометрия недоступна', true);
          showRetry();
          return;
        }
        // Обычный браузер — грузим приложение как обычно.
        removeOverlay();
        loadApp();
        return;
      }

      NativeBiometric.isAvailable({ useFallback: true })
        .then(function (result) {
          // На устройстве нет биометрии — отдаём штатный экран пароля.
          if (!result || !result.isAvailable) {
            removeOverlay();
            loadApp();
            return null;
          }
          return NativeBiometric.verifyIdentity({
            reason: 'Вход в «Лепёшки»',
            title: 'Лепёшки',
            subtitle: 'Подтвердите личность',
            description: 'Используйте Face ID / отпечаток для входа',
            useFallback: true,
            negativeButtonText: 'Отмена'
          }).then(function () {
            unlockAndLoad();
          });
        })
        .catch(function () {
          // Отмена или неуспех — даём повторить либо войти по паролю.
          setStatus('Не удалось подтвердить', true);
          showRetry();
        });
    });
  }

  // ---------- старт ----------
  function start() {
    buildOverlay();
    runBiometric();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

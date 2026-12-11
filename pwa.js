/* Math Wiz Aya — PWA bootstrap: service worker + install affordance (Android + iOS) */
(function () {
  'use strict';

  var isStandalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* SW is a bonus, never break the page */ });
    });
  }

  if (isStandalone) return; /* already installed and running as an app */

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|OPiOS|Android/.test(ua);
  var deferredPrompt = null;
  var HINT_KEY = 'mwa_ios_hint_hidden';

  var css = ''
    + '.pwa-btn{position:fixed;bottom:18px;inset-inline-start:18px;z-index:92;display:none;align-items:center;gap:8px;'
    + 'padding:12px 18px;border:none;border-radius:999px;background:#2b1a7a;color:#fff;font:700 15px/1 "Noto Sans Arabic",system-ui,Arial,sans-serif;'
    + 'box-shadow:0 10px 26px rgba(43,26,122,.35);cursor:pointer}'
    + '.pwa-btn.show{display:inline-flex}'
    + '.pwa-btn:hover,.pwa-btn:focus-visible{transform:translateY(-2px)}'
    + '.pwa-btn svg{width:18px;height:18px;fill:none;stroke:#ffd54a;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.pwa-hint{position:fixed;bottom:0;left:0;right:0;z-index:93;display:none;align-items:flex-start;gap:12px;'
    + 'padding:14px 16px 18px;background:#2b1a7a;color:#fff;box-shadow:0 -10px 30px rgba(43,26,122,.35);'
    + 'font:600 14px/1.6 "Noto Sans Arabic",system-ui,Arial,sans-serif;direction:rtl;text-align:right}'
    + '.pwa-hint.show{display:flex}'
    + '.pwa-hint .ic{flex:none;width:34px;height:34px;border-radius:10px;background:#ffd54a;color:#2b1a7a;display:flex;align-items:center;justify-content:center;font-size:18px}'
    + '.pwa-hint p{margin:0;flex:1}'
    + '.pwa-hint b{color:#ffd54a}'
    + '.pwa-hint button{flex:none;background:transparent;border:2px solid rgba(255,255,255,.6);color:#fff;border-radius:999px;'
    + 'font:700 13px/1 inherit;padding:8px 14px;cursor:pointer}'
    + '@media(max-width:800px){.pwa-btn{bottom:14px;inset-inline-start:14px;padding:11px 16px;font-size:14px}}';

  function addStyle() {
    var s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
  }

  function makeButton() {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pwa-btn';
    b.setAttribute('aria-label', 'ثبّت تطبيق ميس آية');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11"/><path d="m7.5 10 4.5 4.5L16.5 10"/><path d="M4 19.5h16"/></svg><span>ثبّت التطبيق</span>';
    b.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        b.classList.remove('show');
      }).catch(function () {});
    });
    document.body.appendChild(b);
    return b;
  }

  function showIOSHint() {
    if (localStorage.getItem(HINT_KEY) === '1') return;
    var d = document.createElement('div');
    d.className = 'pwa-hint';
    d.innerHTML = '<span class="ic">⬆️</span>'
      + '<p>ثبّت تطبيق <b>ميس آية</b> على شاشتك: اضغط زر المشاركة في سفاري، ثم <b>إضافة إلى الشاشة الرئيسية</b>.</p>'
      + '<button type="button">تمام</button>';
    d.querySelector('button').addEventListener('click', function () {
      d.classList.remove('show');
      try { localStorage.setItem(HINT_KEY, '1'); } catch (e) {}
    });
    document.body.appendChild(d);
    setTimeout(function () { d.classList.add('show'); }, 1200);
  }

  function init() {
    addStyle();

    var btn = makeButton();

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      btn.classList.add('show');
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      btn.classList.remove('show');
      try { localStorage.setItem(HINT_KEY, '1'); } catch (err) {}
    });

    /* iOS Safari never fires beforeinstallprompt, so explain Add to Home Screen instead */
    if (isIOS && isSafari && !isStandalone) {
      if (document.readyState === 'complete') showIOSHint();
      else window.addEventListener('load', showIOSHint);
    }

    /* Android Chrome shows the button through beforeinstallprompt; if it never arrives
       (already installed, or the browser has no prompt) nothing is shown. */
    if (isAndroid && !('onbeforeinstallprompt' in window)) {
      /* old WebView or browser without install support: stay silent */
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

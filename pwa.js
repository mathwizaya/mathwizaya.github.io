/* Math Wiz Aya — PWA bootstrap: service worker + permanent install chip in the page footer */
(function () {
  'use strict';

  var standaloneQuery = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;

  function isStandalone() {
    return (standaloneQuery && standaloneQuery.matches) || window.navigator.standalone === true;
  }

  if ('serviceWorker' in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    /* When a new service worker takes over, refresh once so the open page and the
       installed app show the same version straight away instead of one launch late. */
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      if (document.visibilityState === 'hidden') return;
      var active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return; /* never wipe what she is typing */
      window.location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* SW is a bonus, never break the page */ });
    });
  }

  if (isStandalone()) return; /* already installed and running as an app */

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var deferredPrompt = null;
  var wrap = null;
  var steps = null;
  var chip = null;

  var css = ''
    + '.pwa-install{margin:0 auto 20px;display:flex;flex-direction:column;align-items:center;gap:10px;max-width:520px;padding:0 16px}'
    + '.cb.pwa-btn{background:#2b1a7a;border:0;cursor:pointer;color:#fff;font-family:inherit;font-size:18px;font-weight:800;'
    + 'padding:16px 30px;border-radius:40px;display:inline-flex;align-items:center;gap:12px;text-decoration:none;'
    + 'box-shadow:0 8px 22px rgba(43,26,122,.22);transition:transform .15s ease,box-shadow .15s ease}'
    + '.cb.pwa-btn:hover,.cb.pwa-btn:focus-visible{transform:translateY(-2px);box-shadow:0 12px 28px rgba(43,26,122,.3)}'
    + '.cb.pwa-btn i{font-style:normal;background:rgba(255,255,255,.22);width:34px;height:34px;border-radius:50%;'
    + 'display:flex;align-items:center;justify-content:center;flex:none}'
    + '.cb.pwa-btn svg{width:19px;height:19px;fill:none;stroke:#ffd54a;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}'
    + '.pwa-note{margin:0;font-size:14px;line-height:1.6;color:#6b6480;font-weight:600;text-align:center}'
    + '.pwa-steps{width:100%;background:#f5f3ff;border:1px solid #e3ddff;border-radius:18px;padding:13px 16px;'
    + 'text-align:right;color:#2b1a7a;font-size:15px;font-weight:600;line-height:1.75;box-sizing:border-box}'
    + '.pwa-steps[hidden]{display:none}'
    + '.pwa-steps ol{margin:0;padding-inline-start:18px}'
    + '.pwa-steps li{margin:0 0 6px}'
    + '.pwa-steps li:last-child{margin-bottom:0}'
    + '.pwa-steps b{color:#2b1a7a;font-weight:800}'
    + '@media(max-width:520px){.cb.pwa-btn{font-size:16px;padding:14px 24px}.pwa-note{font-size:13px}}';

  function addStyle() {
    var s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
  }

  function stepsFor() {
    if (isIOS) {
      return ['اضغط زر <b>المشاركة</b> في شريط سفاري.',
              'اختر <b>إضافة إلى الشاشة الرئيسية</b>، ثم <b>إضافة</b>.'];
    }
    if (isAndroid) {
      return ['اضغط قائمة <b>النقاط الثلاث</b> في كروم.',
              'اختر <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.'];
    }
    return ['اضغط أيقونة <b>التثبيت</b> في شريط العنوان.',
            'أو افتح قائمة المتصفح واختر <b>تثبيت ميس آية</b>.'];
  }

  function buildSteps() {
    var d = document.createElement('div');
    d.className = 'pwa-steps';
    d.hidden = true;
    var ol = document.createElement('ol');
    stepsFor().forEach(function (html) {
      var li = document.createElement('li');
      li.innerHTML = html;
      ol.appendChild(li);
    });
    d.appendChild(ol);
    return d;
  }

  function toggleSteps(open) {
    if (!steps) return;
    var show = open === undefined ? steps.hidden : open;
    steps.hidden = !show;
    if (chip) chip.setAttribute('aria-expanded', show ? 'true' : 'false');
  }

  function onChipClick() {
    /* A captured prompt can be used once. If the browser prompt is dismissed the
       event is spent, so the chip stays put and the next tap opens the steps. */
    if (deferredPrompt) {
      var prompt = deferredPrompt;
      deferredPrompt = null;
      try { prompt.prompt(); } catch (e) { toggleSteps(true); return; }
      if (prompt.userChoice && prompt.userChoice.then) {
        prompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') removeInstall();
        }).catch(function () {});
      }
      return;
    }
    toggleSteps();
  }

  function removeInstall() {
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    wrap = null;
  }

  function mount() {
    wrap = document.createElement('div');
    wrap.className = 'pwa-install';

    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'cb pwa-btn';
    chip.setAttribute('aria-expanded', 'false');
    chip.innerHTML = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/></svg></i><span>ثبّت التطبيق</span>';
    chip.addEventListener('click', onChipClick);

    var note = document.createElement('p');
    note.className = 'pwa-note';
    note.textContent = 'ثبّتها على شاشتك وافتحها زي أي تطبيق';

    steps = buildSteps();

    wrap.appendChild(chip);
    wrap.appendChild(note);
    wrap.appendChild(steps);

    /* At the very bottom of the page, inside the footer just above the copyright line. */
    var footer = document.querySelector('footer');
    if (footer) footer.insertBefore(wrap, footer.firstChild);
    else document.body.appendChild(wrap);
  }

  function init() {
    addStyle();
    mount();

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      removeInstall();
    });

    if (standaloneQuery) {
      var onModeChange = function () { if (isStandalone()) removeInstall(); };
      if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', onModeChange);
      else if (standaloneQuery.addListener) standaloneQuery.addListener(onModeChange);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// Úpravy pro aplikaci na ploše iPhonu, kontrola nové verze a service worker. Načítá se na konci <body>.
// starší iOS nezná display-mode: standalone – rozpoznáme aplikaci na ploše podle navigator.standalone
if (window.navigator.standalone) document.documentElement.classList.add('ios-pwa');
// Některé iPhony (např. iPhone 8) i se 100vh počítají výšku aplikace na ploše bez stavového řádku –
// dole pak zůstane bílá lišta. Pokud okno zabírá celou šířku displeje, natáhneme ho na celou výšku displeje.
(function () {
  var standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (!standalone || !window.screen || !window.__zvedejTranslucent) return;
  var fit = function () {
    var portrait = window.innerHeight >= window.innerWidth;
    var sw = portrait ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    var sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    var h = window.innerWidth === sw ? Math.max(window.innerHeight, sh) : window.innerHeight;
    var v = h + 'px';
    document.documentElement.style.height = v;
    document.body.style.height = v;
    var root = document.getElementById('root');
    if (root) root.style.height = v;
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
})();
// iOS Safari ignoruje user-scalable=no – zablokujeme gesto přiblížení dvěma prsty
(function () {
  var block = function (e) { e.preventDefault(); };
  document.addEventListener('gesturestart', block, { passive: false });
  document.addEventListener('gesturechange', block, { passive: false });
  document.addEventListener('touchmove', function (e) { if (e.scale && e.scale !== 1) e.preventDefault(); }, { passive: false });
  // iOS po zavření klávesnice nechá celou stránku posunutou nahoru – vrátíme ji zpět
  var reset = function () {
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
    if (document.body.scrollTop) document.body.scrollTop = 0;
    if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
  };
  document.addEventListener('focusout', function () { setTimeout(reset, 50); setTimeout(reset, 350); });
  window.addEventListener('scroll', function () { setTimeout(reset, 100); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { setTimeout(reset, 50); });
  window.addEventListener('orientationchange', function () { setTimeout(reset, 300); });
  // nová verze: při otevření aplikace zkontrolujeme, jestli na webu není novější sestavení
  var current = function () {
    var el = document.querySelector('script[src*="/entry-"]');
    return el ? el.getAttribute('src') : null;
  };
  var checkUpdate = function () {
    var mine = current();
    if (!mine || !window.fetch) return;
    fetch('/zvedej/?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var m = html.match(/src="([^"]*\/entry-[^"]*)"/);
        if (m && m[1] !== mine) location.reload();
      })
      .catch(function () {});
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkUpdate(); });
  window.addEventListener('load', function () { setTimeout(checkUpdate, 4000); });
  // service worker: aplikace se otevře i bez signálu (v posilovně)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/zvedej/sw.js', { scope: '/zvedej/' }).catch(function () {});
      // soubory načtené před spuštěním service workeru (balík aplikace, písma) mu předáme k uložení
      var send = function () {
        navigator.serviceWorker.ready.then(function (reg) {
          if (!reg.active || !window.performance) return;
          var urls = performance.getEntriesByType('resource').map(function (r) { return r.name; });
          urls.push(location.origin + '/zvedej/');
          reg.active.postMessage({ type: 'cache-urls', urls: urls });
        });
      };
      setTimeout(send, 6000);
      setTimeout(send, 20000);
    });
  }
  // dvojité klepnutí neblokujeme v JS (rušilo by rychlá klepnutí na tlačítka) –
  // přiblížení dvojitým klepnutím vypíná CSS touch-action: manipulation
})();

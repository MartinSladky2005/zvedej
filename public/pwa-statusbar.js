// Načte se synchronně v <head>: podle velikosti displeje zvolí styl stavového řádku iPhonu (document.write).
(function () {
  var tall = window.screen && Math.max(screen.width, screen.height) >= 800;
  window.__zvedejTranslucent = tall;
  document.write('<meta name="apple-mobile-web-app-status-bar-style" content="' + (tall ? 'black-translucent' : 'default') + '" />');
})();

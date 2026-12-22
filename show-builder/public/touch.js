// Touch mode: bigger things to press when the screen is what you point with (the Surface
// with its keyboard folded back or off). With a mouse or trackpad as the main pointer the
// page stays exactly as it was. The rules themselves are in touch.css, all under html.touch;
// the narrow / upright-screen layout there goes by the window's width alone.
//
// By hand:  ?touch=1  always on,  ?touch=0  always off,  ?touch=auto  back to automatic
// (remembered on this computer).  ?tab=mix opens a tab straight away.
(function () {
  var root = document.documentElement;
  var params = new URLSearchParams(location.search);
  var forced = null;
  try {
    var t = params.get('touch');
    if (t === '1' || t === '0') localStorage.setItem('sb-touch', t);
    else if (t === 'auto') localStorage.removeItem('sb-touch');
    forced = localStorage.getItem('sb-touch');
    var tab = params.get('tab');
    if (tab) localStorage.setItem('sb-tab', tab);
  } catch (e) { /* ignore */ }

  var coarse = window.matchMedia('(pointer: coarse)');
  function apply() {
    var on = forced === '1' || (forced !== '0' && coarse.matches);
    root.classList.toggle('touch', on);
  }
  apply();
  if (coarse.addEventListener) coarse.addEventListener('change', apply);
  else if (coarse.addListener) coarse.addListener(apply);

  // The row of tabs scrolls sideways when it doesn't fit: keep the open tab in view.
  function showActiveTab() {
    var b = document.querySelector('.tab-btn.active');
    var bar = document.getElementById('tabBar');
    if (!b || !bar || bar.scrollWidth <= bar.clientWidth) return;
    var left = b.offsetLeft - bar.offsetLeft;
    var target = left - (bar.clientWidth - b.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }
  // In a narrow window the header wraps onto two rows; what sticks beneath it (Arrange's bar,
  // the Covers picture, the Tracklist player) reads its height from --header-h (touch.css).
  function measureHeader() {
    var h = document.querySelector('header');
    if (h) root.style.setProperty('--header-h', h.offsetHeight + 'px');
  }
  document.addEventListener('DOMContentLoaded', function () {
    var head = document.querySelector('header');
    measureHeader();
    if (head && window.ResizeObserver) new ResizeObserver(measureHeader).observe(head);
    window.addEventListener('resize', measureHeader);
    var bar = document.getElementById('tabBar');
    if (bar) bar.addEventListener('click', function () { setTimeout(showActiveTab, 0); });
    setTimeout(showActiveTab, 0);
    window.addEventListener('resize', showActiveTab);
  });
})();

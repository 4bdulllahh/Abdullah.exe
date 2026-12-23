// Runs before the first paint, so visitors never see one screen flash into another.
// With JavaScript off, neither class is added and the page shows plainly.
(function () {
  var root = document.documentElement;
  if (!document.currentScript.hasAttribute('data-boot')) {
    root.classList.add('transition-page');
    return;
  }
  try {
    var seen = sessionStorage.getItem('abdullah-booted');
    root.classList.add(seen ? 'transition-page' : 'boot-active');
    sessionStorage.setItem('abdullah-booted', '1');
  } catch (e) {
    root.classList.add('boot-active');
  }
})();

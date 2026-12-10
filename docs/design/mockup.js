// Mockup-only: Light / Dark switch (remembered across screens) and the Write / Preview toggle.
// Never brought into the app.
(function () {
  var root = document.documentElement;
  var saved = localStorage.getItem('mockup-theme');
  var theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.setAttribute('data-theme', theme);

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-set-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.setTheme === theme));
      b.addEventListener('click', function () {
        theme = b.dataset.setTheme;
        root.setAttribute('data-theme', theme);
        localStorage.setItem('mockup-theme', theme);
        document.querySelectorAll('[data-set-theme]').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x.dataset.setTheme === theme));
        });
      });
    });
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        var app = b.closest('.app-editor');
        app.classList.toggle('is-preview', b.dataset.view === 'preview');
        b.parentElement.querySelectorAll('[data-view]').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
      });
    });
  });
})();

// Tema antes de pintar, para que en modo claro no haya un destello oscuro al cargar:
// el elegido con el botón o, si no hay ninguno, el del sistema.
// index.html lo carga sin defer ni async a propósito: tiene que ejecutarse antes de pintar.
(function () {
  var theme;
  try { theme = localStorage.getItem('watchlist:theme'); } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;
})();

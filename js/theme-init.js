// Roda de forma síncrona no <head>, antes da primeira pintura:
// aplica o tema salvo (evita o "flash" de tema errado) e reserva a altura da
// grade de atalhos (evita layout shift enquanto chrome.storage responde).
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem('ntp.theme');
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    root.dataset.bg = localStorage.getItem('ntp.bg') === 'plain' ? 'plain' : 'gray';
    if (localStorage.getItem('ntp.promo') === 'off') root.dataset.promo = 'off';
    var count = parseInt(localStorage.getItem('ntp.count'), 10);
    if (count >= 0) {
      // Mesma regra de app.js (gridShape): até 10 por linha.
      var tiles = count < 30 ? count + 1 : 30;
      root.style.setProperty('--rows', String(Math.max(1, Math.ceil(tiles / 10))));
      root.style.setProperty('--cols', String(Math.max(1, Math.min(tiles, 10))));
    }
  } catch (e) {
    /* localStorage indisponível: segue com o tema do sistema */
  }
})();

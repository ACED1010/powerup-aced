/* global TrelloPowerUp */
// Comum às janelas do Power-Up (formulário, resumo, horas, configurações)
window.t = TrelloPowerUp.iframe({
  appKey: window.ACED_CONFIG.appKey,
  appName: window.ACED_CONFIG.appName,
  appAuthor: 'Marketing ACED'
});

window.ACED.ui = {
  esc: function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  },
  // Mostra um aviso com botão de autorizar quando o Power-Up ainda não tem permissão
  exigirAutorizacao: function (elemento) {
    return window.ACED.api.autorizado(window.t).then(function (ok) {
      if (ok) return true;
      var semChave = !window.ACED.api.chave();
      elemento.innerHTML = semChave
        ? '<div class="aviso erro">Falta colar a <b>chave da API</b> no arquivo <code>config.js</code>. Veja o passo a passo no LEIAME.</div>'
        : '<div class="aviso">Para criar cards e ler as listas, o Power-Up precisa da sua autorização (uma vez só).</div>' +
          '<button class="mod-primary" id="btn-autorizar">Autorizar com minha conta</button>';
      var b = document.getElementById('btn-autorizar');
      if (b) b.addEventListener('click', function () {
        window.t.getRestApi().authorize({ scope: 'read,write', expiration: 'never' })
          .then(function () { location.reload(); })
          .catch(function () { alertaErro(elemento, 'A autorização foi cancelada ou não abriu. Libere janelas pop-up para o trello.com e tente de novo.'); });
      });
      return false;
    });
  }
};

function alertaErro(elemento, msg) {
  var d = document.createElement('div');
  d.className = 'aviso erro';
  d.textContent = msg;
  elemento.appendChild(d);
}
window.ACED.ui.alertaErro = alertaErro;

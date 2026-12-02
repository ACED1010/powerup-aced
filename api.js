/*
 * Conversa com a API do Trello (pintar capa, pôr etiqueta, criar card, ler listas).
 * Só funciona depois que você autoriza o Power-Up com a sua conta.
 */
(function (raiz) {
  'use strict';
  var ACED = raiz.ACED;

  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  function chave() {
    var k = raiz.ACED_CONFIG && raiz.ACED_CONFIG.appKey;
    return k && k.indexOf('COLE_AQUI') === -1 ? k : null;
  }

  function autorizado(t) {
    if (!chave()) return Promise.resolve(false);
    return Promise.resolve(t.getRestApi().isAuthorized()).catch(function () { return false; });
  }

  function rest(t, metodo, caminho, params, tentativa) {
    tentativa = tentativa || 0;
    return Promise.resolve(t.getRestApi().getToken()).then(function (token) {
      if (!token) throw new Error('O Power-Up ainda não foi autorizado.');
      var url = new URL('https://api.trello.com/1' + caminho);
      url.searchParams.set('key', chave());
      url.searchParams.set('token', token);
      var opcoes = { method: metodo, headers: {} };
      if (params) {
        if (metodo === 'GET') {
          Object.keys(params).forEach(function (k) { url.searchParams.set(k, params[k]); });
        } else {
          opcoes.headers['Content-Type'] = 'application/json';
          opcoes.body = JSON.stringify(params);
        }
      }
      return fetch(url.toString(), opcoes).then(function (r) {
        if (r.status === 429 && tentativa < 3) {
          return espera(2000 * (tentativa + 1)).then(function () { return rest(t, metodo, caminho, params, tentativa + 1); });
        }
        if (!r.ok) return r.text().then(function (txt) { throw new Error('Trello respondeu ' + r.status + ': ' + txt); });
        return r.status === 204 ? null : r.json();
      });
    });
  }

  // Fila: uma alteração por vez, com folga, para não estourar o limite da API (100 pedidos a cada 10 s).
  var cadeia = Promise.resolve();
  function naFila(fn) {
    var p = cadeia.then(fn);
    cadeia = p.catch(function () {}).then(function () { return espera(130); });
    return p;
  }

  // ---------- Etiquetas de evento ----------
  var etiquetasCache = null; // Promise<{ [idEvento]: etiqueta }>
  var criando = {};

  function idQuadro(t) {
    return Promise.resolve(t.board('id')).then(function (b) { return b.id; });
  }

  function etiquetasDosEventos(t, recarregar) {
    if (etiquetasCache && !recarregar) return etiquetasCache;
    etiquetasCache = idQuadro(t).then(function (idB) {
      return rest(t, 'GET', '/boards/' + idB + '/labels', { fields: 'name,color', limit: '1000' });
    }).then(function (etiquetas) {
      var mapa = {};
      ACED.EVENTOS.forEach(function (ev) {
        var achada = etiquetas.find(function (e) { return ACED.etiquetaEhDoEvento(e.name, ev); });
        if (achada) mapa[ev.id] = achada;
      });
      return mapa;
    }).catch(function (e) { etiquetasCache = null; throw e; });
    return etiquetasCache;
  }

  function garantirEtiqueta(t, idEvento) {
    return etiquetasDosEventos(t).then(function (mapa) {
      if (mapa[idEvento]) return mapa[idEvento];
      if (criando[idEvento]) return criando[idEvento];
      var ev = ACED.eventoPorId(idEvento);
      criando[idEvento] = idQuadro(t).then(function (idB) {
        return naFila(function () { return rest(t, 'POST', '/boards/' + idB + '/labels', { name: ev.nome, color: ev.cor }); });
      }).then(function (nova) {
        mapa[idEvento] = nova;
        delete criando[idEvento];
        return nova;
      }, function (e) { delete criando[idEvento]; throw e; });
      return criando[idEvento];
    });
  }

  // Cria as etiquetas que faltam e acerta as cores das que já existem (botão nas Configurações).
  function prepararEtiquetas(t) {
    return etiquetasDosEventos(t, true).then(function (mapa) {
      var feitos = { criadas: [], recoloridas: [] };
      return ACED.EVENTOS.reduce(function (p, ev) {
        return p.then(function () {
          var e = mapa[ev.id];
          if (!e) return garantirEtiqueta(t, ev.id).then(function () { feitos.criadas.push(ev.nome); });
          if (e.color !== ev.cor) {
            return naFila(function () { return rest(t, 'PUT', '/labels/' + e.id, { color: ev.cor }); })
              .then(function () { e.color = ev.cor; feitos.recoloridas.push(e.name); });
          }
        });
      }, Promise.resolve()).then(function () { return feitos; });
    });
  }

  // ---------- Aplicar o padrão a um card ----------
  // card: { id, name, cover, labels } (vale tanto o formato do t.card quanto o da API)
  function corrigirCard(t, card, cfg) {
    cfg = cfg || {};
    var info = ACED.lerTitulo(card.name);
    var tarefas = [];
    var mudancas = 0;
    var tipo = info.tipo && ACED.TIPOS[info.tipo];

    if (tipo) {
      var tamanho = cfg.capa === 'inteira' ? 'full' : 'normal';
      var capa = card.cover || {};
      var temImagem = capa.idAttachment || capa.idUploadedBackground || capa.idPlugin;
      if (!temImagem && (capa.color !== tipo.cor || (capa.size || 'normal') !== tamanho)) {
        tarefas.push(function () {
          mudancas++;
          return naFila(function () { return rest(t, 'PUT', '/cards/' + card.id, { cover: { color: tipo.cor, size: tamanho } }); });
        });
      }
    }

    var idsEtiquetas = (card.labels || []).map(function (l) { return l.id; });
    info.eventos.forEach(function (idEvento) {
      tarefas.push(function () {
        return garantirEtiqueta(t, idEvento).then(function (et) {
          if (idsEtiquetas.indexOf(et.id) !== -1) return null;
          idsEtiquetas.push(et.id);
          mudancas++;
          return naFila(function () { return rest(t, 'POST', '/cards/' + card.id + '/idLabels', { value: et.id }); });
        });
      });
    });

    return tarefas.reduce(function (p, fn) { return p.then(fn); }, Promise.resolve())
      .then(function () { return mudancas; });
  }

  // ---------- Horas (guardadas no próprio card, como dado do Power-Up) ----------
  function horasDosDadosDoPlugin(pluginData) {
    if (!pluginData || !pluginData.length) return null;
    for (var i = 0; i < pluginData.length; i++) {
      try {
        var v = JSON.parse(pluginData[i].value || '{}');
        if (v && v.horas != null) return Number(v.horas);
      } catch (e) { /* ignora */ }
    }
    return null;
  }

  ACED.api = {
    rest: rest, naFila: naFila, autorizado: autorizado, chave: chave,
    etiquetasDosEventos: etiquetasDosEventos, garantirEtiqueta: garantirEtiqueta,
    prepararEtiquetas: prepararEtiquetas, corrigirCard: corrigirCard,
    horasDosDadosDoPlugin: horasDosDadosDoPlugin, idQuadro: idQuadro
  };
})(window);

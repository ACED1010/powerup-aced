/* global TrelloPowerUp */
/*
 * Liga o Power-Up ao Trello: botões do quadro, selos nos cards, escolha do tipo de trabalho,
 * horas, configurações e aplicação automática de capa + etiqueta.
 */
(function () {
  'use strict';
  var ACED = window.ACED;
  var V = '?v=2';
  var BASE = new URL('./', window.location.href).href;
  var ICONE = BASE + 'icone.svg';
  var ICONE_BRANCO = BASE + 'icone-branco.svg';
  var ICONE_RELOGIO = BASE + 'relogio.svg';

  // Cards já conferidos nesta sessão (evita repetir a mesma alteração toda vez que o quadro redesenha)
  var conferidos = {};

  // Configurações do quadro: automático, estilo da capa e tipos de trabalho
  function configuracoes(t) {
    return Promise.resolve(t.get('board', 'shared')).then(function (c) {
      c = c || {};
      return { auto: c.auto !== false, capa: c.capa === 'inteira' ? 'inteira' : 'faixa', tipos: ACED.listaTipos(c.tipos) };
    }).catch(function () { return { auto: true, capa: 'faixa', tipos: ACED.listaTipos(null) }; });
  }

  function aplicarSozinho(t, card, cfg) {
    if (!cfg.auto) return;
    var assinatura = card.name + '|' + cfg.capa + '|' + JSON.stringify(cfg.tipos);
    if (conferidos[card.id] === assinatura) return;
    conferidos[card.id] = assinatura;
    ACED.api.autorizado(t).then(function (ok) {
      if (!ok) { delete conferidos[card.id]; return; }
      return ACED.api.corrigirCard(t, card, cfg);
    }).catch(function (e) {
      delete conferidos[card.id];
      console.warn('[Power-Up ACED] não consegui aplicar o padrão no card', card.name, e);
    });
  }

  function selosFrente(info, horas, tipos) {
    var selos = [];
    if (info.tipo) {
      var tipo = tipos[info.tipo];
      selos.push({ text: info.tipo + ' · ' + (tipo.curto || tipo.nome), color: ACED.COR_SELO[tipo.cor] });
    } else if (info.temCodigo && info.antigo) {
      selos.push({ text: info.codigoOriginal + ' · escolher tipo', color: 'yellow' });
    } else if (info.temCodigo) {
      selos.push({ text: info.codigoOriginal + ' · código desconhecido', color: 'red' });
    } else {
      selos.push({ text: 'escolher tipo', color: 'red' });
    }
    if (info.qtd) selos.push({ text: fmtNumero(info.qtd.n) + ' ' + info.qtd.unidade });
    if (horas) selos.push({ icon: ICONE_RELOGIO, text: ACED.formatarHoras(horas) });
    return selos;
  }

  function fmtNumero(n) { return String(n).replace('.', ','); }

  function abrirHoras(t) {
    return t.popup({ title: 'Horas gastas', url: './horas.html' + V, height: 190 });
  }

  function abrirTipo(t) {
    return t.popup({ title: 'Tipo de trabalho', url: './tipo.html' + V, height: 330 });
  }

  function abrirNovaTarefa(t, idLista, nomeLista) {
    return t.modal({
      title: nomeLista ? 'Nova tarefa em ' + nomeLista : 'Nova tarefa',
      url: './nova-tarefa.html' + V,
      args: idLista ? { lista: idLista } : {},
      height: 640,
      fullscreen: false
    });
  }

  TrelloPowerUp.initialize({
    'board-buttons': function () {
      return [
        {
          icon: { dark: ICONE_BRANCO, light: ICONE },
          text: 'Nova tarefa',
          condition: 'edit',
          callback: function (t) { return abrirNovaTarefa(t); }
        },
        {
          icon: { dark: ICONE_BRANCO, light: ICONE },
          text: 'Resumo do mês',
          callback: function (t) {
            return t.modal({ title: 'Resumo do mês', url: './resumo.html' + V, fullscreen: true });
          }
        },
        {
          icon: { dark: ICONE_BRANCO, light: ICONE },
          text: 'Tipos de trabalho',
          condition: 'edit',
          callback: function (t) {
            return t.modal({ title: 'Tipos de trabalho', url: './tipos.html' + V, height: 600, fullscreen: false });
          }
        }
      ];
    },

    'list-actions': function (t) {
      return Promise.resolve(t.list('id', 'name')).then(function (lista) {
        return [{
          text: 'Nova tarefa nesta lista (Power-Up ACED)',
          callback: function (t2) { return abrirNovaTarefa(t2, lista.id, lista.name); }
        }];
      });
    },

    'card-badges': function (t) {
      return Promise.all([
        t.card('id', 'name', 'cover', 'labels'),
        t.get('card', 'shared', 'horas'),
        configuracoes(t)
      ]).then(function (r) {
        var card = r[0], horas = r[1], cfg = r[2];
        aplicarSozinho(t, card, cfg);
        return selosFrente(ACED.lerTitulo(card.name, ACED.mapaTipos(cfg.tipos)), horas, ACED.mapaTipos(cfg.tipos));
      });
    },

    'card-detail-badges': function (t) {
      return Promise.all([t.card('name'), t.get('card', 'shared', 'horas'), configuracoes(t)]).then(function (r) {
        var tipos = ACED.mapaTipos(r[2].tipos);
        var info = ACED.lerTitulo(r[0].name, tipos), horas = r[1];
        var selos = [];
        if (info.tipo) {
          var tipo = tipos[info.tipo];
          selos.push({ title: 'Tipo de trabalho', text: info.tipo + ' · ' + tipo.nome + '  ✎', color: ACED.COR_SELO[tipo.cor], callback: abrirTipo });
        } else {
          selos.push({ title: 'Tipo de trabalho', text: 'escolher ▾', color: 'red', callback: abrirTipo });
        }
        if (info.qtd) selos.push({ title: 'Quantidade', text: fmtNumero(info.qtd.n) + ' ' + info.qtd.unidade });
        if (info.cliente) selos.push({ title: 'Cliente', text: info.cliente });
        selos.push({ title: 'Horas gastas', text: horas ? ACED.formatarHoras(horas) : 'adicionar', callback: abrirHoras });
        return selos;
      });
    },

    'card-buttons': function () {
      return [
        { icon: ICONE, text: 'Tipo de trabalho', callback: abrirTipo },
        { icon: ICONE_RELOGIO, text: 'Horas gastas', callback: abrirHoras }
      ];
    },

    'show-settings': function (t) {
      return t.popup({ title: 'Power-Up ACED', url: './configuracoes.html' + V, height: 520 });
    },

    'authorization-status': function (t) {
      return ACED.api.autorizado(t).then(function (ok) { return { authorized: ok }; });
    },

    'show-authorization': function (t) {
      return t.popup({ title: 'Autorizar o Power-Up ACED', url: './autorizar.html' + V, height: 200 });
    }
  }, {
    appKey: window.ACED_CONFIG.appKey,
    appName: window.ACED_CONFIG.appName,
    appAuthor: 'Marketing ACED'
  });
})();

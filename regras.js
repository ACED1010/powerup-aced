/*
 * REGRAS DA LEGENDA ACED
 * Tipos de trabalho (código no título → cor da capa) e eventos (etiqueta).
 * Para mudar um código, uma cor ou um evento, é só editar as tabelas abaixo.
 */
(function (raiz) {
  'use strict';

  // Cores de capa aceitas pelo Trello: green, yellow, orange, red, purple, blue, sky, lime, pink, black
  var TIPOS = {
    DG: { nome: 'Design gráfico', curto: 'Design', cor: 'purple' },
    CA: { nome: 'Captação', curto: 'Captação', cor: 'red' },
    ED: { nome: 'Edição de vídeo', curto: 'Edição', cor: 'orange' },
    FT: { nome: 'Fotografia', curto: 'Fotos', cor: 'pink' },
    EM: { nome: 'E-mail marketing', curto: 'E-mail', cor: 'blue' },
    SA: { nome: 'Site da ACED', curto: 'Site', cor: 'sky' },
    RS: { nome: 'Redes sociais', curto: 'Redes', cor: 'lime' },
    AP: { nome: 'Apoio a eventos', curto: 'Apoio', cor: 'yellow' },
    CR: { nome: 'Criação de programas/apps', curto: 'Apps', cor: 'black' },
    AD: { nome: 'Administrativo', curto: 'Admin', cor: 'green' }
  };

  // Eventos/projetos = etiquetas. "termos" são palavras que, se aparecerem no título, ligam o card ao evento.
  var EVENTOS = [
    { id: 'NP', nome: 'NOITE DE PREMIAÇÕES', cor: 'purple', termos: ['NOITE DE PREMIACOES', 'NOITE DE PREMIACAO', 'PREMIACOES'] },
    { id: 'CN', nome: 'CAFÉ COM NETWORKING', cor: 'orange', termos: ['CAFE COM NETWORKING', 'NETWORKING'] },
    { id: 'DT', nome: 'DESPERTAR PARA O TRABALHO', cor: 'blue', termos: ['DESPERTAR'] },
    { id: 'AM', nome: 'ACED MULHER', cor: 'pink', termos: ['ACED MULHER', 'PAPO DE MULHER'] },
    { id: 'ANIV', nome: 'ANIVERSARIANTES', cor: 'yellow', termos: ['ANIVERSARI'] },
    { id: 'PE', nome: 'PAPO COM ESPECIALISTA', cor: 'sky', termos: ['PAPO COM ESPECIALISTA'] },
    { id: 'CF', nome: 'CONCURSO DE FOTOGRAFIA', cor: 'red', termos: ['CONCURSO DE FOTO'] },
    { id: 'AV', nome: 'AVULSO', cor: 'black', termos: ['AVULSO'] }
  ];

  // Códigos da legenda antiga: continuam funcionando, sem precisar renomear os cards.
  var ANTIGOS = {
    CT: { tipo: 'DG' },
    AC: { tipo: 'SA' },
    CV: { tipo: 'SA' },
    LC: { tipo: 'AD' },
    ORG: { tipo: 'AD' },
    AN: { tipo: 'DG', evento: 'ANIV' },
    NP: { evento: 'NP' },
    CN: { evento: 'CN' },
    DT: { evento: 'DT' },
    AM: { evento: 'AM' },
    PM: { evento: 'AM' },
    AL: { evento: 'AV' }
  };

  // Cores dos selos (badges) do Trello. "black" não existe para selo.
  var COR_SELO = { green: 'green', yellow: 'yellow', orange: 'orange', red: 'red', purple: 'purple', blue: 'blue', sky: 'sky', lime: 'lime', pink: 'pink', black: 'light-gray' };

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/\s+/g, ' ').trim();
  }

  function eventoPorId(id) {
    for (var i = 0; i < EVENTOS.length; i++) if (EVENTOS[i].id === id) return EVENTOS[i];
    return null;
  }

  // A etiqueta existente no quadro corresponde a este evento? (ex.: etiqueta "DESPERTAR" = Despertar para o Trabalho)
  function etiquetaEhDoEvento(nomeEtiqueta, evento) {
    var n = normalizar(nomeEtiqueta);
    if (!n) return false;
    if (n === normalizar(evento.nome)) return true;
    return evento.termos.some(function (termo) { return n === termo; });
  }

  function eventoDaEtiqueta(nomeEtiqueta) {
    for (var i = 0; i < EVENTOS.length; i++) if (etiquetaEhDoEvento(nomeEtiqueta, EVENTOS[i])) return EVENTOS[i];
    return null;
  }

  /*
   * Lê um título como:
   *   (DG) CERTIFICADOS DO CONCURSO [12 PEÇAS] — CONCRETARE
   * e devolve: código, tipo, eventos citados, quantidade e cliente.
   */
  function lerTitulo(titulo) {
    var nome = String(titulo || '');
    var info = { codigo: null, codigoOriginal: null, tipo: null, antigo: false, eventos: [], qtd: null, cliente: null, temCodigo: false };

    var m = nome.match(/^\s*[\(\[]\s*([A-Za-z]{2,3})\s*[\)\]]/);
    if (m) {
      var cod = m[1].toUpperCase();
      info.temCodigo = true;
      info.codigoOriginal = cod;
      if (TIPOS[cod]) {
        info.codigo = cod;
        info.tipo = cod;
      } else if (ANTIGOS[cod]) {
        info.antigo = true;
        info.tipo = ANTIGOS[cod].tipo || null;
        info.codigo = info.tipo;
        if (ANTIGOS[cod].evento) info.eventos.push(ANTIGOS[cod].evento);
      }
    }

    var norm = normalizar(nome);
    EVENTOS.forEach(function (ev) {
      if (info.eventos.indexOf(ev.id) !== -1) return;
      if (ev.termos.some(function (termo) { return norm.indexOf(termo) !== -1; })) info.eventos.push(ev.id);
    });

    var q = nome.match(/\[\s*(\d+(?:[.,]\d+)?)\s*([^\]]*?)\s*\]/);
    if (q) {
      var unidade = q[2].trim().toLowerCase();
      info.qtd = { n: parseFloat(q[1].replace(',', '.')), unidade: unidade || 'itens', chave: chaveUnidade(unidade || 'itens') };
    }

    var partes = nome.split(/\s[—–]\s/);
    if (partes.length > 1) {
      var cli = partes[partes.length - 1].replace(/\[[^\]]*\]/g, '').trim();
      if (cli) info.cliente = cli;
    }
    return info;
  }

  // "peças", "PEÇA", "pecas" → mesma chave, para somar junto no resumo
  function chaveUnidade(unidade) {
    return normalizar(unidade).replace(/(OES|AES)$/, 'AO').replace(/S$/, '');
  }

  function montarTitulo(d) {
    var desc = String(d.descricao || '').trim();
    var t = '(' + d.tipo + ') ' + desc;
    if (d.qtd) t += ' [' + d.qtd + (d.unidade ? ' ' + String(d.unidade).trim() : '') + ']';
    if (d.cliente && String(d.cliente).trim()) t += ' — ' + String(d.cliente).trim();
    return d.maiusculas ? t.toLocaleUpperCase('pt-BR') : t;
  }

  // Aceita "1,5", "1.5", "1:30", "1h30", "90min"
  function lerHoras(texto) {
    var s = String(texto == null ? '' : texto).trim().toLowerCase().replace(/\s/g, '');
    if (!s) return null;
    var m;
    if ((m = s.match(/^(\d+)min$/))) return round2(parseInt(m[1], 10) / 60);
    if ((m = s.match(/^(\d+)[:h](\d{1,2})?m?(in)?$/))) return round2(parseInt(m[1], 10) + (m[2] ? parseInt(m[2], 10) / 60 : 0));
    var n = parseFloat(s.replace(',', '.'));
    return isFinite(n) && n >= 0 ? round2(n) : null;
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  function formatarHoras(h) {
    if (h == null || !isFinite(h)) return '';
    var total = Math.round(h * 60);
    var hh = Math.floor(total / 60), mm = total % 60;
    if (!hh) return mm + 'min';
    return hh + 'h' + (mm ? String(mm).padStart(2, '0') : '');
  }

  var ACED = {
    TIPOS: TIPOS, EVENTOS: EVENTOS, ANTIGOS: ANTIGOS, COR_SELO: COR_SELO,
    normalizar: normalizar, eventoPorId: eventoPorId, etiquetaEhDoEvento: etiquetaEhDoEvento,
    eventoDaEtiqueta: eventoDaEtiqueta, lerTitulo: lerTitulo, montarTitulo: montarTitulo,
    lerHoras: lerHoras, formatarHoras: formatarHoras, chaveUnidade: chaveUnidade
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ACED;
  raiz.ACED = Object.assign(raiz.ACED || {}, ACED);
})(typeof window !== 'undefined' ? window : globalThis);

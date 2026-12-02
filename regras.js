/*
 * REGRAS DA LEGENDA ACED
 * Tipos de trabalho (código no título → cor da capa) e eventos (etiqueta).
 * Para mudar um código, uma cor ou um evento, é só editar as tabelas abaixo.
 */
(function (raiz) {
  'use strict';

  // Cores de capa aceitas pelo Trello: green, yellow, orange, red, purple, blue, sky, lime, pink, black
  // Estes são os tipos PADRÃO. Os tipos que valem de verdade ficam guardados no quadro
  // (botão "Tipos de trabalho") e podem ser criados, editados e arquivados por lá.
  var TIPOS_PADRAO = [
    { cod: 'DG', nome: 'Design gráfico', curto: 'Design', cor: 'purple' },
    { cod: 'CA', nome: 'Captação', curto: 'Captação', cor: 'red' },
    { cod: 'ED', nome: 'Edição de vídeo', curto: 'Edição', cor: 'orange' },
    { cod: 'FT', nome: 'Fotografia', curto: 'Fotos', cor: 'pink' },
    { cod: 'EM', nome: 'E-mail marketing', curto: 'E-mail', cor: 'blue' },
    { cod: 'SA', nome: 'Site da ACED', curto: 'Site', cor: 'sky' },
    { cod: 'RS', nome: 'Redes sociais', curto: 'Redes', cor: 'lime' },
    { cod: 'AP', nome: 'Apoio a eventos', curto: 'Apoio', cor: 'yellow' },
    { cod: 'CR', nome: 'Criação de programas/apps', curto: 'Apps', cor: 'black' },
    { cod: 'AD', nome: 'Administrativo', curto: 'Admin', cor: 'green' }
  ];

  var CORES = [
    { id: 'purple', nome: 'Roxo', css: '#9f8fef' }, { id: 'red', nome: 'Vermelho', css: '#f87168' },
    { id: 'orange', nome: 'Laranja', css: '#fea362' }, { id: 'pink', nome: 'Rosa', css: '#e774bb' },
    { id: 'blue', nome: 'Azul', css: '#579dff' }, { id: 'sky', nome: 'Céu', css: '#6cc3e0' },
    { id: 'lime', nome: 'Lima', css: '#94c748' }, { id: 'yellow', nome: 'Amarelo', css: '#f5cd47' },
    { id: 'black', nome: 'Grafite', css: '#8590a2' }, { id: 'green', nome: 'Verde', css: '#4bce97' }
  ];

  // Lista de tipos guardada no quadro → lista válida (ou a padrão)
  function listaTipos(lista) {
    if (!Array.isArray(lista) || !lista.length) return TIPOS_PADRAO.map(function (t) { return Object.assign({}, t); });
    return lista.filter(function (t) { return t && t.cod && t.nome; });
  }

  // Lista → mapa { DG: {...}, CA: {...} } (inclui arquivados, para os cards antigos continuarem contando)
  function mapaTipos(lista) {
    var m = {};
    listaTipos(lista).forEach(function (t) { m[t.cod] = t; });
    return m;
  }

  var TIPOS = mapaTipos(TIPOS_PADRAO);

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
  function lerTitulo(titulo, tipos) {
    tipos = tipos || TIPOS;
    var nome = String(titulo || '');
    var info = { codigo: null, codigoOriginal: null, tipo: null, antigo: false, eventos: [], qtd: null, cliente: null, temCodigo: false };

    var m = nome.match(/^\s*[\(\[]\s*([A-Za-z]{2,3})\s*[\)\]]/);
    if (m) {
      var cod = m[1].toUpperCase();
      info.temCodigo = true;
      info.codigoOriginal = cod;
      if (tipos[cod]) {
        info.codigo = cod;
        info.tipo = cod;
      } else if (ANTIGOS[cod]) {
        info.antigo = true;
        info.tipo = ANTIGOS[cod].tipo && tipos[ANTIGOS[cod].tipo] ? ANTIGOS[cod].tipo : null;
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

  // Troca (ou coloca) o código no início do título: "(NP) CERTIFICADOS" → "(DG) CERTIFICADOS"
  function trocarCodigo(nome, cod) {
    var resto = String(nome || '').replace(/^\s*[\(\[]\s*[A-Za-z]{2,3}\s*[\)\]]\s*/, '');
    return '(' + cod + ') ' + resto;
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
    TIPOS: TIPOS, TIPOS_PADRAO: TIPOS_PADRAO, CORES: CORES, listaTipos: listaTipos, mapaTipos: mapaTipos,
    trocarCodigo: trocarCodigo, EVENTOS: EVENTOS, ANTIGOS: ANTIGOS, COR_SELO: COR_SELO,
    normalizar: normalizar, eventoPorId: eventoPorId, etiquetaEhDoEvento: etiquetaEhDoEvento,
    eventoDaEtiqueta: eventoDaEtiqueta, lerTitulo: lerTitulo, montarTitulo: montarTitulo,
    lerHoras: lerHoras, formatarHoras: formatarHoras, chaveUnidade: chaveUnidade
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ACED;
  raiz.ACED = Object.assign(raiz.ACED || {}, ACED);
})(typeof window !== 'undefined' ? window : globalThis);

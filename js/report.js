/* ══════════════════════════════════════════════════════════════
   report.js — Página do Relatório de Produção (SDP-OAB/GO)
   Página isolada: lê ?ano=, chama o backend (gasGet), renderiza.
   Autônomo — não compartilha código com pauta.js / voto.js.
══════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', function () {
  const params = new URLSearchParams(window.location.search);
  const anoParam = (params.get('ano') || '').trim();
  const ano = anoParam && !isNaN(Number(anoParam)) ? Number(anoParam) : new Date().getFullYear();

  carregarRelatorio(ano);

});

/* ── Bootstrap ───────────────────────────────────────────────── */

async function carregarRelatorio(ano) {
  mostrarEstadoCarregando();
  try {
    const res = await gasGet({ acao: 'relatorioProducao', ano: String(ano) });
    if (!res || !res.sucesso) throw new Error((res && res.erro) || 'Erro ao carregar o relatório.');
    renderRelatorio(res.dados);
  } catch (err) {
    console.error('[report.js] erro:', err);
    mostrarEstadoErro(err.message);
  }
}

function mostrarEstadoCarregando() {
  const el = document.getElementById('reportConteudo');
  if (el) {
    el.innerHTML =
      '<div class="estado loading">' +
        '<i class="material-icons">autorenew</i>' +
        '<p>Carregando relatório…</p>' +
      '</div>';
  }
}

function mostrarEstadoErro(mensagem) {
  const el = document.getElementById('reportConteudo');
  if (el) {
    el.innerHTML =
      '<div class="estado erro">' +
        '<i class="material-icons">error_outline</i>' +
        '<p>Não foi possível carregar o relatório.<br>' + escHtml(mensagem || '') + '</p>' +
      '</div>';
  }
}

/* ── Utilitários ─────────────────────────────────────────────── */

/** Escapa caracteres para conteúdo HTML (o esc() do scripts.js é para atributos). */
function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmtPct(n) {
  const v = Number(n) || 0;
  return v.toFixed(1).replace('.', ',') + '%';
}

function fmtNum(n) {
  const v = Number(n) || 0;
  return v.toFixed(1).replace('.', ',');
}

/* ── Renderização ────────────────────────────────────────────── */

function renderRelatorio(dados) {
  if (!dados || !dados.kpis) {
    mostrarEstadoErro('Dados do relatório inválidos.');
    return;
  }

  renderBannerRelatorio(dados);

  const el = document.getElementById('reportConteudo');
  if (!el) return;

  el.innerHTML =
    renderKpis(dados) +
    renderProducaoPorOrgao(dados) +
    renderPlurianual(dados) +
    renderRelatores(dados) +
    renderMembros(dados) +
    renderProcuradores(dados) +
    renderProcessosApreciados(dados) +
    renderOutrosAnos(dados);

  initScrollspy();
}

function renderBannerRelatorio(dados) {
  const k = dados.kpis;
  const titulo = document.getElementById('reportTitulo');
  if (titulo) titulo.textContent = 'Relatório de produção — ' + k.ano;
}

/* ── KPIs (dashboard) ────────────────────────────────────────── */

function renderKpis(dados) {
  const k = dados.kpis;
  const pctProcAno = k.totalProcessosCadastrados > 0 ? k.processosDistintos / k.totalProcessosCadastrados : 0;
  const pctSessDelib = k.totalSessoes > 0 ? k.sessoesDeliberativo / k.totalSessoes : 0;
  const pctSessPleno = k.totalSessoes > 0 ? k.sessoesPleno / k.totalSessoes : 0;
  const pctDelib = k.totalApreciacoes > 0 ? k.apreciacoesDeliberativo / k.totalApreciacoes : 0;
  const pctPleno = k.totalApreciacoes > 0 ? k.apreciacoesPleno / k.totalApreciacoes : 0;
  const pctRelCad = k.totalMembrosCadastrados > 0 ? k.relatoresAtivos / k.totalMembrosCadastrados : 0;
  const pctMembCad = k.totalMembrosCadastrados > 0 ? k.membrosAtivos / k.totalMembrosCadastrados : 0;
  const pctProc = k.procuradoresAtivos > 0 ? k.procuradoresCom2Mais / k.procuradoresAtivos : 0;

  return '' +
    '<section class="section" id="sec-kpis">' +
      '<h2>Resumo Executivo</h2>' +
      '<div class="legal-block">' +
        '<div class="relatorio-kpis-dash">' +

          kpiCardDuplo(k.totalApreciacoes, 'Apreciações',
            'Deliberativo', k.apreciacoesDeliberativo, 'var(--oab-vermelho)', pctDelib,
            'Pleno', k.apreciacoesPleno, 'var(--oab-azul)', pctPleno) +

          kpiCardDuplo(k.processosDistintos, 'Processos distintos',
            'Apreciados em ' + k.ano, k.processosDistintos, 'var(--oab-azul-md)', pctProcAno,
            'Cadastrados desde 2023', k.totalProcessosCadastrados, 'var(--oab-grafite)', 1) +

          kpiCardDuplo(k.totalSessoes, 'Sessões realizadas',
            'Deliberativo', k.sessoesDeliberativo, 'var(--oab-vermelho)', pctSessDelib,
            'Pleno', k.sessoesPleno, 'var(--oab-azul)', pctSessPleno) +

          kpiCardDuplo(k.relatoresAtivos, 'Relatores ativos',
            'Relatores', k.relatoresAtivos, 'var(--oab-vermelho)', pctRelCad,
            'Membros cadastrados', k.totalMembrosCadastrados, 'var(--oab-grafite)', 1) +

          kpiCardDuplo(k.membrosAtivos, 'Membros ativos',
            'Ativos', k.membrosAtivos, 'var(--oab-azul)', pctMembCad,
            'Cadastrados', k.totalMembrosCadastrados, 'var(--oab-grafite)', 1) +

          kpiCardSimples(k.procuradoresAtivos, 'Procuradores ativos',
            k.procuradoresCom2Mais + ' com 2+ sessões', pctProc) +

        '</div>' +
      '</div>' +
    '</section>';
}

/**
 * Card de KPI com dois arcos concêntricos.
 * Arco externo (r=46) = segunda legenda; arco interno (r=36) = primeira legenda.
 */
function kpiCardDuplo(valorCentro, label, leg1Label, leg1Val, leg1Cor, leg1Pct, leg2Label, leg2Val, leg2Cor, leg2Pct) {
  const offExt = (289 * (1 - leg2Pct)).toFixed(1);
  const offInt = (226.2 * (1 - leg1Pct)).toFixed(1);
  return '' +
    '<div class="relatorio-kpi-dash">' +
      '<div class="kpi-anel-wrap">' +
        '<svg class="kpi-anel" viewBox="0 0 100 100" aria-hidden="true">' +
          '<circle cx="50" cy="50" r="46" fill="none" stroke="var(--oab-cinza-suave)" stroke-width="8"/>' +
          '<circle cx="50" cy="50" r="46" fill="none" stroke="' + leg2Cor + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="' + offExt + '" transform="rotate(-90 50 50)"/>' +
          '<circle cx="50" cy="50" r="36" fill="none" stroke="var(--oab-cinza-suave)" stroke-width="8"/>' +
          '<circle cx="50" cy="50" r="36" fill="none" stroke="' + leg1Cor + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="226.2" stroke-dashoffset="' + offInt + '" transform="rotate(-90 50 50)"/>' +
        '</svg>' +
        '<div class="kpi-anel-valor">' + valorCentro + '</div>' +
      '</div>' +
      '<div class="kpi-info">' +
        '<div class="kpi-info-label">' + escHtml(label) + '</div>' +
        '<div class="kpi-info-sub">' +
          '<span class="kpi-legenda"><span class="kpi-dot" style="background:' + leg1Cor + '"></span>' + escHtml(leg1Label) + ': <span class="kpi-legenda-num">' + leg1Val + '</span></span><br>' +
          '<span class="kpi-legenda"><span class="kpi-dot" style="background:' + leg2Cor + '"></span>' + escHtml(leg2Label) + ': <span class="kpi-legenda-num">' + leg2Val + '</span></span>' +
        '</div>' +
      '</div>' +
    '</div>';
}

function kpiCardSimples(valorCentro, label, sub, pct) {
  const off = (263.9 * (1 - pct)).toFixed(1);
  return '' +
    '<div class="relatorio-kpi-dash">' +
      '<div class="kpi-anel-wrap">' +
        '<svg class="kpi-anel" viewBox="0 0 100 100" aria-hidden="true">' +
          '<circle cx="50" cy="50" r="42" fill="none" stroke="var(--oab-cinza-suave)" stroke-width="10"/>' +
          '<circle cx="50" cy="50" r="42" fill="none" stroke="var(--oab-azul-md)" stroke-width="10" stroke-linecap="round" stroke-dasharray="263.9" stroke-dashoffset="' + off + '" transform="rotate(-90 50 50)"/>' +
        '</svg>' +
        '<div class="kpi-anel-valor">' + valorCentro + '</div>' +
      '</div>' +
      '<div class="kpi-info">' +
        '<div class="kpi-info-label">' + escHtml(label) + '</div>' +
        '<div class="kpi-info-sub">' + escHtml(sub) + '</div>' +
      '</div>' +
    '</div>';
}

/* ── Produção por órgão ──────────────────────────────────────── */

function renderProducaoPorOrgao(dados) {
  const lista = dados.porOrgao || [];
  if (!lista.length) {
    return '<section class="section" id="sec-producao"><h2>Produção por Órgão</h2><div class="legal-block"><div class="relatorio-vazio">Sem dados.</div></div></section>';
  }
  let cards = '';
  lista.forEach(function (o) {
    let linhas = '';
    Object.keys(o.tipos || {}).forEach(function (tipo) {
      const t = o.tipos[tipo];
      linhas +=
        '<tr>' +
          '<td>' + escHtml(tipo) + '</td>' +
          '<td class="num">' + t.sessoes + '</td>' +
          '<td class="num">' + t.apreciacoes + '</td>' +
          '<td class="num">' + fmtNum(t.media) + '</td>' +
        '</tr>';
    });
    cards +=
      '<div class="relatorio-orgao-card">' +
        '<h4>' + escHtml(o.nome) + '</h4>' +
        '<div class="relatorio-orgao-metricas">' +
          '<div class="relatorio-mini"><div class="v">' + o.processosDistintos + '</div><div class="l">Processos</div></div>' +
          '<div class="relatorio-mini"><div class="v">' + o.apreciacoes + '</div><div class="l">Apreciações</div></div>' +
          '<div class="relatorio-mini"><div class="v">' + o.sessoesTotal + '</div><div class="l">Sessões</div></div>' +
        '</div>' +
        '<div class="tabela-scroll">' +
          '<table class="tabela-producao">' +
            '<colgroup><col style="width:26%"><col style="width:18%"><col style="width:22%"><col style="width:34%"></colgroup>' +
            '<thead><tr><th>Tipo de sessão</th><th class="num">Sessões</th><th class="num">Apreciações</th><th class="num">Média por sessão</th></tr></thead>' +
            '<tbody>' + linhas + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';
  });
  return '<section class="section" id="sec-producao"><h2>Produção por Órgão</h2><div class="legal-block"><div class="relatorio-orgaos">' + cards + '</div></div></section>';
}

/* ── Plurianual (SVG) ────────────────────────────────────────── */

function renderPlurianual(dados) {
  return '<section class="section" id="sec-plurianual"><h2>Apreciações por Ano e Órgão</h2><div class="legal-block">' + gerarSvgPlurianual(dados.plurianual) + '</div></section>';
}

function gerarSvgPlurianual(pl) {
  if (!pl || !pl.anos || pl.anos.length === 0 || !pl.series || pl.series.length === 0) {
    return '<div class="relatorio-vazio">Sem dados plurianuais registrados.</div>';
  }
  const W = 760, H = 300, M = { top: 24, right: 24, bottom: 44, left: 56 };
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;

  let maxVal = 0;
  pl.series.forEach(function (s) { s.valores.forEach(function (v) { if (v > maxVal) maxVal = v; }); });
  maxVal = Math.max(1, maxVal);
  const passo = Math.pow(10, Math.floor(Math.log10(maxVal)));
  maxVal = Math.ceil(maxVal / passo) * passo;

  function x(i) { return M.left + (pl.anos.length === 1 ? innerW / 2 : (innerW * i) / (pl.anos.length - 1)); }
  function y(v) { return M.top + innerH - (innerH * v) / maxVal; }

  const cores = ['#004480', '#ff0000', '#2e7d32', '#9e9e9e', '#1e64a1', '#cc0000'];
  let svg = '<svg class="relatorio-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Apreciações por ano e órgão">';

  const linhas = 5;
  for (let i = 0; i <= linhas; i++) {
    const v = (maxVal * i) / linhas;
    const yy = y(v);
    svg += '<line x1="' + M.left + '" y1="' + yy + '" x2="' + (W - M.right) + '" y2="' + yy + '" stroke="#e0e0e0" stroke-width="1"/>';
    svg += '<text x="' + (M.left - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#757575">' + Math.round(v) + '</text>';
  }

  pl.anos.forEach(function (ano, i) {
    svg += '<text x="' + x(i) + '" y="' + (H - M.bottom + 22) + '" text-anchor="middle" font-size="11" fill="#616161">' + ano + '</text>';
  });

  pl.series.forEach(function (s, si) {
    const cor = cores[si % cores.length];
    const pontos = s.valores.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ');
    svg += '<polyline fill="none" stroke="' + cor + '" stroke-width="2.5" points="' + pontos + '"/>';
    s.valores.forEach(function (v, i) {
      svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="' + cor + '"/>';
      if (v > 0) {
        svg += '<text x="' + x(i) + '" y="' + (y(v) - 8) + '" text-anchor="middle" font-size="10" fill="' + cor + '">' + v + '</text>';
      }
    });
  });

  const legX = M.left;
  const legY = H - 10;
  pl.series.forEach(function (s, si) {
    const cor = cores[si % cores.length];
    const lx = legX + si * 170;
    svg += '<rect x="' + lx + '" y="' + (legY - 10) + '" width="12" height="12" fill="' + cor + '"/>';
    svg += '<text x="' + (lx + 18) + '" y="' + legY + '" font-size="11" fill="#424242">' + escHtml(s.orgao) + '</text>';
  });

  svg += '</svg>';
  return svg;
}

/* ── Relatores ───────────────────────────────────────────────── */

function renderRelatores(dados) {
  const lista = dados.relatores || [];
  let corpo = '';
  if (!lista.length) {
    corpo = '<div class="relatorio-vazio">Nenhuma apreciação registrada no ano.</div>';
  } else {
    let linhas = '';
    lista.forEach(function (r) {
      linhas +=
        '<tr>' +
          '<td>' + escHtml(r.nome) + '</td>' +
          '<td>' + escHtml((r.orgaos || []).join(', ')) + '</td>' +
          '<td class="num">' + r.quantidade + '</td>' +
          '<td class="num">' + fmtPct(r.percentual) + '</td>' +
        '</tr>';
    });
    corpo =
      '<table>' +
        '<thead><tr><th>Relator</th><th>Órgão(s)</th><th class="num">Apreciações</th><th class="num">%</th></tr></thead>' +
        '<tbody>' + linhas + '</tbody>' +
      '</table>';
  }
  return '<section class="section" id="sec-relatores"><h2>Relatores no Ano</h2><div class="legal-block">' + corpo + '</div></section>';
}

/* ── Membros (dois blocos por órgão) ─────────────────────────── */

function renderMembros(dados) {
  const m = dados.membros || { deliberativo: [], pleno: [] };

  function bloco(titulo, lista) {
    let corpo;
    if (!lista || !lista.length) {
      corpo = '<div class="relatorio-vazio">Sem participação registrada no ano.</div>';
    } else {
      let linhas = '';
      lista.forEach(function (x) {
        linhas +=
          '<tr>' +
            '<td>' + escHtml(x.nome) + '</td>' +
            '<td>' + escHtml((x.cargos || []).join(', ')) + '</td>' +
            '<td class="num">' + x.quantidade + '</td>' +
          '</tr>';
      });
      corpo =
        '<table>' +
          '<thead><tr><th>Membro</th><th>Atuação</th><th class="num">Sessões</th></tr></thead>' +
          '<tbody>' + linhas + '</tbody>' +
        '</table>';
    }
    return '<h3>' + escHtml(titulo) + '</h3>' + corpo;
  }

  return '' +
    '<section class="section" id="sec-membros">' +
      '<h2>Membros Participantes</h2>' +
      '<div class="legal-block">' +
        bloco('Órgão Deliberativo do SDP', m.deliberativo) +
        '<div style="margin-top:24px;"></div>' +
        bloco('Pleno do SDP', m.pleno) +
      '</div>' +
    '</section>';
}

/* ── Procuradores ────────────────────────────────────────────── */

function renderProcuradores(dados) {
  const lista = dados.procuradores || [];
  let corpo;
  if (!lista.length) {
    corpo = '<div class="relatorio-vazio">Sem participação registrada no ano.</div>';
  } else {
    let linhas = '';
    lista.forEach(function (p) {
      linhas +=
        '<tr>' +
          '<td>' + escHtml(p.nome) + '</td>' +
          '<td class="num">' + p.quantidade + '</td>' +
          '<td class="num">' + fmtPct(p.percentual) + '</td>' +
        '</tr>';
    });
    corpo =
      '<table>' +
        '<thead><tr><th>Procurador</th><th class="num">Sessões</th><th class="num">%</th></tr></thead>' +
        '<tbody>' + linhas + '</tbody>' +
      '</table>';
  }
  return '<section class="section" id="sec-procuradores"><h2>Procuradores Participantes</h2><div class="legal-block">' + corpo + '</div></section>';
}

/* ── Processos apreciados ────────────────────────────────────── */

function renderProcessosApreciados(dados) {
  const lista = dados.processosApreciados || [];
  let corpo;
  if (!lista.length) {
    corpo = '<div class="relatorio-vazio">Nenhum processo apreciado no ano.</div>';
  } else {
    let linhas = '';
    lista.forEach(function (p) {
      let chips = '';
      (p.apreciacoes || []).forEach(function (a) {
        chips += '<span class="chip-base chip-suave-blue">' + escHtml(a.orgao) + ' · ' + escHtml(a.tipo) + ' · ' + escHtml(a.data) + '</span>';
      });
      linhas +=
        '<tr>' +
          '<td>' + escHtml(p.numero) + '</td>' +
          '<td class="num">' + p.quantidade + '</td>' +
          '<td><div class="chips-wrap">' + chips + '</div></td>' +
        '</tr>';
    });
    corpo =
      '<table>' +
        '<thead><tr><th>Processo</th><th class="num">Apreciações</th><th>Detalhes</th></tr></thead>' +
        '<tbody>' + linhas + '</tbody>' +
      '</table>';
  }
  return '<section class="section" id="sec-processos"><h2>Processos Apreciados no Ano</h2><div class="legal-block">' + corpo + '</div></section>';
}

/* ── Outros anos (navegação) ─────────────────────────────────── */

function renderOutrosAnos(dados) {
  const k = dados.kpis;
  const anos = dados.anosDisponiveis || [];
  const anoAtual = k.ano;

  // Se só existe o ano atual, não mostra a seção
  if (!anos.length) return '';

  let botoes = '';
  anos.forEach(function (ano) {
    const ehAtual = (Number(ano) === Number(anoAtual));
    if (ehAtual) {
      botoes +=
        '<span class="relatorio-ano-btn relatorio-ano-atual" aria-current="page">' +
          ano +
        '</span>';
    } else {
      botoes +=
        '<a class="relatorio-ano-btn" href="report.html?ano=' + encodeURIComponent(ano) + '">' +
          ano +
        '</a>';
    }
  });

  return '' +
    '<section class="section" id="sec-outros-anos">' +
      '<h2>Outros Anos</h2>' +
      '<div class="legal-block">' +
        '<div class="relatorio-anos">' + botoes + '</div>' +
      '</div>' +
    '</section>';
}

/**
 * Inicializa o scrollspy da sidebar (espelha o JS do guide.html).
 * Gera o navList a partir das .section / h2 / h3 do relatório e
 * destaca o item ativo conforme a rolagem.
 * Deve ser chamado após o HTML do relatório ser injetado no DOM.
 */
function initScrollspy() {
  const navList = document.getElementById('navList');
  const sections = document.querySelectorAll('.section');
  if (!navList || !sections.length) return;

  const items = [];
  sections.forEach(section => {
    const id = section.id;
    const h2 = section.querySelector('h2');
    if (h2) items.push({ id, text: h2.textContent, level: 2 });
    section.querySelectorAll('h3').forEach(h3 => {
      let h3Id = h3.id;
      if (!h3Id) {
        h3Id = h3.textContent.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        h3.id = h3Id;
      }
      items.push({ id: h3Id, text: h3.textContent, level: 3 });
    });
  });

  let html = '';
  items.forEach(item => {
    html += '<li class="nav-item level-' + item.level + '"><a href="#' + item.id + '" data-target="' + item.id + '">' + escHtml(item.text) + '</a></li>';
  });
  navList.innerHTML = html;

  const navLinks = navList.querySelectorAll('a');

  function updateActiveLink(id) {
    navLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('data-target') === id);
    });
  }

  function onScroll() {
    let currentId = null;
    let minDist = Infinity;
    const targets = document.querySelectorAll('.section h2, .section h3');
    targets.forEach(el => {
    // o item de nível 2 do menu usa o id da section, não do h2
    const id = el.tagName === 'H2' ? el.closest('.section').id : el.id;
    if (!id) return;
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(rect.top);
      if (dist < minDist) { minDist = dist; currentId = id; }
    });
    if (currentId) updateActiveLink(currentId);
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => { onScroll(); ticking = false; });
      ticking = true;
    }
  });

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-target');
      const target = document.getElementById(targetId);
      if (target) { updateActiveLink(targetId); target.scrollIntoView({ behavior: 'smooth' }); }
    });
  });

  const firstSection = document.querySelector('.section');
  if (firstSection) updateActiveLink(firstSection.id);
  setTimeout(onScroll, 150);
}
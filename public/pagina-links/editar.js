/* Modo edição da página de links: a própria página, aberta dentro do
 * editor do portal (pagina-links/index.html?editar=1). Só carrega lá:
 * o visitante nunca baixa este arquivo.
 *
 *   arrastar  muda o card de lugar; os outros se ajeitam (sem buracos)
 *   barra     escolhe o tamanho: 1×1, 2×1, 1×2, 2×2 ou Botão
 *   clicar    seleciona o card; o portal abre o painel para editá-lo
 *
 * Usa o motor do mosaico do pagina.js (window.__ovl) e avisa o portal por
 * postMessage: "overso-links-layout" (arrumação nova do dispositivo atual)
 * e "overso-links-selecionar" (card clicado).
 */
(function () {
  "use strict";

  var ovl = window.__ovl;
  if (!ovl) return;

  var NOMES = { p: "1×1", l: "2×1", a: "1×2", g: "2×2", b: "Botão" };
  var DICAS = {
    p: "Card pequeno (1×1)",
    l: "Card largo (2×1)",
    a: "Card alto (1×2)",
    g: "Card grande (2×2)",
    b: "Botão: linha inteira"
  };
  var selecionado = null;
  var arrasto = null;

  function pai(msg) {
    if (window.parent !== window) window.parent.postMessage(msg, location.origin);
  }

  function copia(blocos) {
    return blocos.map(function (b) {
      return { id: b.id, t: b.t, w: b.w, h: b.h, x: b.x, y: b.y };
    });
  }

  function achar(blocos, id) {
    for (var i = 0; i < blocos.length; i++) if (blocos[i].id === id) return blocos[i];
    return null;
  }

  function salvar() {
    var layout = {};
    ovl.estado.blocos.forEach(function (b) {
      layout[b.id] = { x: b.x, y: b.y, t: b.t };
    });
    pai({ tipo: "overso-links-layout", disp: ovl.estado.disp, layout: layout });
    ovl.postarAltura();
  }

  /* Medidas da grade na tela: onde começa, largura da coluna e altura da
     linha, já com o espaço entre elas. */
  function grade() {
    var lista = ovl.estado.lista;
    var r = lista.getBoundingClientRect();
    var cs = getComputedStyle(lista);
    var vaoC = parseFloat(cs.columnGap) || 0;
    var vaoL = parseFloat(cs.rowGap) || 0;
    var cols = ovl.COLUNAS[ovl.estado.disp];
    return {
      left: r.left,
      top: r.top,
      cols: cols,
      colW: (r.width + vaoC) / cols,
      rowH: (parseFloat(cs.gridAutoRows) || 64) + vaoL
    };
  }

  function marcarSelecao() {
    var li = ovl.estado.li;
    Object.keys(li).forEach(function (id) {
      li[id].classList.toggle("selecionado", id === selecionado);
    });
  }

  function atualizarBarra(li) {
    var t = li.getAttribute("data-t");
    var botoes = li.querySelectorAll(".ferramentas button");
    for (var i = 0; i < botoes.length; i++) {
      botoes[i].setAttribute("aria-pressed", botoes[i].getAttribute("data-tam") === t ? "true" : "false");
    }
  }

  function mudarTamanho(id, t) {
    var disp = ovl.estado.disp;
    var cols = ovl.COLUNAS[disp];
    var blocos = copia(ovl.estado.blocos);
    var b = achar(blocos, id);
    if (!b || b.t === t) return;
    var wh = ovl.dimensoes(t, disp);
    b.t = t;
    b.w = Math.min(wh[0], cols);
    b.h = wh[1];
    b.x = Math.min(b.x, cols - b.w);
    ovl.compactar(blocos, b);
    ovl.compactar(blocos);
    ovl.estado.blocos = blocos;
    ovl.aplicarBlocos(blocos);
    decorar();
    salvar();
  }

  /* ── Arrastar ─────────────────────────────────────────────────────── */

  function comecar(ev, id, li) {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.target.closest && ev.target.closest(".ferramentas")) return;
    // Sem isto o navegador seleciona texto ou começa a arrastar o link.
    ev.preventDefault();
    var r = li.getBoundingClientRect();
    arrasto = {
      id: id,
      li: li,
      x0: ev.clientX,
      y0: ev.clientY,
      dx: ev.clientX - r.left,
      dy: ev.clientY - r.top,
      ativo: false,
      alvo: null,
      base: null,
      atual: null,
      lugar: null
    };
    if (li.setPointerCapture) {
      try {
        li.setPointerCapture(ev.pointerId);
      } catch (e) {
        // sem captura, o arrasto ainda funciona dentro da página
      }
    }
    li.addEventListener("pointermove", mover);
    li.addEventListener("pointerup", soltar);
    li.addEventListener("pointercancel", cancelar);
  }

  function iniciar() {
    var a = arrasto;
    a.ativo = true;
    a.base = copia(ovl.estado.blocos);
    a.atual = a.base;
    a.li.classList.add("arrastando");
    a.lugar = document.createElement("li");
    a.lugar.className = "lugar";
    a.lugar.setAttribute("aria-hidden", "true");
    ovl.estado.lista.appendChild(a.lugar);
    selecionar(a.id, true);
  }

  function posicionarLugar(b) {
    arrasto.lugar.style.gridColumn = b.x + 1 + " / span " + b.w;
    arrasto.lugar.style.gridRow = b.y + 1 + " / span " + b.h;
  }

  function mover(ev) {
    var a = arrasto;
    if (!a) return;
    if (!a.ativo) {
      if (Math.abs(ev.clientX - a.x0) + Math.abs(ev.clientY - a.y0) < 6) return;
      iniciar();
    }
    ev.preventDefault();
    a.px = ev.clientX;
    a.py = ev.clientY;
    acompanhar(ev.clientX, ev.clientY);
    rolarPerto(ev.clientY);
  }

  /* A página rola dentro da tela do aparelho: chegando perto da borda de
     cima ou de baixo com o card, ela rola sozinha (mais rápido quanto mais
     perto), e o card continua acompanhando o mouse. */
  var rolando = null;
  function rolarPerto(y) {
    var zona = 80;
    var alto = window.innerHeight;
    var v = y < zona ? -Math.ceil(((zona - y) / zona) * 18) : y > alto - zona ? Math.ceil(((y - (alto - zona)) / zona) * 18) : 0;
    if (!v) {
      if (rolando) cancelAnimationFrame(rolando.id);
      rolando = null;
      return;
    }
    if (rolando) {
      rolando.v = v;
      return;
    }
    rolando = { v: v, id: 0 };
    var passo = function () {
      if (!rolando || !arrasto || !arrasto.ativo) {
        rolando = null;
        return;
      }
      window.scrollBy(0, rolando.v);
      acompanhar(arrasto.px, arrasto.py);
      rolando.id = requestAnimationFrame(passo);
    };
    rolando.id = requestAnimationFrame(passo);
  }

  function acompanhar(clientX, clientY) {
    var a = arrasto;
    var ev = { clientX: clientX, clientY: clientY };
    var g = grade();
    var meu = achar(a.base, a.id);
    var x = Math.round((ev.clientX - a.dx - g.left) / g.colW);
    var y = Math.round((ev.clientY - a.dy - g.top) / g.rowH);
    x = Math.max(0, Math.min(g.cols - meu.w, x));
    y = Math.max(0, y);
    if (!a.alvo || a.alvo.x !== x || a.alvo.y !== y) {
      a.alvo = { x: x, y: y };
      var blocos = copia(a.base);
      var b = achar(blocos, a.id);
      b.x = x;
      b.y = y;
      ovl.compactar(blocos, b);
      a.atual = blocos;
      ovl.aplicarBlocos(blocos);
      posicionarLugar(b);
    }
    // O card segue o dedo/mouse a partir do lugar que ele ocupa agora.
    var atual = achar(a.atual, a.id);
    var esq = g.left + atual.x * g.colW;
    var topo = g.top + atual.y * g.rowH;
    a.li.style.transform = "translate(" + (ev.clientX - a.dx - esq) + "px, " + (ev.clientY - a.dy - topo) + "px)";
  }

  function encerrar() {
    var a = arrasto;
    if (rolando) cancelAnimationFrame(rolando.id);
    rolando = null;
    a.li.removeEventListener("pointermove", mover);
    a.li.removeEventListener("pointerup", soltar);
    a.li.removeEventListener("pointercancel", cancelar);
    a.li.classList.remove("arrastando");
    a.li.style.transform = "";
    if (a.lugar) a.lugar.remove();
    arrasto = null;
  }

  function soltar() {
    var a = arrasto;
    if (!a) return;
    if (!a.ativo) {
      // Foi um clique, não um arrasto: seleciona para editar.
      encerrar();
      selecionar(a.id, true);
      return;
    }
    var final = a.atual || a.base;
    ovl.compactar(final);
    ovl.estado.blocos = final;
    ovl.aplicarBlocos(final);
    encerrar();
    salvar();
  }

  function cancelar() {
    var a = arrasto;
    if (!a) return;
    if (a.ativo && a.base) {
      ovl.estado.blocos = a.base;
      ovl.aplicarBlocos(a.base);
    }
    encerrar();
  }

  /* ── Seleção e barra de tamanhos ──────────────────────────────────── */

  function selecionar(id, avisarPortal) {
    selecionado = id;
    marcarSelecao();
    if (avisarPortal) pai({ tipo: "overso-links-selecionar", id: id });
  }

  function decorar() {
    var e = ovl.estado;
    var itens = {};
    e.itens.forEach(function (i) {
      itens[i.id] = i;
    });
    Object.keys(e.li).forEach(function (id) {
      var li = e.li[id];
      if (!li.__ovlDecorado) {
        li.__ovlDecorado = true;
        var item = itens[id];
        if (item && item.tipo !== "titulo") {
          var barra = document.createElement("div");
          barra.className = "ferramentas";
          barra.setAttribute("role", "toolbar");
          barra.setAttribute("aria-label", "Tamanho do card");
          ["p", "l", "a", "g", "b"].forEach(function (t) {
            var b = document.createElement("button");
            b.type = "button";
            b.textContent = NOMES[t];
            b.title = DICAS[t];
            b.setAttribute("data-tam", t);
            b.addEventListener("pointerdown", function (ev) {
              ev.stopPropagation();
            });
            b.addEventListener("click", function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              mudarTamanho(id, t);
            });
            barra.appendChild(b);
          });
          li.appendChild(barra);
        }
        if (li.classList.contains("oculto")) {
          var selo = document.createElement("span");
          selo.className = "selo-oculto";
          selo.textContent = "Oculto";
          li.appendChild(selo);
        }
        // Card com link: o navegador tem o "arrastar link" próprio (levar o
        // endereço para outra aba), que cancelava o arrasto do mosaico.
        // Aqui dentro ele fica desligado, no link e nas imagens.
        var nativos = li.querySelectorAll("a, img");
        for (var n = 0; n < nativos.length; n++) nativos[n].setAttribute("draggable", "false");
        li.addEventListener("dragstart", function (ev) {
          ev.preventDefault();
        });
        li.addEventListener("pointerdown", function (ev) {
          comecar(ev, id, li);
        });
      }
      atualizarBarra(li);
    });
    marcarSelecao();
  }

  window.__ovlEditor = {
    decorar: decorar,
    selecionar: function (id) {
      selecionar(id, false);
    }
  };

  // O pagina.js pode ter desenhado a página antes deste arquivo chegar.
  if (ovl.estado.lista) decorar();
})();

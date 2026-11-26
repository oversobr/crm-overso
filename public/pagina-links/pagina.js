/* Página de links da OVERSO (links.overso.co/<cliente>).
 *
 * JavaScript puro, sem build e sem biblioteca: a página precisa abrir rápido
 * no navegador do Instagram, num 4G ruim. Funciona em dois modos:
 *
 *   público   links.overso.co/<slug>: busca a página no Supabase pela função
 *             links_abrir(), que já conta a visita, e conta cada clique pela
 *             links_clique().
 *   prévia    /pagina-links/index.html?previa=1 dentro do portal: o editor
 *             manda os dados por postMessage a cada mudança. Nada é contado
 *             e os botões não navegam.
 *
 * Tudo o que vem do banco é tratado como texto (textContent, nunca
 * innerHTML), e endereço só vira link se for http(s), mailto: ou tel:.
 *
 * Ícones das redes: Phosphor Icons (MIT), peso "fill", os mesmos do portal.
 */
(function () {
  "use strict";

  var ICONES = {
      "instagram": "M176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24ZM128,176a48,48,0,1,1,48-48A48.05,48.05,0,0,1,128,176Zm60-96a12,12,0,1,1,12-12A12,12,0,0,1,188,80Zm-28,48a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z",
      "whatsapp": "M152.58,145.23l23,11.48A24,24,0,0,1,152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155ZM232,128A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-40,24a8,8,0,0,0-4.42-7.16l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88A40,40,0,0,0,192,152Z",
      "tiktok": "M232,80v40a8,8,0,0,1-8,8,103.25,103.25,0,0,1-48-11.71V156a76,76,0,0,1-152,0c0-36.9,26.91-69.52,62.6-75.88A8,8,0,0,1,96,88v42.69a8,8,0,0,1-4.57,7.23A20,20,0,1,0,120,156V24a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8,48.05,48.05,0,0,0,48,48A8,8,0,0,1,232,80Z",
      "youtube": "M234.33,69.52a24,24,0,0,0-14.49-16.4C185.56,39.88,131,40,128,40s-57.56-.12-91.84,13.12a24,24,0,0,0-14.49,16.4C19.08,79.5,16,97.74,16,128s3.08,48.5,5.67,58.48a24,24,0,0,0,14.49,16.41C69,215.56,120.4,216,127.34,216h1.32c6.94,0,58.37-.44,91.18-13.11a24,24,0,0,0,14.49-16.41c2.59-10,5.67-28.22,5.67-58.48S236.92,79.5,234.33,69.52Zm-73.74,65-40,28A8,8,0,0,1,108,156V100a8,8,0,0,1,12.59-6.55l40,28a8,8,0,0,1,0,13.1Z",
      "facebook": "M232,128a104.16,104.16,0,0,1-91.55,103.26,4,4,0,0,1-4.45-4V152h24a8,8,0,0,0,8-8.53,8.17,8.17,0,0,0-8.25-7.47H136V112a16,16,0,0,1,16-16h16a8,8,0,0,0,8-8.53A8.17,8.17,0,0,0,167.73,80H152a32,32,0,0,0-32,32v24H96a8,8,0,0,0-8,8.53A8.17,8.17,0,0,0,96.27,152H120v75.28a4,4,0,0,1-4.44,4A104.15,104.15,0,0,1,24.07,124.09c2-54,45.74-97.9,99.78-100A104.12,104.12,0,0,1,232,128Z",
      "linkedin": "M216,24H40A16,16,0,0,0,24,40V216a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V40A16,16,0,0,0,216,24ZM96,176a8,8,0,0,1-16,0V112a8,8,0,0,1,16,0ZM88,96a12,12,0,1,1,12-12A12,12,0,0,1,88,96Zm96,80a8,8,0,0,1-16,0V140a20,20,0,0,0-40,0v36a8,8,0,0,1-16,0V112a8,8,0,0,1,15.79-1.78A36,36,0,0,1,184,140Z",
      "x": "M215,219.85a8,8,0,0,1-7,4.15H160a8,8,0,0,1-6.75-3.71l-40.49-63.63L53.92,221.38a8,8,0,0,1-11.84-10.76l61.77-68L41.25,44.3A8,8,0,0,1,48,32H96a8,8,0,0,1,6.75,3.71l40.49,63.63,58.84-64.72a8,8,0,0,1,11.84,10.76l-61.77,67.95,62.6,98.38A8,8,0,0,1,215,219.85Z",
      "threads": "M138.62,128a53.54,53.54,0,0,1,13.1,1.63c-.57,8.21-3.34,15-8.11,19.61A23.89,23.89,0,0,1,127,156c-11.87,0-15-7.58-15-12.07C112,133,125.8,128,138.62,128ZM224,128c0,65.12-35.89,104-96,104S32,193.12,32,128,67.89,24,128,24,224,62.88,224,128ZM72,128c0-43.07,18.32-64,56-64,26.34,0,43,10.08,50.81,30.83a8,8,0,0,0,15-5.66C180.9,55.14,150.9,48,128,48c-26.1,0-45.52,8.7-57.72,25.86C60.8,87.19,56,105.4,56,128s4.8,40.81,14.28,54.14C82.48,199.3,101.9,208,128,208c24.45,0,39.82-8.8,48.41-16.18,10.76-9.25,17.19-21.89,17.19-33.82,0-14.3-6.59-26.79-18.56-35.17a54.16,54.16,0,0,0-7.77-4.5c-2.09-14.65-10-25.75-22.34-31.07C130.43,81,112,83.93,101.21,94.19a8,8,0,0,0,11,11.62c5.43-5.14,16.79-8,26.4-3.85a20.05,20.05,0,0,1,10.77,10.92,68.89,68.89,0,0,0-10.76-.85C113.53,112,96,125.15,96,143.93c0,16.27,13,28.07,31,28.07a40,40,0,0,0,27.75-11.29c4.7-4.59,10.11-12.2,12.17-24A25.55,25.55,0,0,1,177.6,158c0,13.71-15.76,34-49.6,34C90.32,192,72,171.07,72,128Z",
      "pinterest": "M240,128.7c-.38,56.49-46.46,102.73-102.94,103.29a104.16,104.16,0,0,1-25.94-3,4,4,0,0,1-2.91-4.86l8.64-34.55A60.57,60.57,0,0,0,144,196c37,0,66.7-33.45,63.81-73.36A72,72,0,1,0,69.24,155,8,8,0,0,0,80,159.29a8.19,8.19,0,0,0,4-10.49,56,56,0,1,1,107.86-24.93C194,154.4,171.73,180,144,180a44.87,44.87,0,0,1-23.14-6.44l14.9-59.62a8,8,0,0,0-15.52-3.88L93.38,217.51a4,4,0,0,1-5.71,2.59A104,104,0,0,1,32,126.88C32.6,70.52,78.67,24.52,135,24A104,104,0,0,1,240,128.7Z",
      "spotify": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm31.07,145.74a8,8,0,0,1-10.81,3.33,42.79,42.79,0,0,0-40.52,0,8,8,0,0,1-7.48-14.14,59.33,59.33,0,0,1,55.48,0A8,8,0,0,1,159.07,169.74Zm16-28a8,8,0,0,1-10.82,3.3,77.07,77.07,0,0,0-72.48,0,8,8,0,0,1-7.52-14.12,93,93,0,0,1,87.52,0A8,8,0,0,1,175.06,141.76Zm16-28a8,8,0,0,1-10.83,3.29,110.62,110.62,0,0,0-104.46,0,8,8,0,0,1-7.54-14.12,126.67,126.67,0,0,1,119.54,0A8,8,0,0,1,191.06,113.76Z",
      "telegram": "M228.88,26.19a9,9,0,0,0-9.16-1.57L17.06,103.93a14.22,14.22,0,0,0,2.43,27.21L72,141.45V200a15.92,15.92,0,0,0,10,14.83,15.91,15.91,0,0,0,17.51-3.73l25.32-26.26L165,220a15.88,15.88,0,0,0,10.51,4,16.3,16.3,0,0,0,5-.79,15.85,15.85,0,0,0,10.67-11.63L231.77,35A9,9,0,0,0,228.88,26.19ZM175.53,208,92.85,135.5l119-85.29Z",
      "email": "M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM98.71,128,40,181.81V74.19Zm11.84,10.85,12,11.05a8,8,0,0,0,10.82,0l12-11.05,58,53.15H52.57ZM157.29,128,216,74.18V181.82Z",
      "telefone": "M231.88,175.08A56.26,56.26,0,0,1,176,224C96.6,224,32,159.4,32,80A56.26,56.26,0,0,1,80.92,24.12a16,16,0,0,1,16.62,9.52l21.12,47.15,0,.12A16,16,0,0,1,117.39,96c-.18.27-.37.52-.57.77L96,121.45c7.49,15.22,23.41,31,38.83,38.51l24.34-20.71a8.12,8.12,0,0,1,.75-.56,16,16,0,0,1,15.17-1.4l.13.06,47.11,21.11A16,16,0,0,1,231.88,175.08Z",
      "site": "M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm78.36,64H170.71a135.28,135.28,0,0,0-22.3-45.6A88.29,88.29,0,0,1,206.37,88ZM216,128a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM128,43a115.27,115.27,0,0,1,26,45H102A115.11,115.11,0,0,1,128,43ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.88a140.84,140.84,0,0,1,0,48Zm50.35,61.6a135.28,135.28,0,0,0,22.3-45.6h35.66A88.29,88.29,0,0,1,148.41,213.6Z",
      "link": "M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM115.7,192.49a43.31,43.31,0,0,1-55-66.43l25.37-25.37a43.35,43.35,0,0,1,61.25,0,42.9,42.9,0,0,1,9.95,15.43,8,8,0,1,1-15,5.6A27.33,27.33,0,0,0,97.37,112L72,137.37a27.32,27.32,0,0,0,34.68,41.91,8,8,0,1,1,9,13.21Zm79.61-62.55-25.37,25.37A43,43,0,0,1,139.32,168h0a43.35,43.35,0,0,1-40.53-28.12,8,8,0,1,1,15-5.6A27.35,27.35,0,0,0,139.28,152h0a27.14,27.14,0,0,0,19.32-8L184,118.63a27.32,27.32,0,0,0-34.68-41.91,8,8,0,1,1-9-13.21,43.32,43.32,0,0,1,55,66.43Z"
  };

  var ICONE_COMPARTILHAR =
    "M216,112v96a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V112A16,16,0,0,1,56,96H80a8,8,0,0,1,0,16H56v96H200V112H176a8,8,0,0,1,0-16h24A16,16,0,0,1,216,112ZM93.66,69.66,120,43.31V136a8,8,0,0,0,16,0V43.31l26.34,26.35a8,8,0,0,0,11.32-11.32l-40-40a8,8,0,0,0-11.32,0l-40,40A8,8,0,0,0,93.66,69.66Z";

  var NOME_REDE = {
    instagram: "Instagram", whatsapp: "WhatsApp", tiktok: "TikTok", youtube: "YouTube",
    facebook: "Facebook", linkedin: "LinkedIn", x: "X (Twitter)", threads: "Threads",
    pinterest: "Pinterest", spotify: "Spotify", telegram: "Telegram", email: "E-mail",
    telefone: "Telefone", site: "Site", link: "Link"
  };

  /* Fontes que o editor oferece. Só estas carregam: o nome vem do banco e
     não pode virar um endereço qualquer. */
  var FONTES = {
    sistema: { familia: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    montserrat: { familia: '"Montserrat", system-ui, sans-serif', google: "Montserrat:wght@400;600;700" },
    inter: { familia: '"Inter", system-ui, sans-serif', google: "Inter:wght@400;600;700" },
    poppins: { familia: '"Poppins", system-ui, sans-serif', google: "Poppins:wght@400;600;700" },
    "dm-sans": { familia: '"DM Sans", system-ui, sans-serif', google: "DM+Sans:wght@400;600;700" },
    "space-grotesk": { familia: '"Space Grotesk", system-ui, sans-serif', google: "Space+Grotesk:wght@400;600;700" },
    playfair: { familia: '"Playfair Display", Georgia, serif', google: "Playfair+Display:wght@400;600;700" },
    lora: { familia: '"Lora", Georgia, serif', google: "Lora:wght@400;600;700" }
  };

  var RAIOS = { reto: "6px", suave: "14px", redondo: "999px" };

  var raiz = document.getElementById("raiz");
  var params = new URLSearchParams(location.search);
  var previa = params.has("previa");
  var config = window.LINKS_CONFIG || null;
  var visitante = idVisitante();
  var origem = origemDaVisita();
  var dispositivo = tipoDeDispositivo();
  var fonteCarregada = null;

  /* ── Utilidades ─────────────────────────────────────────────────── */

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  function svg(caminho, viewBox) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", viewBox || "0 0 256 256");
    s.setAttribute("fill", "currentColor");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", caminho);
    s.appendChild(p);
    return s;
  }

  function cor(valor, padrao) {
    return typeof valor === "string" && /^#[0-9a-f]{6}$/i.test(valor) ? valor : padrao;
  }

  /** Só http(s), e-mail e telefone viram link. */
  function urlSegura(valor) {
    if (typeof valor !== "string") return null;
    var v = valor.trim();
    if (/^(mailto:|tel:)/i.test(v)) return v;
    try {
      var u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
    } catch (e) {
      return null;
    }
  }

  /** Imagem só de https, e sem caracteres que escapem do url("…") do CSS. */
  function imagemSegura(valor) {
    var u = urlSegura(valor);
    return u && /^https:/i.test(u) && !/["'()\\\s]/.test(u) ? u : null;
  }

  function idVisitante() {
    try {
      var guardado = localStorage.getItem("ovl:v");
      if (guardado && /^[a-z0-9]{16,40}$/.test(guardado)) return guardado;
      var novo = aleatorio();
      localStorage.setItem("ovl:v", novo);
      return novo;
    } catch (e) {
      return aleatorio();
    }
  }

  function aleatorio() {
    var letras = "abcdefghijklmnopqrstuvwxyz0123456789";
    var bytes = new Uint8Array(24);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += letras[bytes[i] % letras.length];
    return s;
  }

  /* De onde veio a visita. O utm_source manda, depois o navegador embutido
     do app (o Instagram quase nunca manda referrer), depois o referrer. */
  function origemDaVisita() {
    var utm = (params.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9.\-]/g, "").slice(0, 40);
    if (utm) return utm === "ig" ? "instagram" : utm;
    var ua = navigator.userAgent || "";
    if (/Instagram/i.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    if (/LinkedInApp/i.test(ua)) return "linkedin";
    if (/Threads/i.test(ua)) return "threads";
    var ref = "";
    try {
      ref = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : "";
    } catch (e) {
      ref = "";
    }
    if (!ref || ref === location.hostname) return "direto";
    var host = ref.replace(/^www\./, "").replace(/^(l|lm|m|mobile)\./, "");
    if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return "facebook";
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return "whatsapp";
    if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(host)) return "x";
    if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host)) return "linkedin";
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
    if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok";
    if (/(^|\.)threads\.(net|com)$/.test(host)) return "threads";
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google";
    if (/(^|\.)bing\.com$/.test(host)) return "bing";
    return host.slice(0, 60);
  }

  function tipoDeDispositivo() {
    var ua = navigator.userAgent || "";
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) return "celular";
    // iPad novo se apresenta como Mac; o toque denuncia.
    if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return "tablet";
    return "computador";
  }

  function rpc(funcao, corpo) {
    return fetch(config.url.replace(/\/+$/, "") + "/rest/v1/rpc/" + funcao, {
      method: "POST",
      // keepalive: o clique é contado mesmo com o navegador já saindo da página.
      keepalive: funcao === "links_clique",
      headers: {
        "Content-Type": "application/json",
        apikey: config.chave,
        Authorization: "Bearer " + config.chave
      },
      body: JSON.stringify(corpo)
    });
  }

  function contarClique(item) {
    if (previa || !config || !item.id) return;
    try {
      rpc("links_clique", {
        p_item: item.id,
        p_visitante: visitante,
        p_origem: origem,
        p_dispositivo: dispositivo
      }).catch(function () {});
    } catch (e) {
      // Contar é bônus: o link abre de qualquer jeito.
    }
  }

  function idDoYoutube(url) {
    try {
      var u = new URL(url);
      var host = u.hostname.replace(/^www\.|^m\./, "");
      if (host === "youtu.be") return u.pathname.slice(1, 12);
      if (host === "youtube.com" || host === "youtube-nocookie.com") {
        if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
        var m = u.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
        if (m) return m[1];
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  function avisar(texto) {
    var a = el("div", "aviso-flutuante", texto);
    a.setAttribute("role", "status");
    document.body.appendChild(a);
    setTimeout(function () {
      a.remove();
    }, 2200);
  }

  /* ── Tema ───────────────────────────────────────────────────────── */

  function aplicarTema(tema) {
    tema = tema && typeof tema === "object" ? tema : {};
    var fundo = tema.fundo && typeof tema.fundo === "object" ? tema.fundo : {};
    var botao = tema.botao && typeof tema.botao === "object" ? tema.botao : {};
    var texto = cor(tema.texto, "#1c2e45");
    var corFundo = cor(fundo.cor, "#edf1f4");
    var corBotao = cor(botao.cor, "#ffffff");
    var textoBotao = cor(botao.texto, "#1c2e45");
    var s = raiz.style;

    s.backgroundImage = "";
    s.backgroundColor = corFundo;
    if (fundo.tipo === "degrade") {
      s.backgroundImage = "linear-gradient(165deg, " + corFundo + ", " + cor(fundo.cor2, corFundo) + ")";
    } else if (fundo.tipo === "imagem" && imagemSegura(fundo.imagem)) {
      s.backgroundImage = 'url("' + imagemSegura(fundo.imagem) + '")';
    }

    var veu = raiz.querySelector(".veu");
    if (veu) {
      var opacidade = fundo.tipo === "imagem" ? Math.max(0, Math.min(80, Number(fundo.veu) || 0)) / 100 : 0;
      veu.style.opacity = String(opacidade);
    }

    s.setProperty("--texto", texto);
    s.setProperty("--texto-suave", "color-mix(in srgb, " + texto + " 78%, transparent)");
    s.setProperty("--raio", RAIOS[botao.raio] || RAIOS.suave);

    var estilo = botao.estilo || "cheio";
    if (estilo === "contorno") {
      s.setProperty("--btn-fundo", "transparent");
      s.setProperty("--btn-texto", corBotao);
      s.setProperty("--btn-borda", corBotao);
      s.setProperty("--btn-sombra", "none");
    } else if (estilo === "sombra") {
      s.setProperty("--btn-fundo", corBotao);
      s.setProperty("--btn-texto", textoBotao);
      s.setProperty("--btn-borda", texto);
      s.setProperty("--btn-sombra", "4px 4px 0 " + texto);
    } else if (estilo === "vidro") {
      s.setProperty("--btn-fundo", "color-mix(in srgb, " + corBotao + " 18%, transparent)");
      s.setProperty("--btn-texto", textoBotao);
      s.setProperty("--btn-borda", "color-mix(in srgb, " + corBotao + " 35%, transparent)");
      s.setProperty("--btn-sombra", "0 4px 18px rgba(0, 0, 0, 0.12)");
    } else {
      s.setProperty("--btn-fundo", corBotao);
      s.setProperty("--btn-texto", textoBotao);
      s.setProperty("--btn-borda", "transparent");
      s.setProperty("--btn-sombra", "0 1px 3px rgba(0, 0, 0, 0.12)");
    }

    var fonte = FONTES[tema.fonte] || FONTES.sistema;
    s.setProperty("--fonte", fonte.familia);
    if (fonte.google && fonteCarregada !== fonte.google) {
      fonteCarregada = fonte.google;
      var link = document.getElementById("ovl-fonte") || el("link");
      link.id = "ovl-fonte";
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=" + fonte.google + "&display=swap";
      if (!link.parentNode) document.head.appendChild(link);
    }

    document.body.style.backgroundColor = corFundo;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", corFundo);
    // backdrop-filter do estilo vidro só no fim: ele é caro em celular fraco.
    raiz.setAttribute("data-estilo", estilo);
    raiz.setAttribute("data-raio", RAIOS[botao.raio] ? botao.raio : "suave");
  }

  /* ── Montagem ───────────────────────────────────────────────────── */

  function montarItem(item) {
    var li = el("li");

    if (item.tipo === "titulo") {
      li.appendChild(el("h2", "secao", item.titulo || ""));
      return li;
    }

    var url = urlSegura(item.url);
    if (!url) return null;

    if (item.tipo === "video") {
      var id = idDoYoutube(url);
      if (!id) return null;
      var caixa = el("div", "video");
      var play = el("button");
      play.type = "button";
      play.setAttribute("aria-label", "Assistir: " + (item.titulo || "vídeo"));
      play.style.backgroundImage = 'url("https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hqdefault.jpg")';
      play.addEventListener("click", function () {
        if (previa) return;
        contarClique(item);
        var f = el("iframe");
        f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=1&rel=0";
        f.title = item.titulo || "Vídeo do YouTube";
        f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        f.setAttribute("allowfullscreen", "");
        caixa.replaceChildren(f);
      });
      caixa.appendChild(play);
      li.appendChild(caixa);
      if (item.titulo) li.appendChild(el("p", "video-titulo", item.titulo));
      return li;
    }

    var a = el("a", "botao");
    a.href = url;
    a.rel = "noopener";
    if (item.destaque === "pulsar" || item.destaque === "balancar") a.setAttribute("data-destaque", item.destaque);

    // Imagem grande: o botão vira card, com a imagem em cima e o texto embaixo.
    var imagemGrande = imagemSegura(item.imagem);
    if (imagemGrande) {
      a.className = "botao card";
      var capa = el("img", "capa");
      capa.src = imagemGrande;
      capa.alt = "";
      capa.loading = "lazy";
      capa.decoding = "async";
      a.appendChild(capa);
      a.appendChild(el("span", "rotulo", item.titulo || url));
      a.addEventListener("click", function (e) {
        if (previa) {
          e.preventDefault();
          return;
        }
        contarClique(item);
      });
      li.appendChild(a);
      return li;
    }

    var icone = typeof item.icone === "string" ? item.icone.trim() : "";
    if (icone) {
      var caixaIcone = el("span", "icone");
      caixaIcone.setAttribute("aria-hidden", "true");
      var img = imagemSegura(icone);
      if (img) {
        // Miniatura de imagem: caixa maior e mais perto da borda que a do emoji.
        caixaIcone.className = "icone com-imagem";
        var i = el("img");
        i.src = img;
        i.alt = "";
        i.loading = "lazy";
        i.decoding = "async";
        caixaIcone.appendChild(i);
      } else {
        // Emoji (ou um símbolo curto): no máximo 4 caracteres visíveis.
        caixaIcone.textContent = Array.from(icone).slice(0, 4).join("");
      }
      a.appendChild(caixaIcone);
    }
    a.appendChild(el("span", "rotulo", item.titulo || url));

    a.addEventListener("click", function (e) {
      if (previa) {
        e.preventDefault();
        return;
      }
      contarClique(item);
    });

    li.appendChild(a);
    return li;
  }

  function montarRedes(redes) {
    var ul = el("ul", "redes");
    (Array.isArray(redes) ? redes : []).forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var url = urlSegura(r.url);
      if (!url) return;
      var li = el("li");
      var a = el("a");
      a.href = url;
      a.rel = "noopener";
      a.setAttribute("aria-label", NOME_REDE[r.rede] || "Link");
      a.title = NOME_REDE[r.rede] || "Link";
      a.appendChild(svg(ICONES[r.rede] || ICONES.link));
      a.addEventListener("click", function (e) {
        if (previa) e.preventDefault();
      });
      li.appendChild(a);
      ul.appendChild(li);
    });
    return ul.children.length ? ul : null;
  }

  function renderizar(dados) {
    raiz.classList.remove("carregando");
    raiz.removeAttribute("aria-busy");
    raiz.replaceChildren();
    raiz.appendChild(el("div", "veu"));
    aplicarTema(dados.tema);

    var coluna = el("div", "coluna");

    var compartilhar = el("button", "compartilhar");
    compartilhar.type = "button";
    compartilhar.setAttribute("aria-label", "Compartilhar esta página");
    compartilhar.title = "Compartilhar";
    compartilhar.appendChild(svg(ICONE_COMPARTILHAR));
    compartilhar.addEventListener("click", function () {
      if (previa) return;
      var endereco = location.origin + location.pathname;
      if (navigator.share) {
        navigator.share({ title: dados.titulo || "Links", url: endereco }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(endereco).then(function () {
          avisar("Link copiado");
        });
      }
    });
    coluna.appendChild(compartilhar);

    var avatar = imagemSegura(dados.avatar);
    if (avatar) {
      var img = el("img", "avatar");
      img.src = avatar;
      img.alt = dados.titulo || "";
      img.width = 96;
      img.height = 96;
      coluna.appendChild(img);
    } else if (dados.titulo) {
      coluna.appendChild(el("div", "avatar avatar-letra", Array.from(dados.titulo.trim())[0] || ""));
    }

    if (dados.titulo) coluna.appendChild(el("h1", "nome", dados.titulo));
    if (dados.bio) coluna.appendChild(el("p", "bio", dados.bio));

    var redes = montarRedes(dados.redes);
    if (redes) coluna.appendChild(redes);

    var lista = el("ul", "lista");
    (Array.isArray(dados.itens) ? dados.itens : []).forEach(function (item) {
      if (!item || typeof item !== "object") return;
      var li = montarItem(item);
      if (li) lista.appendChild(li);
    });
    coluna.appendChild(lista);

    var tema = dados.tema && typeof dados.tema === "object" ? dados.tema : {};
    if (tema.marca !== false) {
      var marca = el("a", "rodape", "Feito pela OVERSO");
      marca.href = "https://overso.co/?utm_source=links&utm_medium=rodape";
      marca.rel = "noopener";
      marca.addEventListener("click", function (e) {
        if (previa) e.preventDefault();
      });
      coluna.appendChild(marca);
    }

    raiz.appendChild(coluna);

    if (!previa) {
      document.title = dados.titulo || "Links";
      var desc = (dados.bio || "Todos os links num lugar só.").slice(0, 160);
      document.querySelector('meta[name="description"]').setAttribute("content", desc);
    }
  }

  function naoEncontrada(motivo) {
    raiz.classList.remove("carregando");
    raiz.removeAttribute("aria-busy");
    raiz.replaceChildren();
    var caixa = el("div", "nao-encontrada");
    caixa.appendChild(el("h1", null, motivo === "erro" ? "Não deu para abrir esta página" : "Página não encontrada"));
    caixa.appendChild(
      el(
        "p",
        null,
        motivo === "erro"
          ? "Confira sua conexão e tente de novo em instantes."
          : "Este endereço não tem uma página de links publicada."
      )
    );
    var link = el("a", null, motivo === "erro" ? "Tentar de novo" : "Conhecer a OVERSO");
    link.href = motivo === "erro" ? location.href : "https://overso.co";
    caixa.appendChild(link);
    raiz.appendChild(caixa);
    document.title = motivo === "erro" ? "Erro ao abrir" : "Página não encontrada";
  }

  /* ── Partida ────────────────────────────────────────────────────── */

  if (previa) {
    // O editor do portal é a única origem aceita: mesma origem desta página.
    window.addEventListener("message", function (e) {
      if (e.origin !== location.origin) return;
      var msg = e.data;
      if (msg && msg.tipo === "overso-links" && msg.dados && typeof msg.dados === "object") {
        renderizar(msg.dados);
      }
    });
    if (window.parent !== window) window.parent.postMessage({ tipo: "overso-links-pronta" }, location.origin);
    return;
  }

  // links.overso.co/<slug> ou, enquanto o subdomínio não existe,
  // portal.overso.co/l/<slug>. "?p=slug" serve para testar fora do domínio.
  var partes = location.pathname.split("/").filter(Boolean);
  if (partes[0] === "l") partes.shift();
  var slug = (params.get("p") || partes[0] || "").toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(slug) || !config || !config.url || !config.chave) {
    naoEncontrada();
    return;
  }

  rpc("links_abrir", {
    p_slug: slug,
    p_visitante: visitante,
    p_origem: origem,
    p_dispositivo: dispositivo
  })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (dados) {
      if (dados && typeof dados === "object") renderizar(dados);
      else naoEncontrada();
    })
    .catch(function () {
      naoEncontrada("erro");
    });
})();

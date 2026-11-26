import { queryOptions } from "@tanstack/react-query";

import { getSupabaseBrowserClient } from "./supabase/client";

/* ═══════════════════════════════════════════════════════════════════
   Links: a página "link na bio" do cliente (38_links.sql).
   A página pública mora em links.overso.co/<slug> e é desenhada pelo
   public/pagina-links/pagina.js. O tema daqui é o mesmo que ela lê:
   mudou um campo aqui, mude lá também.
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Endereço público das páginas. Por enquanto dentro do próprio portal:
 * portal.overso.co/l/<slug> (regra em deploy/.htaccess). Quando o subdomínio
 * existir, troque para "links.overso.co" e rode o Deploy Links: o editor, o
 * "Copiar link" e o QR Code acompanham sozinhos.
 */
export const DOMINIO_LINKS = "portal.overso.co/l";
export const urlPublica = (slug: string) => `https://${DOMINIO_LINKS}/${slug}`;

export type EstiloBotao = "cheio" | "contorno" | "sombra" | "vidro";
export type RaioBotao = "reto" | "suave" | "redondo";
export type TipoFundo = "cor" | "degrade" | "imagem";
export type Fonte = "sistema" | "montserrat" | "inter" | "poppins" | "dm-sans" | "space-grotesk" | "playfair" | "lora";

export type Tema = {
  fundo: { tipo: TipoFundo; cor: string; cor2: string; imagem: string | null; veu: number };
  texto: string;
  botao: { estilo: EstiloBotao; cor: string; texto: string; raio: RaioBotao };
  fonte: Fonte;
  /** Rodapé "Feito pela OVERSO". */
  marca: boolean;
  /** Selo dourado de verificado na foto. Quem liga é a equipe OVERSO. */
  verificado?: boolean;
};

export const REDES = [
  "instagram",
  "whatsapp",
  "tiktok",
  "youtube",
  "facebook",
  "linkedin",
  "x",
  "threads",
  "pinterest",
  "spotify",
  "telegram",
  "email",
  "telefone",
  "site",
] as const;
export type Rede = (typeof REDES)[number];

export type RedeLink = { rede: Rede; url: string };

export type TipoItem = "link" | "titulo" | "video" | "mapa";
export type FormatoBotao = "icone" | "grande";

/** O formato em vigor: o escolhido ou, nos botões de antes do 41, o que a imagem decide. */
export function formatoDoItem(i: Pick<ItemLink, "formato" | "imagem">): FormatoBotao {
  return i.formato ?? (i.imagem ? "grande" : "icone");
}
export type Destaque = "pulsar" | "balancar";

export type ItemLink = {
  id: string;
  pagina_id: string;
  tipo: TipoItem;
  titulo: string;
  url: string | null;
  icone: string | null;
  /** Imagem grande em cima do texto (39_links_imagem_botao.sql). Com ela, o botão vira card. */
  imagem?: string | null;
  /** Qual dos dois aparece (41_links_formato_botao.sql). Nulo = antigo: grande se tiver imagem. */
  formato?: FormatoBotao | null;
  /** Botão de endereço (42_links_endereco.sql): endereço completo e nome do local. */
  endereco?: string | null;
  local_nome?: string | null;
  /** Coordenadas do endereço, para a prévia do mapa (43_links_mapa_previa.sql). */
  lat?: number | null;
  lng?: number | null;
  ordem: number;
  ativo: boolean;
  destaque: Destaque | null;
  inicio: string | null;
  fim: string | null;
  criado_em: string;
};

/** Tamanho do card no mosaico: p 1×1 · l 2×1 · a 1×2 · g 2×2 · b botão (linha inteira). */
export type TamanhoCard = "p" | "l" | "a" | "g" | "b" | "t";
export type Dispositivo = "computador" | "celular";
/** Onde fica cada card (44_links_layout.sql). Quem calcula e desenha é o pagina.js. */
export type Layout = Partial<Record<Dispositivo, Record<string, { x: number; y: number; t: TamanhoCard }>>>;

export type PaginaLinks = {
  id: string;
  project_id: string;
  slug: string;
  titulo: string;
  bio: string;
  avatar_url: string | null;
  avatar_caminho: string | null;
  tema: Partial<Tema>;
  redes: RedeLink[];
  /** Ausente = banco antes do 44. */
  layout?: Layout;
  publicada: boolean;
  criado_em: string;
  atualizado_em: string;
};

/* ── Rede: rótulo, o que se digita e como vira endereço ───────────── */

export const INFO_REDE: Record<Rede, { nome: string; dica: string }> = {
  instagram: { nome: "Instagram", dica: "@perfil ou link" },
  whatsapp: { nome: "WhatsApp", dica: "(11) 99999-9999" },
  tiktok: { nome: "TikTok", dica: "@perfil ou link" },
  youtube: { nome: "YouTube", dica: "@canal ou link" },
  facebook: { nome: "Facebook", dica: "página ou link" },
  linkedin: { nome: "LinkedIn", dica: "link do perfil ou empresa" },
  x: { nome: "X (Twitter)", dica: "@perfil ou link" },
  threads: { nome: "Threads", dica: "@perfil ou link" },
  pinterest: { nome: "Pinterest", dica: "perfil ou link" },
  spotify: { nome: "Spotify", dica: "link do artista ou podcast" },
  telegram: { nome: "Telegram", dica: "@usuario ou link" },
  email: { nome: "E-mail", dica: "contato@empresa.com.br" },
  telefone: { nome: "Telefone", dica: "(11) 3333-3333" },
  site: { nome: "Site", dica: "empresa.com.br" },
};

/** Só os dígitos do telefone, com o 55 do Brasil quando faltar. */
export function telefoneInternacional(bruto: string): string {
  const d = bruto.replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
}

/**
 * O que a pessoa digitou ("@clinica", "11 99999-9999", "site.com") vira o
 * endereço da rede. Devolve null quando não dá pra entender.
 */
export function enderecoDaRede(rede: Rede, bruto: string): string | null {
  const v = bruto.trim();
  if (!v) return null;
  const arroba = v.replace(/^@/, "");
  const ehUrl = /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+\//.test(v);
  const comHttps = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

  switch (rede) {
    case "email":
      return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.replace(/^mailto:/i, "")) ? `mailto:${v.replace(/^mailto:/i, "")}` : null;
    case "telefone": {
      const d = telefoneInternacional(v.replace(/^tel:/i, ""));
      return d.length >= 10 ? `tel:+${d}` : null;
    }
    case "whatsapp": {
      if (ehUrl) return validarUrl(comHttps(v));
      const d = telefoneInternacional(v);
      return d.length >= 12 ? `https://wa.me/${d}` : null;
    }
    case "instagram":
      return ehUrl ? validarUrl(comHttps(v)) : `https://instagram.com/${arroba}`;
    case "tiktok":
      return ehUrl ? validarUrl(comHttps(v)) : `https://www.tiktok.com/@${arroba}`;
    case "youtube":
      return ehUrl ? validarUrl(comHttps(v)) : `https://www.youtube.com/@${arroba}`;
    case "x":
      return ehUrl ? validarUrl(comHttps(v)) : `https://x.com/${arroba}`;
    case "threads":
      return ehUrl ? validarUrl(comHttps(v)) : `https://www.threads.net/@${arroba}`;
    case "telegram":
      return ehUrl ? validarUrl(comHttps(v)) : `https://t.me/${arroba}`;
    case "facebook":
      return ehUrl || v.includes(".") ? validarUrl(comHttps(v)) : `https://facebook.com/${arroba}`;
    case "pinterest":
      return ehUrl || v.includes(".") ? validarUrl(comHttps(v)) : `https://pinterest.com/${arroba}`;
    default:
      return validarUrl(comHttps(v));
  }
}

/** O endereço guardado volta a ser o que a pessoa digitaria, para editar. */
export function textoDaRede(rede: Rede, url: string): string {
  if (rede === "email") return url.replace(/^mailto:/i, "");
  if (rede === "telefone") return url.replace(/^tel:\+?/i, "");
  if (rede === "whatsapp") {
    const m = url.match(/wa\.me\/(\d+)/);
    if (m) return m[1]!.replace(/^55/, "");
  }
  return url;
}

function validarUrl(s: string): string | null {
  try {
    const u = new URL(s);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

/** Endereço de um botão: http(s), e-mail ou telefone. "site.com" ganha https://. */
export function enderecoDoBotao(bruto: string): string | null {
  const v = bruto.trim();
  if (!v) return null;
  if (/^mailto:[^@\s]+@[^@\s]+$/i.test(v)) return v;
  if (/^tel:\+?[\d\s()-]{8,}$/i.test(v)) return v.replace(/[\s()-]/g, "");
  if (/^[^@\s/]+@[^@\s/]+\.[a-z]{2,}$/i.test(v)) return `mailto:${v}`;
  return validarUrl(/^https?:\/\//i.test(v) ? v : `https://${v}`);
}

/** Link do Google Maps para o endereço: é o destino do botão quando a janela do mapa não abre. */
export function linkDoEndereco(local: string | null | undefined, endereco: string | null | undefined): string | null {
  const consulta = [local, endereco].map((s) => (s ?? "").trim()).filter(Boolean).join(", ");
  return consulta ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}` : null;
}

/**
 * Variações de um endereço brasileiro para o buscador: ele acha a rua com
 * "R." ou "Rua", mas se perde com bairro depois de hífen, CEP e UF soltos.
 * "R. Antônio Guitti, 284 - Jardim Eltonville, Sorocaba - SP, 18048-688"
 * vira, em ordem: o texto limpo; rua com número + cidade; rua + cidade.
 */
export function variacoesDoEndereco(endereco: string): string[] {
  const limpo = endereco
    .replace(/\b\d{5}-?\d{3}\b/g, " ")
    .replace(/\s+-\s+/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
  const partes = limpo
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/^(brasil|brazil|[A-Za-z]{2})$/i.test(p));
  const ruaComNumero = partes.length > 1 && /^\d+[A-Za-z]?$/.test(partes[1]!) ? `${partes[0]} ${partes[1]}` : partes[0] ?? "";
  const rua = (partes[0] ?? "").replace(/\s+\d+\w*$/, "");
  const cidade = partes.length > 1 ? partes[partes.length - 1]! : "";
  const lista = [endereco.trim(), partes.join(", ")];
  if (cidade && ruaComNumero && cidade !== ruaComNumero) lista.push(`${ruaComNumero}, ${cidade}`);
  if (cidade && rua && cidade !== rua) lista.push(`${rua}, ${cidade}`);
  return [...new Set(lista.filter((v) => v.length >= 4))];
}

/**
 * Coordenadas de um endereço, pelo buscador do OpenStreetMap (Nominatim):
 * gratuito e sem chave, com limite de 1 busca por segundo. O editor chama
 * uma vez por endereço digitado (não a cada visita), e o resultado fica no
 * banco. Tenta as variações do endereço e, por último, com o nome do local.
 * Pode cair na rua e não no número exato: para a prévia, basta.
 */
export async function coordenadasDoEndereco(
  endereco: string,
  local?: string | null,
): Promise<{ lat: number; lng: number } | null> {
  async function buscar(consulta: string) {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(consulta)}`,
    );
    if (!r.ok) return null;
    const achados = (await r.json()) as { lat: string; lon: string }[];
    const a = achados[0];
    if (!a) return null;
    const lat = Number(a.lat);
    const lng = Number(a.lon);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  const tentativas = variacoesDoEndereco(endereco);
  if (local?.trim()) tentativas.push(`${local.trim()}, ${endereco.trim()}`);
  for (let n = 0; n < tentativas.length; n++) {
    // Uma busca por segundo: é a regra de uso do serviço gratuito.
    if (n > 0) await new Promise((r) => setTimeout(r, 1100));
    const achado = await buscar(tentativas[n]!);
    if (achado) return achado;
  }
  return null;
}

/** Quadro do OpenStreetMap (256 px) que contém o ponto: a miniatura do mapa no editor. */
export function quadroDoMapa(lat: number, lng: number, z = 15): string {
  const lado = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * lado);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * lado);
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/**
 * Miniatura de um card para listas do portal (métricas): a mesma ordem que
 * a página usa para o ícone. Imagem do card, capa do vídeo, mapa, emoji
 * ou o ícone do site de destino.
 */
export type Miniatura = { tipo: "imagem"; src: string } | { tipo: "emoji"; texto: string } | null;

export function miniaturaDoItem(i: ItemLink): Miniatura {
  const ehUrl = (v: string | null | undefined) => Boolean(v && /^https:\/\//.test(v));
  if (i.tipo !== "mapa") {
    if (ehUrl(i.icone)) return { tipo: "imagem", src: i.icone! };
    if (ehUrl(i.imagem)) return { tipo: "imagem", src: i.imagem! };
  }
  if (i.tipo === "video") {
    const id = idDoYoutube(i.url);
    if (id) return { tipo: "imagem", src: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` };
  }
  if (i.tipo === "mapa" && i.lat != null && i.lng != null) return { tipo: "imagem", src: quadroDoMapa(i.lat, i.lng) };
  if (i.tipo !== "mapa" && i.icone?.trim()) return { tipo: "emoji", texto: Array.from(i.icone.trim()).slice(0, 2).join("") };
  try {
    const host = i.url && /^https?:/.test(i.url) ? new URL(i.url).hostname.replace(/^www\./, "") : "";
    if (host) return { tipo: "imagem", src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` };
  } catch {
    // endereço estranho: sem miniatura
  }
  return null;
}

/** Botão de WhatsApp com mensagem pronta. */
export function linkDeWhatsapp(telefone: string, mensagem: string): string | null {
  const d = telefoneInternacional(telefone);
  if (d.length < 12) return null;
  const texto = mensagem.trim();
  return `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export function idDoYoutube(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return u.pathname.slice(1, 12) || null;
    if (host === "youtube.com") {
      const v = u.searchParams.get("v");
      if (v) return v.slice(0, 11);
      return u.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)?.[1] ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

/* ── Slug ─────────────────────────────────────────────────────────── */

const RESERVADOS = new Set([
  "admin", "api", "app", "assets", "config", "favicon", "index", "links",
  "login", "overso", "pagina", "portal", "r", "robots", "sitemap", "static", "www",
]);

export function slugDe(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** Limpa o que está sendo digitado no campo de endereço, sem cortar o hífen do fim. */
export function slugDigitado(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40);
}

/** Motivo de o slug não servir, ou null se serve. Mesma regra do banco. */
export function problemaDoSlug(slug: string): string | null {
  if (slug.length < 3) return "Use pelo menos 3 caracteres.";
  if (slug.length > 40) return "Use no máximo 40 caracteres.";
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])$/.test(slug)) return "Só letras minúsculas, números e hífen (sem hífen nas pontas).";
  if (RESERVADOS.has(slug)) return "Esse endereço é reservado. Escolha outro.";
  return null;
}

/* ── Temas ────────────────────────────────────────────────────────── */

export const TEMA_PADRAO: Tema = {
  fundo: { tipo: "cor", cor: "#EDF1F4", cor2: "#DCE2E8", imagem: null, veu: 30 },
  texto: "#1C2E45",
  botao: { estilo: "cheio", cor: "#FFFFFF", texto: "#1C2E45", raio: "suave" },
  fonte: "montserrat",
  marca: true,
};

/** Junta o que está salvo com o padrão: tema antigo ou incompleto não quebra. */
export function temaCompleto(t: Partial<Tema> | null | undefined): Tema {
  const tema = t ?? {};
  return {
    fundo: { ...TEMA_PADRAO.fundo, ...(tema.fundo ?? {}) },
    texto: tema.texto ?? TEMA_PADRAO.texto,
    botao: { ...TEMA_PADRAO.botao, ...(tema.botao ?? {}) },
    fonte: tema.fonte ?? TEMA_PADRAO.fonte,
    marca: tema.marca ?? TEMA_PADRAO.marca,
    verificado: tema.verificado === true,
  };
}

/** Temas prontos: um clique e a página já fica apresentável. */
export const TEMAS_PRONTOS: { id: string; nome: string; tema: Tema }[] = [
  { id: "overso", nome: "OVERSO", tema: TEMA_PADRAO },
  {
    id: "marinho",
    nome: "Marinho",
    tema: {
      fundo: { tipo: "degrade", cor: "#1C2E45", cor2: "#0F3A70", imagem: null, veu: 30 },
      texto: "#FFFFFF",
      botao: { estilo: "cheio", cor: "#FFFFFF", texto: "#1C2E45", raio: "redondo" },
      fonte: "montserrat",
      marca: true,
    },
  },
  {
    id: "minimal",
    nome: "Minimal",
    tema: {
      fundo: { tipo: "cor", cor: "#FFFFFF", cor2: "#FFFFFF", imagem: null, veu: 30 },
      texto: "#111111",
      botao: { estilo: "contorno", cor: "#111111", texto: "#111111", raio: "reto" },
      fonte: "inter",
      marca: true,
    },
  },
  {
    id: "noite",
    nome: "Noite",
    tema: {
      fundo: { tipo: "cor", cor: "#0E0E10", cor2: "#0E0E10", imagem: null, veu: 30 },
      texto: "#F4F4F5",
      botao: { estilo: "cheio", cor: "#232327", texto: "#F4F4F5", raio: "suave" },
      fonte: "space-grotesk",
      marca: true,
    },
  },
  {
    id: "rose",
    nome: "Rosé",
    tema: {
      fundo: { tipo: "degrade", cor: "#FBE9E7", cor2: "#F3D5D9", imagem: null, veu: 30 },
      texto: "#5B2A35",
      botao: { estilo: "cheio", cor: "#FFFFFF", texto: "#5B2A35", raio: "redondo" },
      fonte: "playfair",
      marca: true,
    },
  },
  {
    id: "salvia",
    nome: "Sálvia",
    tema: {
      fundo: { tipo: "cor", cor: "#E6EDE3", cor2: "#E6EDE3", imagem: null, veu: 30 },
      texto: "#24382B",
      botao: { estilo: "sombra", cor: "#FFFFFF", texto: "#24382B", raio: "suave" },
      fonte: "dm-sans",
      marca: true,
    },
  },
  {
    id: "areia",
    nome: "Areia",
    tema: {
      fundo: { tipo: "cor", cor: "#F3ECE2", cor2: "#F3ECE2", imagem: null, veu: 30 },
      texto: "#3D3027",
      botao: { estilo: "cheio", cor: "#3D3027", texto: "#F3ECE2", raio: "redondo" },
      fonte: "lora",
      marca: true,
    },
  },
  {
    id: "neon",
    nome: "Neon",
    tema: {
      fundo: { tipo: "degrade", cor: "#2B0B57", cor2: "#0B3D5C", imagem: null, veu: 30 },
      texto: "#FFFFFF",
      botao: { estilo: "vidro", cor: "#FFFFFF", texto: "#FFFFFF", raio: "redondo" },
      fonte: "poppins",
      marca: true,
    },
  },
  {
    id: "solar",
    nome: "Solar",
    tema: {
      fundo: { tipo: "cor", cor: "#FFD84D", cor2: "#FFD84D", imagem: null, veu: 30 },
      texto: "#1A1A1A",
      botao: { estilo: "sombra", cor: "#FFFFFF", texto: "#1A1A1A", raio: "reto" },
      fonte: "space-grotesk",
      marca: true,
    },
  },
];

export const FONTES: { id: Fonte; nome: string; familia: string }[] = [
  { id: "montserrat", nome: "Montserrat", familia: '"Montserrat", system-ui, sans-serif' },
  { id: "inter", nome: "Inter", familia: '"Inter", system-ui, sans-serif' },
  { id: "poppins", nome: "Poppins", familia: '"Poppins", system-ui, sans-serif' },
  { id: "dm-sans", nome: "DM Sans", familia: '"DM Sans", system-ui, sans-serif' },
  { id: "space-grotesk", nome: "Space Grotesk", familia: '"Space Grotesk", system-ui, sans-serif' },
  { id: "playfair", nome: "Playfair Display", familia: '"Playfair Display", Georgia, serif' },
  { id: "lora", nome: "Lora", familia: '"Lora", Georgia, serif' },
  { id: "sistema", nome: "Padrão do celular", familia: "system-ui, sans-serif" },
];

/* ── O que a página pública recebe (mesmo formato do links_abrir) ─── */

export type DadosPublicos = {
  slug: string;
  titulo: string;
  bio: string;
  avatar: string | null;
  tema: Tema;
  redes: RedeLink[];
  layout: Layout;
  itens: (Pick<ItemLink, "id" | "tipo" | "titulo" | "url" | "icone" | "destaque"> & {
    imagem: string | null;
    formato: FormatoBotao;
    endereco: string | null;
    local: string | null;
    lat: number | null;
    lng: number | null;
    /** Só na tela de montar: botão escondido ou fora do agendamento. */
    oculto?: boolean;
  })[];
};

/** O botão aparece agora na página pública? (ativo e dentro do agendamento) */
export function noAr(i: Pick<ItemLink, "ativo" | "inicio" | "fim" | "tipo" | "url">, agora = Date.now()): boolean {
  if (!i.ativo) return false;
  if (i.tipo !== "titulo" && !i.url) return false;
  if (i.inicio && new Date(i.inicio).getTime() > agora) return false;
  if (i.fim && new Date(i.fim).getTime() <= agora) return false;
  return true;
}

/**
 * O que a página recebe. `todos`: a tela de montar mostra também os botões
 * escondidos ou fora do agendamento (apagados, com o selo "Oculto"), para
 * dar para arrumá-los; a prévia e a página pública mostram só os que estão no ar.
 */
export function dadosPublicos(
  p: Pick<PaginaLinks, "slug" | "titulo" | "bio" | "avatar_url" | "tema" | "redes" | "layout">,
  itens: ItemLink[],
  todos = false,
): DadosPublicos {
  return {
    slug: p.slug,
    titulo: p.titulo,
    bio: p.bio,
    avatar: p.avatar_url,
    tema: temaCompleto(p.tema),
    redes: p.redes,
    layout: p.layout ?? {},
    itens: itens
      .filter((i) => todos || noAr(i))
      .sort((a, b) => a.ordem - b.ordem)
      // Mesma regra do links_abrir (41): a imagem grande só vai quando o formato é "grande".
      .map((i) => ({
        id: i.id,
        tipo: i.tipo,
        titulo: i.titulo,
        url: i.url,
        // Botão de endereço não usa emoji nem imagem enviada: a imagem dele é o mapa.
        icone: i.tipo === "mapa" ? null : i.icone,
        imagem: i.tipo !== "mapa" && formatoDoItem(i) === "grande" ? (i.imagem ?? null) : null,
        destaque: i.destaque,
        formato: formatoDoItem(i),
        endereco: i.endereco ?? null,
        local: i.local_nome ?? null,
        lat: i.lat ?? null,
        lng: i.lng ?? null,
        ...(todos ? { oculto: !noAr(i) } : {}),
      })),
  };
}

/* ── Leitura ──────────────────────────────────────────────────────── */

/** Tabela ainda não criada: a tela pede para rodar o SQL em vez de erro cru. */
export function faltaTabelaLinks(e: unknown): boolean {
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  return code === "PGRST205" || code === "42P01" || code === "PGRST202" || /links_paginas|links_itens|links_resumo/.test(message ?? "");
}

export const paginasLinksQuery = (projectId: string | undefined) =>
  queryOptions({
    queryKey: ["links-paginas", projectId],
    enabled: Boolean(projectId),
    retry: false,
    queryFn: async (): Promise<PaginaLinks[]> => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("links_paginas")
        .select("*")
        .eq("project_id", projectId!)
        .order("criado_em");
      if (error) throw error;
      return (data ?? []) as PaginaLinks[];
    },
  });

export const paginaLinksQuery = (id: string) =>
  queryOptions({
    queryKey: ["links-pagina", id],
    retry: false,
    // O editor copia os dados para o estado dele ao abrir: precisa vir sempre
    // fresco do banco (sem cache de uma visita anterior) e não mudar no meio.
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<PaginaLinks | null> => {
      const { data, error } = await getSupabaseBrowserClient().from("links_paginas").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as PaginaLinks | null;
    },
  });

export const itensLinksQuery = (paginaId: string) =>
  queryOptions({
    queryKey: ["links-itens", paginaId],
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<ItemLink[]> => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("links_itens")
        .select("*")
        .eq("pagina_id", paginaId)
        .order("ordem")
        .order("criado_em");
      if (error) throw error;
      return (data ?? []) as ItemLink[];
    },
  });

export type ResumoLinks = { pagina_id: string; visitas: number; cliques: number };

export const resumoLinksQuery = (projectId: string | undefined) =>
  queryOptions({
    queryKey: ["links-resumo", projectId],
    enabled: Boolean(projectId),
    retry: false,
    queryFn: async (): Promise<ResumoLinks[]> => {
      const { data, error } = await getSupabaseBrowserClient().rpc("links_resumo", { p_project: projectId });
      if (error) throw error;
      return ((data ?? []) as ResumoLinks[]).map((r) => ({ ...r, visitas: Number(r.visitas), cliques: Number(r.cliques) }));
    },
  });

export type MetricasLinks = {
  visitas: number;
  cliques: number;
  visitantes: number;
  anterior: { visitas: number; cliques: number };
  serie: { dia: string; visitas: number; cliques: number }[];
  itens: { id: string | null; titulo: string; cliques: number; unicos: number }[];
  origens: { origem: string; visitas: number }[];
  dispositivos: { dispositivo: string; visitas: number }[];
};

export const metricasLinksQuery = (paginaId: string, dias: number) =>
  queryOptions({
    queryKey: ["links-metricas", paginaId, dias],
    queryFn: async (): Promise<MetricasLinks> => {
      const { data, error } = await getSupabaseBrowserClient().rpc("links_metricas", { p_pagina: paginaId, p_dias: dias });
      if (error) throw error;
      return data as MetricasLinks;
    },
  });

/* ── Escrita ──────────────────────────────────────────────────────── */

/** Erros do banco em português de gente. */
function traduzir(error: { code?: string; message?: string }): Error {
  const m = error.message ?? "";
  if (/links_paginas_um_por_cliente/.test(m)) return new Error("Este cliente já tem uma página de links. Cada cliente tem uma só.");
  if (error.code === "23505" || /links_paginas_slug_key/.test(m)) return new Error("Esse endereço já está em uso por outra página.");
  if (/links_paginas_slug_valido/.test(m)) return new Error("Endereço inválido: use letras minúsculas, números e hífen.");
  if (/links_itens_url_segura/.test(m)) return new Error("Endereço do botão inválido: use um link http(s), e-mail ou telefone.");
  if (/links_itens_janela/.test(m)) return new Error("O fim do agendamento precisa vir depois do início.");
  if (/'layout' column|links_paginas_layout_objeto/.test(m) || (/layout/.test(m) && error.code === "PGRST204"))
    return new Error("A montagem livre ainda não foi ativada no banco: rode o supabase/44_links_layout.sql.");
  if (/'lat' column|'lng' column|links_itens_coordenadas/.test(m) || (/\blat\b|\blng\b/.test(m) && error.code === "PGRST204"))
    return new Error("A prévia do mapa ainda não foi ativada no banco: rode o supabase/43_links_mapa_previa.sql.");
  if (/'endereco' column|'local_nome' column|column "endereco"|links_itens_tipo_valido/.test(m) || (/endereco|local_nome/.test(m) && error.code === "PGRST204"))
    return new Error("O botão de endereço ainda não foi ativado no banco: rode o supabase/42_links_endereco.sql.");
  if (/'formato' column|column "formato"/.test(m) || (/formato/.test(m) && error.code === "PGRST204"))
    return new Error("A troca de formato do botão ainda não foi ativada no banco: rode o supabase/41_links_formato_botao.sql.");
  if (/'imagem' column|column "imagem"|links_itens\.imagem/.test(m) || (/imagem/.test(m) && error.code === "PGRST204"))
    return new Error("A imagem grande no botão ainda não foi ativada no banco: rode o supabase/39_links_imagem_botao.sql.");
  if (/row-level security|42501/.test(m) || error.code === "42501") return new Error("Sua conta não pode editar esta página.");
  return new Error(m || "Não deu para salvar.");
}

export async function criarPaginaLinks(projectId: string, slug: string, titulo: string): Promise<PaginaLinks> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("links_paginas")
    .insert({ project_id: projectId, slug, titulo, tema: TEMA_PADRAO })
    .select("*")
    .single();
  if (error) throw traduzir(error);
  return data as PaginaLinks;
}

export type PaginaEntrada = Partial<Pick<PaginaLinks, "slug" | "titulo" | "bio" | "avatar_url" | "avatar_caminho" | "tema" | "redes" | "layout" | "publicada">>;

export async function salvarPaginaLinks(id: string, campos: PaginaEntrada): Promise<PaginaLinks> {
  const { data, error } = await getSupabaseBrowserClient().from("links_paginas").update(campos).eq("id", id).select("*").single();
  if (error) throw traduzir(error);
  return data as PaginaLinks;
}

export async function removerPaginaLinks(p: PaginaLinks): Promise<void> {
  const sb = getSupabaseBrowserClient();
  const { error } = await sb.from("links_paginas").delete().eq("id", p.id);
  if (error) throw traduzir(error);
  // As imagens ficam em <cliente>/<página>/…; apagar é faxina, não bloqueia.
  try {
    const pasta = `${p.project_id}/${p.id}`;
    const { data } = await sb.storage.from(BUCKET_LINKS).list(pasta, { limit: 1000 });
    const nomes = (data ?? []).map((f: { name: string }) => `${pasta}/${f.name}`);
    if (nomes.length) await sb.storage.from(BUCKET_LINKS).remove(nomes);
  } catch {
    // sem faxina desta vez
  }
}

export type ItemEntrada = Partial<Pick<ItemLink, "tipo" | "titulo" | "url" | "icone" | "imagem" | "formato" | "endereco" | "local_nome" | "lat" | "lng" | "ordem" | "ativo" | "destaque" | "inicio" | "fim">>;

export async function criarItemLinks(paginaId: string, campos: ItemEntrada): Promise<ItemLink> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("links_itens")
    // project_id não vai: o gatilho links_itens_projeto copia o da página.
    .insert({ pagina_id: paginaId, ...campos })
    .select("*")
    .single();
  if (error) throw traduzir(error);
  return data as ItemLink;
}

export async function salvarItemLinks(id: string, campos: ItemEntrada): Promise<ItemLink> {
  const { data, error } = await getSupabaseBrowserClient().from("links_itens").update(campos).eq("id", id).select("*").single();
  if (error) throw traduzir(error);
  return data as ItemLink;
}

export async function removerItemLinks(id: string): Promise<void> {
  const { error } = await getSupabaseBrowserClient().from("links_itens").delete().eq("id", id);
  if (error) throw traduzir(error);
}

/** Grava a ordem nova da lista (uma atualização por botão que mudou de lugar). */
export async function reordenarItensLinks(itens: Pick<ItemLink, "id" | "ordem">[]): Promise<void> {
  const sb = getSupabaseBrowserClient();
  const resultados = await Promise.all(itens.map((i) => sb.from("links_itens").update({ ordem: i.ordem }).eq("id", i.id)));
  const erro = resultados.find((r) => r.error)?.error;
  if (erro) throw traduzir(erro);
}

/* ── Imagens (bucket público "links") ─────────────────────────────── */

export const BUCKET_LINKS = "links";

/** Sobe a imagem em <cliente>/<página>/<uuid>.<ext> e devolve o link público. */
export async function subirImagemLinks(projectId: string, paginaId: string, arquivo: Blob, tipoOriginal: string): Promise<{ url: string; caminho: string }> {
  // .jfif e JPEG "progressivo" de navegador antigo chegam com outro nome: é JPEG.
  const tipo = !tipoOriginal || /pjpeg|jfif|jpg$/i.test(tipoOriginal) ? "image/jpeg" : tipoOriginal;
  const ext = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : tipo === "image/gif" ? "gif" : "jpg";
  const caminho = `${projectId}/${paginaId}/${crypto.randomUUID()}.${ext}`;
  const storage = getSupabaseBrowserClient().storage.from(BUCKET_LINKS);
  const { error } = await storage.upload(caminho, arquivo, { contentType: tipo, cacheControl: "31536000", upsert: false });
  if (error) {
    if (/bucket/i.test(error.message)) throw new Error("O armazenamento de imagens ainda não foi criado: rode o supabase/38_links.sql.");
    throw new Error(error.message);
  }
  return { url: storage.getPublicUrl(caminho).data.publicUrl, caminho };
}

/**
 * Miniatura quadrada (corte do centro) feita a partir de uma imagem já no
 * bucket público. Usada quando o botão passa de "imagem grande" para
 * "ícone ao lado" sem ter miniatura: a foto aparece ao lado na hora.
 */
export async function miniaturaDaImagem(url: string, lado = 240): Promise<Blob> {
  // Baixa de novo (sem cache): a cópia que a tela já mostrou veio sem CORS,
  // e o canvas recusaria exportar a partir dela.
  const resposta = await fetch(url, { mode: "cors", cache: "no-store" });
  if (!resposta.ok) throw new Error("Não consegui ler a imagem grande para fazer a miniatura.");
  const bmp = await createImageBitmap(await resposta.blob());
  const menor = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = lado;
  c.height = lado;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - menor) / 2, (bmp.height - menor) / 2, menor, menor, 0, 0, lado, lado);
  bmp.close();
  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui fazer a miniatura."))), "image/jpeg", 0.9));
}

export async function apagarImagemLinks(caminho: string | null | undefined): Promise<void> {
  if (!caminho) return;
  try {
    await getSupabaseBrowserClient().storage.from(BUCKET_LINKS).remove([caminho]);
  } catch {
    // imagem órfã não atrapalha ninguém
  }
}

/** Nome amigável de cada origem nas métricas. */
export function nomeDaOrigem(o: string): string {
  const nomes: Record<string, string> = {
    direto: "Direto / WhatsApp",
    instagram: "Instagram",
    facebook: "Facebook",
    tiktok: "TikTok",
    whatsapp: "WhatsApp",
    google: "Google",
    youtube: "YouTube",
    linkedin: "LinkedIn",
    x: "X (Twitter)",
    threads: "Threads",
    bing: "Bing",
  };
  return nomes[o] ?? o;
}

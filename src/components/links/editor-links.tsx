import { WhatsappLogo, YoutubeLogo } from "@phosphor-icons/react";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Heading,
  ImagePlus,
  Link2,
  MapPin,
  MousePointerClick,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { Switch } from "@/components/ds/controles";
import type { Destaque, ItemEntrada, ItemLink } from "@/lib/links";
import {
  coordenadasDoEndereco,
  enderecoDoBotao,
  formatoDoItem,
  idDoYoutube,
  linkDeWhatsapp,
  linkDoEndereco,
  miniaturaDaImagem,
  quadroDoMapa,
  subirImagemLinks,
} from "@/lib/links";
import { toast } from "@/lib/toast";

import { RecortarImagem } from "./recortar-imagem";

type Props = {
  itens: ItemLink[];
  cliques: Record<string, number>;
  projectId: string;
  paginaId: string;
  onMudar: (id: string, campos: ItemEntrada) => void;
  onAdicionar: (campos: ItemEntrada) => Promise<void>;
  onRemover: (id: string) => Promise<void>;
  onReordenar: (lista: ItemLink[]) => void;
};

type Novo = "link" | "whatsapp" | "video" | "mapa" | null;

/**
 * Botões de adicionar (link, título, WhatsApp, vídeo, endereço) e os
 * formulários de cada um. Fica na lista e no painel da tela de montar.
 */
export function AdicionarItens({
  itens,
  onAdicionar,
  compacto = false,
}: {
  itens: ItemLink[];
  onAdicionar: (campos: ItemEntrada) => Promise<void>;
  /** Painel estreito: os botões dividem a largura em duas colunas. */
  compacto?: boolean;
}) {
  const [novo, setNovo] = useState<Novo>(null);

  // Item novo entra no topo da lista, como no Linktree: é o que o cliente quer destacar agora.
  const ordemDoTopo = () => (itens.length ? Math.min(...itens.map((i) => i.ordem)) - 1 : 0);

  async function adicionar(campos: ItemEntrada) {
    await onAdicionar({ ordem: ordemDoTopo(), ...campos });
    setNovo(null);
  }

  const secundario = `btn btn-secundario${compacto ? " btn-40 justify-start" : ""}`;

  return (
    <div className="flex flex-col gap-3.5">
      <div className={compacto ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
        <button
          type="button"
          onClick={() => setNovo(novo === "link" ? null : "link")}
          className={compacto ? "btn btn-primario btn-40 col-span-2" : "btn btn-primario flex-1 sm:flex-none"}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden /> Adicionar link
        </button>
        <button
          type="button"
          onClick={() => void adicionar({ tipo: "titulo", titulo: "Nova seção" })}
          className={secundario}
          title="Um título para separar grupos de links"
        >
          <Heading size={16} strokeWidth={2} aria-hidden /> Título
        </button>
        <button type="button" onClick={() => setNovo(novo === "whatsapp" ? null : "whatsapp")} className={secundario}>
          <WhatsappLogo size={17} weight="fill" aria-hidden /> WhatsApp
        </button>
        <button type="button" onClick={() => setNovo(novo === "video" ? null : "video")} className={secundario}>
          <YoutubeLogo size={17} weight="fill" aria-hidden /> Vídeo
        </button>
        <button type="button" onClick={() => setNovo(novo === "mapa" ? null : "mapa")} className={secundario}>
          <MapPin size={16} strokeWidth={2} aria-hidden /> Endereço
        </button>
      </div>

      {novo === "link" && <NovoLink onCancelar={() => setNovo(null)} onCriar={adicionar} />}
      {novo === "whatsapp" && <NovoWhatsapp onCancelar={() => setNovo(null)} onCriar={adicionar} />}
      {novo === "video" && <NovoVideo onCancelar={() => setNovo(null)} onCriar={adicionar} />}
      {novo === "mapa" && <NovoMapa onCancelar={() => setNovo(null)} onCriar={adicionar} />}
    </div>
  );
}

/** Lista de botões da página, do jeito que aparecem nela (de cima para baixo). */
export function EditorLinks({ itens, cliques, projectId, paginaId, onMudar, onAdicionar, onRemover, onReordenar }: Props) {
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);

  function mover(id: string, passo: -1 | 1) {
    const i = itens.findIndex((x) => x.id === id);
    const j = i + passo;
    if (i < 0 || j < 0 || j >= itens.length) return;
    const lista = [...itens];
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
    onReordenar(lista);
  }

  function soltar(alvo: string) {
    if (!arrastando || arrastando === alvo) return;
    const lista = itens.filter((x) => x.id !== arrastando);
    const destino = lista.findIndex((x) => x.id === alvo);
    const origem = itens.findIndex((x) => x.id === arrastando);
    const alvoOriginal = itens.findIndex((x) => x.id === alvo);
    // Descendo, entra depois do alvo; subindo, antes.
    lista.splice(origem < alvoOriginal ? destino + 1 : destino, 0, itens[origem]!);
    onReordenar(lista);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <AdicionarItens itens={itens} onAdicionar={onAdicionar} />

      {itens.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-azul-borda bg-superficie px-6 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-azul-claro text-link">
            <Link2 size={20} strokeWidth={1.9} aria-hidden />
          </span>
          <span className="text-[14px] font-bold">Nenhum link ainda</span>
          <span className="max-w-[340px] text-[13px] leading-normal text-texto-3">
            Adicione o primeiro: agendamento, WhatsApp, site, loja, cardápio… Cada clique fica contado na aba Métricas.
          </span>
        </div>
      )}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {itens.map((item, i) => (
          <li
            key={item.id}
            onDragOver={(e) => {
              if (!arrastando) return;
              e.preventDefault();
              setSobre(item.id);
            }}
            onDragLeave={() => setSobre((s) => (s === item.id ? null : s))}
            onDrop={(e) => {
              e.preventDefault();
              soltar(item.id);
              setSobre(null);
            }}
            className={`rounded-[18px] transition-shadow ${sobre === item.id && arrastando !== item.id ? "ring-2 ring-azul ring-offset-2 ring-offset-gelo" : ""}`}
          >
            <CartaoItem
              item={item}
              cliques={cliques[item.id] ?? 0}
              primeiro={i === 0}
              ultimo={i === itens.length - 1}
              arrastando={arrastando === item.id}
              projectId={projectId}
              paginaId={paginaId}
              onArrastar={(id) => setArrastando(id)}
              onMudar={(c) => onMudar(item.id, c)}
              onMover={(p) => mover(item.id, p)}
              onRemover={() => onRemover(item.id)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Um botão da lista ────────────────────────────────────────────── */

type Painel = "imagem" | "destaque" | "agenda" | null;

export function CartaoItem({
  item,
  cliques,
  primeiro,
  ultimo,
  arrastando,
  projectId,
  paginaId,
  onArrastar,
  onMudar,
  onMover,
  onRemover,
  semOrdem = false,
}: {
  /** No painel da tela de montar: sem alça de arrastar nem setas (a ordem é a da página). */
  semOrdem?: boolean;
  item: ItemLink;
  cliques: number;
  primeiro: boolean;
  ultimo: boolean;
  arrastando: boolean;
  projectId: string;
  paginaId: string;
  onArrastar: (id: string | null) => void;
  onMudar: (c: ItemEntrada) => void;
  onMover: (passo: -1 | 1) => void;
  onRemover: () => Promise<void>;
}) {
  const [painel, setPainel] = useState<Painel>(null);
  const [pegando, setPegando] = useState(false);
  const [textoUrl, setTextoUrl] = useState(item.url ?? "");
  const [erroUrl, setErroUrl] = useState<string | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const busca = useBuscaDoMapa(item, onMudar);

  const titulo = item.tipo === "titulo";
  const agora = Date.now();
  const agendado = item.inicio && new Date(item.inicio).getTime() > agora;
  const expirado = item.fim && new Date(item.fim).getTime() <= agora;

  function confirmarUrl() {
    const bruto = textoUrl.trim();
    if (!bruto) {
      setErroUrl("Coloque o endereço para o botão aparecer na página.");
      return;
    }
    const url = enderecoDoBotao(bruto);
    if (!url) {
      setErroUrl("Endereço inválido. Ex.: site.com.br, https://…, e-mail ou tel:+55…");
      return;
    }
    if (item.tipo === "video" && !idDoYoutube(url)) {
      setErroUrl("Esse não parece um link de vídeo do YouTube.");
      return;
    }
    setErroUrl(null);
    setTextoUrl(url);
    if (url !== item.url) onMudar({ url });
  }

  async function remover() {
    if (!window.confirm(titulo ? "Apagar este título?" : `Apagar o link "${item.titulo || item.url}"? Os cliques dele continuam nas métricas.`)) return;
    setRemovendo(true);
    try {
      await onRemover();
    } catch (e) {
      toast((e as Error).message, "error");
      setRemovendo(false);
    }
  }

  return (
    <div
      draggable={pegando}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.id);
        onArrastar(item.id);
      }}
      onDragEnd={() => {
        setPegando(false);
        onArrastar(null);
      }}
      className={`flex flex-col rounded-[18px] border border-borda bg-superficie transition-opacity ${arrastando ? "opacity-50" : ""} ${
        item.ativo ? "" : "bg-superficie-2"
      }`}
    >
      <div className={`flex items-stretch gap-1 p-3 ${semOrdem ? "pl-3" : "pl-1.5"}`}>
        <button
          type="button"
          hidden={semOrdem}
          aria-label="Arrastar para mudar a ordem"
          title="Arraste para mudar a ordem"
          onPointerDown={() => setPegando(true)}
          onPointerUp={() => setPegando(false)}
          className="flex w-7 shrink-0 cursor-grab items-center justify-center rounded-lg border-0 bg-transparent text-texto-4 hover:text-texto-2 active:cursor-grabbing"
        >
          <GripVertical size={18} strokeWidth={1.8} aria-hidden />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {titulo && <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-texto-3">Título de seção</span>}
          {item.tipo === "video" && (
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-texto-3">
              <YoutubeLogo size={13} weight="fill" aria-hidden /> Vídeo do YouTube
            </span>
          )}
          {item.tipo === "mapa" && (
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-texto-3">
              <MapPin size={13} strokeWidth={2.2} aria-hidden /> Endereço com mapa
            </span>
          )}
          <input
            value={item.titulo}
            onChange={(e) => onMudar({ titulo: e.target.value.slice(0, 120) })}
            placeholder={titulo ? "Nome da seção" : "Texto do botão"}
            aria-label={titulo ? "Nome da seção" : "Texto do botão"}
            className="w-full min-w-0 rounded-md border-0 bg-transparent px-1 py-0.5 text-[15px] font-bold text-marinho outline-none placeholder:text-texto-4 focus:bg-gelo"
          />
          {item.tipo === "mapa" && (
            <>
              <input
                value={item.local_nome ?? ""}
                onChange={(e) => {
                  const local_nome = e.target.value.slice(0, 120);
                  onMudar({ local_nome, url: linkDoEndereco(local_nome, item.endereco) });
                }}
                placeholder="Nome do local (aparece no topo do mapa)"
                aria-label="Nome do local"
                className="w-full min-w-0 rounded-md border-0 bg-transparent px-1 py-0.5 text-[13px] font-semibold text-texto-2 outline-none placeholder:text-texto-4 focus:bg-gelo"
              />
              <input
                value={item.endereco ?? ""}
                onChange={(e) => {
                  const endereco = e.target.value.slice(0, 300);
                  onMudar({ endereco, url: linkDoEndereco(item.local_nome, endereco) });
                }}
                placeholder="Rua, número, bairro, cidade"
                aria-label="Endereço"
                className="w-full min-w-0 rounded-md border-0 bg-transparent px-1 py-0.5 text-[13px] text-texto-2 outline-none placeholder:text-texto-4 focus:bg-gelo"
              />
              {busca === "buscando" && <span className="px-1 text-[12px] font-semibold text-texto-3">Procurando o endereço no mapa…</span>}
              {busca === "nao-achei" && (
                <span className="px-1 text-[12px] font-semibold text-alerta">
                  Não achei esse endereço no mapa: confira número, bairro e cidade. O botão funciona, só fica sem a prévia do mapa.
                </span>
              )}
              {busca === "ok" && <span className="px-1 text-[12px] font-semibold text-sucesso">Endereço encontrado: a prévia do mapa aparece no botão.</span>}
            </>
          )}
          {!titulo && item.tipo !== "mapa" && (
            <>
              <input
                value={textoUrl}
                onChange={(e) => {
                  setTextoUrl(e.target.value);
                  if (erroUrl) setErroUrl(null);
                }}
                onBlur={confirmarUrl}
                onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
                placeholder={item.tipo === "video" ? "https://youtube.com/watch?v=…" : "https://…"}
                aria-label="Endereço do link"
                aria-invalid={erroUrl ? true : undefined}
                className="w-full min-w-0 rounded-md border-0 bg-transparent px-1 py-0.5 text-[13px] text-texto-2 outline-none placeholder:text-texto-4 focus:bg-gelo"
              />
              {erroUrl && <span className="px-1 text-[12px] font-semibold text-erro-texto">{erroUrl}</span>}
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end justify-between gap-2 pl-1">
          <Switch ligado={item.ativo} onChange={(v) => onMudar({ ativo: v })} rotulo={item.ativo ? "Esconder da página" : "Mostrar na página"} />
          {(agendado || expirado || !item.ativo) && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                !item.ativo ? "bg-superficie-3 text-texto-3" : expirado ? "bg-erro-fundo text-erro-texto" : "bg-alerta-fundo text-alerta"
              }`}
            >
              {!item.ativo ? "Oculto" : expirado ? "Expirado" : "Agendado"}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-t border-divisor px-2 py-1.5">
        {!titulo && (
          <>
            <Ferramenta
              ativa={painel === "imagem"}
              marcado={Boolean(item.icone || item.imagem)}
              onClick={() => setPainel(painel === "imagem" ? null : "imagem")}
              rotulo="Imagem"
            >
              {item.tipo === "mapa" ? (
                item.lat != null && item.lng != null ? (
                  <img
                    src={quadroDoMapa(item.lat, item.lng)}
                    alt=""
                    className={`${formatoDoItem(item) === "grande" ? "h-4 w-7" : "h-4 w-4"} rounded-[3px] object-cover`}
                  />
                ) : (
                  <ImagePlus size={16} strokeWidth={1.9} aria-hidden />
                )
              ) : item.imagem && formatoDoItem(item) === "grande" ? (
                <img src={item.imagem} alt="" className="h-4 w-7 rounded-[3px] object-cover" />
              ) : item.icone && /^https:/.test(item.icone) ? (
                <img src={item.icone} alt="" className="h-4 w-4 rounded-[3px] object-cover" />
              ) : item.icone ? (
                <span className="text-[15px] leading-none">{item.icone}</span>
              ) : (
                <ImagePlus size={16} strokeWidth={1.9} aria-hidden />
              )}
            </Ferramenta>
            {(item.tipo === "link" || item.tipo === "mapa") && (
              <Ferramenta
                ativa={painel === "destaque"}
                marcado={Boolean(item.destaque)}
                onClick={() => setPainel(painel === "destaque" ? null : "destaque")}
                rotulo="Destaque"
              >
                <Sparkles size={16} strokeWidth={1.9} aria-hidden />
              </Ferramenta>
            )}
          </>
        )}
        <Ferramenta
          ativa={painel === "agenda"}
          marcado={Boolean(item.inicio || item.fim)}
          onClick={() => setPainel(painel === "agenda" ? null : "agenda")}
          rotulo="Agendar"
        >
          <CalendarClock size={16} strokeWidth={1.9} aria-hidden />
        </Ferramenta>

        {!titulo && (
          <span className="ml-1 flex items-center gap-1 text-[12px] font-semibold text-texto-3" title="Cliques nos últimos 30 dias">
            <MousePointerClick size={14} strokeWidth={1.9} aria-hidden />
            {cliques} {cliques === 1 ? "clique" : "cliques"}
          </span>
        )}

        <span className="ml-auto flex items-center gap-0.5">
          <button type="button" hidden={semOrdem} onClick={() => onMover(-1)} disabled={primeiro} aria-label="Subir" title="Subir" className="btn-icone h-8 w-8 min-h-0 disabled:opacity-30">
            <ChevronUp size={16} strokeWidth={2} aria-hidden />
          </button>
          <button type="button" hidden={semOrdem} onClick={() => onMover(1)} disabled={ultimo} aria-label="Descer" title="Descer" className="btn-icone h-8 w-8 min-h-0 disabled:opacity-30">
            <ChevronDown size={16} strokeWidth={2} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void remover()}
            disabled={removendo}
            aria-label="Apagar"
            title="Apagar"
            className="btn-icone h-8 w-8 min-h-0 hover:text-erro-texto"
          >
            <Trash2 size={16} strokeWidth={1.9} aria-hidden />
          </button>
        </span>
      </div>

      {painel === "imagem" && <PainelImagem item={item} projectId={projectId} paginaId={paginaId} onMudar={onMudar} onFechar={() => setPainel(null)} />}
      {painel === "destaque" && <PainelDestaque valor={item.destaque} onMudar={(d) => onMudar({ destaque: d })} onFechar={() => setPainel(null)} />}
      {painel === "agenda" && <PainelAgenda item={item} onMudar={onMudar} onFechar={() => setPainel(null)} />}
    </div>
  );
}

function Ferramenta({
  ativa,
  marcado,
  onClick,
  rotulo,
  children,
}: {
  ativa: boolean;
  marcado: boolean;
  onClick: () => void;
  rotulo: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={ativa}
      title={rotulo}
      className={`flex h-8 items-center gap-1.5 rounded-[9px] border-0 px-2 text-[12px] font-bold transition-colors ${
        ativa ? "bg-azul-claro-2 text-link" : marcado ? "bg-azul-claro text-link hover:bg-azul-claro-2" : "bg-transparent text-texto-3 hover:bg-gelo hover:text-marinho"
      }`}
    >
      {children}
      <span className="hidden sm:inline">{rotulo}</span>
    </button>
  );
}

function Gaveta({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-divisor bg-superficie-2 px-4 py-3.5 [border-bottom-left-radius:18px] [border-bottom-right-radius:18px]">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-bold">{titulo}</span>
        <button type="button" onClick={onFechar} aria-label="Fechar" className="btn-icone h-7 w-7 min-h-0">
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      </div>
      {children}
    </div>
  );
}

const EMOJIS = ["📅", "💬", "📞", "📍", "🛒", "🎁", "⭐", "❤️", "📸", "🎥", "📝", "💼", "🏷️", "🍽️", "✈️", "🔥"];


/**
 * Imagem do botão, em dois formatos: ícone (emoji ou miniatura quadrada à
 * esquerda do texto) ou imagem grande em cima do texto, que transforma o
 * botão num card. Toda imagem passa pelo ajuste de enquadramento antes de subir.
 */
function PainelImagem({
  item,
  projectId,
  paginaId,
  onMudar,
  onFechar,
}: {
  item: ItemLink;
  projectId: string;
  paginaId: string;
  onMudar: (c: ItemEntrada) => void;
  onFechar: () => void;
}) {
  const [recortando, setRecortando] = useState<File | null>(null);
  const [subindo, setSubindo] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const miniatura = item.icone && /^https:/.test(item.icone) ? item.icone : null;
  // O formato é guardado no botão (41): trocar aqui muda a página na hora,
  // sem apagar a imagem do outro formato.
  const grande = formatoDoItem(item) === "grande";

  async function trocarFormato(formato: "icone" | "grande") {
    if (formato === formatoDoItem(item)) return;
    onMudar({ formato });
    // Indo para "ícone ao lado" sem ícone nenhum: a imagem grande vira
    // miniatura, e a foto aparece ao lado na hora.
    if (formato === "icone" && !item.icone && item.imagem) {
      setSubindo(true);
      try {
        const blob = await miniaturaDaImagem(item.imagem);
        const { url } = await subirImagemLinks(projectId, paginaId, blob, "image/jpeg");
        onMudar({ icone: url });
      } catch (e) {
        toast((e as Error).message, "error");
      } finally {
        setSubindo(false);
      }
    }
  }

  async function enviar(blob: Blob) {
    setRecortando(null);
    setSubindo(true);
    try {
      const { url } = await subirImagemLinks(projectId, paginaId, blob, "image/jpeg");
      onMudar(grande ? { imagem: url, formato: "grande" } : { icone: url, formato: "icone" });
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSubindo(false);
    }
  }

  const escolher = () => arquivo.current?.click();

  // Botão de endereço: a "imagem" é a prévia do mapa, gerada sozinha.
  if (item.tipo === "mapa") {
    return (
      <Gaveta titulo="Prévia do mapa" onFechar={onFechar}>
        <div role="radiogroup" aria-label="Tamanho da prévia" className="grid grid-cols-2 gap-2">
          <OpcaoFormato ativo={!grande} onClick={() => onMudar({ formato: "icone" })} nome="Mapa ao lado" dica="Miniatura do mapa">
            <span className="flex h-7 w-full items-center gap-1.5 rounded-[7px] border border-borda bg-superficie px-1.5">
              <span className="h-4 w-4 rounded-[4px] bg-[#e8e4dc] ring-1 ring-[#e5383b]/60" />
              <span className="h-1.5 flex-1 rounded-full bg-nevoa" />
            </span>
          </OpcaoFormato>
          <OpcaoFormato ativo={grande} onClick={() => onMudar({ formato: "grande" })} nome="Mapa grande" dica="Em cima do texto, como card">
            <span className="flex w-full flex-col overflow-hidden rounded-[7px] border border-borda bg-superficie">
              <span className="h-7 w-full bg-[#e8e4dc]" />
              <span className="mx-auto my-1 h-1.5 w-1/2 rounded-full bg-nevoa" />
            </span>
          </OpcaoFormato>
        </div>
        <span className="text-[12px] text-texto-3">
          {item.lat != null
            ? "A prévia é gerada sozinha a partir do endereço. Mudou o endereço, o mapa acompanha."
            : "A prévia aparece quando o endereço for encontrado no mapa. Confira o endereço no card acima."}
        </span>
      </Gaveta>
    );
  }

  return (
    <Gaveta titulo="Imagem do botão" onFechar={onFechar}>
      <div role="radiogroup" aria-label="Formato" className="grid grid-cols-2 gap-2">
        <OpcaoFormato ativo={!grande} onClick={() => void trocarFormato("icone")} nome="Ícone ao lado" dica="Emoji ou miniatura">
          <span className="flex h-7 w-full items-center gap-1.5 rounded-[7px] border border-borda bg-superficie px-1.5">
            <span className="h-4 w-4 rounded-[4px] bg-azul/70" />
            <span className="h-1.5 flex-1 rounded-full bg-nevoa" />
          </span>
        </OpcaoFormato>
        <OpcaoFormato ativo={grande} onClick={() => void trocarFormato("grande")} nome="Imagem grande" dica="Em cima do texto, como card">
          <span className="flex w-full flex-col overflow-hidden rounded-[7px] border border-borda bg-superficie">
            <span className="h-7 w-full bg-azul/70" />
            <span className="mx-auto my-1 h-1.5 w-1/2 rounded-full bg-nevoa" />
          </span>
        </OpcaoFormato>
      </div>

      {grande ? (
        <div className="flex flex-col gap-2.5">
          {item.imagem ? (
            <img src={item.imagem} alt="" className="aspect-video w-full max-w-[300px] rounded-[12px] object-cover" />
          ) : (
            <button
              type="button"
              onClick={escolher}
              disabled={subindo}
              className="flex aspect-video w-full max-w-[300px] flex-col items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-dashed border-azul-borda bg-superficie text-[12px] font-bold text-link hover:bg-azul-claro"
            >
              <ImagePlus size={22} strokeWidth={1.8} aria-hidden />
              {subindo ? "Enviando…" : "Escolher imagem"}
            </button>
          )}
          {item.imagem && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={escolher} disabled={subindo} className="btn btn-secundario btn-40">
                <ImagePlus size={15} strokeWidth={1.9} aria-hidden />
                {subindo ? "Enviando…" : "Trocar imagem"}
              </button>
              <button type="button" onClick={() => onMudar({ imagem: null })} className="btn btn-secundario btn-40 text-erro-texto">
                Tirar imagem
              </button>
            </div>
          )}
          <span className="text-[12px] text-texto-3">Formato paisagem (16:9). Boa para promoção, produto, capa de evento ou de vídeo.</span>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => onMudar({ icone: e })}
                aria-pressed={item.icone === e}
                className={`flex h-9 w-9 items-center justify-center rounded-[10px] border text-[18px] ${
                  item.icone === e ? "border-azul bg-azul-claro" : "border-borda bg-superficie hover:border-nevoa"
                }`}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              defaultValue={item.icone && !miniatura ? item.icone : ""}
              maxLength={8}
              placeholder="Outro emoji"
              aria-label="Emoji personalizado"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== item.icone) onMudar({ icone: v });
              }}
              className="campo h-10 min-h-0 w-32 text-[16px]"
            />
            <button type="button" onClick={escolher} disabled={subindo} className="btn btn-secundario btn-40">
              {miniatura ? <img src={miniatura} alt="" className="h-5 w-5 rounded object-cover" /> : <ImagePlus size={15} strokeWidth={1.9} aria-hidden />}
              {subindo ? "Enviando…" : miniatura ? "Trocar miniatura" : "Usar uma imagem"}
            </button>
            {item.icone && (
              <button type="button" onClick={() => onMudar({ icone: null })} className="btn btn-secundario btn-40 text-erro-texto">
                Tirar ícone
              </button>
            )}
          </div>
        </>
      )}

      <input
        ref={arquivo}
        type="file"
        accept="image/jpeg,image/pjpeg,image/png,image/webp,.jpg,.jpeg,.jfif,.png,.webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setRecortando(f);
        }}
      />
      {recortando && (
        <RecortarImagem
          arquivo={recortando}
          largura={grande ? 1200 : 240}
          proporcao={grande ? 16 / 9 : 1}
          titulo={grande ? "Ajustar a imagem do botão" : "Ajustar a miniatura"}
          onCancelar={() => setRecortando(null)}
          onPronto={(blob) => void enviar(blob)}
        />
      )}
    </Gaveta>
  );
}

function OpcaoFormato({
  ativo,
  onClick,
  nome,
  dica,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  nome: string;
  dica: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={onClick}
      className={`flex flex-col items-start gap-2 rounded-[12px] border-[1.5px] p-2.5 text-left ${
        ativo ? "border-azul bg-azul-claro" : "border-borda bg-superficie hover:border-nevoa"
      }`}
    >
      <span className="flex w-full max-w-[120px]">{children}</span>
      <span className="flex flex-col">
        <span className="text-[13px] font-bold">{nome}</span>
        <span className="text-[11px] text-texto-3">{dica}</span>
      </span>
    </button>
  );
}

const DESTAQUES: { id: Destaque | null; nome: string; dica: string }[] = [
  { id: null, nome: "Nenhum", dica: "Botão normal" },
  { id: "pulsar", nome: "Pulsar", dica: "Cresce e volta, sem parar" },
  { id: "balancar", nome: "Balançar", dica: "Uma chacoalhada a cada 3 s" },
];

function PainelDestaque({ valor, onMudar, onFechar }: { valor: Destaque | null; onMudar: (d: Destaque | null) => void; onFechar: () => void }) {
  return (
    <Gaveta titulo="Chamar atenção para este botão" onFechar={onFechar}>
      <div className="grid gap-2 sm:grid-cols-3">
        {DESTAQUES.map((d) => (
          <button
            key={d.nome}
            type="button"
            onClick={() => onMudar(d.id)}
            aria-pressed={valor === d.id}
            className={`flex flex-col items-start gap-0.5 rounded-[12px] border-[1.5px] px-3 py-2.5 text-left ${
              valor === d.id ? "border-azul bg-azul-claro" : "border-borda bg-superficie hover:border-nevoa"
            }`}
          >
            <span className="text-[13px] font-bold">{d.nome}</span>
            <span className="text-[11px] text-texto-3">{d.dica}</span>
          </button>
        ))}
      </div>
      <span className="text-[12px] text-texto-3">Use em um botão só: se tudo chama atenção, nada chama.</span>
    </Gaveta>
  );
}

/** ISO do banco → valor do <input type="datetime-local"> no fuso do navegador. */
function paraCampo(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function PainelAgenda({ item, onMudar, onFechar }: { item: ItemLink; onMudar: (c: ItemEntrada) => void; onFechar: () => void }) {
  const [inicio, setInicio] = useState(paraCampo(item.inicio));
  const [fim, setFim] = useState(paraCampo(item.fim));
  const invalido = Boolean(inicio && fim && new Date(inicio) >= new Date(fim));

  function aplicar(i: string, f: string) {
    if (i && f && new Date(i) >= new Date(f)) return;
    onMudar({ inicio: i ? new Date(i).toISOString() : null, fim: f ? new Date(f).toISOString() : null });
  }

  return (
    <Gaveta titulo="Mostrar só num período" onFechar={onFechar}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[12px] font-bold text-texto-2">
          Aparece a partir de
          <input
            type="datetime-local"
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              aplicar(e.target.value, fim);
            }}
            className="campo h-10 min-h-0 text-[13px]"
          />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-bold text-texto-2">
          Some depois de
          <input
            type="datetime-local"
            value={fim}
            onChange={(e) => {
              setFim(e.target.value);
              aplicar(inicio, e.target.value);
            }}
            aria-invalid={invalido || undefined}
            className="campo h-10 min-h-0 text-[13px]"
          />
        </label>
      </div>
      {invalido ? (
        <span className="text-[12px] font-semibold text-erro-texto">O fim precisa vir depois do início.</span>
      ) : (
        <span className="text-[12px] text-texto-3">Bom para promoção, inscrição com prazo ou evento. Deixe em branco para sempre.</span>
      )}
      {(inicio || fim) && (
        <button
          type="button"
          onClick={() => {
            setInicio("");
            setFim("");
            onMudar({ inicio: null, fim: null });
          }}
          className="btn btn-secundario btn-36 self-start"
        >
          Tirar agendamento
        </button>
      )}
    </Gaveta>
  );
}

/* ── Formulários de item novo ─────────────────────────────────────── */

function CaixaNovo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border-[1.5px] border-azul bg-superficie p-4">
      <span className="text-[14px] font-bold">{titulo}</span>
      {children}
    </div>
  );
}

function tituloDoEndereco(url: string): string {
  if (url.startsWith("mailto:")) return "Enviar e-mail";
  if (url.startsWith("tel:")) return "Ligar";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Meu link";
  }
}

function NovoLink({ onCancelar, onCriar }: { onCancelar: () => void; onCriar: (c: ItemEntrada) => Promise<void> }) {
  const [url, setUrl] = useState("");
  const [titulo, setTitulo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);

  async function criar() {
    const endereco = enderecoDoBotao(url);
    if (!endereco) {
      setErro("Endereço inválido. Ex.: site.com.br, https://…, e-mail ou tel:+55…");
      return;
    }
    setCriando(true);
    try {
      await onCriar({ tipo: "link", url: endereco, titulo: titulo.trim() || tituloDoEndereco(endereco) });
    } catch (e) {
      toast((e as Error).message, "error");
      setCriando(false);
    }
  }

  return (
    <CaixaNovo titulo="Novo link">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
        className="flex flex-col gap-2.5"
      >
        <input
          autoFocus
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setErro(null);
          }}
          placeholder="Endereço (https://…)"
          aria-label="Endereço"
          aria-invalid={erro ? true : undefined}
          className="campo w-full"
        />
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Texto do botão (opcional)" aria-label="Texto do botão" className="campo w-full" />
        {erro && <span className="text-[12px] font-semibold text-erro-texto">{erro}</span>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancelar} className="btn btn-secundario btn-40">
            Cancelar
          </button>
          <button type="submit" disabled={criando || !url.trim()} className="btn btn-primario btn-40">
            {criando ? "Adicionando…" : "Adicionar"}
          </button>
        </div>
      </form>
    </CaixaNovo>
  );
}

function NovoWhatsapp({ onCancelar, onCriar }: { onCancelar: () => void; onCriar: (c: ItemEntrada) => Promise<void> }) {
  const [telefone, setTelefone] = useState("");
  const [mensagem, setMensagem] = useState("Olá! Vim pelo Instagram e gostaria de mais informações.");
  const [titulo, setTitulo] = useState("Fale no WhatsApp");
  const [criando, setCriando] = useState(false);
  const url = linkDeWhatsapp(telefone, mensagem);

  async function criar() {
    if (!url) return;
    setCriando(true);
    try {
      await onCriar({ tipo: "link", url, titulo: titulo.trim() || "Fale no WhatsApp", icone: "💬" });
    } catch (e) {
      toast((e as Error).message, "error");
      setCriando(false);
    }
  }

  return (
    <CaixaNovo titulo="Botão de WhatsApp com mensagem pronta">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
        className="flex flex-col gap-2.5"
      >
        <input
          autoFocus
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          inputMode="tel"
          placeholder="Número com DDD: (11) 99999-9999"
          aria-label="Número do WhatsApp"
          className="campo w-full"
        />
        <textarea
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          rows={2}
          maxLength={500}
          placeholder="Mensagem que já vem escrita"
          aria-label="Mensagem"
          className="campo w-full resize-y py-2.5"
        />
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Texto do botão" aria-label="Texto do botão" className="campo w-full" />
        {telefone && !url && <span className="text-[12px] font-semibold text-erro-texto">Número incompleto: coloque o DDD.</span>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancelar} className="btn btn-secundario btn-40">
            Cancelar
          </button>
          <button type="submit" disabled={criando || !url} className="btn btn-primario btn-40">
            {criando ? "Adicionando…" : "Adicionar"}
          </button>
        </div>
      </form>
    </CaixaNovo>
  );
}

type EstadoBusca = "buscando" | "ok" | "nao-achei" | null;

/**
 * Mantém as coordenadas do botão de endereço em dia: 1,2 s depois de parar
 * de digitar o endereço, procura no mapa e grava lat/lng. Botões criados
 * antes da prévia (sem coordenadas) são procurados ao abrir o editor.
 */
function useBuscaDoMapa(item: ItemLink, onMudar: (c: ItemEntrada) => void): EstadoBusca {
  const [estado, setEstado] = useState<EstadoBusca>(null);
  const endereco = (item.endereco ?? "").trim();
  // Endereço que já tem coordenadas certas: não precisa procurar de novo.
  const ultimo = useRef<string | null>(item.lat != null ? endereco : null);
  const mudar = useRef(onMudar);
  mudar.current = onMudar;

  useEffect(() => {
    if (item.tipo !== "mapa" || endereco.length < 6 || ultimo.current === endereco) return;
    let vivo = true;
    const espera = setTimeout(async () => {
      ultimo.current = endereco;
      setEstado("buscando");
      try {
        const c = await coordenadasDoEndereco(endereco, item.local_nome);
        if (!vivo) return;
        mudar.current(c ? { lat: c.lat, lng: c.lng } : { lat: null, lng: null });
        setEstado(c ? "ok" : "nao-achei");
      } catch {
        if (vivo) setEstado(null);
      }
    }, 1200);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [item.tipo, endereco, item.local_nome]);

  return estado;
}

function NovoMapa({ onCancelar, onCriar }: { onCancelar: () => void; onCriar: (c: ItemEntrada) => Promise<void> }) {
  const [local, setLocal] = useState("");
  const [endereco, setEndereco] = useState("");
  const [titulo, setTitulo] = useState("Nosso endereço");
  const [criando, setCriando] = useState(false);
  const url = linkDoEndereco(local, endereco);

  async function criar() {
    if (!endereco.trim() || !url) return;
    setCriando(true);
    try {
      // Acha o endereço no mapa já na criação; se não achar, cria sem prévia.
      const coordenadas = await coordenadasDoEndereco(endereco, local).catch(() => null);
      await onCriar({
        ...(coordenadas ?? {}),
        tipo: "mapa",
        titulo: titulo.trim() || "Nosso endereço",
        local_nome: local.trim() || null,
        endereco: endereco.trim(),
        url,
      });
    } catch (e) {
      toast((e as Error).message, "error");
      setCriando(false);
    }
  }

  return (
    <CaixaNovo titulo="Botão de endereço com mapa">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
        className="flex flex-col gap-2.5"
      >
        <input
          autoFocus
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          maxLength={120}
          placeholder="Nome do local (ex.: Clínica Sorriso)"
          aria-label="Nome do local"
          className="campo w-full"
        />
        <input
          value={endereco}
          onChange={(e) => setEndereco(e.target.value)}
          maxLength={300}
          placeholder="Endereço completo: rua, número, bairro, cidade"
          aria-label="Endereço"
          className="campo w-full"
        />
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Texto do botão" aria-label="Texto do botão" className="campo w-full" />
        <span className="text-[12px] leading-normal text-texto-3">
          Na página, o botão abre uma janela com o mapa e os atalhos “Como chegar” (Google Maps) e Waze. Dica: escreva o nome do local como está no
          Google, para o mapa achar o lugar certo.
        </span>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancelar} className="btn btn-secundario btn-40">
            Cancelar
          </button>
          <button type="submit" disabled={criando || !endereco.trim()} className="btn btn-primario btn-40">
            {criando ? "Adicionando…" : "Adicionar"}
          </button>
        </div>
      </form>
    </CaixaNovo>
  );
}

function NovoVideo({ onCancelar, onCriar }: { onCancelar: () => void; onCriar: (c: ItemEntrada) => Promise<void> }) {
  const [url, setUrl] = useState("");
  const [titulo, setTitulo] = useState("");
  const [criando, setCriando] = useState(false);
  const endereco = enderecoDoBotao(url);
  const id = idDoYoutube(endereco);

  async function criar() {
    if (!endereco || !id) return;
    setCriando(true);
    try {
      await onCriar({ tipo: "video", url: endereco, titulo: titulo.trim() });
    } catch (e) {
      toast((e as Error).message, "error");
      setCriando(false);
    }
  }

  return (
    <CaixaNovo titulo="Vídeo do YouTube na página">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
        className="flex flex-col gap-2.5"
      >
        <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link do vídeo (youtube.com/watch?v=… ou youtu.be/…)" aria-label="Link do vídeo" className="campo w-full" />
        {id && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" className="aspect-video w-48 rounded-[10px] object-cover" />}
        {url && !id && <span className="text-[12px] font-semibold text-erro-texto">Esse não parece um link de vídeo do YouTube.</span>}
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Legenda (opcional)" aria-label="Legenda" className="campo w-full" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancelar} className="btn btn-secundario btn-40">
            Cancelar
          </button>
          <button type="submit" disabled={criando || !id} className="btn btn-primario btn-40">
            {criando ? "Adicionando…" : "Adicionar"}
          </button>
        </div>
      </form>
    </CaixaNovo>
  );
}

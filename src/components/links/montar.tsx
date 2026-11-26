import { ArrowLeft, Monitor, Palette, Plus, Smartphone, UserRound, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ds/carregando";
import { SegmentedControl } from "@/components/ds/controles";
import type { DadosPublicos, Dispositivo, Layout } from "@/lib/links";

/** A própria página pública em modo edição (public/pagina-links + editar.js). */
const ENDERECO = `${import.meta.env.BASE_URL.replace(/\/?$/, "/")}pagina-links/index.html?editar=1`;

/**
 * Tela de cada aparelho, em px "de verdade" (o CSS da página decide pela
 * largura): MacBook 16:10 e iPhone. O aparelho é encolhido para caber na
 * janela, e a página rola dentro da tela dele.
 */
const TELA: Record<Dispositivo, { largura: number; altura: number }> = {
  computador: { largura: 1280, altura: 800 },
  celular: { largura: 390, altura: 844 },
};
/**
 * Moldura preta (px na tela do portal, não escala): mesma espessura nos
 * quatro lados. O canto da tela segue a regra das curvas concêntricas:
 * raio de dentro = raio de fora − espessura da moldura.
 */
const MOLDURA: Record<Dispositivo, { espessura: number; raio: number }> = {
  computador: { espessura: 14, raio: 22 },
  celular: { espessura: 12, raio: 54 },
};

type Mensagem =
  | { tipo: "overso-links-pronta" }
  | { tipo: "overso-links-selecionar"; id: string | null }
  | { tipo: "overso-links-layout"; disp: Dispositivo; layout: NonNullable<Layout[Dispositivo]> };

export type AbaPainel = "adicionar" | "perfil" | "aparencia";

/**
 * Modo montar, em tela cheia (estilo Canva): barra em cima, a mesa de
 * trabalho com o aparelho no meio e o painel à direita. A página dentro do
 * aparelho é a página real em modo edição: arrastar, tamanhos e clique para
 * editar acontecem lá dentro (editar.js); aqui fica a moldura e o painel.
 */
export function Montar({
  dados,
  selecionado,
  onSelecionar,
  onLayout,
  onSair,
  titulo,
  selo,
  acoes,
  painelCard,
  painelAdicionar,
  painelPerfil,
  painelAparencia,
}: {
  dados: DadosPublicos;
  selecionado: string | null;
  onSelecionar: (id: string | null) => void;
  onLayout: (disp: Dispositivo, layout: NonNullable<Layout[Dispositivo]>) => void;
  onSair: () => void;
  titulo: string;
  /** "No ar" / "Rascunho" e o aviso de salvamento. */
  selo: ReactNode;
  /** Copiar link, Abrir, Publicar. */
  acoes: ReactNode;
  /** Painel do card selecionado (null quando nenhum). */
  painelCard: ReactNode | null;
  painelAdicionar: ReactNode;
  painelPerfil: ReactNode;
  painelAparencia: ReactNode;
}) {
  const quadro = useRef<HTMLIFrameElement>(null);
  const mesa = useRef<HTMLDivElement>(null);
  const [disp, setDisp] = useState<Dispositivo>("computador");
  const [aba, setAba] = useState<AbaPainel>("adicionar");
  const [pronta, setPronta] = useState(false);
  const [espaco, setEspaco] = useState({ largura: 1000, altura: 700 });

  const ref = useRef({ onSelecionar, onLayout });
  ref.current = { onSelecionar, onLayout };

  // Tela cheia de verdade: a página do portal por trás não rola.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  useEffect(() => {
    function ouvir(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.source !== quadro.current?.contentWindow) return;
      const msg = e.data as Mensagem | null;
      if (!msg) return;
      if (msg.tipo === "overso-links-pronta") setPronta(true);
      else if (msg.tipo === "overso-links-selecionar") ref.current.onSelecionar(msg.id);
      else if (msg.tipo === "overso-links-layout" && (msg.disp === "computador" || msg.disp === "celular")) ref.current.onLayout(msg.disp, msg.layout);
    }
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);

  useLayoutEffect(() => {
    const el = mesa.current;
    if (!el) return;
    const medir = () => setEspaco({ largura: el.clientWidth, altura: el.clientHeight });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const enviar = (msg: object) => quadro.current?.contentWindow?.postMessage(msg, window.location.origin);

  useEffect(() => {
    if (pronta) enviar({ tipo: "overso-links", dados });
  }, [dados, pronta]);

  useEffect(() => {
    if (pronta) enviar({ tipo: "overso-links-selecao", id: selecionado });
  }, [selecionado, pronta, dados]);

  // Esc fecha a edição do card (e não sai do modo montar sem querer).
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape" && selecionado) ref.current.onSelecionar(null);
    }
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [selecionado]);

  const tela = TELA[disp];
  const moldura = MOLDURA[disp];
  const raioTela = Math.max(0, moldura.raio - moldura.espessura);
  const folga = 48;
  const escala = Math.min(
    1,
    (espaco.largura - folga - moldura.espessura * 2) / tela.largura,
    (espaco.altura - folga - moldura.espessura * 2) / tela.altura,
  );
  // Medida exata da escala (sem arredondar): arredondar deixava uma fresta
  // de menos de 1px entre a página e a moldura.
  const larguraTela = tela.largura * escala;
  const alturaTela = tela.altura * escala;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-gelo text-marinho">
      {/* ── Barra de cima ── */}
      <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-3 border-b border-borda bg-superficie px-4 py-2.5">
        <button type="button" onClick={onSair} className="btn btn-secundario btn-40" title="Voltar para as outras abas (métricas, configurações)">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden /> Sair
        </button>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[14px] font-bold">{titulo}</span>
          <span className="flex items-center gap-2 text-[12px]">{selo}</span>
        </div>

        <div className="mx-auto">
          <SegmentedControl<Dispositivo>
            rotulo="Arrumação de"
            valor={disp}
            onChange={setDisp}
            opcoes={[
              {
                id: "computador",
                rotulo: (
                  <span className="flex items-center gap-1.5 px-2">
                    <Monitor size={15} strokeWidth={1.9} aria-hidden /> Computador
                  </span>
                ),
              },
              {
                id: "celular",
                rotulo: (
                  <span className="flex items-center gap-1.5 px-2">
                    <Smartphone size={15} strokeWidth={1.9} aria-hidden /> Celular
                  </span>
                ),
              },
            ]}
          />
        </div>

        <div className="flex items-center gap-2">{acoes}</div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ── Mesa de trabalho com o aparelho ── */}
        <div
          ref={mesa}
          className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden"
          style={{
            backgroundColor: "var(--bg-app)",
            backgroundImage: "radial-gradient(color-mix(in srgb, var(--text) 14%, transparent) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
          onClick={(e) => {
            // Clicar na mesa, fora do aparelho, tira a seleção.
            if (e.target === e.currentTarget) onSelecionar(null);
          }}
        >
          <div
            className="relative shrink-0 bg-[#0b0b0c] shadow-[0_30px_80px_rgba(14,24,38,0.35),inset_0_0_0_1px_rgba(255,255,255,0.08)]"
            style={{
              padding: moldura.espessura,
              borderRadius: moldura.raio,
            }}
          >
            {disp === "computador" ? (
              // Câmera do MacBook, no meio da borda de cima.
              <span
                aria-hidden
                className="absolute left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-[#2a2d33]"
                style={{ top: (moldura.espessura - 5) / 2 }}
              />
            ) : (
              // Ilha do iPhone, por cima da tela.
              <span
                aria-hidden
                className="absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#0b0b0c]"
                style={{ top: moldura.espessura + 10 * escala, width: 120 * escala, height: 34 * escala }}
              />
            )}
            {/* clip-path, e não só border-radius: o Chrome às vezes ignora o
                arredondamento num iframe escalado e o canto saía reto. O fundo é
                da cor da moldura, para nenhuma fresta aparecer branca. */}
            <div
              className="relative overflow-hidden bg-[#0b0b0c]"
              style={{
                width: larguraTela,
                height: alturaTela,
                borderRadius: raioTela,
                clipPath: `inset(0 round ${raioTela}px)`,
                isolation: "isolate",
              }}
            >
              <iframe
                ref={quadro}
                src={ENDERECO}
                title="Página de links em edição"
                sandbox="allow-scripts allow-same-origin"
                onLoad={() => {
                  setPronta(true);
                  enviar({ tipo: "overso-links", dados });
                }}
                className="block origin-top-left border-0 bg-[#0b0b0c]"
                style={{ width: tela.largura, height: tela.altura, transform: `scale(${escala})` }}
              />
              {!pronta && (
                <span role="status" aria-label="Carregando a página" className="absolute inset-0 flex items-center justify-center bg-[#0b0b0c]">
                  <Spinner tamanho={34} claro />
                </span>
              )}
            </div>
          </div>

          <p className="pointer-events-none absolute bottom-3 left-0 right-0 m-0 text-center text-[12px] font-semibold text-texto-3">
            Arraste para mudar de lugar · passe o mouse para o tamanho · clique para editar ·{" "}
            {disp === "computador" ? "a arrumação do celular é separada" : "a arrumação do computador é separada"}
          </p>
        </div>

        {/* ── Painel ── */}
        <aside className="flex w-[380px] shrink-0 flex-col border-l border-borda bg-superficie">
          {painelCard ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-borda px-4 py-3">
                <span className="text-[14px] font-bold">Editar card</span>
                <button type="button" onClick={() => onSelecionar(null)} aria-label="Fechar" title="Fechar (Esc)" className="btn-icone h-8 w-8 min-h-0">
                  <X size={16} strokeWidth={2} aria-hidden />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">{painelCard}</div>
            </>
          ) : (
            <>
              <div role="tablist" aria-label="Painel" className="grid shrink-0 grid-cols-3 gap-1 border-b border-borda p-2">
                {(
                  [
                    ["adicionar", "Adicionar", Plus],
                    ["perfil", "Perfil", UserRound],
                    ["aparencia", "Aparência", Palette],
                  ] as const
                ).map(([id, rotulo, Icone]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={aba === id}
                    onClick={() => setAba(id)}
                    className={`flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border-0 text-[13px] font-bold transition-colors ${
                      aba === id ? "bg-azul-claro text-link" : "bg-transparent text-texto-3 hover:bg-gelo hover:text-marinho"
                    }`}
                  >
                    <Icone size={15} strokeWidth={2} aria-hidden /> {rotulo}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {aba === "adicionar" && painelAdicionar}
                {aba === "perfil" && painelPerfil}
                {aba === "aparencia" && painelAparencia}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

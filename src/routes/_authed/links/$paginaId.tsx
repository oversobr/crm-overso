import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate, useRouter } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, LoaderCircle, Pencil, Smartphone, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Card, EmptyState } from "@/components/ds/card";
import { Tabs } from "@/components/ds/controles";
import { ConfigPagina, copiarLink } from "@/components/links/config-pagina";
import { EditorAparencia } from "@/components/links/editor-aparencia";
import { AdicionarItens, CartaoItem } from "@/components/links/editor-links";
import { Montar } from "@/components/links/montar";
import { EditorPerfil } from "@/components/links/editor-perfil";
import { MetricasLinks } from "@/components/links/metricas-links";
import { PreviaCelular } from "@/components/links/previa-celular";
import type { EstadoSalvamento } from "@/components/links/salvar-depois";
import { estadoJunto, useSalvarDepois } from "@/components/links/salvar-depois";
import { ModuloDesativado } from "@/components/modulo";
import { usePainel } from "@/components/painel";
import { TopBar } from "@/components/shell/top-bar";
import { useAcesso } from "@/lib/acesso";
import type { Dispositivo, ItemEntrada, ItemLink, Layout, PaginaEntrada, PaginaLinks } from "@/lib/links";
import {
  criarItemLinks,
  dadosPublicos,
  DOMINIO_LINKS,
  itensLinksQuery,
  metricasLinksQuery,
  paginaLinksQuery,
  removerItemLinks,
  removerPaginaLinks,
  salvarItemLinks,
  salvarPaginaLinks,
  urlPublica,
} from "@/lib/links";
import { toast } from "@/lib/toast";
import { modulosDe } from "@/lib/types";

export const Route = createFileRoute("/_authed/links/$paginaId")({ component: Editor });

// "montar" não é aba: é o editor de tela cheia, aberto pelo botão "Editar página".
type Aba = "montar" | "perfil" | "aparencia" | "metricas" | "config";

function Editor() {
  const { projeto } = usePainel();
  if (!modulosDe(projeto).links) {
    return (
      <>
        <TopBar titulo="Links" />
        <div className="mt-5">
          <ModuloDesativado modulo="links" />
        </div>
      </>
    );
  }
  return <EditorTela />;
}

function EditorTela() {
  const { paginaId } = Route.useParams();
  const { projeto } = usePainel();
  const pagQ = useQuery(paginaLinksQuery(paginaId));
  const itensQ = useQuery(itensLinksQuery(paginaId));

  if (pagQ.error || itensQ.error) {
    return (
      <div className="flex flex-col gap-5">
        <TopBar titulo="Links" acoes={<></>} />
        <Card>
          <EmptyState icone={<TriangleAlert size={20} aria-hidden />} titulo="Não consegui abrir esta página">
            {((pagQ.error ?? itensQ.error) as Error).message}
          </EmptyState>
        </Card>
      </div>
    );
  }

  if (pagQ.isLoading || itensQ.isLoading) {
    return (
      <div className="flex flex-col gap-5">
        <TopBar titulo="Links" acoes={<></>} />
        <Card>
          <EmptyState>Abrindo a página…</EmptyState>
        </Card>
      </div>
    );
  }

  const pagina = pagQ.data;
  // Trocou de cliente com o editor aberto: "Links" abre a página do cliente novo.
  if (pagina && projeto && pagina.project_id !== projeto.id) return <Navigate to="/links" replace />;
  if (!pagina || pagina.project_id !== projeto?.id) {
    return (
      <div className="flex flex-col gap-5">
        <TopBar titulo="Links" acoes={<></>} />
        <Card>
          <EmptyState
            icone={<TriangleAlert size={20} aria-hidden />}
            titulo={pagina ? "Esta página é de outro cliente" : "Página não encontrada"}
            acao={
              <Link to="/links" className="btn btn-secundario btn-40">
                Ver as páginas de {projeto?.nome ?? "cliente"}
              </Link>
            }
          >
            {pagina ? "Troque de cliente no menu para editá-la." : "Ela pode ter sido apagada."}
          </EmptyState>
        </Card>
      </div>
    );
  }

  // key: outra página (ou recarga) começa um editor limpo, com o estado do banco.
  return <EditorCarregado key={pagina.id} inicial={pagina} itensIniciais={itensQ.data ?? []} />;
}

function EditorCarregado({ inicial, itensIniciais }: { inicial: PaginaLinks; itensIniciais: ItemLink[] }) {
  const qc = useQueryClient();
  const router = useRouter();
  const { projeto } = usePainel();
  const { superAdmin, podeGerenciar } = useAcesso(projeto?.id);

  // O editor trabalha numa cópia local: a prévia reage a cada tecla, e o
  // banco recebe as mudanças em lote, alguns instantes depois.
  const [pagina, setPagina] = useState<PaginaLinks>(inicial);
  const [itens, setItens] = useState<ItemLink[]>(() => [...itensIniciais].sort((a, b) => a.ordem - b.ordem));
  // Entrar em Links abre as métricas; editar é pelo botão do topo.
  const [aba, setAba] = useState<Aba>("metricas");
  // Card clicado na tela de montar: o painel ao lado abre para editá-lo.
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [previaAberta, setPreviaAberta] = useState(false);

  const filaPagina = useSalvarDepois<PaginaEntrada>(async (id, campos) => {
    const salva = await salvarPaginaLinks(id, campos);
    qc.setQueryData(["links-pagina", id], salva);
    void qc.invalidateQueries({ queryKey: ["links-paginas", salva.project_id] });
  });
  const filaItens = useSalvarDepois<ItemEntrada>((id, campos) => salvarItemLinks(id, campos));
  const estado = estadoJunto(filaPagina.estado, filaItens.estado);
  const erro = filaPagina.erro ?? filaItens.erro;

  useEffect(() => {
    if (erro) toast(erro, "error", 6000);
  }, [erro]);

  // Cliques dos últimos 30 dias, para o número em cada botão da lista.
  const { data: metricas } = useQuery(metricasLinksQuery(pagina.id, 30));
  const cliques = useMemo(
    () => Object.fromEntries((metricas?.itens ?? []).filter((i) => i.id).map((i) => [i.id!, Number(i.cliques)])),
    [metricas],
  );

  const dados = useMemo(() => dadosPublicos(pagina, itens), [pagina, itens]);
  // A tela de montar mostra também os escondidos, para dar para arrumá-los.
  const dadosMontar = useMemo(() => dadosPublicos(pagina, itens, true), [pagina, itens]);
  const itemSelecionado = selecionado ? (itens.find((i) => i.id === selecionado) ?? null) : null;

  function mudarLayout(disp: Dispositivo, arrumacao: NonNullable<Layout[Dispositivo]>) {
    // Guarda só os cards que existem: apagado não deixa lixo na arrumação.
    const ids = new Set(itens.map((i) => i.id));
    const limpo = Object.fromEntries(Object.entries(arrumacao).filter(([id]) => ids.has(id)));
    mudarPagina({ layout: { ...(pagina.layout ?? {}), [disp]: limpo } });
  }

  function mudarPagina(campos: PaginaEntrada) {
    setPagina((p) => ({ ...p, ...campos }));
    filaPagina.agendar(pagina.id, campos);
  }

  function mudarItem(id: string, campos: ItemEntrada) {
    setItens((lista) => lista.map((i) => (i.id === id ? { ...i, ...campos } : i)));
    filaItens.agendar(id, campos);
  }

  async function adicionarItem(campos: ItemEntrada) {
    const novo = await criarItemLinks(pagina.id, campos);
    setItens((lista) => [...lista, novo].sort((a, b) => a.ordem - b.ordem));
  }

  async function removerItem(id: string) {
    if (selecionado === id) setSelecionado(null);
    filaItens.esquecer(id);
    await removerItemLinks(id);
    setItens((lista) => lista.filter((i) => i.id !== id));
  }

  async function publicar(v: boolean) {
    await filaPagina.descarregar();
    await filaItens.descarregar();
    try {
      const salva = await salvarPaginaLinks(pagina.id, { publicada: v });
      setPagina((p) => ({ ...p, publicada: salva.publicada }));
      qc.setQueryData(["links-pagina", pagina.id], salva);
      void qc.invalidateQueries({ queryKey: ["links-paginas", pagina.project_id] });
      toast(v ? `Página no ar em ${DOMINIO_LINKS}/${pagina.slug}` : "Página fora do ar. Quem abrir o link verá “página não encontrada”.");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function trocarSlug(slug: string) {
    await filaPagina.descarregar();
    const salva = await salvarPaginaLinks(pagina.id, { slug });
    setPagina((p) => ({ ...p, slug: salva.slug }));
    qc.setQueryData(["links-pagina", pagina.id], salva);
    void qc.invalidateQueries({ queryKey: ["links-paginas", pagina.project_id] });
  }

  async function removerPagina() {
    filaPagina.esquecer(pagina.id);
    for (const i of itens) filaItens.esquecer(i.id);
    await removerPaginaLinks(pagina);
    await qc.invalidateQueries({ queryKey: ["links-paginas", pagina.project_id] });
    toast("Página apagada.");
    void router.navigate({ to: "/links" });
  }

  const comPrevia = aba !== "metricas" && aba !== "montar";

  const botoesDaPagina = (
    <>
      <button type="button" onClick={() => void copiarLink(pagina.slug)} className="btn btn-secundario btn-40" title={urlPublica(pagina.slug)}>
        <Copy size={15} strokeWidth={1.9} aria-hidden />
        <span className="hidden sm:inline">Copiar link</span>
      </button>
      {pagina.publicada ? (
        <a href={urlPublica(pagina.slug)} target="_blank" rel="noreferrer" className="btn btn-secundario btn-40">
          <ExternalLink size={15} strokeWidth={1.9} aria-hidden />
          <span className="hidden sm:inline">Abrir</span>
        </a>
      ) : (
        <button type="button" onClick={() => void publicar(true)} className="btn btn-primario btn-40">
          Publicar
        </button>
      )}
    </>
  );

  if (aba === "montar") {
    return (
      <Montar
        dados={dadosMontar}
        selecionado={selecionado}
        onSelecionar={setSelecionado}
        onLayout={mudarLayout}
        onSair={() => {
          setSelecionado(null);
          setAba("metricas");
        }}
        titulo={pagina.titulo || pagina.slug}
        selo={
          <>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${pagina.publicada ? "bg-sucesso-fundo text-sucesso" : "bg-alerta-fundo text-alerta"}`}>
              {pagina.publicada ? "No ar" : "Rascunho"}
            </span>
            <span className="truncate text-texto-3">
              {DOMINIO_LINKS}/{pagina.slug}
            </span>
            <IndicadorSalvamento estado={estado} />
          </>
        }
        acoes={botoesDaPagina}
        painelCard={
          itemSelecionado ? (
            <div className="flex flex-col gap-3">
              <CartaoItem
                key={itemSelecionado.id}
                item={itemSelecionado}
                cliques={cliques[itemSelecionado.id] ?? 0}
                primeiro
                ultimo
                arrastando={false}
                projectId={pagina.project_id}
                paginaId={pagina.id}
                onArrastar={() => {}}
                onMudar={(c) => mudarItem(itemSelecionado.id, c)}
                onMover={() => {}}
                onRemover={() => removerItem(itemSelecionado.id)}
                semOrdem
              />
              <p className="m-0 text-[12px] leading-normal text-texto-3">
                Tamanho e lugar se escolhem na própria página: passe o mouse sobre o card para os tamanhos e arraste para mudar de lugar.
              </p>
            </div>
          ) : null
        }
        painelAdicionar={
          <div className="flex flex-col gap-3">
            <AdicionarItens itens={itens} onAdicionar={adicionarItem} compacto />
            <p className="m-0 text-[12px] leading-normal text-texto-3">
              O card novo entra no primeiro espaço livre da página. Clique num card para editar o texto, o link e a imagem.
            </p>
          </div>
        }
        painelPerfil={<EditorPerfil pagina={pagina} podeVerificar={superAdmin} onMudar={mudarPagina} />}
        painelAparencia={<EditorAparencia pagina={pagina} podeTirarMarca={superAdmin} onMudar={(tema) => mudarPagina({ tema })} estreito />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <TopBar
        titulo="Links"
        subtitulo={`A página de links da bio de ${projeto?.nome ?? "cliente"}, sem anúncios`}
        acoes={
          <>
            <IndicadorSalvamento estado={estado} />
            <button type="button" onClick={() => setAba("montar")} className="btn btn-primario btn-40">
              <Pencil size={15} strokeWidth={2} aria-hidden /> Editar página
            </button>
            {botoesDaPagina}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${pagina.publicada ? "bg-sucesso-fundo text-sucesso" : "bg-alerta-fundo text-alerta"}`}
        >
          {pagina.publicada ? "No ar" : "Rascunho: só você vê"}
        </span>
        <span className="min-w-0 truncate text-[13px] font-semibold text-texto-3">
          {DOMINIO_LINKS}/{pagina.slug}
        </span>
      </div>

      <Tabs<Aba>
        rotulo="Partes da página"
        valor={aba}
        onChange={setAba}
        abas={[
          { id: "metricas", rotulo: "Métricas" },
          { id: "perfil", rotulo: "Perfil" },
          { id: "aparencia", rotulo: "Aparência" },
          { id: "config", rotulo: "Configurações" },
        ]}
      />

      <div className={comPrevia ? "grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]" : ""}>
        <div className="min-w-0">
          {aba === "perfil" && <EditorPerfil pagina={pagina} podeVerificar={superAdmin} onMudar={mudarPagina} />}
          {aba === "aparencia" && <EditorAparencia pagina={pagina} podeTirarMarca={superAdmin} onMudar={(tema) => mudarPagina({ tema })} />}
          {aba === "metricas" && <MetricasLinks paginaId={pagina.id} publicada={pagina.publicada} itens={itens} />}
          {aba === "config" && (
            <ConfigPagina
              pagina={pagina}
              podeRemover={podeGerenciar}
              onPublicar={publicar}
              onTrocarSlug={trocarSlug}
              onRemover={removerPagina}
            />
          )}
        </div>

        {comPrevia && (
          <aside className="sticky top-4 hidden lg:block" aria-label="Prévia">
            <PreviaCelular dados={dados} />
            <p className="mt-3 text-center text-[12px] text-texto-3">Prévia ao vivo. Os botões não abrem aqui.</p>
          </aside>
        )}
      </div>

      {/* No celular e no tablet a prévia abre por cima, num botão flutuante. */}
      {comPrevia && (
        <button
          type="button"
          onClick={() => setPreviaAberta(true)}
          className="btn btn-escuro btn-pilula fixed bottom-5 right-5 z-30 shadow-[0_10px_24px_rgba(14,24,38,0.28)] lg:hidden"
        >
          <Smartphone size={16} strokeWidth={1.9} aria-hidden /> Prévia
        </button>
      )}
      {previaAberta && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[var(--overlay)] p-4 lg:hidden" role="dialog" aria-label="Prévia">
          <button type="button" onClick={() => setPreviaAberta(false)} className="btn btn-claro btn-40 btn-pilula">
            <X size={15} strokeWidth={2} aria-hidden /> Fechar prévia
          </button>
          <div className="max-h-[calc(100dvh-90px)] overflow-auto">
            <PreviaCelular dados={dados} largura={Math.min(320, typeof window === "undefined" ? 320 : window.innerWidth - 60)} />
          </div>
        </div>
      )}
    </div>
  );
}

function IndicadorSalvamento({ estado }: { estado: EstadoSalvamento }) {
  if (estado === "ocioso") return null;
  return (
    <span
      role="status"
      className={`flex items-center gap-1.5 text-[12px] font-bold ${estado === "erro" ? "text-erro-texto" : "text-texto-3"}`}
    >
      {estado === "salvando" && <LoaderCircle size={14} strokeWidth={2} className="animate-spin" aria-hidden />}
      {estado === "salvo" && <Check size={14} strokeWidth={2.6} className="text-sucesso" aria-hidden />}
      {estado === "erro" && <TriangleAlert size={14} strokeWidth={2} aria-hidden />}
      {estado === "salvando" ? "Salvando…" : estado === "salvo" ? "Salvo" : "Não salvou"}
    </span>
  );
}

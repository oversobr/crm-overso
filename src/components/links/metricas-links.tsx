import { useQuery } from "@tanstack/react-query";
import { ChartColumn, Link2 } from "lucide-react";
import { useState } from "react";

import { AreaChart } from "@/components/ds/area-chart";
import { Card, EmptyState, KpiCard, Variacao } from "@/components/ds/card";
import { MenuSelect, Tabs } from "@/components/ds/controles";
import { deYmd } from "@/lib/datas";
import type { ItemLink, MetricasLinks } from "@/lib/links";
import { metricasLinksQuery, miniaturaDoItem, nomeDaOrigem } from "@/lib/links";

const inteiro = (n: number) => n.toLocaleString("pt-BR");
const pct = (parte: number, todo: number) => (todo > 0 ? (100 * parte) / todo : 0);
const pctTexto = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** Variação contra o período anterior, do mesmo tamanho. */
function variacao(agora: number, antes: number) {
  if (!antes) return agora ? <Variacao tom="bom">novo</Variacao> : null;
  const v = Math.round(((agora - antes) / antes) * 100);
  return <Variacao tom={v > 0 ? "bom" : v < 0 ? "ruim" : "neutro"}>{`${v > 0 ? "+" : ""}${v}%`}</Variacao>;
}

const NOME_DISPOSITIVO: Record<string, string> = { celular: "Celular", tablet: "Tablet", computador: "Computador" };

export function MetricasLinks({
  paginaId,
  publicada,
  itens = [],
}: {
  paginaId: string;
  publicada: boolean;
  /** Os cards da página, para mostrar a miniatura de cada um na lista de cliques. */
  itens?: ItemLink[];
}) {
  const [dias, setDias] = useState(30);
  const [serie, setSerie] = useState<"visitas" | "cliques">("visitas");
  const { data, isLoading, error } = useQuery(metricasLinksQuery(paginaId, dias));

  const periodo = (
    <MenuSelect
      rotulo="Período"
      valor={dias}
      onChange={setDias}
      opcoes={[
        { valor: 7, rotulo: "Últimos 7 dias" },
        { valor: 30, rotulo: "Últimos 30 dias" },
        { valor: 90, rotulo: "Últimos 90 dias" },
        { valor: 365, rotulo: "Últimos 12 meses" },
      ]}
    />
  );

  if (error) {
    return (
      <Card>
        <EmptyState icone={<ChartColumn size={20} aria-hidden />} titulo="Não consegui carregar as métricas">
          {(error as Error).message}
        </EmptyState>
      </Card>
    );
  }

  if (isLoading || !data) {
    return (
      <Card titulo="Métricas" acao={periodo}>
        <EmptyState>Carregando…</EmptyState>
      </Card>
    );
  }

  const m: MetricasLinks = data;
  const ctr = pct(m.cliques, m.visitas);
  const pontos = m.serie.map((d) => {
    const data = deYmd(d.dia);
    return {
      eixo: `${String(data.getDate()).padStart(2, "0")}/${String(data.getMonth() + 1).padStart(2, "0")}`,
      titulo: data.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }),
      valor: Number(serie === "visitas" ? d.visitas : d.cliques),
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-[13px] text-texto-3">
          {publicada ? "Contagem ao vivo da página publicada." : "A página ainda é rascunho: as visitas começam a contar quando ela for publicada."}
        </p>
        {periodo}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard rotulo="Visitas" valor={inteiro(m.visitas)} variacao={variacao(m.visitas, m.anterior.visitas)} contexto="Vezes que a página abriu" />
        <KpiCard rotulo="Visitantes únicos" valor={inteiro(m.visitantes)} contexto="Pessoas (aparelhos) diferentes" />
        <KpiCard rotulo="Cliques" valor={inteiro(m.cliques)} variacao={variacao(m.cliques, m.anterior.cliques)} contexto="Em todos os links" />
        <KpiCard rotulo="Taxa de clique" valor={pctTexto(ctr)} contexto="Cliques a cada 100 visitas" />
      </div>

      <Card
        titulo="Dia a dia"
        acao={
          <Tabs
            rotulo="Série"
            valor={serie}
            onChange={setSerie}
            abas={[
              { id: "visitas", rotulo: "Visitas" },
              { id: "cliques", rotulo: "Cliques" },
            ]}
          />
        }
      >
        {pontos.some((p) => p.valor > 0) ? (
          <AreaChart
            pontos={pontos}
            unidade={(n) => `${inteiro(n)} ${serie === "visitas" ? (n === 1 ? "visita" : "visitas") : n === 1 ? "clique" : "cliques"}`}
            descricao={`${serie === "visitas" ? "Visitas" : "Cliques"} por dia nos últimos ${dias} dias`}
          />
        ) : (
          <EmptyState icone={<ChartColumn size={20} aria-hidden />} titulo="Nada no período">
            Quando a página receber visitas, o gráfico aparece aqui.
          </EmptyState>
        )}
      </Card>

      <Card titulo="Cliques por link" subtitulo="Do mais clicado para o menos">
        {m.itens.length === 0 ? (
          <EmptyState>Nenhum clique no período.</EmptyState>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {m.itens.map((i) => {
              const parte = pct(Number(i.cliques), m.cliques);
              return (
                <li key={i.id ?? i.titulo} className="flex items-center gap-3">
                  <MiniaturaCard item={itens.find((x) => x.id === i.id)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={`min-w-0 truncate text-[14px] font-bold ${i.id ? "" : "text-texto-3"}`}>{i.titulo || "Sem título"}</span>
                    <span className="shrink-0 text-[13px] font-bold">
                      {inteiro(Number(i.cliques))}
                      <span className="ml-2 font-semibold text-texto-3">
                        {inteiro(Number(i.unicos))} {Number(i.unicos) === 1 ? "pessoa" : "pessoas"} · {pctTexto(pct(Number(i.cliques), m.visitas))} das visitas
                      </span>
                    </span>
                  </div>
                  <span className="h-2 overflow-hidden rounded-full bg-gelo">
                    <span className="block h-full rounded-full bg-azul" style={{ width: `${Math.max(parte, 1.5)}%` }} />
                  </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card titulo="De onde vêm as visitas" subtitulo="Instagram, Google, direto…">
          <Barras linhas={m.origens.map((o) => ({ nome: nomeDaOrigem(o.origem), valor: Number(o.visitas) }))} total={m.visitas} />
          <p className="m-0 text-[12px] leading-normal text-texto-3">
            Link aberto pelo WhatsApp entra em “Direto”. Para separar, divulgue com <code className="text-[11px]">?utm_source=whatsapp</code> no fim do
            endereço.
          </p>
        </Card>
        <Card titulo="Aparelho">
          <Barras linhas={m.dispositivos.map((d) => ({ nome: NOME_DISPOSITIVO[d.dispositivo] ?? d.dispositivo, valor: Number(d.visitas) }))} total={m.visitas} />
        </Card>
      </div>
    </div>
  );
}

/** Miniatura do card na lista de cliques; link apagado fica com o ícone neutro. */
function MiniaturaCard({ item }: { item: ItemLink | undefined }) {
  const m = item ? miniaturaDoItem(item) : null;
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-borda bg-gelo text-texto-3">
      {m?.tipo === "imagem" ? (
        <img src={m.src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : m?.tipo === "emoji" ? (
        <span className="text-[20px] leading-none">{m.texto}</span>
      ) : (
        <Link2 size={18} strokeWidth={1.9} aria-hidden />
      )}
    </span>
  );
}

function Barras({ linhas, total }: { linhas: { nome: string; valor: number }[]; total: number }) {
  if (!linhas.length) return <EmptyState>Sem visitas no período.</EmptyState>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {linhas.map((l) => {
        const parte = pct(l.valor, total);
        return (
          <li key={l.nome} className="flex flex-col gap-1">
            <div className="flex justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate font-bold">{l.nome}</span>
              <span className="shrink-0 font-semibold text-texto-3">
                {inteiro(l.valor)} · {pctTexto(parte)}
              </span>
            </div>
            <span className="h-1.5 overflow-hidden rounded-full bg-gelo">
              <span className="block h-full rounded-full bg-marinho" style={{ width: `${Math.max(parte, 1.5)}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

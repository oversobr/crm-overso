import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Link2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Card, EmptyState } from "@/components/ds/card";
import { ModuloDesativado } from "@/components/modulo";
import { usePainel } from "@/components/painel";
import { TopBar } from "@/components/shell/top-bar";
import {
  criarPaginaLinks,
  DOMINIO_LINKS,
  faltaTabelaLinks,
  paginasLinksQuery,
  problemaDoSlug,
  slugDe,
  slugDigitado,
} from "@/lib/links";
import { toast } from "@/lib/toast";
import { modulosDe } from "@/lib/types";

export const Route = createFileRoute("/_authed/links/")({ component: Links });

function Links() {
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
  return <LinksTela />;
}

function LinksTela() {
  const { projeto } = usePainel();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: paginas = [], isLoading, error } = useQuery(paginasLinksQuery(projeto?.id));
  const pagina = paginas[0];

  // Cada cliente tem uma página só: com ela criada, "Links" é o editor dela.
  // replace: o Voltar do navegador não cai de novo aqui e volta para o editor.
  useEffect(() => {
    if (pagina) void router.navigate({ to: "/links/$paginaId", params: { paginaId: pagina.id }, replace: true });
  }, [pagina, router]);

  const criar = useMutation({
    mutationFn: ({ slug, titulo }: { slug: string; titulo: string }) => criarPaginaLinks(projeto!.id, slug, titulo),
    onSuccess: async (p) => {
      await qc.invalidateQueries({ queryKey: ["links-paginas", projeto?.id] });
      void router.navigate({ to: "/links/$paginaId", params: { paginaId: p.id } });
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  // Cada cliente tem UMA página (40_links_uma_por_cliente.sql): o
  // formulário só aparece enquanto ela não existe.
  const formulario = projeto && (
    <NovaPagina
      sugestao={slugDe(projeto.nome)}
      nomePadrao={projeto.nome}
      enviando={criar.isPending}
      onCriar={(slug, titulo) => criar.mutate({ slug, titulo })}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <TopBar
        titulo="Links"
        subtitulo={`A página de links da bio de ${projeto?.nome ?? "cliente"}, sem anúncios`}
        acoes={<></>}
      />

      {error ? (
        <Card>
          <EmptyState icone={<Link2 size={20} aria-hidden />} titulo="Não consegui abrir as páginas">
            {faltaTabelaLinks(error) ? "O módulo Links ainda não foi ativado no banco: rode o supabase/38_links.sql." : (error as Error).message}
          </EmptyState>
        </Card>
      ) : isLoading || pagina ? (
        <Card>
          <EmptyState>Abrindo a página de links…</EmptyState>
        </Card>
      ) : (
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-4">
          <div className="flex flex-col items-center gap-2 pt-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-azul-claro text-link">
              <Link2 size={22} strokeWidth={1.9} aria-hidden />
            </span>
            <h2 className="m-0 text-[20px] font-extrabold">Crie a página de links</h2>
            <p className="m-0 max-w-[420px] text-[14px] leading-normal text-texto-3">
              Um endereço só para a bio do Instagram, com todos os links do cliente, sem propaganda, com cada visita e clique contados.
            </p>
          </div>
          {formulario}
        </div>
      )}
    </div>
  );
}

function NovaPagina({
  sugestao,
  nomePadrao,
  enviando,
  onCriar,
}: {
  sugestao: string;
  nomePadrao: string;
  enviando: boolean;
  onCriar: (slug: string, titulo: string) => void;
}) {
  const [slug, setSlug] = useState(sugestao);
  const [titulo, setTitulo] = useState(nomePadrao);
  const problema = slug ? problemaDoSlug(slug) : null;

  return (
    <Card titulo="Nova página">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!problemaDoSlug(slug)) onCriar(slug, titulo.trim());
        }}
        className="flex flex-col gap-3"
      >
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
          Endereço
          <span className="campo flex items-center pr-2" aria-invalid={problema ? true : undefined}>
            <span className="shrink-0 text-[14px] font-normal text-texto-3">{DOMINIO_LINKS}/</span>
            <input
              autoFocus
              value={slug}
              onChange={(e) => setSlug(slugDigitado(e.target.value))}
              placeholder="nome-do-cliente"
              maxLength={40}
              spellCheck={false}
              className="min-w-0 flex-1 border-0 bg-transparent text-[14px] font-semibold text-marinho"
            />
          </span>
          {problema ? (
            <span className="text-[12px] font-semibold text-erro-texto">{problema}</span>
          ) : (
            <span className="text-[12px] font-normal text-texto-3">Curto e fácil de digitar. Dá para trocar depois.</span>
          )}
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
          Nome que aparece na página
          <input value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 80))} className="campo w-full" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="submit" disabled={!slug || Boolean(problema) || enviando} className="btn btn-primario">
            {enviando ? "Criando…" : "Criar página"}
          </button>
        </div>
      </form>
    </Card>
  );
}

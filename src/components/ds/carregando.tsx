import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Spinner do portal: anel azul girando. */
export function Spinner({ tamanho = 28, claro = false, className = "" }: { tamanho?: number; claro?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full motion-reduce:animate-[spin_2.4s_linear_infinite] ${
        claro ? "border-white/25 border-t-white" : "border-azul/20 border-t-azul"
      } ${className}`}
      style={{ width: tamanho, height: tamanho, borderWidth: Math.max(2, Math.round(tamanho / 9)) }}
    />
  );
}

/** Quanto tempo sem nenhuma consulta nova até dar a tela por carregada. */
const SOSSEGO_MS = 150;
/** Trava de segurança: uma consulta que nunca responde não prende a tela. */
const LIMITE_MS = 12_000;

/**
 * A tela está carregando? Regra:
 *
 *  - começa VERDADEIRO (a tela nasce escondida) ao abrir o portal e toda
 *    vez que `chave` muda (outra tela, outro cliente);
 *  - só fica falso quando nenhuma consulta está buscando dados pela
 *    primeira vez e assim fica por SOSSEGO_MS. As consultas vêm em
 *    sequência (cliente → campanhas → dados da tela) e, entre uma e outra,
 *    há instantes sem nada buscando: o sossego cobre essas brechas;
 *  - depois de carregada, buscas dentro da tela (filtro, busca, atualizar)
 *    não escondem a tela de novo.
 *
 * Consulta pode ficar de fora com `meta: { semVeu: true }`.
 */
export function useTelaCarregando(chave: unknown): boolean {
  const pendentes = useIsFetching({
    predicate: (q) => q.state.status === "pending" && !(q.meta as { semVeu?: boolean } | undefined)?.semVeu,
  });
  const [carregando, setCarregando] = useState(true);
  const anterior = useRef(chave);

  // useLayoutEffect: troca de tela esconde ANTES de pintar, então a tela
  // nova não aparece nem por um quadro.
  useLayoutEffect(() => {
    if (anterior.current === chave) return;
    anterior.current = chave;
    setCarregando(true);
  }, [chave]);

  useEffect(() => {
    if (!carregando || pendentes > 0) return;
    const t = setTimeout(() => setCarregando(false), SOSSEGO_MS);
    return () => clearTimeout(t);
  }, [carregando, pendentes]);

  useEffect(() => {
    if (!carregando) return;
    const t = setTimeout(() => setCarregando(false), LIMITE_MS);
    return () => clearTimeout(t);
  }, [carregando, chave]);

  return carregando;
}

/** O que conta como card no portal (os formatos que as telas usam). */
const SELETOR_CARD = "section, .rounded-\\[20px\\], .rounded-\\[18px\\], .rounded-2xl, .card-clicavel";
/** Até quantos cards entram um depois do outro; dali em diante, junto com o último. */
const CASCATA_MAX = 14;

/**
 * Entrada dos cards quando a tela aparece (o spinner saiu): sobem e surgem
 * em cascata, um 45ms depois do outro (CSS .card-entrando, em styles.css).
 * Card dentro de card entra junto com o de fora. A classe sai quando a
 * animação acaba, para não atrapalhar o hover dos cards.
 */
export function animarEntradaDosCards(raiz: HTMLElement | null): () => void {
  if (!raiz) return () => {};
  const todos = Array.from(raiz.querySelectorAll<HTMLElement>(SELETOR_CARD));
  const cards = todos.filter((el) => !el.parentElement?.closest(SELETOR_CARD) || !raiz.contains(el.parentElement.closest(SELETOR_CARD)));
  cards.forEach((el, i) => {
    el.style.setProperty("--entrada-i", String(Math.min(i, CASCATA_MAX)));
    el.classList.add("card-entrando");
  });
  const t = setTimeout(() => {
    cards.forEach((el) => {
      el.classList.remove("card-entrando");
      el.style.removeProperty("--entrada-i");
    });
  }, CASCATA_MAX * 45 + 450 + 150);
  return () => clearTimeout(t);
}

/** Só o spinner, no meio da área, sobre o fundo liso do portal (nada aparece por baixo). */
export function TelaCarregando({ fixo = false }: { fixo?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Carregando"
      className={`${fixo ? "fixed" : "absolute"} inset-0 z-[35] flex items-center justify-center bg-gelo`}
    >
      <Spinner tamanho={36} />
    </div>
  );
}

/** Para o `defaultPendingComponent` do roteador: a tela nova ainda está chegando. */
export function CarregandoRota() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite" aria-label="Carregando">
      <Spinner tamanho={36} />
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";

export type EstadoSalvamento = "ocioso" | "salvando" | "salvo" | "erro";

/**
 * Salvamento automático: cada mudança entra numa fila por registro (id) e
 * vai para o banco depois de `ms` sem mexer. Várias mudanças seguidas no
 * mesmo registro viram uma gravação só, com os campos mesclados.
 *
 * Ao sair da tela, o que estava esperando é gravado na hora; e, enquanto
 * houver algo na fila, fechar a aba pede confirmação.
 */
export function useSalvarDepois<T extends object>(salvar: (id: string, campos: T) => Promise<unknown>, ms = 700) {
  const fila = useRef(new Map<string, { campos: T; timer: ReturnType<typeof setTimeout> }>());
  const emVoo = useRef(0);
  const [estado, setEstado] = useState<EstadoSalvamento>("ocioso");
  const [erro, setErro] = useState<string | null>(null);
  const salvarRef = useRef(salvar);
  salvarRef.current = salvar;

  const enviar = useCallback(async (id: string) => {
    const item = fila.current.get(id);
    if (!item) return;
    fila.current.delete(id);
    clearTimeout(item.timer);
    emVoo.current += 1;
    setEstado("salvando");
    try {
      await salvarRef.current(id, item.campos);
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
      setEstado("erro");
    } finally {
      emVoo.current -= 1;
      if (emVoo.current === 0 && fila.current.size === 0) setEstado((s) => (s === "erro" ? s : "salvo"));
    }
  }, []);

  const agendar = useCallback(
    (id: string, campos: T) => {
      const atual = fila.current.get(id);
      if (atual) clearTimeout(atual.timer);
      const mesclado = { ...(atual?.campos ?? {}), ...campos } as T;
      fila.current.set(id, { campos: mesclado, timer: setTimeout(() => void enviar(id), ms) });
      setEstado("salvando");
    },
    [enviar, ms],
  );

  /** Grava agora o que estiver na fila (antes de publicar, trocar de aba…). */
  const descarregar = useCallback(async () => {
    await Promise.all([...fila.current.keys()].map((id) => enviar(id)));
  }, [enviar]);

  /** Tira um registro da fila sem gravar (o registro foi apagado). */
  const esquecer = useCallback((id: string) => {
    const item = fila.current.get(id);
    if (item) clearTimeout(item.timer);
    fila.current.delete(id);
  }, []);

  useEffect(() => {
    function antesDeSair(e: BeforeUnloadEvent) {
      if (fila.current.size || emVoo.current) e.preventDefault();
    }
    window.addEventListener("beforeunload", antesDeSair);
    const filaAtual = fila.current;
    return () => {
      window.removeEventListener("beforeunload", antesDeSair);
      // Saiu da tela com mudança esperando: grava sem esperar resposta.
      for (const [id, { campos, timer }] of filaAtual) {
        clearTimeout(timer);
        void salvarRef.current(id, campos).catch(() => {});
      }
      filaAtual.clear();
    };
  }, []);

  return { agendar, descarregar, esquecer, estado, erro };
}

/** Junta o estado de duas filas num só, para o aviso do topo. */
export function estadoJunto(a: EstadoSalvamento, b: EstadoSalvamento): EstadoSalvamento {
  if (a === "erro" || b === "erro") return "erro";
  if (a === "salvando" || b === "salvando") return "salvando";
  if (a === "salvo" || b === "salvo") return "salvo";
  return "ocioso";
}

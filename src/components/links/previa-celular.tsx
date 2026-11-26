import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ds/carregando";
import type { DadosPublicos } from "@/lib/links";

/** A página pública de verdade (public/pagina-links), em modo prévia. */
const ENDERECO_PREVIA = `${import.meta.env.BASE_URL.replace(/\/?$/, "/")}pagina-links/index.html?previa=1`;

/**
 * Prévia ao vivo: um celular com a PRÓPRIA página pública dentro, num
 * iframe. Não é uma imitação em React: o que aparece aqui é desenhado pelo
 * mesmo pagina.js que o visitante recebe, então não tem como a prévia e a
 * página saírem diferentes. Os dados vão por postMessage a cada mudança.
 */
export function PreviaCelular({ dados, largura = 320 }: { dados: DadosPublicos; largura?: number }) {
  const quadro = useRef<HTMLIFrameElement>(null);
  const [pronta, setPronta] = useState(false);

  // A página avisa quando terminou de carregar e já escuta as mensagens.
  useEffect(() => {
    function ouvir(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.source !== quadro.current?.contentWindow) return;
      if ((e.data as { tipo?: string } | null)?.tipo === "overso-links-pronta") setPronta(true);
    }
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);

  useEffect(() => {
    if (!pronta) return;
    quadro.current?.contentWindow?.postMessage({ tipo: "overso-links", dados }, window.location.origin);
  }, [dados, pronta]);

  // Proporção de um celular comum (390 × 844).
  const altura = Math.round(largura * 2.05);

  return (
    <div
      className="relative mx-auto shrink-0 rounded-[44px] border-[10px] border-[#1a1f26] bg-[#1a1f26] shadow-[0_24px_60px_rgba(14,24,38,0.28)]"
      style={{ width: largura + 20, height: altura + 20 }}
    >
      {/* Entalhe da câmera. */}
      <span aria-hidden className="absolute left-1/2 top-2 z-10 h-[22px] w-[92px] -translate-x-1/2 rounded-full bg-[#1a1f26]" />
      <iframe
        ref={quadro}
        src={ENDERECO_PREVIA}
        title="Prévia da página de links"
        // Sem allow-same-origin a página não conseguiria conferir de onde vem
        // a mensagem; sem allow-scripts não desenharia nada.
        sandbox="allow-scripts allow-same-origin"
        className="block h-full w-full rounded-[34px] bg-white"
        style={{ width: largura, height: altura }}
        onLoad={() => {
          // Carregou (ou recarregou): manda os dados atuais e passa a mandar a cada mudança.
          setPronta(true);
          quadro.current?.contentWindow?.postMessage({ tipo: "overso-links", dados }, window.location.origin);
        }}
      />
      {!pronta && (
        <span role="status" aria-label="Carregando a prévia" className="absolute inset-0 flex items-center justify-center rounded-[34px] bg-[#1a1f26]">
          <Spinner tamanho={30} claro />
        </span>
      )}
    </div>
  );
}

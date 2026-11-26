import { Copy, Download, ExternalLink, TriangleAlert } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { Card } from "@/components/ds/card";
import { Switch } from "@/components/ds/controles";
import type { PaginaLinks } from "@/lib/links";
import { DOMINIO_LINKS, problemaDoSlug, slugDigitado, urlPublica } from "@/lib/links";
import { toast } from "@/lib/toast";

export async function copiarLink(slug: string) {
  try {
    await navigator.clipboard.writeText(urlPublica(slug));
    toast("Link copiado. É só colar na bio do Instagram.");
  } catch {
    toast(urlPublica(slug), "success", 8000);
  }
}

export function ConfigPagina({
  pagina,
  podeRemover,
  onPublicar,
  onTrocarSlug,
  onRemover,
}: {
  pagina: PaginaLinks;
  podeRemover: boolean;
  onPublicar: (v: boolean) => Promise<void>;
  onTrocarSlug: (slug: string) => Promise<void>;
  onRemover: () => Promise<void>;
}) {
  const [slug, setSlug] = useState(pagina.slug);
  const [salvando, setSalvando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const problema = slug === pagina.slug ? null : problemaDoSlug(slug);

  async function trocar() {
    if (problema || slug === pagina.slug) return;
    const aviso = pagina.publicada
      ? `Trocar o endereço para ${DOMINIO_LINKS}/${slug}?\n\nO endereço antigo para de funcionar na hora: troque também o link da bio e qualquer QR Code impresso.`
      : `Trocar o endereço para ${DOMINIO_LINKS}/${slug}?`;
    if (!window.confirm(aviso)) return;
    setSalvando(true);
    try {
      await onTrocarSlug(slug);
      toast("Endereço trocado.");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card titulo="Publicação">
        <div className="flex items-center justify-between gap-4">
          <span className="flex flex-col gap-0.5">
            <span className="text-[14px] font-bold">{pagina.publicada ? "Página no ar" : "Rascunho"}</span>
            <span className="text-[12px] text-texto-3">
              {pagina.publicada
                ? "Qualquer pessoa com o link vê a página. As mudanças entram na hora."
                : "Ninguém vê a página até ela ser publicada. Edite à vontade."}
            </span>
          </span>
          <Switch
            ligado={pagina.publicada}
            disabled={publicando}
            rotulo={pagina.publicada ? "Tirar a página do ar" : "Publicar a página"}
            onChange={async (v) => {
              setPublicando(true);
              try {
                await onPublicar(v);
              } finally {
                setPublicando(false);
              }
            }}
          />
        </div>
      </Card>

      <Card titulo="Endereço" subtitulo="O link que vai na bio">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void trocar();
          }}
          className="flex flex-col gap-2"
        >
          <div className="flex flex-wrap gap-2">
            <label className="campo flex min-w-0 flex-1 items-center gap-0 pr-2" aria-invalid={problema ? true : undefined}>
              <span className="shrink-0 text-[14px] text-texto-3">{DOMINIO_LINKS}/</span>
              <input
                value={slug}
                onChange={(e) => setSlug(slugDigitado(e.target.value))}
                maxLength={40}
                spellCheck={false}
                aria-label="Endereço da página"
                className="min-w-0 flex-1 border-0 bg-transparent text-[14px] font-semibold text-marinho"
              />
            </label>
            <button type="submit" disabled={Boolean(problema) || slug === pagina.slug || salvando} className="btn btn-primario">
              {salvando ? "Salvando…" : "Salvar endereço"}
            </button>
          </div>
          {problema && <span className="text-[12px] font-semibold text-erro-texto">{problema}</span>}
        </form>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void copiarLink(pagina.slug)} className="btn btn-secundario btn-40">
            <Copy size={15} strokeWidth={1.9} aria-hidden /> Copiar link
          </button>
          <a href={urlPublica(pagina.slug)} target="_blank" rel="noreferrer" className="btn btn-secundario btn-40">
            <ExternalLink size={15} strokeWidth={1.9} aria-hidden /> Abrir página
          </a>
        </div>
      </Card>

      <CodigoQr slug={pagina.slug} />

      {podeRemover && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="flex items-start gap-3">
              <TriangleAlert size={18} strokeWidth={1.9} className="mt-0.5 shrink-0 text-erro-texto" aria-hidden />
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-bold">Apagar a página</span>
                <span className="text-[12px] text-texto-3">Some do ar na hora, com os links, as imagens e todas as métricas. Não tem volta.</span>
              </span>
            </span>
            <button
              type="button"
              disabled={removendo}
              onClick={async () => {
                if (!window.confirm(`Apagar a página ${DOMINIO_LINKS}/${pagina.slug}? Links, imagens e métricas vão junto, sem volta.`)) return;
                setRemovendo(true);
                try {
                  await onRemover();
                } catch (e) {
                  toast((e as Error).message, "error");
                  setRemovendo(false);
                }
              }}
              className="btn btn-secundario font-bold text-erro-texto"
            >
              {removendo ? "Apagando…" : "Apagar página"}
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}

/** QR Code da página, para cartão, balcão, cardápio. Gerado no navegador. */
function CodigoQr({ slug }: { slug: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  // Com utm_source=qrcode, as visitas do impresso aparecem separadas nas métricas.
  const endereco = `${urlPublica(slug)}?utm_source=qrcode`;

  useEffect(() => {
    let vivo = true;
    QRCode.toString(endereco, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1C2E45", light: "#FFFFFF" } })
      .then((s) => vivo && setSvg(s))
      .catch(() => vivo && setSvg(null));
    return () => {
      vivo = false;
    };
  }, [endereco]);

  async function baixar() {
    try {
      const png = await QRCode.toDataURL(endereco, { width: 1200, margin: 2, errorCorrectionLevel: "M", color: { dark: "#1C2E45", light: "#FFFFFF" } });
      const a = document.createElement("a");
      a.href = png;
      a.download = `qrcode-${slug}.png`;
      a.click();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  return (
    <Card titulo="QR Code" subtitulo="Para imprimir no cartão, no balcão ou no cardápio">
      <div className="flex flex-wrap items-center gap-5">
        {svg ? (
          // SVG gerado aqui mesmo pela biblioteca, a partir do endereço: não vem de fora.
          <span className="block h-36 w-36 shrink-0 overflow-hidden rounded-[12px] border border-borda bg-white p-1.5 [&>svg]:block [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <span className="h-36 w-36 shrink-0 rounded-[12px] bg-gelo" />
        )}
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => void baixar()} className="btn btn-primario btn-40 self-start">
            <Download size={15} strokeWidth={1.9} aria-hidden /> Baixar PNG
          </button>
          <span className="max-w-[300px] text-[12px] leading-normal text-texto-3">
            Quem escanear entra como “qrcode” nas métricas de origem, separado de quem veio pelo Instagram.
          </span>
        </div>
      </div>
    </Card>
  );
}

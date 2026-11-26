import { Minus, Plus, RotateCcw } from "lucide-react";
import type { KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { Modal } from "@/components/modal";

/** Largura da área de ajuste na tela, em px. A altura sai da proporção. */
const AREA = 300;
const ZOOM_MAX = 4;

type Estado = { zoom: number; x: number; y: number };

/**
 * Ajuste da imagem antes de subir: arrastar para posicionar e zoom para
 * enquadrar, com a máscara no formato final (círculo da foto de perfil,
 * quadrado arredondado da miniatura, retângulo da imagem grande do botão).
 * Sai uma imagem de `largura` px na `proporcao` pedida.
 *
 * A imagem sempre cobre a área inteira: não dá para deixar sobra vazia.
 */
export function RecortarImagem({
  arquivo,
  largura,
  proporcao = 1,
  redondo = false,
  titulo,
  onCancelar,
  onPronto,
}: {
  arquivo: File;
  /** Largura da imagem gerada, em px. */
  largura: number;
  /** Largura ÷ altura do recorte: 1 = quadrado, 16/9 = paisagem. */
  proporcao?: number;
  /** Máscara em círculo (foto de perfil). */
  redondo?: boolean;
  titulo: string;
  onCancelar: () => void;
  onPronto: (blob: Blob) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [e, setE] = useState<Estado>({ zoom: 1, x: 0, y: 0 });
  const [gerando, setGerando] = useState(false);
  const arrasto = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const ALTURA = Math.round(AREA / proporcao);

  useEffect(() => {
    // `vivo`: o React (em desenvolvimento) monta, desmonta e monta de novo.
    // A carga da primeira montagem não pode mexer na tela depois de desfeita;
    // era ela que mostrava "não consegui ler" mesmo com a imagem boa.
    let vivo = true;
    const url = URL.createObjectURL(arquivo);

    function pronta(i: HTMLImageElement) {
      if (!vivo) return;
      setErro(null);
      setImg(i);
      setE(centralizado(i, 1));
    }

    function carregar(src: string): Promise<HTMLImageElement> {
      return new Promise((ok, falha) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => falha(new Error("imagem ilegível"));
        i.src = src;
      });
    }

    carregar(url)
      .catch(async () => {
        // Segunda tentativa pelo decodificador do navegador (alguns JPEG de
        // câmera/WhatsApp falham no <img> e passam aqui). Vira PNG em memória.
        const bmp = await createImageBitmap(arquivo);
        const c = document.createElement("canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d")!.drawImage(bmp, 0, 0);
        bmp.close();
        return carregar(c.toDataURL("image/png"));
      })
      .then(pronta)
      .catch(() => {
        if (!vivo) return;
        const heic = /heic|heif/i.test(arquivo.type) || /\.(heic|heif)$/i.test(arquivo.name);
        setErro(
          heic
            ? "Foto do iPhone em HEIC não abre no navegador. Exporte como JPG (ou tire um print) e envie de novo."
            : "Não consegui ler essa imagem. Use JPG, JPEG, PNG ou WebP.",
        );
      });

    return () => {
      vivo = false;
      // Libera depois: a <img> da tela ainda pode estar usando o endereço.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }, [arquivo]);

  /** Escala que faz a imagem cobrir a área inteira (zoom 1). */
  const base = (i: HTMLImageElement) => Math.max(AREA / i.naturalWidth, ALTURA / i.naturalHeight);

  function prender(i: HTMLImageElement, zoom: number, x: number, y: number): Estado {
    const s = base(i) * zoom;
    const w = i.naturalWidth * s;
    const h = i.naturalHeight * s;
    return {
      zoom,
      x: Math.min(0, Math.max(AREA - w, x)),
      y: Math.min(0, Math.max(ALTURA - h, y)),
    };
  }

  function centralizado(i: HTMLImageElement, zoom: number): Estado {
    const s = base(i) * zoom;
    return prender(i, zoom, (AREA - i.naturalWidth * s) / 2, (ALTURA - i.naturalHeight * s) / 2);
  }

  /** Zoom mantendo parado o ponto que está no centro (ou sob o mouse). */
  function mudarZoom(novo: number, foco = { x: AREA / 2, y: ALTURA / 2 }) {
    if (!img) return;
    const zoom = Math.min(ZOOM_MAX, Math.max(1, novo));
    setE((atual) => {
      const s0 = base(img) * atual.zoom;
      const s1 = base(img) * zoom;
      const ix = (foco.x - atual.x) / s0;
      const iy = (foco.y - atual.y) / s0;
      return prender(img, zoom, foco.x - ix * s1, foco.y - iy * s1);
    });
  }

  function mover(dx: number, dy: number) {
    if (!img) return;
    setE((atual) => prender(img, atual.zoom, atual.x + dx, atual.y + dy));
  }

  function aoApertar(ev: PointerEvent<HTMLDivElement>) {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    arrasto.current = { px: ev.clientX, py: ev.clientY, x: e.x, y: e.y };
  }

  function aoMover(ev: PointerEvent<HTMLDivElement>) {
    const a = arrasto.current;
    if (!a || !img) return;
    setE((atual) => prender(img, atual.zoom, a.x + ev.clientX - a.px, a.y + ev.clientY - a.py));
  }

  function aoRolar(ev: WheelEvent<HTMLDivElement>) {
    const r = ev.currentTarget.getBoundingClientRect();
    mudarZoom(e.zoom * (ev.deltaY < 0 ? 1.08 : 1 / 1.08), { x: ev.clientX - r.left, y: ev.clientY - r.top });
  }

  function aoTeclar(ev: KeyboardEvent<HTMLDivElement>) {
    const passo = ev.shiftKey ? 30 : 8;
    const mapa: Record<string, () => void> = {
      ArrowLeft: () => mover(passo, 0),
      ArrowRight: () => mover(-passo, 0),
      ArrowUp: () => mover(0, passo),
      ArrowDown: () => mover(0, -passo),
      "+": () => mudarZoom(e.zoom * 1.1),
      "=": () => mudarZoom(e.zoom * 1.1),
      "-": () => mudarZoom(e.zoom / 1.1),
    };
    const acao = mapa[ev.key];
    if (acao) {
      ev.preventDefault();
      acao();
    }
  }

  async function aplicar() {
    if (!img) return;
    setGerando(true);
    try {
      const s = base(img) * e.zoom;
      const canvas = document.createElement("canvas");
      const altura = Math.round(largura / proporcao);
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      // Fundo branco: PNG transparente não vira preto no JPEG.
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, largura, altura);
      ctx.drawImage(img, -e.x / s, -e.y / s, AREA / s, ALTURA / s, 0, 0, largura, altura);
      const blob = await new Promise<Blob>((ok, falha) =>
        canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui processar a imagem."))), "image/jpeg", 0.9),
      );
      onPronto(blob);
    } catch (err) {
      setErro((err as Error).message);
      setGerando(false);
    }
  }

  const s = img ? base(img) * e.zoom : 1;

  return (
    <Modal aberto onFechar={onCancelar} titulo={titulo} maxW="max-w-[380px]">
      <div className="flex flex-col items-center gap-4">
        {erro ? (
          <p className="m-0 py-8 text-center text-[13px] font-semibold text-erro-texto">{erro}</p>
        ) : (
          <>
            <div
              role="application"
              aria-label="Área de ajuste: arraste para posicionar, use as setas para mover e + ou - para o zoom"
              tabIndex={0}
              onPointerDown={aoApertar}
              onPointerMove={aoMover}
              onPointerUp={() => (arrasto.current = null)}
              onPointerCancel={() => (arrasto.current = null)}
              onWheel={aoRolar}
              onKeyDown={aoTeclar}
              className="relative shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-[16px] bg-gelo active:cursor-grabbing"
              style={{ width: AREA, height: ALTURA }}
            >
              {img && (
                <img
                  src={img.src}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left"
                  style={{
                    width: img.naturalWidth,
                    height: img.naturalHeight,
                    transform: `translate(${e.x}px, ${e.y}px) scale(${s})`,
                  }}
                />
              )}
              {/* Máscara: escurece o que fica de fora do recorte final. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 border-2 border-white/90"
                style={{
                  borderRadius: redondo ? "999px" : proporcao === 1 ? "22%" : "14px",
                  boxShadow: "0 0 0 999px rgba(14, 24, 38, 0.55)",
                }}
              />
            </div>

            <div className="flex w-full items-center gap-2.5">
              <button type="button" onClick={() => mudarZoom(e.zoom / 1.2)} disabled={!img || e.zoom <= 1} aria-label="Diminuir zoom" className="btn-icone h-9 w-9 min-h-0 disabled:opacity-30">
                <Minus size={16} strokeWidth={2} aria-hidden />
              </button>
              <input
                type="range"
                min={1}
                max={ZOOM_MAX}
                step={0.01}
                value={e.zoom}
                onChange={(ev) => mudarZoom(Number(ev.target.value))}
                disabled={!img}
                aria-label="Zoom"
                className="min-w-0 flex-1 accent-azul"
              />
              <button type="button" onClick={() => mudarZoom(e.zoom * 1.2)} disabled={!img || e.zoom >= ZOOM_MAX} aria-label="Aumentar zoom" className="btn-icone h-9 w-9 min-h-0 disabled:opacity-30">
                <Plus size={16} strokeWidth={2} aria-hidden />
              </button>
              <button type="button" onClick={() => img && setE(centralizado(img, 1))} disabled={!img} aria-label="Voltar ao início" title="Voltar ao início" className="btn-icone h-9 w-9 min-h-0">
                <RotateCcw size={15} strokeWidth={2} aria-hidden />
              </button>
            </div>
            <p className="m-0 text-center text-[12px] text-texto-3">Arraste a imagem para posicionar. Use o zoom (ou a roda do mouse) para enquadrar.</p>
          </>
        )}

        <div className="flex w-full justify-end gap-2">
          <button type="button" onClick={onCancelar} className="btn btn-secundario">
            Cancelar
          </button>
          <button type="button" onClick={() => void aplicar()} disabled={!img || gerando || Boolean(erro)} className="btn btn-primario">
            {gerando ? "Aplicando…" : "Aplicar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

import { Check, ImagePlus } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useRef, useState } from "react";

import { Card } from "@/components/ds/card";
import { SegmentedControl, Switch } from "@/components/ds/controles";
import type { EstiloBotao, Fonte, PaginaLinks, RaioBotao, Tema, TipoFundo } from "@/lib/links";
import { FONTES, subirImagemLinks, temaCompleto, TEMAS_PRONTOS } from "@/lib/links";
import { toast } from "@/lib/toast";

const RAIO_PX: Record<RaioBotao, string> = { reto: "6px", suave: "14px", redondo: "999px" };

/** Fundo do tema em CSS, para as miniaturas (a página pública faz o mesmo). */
function fundoCss(t: Tema): string {
  if (t.fundo.tipo === "degrade") return `linear-gradient(165deg, ${t.fundo.cor}, ${t.fundo.cor2})`;
  if (t.fundo.tipo === "imagem" && t.fundo.imagem) return `${t.fundo.cor} center / cover url("${t.fundo.imagem}")`;
  return t.fundo.cor;
}

function botaoCss(t: Tema): CSSProperties {
  const { estilo, cor, texto, raio } = t.botao;
  const base = { borderRadius: RAIO_PX[raio], border: "1.5px solid transparent" };
  if (estilo === "contorno") return { ...base, background: "transparent", borderColor: cor };
  if (estilo === "sombra") return { ...base, background: cor, borderColor: t.texto, boxShadow: `2px 2px 0 ${t.texto}` };
  if (estilo === "vidro") return { ...base, background: `color-mix(in srgb, ${cor} 22%, transparent)`, borderColor: `color-mix(in srgb, ${cor} 40%, transparent)` };
  return { ...base, background: cor, color: texto };
}

export function EditorAparencia({
  pagina,
  podeTirarMarca,
  onMudar,
  estreito = false,
}: {
  pagina: PaginaLinks;
  /** No painel do modo montar (380px): grades com menos colunas. */
  estreito?: boolean;
  /** O rodapé "Feito pela OVERSO" é decisão da OVERSO. */
  podeTirarMarca: boolean;
  onMudar: (tema: Tema) => void;
}) {
  const tema = temaCompleto(pagina.tema);
  const mudar = (parcial: Partial<Tema>) => onMudar({ ...tema, ...parcial });
  const mudarFundo = (f: Partial<Tema["fundo"]>) => mudar({ fundo: { ...tema.fundo, ...f } });
  const mudarBotao = (b: Partial<Tema["botao"]>) => mudar({ botao: { ...tema.botao, ...b } });

  return (
    <div className="flex flex-col gap-4">
      <Card titulo="Temas prontos" subtitulo="Um ponto de partida; dá para ajustar tudo embaixo">
        <div className={`grid grid-cols-3 gap-2.5 ${estreito ? "" : "sm:grid-cols-5"}`}>
          {TEMAS_PRONTOS.map((t) => {
            // Rodapé e selo não fazem parte do tema pronto: ficam como estão.
            const atual =
              JSON.stringify({ ...t.tema, marca: true, verificado: false }) === JSON.stringify({ ...tema, marca: true, verificado: false });
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onMudar({ ...t.tema, marca: tema.marca, verificado: tema.verificado === true })}
                aria-pressed={atual}
                className={`flex flex-col items-center gap-1.5 rounded-[14px] border-[1.5px] p-1.5 pb-2 ${
                  atual ? "border-azul bg-azul-claro" : "border-borda bg-superficie hover:border-nevoa"
                }`}
              >
                <span className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1.5 rounded-[10px] px-2" style={{ background: fundoCss(t.tema) }}>
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.tema.texto, opacity: 0.85 }} />
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2.5 w-full" style={botaoCss(t.tema)} />
                  ))}
                </span>
                <span className="flex items-center gap-1 text-[12px] font-bold">
                  {atual && <Check size={12} strokeWidth={3} className="text-link" aria-hidden />}
                  {t.nome}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card titulo="Fundo">
        <SegmentedControl<TipoFundo>
          rotulo="Tipo de fundo"
          valor={tema.fundo.tipo}
          onChange={(tipo) => mudarFundo({ tipo })}
          opcoes={[
            { id: "cor", rotulo: "Cor" },
            { id: "degrade", rotulo: "Degradê" },
            { id: "imagem", rotulo: "Imagem" },
          ]}
        />
        <div className={`grid gap-3 ${estreito ? "" : "sm:grid-cols-2"}`}>
          <CampoCor rotulo={tema.fundo.tipo === "degrade" ? "Cor de cima" : "Cor"} valor={tema.fundo.cor} onChange={(cor) => mudarFundo({ cor })} />
          {tema.fundo.tipo === "degrade" && <CampoCor rotulo="Cor de baixo" valor={tema.fundo.cor2} onChange={(cor2) => mudarFundo({ cor2 })} />}
        </div>
        {tema.fundo.tipo === "imagem" && (
          <ImagemDeFundo
            pagina={pagina}
            imagem={tema.fundo.imagem}
            veu={tema.fundo.veu}
            onImagem={(imagem) => mudarFundo({ imagem })}
            onVeu={(veu) => mudarFundo({ veu })}
          />
        )}
      </Card>

      <Card titulo="Textos">
        <CampoCor rotulo="Cor do nome, da bio e dos ícones" valor={tema.texto} onChange={(texto) => mudar({ texto })} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-texto-2">Fonte</span>
          <div className={`grid grid-cols-2 gap-2 ${estreito ? "" : "sm:grid-cols-4"}`}>
            {FONTES.map((f) => (
              <Opcao key={f.id} ativa={tema.fonte === f.id} onClick={() => mudar({ fonte: f.id as Fonte })}>
                <span style={{ fontFamily: f.familia }} className="text-[15px] font-semibold">
                  Aa
                </span>
                <span className="text-[11px] text-texto-3">{f.nome}</span>
              </Opcao>
            ))}
          </div>
          <span className="text-[12px] text-texto-3">A prévia mostra a fonte de verdade; aqui no painel pode aparecer a padrão.</span>
        </div>
      </Card>

      <Card titulo="Botões">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-texto-2">Estilo</span>
          <div className={`grid grid-cols-2 gap-2 ${estreito ? "" : "sm:grid-cols-4"}`}>
            {(
              [
                ["cheio", "Cheio"],
                ["contorno", "Contorno"],
                ["sombra", "Sombra"],
                ["vidro", "Vidro"],
              ] as [EstiloBotao, string][]
            ).map(([id, nome]) => (
              <Opcao key={id} ativa={tema.botao.estilo === id} onClick={() => mudarBotao({ estilo: id })}>
                <span className="h-5 w-full" style={botaoCss({ ...tema, botao: { ...tema.botao, estilo: id, cor: id === "vidro" ? "#1A66C2" : tema.botao.cor } })} />
                <span className="text-[12px] font-bold">{nome}</span>
              </Opcao>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-texto-2">Cantos</span>
          <SegmentedControl<RaioBotao>
            rotulo="Cantos dos botões"
            valor={tema.botao.raio}
            onChange={(raio) => mudarBotao({ raio })}
            opcoes={[
              { id: "reto", rotulo: "Retos" },
              { id: "suave", rotulo: "Arredondados" },
              { id: "redondo", rotulo: "Pílula" },
            ]}
          />
        </div>
        <div className={`grid gap-3 ${estreito ? "" : "sm:grid-cols-2"}`}>
          <CampoCor rotulo={tema.botao.estilo === "contorno" ? "Cor da borda e do texto" : "Cor do botão"} valor={tema.botao.cor} onChange={(cor) => mudarBotao({ cor })} />
          {tema.botao.estilo !== "contorno" && <CampoCor rotulo="Cor do texto do botão" valor={tema.botao.texto} onChange={(texto) => mudarBotao({ texto })} />}
        </div>
      </Card>

      {podeTirarMarca && (
        <Card>
          <div className="flex items-center justify-between gap-4">
            <span className="flex flex-col gap-0.5">
              <span className="text-[14px] font-bold">Rodapé “Feito pela OVERSO”</span>
              <span className="text-[12px] text-texto-3">Só a equipe OVERSO vê esta opção.</span>
            </span>
            <Switch ligado={tema.marca} onChange={(marca) => mudar({ marca })} rotulo="Rodapé da OVERSO" />
          </div>
        </Card>
      )}
    </div>
  );
}

function Opcao({ ativa, onClick, children }: { ativa: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativa}
      className={`flex flex-col items-center gap-1.5 rounded-[12px] border-[1.5px] px-2.5 py-2.5 ${
        ativa ? "border-azul bg-azul-claro" : "border-borda bg-superficie hover:border-nevoa"
      }`}
    >
      {children}
    </button>
  );
}

function CampoCor({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (v: string) => void }) {
  const [texto, setTexto] = useState(valor);
  // O valor muda por fora (tema pronto): o campo acompanha.
  const [anterior, setAnterior] = useState(valor);
  if (valor !== anterior) {
    setAnterior(valor);
    setTexto(valor);
  }

  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
      {rotulo}
      <span className="campo flex items-center gap-2.5 pl-1.5">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(valor) ? valor : "#000000"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={`${rotulo}: escolher`}
          className="h-8 w-8 shrink-0 cursor-pointer rounded-[8px] border-0 bg-transparent p-0"
        />
        <input
          value={texto}
          onChange={(e) => {
            const v = e.target.value.trim();
            setTexto(v);
            const hex = v.startsWith("#") ? v : `#${v}`;
            if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex.toUpperCase());
          }}
          maxLength={7}
          spellCheck={false}
          aria-label={`${rotulo}: código`}
          className="min-w-0 flex-1 border-0 bg-transparent font-mono text-[13px] font-semibold uppercase text-marinho outline-none"
        />
      </span>
    </label>
  );
}

function ImagemDeFundo({
  pagina,
  imagem,
  veu,
  onImagem,
  onVeu,
}: {
  pagina: PaginaLinks;
  imagem: string | null;
  veu: number;
  onImagem: (url: string | null) => void;
  onVeu: (v: number) => void;
}) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [subindo, setSubindo] = useState(false);

  async function subir(f: File) {
    if (f.size > 3 * 1024 * 1024) {
      toast("Imagem acima de 3 MB. Use uma menor (até 1080 × 1920 basta).", "error");
      return;
    }
    setSubindo(true);
    try {
      const { url } = await subirImagemLinks(pagina.project_id, pagina.id, f, f.type);
      onImagem(url);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSubindo(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {imagem && <img src={imagem} alt="" className="h-20 w-14 rounded-[10px] object-cover" />}
        <button type="button" onClick={() => arquivo.current?.click()} disabled={subindo} className="btn btn-secundario btn-40">
          <ImagePlus size={15} strokeWidth={1.9} aria-hidden />
          {subindo ? "Enviando…" : imagem ? "Trocar imagem" : "Enviar imagem"}
        </button>
        {imagem && (
          <button type="button" onClick={() => onImagem(null)} className="btn btn-secundario btn-40 text-erro-texto">
            Tirar
          </button>
        )}
        <input
          ref={arquivo}
          type="file"
          accept="image/jpeg,image/pjpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.jfif,.png,.webp,.gif"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void subir(f);
          }}
        />
      </div>
      <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
        <span className="flex justify-between">
          Escurecer a imagem <span className="font-semibold text-texto-3">{veu}%</span>
        </span>
        <input type="range" min={0} max={80} step={5} value={veu} onChange={(e) => onVeu(Number(e.target.value))} className="accent-azul" />
        <span className="text-[12px] font-normal text-texto-3">Deixa o texto legível em cima de foto clara. A cor de fundo aparece enquanto a imagem carrega.</span>
      </label>
    </div>
  );
}

import { ChevronDown, ChevronUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { Card } from "@/components/ds/card";
import { Switch } from "@/components/ds/controles";
import type { PaginaEntrada, PaginaLinks, Rede, RedeLink } from "@/lib/links";
import { apagarImagemLinks, enderecoDaRede, INFO_REDE, REDES, subirImagemLinks, temaCompleto, textoDaRede } from "@/lib/links";
import { toast } from "@/lib/toast";

import { IconeRede } from "./icones-redes";
import { RecortarImagem } from "./recortar-imagem";

export function EditorPerfil({
  pagina,
  podeVerificar,
  onMudar,
}: {
  pagina: PaginaLinks;
  /** O selo de verificado é concedido pela OVERSO: só a equipe vê a opção. */
  podeVerificar: boolean;
  onMudar: (c: PaginaEntrada) => void;
}) {
  const tema = temaCompleto(pagina.tema);
  return (
    <div className="flex flex-col gap-4">
      <Card titulo="Perfil" subtitulo="O que aparece no topo da página">
        <Avatar pagina={pagina} onMudar={onMudar} />
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
          Nome
          <input
            value={pagina.titulo}
            onChange={(e) => onMudar({ titulo: e.target.value.slice(0, 80) })}
            placeholder="Ex.: Clínica Sorriso"
            className="campo w-full"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-texto-2">
          <span className="flex justify-between">
            Bio
            <span className={`font-semibold ${pagina.bio.length > 270 ? "text-alerta" : "text-texto-3"}`}>{pagina.bio.length}/300</span>
          </span>
          <textarea
            value={pagina.bio}
            onChange={(e) => onMudar({ bio: e.target.value.slice(0, 300) })}
            rows={3}
            placeholder="Uma ou duas linhas sobre o cliente: o que faz, onde atende."
            className="campo w-full resize-y py-2.5 leading-normal"
          />
        </label>
      </Card>

      {podeVerificar && (
        <Card>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-3">
              <SeloDourado />
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-bold">Selo de verificado</span>
                <span className="text-[12px] text-texto-3">Selo dourado na foto de perfil. Só a equipe OVERSO vê esta opção.</span>
              </span>
            </span>
            <Switch ligado={tema.verificado === true} onChange={(verificado) => onMudar({ tema: { ...tema, verificado } })} rotulo="Selo de verificado" />
          </div>
        </Card>
      )}

      <RedesSociais redes={pagina.redes} onMudar={(redes) => onMudar({ redes })} />
    </div>
  );
}

/** O mesmo selo da página pública, para a opção ficar reconhecível. */
function SeloDourado() {
  return (
    <svg viewBox="0 0 256 256" width={30} height={30} aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="selo-ouro-editor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.5" stopColor="#F2B632" />
          <stop offset="1" stopColor="#C98A10" />
        </linearGradient>
      </defs>
      <path d="M240,128c0,10.44-7.51,18.27-14.14,25.18-3.77,3.94-7.67,8-9.14,11.57-1.36,3.27-1.44,8.69-1.52,13.94-.15,9.76-.31,20.82-8,28.51s-18.75,7.85-28.51,8c-5.25.08-10.67.16-13.94,1.52-3.57,1.47-7.63,5.37-11.57,9.14C146.27,232.49,138.44,240,128,240s-18.27-7.51-25.18-14.14c-3.94-3.77-8-7.67-11.57-9.14-3.27-1.36-8.69-1.44-13.94-1.52-9.76-.15-20.82-.31-28.51-8s-7.85-18.75-8-28.51c-.08-5.25-.16-10.67-1.52-13.94-1.47-3.57-5.37-7.63-9.14-11.57C23.51,146.27,16,138.44,16,128s7.51-18.27,14.14-25.18c3.77-3.94,7.67-8,9.14-11.57,1.36-3.27,1.44-8.69,1.52-13.94.15-9.76.31-20.82,8-28.51s18.75-7.85,28.51-8c5.25-.08,10.67-.16,13.94-1.52,3.57-1.47,7.63-5.37,11.57-9.14C109.73,23.51,117.56,16,128,16s18.27,7.51,25.18,14.14c3.94,3.77,8,7.67,11.57,9.14,3.27,1.36,8.69,1.44,13.94,1.52,9.76.15,20.82.31,28.51,8s7.85,18.75,8,28.51c.08,5.25.16,10.67,1.52,13.94,1.47,3.57,5.37,7.63,9.14,11.57C232.49,109.73,240,117.56,240,128Z" fill="url(#selo-ouro-editor)" />
      <path d="M84 130 L114 160 L172 100" fill="none" stroke="#FFFFFF" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Avatar({ pagina, onMudar }: { pagina: PaginaLinks; onMudar: (c: PaginaEntrada) => void }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [subindo, setSubindo] = useState(false);
  const [recortando, setRecortando] = useState<File | null>(null);

  async function subir(blob: Blob) {
    setRecortando(null);
    setSubindo(true);
    try {
      const { url, caminho } = await subirImagemLinks(pagina.project_id, pagina.id, blob, "image/jpeg");
      const antigo = pagina.avatar_caminho;
      onMudar({ avatar_url: url, avatar_caminho: caminho });
      void apagarImagemLinks(antigo);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSubindo(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      {pagina.avatar_url ? (
        <img src={pagina.avatar_url} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gelo text-[28px] font-extrabold text-texto-3">
          {Array.from(pagina.titulo.trim())[0] ?? "?"}
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => arquivo.current?.click()} disabled={subindo} className="btn btn-secundario btn-40">
          <ImagePlus size={15} strokeWidth={1.9} aria-hidden />
          {subindo ? "Enviando…" : pagina.avatar_url ? "Trocar foto" : "Enviar foto"}
        </button>
        {pagina.avatar_url && (
          <button
            type="button"
            onClick={() => {
              const antigo = pagina.avatar_caminho;
              onMudar({ avatar_url: null, avatar_caminho: null });
              void apagarImagemLinks(antigo);
            }}
            className="btn btn-secundario btn-40 text-erro-texto"
          >
            Tirar foto
          </button>
        )}
        <span className="w-full text-[12px] text-texto-3">Logo ou foto da pessoa. JPG, JPEG, PNG ou WebP; você ajusta o enquadramento ao enviar.</span>
      </div>
      <input
        ref={arquivo}
        type="file"
        accept="image/jpeg,image/pjpeg,image/png,image/webp,.jpg,.jpeg,.jfif,.png,.webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setRecortando(f);
        }}
      />
      {recortando && (
        <RecortarImagem
          arquivo={recortando}
          largura={480}
          redondo
          titulo="Ajustar a foto"
          onCancelar={() => setRecortando(null)}
          onPronto={(blob) => void subir(blob)}
        />
      )}
    </div>
  );
}

/* ── Redes sociais (ícones abaixo da bio) ─────────────────────────── */

function RedesSociais({ redes, onMudar }: { redes: RedeLink[]; onMudar: (r: RedeLink[]) => void }) {
  const [escolhendo, setEscolhendo] = useState(false);
  const usadas = new Set(redes.map((r) => r.rede));
  const livres = REDES.filter((r) => !usadas.has(r));

  function mover(i: number, passo: -1 | 1) {
    const j = i + passo;
    if (j < 0 || j >= redes.length) return;
    const lista = [...redes];
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
    onMudar(lista);
  }

  return (
    <Card
      titulo="Redes sociais"
      subtitulo="Ícones logo abaixo da bio"
      acao={
        livres.length > 0 && (
          <button type="button" onClick={() => setEscolhendo((v) => !v)} aria-expanded={escolhendo} className="btn btn-secundario btn-40">
            <Plus size={15} strokeWidth={2.2} aria-hidden /> Adicionar
          </button>
        )
      }
    >
      {escolhendo && (
        <div className="flex flex-wrap gap-1.5 rounded-[14px] bg-superficie-2 p-2.5">
          {livres.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                // Entra sem endereço; só vai para a página quando a pessoa preencher.
                onMudar([...redes, { rede: r, url: "" }]);
                setEscolhendo(false);
              }}
              className="btn btn-secundario btn-36 bg-superficie"
            >
              <IconeRede rede={r} tamanho={16} /> {INFO_REDE[r].nome}
            </button>
          ))}
        </div>
      )}

      {redes.length === 0 && !escolhendo && (
        <p className="m-0 text-[13px] text-texto-3">Nenhuma rede ainda. Instagram e WhatsApp costumam ser as mais clicadas.</p>
      )}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {redes.map((r, i) => (
          <LinhaRede
            key={r.rede}
            rede={r}
            primeira={i === 0}
            ultima={i === redes.length - 1}
            onMover={(p) => mover(i, p)}
            onMudar={(url) => onMudar(redes.map((x, j) => (j === i ? { ...x, url } : x)))}
            onRemover={() => onMudar(redes.filter((_, j) => j !== i))}
          />
        ))}
      </ul>
    </Card>
  );
}

function LinhaRede({
  rede,
  primeira,
  ultima,
  onMover,
  onMudar,
  onRemover,
}: {
  rede: RedeLink;
  primeira: boolean;
  ultima: boolean;
  onMover: (p: -1 | 1) => void;
  onMudar: (url: string) => void;
  onRemover: () => void;
}) {
  const [texto, setTexto] = useState(rede.url ? textoDaRede(rede.rede, rede.url) : "");
  const [erro, setErro] = useState(false);
  const info = INFO_REDE[rede.rede as Rede];

  function confirmar() {
    if (!texto.trim()) {
      setErro(false);
      if (rede.url) onMudar("");
      return;
    }
    const url = enderecoDaRede(rede.rede, texto);
    setErro(!url);
    if (url && url !== rede.url) onMudar(url);
  }

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-gelo text-marinho" title={info?.nome}>
          <IconeRede rede={rede.rede} tamanho={20} />
        </span>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={confirmar}
          onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
          placeholder={info?.dica}
          aria-label={info?.nome}
          aria-invalid={erro || undefined}
          className="campo h-10 min-h-0 min-w-0 flex-1 text-[13px]"
        />
        <button type="button" onClick={() => onMover(-1)} disabled={primeira} aria-label="Subir" className="btn-icone h-8 w-8 min-h-0 disabled:opacity-30">
          <ChevronUp size={16} strokeWidth={2} aria-hidden />
        </button>
        <button type="button" onClick={() => onMover(1)} disabled={ultima} aria-label="Descer" className="btn-icone h-8 w-8 min-h-0 disabled:opacity-30">
          <ChevronDown size={16} strokeWidth={2} aria-hidden />
        </button>
        <button type="button" onClick={onRemover} aria-label={`Tirar ${info?.nome}`} className="btn-icone h-8 w-8 min-h-0 hover:text-erro-texto">
          <Trash2 size={16} strokeWidth={1.9} aria-hidden />
        </button>
      </div>
      {erro && <span className="pl-12 text-[12px] font-semibold text-erro-texto">Não entendi esse endereço. Ex.: {info?.dica}</span>}
    </li>
  );
}

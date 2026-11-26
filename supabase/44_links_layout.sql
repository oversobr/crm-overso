-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 44. Links: montagem livre (mosaico arrastável)
--
-- Cada página guarda onde fica cada card e de que tamanho, com uma
-- arrumação para o computador e outra para o celular:
--
--   layout = {
--     "computador": { "<id do botão>": { "x": 0, "y": 0, "t": "g" }, ... },
--     "celular":    { "<id do botão>": { "x": 0, "y": 0, "t": "b" }, ... }
--   }
--
--   x, y  coluna e linha na grade (o computador tem 4 colunas, o celular 2)
--   t     tamanho: p = 1×1, l = 2×1, a = 1×2, g = 2×2, b = botão (linha inteira)
--
-- Botão sem posição guardada (novo, ou página de antes do 44) é encaixado
-- sozinho pela página, no tamanho padrão do tipo dele.
--
-- Pode rodar de novo. Rode depois do 43.
-- ═══════════════════════════════════════════════════════════════════

alter table public.links_paginas
  add column if not exists layout jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'links_paginas_layout_objeto') then
    alter table public.links_paginas
      add constraint links_paginas_layout_objeto
      check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) < 32000);
  end if;
end $$;

-- Igual ao 43, com a montagem na saída.
create or replace function public.links_abrir(
  p_slug        text,
  p_visitante   text    default null,
  p_origem      text    default null,
  p_dispositivo text    default null,
  p_contar      boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pag public.links_paginas%rowtype;
  v_itens jsonb;
begin
  select lp.* into v_pag
    from public.links_paginas lp
    join public.projects p on p.id = lp.project_id
   where lp.slug = lower(trim(coalesce(p_slug, '')))
     and lp.publicada
     and p.usa_links;

  if v_pag.id is null then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id, 'tipo', i.tipo, 'titulo', i.titulo, 'url', i.url,
           'icone', i.icone,
           'imagem', case when coalesce(i.formato, 'grande') = 'grande' then i.imagem end,
           'formato', coalesce(i.formato, case when i.imagem is not null then 'grande' else 'icone' end),
           'destaque', i.destaque,
           'endereco', i.endereco,
           'local', i.local_nome,
           'lat', i.lat,
           'lng', i.lng
         ) order by i.ordem, i.criado_em), '[]'::jsonb)
    into v_itens
    from public.links_itens i
   where i.pagina_id = v_pag.id
     and i.ativo
     and (i.inicio is null or i.inicio <= now())
     and (i.fim    is null or i.fim    >  now())
     and (i.tipo = 'titulo' or i.url is not null);

  if coalesce(p_contar, true)
     and p_visitante is not null
     and length(p_visitante) between 8 and 64
     and public.links_pode_contar(v_pag.id, p_visitante, 'visita', null)
  then
    insert into public.links_eventos (pagina_id, project_id, tipo, visitante, origem, dispositivo)
    values (v_pag.id, v_pag.project_id, 'visita', p_visitante,
            public.links_limpar_origem(p_origem), public.links_limpar_dispositivo(p_dispositivo));
  end if;

  return jsonb_build_object(
    'slug',   v_pag.slug,
    'titulo', v_pag.titulo,
    'bio',    v_pag.bio,
    'avatar', v_pag.avatar_url,
    'tema',   v_pag.tema,
    'redes',  v_pag.redes,
    'layout', v_pag.layout,
    'itens',  v_itens
  );
end;
$$;

revoke all on function public.links_abrir(text, text, text, text, boolean) from public;
grant execute on function public.links_abrir(text, text, text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';

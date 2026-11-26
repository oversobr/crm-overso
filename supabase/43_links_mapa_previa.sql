-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 43. Links: prévia do mapa no botão de endereço
--
-- O botão de endereço (42) passa a mostrar sozinho uma prévia do mapa,
-- pequena ao lado do texto ou grande em cima, como as imagens dos outros
-- botões. Ninguém precisa tirar print: o editor acha as coordenadas do
-- endereço uma vez (OpenStreetMap) e grava aqui; a página monta o mapa.
--
-- A página também passa a receber o formato do botão ('icone' ou
-- 'grande'), que no botão de endereço escolhe o tamanho da prévia.
--
-- Pode rodar de novo. Rode depois do 42.
-- ═══════════════════════════════════════════════════════════════════

alter table public.links_itens
  add column if not exists lat double precision,
  add column if not exists lng double precision;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'links_itens_coordenadas') then
    alter table public.links_itens
      add constraint links_itens_coordenadas
      check ((lat is null or lat between -90 and 90) and (lng is null or lng between -180 and 180));
  end if;
end $$;

-- Igual ao 42, com formato e coordenadas na saída.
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
    'itens',  v_itens
  );
end;
$$;

revoke all on function public.links_abrir(text, text, text, text, boolean) from public;
grant execute on function public.links_abrir(text, text, text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';

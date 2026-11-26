-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 41. Links: formato do botão (ícone ao lado ou imagem grande)
--
-- O formato passa a ser uma escolha guardada, e não "tem imagem grande ou
-- não". Assim dá para alternar entre os dois sem apagar nada: a imagem
-- grande e o ícone ficam guardados, e só o escolhido aparece na página.
--
--   formato = 'grande'  card com a imagem grande em cima do texto
--   formato = 'icone'   botão com emoji/miniatura ao lado do texto
--   formato nulo        botões de antes do 41: grande se tiver imagem
--
-- Pode rodar de novo. Rode depois do 40.
-- ═══════════════════════════════════════════════════════════════════

alter table public.links_itens
  add column if not exists formato text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'links_itens_formato_valido') then
    alter table public.links_itens
      add constraint links_itens_formato_valido check (formato is null or formato in ('icone', 'grande'));
  end if;
end $$;

-- A página pública só recebe a imagem grande quando o formato é "grande".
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
           'destaque', i.destaque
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

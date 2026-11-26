-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 42. Links: botão de endereço com mapa
--
-- Novo tipo de botão, 'mapa': na página, tocar nele abre uma janela com o
-- nome do local, o endereço, o mapa e os atalhos "Como chegar" (Google
-- Maps) e Waze. Como no Linktree.
--
--   local_nome  nome que aparece no topo da janela ("Clínica Sorriso")
--   endereco    endereço completo, usado no mapa e nas rotas
--   url         link do Google Maps para o endereço (montado pelo portal);
--               é o que abre se a janela não puder abrir
--
-- Pode rodar de novo. Rode depois do 41.
-- ═══════════════════════════════════════════════════════════════════

alter table public.links_itens
  add column if not exists endereco   text,
  add column if not exists local_nome text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'links_itens_endereco_tamanho') then
    alter table public.links_itens
      add constraint links_itens_endereco_tamanho
      check ((endereco is null or char_length(endereco) <= 300) and (local_nome is null or char_length(local_nome) <= 120));
  end if;
end $$;

-- O tipo novo entra na lista dos aceitos.
alter table public.links_itens drop constraint if exists links_itens_tipo_valido;
alter table public.links_itens
  add constraint links_itens_tipo_valido check (tipo in ('link', 'titulo', 'video', 'mapa'));

-- A página pública passa a receber o endereço e o nome do local (resto igual ao 41).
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
           'destaque', i.destaque,
           'endereco', i.endereco,
           'local', i.local_nome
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

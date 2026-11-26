-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 38. Links (página de links do cliente, tipo "link na bio")
--
-- Cada cliente pode ter uma ou mais páginas públicas em
-- links.overso.co/<slug>: foto, nome, bio, ícones das redes e a lista de
-- botões. Sem anúncio nenhum, e cada visita e clique é contado aqui.
--
--   links_paginas   a página (slug, perfil, tema, redes, publicada?)
--   links_itens     os botões e títulos de seção, na ordem da lista
--   links_eventos   cada visita e cada clique (para as métricas)
--
-- A página pública não passa por servidor nosso: ela chama duas funções
-- daqui com a chave anon, como o capture_lead das LPs.
--
--   links_abrir()   devolve a página publicada e conta a visita
--   links_clique()  conta o clique num botão
--
-- "Links" vira o quarto módulo do cliente e nasce DESLIGADO, como Eventos.
-- Quem é do cliente (membro ou admin) e a equipe OVERSO editam a página.
--
-- Pode rodar inteiro e pode rodar de novo: nada aqui apaga dado.
-- Rode depois do 37_monitor_paginas_historico.sql.
-- ═══════════════════════════════════════════════════════════════════


-- ═══════════════════════════════════════════════════════════════════
-- 1. MÓDULO
-- ═══════════════════════════════════════════════════════════════════

alter table public.projects
  add column if not exists usa_links boolean not null default false;

grant select (usa_links) on public.projects to authenticated;

alter table public.projects drop constraint if exists projects_algum_modulo;
alter table public.projects
  add constraint projects_algum_modulo check (usa_crm or usa_conteudo or usa_eventos or usa_links);

-- Trava do 31 com a coluna nova: ligar módulo continua sendo só da OVERSO.
create or replace function public.projects_trava()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_super_admin() then
    return new;
  end if;
  if (new.nome, new.slug, new.ingest_key, new.usa_crm, new.usa_conteudo, new.usa_eventos, new.usa_links, new.criado_em)
     is distinct from
     (old.nome, old.slug, old.ingest_key, old.usa_crm, old.usa_conteudo, old.usa_eventos, old.usa_links, old.criado_em)
  then
    raise exception 'apenas a equipe OVERSO altera nome, módulos e chave de captura do cliente'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Liga/desliga módulos (24), agora com links. Troca a assinatura.
drop function if exists public.definir_modulos(uuid, boolean, boolean, boolean);
create or replace function public.definir_modulos(
  p_project  uuid,
  p_crm      boolean default null,
  p_conteudo boolean default null,
  p_eventos  boolean default null,
  p_links    boolean default null
)
returns table(id uuid, usa_crm boolean, usa_conteudo boolean, usa_eventos boolean, usa_links boolean)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'precisa estar autenticado' using errcode = '42501';
  end if;
  if not public.pode_conectar() then
    raise exception 'apenas a equipe OVERSO liga ou desliga módulos' using errcode = '42501';
  end if;

  update public.projects p
     set usa_crm      = coalesce(p_crm, p.usa_crm),
         usa_conteudo = coalesce(p_conteudo, p.usa_conteudo),
         usa_eventos  = coalesce(p_eventos, p.usa_eventos),
         usa_links    = coalesce(p_links, p.usa_links)
   where p.id = p_project;

  if not found then
    raise exception 'cliente não encontrado' using errcode = 'P0002';
  end if;

  return query
    select p.id, p.usa_crm, p.usa_conteudo, p.usa_eventos, p.usa_links
    from public.projects p where p.id = p_project;
end;
$$;

revoke all on function public.definir_modulos(uuid, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.definir_modulos(uuid, boolean, boolean, boolean, boolean) to authenticated;


-- ═══════════════════════════════════════════════════════════════════
-- 2. TABELAS
-- ═══════════════════════════════════════════════════════════════════

-- Endereços que não podem virar página: são pastas do próprio site.
create or replace function public.links_slug_reservado(p_slug text)
returns boolean language sql immutable as $$
  select p_slug in (
    'admin', 'api', 'app', 'assets', 'config', 'favicon', 'index', 'links',
    'login', 'overso', 'pagina', 'portal', 'r', 'robots', 'sitemap', 'static', 'www'
  );
$$;

create table if not exists public.links_paginas (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects(id) on delete cascade,
  -- links.overso.co/<slug>. Minúsculas, números e hífen; 3 a 40 caracteres.
  slug           text not null unique,
  titulo         text not null default '',
  bio            text not null default '',
  avatar_url     text,
  -- Guardado para apagar o arquivo antigo na troca (como o logo, 29).
  avatar_caminho text,
  -- Cores, fonte, fundo e formato dos botões. Quem lê é a página pública.
  tema           jsonb not null default '{}'::jsonb,
  -- [{ "rede": "instagram", "url": "https://instagram.com/..." }, ...]
  redes          jsonb not null default '[]'::jsonb,
  -- Rascunho até alguém publicar: endereço sem página publicada dá "não encontrada".
  publicada      boolean not null default false,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  constraint links_paginas_slug_valido check (
    slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' and not public.links_slug_reservado(slug)
  ),
  constraint links_paginas_titulo_tamanho check (char_length(titulo) <= 80),
  constraint links_paginas_bio_tamanho    check (char_length(bio) <= 300),
  constraint links_paginas_tema_objeto    check (jsonb_typeof(tema) = 'object' and pg_column_size(tema) < 8000),
  constraint links_paginas_redes_lista    check (jsonb_typeof(redes) = 'array' and jsonb_array_length(redes) <= 20)
);

create index if not exists links_paginas_projeto on public.links_paginas (project_id);

create table if not exists public.links_itens (
  id          uuid primary key default gen_random_uuid(),
  pagina_id   uuid not null references public.links_paginas(id) on delete cascade,
  -- Repetido aqui para a RLS não precisar de join. O gatilho abaixo copia da página.
  project_id  uuid not null references public.projects(id) on delete cascade,
  -- 'link' = botão; 'titulo' = texto que separa seções; 'video' = YouTube embutido.
  tipo        text not null default 'link',
  titulo      text not null default '',
  url         text,
  -- Emoji ou endereço de imagem à esquerda do botão.
  icone       text,
  ordem       integer not null default 0,
  ativo       boolean not null default true,
  -- Chama atenção para o botão: 'pulsar' ou 'balancar'.
  destaque    text,
  -- Agendamento: fora da janela o botão não aparece na página pública.
  inicio      timestamptz,
  fim         timestamptz,
  criado_em   timestamptz not null default now(),
  constraint links_itens_tipo_valido     check (tipo in ('link', 'titulo', 'video')),
  constraint links_itens_destaque_valido check (destaque is null or destaque in ('pulsar', 'balancar')),
  constraint links_itens_titulo_tamanho  check (char_length(titulo) <= 120),
  -- Só http/https, e-mail e telefone: um "javascript:" guardado aqui rodaria
  -- no clique do visitante.
  constraint links_itens_url_segura      check (url is null or (url ~* '^(https?://|mailto:|tel:)' and char_length(url) <= 2000)),
  constraint links_itens_icone_tamanho   check (icone is null or char_length(icone) <= 600),
  constraint links_itens_janela          check (inicio is null or fim is null or inicio < fim)
);

create index if not exists links_itens_pagina on public.links_itens (pagina_id, ordem);

create table if not exists public.links_eventos (
  id          bigint generated always as identity primary key,
  pagina_id   uuid not null references public.links_paginas(id) on delete cascade,
  project_id  uuid not null references public.projects(id) on delete cascade,
  -- Nulo na visita; o botão clicado no clique. Apagar o botão mantém o
  -- clique na conta da página (vira "botão removido").
  item_id     uuid references public.links_itens(id) on delete set null,
  -- Título do botão no momento do clique, para o relatório não ficar mudo
  -- quando o botão for apagado ou renomeado.
  item_titulo text,
  tipo        text not null,
  -- Identificador aleatório que o navegador do visitante guarda. Não é
  -- pessoa, não é IP: serve só para contar visitantes únicos.
  visitante   text not null,
  -- instagram, whatsapp, google, direto… ou o domínio de onde veio.
  origem      text not null default 'direto',
  dispositivo text not null default 'celular',
  criado_em   timestamptz not null default now(),
  constraint links_eventos_tipo_valido check (tipo in ('visita', 'clique')),
  constraint links_eventos_dispositivo_valido check (dispositivo in ('celular', 'tablet', 'computador'))
);

create index if not exists links_eventos_pagina_data on public.links_eventos (pagina_id, criado_em desc);
create index if not exists links_eventos_freio on public.links_eventos (visitante, criado_em desc);

-- ── Gatilhos ───────────────────────────────────────────────────────

-- O botão herda o cliente da página: ninguém grava um botão na página de
-- outro cliente apontando o project_id para o próprio.
create or replace function public.links_itens_projeto()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select p.project_id into new.project_id from public.links_paginas p where p.id = new.pagina_id;
  if new.project_id is null then
    raise exception 'página não encontrada' using errcode = 'P0002';
  end if;
  return new;
end;
$$;
drop trigger if exists links_itens_projeto on public.links_itens;
create trigger links_itens_projeto before insert or update of pagina_id, project_id on public.links_itens
  for each row execute function public.links_itens_projeto();

-- Carimbo de "atualizada em" e o cliente da página não muda depois de criada.
create or replace function public.links_paginas_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  if tg_op = 'UPDATE' then
    new.project_id := old.project_id;
    new.criado_em  := old.criado_em;
  end if;
  return new;
end;
$$;
drop trigger if exists links_paginas_touch on public.links_paginas;
create trigger links_paginas_touch before insert or update on public.links_paginas
  for each row execute function public.links_paginas_touch();

-- Mexer num botão também conta como "página atualizada".
create or replace function public.links_itens_touch_pagina()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.links_paginas set atualizado_em = now()
   where id = coalesce(new.pagina_id, old.pagina_id);
  return null;
end;
$$;
drop trigger if exists links_itens_touch_pagina on public.links_itens;
create trigger links_itens_touch_pagina after insert or update or delete on public.links_itens
  for each row execute function public.links_itens_touch_pagina();


-- ═══════════════════════════════════════════════════════════════════
-- 3. RLS: quem é do cliente (ou da OVERSO) lê e edita
-- ═══════════════════════════════════════════════════════════════════

alter table public.links_paginas enable row level security;
alter table public.links_itens   enable row level security;
alter table public.links_eventos enable row level security;

drop policy if exists links_paginas_all on public.links_paginas;
create policy links_paginas_all on public.links_paginas
  for all to authenticated
  using (public.is_member(project_id) or public.is_super_admin())
  with check (public.is_member(project_id) or public.is_super_admin());

drop policy if exists links_itens_all on public.links_itens;
create policy links_itens_all on public.links_itens
  for all to authenticated
  using (public.is_member(project_id) or public.is_super_admin())
  with check (public.is_member(project_id) or public.is_super_admin());

-- Eventos: só leitura. Quem grava é o links_abrir/links_clique, como dono.
drop policy if exists links_eventos_select on public.links_eventos;
create policy links_eventos_select on public.links_eventos
  for select to authenticated
  using (public.is_member(project_id) or public.is_super_admin());

revoke all on public.links_paginas, public.links_itens, public.links_eventos from anon;
grant select, insert, update, delete on public.links_paginas, public.links_itens to authenticated;
grant select on public.links_eventos to authenticated;


-- ═══════════════════════════════════════════════════════════════════
-- 4. PÁGINA PÚBLICA (chave anon)
-- ═══════════════════════════════════════════════════════════════════

-- Normaliza o que o navegador do visitante manda. Nada daqui é confiável:
-- vem de um script público, então tudo é cortado e validado.
create or replace function public.links_limpar_origem(p text)
returns text language sql immutable as $$
  select coalesce(nullif(left(regexp_replace(lower(trim(coalesce(p, ''))), '[^a-z0-9.\-]', '', 'g'), 60), ''), 'direto');
$$;

create or replace function public.links_limpar_dispositivo(p text)
returns text language sql immutable as $$
  select case when p in ('celular', 'tablet', 'computador') then p else 'celular' end;
$$;

-- Freio contra robô: o mesmo visitante conta no máximo uma vez a cada
-- 10 s por botão (ou visita), e a página aceita até 600 eventos por minuto.
-- Passou disso, o evento é ignorado em silêncio — a página continua abrindo.
create or replace function public.links_pode_contar(p_pagina uuid, p_visitante text, p_tipo text, p_item uuid)
returns boolean language sql stable set search_path = public as $$
  select not exists (
           select 1 from public.links_eventos e
            where e.visitante = p_visitante
              and e.pagina_id = p_pagina
              and e.tipo = p_tipo
              and e.item_id is not distinct from p_item
              and e.criado_em > now() - interval '10 seconds')
     and (select count(*) from public.links_eventos e
           where e.pagina_id = p_pagina and e.criado_em > now() - interval '1 minute') < 600;
$$;

-- A página como o visitante vê: só publicada, só de cliente com o módulo
-- ligado, só botões ativos dentro da janela de agendamento. Nada interno
-- (project_id, caminhos de arquivo, datas) sai daqui.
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
           'icone', i.icone, 'destaque', i.destaque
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

-- Clique num botão. Confere que o botão existe, está no ar e é de página
-- publicada; senão ignora. Não devolve nada que ajude a sondar o banco.
create or replace function public.links_clique(
  p_item        uuid,
  p_visitante   text,
  p_origem      text default null,
  p_dispositivo text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.links_itens%rowtype;
begin
  if p_visitante is null or length(p_visitante) not between 8 and 64 then
    return;
  end if;

  select i.* into v_item
    from public.links_itens i
    join public.links_paginas lp on lp.id = i.pagina_id
    join public.projects p on p.id = lp.project_id
   where i.id = p_item
     and i.ativo
     and lp.publicada
     and p.usa_links;

  if v_item.id is null or not public.links_pode_contar(v_item.pagina_id, p_visitante, 'clique', v_item.id) then
    return;
  end if;

  insert into public.links_eventos (pagina_id, project_id, item_id, item_titulo, tipo, visitante, origem, dispositivo)
  values (v_item.pagina_id, v_item.project_id, v_item.id, v_item.titulo, 'clique', p_visitante,
          public.links_limpar_origem(p_origem), public.links_limpar_dispositivo(p_dispositivo));
end;
$$;

revoke all on function public.links_clique(uuid, text, text, text) from public;
grant execute on function public.links_clique(uuid, text, text, text) to anon, authenticated;

revoke all on function public.links_pode_contar(uuid, text, text, uuid) from public, anon, authenticated;


-- ═══════════════════════════════════════════════════════════════════
-- 5. MÉTRICAS (painel)
-- ═══════════════════════════════════════════════════════════════════

-- Tudo o que a aba Métricas mostra, numa chamada só. Roda com a permissão
-- de quem chama (security invoker): a RLS de links_eventos decide o que
-- entra na conta, então ninguém lê métrica de página de outro cliente.
-- Dias contados no fuso de Brasília, como o resto do portal (14).
create or replace function public.links_metricas(p_pagina uuid, p_dias integer default 30)
returns jsonb
language sql
stable
set search_path = public
as $$
  with params as (
    select greatest(1, least(coalesce(p_dias, 30), 365)) as dias
  ),
  janela as (
    select ((now() at time zone 'America/Sao_Paulo')::date - (select dias from params) + 1) as desde
  ),
  ev as (
    select e.*, (e.criado_em at time zone 'America/Sao_Paulo')::date as dia
      from public.links_eventos e
     where e.pagina_id = p_pagina
       and (e.criado_em at time zone 'America/Sao_Paulo')::date >= (select desde from janela)
  ),
  anterior as (
    select
      count(*) filter (where tipo = 'visita') as visitas,
      count(*) filter (where tipo = 'clique') as cliques
    from public.links_eventos e
    where e.pagina_id = p_pagina
      and (e.criado_em at time zone 'America/Sao_Paulo')::date >= (select desde from janela) - (select dias from params)
      and (e.criado_em at time zone 'America/Sao_Paulo')::date <  (select desde from janela)
  ),
  calendario as (
    select d::date as dia
      from generate_series((select desde from janela),
                           (now() at time zone 'America/Sao_Paulo')::date,
                           interval '1 day') as d
  )
  select jsonb_build_object(
    'visitas',    (select count(*) from ev where tipo = 'visita'),
    'cliques',    (select count(*) from ev where tipo = 'clique'),
    'visitantes', (select count(distinct visitante) from ev),
    'anterior',   (select jsonb_build_object('visitas', visitas, 'cliques', cliques) from anterior),
    'serie', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'dia', d.dia,
               'visitas', (select count(*) from ev where ev.dia = d.dia and tipo = 'visita'),
               'cliques', (select count(*) from ev where ev.dia = d.dia and tipo = 'clique')
             ) order by d.dia), '[]'::jsonb)
      from calendario d
    ),
    'itens', (
      select coalesce(jsonb_agg(x order by x.cliques desc), '[]'::jsonb)
      from (
        select ev.item_id as id,
               coalesce(i.titulo, max(ev.item_titulo), 'Botão removido') as titulo,
               count(*) as cliques,
               count(distinct ev.visitante) as unicos
          from ev
          left join public.links_itens i on i.id = ev.item_id
         where ev.tipo = 'clique'
         group by ev.item_id, i.titulo
      ) x
    ),
    'origens', (
      select coalesce(jsonb_agg(x order by x.visitas desc), '[]'::jsonb)
      from (select origem, count(*) as visitas from ev where tipo = 'visita' group by origem) x
    ),
    'dispositivos', (
      select coalesce(jsonb_agg(x order by x.visitas desc), '[]'::jsonb)
      from (select dispositivo, count(*) as visitas from ev where tipo = 'visita' group by dispositivo) x
    )
  );
$$;

revoke all on function public.links_metricas(uuid, integer) from public, anon;
grant execute on function public.links_metricas(uuid, integer) to authenticated;

-- Resumo de cada página do cliente para a lista: visitas e cliques em 7 dias.
create or replace function public.links_resumo(p_project uuid)
returns table(pagina_id uuid, visitas bigint, cliques bigint)
language sql stable set search_path = public as $$
  select e.pagina_id,
         count(*) filter (where e.tipo = 'visita'),
         count(*) filter (where e.tipo = 'clique')
    from public.links_eventos e
   where e.project_id = p_project
     and e.criado_em >= now() - interval '7 days'
   group by e.pagina_id;
$$;

revoke all on function public.links_resumo(uuid) from public, anon;
grant execute on function public.links_resumo(uuid) to authenticated;


-- ═══════════════════════════════════════════════════════════════════
-- 6. IMAGENS: bucket PÚBLICO "links"
-- ═══════════════════════════════════════════════════════════════════
-- Foto de perfil, fundo e miniaturas dos botões aparecem para qualquer
-- visitante, então o bucket é público de leitura (como o logo, 29).
-- Caminho <project_id>/<arquivo>; quem grava é quem é do cliente.
-- SVG fica de fora pelo mesmo motivo do 29: pode carregar script.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('links', 'links', true, 3 * 1024 * 1024, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists links_imagens_insert on storage.objects;
create policy links_imagens_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'links' and public.pode_acessar_midia(name));

drop policy if exists links_imagens_update on storage.objects;
create policy links_imagens_update on storage.objects
  for update to authenticated
  using (bucket_id = 'links' and public.pode_acessar_midia(name))
  with check (bucket_id = 'links' and public.pode_acessar_midia(name));

drop policy if exists links_imagens_delete on storage.objects;
create policy links_imagens_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'links' and public.pode_acessar_midia(name));

drop policy if exists links_imagens_select on storage.objects;
create policy links_imagens_select on storage.objects
  for select to authenticated
  using (bucket_id = 'links' and public.pode_acessar_midia(name));

notify pgrst, 'reload schema';

-- ── Conferência ────────────────────────────────────────────────────
-- Como anon (sem login), depois de publicar uma página de teste:
--   select public.links_abrir('slug-de-teste', 'visitante-teste-123');  -- devolve a página
--   select * from public.links_eventos;                                -- permission denied


-- ═══════════════════════════════════════════════════════════════════
-- 7. CADASTRAR CLIENTE JÁ COM LINKS
-- ═══════════════════════════════════════════════════════════════════
-- Criar cliente (24), agora com links: tem cliente que só quer a página de
-- links, sem CRM nem conteúdo. Troca a assinatura.
drop function if exists public.criar_projeto(text, text, boolean, boolean, boolean);
create or replace function public.criar_projeto(
  p_nome     text,
  p_slug     text    default null,
  p_crm      boolean default true,
  p_conteudo boolean default true,
  p_eventos  boolean default false,
  p_links    boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
  v_id   uuid;
  v_key  text;
begin
  if auth.uid() is null then
    raise exception 'precisa estar autenticado' using errcode = '42501';
  end if;
  if not public.pode_conectar() then
    raise exception 'apenas administradores podem cadastrar um cliente' using errcode = '42501';
  end if;
  if coalesce(trim(p_nome), '') = '' then
    raise exception 'informe o nome do cliente' using errcode = '22023';
  end if;
  if not (coalesce(p_crm, false) or coalesce(p_conteudo, false) or coalesce(p_eventos, false) or coalesce(p_links, false)) then
    raise exception 'escolha ao menos um módulo' using errcode = '22023';
  end if;

  v_slug := lower(trim(coalesce(nullif(trim(p_slug), ''), p_nome)));
  v_slug := translate(v_slug, 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
  v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    raise exception 'não consegui gerar um identificador a partir desse nome' using errcode = '22023';
  end if;
  if exists (select 1 from public.projects where slug = v_slug) then
    raise exception 'já existe um cliente com o identificador "%"', v_slug using errcode = '23505';
  end if;

  insert into public.projects (nome, slug, usa_crm, usa_conteudo, usa_eventos, usa_links)
  values (trim(p_nome), v_slug, coalesce(p_crm, false), coalesce(p_conteudo, false),
          coalesce(p_eventos, false), coalesce(p_links, false))
  returning id, ingest_key into v_id, v_key;

  insert into public.project_members (user_id, project_id, papel)
  values (auth.uid(), v_id, 'admin');

  return jsonb_build_object(
    'id', v_id, 'nome', trim(p_nome), 'slug', v_slug, 'ingest_key', v_key,
    'usa_crm', coalesce(p_crm, false), 'usa_conteudo', coalesce(p_conteudo, false),
    'usa_eventos', coalesce(p_eventos, false), 'usa_links', coalesce(p_links, false)
  );
end;
$$;

revoke all on function public.criar_projeto(text, text, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.criar_projeto(text, text, boolean, boolean, boolean, boolean) to authenticated;

notify pgrst, 'reload schema';

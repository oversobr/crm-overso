-- ═══════════════════════════════════════════════════════════════════
-- PORTAL OVERSO — 40. Links: uma página por cliente
--
-- Cada cliente tem UMA página de links. O banco passa a recusar a segunda,
-- venha ela do portal ou de quem chamar a API direto.
--
-- Se algum cliente já tiver mais de uma, o script para e avisa qual: apague
-- a extra no portal (Links → Editar → Configurações → Apagar página) e
-- rode de novo. Nada aqui apaga dado. Rode depois do 39.
-- ═══════════════════════════════════════════════════════════════════

do $$
declare
  v_cliente text;
begin
  select p.nome into v_cliente
    from public.links_paginas lp
    join public.projects p on p.id = lp.project_id
   group by p.id, p.nome
  having count(*) > 1
   limit 1;

  if v_cliente is not null then
    raise exception 'O cliente "%" tem mais de uma página de links. Apague as extras e rode de novo.', v_cliente;
  end if;
end $$;

create unique index if not exists links_paginas_um_por_cliente on public.links_paginas (project_id);

notify pgrst, 'reload schema';

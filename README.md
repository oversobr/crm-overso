# Portal OVERSO

O portal da OVERSO: CRM das landing pages e calendário de conteúdo dos clientes.
No CRM, cada página é um **projeto**; os leads de todas caem no mesmo painel, com UTMs, respostas do formulário e leads
parciais.

## Como está montado

```
LP biologia-com-ka ─┐
LP cliente-2 ───────┼──▶ capture_lead()  ──▶  Postgres  ──▶  Painel
LP cliente-3 ───────┘    (função no banco)      (RLS)         (este app)
```

A captura **não passa por servidor nosso**: a LP chama uma função dentro do
Postgres. Deploy no painel nunca derruba o formulário de um cliente.

## Subir

**1. Banco** — crie um projeto em [supabase.com](https://supabase.com) e rode,
no SQL Editor, na ordem:

| Arquivo | O que faz |
|---|---|
| `supabase/01_schema.sql` | tabelas e índices |
| `supabase/02_rls.sql` | quem enxerga o quê |
| `supabase/03_ingest.sql` | a função de captura |
| `supabase/04_views.sql` | funil e métricas |
| `supabase/05_seed.sql` | cadastra a 1ª página — **devolve a `ingest_key`** |
| `supabase/06…17_*.sql` | evoluções (equipe, super-admin, fuso…), na ordem do número |
| `supabase/18_calendario.sql` | tabela `conteudos` do calendário de conteúdo |
| `supabase/19_calendario_midias.sql` | imagens do calendário (bucket privado `conteudos` no Storage) |
| `supabase/20_modulos_cliente.sql` | módulos por cliente (CRM / Conteúdo) |
| `supabase/21_definir_modulos.sql` | função que liga/desliga os módulos de um cliente |
| `supabase/22_comentarios_conteudo.sql` | comentários (conversa) em cada conteúdo do calendário |
| `supabase/23_conteudo_autor.sql` | grava o nome de quem criou cada conteúdo |
| `supabase/24_eventos.sql` | módulo Eventos: eventos, demandas (Kanban), materiais (arquivos e links) e posts ligados ao evento |
| `supabase/25_pode_conectar.sql` | garante a função pode_conectar() (vinha do 16) usada por Clientes e módulos |
| `supabase/26_tarefas.sql` | tarefas avulsas do Calendário |
| `supabase/27_avatares.sql` | fotos de perfil (bucket público `avatares`) |
| `supabase/38_links.sql` | módulo Links: páginas de links da bio (`links.overso.co/<slug>`), botões, contagem de visitas e cliques, bucket público `links` |

**2. Painel**

```bash
cp .env.example .env      # preencha com a URL e a anon key do Supabase
npm install
npm run dev               # http://localhost:3000
```

Crie seu usuário em Authentication → Users no Supabase, com o mesmo email que
está no `05_seed.sql`.

**3. Ligar uma landing page** — veja [`tracker/README.md`](tracker/README.md).
São 6 linhas na LP.

## Deploy

O painel é uma **SPA estática**: `npm run build` gera `dist/client/` (HTML, JS,
CSS) e não precisa de Node no servidor.

O deploy é **manual**: dispare [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
pela aba Actions → Deploy → *Run workflow* (ou `gh workflow run deploy.yml`).
Ele builda e envia por FTP para a raiz de **portal.overso.co** (HostGator VPS).
Push na `main` não publica nada.

Secrets do repositório (Settings → Secrets and variables → Actions):

| Secret | O que é |
|---|---|
| `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD` | conta FTP da hospedagem |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | entram no bundle durante o build |

Duas *variables* opcionais ajustam o envio sem mexer no workflow: `FTP_DIR`
(pasta do site, padrão `./`) e `FTP_PROTOCOL` (padrão `ftps`).

O [`deploy/.htaccess`](deploy/.htaccess) sobe junto e é o que faz `/leads` e
companhia sobreviverem ao F5 — sem ele o Apache devolve 404 nas rotas internas.

### Páginas de links (links.overso.co)

As páginas públicas do módulo Links são HTML/CSS/JS puros, em
[`public/pagina-links/`](public/pagina-links/), sem build. O mesmo arquivo serve
dois papéis:

- **página pública** em `links.overso.co/<slug>`: busca a página no Supabase
  (`links_abrir()`, que já conta a visita) e conta cada clique (`links_clique()`);
- **prévia do editor**, num iframe do portal (`/pagina-links/index.html?previa=1`):
  os dados chegam por `postMessage` e nada é contado.

Publicar o subdomínio é outro workflow, também manual:
[`.github/workflows/deploy-links.yml`](.github/workflows/deploy-links.yml). Ele
monta `index.html`, `pagina.css`, `pagina.js`, o `.htaccess` de
[`deploy/links.htaccess`](deploy/links.htaccess) e um `config.js` com a URL e a
chave **anon** do Supabase. Antes da primeira vez: criar o subdomínio
`links.overso.co` (com SSL) na hospedagem e a *variable* `FTP_DIR_LINKS` com a
pasta dele no FTP. Mudar links, cores ou fotos **não** pede deploy: o conteúdo
vem do banco na hora.

## O que o painel entrega

- **Dashboard** — meta da campanha, total, hoje, 7 dias, fonte principal, gráfico e leads recentes
- **Leads** — busca, filtro por status e por completo/parcial, CSV, detalhe com UTMs e todas as respostas, mudança de status, atalho de WhatsApp
- **Funil** — aberturas → começaram a preencher → completos, e onde você perde lead
- **Clientes** — cadastro em 3 passos (nome, módulos, script da LP) e ficha de cada cliente com os módulos liga/desliga; o que o cliente não usa aparece desativado no portal
- **Eventos** — cada evento do cliente com visão geral, quadro Kanban de demandas, materiais (upload e links por categoria) e os posts de divulgação ligados a ele
- **Calendário** — visão geral do cliente: eventos, posts programados e tarefas avulsas no mesmo lugar, por mês, semana ou dia
- **Programação de Postagem** — posts, carrosséis, stories, reels, vídeos do YouTube e afins de cada cliente, por mês ou em lista; formato, redes, horário, status (ideia → publicado), legenda, link e imagens (carrossel); arrastar para remarcar
- **Links** — página de links da bio do cliente, sem anúncios: botões (com ícone, destaque, agendamento), títulos de seção, botão de WhatsApp com mensagem pronta, vídeo do YouTube, redes sociais, 9 temas prontos e personalização de cores, fundo, botões e fonte; prévia ao vivo; métricas de visitas, visitantes únicos, cliques por link, taxa de clique, origem e aparelho; QR Code para impressos

## Duas decisões que explicam o resto

**`respostas` é JSON.** Cada LP pergunta o que quiser. Página nova não precisa
de migration, e o CSV descobre as colunas a partir dos próprios dados.

**`session_id` liga parcial e completo.** O mesmo id acompanha a pessoa da
abertura do formulário até o envio, então o lead parcial **vira** o completo em
vez de virar uma segunda linha.

## Sobre o funil

O painel antigo empilhava "parciais" e "completos" como etapas em sequência —
daí sair *711.8% de conversão*. Eles são desfechos irmãos da mesma abertura. A
sequência real, que é a implementada aqui:

```
abriu o formulário  →  começou a preencher  →  enviou
```

Nenhuma porcentagem pode passar de 100%.

## Estado

Build e typecheck passam; o app sobe, o guard de sessão redireciona e o login
renderiza. O guard roda no navegador (o app é estático): ele cuida da UX, quem
protege o dado é o RLS. **O SQL ainda não foi executado contra um Postgres real** — isso só
dá para validar com um projeto Supabase de pé.

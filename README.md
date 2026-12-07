# Site Vinicius Takeda

Site estático em Next.js publicado no GitHub Pages. Agendamentos, login e cancelamentos usam Supabase (Postgres, Auth e Edge Functions) e a Google Calendar API.

## Por que Supabase e não somente GitHub Actions?

GitHub Pages/Actions publica arquivos estáticos, mas não executa um backend permanente, não guarda segredos para o navegador e não oferece banco de dados ou autenticação. Actions também não deve ser usado como servidor de requisições do site.

O backend roda no Supabase. O plano gratuito é suficiente para começar com baixo volume; confira os limites atuais. Para produção, configure um SMTP no Supabase Auth, pois o envio de e-mails padrão tem limites baixos. Projetos gratuitos também podem ser pausados por inatividade.

## Rodar localmente

1. Copie `.env.example` para `.env.local` e preencha:
   - `NEXT_PUBLIC_SUPABASE_URL`: URL do projeto Supabase.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: chave anon/public do projeto. Ela pode ficar no navegador; a service role nunca pode.
2. Instale e rode:

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Configurar o Supabase

O projeto usado na configuração é `vkmkvdclpugvvvumnwss`. Com a Supabase CLI autenticada:

```bash
npx supabase@3.5.0 login
npx supabase@3.5.0 link --project-ref vkmkvdclpugvvvumnwss
npx supabase@3.5.0 db push
npx supabase@3.5.0 functions deploy availability
npx supabase@3.5.0 functions deploy book-appointment
npx supabase@3.5.0 functions deploy cancel-appointment
```

A migration cria `appointments`, RLS e a restrição que impede dois agendamentos ativos no mesmo horário. As Edge Functions são o único caminho de escrita: o navegador não pode inserir, alterar ou apagar linhas diretamente.

### Auth

No painel do Supabase, em Authentication > URL Configuration:

- Site URL: `https://vinitakeda.github.io/formulario/`
- Redirect URLs: `https://vinitakeda.github.io/formulario/**` e `http://localhost:3000/**`

O login usa link mágico por e-mail. Em produção, configure SMTP para não depender do limite do serviço de e-mail padrão.

### Segredos das Edge Functions

Configure no Supabase (nunca no GitHub Pages nem no JavaScript):

```bash
npx supabase@3.5.0 secrets set GOOGLE_SERVICE_ACCOUNT_EMAIL="conta@projeto.iam.gserviceaccount.com"
npx supabase@3.5.0 secrets set GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
npx supabase@3.5.0 secrets set GOOGLE_CALENDAR_ID="email-do-calendario@gmail.com"
npx supabase@3.5.0 secrets set ALLOWED_ORIGINS="https://vinitakeda.github.io,http://localhost:3000"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já são fornecidos pelo ambiente das Edge Functions.

## Configurar o Google Calendar

1. No Google Cloud, crie/selecione um projeto e ative a **Google Calendar API**.
2. Crie uma service account e uma chave JSON. Use o `client_email` como `GOOGLE_SERVICE_ACCOUNT_EMAIL` e o `private_key` como `GOOGLE_PRIVATE_KEY`.
3. Na agenda do Vinicius, compartilhe o calendário com o e-mail da service account com permissão para **fazer alterações nos eventos**.
4. Use o ID desse calendário em `GOOGLE_CALENDAR_ID` (normalmente o e-mail do Vinicius).

Não é necessário ativar domain-wide delegation. As funções consultam apenas os horários ocupados, criam o evento no agendamento e removem o evento no cancelamento. Nenhum convite é enviado aos clientes pelo Google.

## GitHub Pages

Em Settings > Secrets and variables > Actions > Variables, cadastre:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Esses dois valores são públicos. Não coloque `SUPABASE_SERVICE_ROLE_KEY` nem a chave do Google em variáveis `NEXT_PUBLIC_*` ou no repositório.

O workflow `.github/workflows/deploy.yml` continua publicando o site estático. As Edge Functions e a migration são publicadas no Supabase.

## Verificação

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Os testes das funções usam Deno e ficam em `supabase/functions/_shared/*_test.ts`.
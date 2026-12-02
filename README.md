# Controle de Estoque e Cessão de Equipamentos de TI

Sistema web **Mobile-First** desenvolvido em **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** e **Supabase** para controle interno de almoxarifado e cessão de equipamentos de TI no setor público (sem fluxo financeiro), com emissão imediata de nota/comprovante digital para WhatsApp e impressão/PDF.

---

## 1. Configuração do Banco de Dados (Supabase)

1. Crie um projeto gratuito no [Supabase](https://supabase.com/).
2. No menu **SQL Editor**, cole todo o conteúdo do arquivo [`supabase_setup.sql`](./supabase_setup.sql) e clique em **Run**.
3. Autorize o primeiro e-mail da equipe de TI executando no SQL Editor:
   ```sql
   INSERT INTO usuarios_autorizados (email, nome)
   VALUES ('seuemail@gmail.com', 'Admin TI');
   ```
4. No menu **Authentication → Providers → Google**, ative o login com Google usando seu *Client ID* e *Client Secret* do Google Cloud Console.
5. Em **Authentication → URL Configuration**:
   - **Site URL**: URL da aplicação na Vercel (ou `http://localhost:3000` em desenvolvimento).
   - **Redirect URLs**: adicione `http://localhost:3000` e `https://seu-dominio.vercel.app`.

---

## 2. Variáveis de Ambiente

Copie o arquivo `.env.example` para `.env.local`:

```bash
cp .env.example .env.local
```

Preencha com as chaves disponíveis em **Project Settings → API** no Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica-do-supabase
```

---

## 3. Execução Local e Build

```bash
npm install
npm run dev
```

Para testar o build de produção (mesmo processo executado na Vercel):

```bash
npm run build
npm start
```

---

## 4. Deploy na Vercel

1. Suba o repositório para o GitHub/GitLab.
2. Importe o projeto na [Vercel](https://vercel.com/).
3. Configure as variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` em **Environment Variables**.
4. Clique em **Deploy**.

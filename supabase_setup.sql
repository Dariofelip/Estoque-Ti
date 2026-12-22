-- ============================================================================
-- CONTROLE DE ESTOQUE E CESSÃO DE EQUIPAMENTOS DE TI - SETUP SUPABASE (SQL)
-- Execute este script completo no SQL Editor do painel do Supabase.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABELAS
-- ============================================================================

-- Tabela de técnicos/usuários da TI autorizados a operar o sistema
CREATE TABLE IF NOT EXISTS public.usuarios_autorizados (
  email text PRIMARY KEY,
  nome text,
  perfil text NOT NULL DEFAULT 'TECNICO' CHECK (perfil IN ('ADMIN', 'TECNICO')),
  criado_em timestamptz NOT NULL DEFAULT now()
);

-- Garante a coluna perfil caso a tabela tenha sido criada por versão anterior
ALTER TABLE public.usuarios_autorizados
  ADD COLUMN IF NOT EXISTS perfil text NOT NULL DEFAULT 'TECNICO'
  CONSTRAINT usuarios_autorizados_perfil_check CHECK (perfil IN ('ADMIN', 'TECNICO'));

-- Cadastro do primeiro Administrador (ON CONFLICT garante perfil ADMIN em reexecuções):
INSERT INTO public.usuarios_autorizados (email, nome, perfil)
VALUES ('dariofelipebarross@gmail.com', 'Dario', 'ADMIN')
ON CONFLICT (email) DO UPDATE SET perfil = 'ADMIN';

-- Tabela de equipamentos e insumos em estoque
CREATE TABLE IF NOT EXISTS public.itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text UNIQUE NOT NULL,
  quantidade int4 NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
  estoque_minimo int4 NOT NULL DEFAULT 2 CHECK (estoque_minimo >= 0),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Tabela de histórico de entradas, saídas (cessões), empréstimos, devoluções, edições e exclusões
CREATE TABLE IF NOT EXISTS public.movimentacoes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL,
  item_id uuid REFERENCES public.itens(id) ON DELETE SET NULL,
  item_nome text NOT NULL,
  quantidade int4 NOT NULL,
  quantidade_devolvida int4 NOT NULL DEFAULT 0,
  secretaria text,
  recebedor text,
  usuario_ti text,
  observacao text,
  previsao_devolucao date,
  devolvido_em timestamptz,
  movimentacao_origem_id bigint REFERENCES public.movimentacoes(id) ON DELETE SET NULL,
  condicao_devolucao text,
  retornou_estoque boolean,
  lote_id bigint REFERENCES public.movimentacoes(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT movimentacoes_tipo_check
    CHECK (tipo IN ('ENTRADA', 'SAIDA', 'EMPRESTIMO', 'DEVOLUCAO', 'EDICAO', 'EXCLUSAO')),
  CONSTRAINT movimentacoes_quantidade_check
    CHECK (
      (tipo IN ('ENTRADA', 'SAIDA', 'EMPRESTIMO', 'DEVOLUCAO') AND quantidade > 0)
      OR (tipo IN ('EDICAO', 'EXCLUSAO') AND quantidade >= 0)
    ),
  CONSTRAINT movimentacoes_qtd_devolvida_check
    CHECK (quantidade_devolvida >= 0 AND quantidade_devolvida <= quantidade),
  CONSTRAINT movimentacoes_condicao_devolucao_check
    CHECK (condicao_devolucao IS NULL OR condicao_devolucao IN ('BOAS_CONDICOES', 'COM_DEFEITO'))
);

-- Garante colunas adicionais caso a tabela tenha sido criada por versão anterior
ALTER TABLE public.movimentacoes
  ADD COLUMN IF NOT EXISTS usuario_ti text,
  ADD COLUMN IF NOT EXISTS quantidade_devolvida int4 NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previsao_devolucao date,
  ADD COLUMN IF NOT EXISTS devolvido_em timestamptz,
  ADD COLUMN IF NOT EXISTS movimentacao_origem_id bigint REFERENCES public.movimentacoes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS condicao_devolucao text,
  ADD COLUMN IF NOT EXISTS retornou_estoque boolean,
  ADD COLUMN IF NOT EXISTS lote_id bigint REFERENCES public.movimentacoes(id) ON DELETE SET NULL;

-- Atualiza constraints caso a tabela tenha sido criada por versão anterior
ALTER TABLE public.movimentacoes
  DROP CONSTRAINT IF EXISTS movimentacoes_tipo_check,
  DROP CONSTRAINT IF EXISTS movimentacoes_quantidade_check,
  DROP CONSTRAINT IF EXISTS movimentacoes_qtd_devolvida_check,
  DROP CONSTRAINT IF EXISTS movimentacoes_condicao_devolucao_check;

ALTER TABLE public.movimentacoes
  ADD CONSTRAINT movimentacoes_tipo_check
    CHECK (tipo IN ('ENTRADA', 'SAIDA', 'EMPRESTIMO', 'DEVOLUCAO', 'EDICAO', 'EXCLUSAO')),
  ADD CONSTRAINT movimentacoes_quantidade_check
    CHECK (
      (tipo IN ('ENTRADA', 'SAIDA', 'EMPRESTIMO', 'DEVOLUCAO') AND quantidade > 0)
      OR (tipo IN ('EDICAO', 'EXCLUSAO') AND quantidade >= 0)
    ),
  ADD CONSTRAINT movimentacoes_qtd_devolvida_check
    CHECK (quantidade_devolvida >= 0 AND quantidade_devolvida <= quantidade),
  ADD CONSTRAINT movimentacoes_condicao_devolucao_check
    CHECK (condicao_devolucao IS NULL OR condicao_devolucao IN ('BOAS_CONDICOES', 'COM_DEFEITO'));

CREATE INDEX IF NOT EXISTS idx_movimentacoes_origem_id ON public.movimentacoes (movimentacao_origem_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_lote_id ON public.movimentacoes (lote_id);

-- Índices para consultas rápidas e cobertura de chave estrangeira
CREATE INDEX IF NOT EXISTS idx_itens_nome ON public.itens (nome);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_item_id ON public.movimentacoes (item_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_criado_em ON public.movimentacoes (criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_tipo ON public.movimentacoes (tipo);

-- ============================================================================
-- 2. SEGURANÇA: ROW LEVEL SECURITY (RLS) E FUNÇÃO AUXILIAR EM SCHEMA PRIVADO
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- Função SECURITY DEFINER isolada fora do schema public (não exposta via Data API)
-- para verificar se o usuário autenticado consta em usuarios_autorizados sem recursão.
CREATE OR REPLACE FUNCTION private.usuario_ti_autorizado()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.usuarios_autorizados ua
       WHERE lower(trim(ua.email)) = lower(trim(coalesce((SELECT auth.jwt()) ->> 'email', '')))
     );
$$;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.usuario_ti_autorizado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.usuario_ti_autorizado() TO authenticated;

-- Função SECURITY DEFINER para verificar se o usuário autenticado possui perfil ADMIN
CREATE OR REPLACE FUNCTION private.usuario_ti_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.usuarios_autorizados ua
       WHERE lower(trim(ua.email)) = lower(trim(coalesce((SELECT auth.jwt()) ->> 'email', '')))
         AND ua.perfil = 'ADMIN'
     );
$$;

REVOKE ALL ON FUNCTION private.usuario_ti_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.usuario_ti_admin() TO authenticated;

-- Gatilho para normalizar e-mails e impedir que o ADMIN logado remova ou rebaixe a própria conta
CREATE OR REPLACE FUNCTION private.proteger_conta_admin_logada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_email_jwt text;
BEGIN
  v_email_jwt := lower(trim(coalesce(auth.jwt() ->> 'email', '')));

  IF v_email_jwt <> '' AND lower(trim(OLD.email)) = v_email_jwt THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Por segurança, você não pode remover seu próprio acesso.';
    ELSIF TG_OP = 'UPDATE' THEN
      IF lower(trim(NEW.email)) <> lower(trim(OLD.email)) THEN
        RAISE EXCEPTION 'Por segurança, não é permitido alterar o e-mail da sua própria sessão ativa.';
      END IF;
      IF NEW.perfil <> 'ADMIN' THEN
        RAISE EXCEPTION 'Por segurança, você não pode remover seu próprio perfil de Administrador.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  NEW.email := lower(trim(NEW.email));
  NEW.nome := nullif(trim(coalesce(NEW.nome, '')), '');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.proteger_conta_admin_logada() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.proteger_conta_admin_logada() TO authenticated;

DROP TRIGGER IF EXISTS trg_proteger_conta_admin_logada ON public.usuarios_autorizados;
CREATE TRIGGER trg_proteger_conta_admin_logada
  BEFORE INSERT OR UPDATE OR DELETE ON public.usuarios_autorizados
  FOR EACH ROW
  EXECUTE FUNCTION private.proteger_conta_admin_logada();

-- Ativar RLS em todas as tabelas
ALTER TABLE public.usuarios_autorizados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas caso o script seja reexecutado
DROP POLICY IF EXISTS "Acesso completo apenas para TI autorizada - usuarios" ON public.usuarios_autorizados;
DROP POLICY IF EXISTS "Leitura de usuarios autorizados" ON public.usuarios_autorizados;
DROP POLICY IF EXISTS "Admin cadastra usuarios autorizados" ON public.usuarios_autorizados;
DROP POLICY IF EXISTS "Admin atualiza usuarios autorizados" ON public.usuarios_autorizados;
DROP POLICY IF EXISTS "Admin remove usuarios autorizados" ON public.usuarios_autorizados;
DROP POLICY IF EXISTS "Acesso completo apenas para TI autorizada - itens" ON public.itens;
DROP POLICY IF EXISTS "Acesso completo apenas para TI autorizada - movimentacoes" ON public.movimentacoes;

-- Políticas granulares para usuarios_autorizados (ADMIN gerencia todos; TECNICO lê apenas o próprio registro)
CREATE POLICY "Leitura de usuarios autorizados"
  ON public.usuarios_autorizados
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.usuario_ti_admin())
    OR lower(trim(email)) = lower(trim(coalesce((SELECT auth.jwt()) ->> 'email', '')))
  );

CREATE POLICY "Admin cadastra usuarios autorizados"
  ON public.usuarios_autorizados
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.usuario_ti_admin()));

CREATE POLICY "Admin atualiza usuarios autorizados"
  ON public.usuarios_autorizados
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.usuario_ti_admin()))
  WITH CHECK ((SELECT private.usuario_ti_admin()));

CREATE POLICY "Admin remove usuarios autorizados"
  ON public.usuarios_autorizados
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.usuario_ti_admin())
    AND lower(trim(email)) <> lower(trim(coalesce((SELECT auth.jwt()) ->> 'email', '')))
  );

CREATE POLICY "Acesso completo apenas para TI autorizada - itens"
  ON public.itens
  FOR ALL
  TO authenticated
  USING ((SELECT private.usuario_ti_autorizado()))
  WITH CHECK ((SELECT private.usuario_ti_autorizado()));

CREATE POLICY "Acesso completo apenas para TI autorizada - movimentacoes"
  ON public.movimentacoes
  FOR ALL
  TO authenticated
  USING ((SELECT private.usuario_ti_autorizado()))
  WITH CHECK ((SELECT private.usuario_ti_autorizado()));

-- Limpa funções/sobrecargas legadas caso existam
DROP FUNCTION IF EXISTS public.usuario_ti_autorizado();
DROP FUNCTION IF EXISTS public.registrar_saida(uuid, integer, text, text, text);
DROP FUNCTION IF EXISTS public.registrar_saida(uuid, integer, text, text, text, text);

-- ============================================================================
-- 3. FUNÇÕES RPC TRANSACIONAIS
-- ============================================================================

-- 3.1 Registrar Saída / Cessão ou Empréstimo Temporário (com trava de linha FOR UPDATE)
CREATE OR REPLACE FUNCTION public.registrar_saida(
  p_item_id uuid,
  p_quantidade int,
  p_secretaria text,
  p_recebedor text,
  p_usuario_ti text,
  p_observacao text DEFAULT NULL,
  p_eh_emprestimo boolean DEFAULT false,
  p_previsao_devolucao date DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_item_nome text;
  v_saldo_atual int4;
  v_protocolo_id bigint;
  v_usuario_ti_final text;
  v_tipo text;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Selecione um equipamento válido.';
  END IF;

  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RAISE EXCEPTION 'A quantidade deve ser maior que zero.';
  END IF;

  IF coalesce(trim(p_secretaria), '') = '' THEN
    RAISE EXCEPTION 'Informe a Secretaria ou Setor de destino.';
  END IF;

  IF coalesce(trim(p_recebedor), '') = '' THEN
    RAISE EXCEPTION 'Informe o nome do servidor/recebedor.';
  END IF;

  SELECT nome, quantidade
    INTO v_item_nome, v_saldo_atual
    FROM public.itens
   WHERE id = p_item_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Equipamento não encontrado no estoque.';
  END IF;

  IF v_saldo_atual < p_quantidade THEN
    RAISE EXCEPTION 'Saldo insuficiente para "%". Disponível: %, Solicitado: %.',
      v_item_nome, v_saldo_atual, p_quantidade;
  END IF;

  UPDATE public.itens
     SET quantidade = quantidade - p_quantidade,
         atualizado_em = now()
   WHERE id = p_item_id;

  v_usuario_ti_final := coalesce(nullif(trim(p_usuario_ti), ''), auth.jwt() ->> 'email');
  v_tipo := CASE WHEN coalesce(p_eh_emprestimo, false) THEN 'EMPRESTIMO' ELSE 'SAIDA' END;

  INSERT INTO public.movimentacoes (
    tipo,
    item_id,
    item_nome,
    quantidade,
    secretaria,
    recebedor,
    usuario_ti,
    observacao,
    previsao_devolucao,
    criado_em
  )
  VALUES (
    v_tipo,
    p_item_id,
    v_item_nome,
    p_quantidade,
    trim(p_secretaria),
    trim(p_recebedor),
    v_usuario_ti_final,
    nullif(trim(coalesce(p_observacao, '')), ''),
    CASE WHEN coalesce(p_eh_emprestimo, false) THEN p_previsao_devolucao ELSE NULL END,
    now()
  )
  RETURNING id INTO v_protocolo_id;

  RETURN v_protocolo_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_saida(uuid, int, text, text, text, text, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_saida(uuid, int, text, text, text, text, boolean, date) TO authenticated;

-- 3.1a-lote Registrar Saída ou Empréstimo com Múltiplos Itens Diferentes na mesma Nota
CREATE OR REPLACE FUNCTION public.registrar_saida_lote(
  p_itens jsonb,
  p_secretaria text,
  p_recebedor text,
  p_usuario_ti text,
  p_observacao text DEFAULT NULL,
  p_eh_emprestimo boolean DEFAULT false,
  p_previsao_devolucao date DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_usuario_ti_final text;
  v_tipo text;
  v_agora timestamptz := now();
  v_qtd_distintos int;
  v_primeiro_id bigint := NULL;
  v_novo_id bigint;
  v_item_nome text;
  v_saldo_atual int4;
  r record;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Selecione pelo menos um equipamento para registrar a saída.';
  END IF;

  IF coalesce(trim(p_secretaria), '') = '' THEN
    RAISE EXCEPTION 'Informe a Secretaria ou Setor de destino.';
  END IF;

  IF coalesce(trim(p_recebedor), '') = '' THEN
    RAISE EXCEPTION 'Informe o nome do servidor/recebedor.';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_itens) AS elem
     WHERE coalesce(elem ->> 'item_id', '') = ''
        OR coalesce((elem ->> 'quantidade')::int, 0) <= 0
  ) THEN
    RAISE EXCEPTION 'Todos os itens selecionados devem ter quantidade maior que zero.';
  END IF;

  SELECT count(DISTINCT (elem ->> 'item_id')::uuid)
    INTO v_qtd_distintos
    FROM jsonb_array_elements(p_itens) AS elem;

  PERFORM 1
     FROM public.itens i
    WHERE i.id IN (
      SELECT DISTINCT (elem ->> 'item_id')::uuid
        FROM jsonb_array_elements(p_itens) AS elem
    )
    ORDER BY i.id
      FOR UPDATE;

  v_usuario_ti_final := coalesce(nullif(trim(p_usuario_ti), ''), auth.jwt() ->> 'email');
  v_tipo := CASE WHEN coalesce(p_eh_emprestimo, false) THEN 'EMPRESTIMO' ELSE 'SAIDA' END;

  FOR r IN
    SELECT
      (elem ->> 'item_id')::uuid AS item_id,
      sum((elem ->> 'quantidade')::int)::int AS total_qtd,
      min(ord) AS primeira_ordem
    FROM jsonb_array_elements(p_itens) WITH ORDINALITY AS t(elem, ord)
    GROUP BY (elem ->> 'item_id')::uuid
    ORDER BY min(ord)
  LOOP
    SELECT nome, quantidade
      INTO v_item_nome, v_saldo_atual
      FROM public.itens
     WHERE id = r.item_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Um dos equipamentos selecionados não foi encontrado no estoque.';
    END IF;

    IF v_saldo_atual < r.total_qtd THEN
      RAISE EXCEPTION 'Saldo insuficiente para "%". Disponível: %, Solicitado: %.',
        v_item_nome, v_saldo_atual, r.total_qtd;
    END IF;

    UPDATE public.itens
       SET quantidade = quantidade - r.total_qtd,
           atualizado_em = v_agora
     WHERE id = r.item_id;

    INSERT INTO public.movimentacoes (
      tipo,
      item_id,
      item_nome,
      quantidade,
      secretaria,
      recebedor,
      usuario_ti,
      observacao,
      previsao_devolucao,
      lote_id,
      criado_em
    )
    VALUES (
      v_tipo,
      r.item_id,
      v_item_nome,
      r.total_qtd,
      trim(p_secretaria),
      trim(p_recebedor),
      v_usuario_ti_final,
      nullif(trim(coalesce(p_observacao, '')), ''),
      CASE WHEN coalesce(p_eh_emprestimo, false) THEN p_previsao_devolucao ELSE NULL END,
      v_primeiro_id,
      v_agora
    )
    RETURNING id INTO v_novo_id;

    IF v_primeiro_id IS NULL THEN
      v_primeiro_id := v_novo_id;
      IF v_qtd_distintos > 1 THEN
        UPDATE public.movimentacoes
           SET lote_id = v_primeiro_id
         WHERE id = v_primeiro_id;
      END IF;
    END IF;
  END LOOP;

  RETURN v_primeiro_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_saida_lote(jsonb, text, text, text, text, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_saida_lote(jsonb, text, text, text, text, boolean, date) TO authenticated;

-- 3.1b Registrar Devolução de Empréstimo ou Saída Normal (com condição e observação opcional)
CREATE OR REPLACE FUNCTION public.registrar_devolucao(
  p_movimentacao_id bigint,
  p_quantidade int,
  p_condicao text,
  p_repor_estoque boolean DEFAULT true,
  p_observacao text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_orig record;
  v_pendente int4;
  v_item_id_alvo uuid;
  v_repor_final boolean;
  v_usuario_ti text;
  v_devolucao_id bigint;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  IF p_movimentacao_id IS NULL THEN
    RAISE EXCEPTION 'Movimentação de origem inválida.';
  END IF;

  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RAISE EXCEPTION 'A quantidade devolvida deve ser maior que zero.';
  END IF;

  IF p_condicao IS NULL OR p_condicao NOT IN ('BOAS_CONDICOES', 'COM_DEFEITO') THEN
    RAISE EXCEPTION 'Informe se o item foi devolvido em boas condições ou com defeito.';
  END IF;

  SELECT id, tipo, item_id, item_nome, quantidade, quantidade_devolvida, secretaria, recebedor
    INTO v_orig
    FROM public.movimentacoes
   WHERE id = p_movimentacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registro original não encontrado no histórico.';
  END IF;

  IF v_orig.tipo NOT IN ('EMPRESTIMO', 'SAIDA') THEN
    RAISE EXCEPTION 'Apenas registros de empréstimo ou saída permitem devolução.';
  END IF;

  v_pendente := v_orig.quantidade - v_orig.quantidade_devolvida;
  IF v_pendente <= 0 THEN
    RAISE EXCEPTION 'Este registro já teve todas as unidades devolvidas.';
  END IF;

  IF p_quantidade > v_pendente THEN
    RAISE EXCEPTION 'Quantidade inválida. Restam % unidade(s) pendente(s) para devolução.', v_pendente;
  END IF;

  v_repor_final := coalesce(p_repor_estoque, p_condicao = 'BOAS_CONDICOES');
  v_item_id_alvo := v_orig.item_id;

  IF v_repor_final THEN
    IF v_item_id_alvo IS NOT NULL THEN
      SELECT id INTO v_item_id_alvo
        FROM public.itens
       WHERE id = v_item_id_alvo
         FOR UPDATE;
    END IF;

    IF v_item_id_alvo IS NULL THEN
      SELECT id INTO v_item_id_alvo
        FROM public.itens
       WHERE lower(trim(nome)) = lower(trim(v_orig.item_nome))
         FOR UPDATE
       LIMIT 1;
    END IF;

    IF v_item_id_alvo IS NOT NULL THEN
      UPDATE public.itens
         SET quantidade = quantidade + p_quantidade,
             atualizado_em = now()
       WHERE id = v_item_id_alvo;
    ELSE
      INSERT INTO public.itens (nome, quantidade, estoque_minimo, atualizado_em)
      VALUES (v_orig.item_nome, p_quantidade, 2, now())
      RETURNING id INTO v_item_id_alvo;
    END IF;
  END IF;

  UPDATE public.movimentacoes
     SET quantidade_devolvida = quantidade_devolvida + p_quantidade,
         devolvido_em = now()
   WHERE id = p_movimentacao_id;

  SELECT CASE
           WHEN coalesce(trim(ua.nome), '') <> '' THEN trim(ua.nome) || ' (' || ua.email || ')'
           ELSE ua.email
         END
    INTO v_usuario_ti
    FROM public.usuarios_autorizados ua
   WHERE lower(trim(ua.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
   LIMIT 1;

  v_usuario_ti := coalesce(v_usuario_ti, auth.jwt() ->> 'email');

  INSERT INTO public.movimentacoes (
    tipo,
    item_id,
    item_nome,
    quantidade,
    secretaria,
    recebedor,
    usuario_ti,
    observacao,
    movimentacao_origem_id,
    condicao_devolucao,
    retornou_estoque,
    criado_em
  )
  VALUES (
    'DEVOLUCAO',
    coalesce(v_item_id_alvo, v_orig.item_id),
    v_orig.item_nome,
    p_quantidade,
    v_orig.secretaria,
    v_orig.recebedor,
    v_usuario_ti,
    nullif(trim(coalesce(p_observacao, '')), ''),
    p_movimentacao_id,
    p_condicao,
    v_repor_final,
    now()
  )
  RETURNING id INTO v_devolucao_id;

  RETURN v_devolucao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_devolucao(bigint, int, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_devolucao(bigint, int, text, boolean, text) TO authenticated;

-- 3.2 Registrar Entrada / Novo Item (Upsert somando saldo + registro no histórico)
CREATE OR REPLACE FUNCTION public.registrar_entrada(
  p_nome text,
  p_quantidade int,
  p_estoque_minimo int DEFAULT 2
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_nome_limpo text;
  v_estoque_min int4;
  v_item_id uuid;
  v_item_nome_final text;
  v_usuario_ti text;
  v_movimentacao_id bigint;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  v_nome_limpo := trim(coalesce(p_nome, ''));
  IF v_nome_limpo = '' THEN
    RAISE EXCEPTION 'Informe o nome do equipamento ou item.';
  END IF;

  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RAISE EXCEPTION 'A quantidade de entrada deve ser maior que zero.';
  END IF;

  v_estoque_min := greatest(coalesce(p_estoque_minimo, 2), 0);

  -- Identifica o técnico da TI autenticado para constar também no histórico de entradas
  SELECT CASE
           WHEN coalesce(trim(ua.nome), '') <> '' THEN trim(ua.nome) || ' (' || ua.email || ')'
           ELSE ua.email
         END
    INTO v_usuario_ti
    FROM public.usuarios_autorizados ua
   WHERE lower(trim(ua.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
   LIMIT 1;

  v_usuario_ti := coalesce(v_usuario_ti, auth.jwt() ->> 'email');

  -- Verifica se já existe item com mesmo nome (case-insensitive) para evitar duplicidade por maiúsculas/minúsculas
  SELECT id, nome
    INTO v_item_id, v_item_nome_final
    FROM public.itens
   WHERE lower(trim(nome)) = lower(v_nome_limpo)
     FOR UPDATE;

  IF FOUND THEN
    UPDATE public.itens
       SET quantidade = quantidade + p_quantidade,
           estoque_minimo = v_estoque_min,
           atualizado_em = now()
     WHERE id = v_item_id;
  ELSE
    -- Upsert padrão pelo constraint UNIQUE(nome)
    INSERT INTO public.itens (nome, quantidade, estoque_minimo, atualizado_em)
    VALUES (v_nome_limpo, p_quantidade, v_estoque_min, now())
    ON CONFLICT (nome) DO UPDATE
      SET quantidade = public.itens.quantidade + EXCLUDED.quantidade,
          estoque_minimo = EXCLUDED.estoque_minimo,
          atualizado_em = now()
    RETURNING id, nome INTO v_item_id, v_item_nome_final;
  END IF;

  INSERT INTO public.movimentacoes (
    tipo,
    item_id,
    item_nome,
    quantidade,
    secretaria,
    recebedor,
    usuario_ti,
    observacao,
    criado_em
  )
  VALUES (
    'ENTRADA',
    v_item_id,
    v_item_nome_final,
    p_quantidade,
    'Almoxarifado TI',
    NULL,
    v_usuario_ti,
    'Entrada / reposição de estoque',
    now()
  )
  RETURNING id INTO v_movimentacao_id;

  RETURN v_movimentacao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_entrada(text, int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_entrada(text, int, int) TO authenticated;

-- 3.3 Editar Item do Estoque (registra o antes/depois automaticamente em movimentacoes)
CREATE OR REPLACE FUNCTION public.editar_item(
  p_item_id uuid,
  p_nome text,
  p_quantidade int,
  p_estoque_minimo int,
  p_motivo text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_nome_limpo text;
  v_qtd_nova int4;
  v_min_novo int4;
  v_nome_antigo text;
  v_qtd_antiga int4;
  v_min_antigo int4;
  v_usuario_ti text;
  v_partes text[] := ARRAY[]::text[];
  v_detalhes text;
  v_movimentacao_id bigint;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Item inválido para edição.';
  END IF;

  v_nome_limpo := trim(coalesce(p_nome, ''));
  IF v_nome_limpo = '' THEN
    RAISE EXCEPTION 'Informe o nome do equipamento ou material.';
  END IF;

  IF p_quantidade IS NULL OR p_quantidade < 0 THEN
    RAISE EXCEPTION 'O saldo em estoque não pode ser negativo.';
  END IF;

  v_qtd_nova := p_quantidade;
  v_min_novo := greatest(coalesce(p_estoque_minimo, 0), 0);

  SELECT nome, quantidade, estoque_minimo
    INTO v_nome_antigo, v_qtd_antiga, v_min_antigo
    FROM public.itens
   WHERE id = p_item_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Equipamento não encontrado no estoque.';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.itens
     WHERE id <> p_item_id
       AND lower(trim(nome)) = lower(v_nome_limpo)
  ) THEN
    RAISE EXCEPTION 'Já existe outro equipamento cadastrado com o nome "%".', v_nome_limpo;
  END IF;

  IF v_nome_antigo = v_nome_limpo
     AND v_qtd_antiga = v_qtd_nova
     AND v_min_antigo = v_min_novo THEN
    RAISE EXCEPTION 'Nenhuma alteração foi feita nos dados do item.';
  END IF;

  IF v_nome_antigo <> v_nome_limpo THEN
    v_partes := array_append(v_partes, format('Nome: "%s" → "%s"', v_nome_antigo, v_nome_limpo));
  END IF;

  IF v_qtd_antiga <> v_qtd_nova THEN
    v_partes := array_append(v_partes, format('Saldo: %s → %s un.', v_qtd_antiga, v_qtd_nova));
  END IF;

  IF v_min_antigo <> v_min_novo THEN
    v_partes := array_append(v_partes, format('Mínimo: %s → %s un.', v_min_antigo, v_min_novo));
  END IF;

  v_detalhes := array_to_string(v_partes, ' | ');
  IF nullif(trim(coalesce(p_motivo, '')), '') IS NOT NULL THEN
    v_detalhes := v_detalhes || ' — Obs: ' || trim(p_motivo);
  END IF;

  UPDATE public.itens
     SET nome = v_nome_limpo,
         quantidade = v_qtd_nova,
         estoque_minimo = v_min_novo,
         atualizado_em = now()
   WHERE id = p_item_id;

  SELECT CASE
           WHEN coalesce(trim(ua.nome), '') <> '' THEN trim(ua.nome) || ' (' || ua.email || ')'
           ELSE ua.email
         END
    INTO v_usuario_ti
    FROM public.usuarios_autorizados ua
   WHERE lower(trim(ua.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
   LIMIT 1;

  v_usuario_ti := coalesce(v_usuario_ti, auth.jwt() ->> 'email');

  INSERT INTO public.movimentacoes (
    tipo,
    item_id,
    item_nome,
    quantidade,
    secretaria,
    recebedor,
    usuario_ti,
    observacao,
    criado_em
  )
  VALUES (
    'EDICAO',
    p_item_id,
    v_nome_limpo,
    v_qtd_nova,
    'Almoxarifado TI',
    NULL,
    v_usuario_ti,
    v_detalhes,
    now()
  )
  RETURNING id INTO v_movimentacao_id;

  RETURN v_movimentacao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.editar_item(uuid, text, int, int, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.editar_item(uuid, text, int, int, text) TO authenticated;

-- 3.4 Excluir Item do Estoque (preserva histórico anterior e registra a exclusão)
CREATE OR REPLACE FUNCTION public.excluir_item(
  p_item_id uuid,
  p_motivo text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_nome text;
  v_qtd int4;
  v_usuario_ti text;
  v_detalhes text;
  v_movimentacao_id bigint;
BEGIN
  IF NOT private.usuario_ti_autorizado() THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado na equipe de TI.';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Item inválido para exclusão.';
  END IF;

  SELECT nome, quantidade
    INTO v_nome, v_qtd
    FROM public.itens
   WHERE id = p_item_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Equipamento não encontrado no estoque.';
  END IF;

  v_detalhes := format('Item excluído do catálogo (saldo no momento: %s un.)', v_qtd);
  IF nullif(trim(coalesce(p_motivo, '')), '') IS NOT NULL THEN
    v_detalhes := v_detalhes || ' — Motivo: ' || trim(p_motivo);
  END IF;

  SELECT CASE
           WHEN coalesce(trim(ua.nome), '') <> '' THEN trim(ua.nome) || ' (' || ua.email || ')'
           ELSE ua.email
         END
    INTO v_usuario_ti
    FROM public.usuarios_autorizados ua
   WHERE lower(trim(ua.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
   LIMIT 1;

  v_usuario_ti := coalesce(v_usuario_ti, auth.jwt() ->> 'email');

  DELETE FROM public.itens
   WHERE id = p_item_id;

  INSERT INTO public.movimentacoes (
    tipo,
    item_id,
    item_nome,
    quantidade,
    secretaria,
    recebedor,
    usuario_ti,
    observacao,
    criado_em
  )
  VALUES (
    'EXCLUSAO',
    NULL,
    v_nome,
    v_qtd,
    'Almoxarifado TI',
    NULL,
    v_usuario_ti,
    v_detalhes,
    now()
  )
  RETURNING id INTO v_movimentacao_id;

  RETURN v_movimentacao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_item(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_item(uuid, text) TO authenticated;

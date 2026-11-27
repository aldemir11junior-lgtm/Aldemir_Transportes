-- ─────────────────────────────────────────────────────────────────────────
-- CADA USUÁRIO VÊ SÓ OS PRÓPRIOS LANÇAMENTOS (viagens e abastecimentos)
-- ─────────────────────────────────────────────────────────────────────────
-- Regras:
--   • Perfil "operacional": vê, edita e exporta só as viagens e os
--     abastecimentos que ELE lançou.
--   • Perfil "gerente": continua vendo e editando tudo.
--   • Manutenção (peças, mão de obra, pneus) continua compartilhada.
--   • Cadastros (motoristas, cavalos, carretas) continuam compartilhados.
--
-- Quem lançou é gravado pelo PRÓPRIO BANCO (coluna criado_por_id), a partir
-- da sessão de login. Não dá para lançar "em nome" de outra pessoa nem trocar
-- o autor depois.
--
-- Lançamentos antigos sem autor (criado_por_id vazio, ex.: os feitos pelo
-- app Streamlit) só aparecem para o gerente.
--
-- Rode DEPOIS de sql/rls_policies.sql e sql/manutencao.sql.
-- Como rodar: Supabase → SQL Editor → New query → colar tudo → Run.
-- Pode rodar mais de uma vez. Não apaga nem altera nenhum lançamento.
--
-- PARA DESFAZER (todos voltam a ver tudo): rode de novo o sql/rls_policies.sql.
-- ─────────────────────────────────────────────────────────────────────────

-- ─── 1. Autor gravado pelo banco ─────────────────────────────────────────
-- No lançamento: autor = usuário logado. Na edição: o autor não muda.
-- Só age nas chamadas que vêm do app (no SQL Editor nada muda).
CREATE OR REPLACE FUNCTION public.definir_criado_por() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF session_user IN ('authenticator', 'anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.criado_por_id := public.sessao_usuario_id();
    ELSE
      NEW.criado_por_id := OLD.criado_por_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['viagens', 'abastecimentos', 'manutencao_pecas', 'manutencao_servicos', 'pneus', 'pneus_movimentacoes'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_definir_criado_por ON %I', t);
    EXECUTE format('CREATE TRIGGER trg_definir_criado_por BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION public.definir_criado_por()', t);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS viagens_criado_por_idx ON viagens (criado_por_id);
CREATE INDEX IF NOT EXISTS abastecimentos_criado_por_idx ON abastecimentos (criado_por_id);

-- ─── 2. Quem vê o quê (viagens e abastecimentos) ─────────────────────────
-- As regras de APAGAR continuam as do rls_policies.sql (só o gerente).
DO $$
DECLARE
  t text;
  dono text := '(SELECT public.sessao_usuario_id()) IS NOT NULL AND ((SELECT public.sessao_perfil()) = ''gerente'' OR criado_por_id = (SELECT public.sessao_usuario_id()))';
BEGIN
  FOREACH t IN ARRAY ARRAY['viagens', 'abastecimentos'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "sessao_select" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "sessao_insert" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "sessao_update" ON %I', t);
    EXECUTE format('CREATE POLICY "sessao_select" ON %I FOR SELECT TO anon, authenticated USING (%s)', t, dono);
    EXECUTE format('CREATE POLICY "sessao_insert" ON %I FOR INSERT TO anon, authenticated WITH CHECK (%s)', t, dono);
    EXECUTE format('CREATE POLICY "sessao_update" ON %I FOR UPDATE TO anon, authenticated USING (%s) WITH CHECK (%s)', t, dono, dono);
  END LOOP;
END $$;

-- ─── 3. KM certo mesmo vendo só os próprios abastecimentos ───────────────
-- O "KM rodado" de um abastecimento depende do abastecimento ANTERIOR do
-- mesmo cavalo, que pode ter sido lançado por outra pessoa. Estas funções
-- fazem a conta com todos os abastecimentos, mas devolvem só números (nunca
-- os lançamentos dos outros).

-- KM rodado de cada abastecimento que o usuário pode ver.
CREATE OR REPLACE FUNCTION public.km_rodado_abastecimentos_app()
RETURNS TABLE (id bigint, km_rodado numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT x.id::bigint, x.km::numeric
  FROM (
    SELECT a.id, a.criado_por_id,
           a.hodometro - lag(a.hodometro) OVER (PARTITION BY a.veiculo_id ORDER BY a.data, a.id) AS km
    FROM abastecimentos a
    WHERE a.excluido_em IS NULL
  ) x
  WHERE public.sessao_usuario_id() IS NOT NULL
    AND (public.sessao_perfil() = 'gerente' OR x.criado_por_id = public.sessao_usuario_id())
$$;

-- Maior hodômetro registrado de cada cavalo (usado pela Manutenção).
CREATE OR REPLACE FUNCTION public.km_atual_veiculos_app()
RETURNS TABLE (veiculo_id bigint, km numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT a.veiculo_id::bigint, max(a.hodometro)::numeric
  FROM abastecimentos a
  WHERE a.excluido_em IS NULL AND public.sessao_usuario_id() IS NOT NULL
  GROUP BY a.veiculo_id
$$;

REVOKE EXECUTE ON FUNCTION public.km_rodado_abastecimentos_app(), public.km_atual_veiculos_app() FROM public;
GRANT EXECUTE ON FUNCTION public.km_rodado_abastecimentos_app(), public.km_atual_veiculos_app() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

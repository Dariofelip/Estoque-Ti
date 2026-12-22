'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  AbaAtiva,
  DadosComprovante,
  ItemEstoque,
  Movimentacao,
  UsuarioAutorizado,
} from '@/types/estoque';
import LoginScreen from '@/components/LoginScreen';
import RestrictedScreen from '@/components/RestrictedScreen';
import Header from '@/components/Header';
import BottomNav from '@/components/BottomNav';
import SaidaRapidaTab from '@/components/SaidaRapidaTab';
import EstoqueTab from '@/components/EstoqueTab';
import HistoricoTab from '@/components/HistoricoTab';
import ReceiptModal from '@/components/ReceiptModal';
import EquipeTiModal from '@/components/EquipeTiModal';

export default function HomePage() {
  const [carregandoAuth, setCarregandoAuth] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [usuarioAutorizado, setUsuarioAutorizado] =
    useState<UsuarioAutorizado | null>(null);
  const [autorizado, setAutorizado] = useState<boolean | null>(null);

  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>('saida');
  const [itens, setItens] = useState<ItemEstoque[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [atualizandoDados, setAtualizandoDados] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [comprovanteAtivo, setComprovanteAtivo] =
    useState<DadosComprovante | null>(null);
  const [modalEquipeAberto, setModalEquipeAberto] = useState(false);

  const carregarDadosSistema = useCallback(async () => {
    setAtualizandoDados(true);
    setErroCarregamento(null);

    try {
      const [resItens, resMov] = await Promise.all([
        supabase
          .from('itens')
          .select('id, nome, quantidade, estoque_minimo, atualizado_em')
          .order('nome', { ascending: true }),
        supabase
          .from('movimentacoes')
          .select(
            'id, tipo, item_id, item_nome, quantidade, quantidade_devolvida, secretaria, recebedor, usuario_ti, observacao, previsao_devolucao, devolvido_em, movimentacao_origem_id, condicao_devolucao, retornou_estoque, lote_id, criado_em'
          )
          .order('criado_em', { ascending: false })
          .limit(200),
      ]);

      if (resItens.error) throw new Error(resItens.error.message);
      if (resMov.error) throw new Error(resMov.error.message);

      setItens((resItens.data as ItemEstoque[]) ?? []);
      setMovimentacoes((resMov.data as Movimentacao[]) ?? []);
    } catch (err) {
      setErroCarregamento(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados do estoque.'
      );
    } finally {
      setAtualizandoDados(false);
    }
  }, []);

  const verificarAutorizacao = useCallback(
    async (sessaoAtual: Session | null) => {
      if (!sessaoAtual?.user?.email) {
        setUsuarioAutorizado(null);
        setAutorizado(null);
        setCarregandoAuth(false);
        return;
      }

      setCarregandoAuth(true);
      const emailUsuario = sessaoAtual.user.email.trim();

      try {
        const { data, error } = await supabase
          .from('usuarios_autorizados')
          .select('email, nome, perfil, criado_em')
          .ilike('email', emailUsuario)
          .maybeSingle();

        if (error || !data) {
          setUsuarioAutorizado(null);
          setAutorizado(false);
        } else {
          setUsuarioAutorizado(data as UsuarioAutorizado);
          setAutorizado(true);
          await carregarDadosSistema();
        }
      } catch {
        setUsuarioAutorizado(null);
        setAutorizado(false);
      } finally {
        setCarregandoAuth(false);
      }
    },
    [carregarDadosSistema]
  );

  useEffect(() => {
    let ativo = true;

    supabase.auth.getSession().then(({ data: { session: sessaoInicial } }) => {
      if (!ativo) return;
      setSession(sessaoInicial);
      verificarAutorizacao(sessaoInicial);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, novaSessao) => {
      if (!ativo) return;
      setSession(novaSessao);
      if (!novaSessao) {
        setUsuarioAutorizado(null);
        setAutorizado(null);
        setItens([]);
        setMovimentacoes([]);
        setCarregandoAuth(false);
      } else {
        verificarAutorizacao(novaSessao);
      }
    });

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, [verificarAutorizacao]);

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUsuarioAutorizado(null);
    setAutorizado(null);
    setComprovanteAtivo(null);
    setModalEquipeAberto(false);
  }, []);

  const emailLogado = session?.user?.email ?? '';
  const isAdmin = usuarioAutorizado?.perfil === 'ADMIN';

  const nomeTecnico = useMemo(() => {
    if (usuarioAutorizado?.nome?.trim()) {
      return usuarioAutorizado.nome.trim();
    }
    const meta = session?.user?.user_metadata;
    const nomeGoogle =
      (typeof meta?.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta?.name === 'string' && meta.name.trim()) ||
      '';
    if (nomeGoogle) return nomeGoogle;
    return emailLogado.split('@')[0] || 'Técnico TI';
  }, [usuarioAutorizado, session, emailLogado]);

  const avatarUrl = useMemo(() => {
    const meta = session?.user?.user_metadata;
    if (typeof meta?.avatar_url === 'string') return meta.avatar_url;
    if (typeof meta?.picture === 'string') return meta.picture;
    return null;
  }, [session]);

  const usuarioTiFormatado = useMemo(() => {
    if (nomeTecnico && emailLogado && nomeTecnico !== emailLogado) {
      return `${nomeTecnico} (${emailLogado})`;
    }
    return emailLogado || nomeTecnico;
  }, [nomeTecnico, emailLogado]);

  const alertasEstoqueCount = useMemo(
    () => itens.filter((item) => item.quantidade <= item.estoque_minimo).length,
    [itens]
  );

  const handleSaidaRegistrada = useCallback(
    async (comprovante: DadosComprovante) => {
      setComprovanteAtivo(comprovante);
      await carregarDadosSistema();
    },
    [carregarDadosSistema]
  );

  // 1. Tela de Carregamento Inicial
  if (carregandoAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <p className="text-sm font-medium text-slate-600">
          Verificando credenciais da TI...
        </p>
      </div>
    );
  }

  // 2. Tela de Login Google OAuth
  if (!session) {
    return <LoginScreen />;
  }

  // 3. Tela de Trava de Equipe (Usuário Autenticado porém Não Autorizado)
  if (autorizado === false) {
    return (
      <RestrictedScreen
        email={emailLogado}
        onSignOut={handleSignOut}
        onRetryCheck={() => verificarAutorizacao(session)}
      />
    );
  }

  // 4. Painel Principal Autorizado (Mobile-First)
  return (
    <>
      <div className="min-h-screen flex flex-col bg-slate-50 no-print">
        <Header
          nomeTecnico={nomeTecnico}
          emailTecnico={emailLogado}
          avatarUrl={avatarUrl}
          isAdmin={isAdmin}
          abaAtiva={abaAtiva}
          onChangeAba={setAbaAtiva}
          alertasEstoqueCount={alertasEstoqueCount}
          atualizando={atualizandoDados}
          onRefresh={carregarDadosSistema}
          onOpenEquipe={() => setModalEquipeAberto(true)}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 w-full max-w-2xl md:max-w-6xl mx-auto px-4 md:px-6 lg:px-8 pt-4 md:pt-7 pb-24 md:pb-10">
          {erroCarregamento && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Falha ao sincronizar com o banco</p>
                <p className="mt-0.5">{erroCarregamento}</p>
              </div>
            </div>
          )}

          {abaAtiva === 'saida' && (
            <SaidaRapidaTab
              itens={itens}
              movimentacoesRecentes={movimentacoes}
              usuarioTiFormatado={usuarioTiFormatado}
              onSaidaRegistrada={handleSaidaRegistrada}
              onIrParaEstoque={() => setAbaAtiva('estoque')}
              onIrParaHistorico={() => setAbaAtiva('historico')}
              onAbrirComprovante={(comp) => setComprovanteAtivo(comp)}
            />
          )}

          {abaAtiva === 'estoque' && (
            <EstoqueTab
              itens={itens}
              movimentacoes={movimentacoes}
              onEstoqueAtualizado={carregarDadosSistema}
            />
          )}

          {abaAtiva === 'historico' && (
            <HistoricoTab
              movimentacoes={movimentacoes}
              usuarioTiFormatado={usuarioTiFormatado}
              onAbrirComprovante={(comp) => setComprovanteAtivo(comp)}
              onDevolucaoRegistrada={handleSaidaRegistrada}
            />
          )}
        </main>

        <BottomNav
          abaAtiva={abaAtiva}
          onChangeAba={setAbaAtiva}
          alertasEstoqueCount={alertasEstoqueCount}
        />
      </div>

      {/* Modal de Comprovante Digital / Impressão */}
      <ReceiptModal
        comprovante={comprovanteAtivo}
        onClose={() => setComprovanteAtivo(null)}
      />

      {/* Modal de Gestão da Equipe TI (exclusivo para ADMIN) */}
      {isAdmin ? (
        <EquipeTiModal
          aberto={modalEquipeAberto}
          emailLogado={emailLogado}
          onClose={() => setModalEquipeAberto(false)}
          onUsuarioAtualizado={() => verificarAutorizacao(session)}
        />
      ) : null}
    </>
  );
}

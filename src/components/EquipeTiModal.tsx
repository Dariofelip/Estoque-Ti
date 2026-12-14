'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Users,
  UserPlus,
  ShieldCheck,
  Wrench,
  Pencil,
  Trash2,
  Check,
  Loader2,
  AlertCircle,
  ListPlus,
  Search,
  Lock,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PerfilUsuario, UsuarioAutorizado } from '@/types/estoque';

interface EquipeTiModalProps {
  aberto: boolean;
  emailLogado: string;
  onClose: () => void;
  onUsuarioAtualizado: () => Promise<void>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseLinhaLote(linha: string): { email: string; nome: string | null } | null {
  const limpa = linha.trim();
  if (!limpa) return null;

  // Aceita formatos como:
  // "email@gmail.com"
  // "João Silva - email@gmail.com"
  // "email@gmail.com - João Silva"
  // "João Silva, email@gmail.com"
  // "João Silva <email@gmail.com>"
  const matchAngle = limpa.match(/^(.+?)<([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+)>\s*$/);
  if (matchAngle) {
    return {
      nome: matchAngle[1].trim().replace(/^[-,;]+|[-,;]+$/g, '').trim() || null,
      email: matchAngle[2].trim().toLowerCase(),
    };
  }

  const partes = limpa.split(/\s+-\s+|;|,|\t/).map((p) => p.trim()).filter(Boolean);
  if (partes.length === 1) {
    const unico = partes[0].toLowerCase();
    return EMAIL_REGEX.test(unico) ? { email: unico, nome: null } : null;
  }

  const idxEmail = partes.findIndex((p) => EMAIL_REGEX.test(p.toLowerCase()));
  if (idxEmail === -1) return null;

  const email = partes[idxEmail].toLowerCase();
  const nome = partes
    .filter((_, idx) => idx !== idxEmail)
    .join(' ')
    .trim();

  return { email, nome: nome || null };
}

export default function EquipeTiModal({
  aberto,
  emailLogado,
  onClose,
  onUsuarioAtualizado,
}: EquipeTiModalProps) {
  const [membros, setMembros] = useState<UsuarioAutorizado[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [salvandoNovo, setSalvandoNovo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  // Modo cadastro: individual ou lote
  const [modoLote, setModoLote] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [novoPerfil, setNovoPerfil] = useState<PerfilUsuario>('TECNICO');
  const [textoLote, setTextoLote] = useState('');

  // Busca na lista
  const [busca, setBusca] = useState('');

  // Edição inline de um membro existente
  const [emailEmEdicao, setEmailEmEdicao] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPerfil, setEditPerfil] = useState<PerfilUsuario>('TECNICO');
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Confirmação inline de exclusão
  const [emailConfirmandoExclusao, setEmailConfirmandoExclusao] = useState<string | null>(null);
  const [excluindoEmail, setExcluindoEmail] = useState<string | null>(null);

  const emailLogadoNorm = emailLogado.trim().toLowerCase();

  const carregarEquipe = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const { data, error } = await supabase
        .from('usuarios_autorizados')
        .select('email, nome, perfil, criado_em')
        .order('perfil', { ascending: true })
        .order('nome', { ascending: true });

      if (error) throw new Error(error.message);
      setMembros((data as UsuarioAutorizado[]) ?? []);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os usuários autorizados.'
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (aberto) {
      setErro(null);
      setSucesso(null);
      setEmailEmEdicao(null);
      setEmailConfirmandoExclusao(null);
      setBusca('');
      carregarEquipe();
    }
  }, [aberto, carregarEquipe]);

  const membrosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return membros;
    return membros.filter(
      (m) =>
        m.email.toLowerCase().includes(termo) ||
        (m.nome ?? '').toLowerCase().includes(termo)
    );
  }, [membros, busca]);

  const totalAdmins = useMemo(
    () => membros.filter((m) => m.perfil === 'ADMIN').length,
    [membros]
  );

  if (!aberto) return null;

  const handleCadastrarIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setSucesso(null);

    const emailLimpo = novoEmail.trim().toLowerCase();
    const nomeLimpo = novoNome.trim();

    if (!emailLimpo || !EMAIL_REGEX.test(emailLimpo)) {
      setErro('Informe um endereço de e-mail válido (ex: usuario@gmail.com).');
      return;
    }

    if (membros.some((m) => m.email.trim().toLowerCase() === emailLimpo)) {
      setErro('Este e-mail já está cadastrado na equipe. Use o botão Editar na lista abaixo.');
      return;
    }

    setSalvandoNovo(true);
    try {
      const { error } = await supabase.from('usuarios_autorizados').insert({
        email: emailLimpo,
        nome: nomeLimpo || null,
        perfil: novoPerfil,
      });

      if (error) throw new Error(error.message);

      setNovoNome('');
      setNovoEmail('');
      setNovoPerfil('TECNICO');
      setSucesso(`Acesso liberado para ${nomeLimpo || emailLimpo}!`);
      await carregarEquipe();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao cadastrar usuário.');
    } finally {
      setSalvandoNovo(false);
    }
  };

  const handleCadastrarLote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setSucesso(null);

    const linhas = textoLote
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (linhas.length === 0) {
      setErro('Cole pelo menos um e-mail (um por linha).');
      return;
    }

    const registrosMap = new Map<string, { email: string; nome: string | null; perfil: PerfilUsuario }>();
    const linhasInvalidas: string[] = [];

    for (const linha of linhas) {
      const parsed = parseLinhaLote(linha);
      if (!parsed) {
        linhasInvalidas.push(linha);
      } else {
        // Não sobrescreve o próprio perfil de ADMIN caso o admin cole o próprio e-mail na lista
        const perfilFinal: PerfilUsuario =
          parsed.email === emailLogadoNorm ? 'ADMIN' : novoPerfil;
        registrosMap.set(parsed.email, {
          email: parsed.email,
          nome: parsed.nome,
          perfil: perfilFinal,
        });
      }
    }

    if (linhasInvalidas.length > 0) {
      setErro(
        `Linha(s) com formato inválido: "${linhasInvalidas[0]}". Use "Nome - email@gmail.com" ou apenas "email@gmail.com".`
      );
      return;
    }

    const registros = Array.from(registrosMap.values());
    setSalvandoNovo(true);

    try {
      const { error } = await supabase
        .from('usuarios_autorizados')
        .upsert(registros, { onConflict: 'email' });

      if (error) throw new Error(error.message);

      setTextoLote('');
      setModoLote(false);
      setSucesso(`${registros.length} usuário(s) cadastrado(s)/atualizado(s) com sucesso!`);
      await carregarEquipe();
      await onUsuarioAtualizado();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao cadastrar lista de usuários.');
    } finally {
      setSalvandoNovo(false);
    }
  };

  const iniciarEdicao = (membro: UsuarioAutorizado) => {
    setErro(null);
    setSucesso(null);
    setEmailConfirmandoExclusao(null);
    setEmailEmEdicao(membro.email);
    setEditNome(membro.nome ?? '');
    setEditEmail(membro.email);
    setEditPerfil(membro.perfil);
  };

  const cancelarEdicao = () => {
    setEmailEmEdicao(null);
    setErro(null);
  };

  const salvarEdicao = async (emailOriginal: string) => {
    setErro(null);
    setSucesso(null);

    const ehProprioUsuario = emailOriginal.trim().toLowerCase() === emailLogadoNorm;
    const novoEmailLimpo = ehProprioUsuario
      ? emailOriginal.trim().toLowerCase()
      : editEmail.trim().toLowerCase();
    const novoNomeLimpo = editNome.trim();
    const novoPerfilFinal: PerfilUsuario = ehProprioUsuario ? 'ADMIN' : editPerfil;

    if (!novoEmailLimpo || !EMAIL_REGEX.test(novoEmailLimpo)) {
      setErro('Informe um e-mail válido na edição.');
      return;
    }

    if (
      novoEmailLimpo !== emailOriginal.trim().toLowerCase() &&
      membros.some((m) => m.email.trim().toLowerCase() === novoEmailLimpo)
    ) {
      setErro('Já existe outro membro cadastrado com este novo e-mail.');
      return;
    }

    setSalvandoEdicao(true);
    try {
      const { error } = await supabase
        .from('usuarios_autorizados')
        .update({
          email: novoEmailLimpo,
          nome: novoNomeLimpo || null,
          perfil: novoPerfilFinal,
        })
        .eq('email', emailOriginal);

      if (error) throw new Error(error.message);

      setEmailEmEdicao(null);
      setSucesso('Cadastro atualizado com sucesso!');
      await carregarEquipe();
      if (ehProprioUsuario) {
        await onUsuarioAtualizado();
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao atualizar cadastro.');
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const confirmarExclusao = async (emailAlvo: string) => {
    setErro(null);
    setSucesso(null);
    setExcluindoEmail(emailAlvo);

    try {
      const { error } = await supabase
        .from('usuarios_autorizados')
        .delete()
        .eq('email', emailAlvo);

      if (error) throw new Error(error.message);

      setEmailConfirmandoExclusao(null);
      setSucesso(`Acesso de ${emailAlvo} removido.`);
      await carregarEquipe();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao remover usuário.');
    } finally {
      setExcluindoEmail(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Gestão da Equipe TI
              </h3>
              <p className="text-xs text-slate-500">
                {membros.length} autorizado(s) • {totalAdmins} admin(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {erro ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          ) : null}

          {sucesso ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2 text-xs text-emerald-800">
              <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{sucesso}</span>
            </div>
          ) : null}

          {/* Bloco de Novo Cadastro */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-blue-600" />
                {modoLote ? 'Cadastrar Vários em Lote' : 'Novo Membro da Equipe'}
              </span>

              <button
                type="button"
                onClick={() => {
                  setModoLote((v) => !v);
                  setErro(null);
                  setSucesso(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg transition"
              >
                <ListPlus className="w-3.5 h-3.5" />
                <span>{modoLote ? 'Cadastro individual' : 'Colar vários'}</span>
              </button>
            </div>

            {modoLote ? (
              <form onSubmit={handleCadastrarLote} className="space-y-3">
                <div>
                  <textarea
                    rows={4}
                    value={textoLote}
                    onChange={(e) => setTextoLote(e.target.value)}
                    placeholder={
                      'Um por linha. Exemplos:\ncarlos.ti@gmail.com\nMaria Souza - maria.ti@gmail.com'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNovoPerfil('TECNICO')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        novoPerfil === 'TECNICO'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Técnico TI
                    </button>
                    <button
                      type="button"
                      onClick={() => setNovoPerfil('ADMIN')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        novoPerfil === 'ADMIN'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Admin
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={salvandoNovo}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold px-4 py-2 text-xs shadow-sm transition disabled:opacity-60"
                  >
                    {salvandoNovo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>Autorizar Lista</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCadastrarIndividual} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nome
                    </label>
                    <input
                      type="text"
                      value={novoNome}
                      onChange={(e) => setNovoNome(e.target.value)}
                      placeholder="Ex: Carlos TI"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      E-mail Google *
                    </label>
                    <input
                      type="email"
                      value={novoEmail}
                      onChange={(e) => setNovoEmail(e.target.value)}
                      placeholder="usuario@gmail.com"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNovoPerfil('TECNICO')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        novoPerfil === 'TECNICO'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <Wrench className="w-3 h-3" />
                      <span>Técnico TI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNovoPerfil('ADMIN')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        novoPerfil === 'ADMIN'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Administrador</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={salvandoNovo}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold px-4 py-2 text-xs shadow-sm transition disabled:opacity-60"
                  >
                    {salvandoNovo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>Autorizar Acesso</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Lista de Membros Cadastrados */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Pessoas Cadastradas ({membros.length})
              </h4>

              {membros.length >= 4 ? (
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Filtrar nome/e-mail..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500"
                  />
                </div>
              ) : null}
            </div>

            {carregando ? (
              <div className="py-8 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
                <span className="text-xs">Carregando equipe...</span>
              </div>
            ) : membrosFiltrados.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Nenhum usuário encontrado para o filtro informado.
              </div>
            ) : (
              <div className="space-y-2">
                {membrosFiltrados.map((membro) => {
                  const ehVoce = membro.email.trim().toLowerCase() === emailLogadoNorm;
                  const estaEditando = emailEmEdicao === membro.email;
                  const confirmandoDelete = emailConfirmandoExclusao === membro.email;

                  if (estaEditando) {
                    return (
                      <div
                        key={membro.email}
                        className="rounded-xl border-2 border-blue-300 bg-blue-50/40 p-3.5 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Nome
                            </label>
                            <input
                              type="text"
                              value={editNome}
                              onChange={(e) => setEditNome(e.target.value)}
                              placeholder="Nome do membro"
                              autoFocus
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              E-mail Google
                            </label>
                            <input
                              type="email"
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              disabled={ehVoce}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {ehVoce ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Lock className="w-3 h-3" />
                              Seu e-mail e perfil Admin ficam protegidos nesta sessão
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditPerfil('TECNICO')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                                  editPerfil === 'TECNICO'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-300'
                                }`}
                              >
                                Técnico TI
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditPerfil('ADMIN')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                                  editPerfil === 'ADMIN'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-slate-600 border-slate-300'
                                }`}
                              >
                                Administrador
                              </button>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 ml-auto">
                            <button
                              type="button"
                              onClick={cancelarEdicao}
                              disabled={salvandoEdicao}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => salvarEdicao(membro.email)}
                              disabled={salvandoEdicao}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              {salvandoEdicao ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Salvar</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={membro.email}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex items-center justify-between gap-3 hover:border-slate-300 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {membro.nome || membro.email.split('@')[0]}
                          </span>

                          {membro.perfil === 'ADMIN' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                              <ShieldCheck className="w-3 h-3" />
                              ADMIN
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                              TÉCNICO
                            </span>
                          )}

                          {ehVoce ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                              Você
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {membro.email}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {confirmandoDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEmailConfirmandoExclusao(null)}
                              disabled={excluindoEmail === membro.email}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => confirmarExclusao(membro.email)}
                              disabled={excluindoEmail === membro.email}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              {excluindoEmail === membro.email ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : null}
                              <span>Remover</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => iniciarEdicao(membro)}
                              title="Editar cadastro"
                              aria-label={`Editar ${membro.nome || membro.email}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {!ehVoce ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEmailEmEdicao(null);
                                  setEmailConfirmandoExclusao(membro.email);
                                }}
                                title="Remover acesso"
                                aria-label={`Remover ${membro.nome || membro.email}`}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500">
            Somente administradores veem e gerenciam esta lista.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-4 py-2 text-xs transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

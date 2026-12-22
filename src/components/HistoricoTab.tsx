'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Pencil,
  Trash2,
  Building2,
  User,
  ShieldCheck,
  FileText,
  Receipt,
  History,
  CalendarClock,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { DadosComprovante, Movimentacao, TipoMovimentacao } from '@/types/estoque';
import DevolucaoModal from './DevolucaoModal';

type FiltroTipo =
  | 'TODAS'
  | 'EMPRESTADOS'
  | 'SAIDA'
  | 'DEVOLUCOES'
  | 'ENTRADA'
  | 'EDICOES';

interface HistoricoTabProps {
  movimentacoes: Movimentacao[];
  usuarioTiFormatado: string;
  onAbrirComprovante: (comprovante: DadosComprovante) => void;
  onDevolucaoRegistrada: (comprovante: DadosComprovante) => Promise<void>;
}

function formatarDataHora(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatarDataIsoCurta(dataIso?: string | null): string | null {
  if (!dataIso) return null;
  const partes = dataIso.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return dataIso;
}

function obterHojeIsoLocal(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function obterMetaTipo(tipo: TipoMovimentacao) {
  switch (tipo) {
    case 'SAIDA':
      return {
        label: 'SAÍDA',
        badgeClass: 'bg-blue-100 text-blue-800',
        qtdClass: 'text-blue-700',
        Icon: ArrowUpRight,
      };
    case 'EMPRESTIMO':
      return {
        label: 'EMPRÉSTIMO',
        badgeClass: 'bg-violet-100 text-violet-800',
        qtdClass: 'text-violet-700',
        Icon: CalendarClock,
      };
    case 'DEVOLUCAO':
      return {
        label: 'DEVOLUÇÃO',
        badgeClass: 'bg-teal-100 text-teal-800',
        qtdClass: 'text-teal-700',
        Icon: RotateCcw,
      };
    case 'ENTRADA':
      return {
        label: 'ENTRADA',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        qtdClass: 'text-emerald-700',
        Icon: ArrowDownLeft,
      };
    case 'EDICAO':
      return {
        label: 'EDIÇÃO',
        badgeClass: 'bg-amber-100 text-amber-800',
        qtdClass: 'text-amber-700',
        Icon: Pencil,
      };
    case 'EXCLUSAO':
      return {
        label: 'EXCLUSÃO',
        badgeClass: 'bg-rose-100 text-rose-800',
        qtdClass: 'text-rose-700',
        Icon: Trash2,
      };
  }
}

function formatarQuantidadeMov(mov: Movimentacao): string {
  if (mov.tipo === 'SAIDA' || mov.tipo === 'EMPRESTIMO') {
    return `-${mov.quantidade} un.`;
  }
  if (mov.tipo === 'DEVOLUCAO') {
    return mov.retornou_estoque === false
      ? `${mov.quantidade} un. (avaria)`
      : `+${mov.quantidade} un.`;
  }
  if (mov.tipo === 'ENTRADA') return `+${mov.quantidade} un.`;
  if (mov.tipo === 'EDICAO') return `Saldo: ${mov.quantidade} un.`;
  return `Era: ${mov.quantidade} un.`;
}

export default function HistoricoTab({
  movimentacoes,
  usuarioTiFormatado,
  onAbrirComprovante,
  onDevolucaoRegistrada,
}: HistoricoTabProps) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [busca, setBusca] = useState('');
  const [movParaDevolver, setMovParaDevolver] = useState<Movimentacao | null>(null);

  const hojeIso = useMemo(() => obterHojeIsoLocal(), []);

  const emprestimosPendentesCount = useMemo(
    () =>
      movimentacoes.filter(
        (m) =>
          m.tipo === 'EMPRESTIMO' &&
          m.quantidade - (m.quantidade_devolvida ?? 0) > 0
      ).length,
    [movimentacoes]
  );

  const movimentacoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    const filtradas = movimentacoes.filter((mov) => {
      if (filtroTipo === 'EMPRESTADOS' && mov.tipo !== 'EMPRESTIMO') return false;
      if (filtroTipo === 'SAIDA' && mov.tipo !== 'SAIDA') return false;
      if (filtroTipo === 'DEVOLUCOES' && mov.tipo !== 'DEVOLUCAO') return false;
      if (filtroTipo === 'ENTRADA' && mov.tipo !== 'ENTRADA') return false;
      if (
        filtroTipo === 'EDICOES' &&
        mov.tipo !== 'EDICAO' &&
        mov.tipo !== 'EXCLUSAO'
      ) {
        return false;
      }

      if (!termo) return true;

      const protocoloMatch = `#${mov.id}`.includes(termo) || String(mov.id) === termo;
      const loteMatch = mov.lote_id
        ? `#${mov.lote_id}`.includes(termo) || String(mov.lote_id) === termo
        : false;
      const origemMatch = mov.movimentacao_origem_id
        ? `#${mov.movimentacao_origem_id}`.includes(termo) ||
          String(mov.movimentacao_origem_id) === termo
        : false;
      const itemMatch = mov.item_nome.toLowerCase().includes(termo);
      const secMatch = (mov.secretaria ?? '').toLowerCase().includes(termo);
      const recMatch = (mov.recebedor ?? '').toLowerCase().includes(termo);
      const tiMatch = (mov.usuario_ti ?? '').toLowerCase().includes(termo);
      const obsMatch = (mov.observacao ?? '').toLowerCase().includes(termo);

      return (
        protocoloMatch ||
        loteMatch ||
        origemMatch ||
        itemMatch ||
        secMatch ||
        recMatch ||
        tiMatch ||
        obsMatch
      );
    });

    // Na aba "Emprestados", mostra primeiro os pendentes de devolução no topo
    if (filtroTipo === 'EMPRESTADOS') {
      return [...filtradas].sort((a, b) => {
        const aPend = a.quantidade - (a.quantidade_devolvida ?? 0) > 0 ? 1 : 0;
        const bPend = b.quantidade - (b.quantidade_devolvida ?? 0) > 0 ? 1 : 0;
        if (aPend !== bPend) return bPend - aPend;
        return new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime();
      });
    }

    return filtradas;
  }, [movimentacoes, filtroTipo, busca]);

  const possuiComprovante = (mov: Movimentacao) =>
    mov.tipo === 'SAIDA' || mov.tipo === 'EMPRESTIMO' || mov.tipo === 'DEVOLUCAO';

  const handleAbrirNota = (mov: Movimentacao) => {
    if (!possuiComprovante(mov)) return;

    const tipoComprovante =
      mov.tipo === 'EMPRESTIMO'
        ? 'EMPRESTIMO'
        : mov.tipo === 'DEVOLUCAO'
        ? 'DEVOLUCAO'
        : 'SAIDA';

    if (mov.lote_id && (mov.tipo === 'SAIDA' || mov.tipo === 'EMPRESTIMO')) {
      const irmaosLote = movimentacoes
        .filter((m) => m.lote_id === mov.lote_id && m.tipo === mov.tipo)
        .sort((a, b) => a.id - b.id);

      if (irmaosLote.length > 1) {
        const listaItens = irmaosLote.map((m) => ({
          item_nome: m.item_nome,
          quantidade: m.quantidade,
        }));
        const totalUnid = listaItens.reduce((acc, i) => acc + i.quantidade, 0);

        onAbrirComprovante({
          id: mov.lote_id,
          tipo: tipoComprovante,
          criado_em: irmaosLote[0].criado_em,
          item_nome: `${listaItens.length} itens`,
          quantidade: totalUnid,
          itens: listaItens,
          secretaria: mov.secretaria || 'Não informada',
          recebedor: mov.recebedor || 'Não informado',
          usuario_ti: mov.usuario_ti || 'Equipe de TI',
          observacao: mov.observacao,
          previsao_devolucao: mov.previsao_devolucao,
        });
        return;
      }
    }

    onAbrirComprovante({
      id: mov.id,
      tipo: tipoComprovante,
      criado_em: mov.criado_em,
      item_nome: mov.item_nome,
      quantidade: mov.quantidade,
      itens: [{ item_nome: mov.item_nome, quantidade: mov.quantidade }],
      secretaria: mov.secretaria || 'Não informada',
      recebedor: mov.recebedor || 'Não informado',
      usuario_ti: mov.usuario_ti || 'Equipe de TI',
      observacao: mov.observacao,
      previsao_devolucao: mov.previsao_devolucao,
      movimentacao_origem_id: mov.movimentacao_origem_id,
      condicao_devolucao: mov.condicao_devolucao,
      retornou_estoque: mov.retornou_estoque,
    });
  };

  const renderBadgesStatus = (mov: Movimentacao) => {
    const qtdDev = mov.quantidade_devolvida ?? 0;
    const pendente = mov.quantidade - qtdDev;

    if (mov.tipo === 'EMPRESTIMO') {
      if (pendente <= 0) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            DEVOLVIDO
          </span>
        );
      }

      const atrasado =
        Boolean(mov.previsao_devolucao) && (mov.previsao_devolucao as string) < hojeIso;

      if (atrasado) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
            <AlertTriangle className="w-3 h-3" />
            ATRASADO ({formatarDataIsoCurta(mov.previsao_devolucao)})
          </span>
        );
      }

      if (qtdDev > 0) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
            PARCIAL ({qtdDev}/{mov.quantidade} dev.)
          </span>
        );
      }

      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
          {mov.previsao_devolucao
            ? `Prev: ${formatarDataIsoCurta(mov.previsao_devolucao)}`
            : 'EM ABERTO'}
        </span>
      );
    }

    if (mov.tipo === 'SAIDA' && qtdDev > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
          <RotateCcw className="w-2.5 h-2.5" />
          {pendente <= 0
            ? 'Devolvido'
            : `Dev. parcial (${qtdDev}/${mov.quantidade})`}
        </span>
      );
    }

    if (mov.tipo === 'DEVOLUCAO') {
      const comDefeito = mov.condicao_devolucao === 'COM_DEFEITO';
      return (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            comDefeito
              ? 'bg-red-100 text-red-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {comDefeito ? (
            <>
              <AlertTriangle className="w-3 h-3" />
              Com defeito
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3" />
              Boas condições
            </>
          )}
        </span>
      );
    }

    return null;
  };

  const opcoesFiltro: { id: FiltroTipo; label: string; badge?: number }[] = [
    { id: 'TODAS', label: 'Todas' },
    {
      id: 'EMPRESTADOS',
      label: 'Emprestados',
      badge: emprestimosPendentesCount > 0 ? emprestimosPendentesCount : undefined,
    },
    { id: 'SAIDA', label: 'Saídas' },
    { id: 'DEVOLUCOES', label: 'Devoluções' },
    { id: 'ENTRADA', label: 'Entradas' },
    { id: 'EDICOES', label: 'Edições' },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Filtros e Busca */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 md:p-4 shadow-sm space-y-3 xl:space-y-0 xl:flex xl:items-center xl:justify-between xl:gap-4">
        <div className="flex items-center gap-1 overflow-x-auto bg-slate-100 p-1 rounded-xl no-scrollbar">
          {opcoesFiltro.map((opcao) => {
            const ativo = filtroTipo === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                onClick={() => setFiltroTipo(opcao.id)}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  ativo
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{opcao.label}</span>
                {opcao.badge !== undefined ? (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold inline-flex items-center justify-center">
                    {opcao.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por item, secretaria, recebedor, condição ou #protocolo..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Lista / Tabela de Movimentações */}
      {movimentacoesFiltradas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 md:p-12 text-center shadow-sm">
          <History className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-700">
            Nenhuma movimentação encontrada
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Os empréstimos, devoluções, saídas, entradas e edições aparecerão aqui.
          </p>
        </div>
      ) : (
        <>
          {/* Visão em Cards para Smartphone e Tablet (< lg) */}
          <div className="space-y-2.5 lg:hidden">
            {movimentacoesFiltradas.map((mov) => {
              const temNota = possuiComprovante(mov);
              const permiteDevolver =
                (mov.tipo === 'EMPRESTIMO' || mov.tipo === 'SAIDA') &&
                mov.quantidade - (mov.quantidade_devolvida ?? 0) > 0;
              const isAuditoria = mov.tipo === 'EDICAO' || mov.tipo === 'EXCLUSAO';
              const meta = obterMetaTipo(mov.tipo);
              const IconeTipo = meta.Icon;

              return (
                <div
                  key={mov.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        <IconeTipo className="w-3 h-3" />
                        {meta.label}
                      </span>

                      <span className="text-xs font-mono font-bold text-slate-500">
                        #{String(mov.id).padStart(4, '0')}
                      </span>

                      {mov.lote_id ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Nota #{String(mov.lote_id).padStart(4, '0')}
                        </span>
                      ) : null}

                      {mov.tipo === 'DEVOLUCAO' && mov.movimentacao_origem_id ? (
                        <span className="text-[10px] font-mono font-semibold text-slate-400">
                          (Ref. #{String(mov.movimentacao_origem_id).padStart(4, '0')})
                        </span>
                      ) : null}

                      {renderBadgesStatus(mov)}
                    </div>

                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatarDataHora(mov.criado_em)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-bold text-slate-900">{mov.item_nome}</h3>
                    <span
                      className={`text-sm font-extrabold shrink-0 ${meta.qtdClass}`}
                    >
                      {formatarQuantidadeMov(mov)}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    {mov.tipo === 'SAIDA' ||
                    mov.tipo === 'EMPRESTIMO' ||
                    mov.tipo === 'DEVOLUCAO' ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            <strong>Secretaria:</strong> {mov.secretaria || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            <strong>
                              {mov.tipo === 'DEVOLUCAO' ? 'Devolvido por:' : 'Recebedor:'}
                            </strong>{' '}
                            {mov.recebedor || '—'}
                          </span>
                        </div>
                      </>
                    ) : null}

                    {mov.observacao ? (
                      <div
                        className={`flex items-start gap-1.5 ${
                          isAuditoria || mov.tipo === 'DEVOLUCAO'
                            ? 'rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-2 text-slate-700 font-medium'
                            : ''
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span
                          className={
                            isAuditoria || mov.tipo === 'DEVOLUCAO'
                              ? 'text-slate-700'
                              : 'text-slate-500'
                          }
                        >
                          {mov.observacao}
                        </span>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 pt-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate max-w-full">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">
                          TI: {mov.usuario_ti || 'Não registrado'}
                        </span>
                      </span>

                      <div className="flex items-center gap-1.5 ml-auto">
                        {permiteDevolver ? (
                          <button
                            type="button"
                            onClick={() => setMovParaDevolver(mov)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 active:scale-95 px-2.5 py-1.5 text-[11px] font-bold text-teal-800 transition"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Devolver</span>
                          </button>
                        ) : null}

                        {temNota ? (
                          <button
                            type="button"
                            onClick={() => handleAbrirNota(mov)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-95 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>Ver Nota</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visão em Tabela Completa para Computador (lg >= 1024px) */}
          <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Protocolo</th>
                    <th className="py-3.5 px-4">Data / Hora</th>
                    <th className="py-3.5 px-4">Tipo / Status</th>
                    <th className="py-3.5 px-4">Equipamento</th>
                    <th className="py-3.5 px-4 text-right">Qtd.</th>
                    <th className="py-3.5 px-4">Destino / Detalhes</th>
                    <th className="py-3.5 px-4">Técnico TI</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {movimentacoesFiltradas.map((mov) => {
                    const temNota = possuiComprovante(mov);
                    const permiteDevolver =
                      (mov.tipo === 'EMPRESTIMO' || mov.tipo === 'SAIDA') &&
                      mov.quantidade - (mov.quantidade_devolvida ?? 0) > 0;
                    const isAuditoria =
                      mov.tipo === 'EDICAO' || mov.tipo === 'EXCLUSAO';
                    const meta = obterMetaTipo(mov.tipo);
                    const IconeTipo = meta.Icon;

                    return (
                      <tr key={mov.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-700 block">
                            #{String(mov.id).padStart(4, '0')}
                          </span>
                          {mov.lote_id ? (
                            <span className="text-[10px] font-mono font-semibold text-blue-600 block">
                              Nota #{String(mov.lote_id).padStart(4, '0')}
                            </span>
                          ) : null}
                          {mov.tipo === 'DEVOLUCAO' && mov.movimentacao_origem_id ? (
                            <span className="text-[10px] font-mono text-slate-400 block">
                              Ref. #{String(mov.movimentacao_origem_id).padStart(4, '0')}
                            </span>
                          ) : null}
                        </td>

                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {formatarDataHora(mov.criado_em)}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${meta.badgeClass}`}
                            >
                              <IconeTipo className="w-3 h-3" />
                              {meta.label}
                            </span>
                            {renderBadgesStatus(mov)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 block">
                            {mov.item_nome}
                          </span>
                          {!isAuditoria && mov.observacao ? (
                            <span className="text-[11px] text-slate-500 block mt-0.5 max-w-xs whitespace-normal">
                              Obs: {mov.observacao}
                            </span>
                          ) : null}
                        </td>

                        <td
                          className={`py-3.5 px-4 text-right font-extrabold text-sm whitespace-nowrap ${meta.qtdClass}`}
                        >
                          {formatarQuantidadeMov(mov)}
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          {mov.tipo === 'SAIDA' ||
                          mov.tipo === 'EMPRESTIMO' ||
                          mov.tipo === 'DEVOLUCAO' ? (
                            <div>
                              <span className="font-semibold text-slate-800 block">
                                {mov.secretaria || '—'}
                              </span>
                              <span className="text-[11px] text-slate-500 block">
                                {mov.tipo === 'DEVOLUCAO' ? 'Devolvido por:' : 'Recebedor:'}{' '}
                                {mov.recebedor || '—'}
                              </span>
                            </div>
                          ) : isAuditoria ? (
                            <span className="text-slate-700 font-medium block leading-snug">
                              {mov.observacao || 'Alteração cadastral'}
                            </span>
                          ) : (
                            <span className="text-slate-500">Almoxarifado TI</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 max-w-[160px] truncate">
                          {mov.usuario_ti || 'Não registrado'}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {permiteDevolver ? (
                              <button
                                type="button"
                                onClick={() => setMovParaDevolver(mov)}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 px-2.5 py-1.5 text-xs font-bold text-teal-800 transition"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Devolver</span>
                              </button>
                            ) : null}

                            {temNota ? (
                              <button
                                type="button"
                                onClick={() => handleAbrirNota(mov)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>Nota</span>
                              </button>
                            ) : !permiteDevolver ? (
                              <span className="text-slate-300">—</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <DevolucaoModal
        aberto={movParaDevolver !== null}
        movimentacao={movParaDevolver}
        usuarioTiFormatado={usuarioTiFormatado}
        onClose={() => setMovParaDevolver(null)}
        onDevolucaoRegistrada={onDevolucaoRegistrada}
      />
    </div>
  );
}

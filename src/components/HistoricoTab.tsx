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
} from 'lucide-react';
import { DadosComprovante, Movimentacao, TipoMovimentacao } from '@/types/estoque';

type FiltroTipo = 'TODAS' | 'SAIDA' | 'ENTRADA' | 'EDICOES';

interface HistoricoTabProps {
  movimentacoes: Movimentacao[];
  onAbrirComprovante: (comprovante: DadosComprovante) => void;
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

function obterMetaTipo(tipo: TipoMovimentacao) {
  switch (tipo) {
    case 'SAIDA':
      return {
        label: 'SAÍDA',
        badgeClass: 'bg-blue-100 text-blue-800',
        qtdClass: 'text-blue-700',
        Icon: ArrowUpRight,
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
  if (mov.tipo === 'SAIDA') return `-${mov.quantidade} un.`;
  if (mov.tipo === 'ENTRADA') return `+${mov.quantidade} un.`;
  if (mov.tipo === 'EDICAO') return `Saldo: ${mov.quantidade} un.`;
  return `Era: ${mov.quantidade} un.`;
}

export default function HistoricoTab({
  movimentacoes,
  onAbrirComprovante,
}: HistoricoTabProps) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [busca, setBusca] = useState('');

  const movimentacoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return movimentacoes.filter((mov) => {
      if (filtroTipo === 'SAIDA' && mov.tipo !== 'SAIDA') return false;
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
      const itemMatch = mov.item_nome.toLowerCase().includes(termo);
      const secMatch = (mov.secretaria ?? '').toLowerCase().includes(termo);
      const recMatch = (mov.recebedor ?? '').toLowerCase().includes(termo);
      const tiMatch = (mov.usuario_ti ?? '').toLowerCase().includes(termo);
      const obsMatch = (mov.observacao ?? '').toLowerCase().includes(termo);

      return (
        protocoloMatch || itemMatch || secMatch || recMatch || tiMatch || obsMatch
      );
    });
  }, [movimentacoes, filtroTipo, busca]);

  const handleClickMovimentacao = (mov: Movimentacao) => {
    if (mov.tipo !== 'SAIDA') return;

    onAbrirComprovante({
      id: mov.id,
      criado_em: mov.criado_em,
      item_nome: mov.item_nome,
      quantidade: mov.quantidade,
      secretaria: mov.secretaria || 'Não informada',
      recebedor: mov.recebedor || 'Não informado',
      usuario_ti: mov.usuario_ti || 'Equipe de TI',
      observacao: mov.observacao,
    });
  };

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Filtros e Busca (empilhado no celular, lado a lado no computador) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 md:p-4 shadow-sm space-y-3 md:space-y-0 md:flex md:items-center md:justify-between md:gap-4">
        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl md:w-[380px] md:shrink-0">
          {(
            [
              { id: 'TODAS', label: 'Todas' },
              { id: 'SAIDA', label: 'Saídas' },
              { id: 'ENTRADA', label: 'Entradas' },
              { id: 'EDICOES', label: 'Edições' },
            ] as { id: FiltroTipo; label: string }[]
          ).map((opcao) => {
            const ativo = filtroTipo === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                onClick={() => setFiltroTipo(opcao.id)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
                  ativo
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opcao.label}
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
            placeholder="Buscar por item, alteração, secretaria, recebedor ou #protocolo..."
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
            As entradas, cessões, edições e exclusões registradas aparecerão aqui.
          </p>
        </div>
      ) : (
        <>
          {/* Visão em Cards para Smartphone e Tablet (< lg) */}
          <div className="space-y-2.5 lg:hidden">
            {movimentacoesFiltradas.map((mov) => {
              const isSaida = mov.tipo === 'SAIDA';
              const isAuditoria = mov.tipo === 'EDICAO' || mov.tipo === 'EXCLUSAO';
              const meta = obterMetaTipo(mov.tipo);
              const IconeTipo = meta.Icon;

              return (
                <div
                  key={mov.id}
                  onClick={() => handleClickMovimentacao(mov)}
                  role={isSaida ? 'button' : undefined}
                  tabIndex={isSaida ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (isSaida && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleClickMovimentacao(mov);
                    }
                  }}
                  className={`bg-white rounded-2xl border p-4 shadow-sm transition ${
                    isSaida
                      ? 'border-slate-200 hover:border-blue-400 hover:shadow cursor-pointer active:scale-[0.995]'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        <IconeTipo className="w-3 h-3" />
                        {meta.label}
                      </span>

                      <span className="text-xs font-mono font-bold text-slate-500">
                        #{String(mov.id).padStart(4, '0')}
                      </span>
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
                    {isSaida ? (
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
                            <strong>Recebedor:</strong> {mov.recebedor || '—'}
                          </span>
                        </div>
                      </>
                    ) : null}

                    {mov.observacao ? (
                      <div
                        className={`flex items-start gap-1.5 ${
                          isAuditoria
                            ? 'rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-2 text-slate-700 font-medium'
                            : ''
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className={isAuditoria ? 'text-slate-700' : 'text-slate-500'}>
                          {mov.observacao}
                        </span>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">
                          TI: {mov.usuario_ti || 'Não registrado'}
                        </span>
                      </span>

                      {isSaida ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 shrink-0">
                          <Receipt className="w-3.5 h-3.5" />
                          Ver Nota
                        </span>
                      ) : null}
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
                    <th className="py-3.5 px-4">Tipo</th>
                    <th className="py-3.5 px-4">Equipamento / Alteração</th>
                    <th className="py-3.5 px-4 text-right">Qtd. / Saldo</th>
                    <th className="py-3.5 px-4">Destino / Detalhes</th>
                    <th className="py-3.5 px-4">Técnico TI</th>
                    <th className="py-3.5 px-4 text-right">Comprovante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {movimentacoesFiltradas.map((mov) => {
                    const isSaida = mov.tipo === 'SAIDA';
                    const isAuditoria = mov.tipo === 'EDICAO' || mov.tipo === 'EXCLUSAO';
                    const meta = obterMetaTipo(mov.tipo);
                    const IconeTipo = meta.Icon;

                    return (
                      <tr
                        key={mov.id}
                        onClick={() => handleClickMovimentacao(mov)}
                        className={`transition ${
                          isSaida
                            ? 'hover:bg-blue-50/40 cursor-pointer'
                            : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-600 whitespace-nowrap">
                          #{String(mov.id).padStart(4, '0')}
                        </td>

                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {formatarDataHora(mov.criado_em)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <IconeTipo className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 block">
                            {mov.item_nome}
                          </span>
                          {!isAuditoria && mov.observacao ? (
                            <span className="text-[11px] text-slate-500 block mt-0.5 max-w-xs truncate">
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
                          {isSaida ? (
                            <div>
                              <span className="font-semibold text-slate-800 block">
                                {mov.secretaria || '—'}
                              </span>
                              <span className="text-[11px] text-slate-500 block">
                                Recebedor: {mov.recebedor || '—'}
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

                        <td className="py-3.5 px-4 text-slate-600 max-w-[180px] truncate">
                          {mov.usuario_ti || 'Não registrado'}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isSaida ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClickMovimentacao(mov);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 text-xs font-semibold text-blue-700 transition"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Ver Nota</span>
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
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
    </div>
  );
}

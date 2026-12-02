'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Building2,
  User,
  ShieldCheck,
  FileText,
  Receipt,
  History,
} from 'lucide-react';
import { DadosComprovante, Movimentacao } from '@/types/estoque';

type FiltroTipo = 'TODAS' | 'SAIDA' | 'ENTRADA';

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

export default function HistoricoTab({
  movimentacoes,
  onAbrirComprovante,
}: HistoricoTabProps) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [busca, setBusca] = useState('');

  const movimentacoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return movimentacoes.filter((mov) => {
      if (filtroTipo !== 'TODAS' && mov.tipo !== filtroTipo) {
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
    <div className="space-y-4">
      {/* Filtros e Busca */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-3">
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'TODAS', label: 'Todas' },
              { id: 'SAIDA', label: 'Saídas' },
              { id: 'ENTRADA', label: 'Entradas' },
            ] as { id: FiltroTipo; label: string }[]
          ).map((opcao) => {
            const ativo = filtroTipo === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                onClick={() => setFiltroTipo(opcao.id)}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition ${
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

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por secretaria, item, recebedor ou #protocolo..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Lista de Movimentações */}
      {movimentacoesFiltradas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
          <History className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-700">
            Nenhuma movimentação encontrada
          </p>
          <p className="text-xs text-slate-500 mt-1">
            As entradas e cessões registradas pela equipe de TI aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {movimentacoesFiltradas.map((mov) => {
            const isSaida = mov.tipo === 'SAIDA';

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
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isSaida
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isSaida ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      )}
                      {isSaida ? 'SAÍDA' : 'ENTRADA'}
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
                    className={`text-base font-extrabold shrink-0 ${
                      isSaida ? 'text-blue-700' : 'text-emerald-700'
                    }`}
                  >
                    {isSaida ? `-${mov.quantidade}` : `+${mov.quantidade}`} un.
                  </span>
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                  {isSaida && (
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
                  )}

                  {mov.observacao && (
                    <div className="flex items-start gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="text-slate-500">{mov.observacao}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">
                        TI: {mov.usuario_ti || 'Não registrado'}
                      </span>
                    </span>

                    {isSaida && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 shrink-0">
                        <Receipt className="w-3.5 h-3.5" />
                        Ver Nota
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

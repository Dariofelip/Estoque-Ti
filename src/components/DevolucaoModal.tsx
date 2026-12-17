'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  RotateCcw,
  Minus,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  CondicaoDevolucao,
  DadosComprovante,
  Movimentacao,
} from '@/types/estoque';

interface DevolucaoModalProps {
  aberto: boolean;
  movimentacao: Movimentacao | null;
  usuarioTiFormatado: string;
  onClose: () => void;
  onDevolucaoRegistrada: (comprovante: DadosComprovante) => Promise<void>;
}

export default function DevolucaoModal({
  aberto,
  movimentacao,
  usuarioTiFormatado,
  onClose,
  onDevolucaoRegistrada,
}: DevolucaoModalProps) {
  const [quantidade, setQuantidade] = useState<number>(1);
  const [condicao, setCondicao] = useState<CondicaoDevolucao>('BOAS_CONDICOES');
  const [reporEstoqueComDefeito, setReporEstoqueComDefeito] = useState<boolean>(false);
  const [observacao, setObservacao] = useState<string>('');
  const [salvando, setSalvando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);

  const pendente = movimentacao
    ? Math.max(0, movimentacao.quantidade - (movimentacao.quantidade_devolvida ?? 0))
    : 0;

  useEffect(() => {
    if (aberto && movimentacao) {
      const pend = Math.max(
        1,
        movimentacao.quantidade - (movimentacao.quantidade_devolvida ?? 0)
      );
      setQuantidade(pend);
      setCondicao('BOAS_CONDICOES');
      setReporEstoqueComDefeito(false);
      setObservacao('');
      setErro(null);
    }
  }, [aberto, movimentacao]);

  if (!aberto || !movimentacao) return null;

  const reporEstoqueFinal =
    condicao === 'BOAS_CONDICOES' ? true : reporEstoqueComDefeito;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (quantidade < 1 || quantidade > pendente) {
      setErro(`Informe uma quantidade entre 1 e ${pendente}.`);
      return;
    }

    setSalvando(true);
    try {
      const { data: devolucaoId, error: rpcError } = await supabase.rpc(
        'registrar_devolucao',
        {
          p_movimentacao_id: movimentacao.id,
          p_quantidade: quantidade,
          p_condicao: condicao,
          p_repor_estoque: reporEstoqueFinal,
          p_observacao: observacao.trim() || null,
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const comprovanteDevolucao: DadosComprovante = {
        id: Number(devolucaoId),
        tipo: 'DEVOLUCAO',
        criado_em: new Date().toISOString(),
        item_nome: movimentacao.item_nome,
        quantidade,
        secretaria: movimentacao.secretaria || 'Não informada',
        recebedor: movimentacao.recebedor || 'Não informado',
        usuario_ti: usuarioTiFormatado,
        observacao: observacao.trim() || null,
        movimentacao_origem_id: movimentacao.id,
        condicao_devolucao: condicao,
        retornou_estoque: reporEstoqueFinal,
      };

      onClose();
      await onDevolucaoRegistrada(comprovanteDevolucao);
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : 'Erro ao registrar devolução.'
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md max-h-[94vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                Registrar Devolução
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Ref. Protocolo #{String(movimentacao.id).padStart(4, '0')} •{' '}
                {movimentacao.secretaria || 'Sem setor'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {erro ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          ) : null}

          {/* Resumo do Item Original */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">
                {movimentacao.item_nome}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 shrink-0">
                Pendente: {pendente} un.
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Retirado por: <strong>{movimentacao.recebedor || '—'}</strong> (
              {movimentacao.secretaria || '—'})
            </p>
          </div>

          {/* 1. Quantidade Devolvida */}
          {pendente > 1 ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Quantidade Devolvida *
                </label>
                <span className="text-xs text-slate-500">
                  Máx. pendente: <strong>{pendente}</strong>
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                  disabled={quantidade <= 1}
                  className="w-12 h-12 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 disabled:opacity-40"
                >
                  <Minus className="w-5 h-5" />
                </button>

                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={pendente}
                  value={quantidade}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setQuantidade(
                      Number.isNaN(val) ? 1 : Math.min(Math.max(1, val), pendente)
                    );
                  }}
                  className="flex-1 h-12 rounded-xl border border-slate-300 bg-white text-center text-xl font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                />

                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.min(pendente, q + 1))}
                  disabled={quantidade >= pendente}
                  className="w-12 h-12 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 disabled:opacity-40"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : null}

          {/* 2. Condição do Produto na Devolução */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
              Condição do Produto na Devolução *
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCondicao('BOAS_CONDICOES')}
                className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition ${
                  condicao === 'BOAS_CONDICOES'
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      condicao === 'BOAS_CONDICOES'
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}
                  />
                  Boas condições
                </span>
                <span className="text-[11px] text-slate-500 leading-tight">
                  Volta direto para o saldo disponível
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCondicao('COM_DEFEITO')}
                className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition ${
                  condicao === 'COM_DEFEITO'
                    ? 'border-red-500 bg-red-50/70 text-red-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      condicao === 'COM_DEFEITO' ? 'text-red-600' : 'text-slate-400'
                    }`}
                  />
                  Com defeito
                </span>
                <span className="text-[11px] text-slate-500 leading-tight">
                  Registra avaria ou falha no histórico
                </span>
              </button>
            </div>

            {condicao === 'COM_DEFEITO' ? (
              <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50/50 p-3 space-y-2">
                <p className="text-[11px] font-semibold text-red-900">
                  Destino do saldo com defeito:
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReporEstoqueComDefeito(false)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                      !reporEstoqueComDefeito
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-white border-red-200 text-slate-700 hover:bg-red-50'
                    }`}
                  >
                    Não somar ao estoque disponível (manutenção / baixa)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReporEstoqueComDefeito(true)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                      reporEstoqueComDefeito
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-red-200 text-slate-700 hover:bg-red-50'
                    }`}
                  >
                    Somar de volta ao saldo do estoque mesmo assim
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Detalhes / Observação Não Obrigatória */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Detalhes da Devolução (Opcional)
            </label>
            <textarea
              rows={3}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Opcional: relate o estado do item, quem entregou na TI, defeito apresentado ou observações do evento..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 resize-none"
            />
          </div>

          {/* Botões */}
          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              className="flex-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-3.5 text-sm transition"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={salvando}
              className="flex-[1.7] flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-bold py-3.5 text-sm shadow-md shadow-teal-600/20 transition disabled:opacity-60"
            >
              {salvando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Confirmando...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Confirmar Devolução</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

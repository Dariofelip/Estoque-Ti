'use client';

import React, { useState, useEffect } from 'react';
import { X, Trash2, AlertTriangle, Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ItemEstoque } from '@/types/estoque';

interface ExcluirItemModalProps {
  aberto: boolean;
  item: ItemEstoque | null;
  onClose: () => void;
  onItemExcluido: () => Promise<void>;
}

export default function ExcluirItemModal({
  aberto,
  item,
  onClose,
  onItemExcluido,
}: ExcluirItemModalProps) {
  const [motivo, setMotivo] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto) {
      setMotivo('');
      setErro(null);
    }
  }, [aberto, item]);

  if (!aberto || !item) return null;

  const handleConfirmarExclusao = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setExcluindo(true);

    try {
      const { error: rpcError } = await supabase.rpc('excluir_item', {
        p_item_id: item.id,
        p_motivo: motivo.trim() || null,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      await onItemExcluido();
      onClose();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir item do estoque.');
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Excluir Item do Estoque
              </h3>
              <p className="text-xs text-slate-500">
                As notas e movimentações antigas serão preservadas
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

        <form onSubmit={handleConfirmarExclusao} className="p-5 space-y-4">
          {erro ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          ) : null}

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Equipamento selecionado
            </span>
            <p className="text-sm font-bold text-slate-900 mt-0.5">{item.nome}</p>
            <p className="text-xs text-slate-600 mt-1">
              Saldo atual: <strong>{item.quantidade} unid.</strong>
            </p>
          </div>

          {item.quantidade > 0 ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Atenção: este item ainda possui <strong>{item.quantidade} unidade(s)</strong>{' '}
                em saldo. A exclusão também ficará registrada no Histórico.
              </span>
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Motivo da Exclusão (Opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Cadastro duplicado, item descontinuado..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={excluindo}
              className="flex-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-3.5 text-sm transition"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={excluindo}
              className="flex-[1.5] flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-bold py-3.5 text-sm shadow-md shadow-red-600/20 transition disabled:opacity-60"
            >
              {excluindo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Excluindo...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  <span>Confirmar Exclusão</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

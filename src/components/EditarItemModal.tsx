'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Pencil,
  Minus,
  Plus,
  Loader2,
  AlertCircle,
  History,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ItemEstoque } from '@/types/estoque';

interface EditarItemModalProps {
  aberto: boolean;
  item: ItemEstoque | null;
  itensExistentes: ItemEstoque[];
  onClose: () => void;
  onItemEditado: () => Promise<void>;
}

export default function EditarItemModal({
  aberto,
  item,
  itensExistentes,
  onClose,
  onItemEditado,
}: EditarItemModalProps) {
  const [nome, setNome] = useState('');
  const [quantidade, setQuantidade] = useState<number>(0);
  const [estoqueMinimo, setEstoqueMinimo] = useState<number>(2);
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto && item) {
      setNome(item.nome);
      setQuantidade(item.quantidade);
      setEstoqueMinimo(item.estoque_minimo);
      setMotivo('');
      setErro(null);
    }
  }, [aberto, item]);

  const resumoAlteracoes = useMemo(() => {
    if (!item) return [];
    const lista: string[] = [];
    const nomeLimpo = nome.trim();

    if (nomeLimpo && nomeLimpo !== item.nome) {
      lista.push(`Nome: "${item.nome}" → "${nomeLimpo}"`);
    }
    if (quantidade !== item.quantidade) {
      lista.push(`Saldo: ${item.quantidade} → ${quantidade} un.`);
    }
    if (estoqueMinimo !== item.estoque_minimo) {
      lista.push(`Mínimo: ${item.estoque_minimo} → ${estoqueMinimo} un.`);
    }
    return lista;
  }, [item, nome, quantidade, estoqueMinimo]);

  if (!aberto || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome do equipamento ou material.');
      return;
    }

    if (quantidade < 0) {
      setErro('O saldo em estoque não pode ser negativo.');
      return;
    }

    const conflitoNome = itensExistentes.some(
      (outro) =>
        outro.id !== item.id &&
        outro.nome.trim().toLowerCase() === nomeLimpo.toLowerCase()
    );
    if (conflitoNome) {
      setErro('Já existe outro item cadastrado com este nome.');
      return;
    }

    if (resumoAlteracoes.length === 0) {
      setErro('Altere pelo menos um campo (nome, saldo ou estoque mínimo) para salvar.');
      return;
    }

    setSalvando(true);
    try {
      const { error: rpcError } = await supabase.rpc('editar_item', {
        p_item_id: item.id,
        p_nome: nomeLimpo,
        p_quantidade: quantidade,
        p_estoque_minimo: Math.max(0, estoqueMinimo),
        p_motivo: motivo.trim() || null,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      await onItemEditado();
      onClose();
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : 'Erro ao salvar alterações do item.'
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                Editar Item do Estoque
              </h3>
              <p className="text-xs text-slate-500 truncate">
                A edição ficará registrada no Histórico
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

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Nome do Equipamento / Material *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome do equipamento..."
              autoFocus
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Saldo Atual em Estoque *
              </label>
              <span className="text-xs text-slate-500">
                Atual: <strong>{item.quantidade}</strong> un.
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuantidade((q) => Math.max(0, q - 1))}
                disabled={quantidade <= 0}
                aria-label="Diminuir saldo"
                className="w-12 h-12 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 disabled:opacity-40"
              >
                <Minus className="w-5 h-5" />
              </button>

              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={quantidade}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setQuantidade(Number.isNaN(val) ? 0 : Math.max(0, val));
                }}
                className="flex-1 h-12 rounded-xl border border-slate-300 bg-white text-center text-xl font-bold text-slate-900 focus:outline-none focus:border-amber-600"
              />

              <button
                type="button"
                onClick={() => setQuantidade((q) => q + 1)}
                aria-label="Aumentar saldo"
                className="w-12 h-12 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Alerta de Estoque Mínimo
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={estoqueMinimo}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setEstoqueMinimo(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Motivo / Observação da Edição (Opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Ajuste de inventário físico, correção de modelo..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
            />
          </div>

          {resumoAlteracoes.length > 0 ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-amber-800">
                <History className="w-3.5 h-3.5" />
                Será registrado no Histórico:
              </p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                {resumoAlteracoes.join(' | ')}
              </p>
            </div>
          ) : null}

          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-3.5 text-sm transition"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={salvando || resumoAlteracoes.length === 0}
              className="flex-[2] flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.99] text-white font-bold py-3.5 text-sm shadow-md shadow-amber-600/20 transition disabled:opacity-50 disabled:shadow-none"
            >
              {salvando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Pencil className="w-4 h-4" />
                  <span>Salvar Edição</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

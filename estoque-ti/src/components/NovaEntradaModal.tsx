'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, PackagePlus, Minus, Plus, Loader2, AlertCircle, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ItemEstoque } from '@/types/estoque';

interface NovaEntradaModalProps {
  aberto: boolean;
  itensExistentes: ItemEstoque[];
  itemPreSelecionado?: ItemEstoque | null;
  onClose: () => void;
  onEntradaRegistrada: () => Promise<void>;
}

export default function NovaEntradaModal({
  aberto,
  itensExistentes,
  itemPreSelecionado,
  onClose,
  onEntradaRegistrada,
}: NovaEntradaModalProps) {
  const [nome, setNome] = useState('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [estoqueMinimo, setEstoqueMinimo] = useState<number>(2);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto) {
      if (itemPreSelecionado) {
        setNome(itemPreSelecionado.nome);
        setEstoqueMinimo(itemPreSelecionado.estoque_minimo);
      } else {
        setNome('');
        setEstoqueMinimo(2);
      }
      setQuantidade(1);
      setErro(null);
    }
  }, [aberto, itemPreSelecionado]);

  const itemCorrespondente = useMemo(() => {
    const termo = nome.trim().toLowerCase();
    if (!termo) return null;
    return itensExistentes.find((i) => i.nome.trim().toLowerCase() === termo) ?? null;
  }, [nome, itensExistentes]);

  const sugestoes = useMemo(() => {
    const termo = nome.trim().toLowerCase();
    if (!termo || itemCorrespondente) return [];
    return itensExistentes
      .filter((i) => i.nome.toLowerCase().includes(termo))
      .slice(0, 4);
  }, [nome, itensExistentes, itemCorrespondente]);

  useEffect(() => {
    if (itemCorrespondente) {
      setEstoqueMinimo(itemCorrespondente.estoque_minimo);
    }
  }, [itemCorrespondente]);

  if (!aberto) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!nome.trim()) {
      setErro('Informe o nome do equipamento ou material.');
      return;
    }

    if (quantidade < 1) {
      setErro('A quantidade de entrada deve ser de pelo menos 1 unidade.');
      return;
    }

    setSalvando(true);

    try {
      const { error: rpcError } = await supabase.rpc('registrar_entrada', {
        p_nome: nome.trim(),
        p_quantidade: quantidade,
        p_estoque_minimo: Math.max(0, estoqueMinimo),
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      await onEntradaRegistrada();
      onClose();
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : 'Erro ao registrar entrada no estoque.'
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {itemCorrespondente ? 'Repor Estoque Existente' : 'Nova Entrada / Item'}
              </h3>
              <p className="text-xs text-slate-500">
                {itemCorrespondente
                  ? `Saldo atual: ${itemCorrespondente.quantidade} → Novo saldo: ${
                      itemCorrespondente.quantidade + quantidade
                    }`
                  : 'Cadastrar equipamento novo ou registrar compra'}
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {erro && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Nome do Equipamento / Material *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: SSD Kingston 480GB, Teclado USB ABNT2..."
              autoFocus
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />

            {sugestoes.length > 0 && (
              <div className="mt-2">
                <span className="block text-[11px] text-slate-500 mb-1">
                  Itens semelhantes já cadastrados (toque para somar saldo):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sugestoes.map((sug) => (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => {
                        setNome(sug.nome);
                        setEstoqueMinimo(sug.estoque_minimo);
                      }}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 border border-slate-200 transition"
                    >
                      {sug.nome} ({sug.quantidade})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {itemCorrespondente && (
              <p className="mt-1.5 text-xs text-emerald-700 font-medium flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                Item já existe no catálogo — a quantidade será somada ao saldo atual.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Quantidade de Entrada *
            </label>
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
                value={quantidade}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setQuantidade(Number.isNaN(val) ? 1 : Math.max(1, val));
                }}
                className="flex-1 h-12 rounded-xl border border-slate-300 bg-white text-center text-xl font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
              />

              <button
                type="button"
                onClick={() => setQuantidade((q) => q + 1)}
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              O item ficará destacado em vermelho/âmbar quando o saldo for menor ou igual a este valor.
            </p>
          </div>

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
              disabled={salvando}
              className="flex-[2] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold py-3.5 text-sm shadow-md shadow-emerald-600/20 transition disabled:opacity-60"
            >
              {salvando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <PackagePlus className="w-4 h-4" />
                  <span>Confirmar Entrada</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

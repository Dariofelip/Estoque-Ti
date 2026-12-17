'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  AlertTriangle,
  Package,
  ArrowUpCircle,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  CalendarClock,
} from 'lucide-react';
import { ItemEstoque, Movimentacao } from '@/types/estoque';
import NovaEntradaModal from './NovaEntradaModal';
import EditarItemModal from './EditarItemModal';
import ExcluirItemModal from './ExcluirItemModal';

interface EstoqueTabProps {
  itens: ItemEstoque[];
  movimentacoes?: Movimentacao[];
  onEstoqueAtualizado: () => Promise<void>;
}

export default function EstoqueTab({
  itens,
  movimentacoes = [],
  onEstoqueAtualizado,
}: EstoqueTabProps) {
  const [busca, setBusca] = useState('');
  const [apenasCriticos, setApenasCriticos] = useState(false);
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [itemParaRepor, setItemParaRepor] = useState<ItemEstoque | null>(null);
  const [itemParaEditar, setItemParaEditar] = useState<ItemEstoque | null>(null);
  const [itemParaExcluir, setItemParaExcluir] = useState<ItemEstoque | null>(null);

  const emprestadosPorItem = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const mov of movimentacoes) {
      if (mov.tipo !== 'EMPRESTIMO') continue;
      const pendente = mov.quantidade - (mov.quantidade_devolvida ?? 0);
      if (pendente <= 0) continue;
      const chave = mov.item_id ?? `nome:${mov.item_nome.trim().toLowerCase()}`;
      mapa.set(chave, (mapa.get(chave) ?? 0) + pendente);
    }
    return mapa;
  }, [movimentacoes]);

  const resumo = useMemo(() => {
    const totalTipos = itens.length;
    const totalUnidades = itens.reduce((acc, item) => acc + item.quantidade, 0);
    const criticos = itens.filter((item) => item.quantidade <= item.estoque_minimo).length;
    return { totalTipos, totalUnidades, criticos };
  }, [itens]);

  const itensFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return [...itens]
      .filter((item) => {
        if (apenasCriticos && item.quantidade > item.estoque_minimo) return false;
        if (termo && !item.nome.toLowerCase().includes(termo)) return false;
        return true;
      })
      .sort((a, b) => {
        // Destaca itens críticos no topo para facilitar reposição
        const aCritico = a.quantidade <= a.estoque_minimo ? 1 : 0;
        const bCritico = b.quantidade <= b.estoque_minimo ? 1 : 0;
        if (aCritico !== bCritico) return bCritico - aCritico;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }, [itens, busca, apenasCriticos]);

  const abrirModalNovoItem = () => {
    setItemParaRepor(null);
    setModalEntradaAberto(true);
  };

  const abrirModalReposicao = (item: ItemEstoque) => {
    setItemParaRepor(item);
    setModalEntradaAberto(true);
  };

  return (
    <div className="space-y-4 md:space-y-5 pb-20 md:pb-4">
      {/* Resumo Rápido */}
      <div className="grid grid-cols-3 gap-2.5 md:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 md:p-5 shadow-sm">
          <span className="text-[11px] md:text-xs font-medium text-slate-500 block">
            Catálogo
          </span>
          <span className="text-xl md:text-3xl font-bold text-slate-900 mt-0.5 md:mt-1 block">
            {resumo.totalTipos}
          </span>
          <span className="text-[10px] md:text-xs text-slate-400">
            itens cadastrados
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 md:p-5 shadow-sm">
          <span className="text-[11px] md:text-xs font-medium text-slate-500 block">
            Unidades
          </span>
          <span className="text-xl md:text-3xl font-bold text-blue-700 mt-0.5 md:mt-1 block">
            {resumo.totalUnidades}
          </span>
          <span className="text-[10px] md:text-xs text-slate-400">
            em saldo total
          </span>
        </div>

        <button
          type="button"
          onClick={() => setApenasCriticos((prev) => !prev)}
          className={`rounded-2xl border p-3.5 md:p-5 text-left shadow-sm transition ${
            apenasCriticos
              ? 'bg-red-600 border-red-600 text-white'
              : resumo.criticos > 0
              ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100/70'
              : 'bg-white border-slate-200 text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span
            className={`text-[11px] md:text-xs font-medium block ${
              apenasCriticos
                ? 'text-red-100'
                : resumo.criticos > 0
                ? 'text-amber-700'
                : 'text-slate-500'
            }`}
          >
            Baixo Saldo
          </span>
          <span className="text-xl md:text-3xl font-bold mt-0.5 md:mt-1 block">
            {resumo.criticos}
          </span>
          <span
            className={`text-[10px] md:text-xs ${
              apenasCriticos
                ? 'text-red-100 underline'
                : resumo.criticos > 0
                ? 'text-amber-700'
                : 'text-slate-400'
            }`}
          >
            {apenasCriticos ? 'Mostrar todos' : 'Filtrar críticos'}
          </span>
        </button>
      </div>

      {/* Barra de Busca + Botão Desktop "+ Nova Entrada / Item" */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 md:p-4 shadow-sm md:flex md:items-center md:justify-between md:gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar equipamento no estoque..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>

        <button
          type="button"
          onClick={abrirModalNovoItem}
          className="hidden md:inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold px-4 py-2.5 text-sm shadow-sm shadow-emerald-600/20 transition shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Nova Entrada / Item</span>
        </button>
      </div>

      {/* Lista / Grade de Itens */}
      {itensFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 md:p-12 text-center shadow-sm">
          <Package className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-700">
            {itens.length === 0
              ? 'Estoque vazio'
              : 'Nenhum item corresponde ao filtro atual'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Use o botão &ldquo;+ Nova Entrada / Item&rdquo; para registrar equipamentos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-4">
          {itensFiltrados.map((item) => {
            const esgotado = item.quantidade === 0;
            const estoqueBaixo = !esgotado && item.quantidade <= item.estoque_minimo;
            const qtdEmprestada =
              (emprestadosPorItem.get(item.id) ?? 0) +
              (emprestadosPorItem.get(`nome:${item.nome.trim().toLowerCase()}`) ?? 0);

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 md:p-5 shadow-sm transition flex flex-col justify-between gap-3 ${
                  esgotado
                    ? 'bg-red-50/90 border-red-300'
                    : estoqueBaixo
                    ? 'bg-amber-50/90 border-amber-300'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm md:text-base font-bold text-slate-900 break-words">
                        {item.nome}
                      </h3>

                      {esgotado ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                          <XCircle className="w-3 h-3" />
                          Sem Estoque
                        </span>
                      ) : null}

                      {estoqueBaixo ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500 text-white">
                          <AlertTriangle className="w-3 h-3" />
                          Estoque Baixo
                        </span>
                      ) : null}

                      {!esgotado && !estoqueBaixo ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Regular
                        </span>
                      ) : null}

                      {qtdEmprestada > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                          <CalendarClock className="w-3 h-3" />
                          {qtdEmprestada} emprestado(s)
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-slate-500 mt-1">
                      Mínimo ideal: <strong>{item.estoque_minimo}</strong> un.
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`block text-2xl font-extrabold leading-none ${
                        esgotado
                          ? 'text-red-700'
                          : estoqueBaixo
                          ? 'text-amber-800'
                          : 'text-slate-900'
                      }`}
                    >
                      {item.quantidade}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">unid.</span>
                  </div>
                </div>

                {/* Barra de Ações do Item: Repor, Editar e Excluir */}
                <div
                  className={`pt-3 border-t flex items-center justify-between gap-2 ${
                    esgotado
                      ? 'border-red-200/80'
                      : estoqueBaixo
                      ? 'border-amber-200/80'
                      : 'border-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => abrirModalReposicao(item)}
                    title={`Repor saldo de ${item.nome}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 active:scale-95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Repor</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setItemParaEditar(item)}
                      title={`Editar ${item.nome}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition"
                    >
                      <Pencil className="w-3.5 h-3.5 text-amber-600" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setItemParaExcluir(item)}
                      title={`Excluir ${item.nome}`}
                      aria-label={`Excluir ${item.nome}`}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-300 text-slate-400 hover:text-red-600 active:scale-95 p-1.5 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Botão Flutuante "+ Nova Entrada / Item" (exclusivo Mobile, oculto em md+) */}
      <button
        type="button"
        onClick={abrirModalNovoItem}
        className="md:hidden fixed bottom-20 right-4 sm:right-6 z-20 inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold px-5 py-3.5 text-sm shadow-xl shadow-emerald-700/30 transition no-print"
      >
        <Plus className="w-5 h-5 stroke-[2.5]" />
        <span>+ Nova Entrada / Item</span>
      </button>

      <NovaEntradaModal
        aberto={modalEntradaAberto}
        itensExistentes={itens}
        itemPreSelecionado={itemParaRepor}
        onClose={() => setModalEntradaAberto(false)}
        onEntradaRegistrada={onEstoqueAtualizado}
      />

      <EditarItemModal
        aberto={itemParaEditar !== null}
        item={itemParaEditar}
        itensExistentes={itens}
        onClose={() => setItemParaEditar(null)}
        onItemEditado={onEstoqueAtualizado}
      />

      <ExcluirItemModal
        aberto={itemParaExcluir !== null}
        item={itemParaExcluir}
        onClose={() => setItemParaExcluir(null)}
        onItemExcluido={onEstoqueAtualizado}
      />
    </div>
  );
}

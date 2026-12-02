'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Search,
  Minus,
  Plus,
  Building2,
  UserCheck,
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PackagePlus,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { DadosComprovante, ItemEstoque } from '@/types/estoque';

const SECRETARIAS_RAPIDAS = [
  'Saúde',
  'Educação',
  'Administração',
  'Finanças',
  'Obras',
  'Assistência Social',
];

interface SaidaRapidaTabProps {
  itens: ItemEstoque[];
  usuarioTiFormatado: string;
  onSaidaRegistrada: (comprovante: DadosComprovante) => Promise<void>;
  onIrParaEstoque: () => void;
}

export default function SaidaRapidaTab({
  itens,
  usuarioTiFormatado,
  onSaidaRegistrada,
  onIrParaEstoque,
}: SaidaRapidaTabProps) {
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [buscaEquipamento, setBuscaEquipamento] = useState('');
  const [itemSelecionadoId, setItemSelecionadoId] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [secretaria, setSecretaria] = useState<string>('');
  const [modoOutraSecretaria, setModoOutraSecretaria] = useState<boolean>(false);
  const [recebedor, setRecebedor] = useState<string>('');
  const [observacao, setObservacao] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputOutraSecretariaRef = useRef<HTMLInputElement | null>(null);

  const itemSelecionado = useMemo(
    () => itens.find((item) => item.id === itemSelecionadoId) ?? null,
    [itens, itemSelecionadoId]
  );

  // Ajusta a quantidade caso o saldo do item selecionado mude
  useEffect(() => {
    if (itemSelecionado) {
      if (itemSelecionado.quantidade <= 0) {
        setItemSelecionadoId('');
        setQuantidade(1);
      } else if (quantidade > itemSelecionado.quantidade) {
        setQuantidade(itemSelecionado.quantidade);
      }
    }
  }, [itemSelecionado, quantidade]);

  // Fecha o dropdown ao tocar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownAberto(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const itensFiltrados = useMemo(() => {
    const termo = buscaEquipamento.trim().toLowerCase();
    return [...itens]
      .filter((item) => item.nome.toLowerCase().includes(termo))
      .sort((a, b) => {
        // Itens com saldo positivo primeiro, depois ordem alfabética
        if (a.quantidade > 0 && b.quantidade === 0) return -1;
        if (a.quantidade === 0 && b.quantidade > 0) return 1;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }, [itens, buscaEquipamento]);

  const saldoMaximo = itemSelecionado?.quantidade ?? 1;

  const selecionarEquipamento = (item: ItemEstoque) => {
    if (item.quantidade <= 0) return;
    setItemSelecionadoId(item.id);
    setQuantidade(1);
    setDropdownAberto(false);
    setBuscaEquipamento('');
    setErro(null);
  };

  const selecionarChipSecretaria = (nomeChip: string) => {
    setModoOutraSecretaria(false);
    setSecretaria(nomeChip);
    setErro(null);
  };

  const ativarOutraSecretaria = () => {
    setModoOutraSecretaria(true);
    if (SECRETARIAS_RAPIDAS.includes(secretaria)) {
      setSecretaria('');
    }
    setTimeout(() => {
      inputOutraSecretariaRef.current?.focus();
    }, 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!itemSelecionado) {
      setErro('Selecione o equipamento que será entregue.');
      return;
    }

    if (quantidade < 1 || quantidade > itemSelecionado.quantidade) {
      setErro(`Quantidade inválida. Saldo disponível: ${itemSelecionado.quantidade}.`);
      return;
    }

    if (!secretaria.trim()) {
      setErro('Selecione ou digite a Secretaria/Setor de destino.');
      return;
    }

    if (!recebedor.trim()) {
      setErro('Informe o nome de quem está retirando o equipamento.');
      return;
    }

    setEnviando(true);

    try {
      const { data: protocoloId, error: rpcError } = await supabase.rpc('registrar_saida', {
        p_item_id: itemSelecionado.id,
        p_quantidade: quantidade,
        p_secretaria: secretaria.trim(),
        p_recebedor: recebedor.trim(),
        p_usuario_ti: usuarioTiFormatado,
        p_observacao: observacao.trim() || null,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const novoComprovante: DadosComprovante = {
        id: Number(protocoloId),
        criado_em: new Date().toISOString(),
        item_nome: itemSelecionado.nome,
        quantidade,
        secretaria: secretaria.trim(),
        recebedor: recebedor.trim(),
        usuario_ti: usuarioTiFormatado,
        observacao: observacao.trim() || null,
      };

      // Limpa os campos para a próxima entrega
      setItemSelecionadoId('');
      setQuantidade(1);
      setSecretaria('');
      setModoOutraSecretaria(false);
      setRecebedor('');
      setObservacao('');

      await onSaidaRegistrada(novoComprovante);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Erro ao registrar a saída no banco de dados.'
      );
    } finally {
      setEnviando(false);
    }
  };

  const itensDisponiveisCount = itens.filter((i) => i.quantidade > 0).length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Nova Cessão / Saída Rápida
            </h2>
            <p className="text-xs text-slate-500">
              Baixa imediata no estoque com emissão de comprovante digital
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
            {itensDisponiveisCount} disp.
          </span>
        </div>

        {itens.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Nenhum equipamento cadastrado no estoque ainda
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Cadastre seus primeiros equipamentos na aba Estoque para liberar saídas rápidas.
            </p>
            <button
              type="button"
              onClick={onIrParaEstoque}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Ir para Estoque e Cadastrar Item</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {erro && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="font-medium">{erro}</span>
              </div>
            )}

            {/* 1. Dropdown com Busca do Equipamento */}
            <div ref={dropdownRef} className="relative">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                1. Equipamento / Material *
              </label>

              <button
                type="button"
                onClick={() => setDropdownAberto((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3.5 text-left text-sm transition ${
                  dropdownAberto
                    ? 'border-blue-600 ring-2 ring-blue-100 bg-white'
                    : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                {itemSelecionado ? (
                  <div className="flex items-center justify-between w-full pr-1 min-w-0 gap-2">
                    <span className="font-semibold text-slate-900 truncate">
                      {itemSelecionado.nome}
                    </span>
                    <span
                      className={`shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        itemSelecionado.quantidade <= itemSelecionado.estoque_minimo
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      Saldo: {itemSelecionado.quantidade}
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400">
                    Toque para buscar e selecionar o item...
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                    dropdownAberto ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dropdownAberto && (
                <div className="absolute z-20 mt-1.5 w-full rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
                  <div className="p-2.5 border-b border-slate-100 bg-slate-50">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={buscaEquipamento}
                        onChange={(e) => setBuscaEquipamento(e.target.value)}
                        placeholder="Filtrar equipamento pelo nome..."
                        autoFocus
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {itensFiltrados.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        Nenhum item encontrado para &ldquo;{buscaEquipamento}&rdquo;.
                      </div>
                    ) : (
                      itensFiltrados.map((item) => {
                        const semSaldo = item.quantidade <= 0;
                        const estoqueBaixo =
                          !semSaldo && item.quantidade <= item.estoque_minimo;
                        const selecionado = item.id === itemSelecionadoId;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={semSaldo}
                            onClick={() => selecionarEquipamento(item)}
                            className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm transition ${
                              semSaldo
                                ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                                : selecionado
                                ? 'bg-blue-50 text-blue-900 font-semibold'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <span className="truncate">
                              {item.nome} (Saldo: {item.quantidade})
                            </span>

                            <span
                              className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                semSaldo
                                  ? 'bg-red-100 text-red-700'
                                  : estoqueBaixo
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {semSaldo
                                ? 'Esgotado'
                                : estoqueBaixo
                                ? `Baixo (${item.quantidade})`
                                : `Disp: ${item.quantidade}`}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Seletor Numérico de Quantidade com Botões Grandes */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  2. Quantidade *
                </label>
                {itemSelecionado && (
                  <span className="text-xs text-slate-500">
                    Máximo disponível: <strong>{saldoMaximo}</strong>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                  disabled={!itemSelecionado || quantidade <= 1}
                  aria-label="Diminuir quantidade"
                  className="w-14 h-14 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Minus className="w-6 h-6" />
                </button>

                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={saldoMaximo}
                  value={quantidade}
                  disabled={!itemSelecionado}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (Number.isNaN(val)) {
                      setQuantidade(1);
                    } else {
                      setQuantidade(Math.min(Math.max(1, val), saldoMaximo));
                    }
                  }}
                  className="flex-1 h-14 rounded-2xl border border-slate-300 bg-white text-center text-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400"
                />

                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.min(saldoMaximo, q + 1))}
                  disabled={!itemSelecionado || quantidade >= saldoMaximo}
                  aria-label="Aumentar quantidade"
                  className="w-14 h-14 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* 3. Secretaria / Setor de Destino com Chips Rápidos + Opção Outro */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                3. Secretaria / Setor de Destino *
              </label>

              <div className="flex flex-wrap gap-2 mb-2.5">
                {SECRETARIAS_RAPIDAS.map((sec) => {
                  const ativo = !modoOutraSecretaria && secretaria === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => selecionarChipSecretaria(sec)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition active:scale-95 ${
                        ativo
                          ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sec}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={ativarOutraSecretaria}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition active:scale-95 ${
                    modoOutraSecretaria ||
                    (secretaria !== '' && !SECRETARIAS_RAPIDAS.includes(secretaria))
                      ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                      : 'bg-white border-dashed border-slate-300 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  + Outro Setor
                </button>
              </div>

              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputOutraSecretariaRef}
                  type="text"
                  value={secretaria}
                  onChange={(e) => {
                    setSecretaria(e.target.value);
                    if (!SECRETARIAS_RAPIDAS.includes(e.target.value)) {
                      setModoOutraSecretaria(true);
                    }
                  }}
                  placeholder="Selecione acima ou digite a secretaria/setor..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* 4. Nome do Recebedor */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                4. Nome de Quem Está Retirando *
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recebedor}
                  onChange={(e) => setRecebedor(e.target.value)}
                  placeholder="Ex: Maria Souza (Matrícula / Cargo)"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* 5. Observação Opcional */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                5. Observação (Opcional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  rows={2}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Ex: Patrimônio/Tombamento nº 04582, Nº de Série, Chamado #112..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 resize-none"
                />
              </div>
            </div>

            {/* Campo Automático: Entregue por (TI) */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Entregue por (TI)
                  </span>
                  <span className="block text-xs font-medium text-slate-700 truncate">
                    {usuarioTiFormatado}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/70 text-slate-600 shrink-0">
                Automático
              </span>
            </div>

            {/* Botão Grande de Confirmação */}
            <button
              type="submit"
              disabled={enviando || !itemSelecionado}
              className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold py-4 px-5 text-base shadow-lg shadow-blue-600/25 transition disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
            >
              {enviando ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Registrando Saída...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Confirmar Saída e Gerar Nota</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

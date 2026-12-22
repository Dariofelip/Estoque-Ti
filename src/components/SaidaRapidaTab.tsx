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
  Package,
  ArrowRight,
  Receipt,
  Check,
  CalendarClock,
  Send,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { DadosComprovante, ItemEstoque, Movimentacao } from '@/types/estoque';

const SECRETARIAS_RAPIDAS = [
  'Saúde',
  'Educação',
  'Administração',
  'Finanças',
  'Obras',
  'Assistência Social',
];

interface ItemSelecionadoSaida {
  itemId: string;
  quantidade: number;
}

interface SaidaRapidaTabProps {
  itens: ItemEstoque[];
  movimentacoesRecentes?: Movimentacao[];
  usuarioTiFormatado: string;
  onSaidaRegistrada: (comprovante: DadosComprovante) => Promise<void>;
  onIrParaEstoque: () => void;
  onIrParaHistorico?: () => void;
  onAbrirComprovante?: (comprovante: DadosComprovante) => void;
}

function formatarDataCurta(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function somarDiasIso(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export default function SaidaRapidaTab({
  itens,
  movimentacoesRecentes = [],
  usuarioTiFormatado,
  onSaidaRegistrada,
  onIrParaEstoque,
  onIrParaHistorico,
  onAbrirComprovante,
}: SaidaRapidaTabProps) {
  const [modoEmprestimo, setModoEmprestimo] = useState(false);
  const [previsaoDevolucao, setPrevisaoDevolucao] = useState<string>('');
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [buscaEquipamento, setBuscaEquipamento] = useState('');
  const [buscaLateral, setBuscaLateral] = useState('');
  const [itensSelecionados, setItensSelecionados] = useState<ItemSelecionadoSaida[]>([]);
  const [secretaria, setSecretaria] = useState<string>('');
  const [modoOutraSecretaria, setModoOutraSecretaria] = useState<boolean>(false);
  const [recebedor, setRecebedor] = useState<string>('');
  const [observacao, setObservacao] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputOutraSecretariaRef = useRef<HTMLInputElement | null>(null);

  const itensMap = useMemo(() => {
    const mapa = new Map<string, ItemEstoque>();
    for (const item of itens) {
      mapa.set(item.id, item);
    }
    return mapa;
  }, [itens]);

  const idsSelecionadosSet = useMemo(
    () => new Set(itensSelecionados.map((s) => s.itemId)),
    [itensSelecionados]
  );

  // Sincroniza itens selecionados caso o estoque seja atualizado em tempo real
  useEffect(() => {
    setItensSelecionados((prev) => {
      let mudou = false;
      const atualizados: ItemSelecionadoSaida[] = [];

      for (const sel of prev) {
        const info = itensMap.get(sel.itemId);
        if (!info || info.quantidade <= 0) {
          mudou = true;
          continue;
        }
        if (sel.quantidade > info.quantidade) {
          mudou = true;
          atualizados.push({ itemId: sel.itemId, quantidade: info.quantidade });
        } else {
          atualizados.push(sel);
        }
      }

      return mudou ? atualizados : prev;
    });
  }, [itensMap]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownAberto(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const itensOrdenados = useMemo(() => {
    return [...itens].sort((a, b) => {
      if (a.quantidade > 0 && b.quantidade === 0) return -1;
      if (a.quantidade === 0 && b.quantidade > 0) return 1;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }, [itens]);

  const itensFiltrados = useMemo(() => {
    const termo = buscaEquipamento.trim().toLowerCase();
    if (!termo) return itensOrdenados;
    return itensOrdenados.filter((item) => item.nome.toLowerCase().includes(termo));
  }, [itensOrdenados, buscaEquipamento]);

  const itensPainelLateral = useMemo(() => {
    const termo = buscaLateral.trim().toLowerCase();
    if (!termo) return itensOrdenados;
    return itensOrdenados.filter((item) => item.nome.toLowerCase().includes(termo));
  }, [itensOrdenados, buscaLateral]);

  const ultimasEntregas = useMemo(
    () =>
      movimentacoesRecentes
        .filter((m) => m.tipo === 'SAIDA' || m.tipo === 'EMPRESTIMO')
        .slice(0, 5),
    [movimentacoesRecentes]
  );

  const totalUnidadesSelecionadas = useMemo(
    () => itensSelecionados.reduce((acc, s) => acc + s.quantidade, 0),
    [itensSelecionados]
  );

  const adicionarOuAlternarEquipamento = (
    item: ItemEstoque,
    fecharDropdown = true
  ) => {
    if (item.quantidade <= 0) return;

    setErro(null);
    setItensSelecionados((prev) => {
      const jaExiste = prev.some((s) => s.itemId === item.id);
      if (jaExiste) {
        // Se clicou no painel lateral ou dropdown em um item já selecionado, remove da seleção
        return prev.filter((s) => s.itemId !== item.id);
      }
      return [...prev, { itemId: item.id, quantidade: 1 }];
    });

    if (fecharDropdown) {
      setDropdownAberto(false);
      setBuscaEquipamento('');
    }
  };

  const alterarQuantidadeItem = (itemId: string, novaQtd: number) => {
    const info = itensMap.get(itemId);
    if (!info) return;
    const limite = Math.max(1, info.quantidade);
    const qtdFinal = Math.min(Math.max(1, novaQtd), limite);

    setItensSelecionados((prev) =>
      prev.map((s) => (s.itemId === itemId ? { ...s, quantidade: qtdFinal } : s))
    );
  };

  const removerItemSelecionado = (itemId: string) => {
    setItensSelecionados((prev) => prev.filter((s) => s.itemId !== itemId));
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

  const montarComprovanteDeMov = (mov: Movimentacao): DadosComprovante => {
    const ehEmp = mov.tipo === 'EMPRESTIMO';
    if (mov.lote_id) {
      const irmaos = movimentacoesRecentes
        .filter((m) => m.lote_id === mov.lote_id && m.tipo === mov.tipo)
        .sort((a, b) => a.id - b.id);

      if (irmaos.length > 1) {
        const listaItens = irmaos.map((m) => ({
          item_nome: m.item_nome,
          quantidade: m.quantidade,
        }));
        const somaUnidades = listaItens.reduce((acc, i) => acc + i.quantidade, 0);

        return {
          id: mov.lote_id,
          tipo: ehEmp ? 'EMPRESTIMO' : 'SAIDA',
          criado_em: irmaos[0].criado_em,
          item_nome: `${listaItens.length} itens (${listaItens
            .map((i) => i.item_nome)
            .join(', ')})`,
          quantidade: somaUnidades,
          itens: listaItens,
          secretaria: mov.secretaria || 'Não informada',
          recebedor: mov.recebedor || 'Não informado',
          usuario_ti: mov.usuario_ti || 'Equipe de TI',
          observacao: mov.observacao,
          previsao_devolucao: mov.previsao_devolucao,
        };
      }
    }

    return {
      id: mov.id,
      tipo: ehEmp ? 'EMPRESTIMO' : 'SAIDA',
      criado_em: mov.criado_em,
      item_nome: mov.item_nome,
      quantidade: mov.quantidade,
      itens: [{ item_nome: mov.item_nome, quantidade: mov.quantidade }],
      secretaria: mov.secretaria || 'Não informada',
      recebedor: mov.recebedor || 'Não informado',
      usuario_ti: mov.usuario_ti || 'Equipe de TI',
      observacao: mov.observacao,
      previsao_devolucao: mov.previsao_devolucao,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (itensSelecionados.length === 0) {
      setErro('Selecione pelo menos um equipamento para registrar.');
      return;
    }

    const itensDetalhados: { id: string; nome: string; quantidade: number }[] = [];
    for (const sel of itensSelecionados) {
      const info = itensMap.get(sel.itemId);
      if (!info) {
        setErro('Um dos itens selecionados não está mais disponível.');
        return;
      }
      if (sel.quantidade < 1 || sel.quantidade > info.quantidade) {
        setErro(
          `Quantidade inválida para "${info.nome}". Saldo disponível: ${info.quantidade}.`
        );
        return;
      }
      itensDetalhados.push({
        id: info.id,
        nome: info.nome,
        quantidade: sel.quantidade,
      });
    }

    if (!secretaria.trim()) {
      setErro('Selecione ou digite a Secretaria/Setor de destino.');
      return;
    }

    if (!recebedor.trim()) {
      setErro('Informe o nome de quem está retirando o(s) equipamento(s).');
      return;
    }

    setEnviando(true);

    try {
      const previsaoFinal =
        modoEmprestimo && previsaoDevolucao.trim() ? previsaoDevolucao.trim() : null;

      const payloadItens = itensDetalhados.map((item) => ({
        item_id: item.id,
        quantidade: item.quantidade,
      }));

      const { data: protocoloId, error: rpcError } = await supabase.rpc(
        'registrar_saida_lote',
        {
          p_itens: payloadItens,
          p_secretaria: secretaria.trim(),
          p_recebedor: recebedor.trim(),
          p_usuario_ti: usuarioTiFormatado,
          p_observacao: observacao.trim() || null,
          p_eh_emprestimo: modoEmprestimo,
          p_previsao_devolucao: previsaoFinal,
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const itensComprovante = itensDetalhados.map((i) => ({
        item_nome: i.nome,
        quantidade: i.quantidade,
      }));
      const somaTotal = itensComprovante.reduce((acc, i) => acc + i.quantidade, 0);

      const novoComprovante: DadosComprovante = {
        id: Number(protocoloId),
        tipo: modoEmprestimo ? 'EMPRESTIMO' : 'SAIDA',
        criado_em: new Date().toISOString(),
        item_nome:
          itensComprovante.length === 1
            ? itensComprovante[0].item_nome
            : `${itensComprovante.length} itens selecionados`,
        quantidade: somaTotal,
        itens: itensComprovante,
        secretaria: secretaria.trim(),
        recebedor: recebedor.trim(),
        usuario_ti: usuarioTiFormatado,
        observacao: observacao.trim() || null,
        previsao_devolucao: previsaoFinal,
      };

      setItensSelecionados([]);
      setSecretaria('');
      setModoOutraSecretaria(false);
      setRecebedor('');
      setObservacao('');
      setPrevisaoDevolucao('');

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
    <div className="lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
      {/* Coluna Principal: Formulário de Cessão / Empréstimo */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 lg:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base lg:text-lg font-bold text-slate-900">
              {modoEmprestimo
                ? 'Novo Empréstimo Temporário'
                : 'Nova Cessão / Saída Rápida'}
            </h2>
            <p className="text-xs text-slate-500">
              {modoEmprestimo
                ? 'Selecione um ou vários equipamentos que retornarão à TI'
                : 'Selecione um ou mais itens diferentes na mesma nota de entrega'}
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 shrink-0">
            {itensDisponiveisCount} disp.
          </span>
        </div>

        {itens.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 lg:p-10 text-center">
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
            {/* Seletor de Modalidade: Cessão Normal vs. Empréstimo Temporário */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setModoEmprestimo(false)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                  !modoEmprestimo
                    ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>Saída / Cessão</span>
              </button>

              <button
                type="button"
                onClick={() => setModoEmprestimo(true)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                  modoEmprestimo
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarClock className="w-4 h-4 shrink-0" />
                <span>Empréstimo</span>
              </button>
            </div>

            {erro ? (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="font-medium">{erro}</span>
              </div>
            ) : null}

            {/* 1. Seleção de Um ou Mais Equipamentos Diferentes + Quantidade por Item */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  1. Equipamentos / Materiais *
                </label>

                {itensSelecionados.length > 0 ? (
                  <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full">
                    {itensSelecionados.length}{' '}
                    {itensSelecionados.length === 1 ? 'item' : 'itens'} •{' '}
                    {totalUnidadesSelecionadas} unid.
                  </span>
                ) : null}
              </div>

              {/* Lista dos itens já escolhidos (cada um com controle de quantidade individual) */}
              {itensSelecionados.length > 0 ? (
                <div className="space-y-2">
                  {itensSelecionados.map((sel) => {
                    const info = itensMap.get(sel.itemId);
                    if (!info) return null;
                    const maxQtd = info.quantidade;
                    const estoqueBaixo = info.quantidade <= info.estoque_minimo;

                    return (
                      <div
                        key={sel.itemId}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between sm:justify-start gap-2 min-w-0 flex-1">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 break-words leading-snug">
                              {info.nome}
                            </p>
                            <span
                              className={`inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                estoqueBaixo
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              Disponível: {info.quantidade} un.
                            </span>
                          </div>

                          {/* Botão remover visível no canto direito no celular */}
                          <button
                            type="button"
                            onClick={() => removerItemSelecionado(sel.itemId)}
                            aria-label={`Remover ${info.nome}`}
                            className="sm:hidden p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Controles individuais de Quantidade + Remover no Desktop */}
                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                          <span className="text-xs font-medium text-slate-500 sm:hidden">
                            Quantidade:
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                alterarQuantidadeItem(sel.itemId, sel.quantidade - 1)
                              }
                              disabled={sel.quantidade <= 1}
                              aria-label={`Diminuir quantidade de ${info.nome}`}
                              className="w-10 h-10 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Minus className="w-4 h-4" />
                            </button>

                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={maxQtd}
                              value={sel.quantidade}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                alterarQuantidadeItem(
                                  sel.itemId,
                                  Number.isNaN(val) ? 1 : val
                                );
                              }}
                              className="w-14 h-10 rounded-xl border border-slate-300 bg-white text-center text-base font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                            />

                            <button
                              type="button"
                              onClick={() =>
                                alterarQuantidadeItem(sel.itemId, sel.quantidade + 1)
                              }
                              disabled={sel.quantidade >= maxQtd}
                              aria-label={`Aumentar quantidade de ${info.nome}`}
                              className="w-10 h-10 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 active:scale-95 flex items-center justify-center text-slate-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removerItemSelecionado(sel.itemId)}
                            title={`Remover ${info.nome}`}
                            aria-label={`Remover ${info.nome}`}
                            className="hidden sm:inline-flex p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Botão / Dropdown para Selecionar ou Adicionar Mais Itens Diferentes */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownAberto((prev) => !prev)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3.5 text-left text-sm transition ${
                    dropdownAberto
                      ? 'border-blue-600 ring-2 ring-blue-100 bg-white'
                      : itensSelecionados.length > 0
                      ? 'border-dashed border-blue-400 bg-blue-50/40 hover:bg-blue-50 text-blue-700 font-semibold'
                      : 'border-slate-300 bg-white hover:border-slate-400 text-slate-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    {itensSelecionados.length > 0 ? (
                      <>
                        <Plus className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Adicionar outro item diferente...</span>
                      </>
                    ) : (
                      <span>Toque para buscar e selecionar equipamentos...</span>
                    )}
                  </span>

                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      dropdownAberto ? 'rotate-180 text-blue-600' : 'text-slate-500'
                    }`}
                  />
                </button>

                {dropdownAberto ? (
                  <div className="absolute z-20 mt-1.5 w-full rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
                    <div className="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={buscaEquipamento}
                          onChange={(e) => setBuscaEquipamento(e.target.value)}
                          placeholder="Filtrar equipamento pelo nome..."
                          autoFocus
                          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      {itensSelecionados.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownAberto(false);
                            setBuscaEquipamento('');
                          }}
                          className="shrink-0 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-2 transition"
                        >
                          Pronto ({itensSelecionados.length})
                        </button>
                      ) : null}
                    </div>

                    <div className="px-3 py-1.5 bg-slate-50/70 border-b border-slate-100 text-[11px] text-slate-500">
                      Toque em quantos itens diferentes quiser incluir na mesma nota:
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
                          const jaSelecionado = idsSelecionadosSet.has(item.id);

                          return (
                            <button
                              key={item.id}
                              type="button"
                              disabled={semSaldo}
                              onClick={() =>
                                adicionarOuAlternarEquipamento(item, false)
                              }
                              className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm transition ${
                                semSaldo
                                  ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                                  : jaSelecionado
                                  ? 'bg-blue-50/90 text-blue-950 font-semibold'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                    jaSelecionado
                                      ? 'bg-blue-600 border-blue-600 text-white'
                                      : semSaldo
                                      ? 'border-slate-200 bg-slate-100'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {jaSelecionado ? (
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  ) : null}
                                </span>

                                <span className="truncate">{item.nome}</span>
                              </div>

                              <span
                                className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                  semSaldo
                                    ? 'bg-red-100 text-red-700'
                                    : jaSelecionado
                                    ? 'bg-blue-600 text-white'
                                    : estoqueBaixo
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {semSaldo
                                  ? 'Esgotado'
                                  : jaSelecionado
                                  ? `Selecionado (${item.quantidade} disp.)`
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
                ) : null}
              </div>
            </div>

            {/* Campo extra quando for Empréstimo Temporário: Previsão de Devolução */}
            {modoEmprestimo ? (
              <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wide text-violet-900 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-violet-700" />
                    Previsão de Devolução (Opcional)
                  </label>
                  {previsaoDevolucao ? (
                    <button
                      type="button"
                      onClick={() => setPrevisaoDevolucao('')}
                      className="text-[11px] font-semibold text-violet-700 hover:underline"
                    >
                      Limpar data
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'Hoje', dias: 0 },
                    { label: 'Amanhã', dias: 1 },
                    { label: '+3 dias', dias: 3 },
                    { label: '+7 dias', dias: 7 },
                  ].map((atalho) => {
                    const valorData = somarDiasIso(atalho.dias);
                    const selecionado = previsaoDevolucao === valorData;
                    return (
                      <button
                        key={atalho.label}
                        type="button"
                        onClick={() => setPrevisaoDevolucao(valorData)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          selecionado
                            ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                            : 'bg-white border-violet-200 text-violet-800 hover:bg-violet-100/70'
                        }`}
                      >
                        {atalho.label}
                      </button>
                    );
                  })}

                  <input
                    type="date"
                    value={previsaoDevolucao}
                    onChange={(e) => setPrevisaoDevolucao(e.target.value)}
                    className="ml-auto rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-violet-600"
                  />
                </div>
              </div>
            ) : null}

            {/* 2. Secretaria / Setor de Destino com Chips Rápidos + Opção Outro */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                2. Secretaria / Setor de Destino *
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
                  + Outro Setor / Evento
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
                  placeholder={
                    modoEmprestimo
                      ? 'Ex: Evento Saúde, Auditório, Secretaria...'
                      : 'Selecione acima ou digite a secretaria/setor...'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* 3. Nome do Recebedor */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                3. Nome de Quem Está Retirando *
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recebedor}
                  onChange={(e) => setRecebedor(e.target.value)}
                  placeholder="Ex: Maria Souza (Matrícula / Cargo / Telefone)"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* 4. Observação Opcional */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                4. Observação (Opcional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  rows={2}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder={
                    modoEmprestimo
                      ? 'Ex: Empréstimo p/ evento no ginásio, acompanha cabos...'
                      : 'Ex: Patrimônio/Tombamento nº 04582, Nº de Série, Chamado #112...'
                  }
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
              disabled={enviando || itensSelecionados.length === 0}
              className={`w-full flex items-center justify-center gap-2.5 rounded-2xl active:scale-[0.99] text-white font-bold py-4 px-5 text-base shadow-lg transition disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed ${
                modoEmprestimo
                  ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-600/25'
                  : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/25'
              }`}
            >
              {enviando ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>
                    {modoEmprestimo
                      ? 'Registrando Empréstimo...'
                      : 'Registrando Saída...'}
                  </span>
                </>
              ) : modoEmprestimo ? (
                <>
                  <CalendarClock className="w-5 h-5" />
                  <span>
                    Confirmar Empréstimo
                    {itensSelecionados.length > 1
                      ? ` (${itensSelecionados.length} itens)`
                      : ''}{' '}
                    e Gerar Termo
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    Confirmar Saída
                    {itensSelecionados.length > 1
                      ? ` (${itensSelecionados.length} itens)`
                      : ''}{' '}
                    e Gerar Nota
                  </span>
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Painel Lateral Exclusivo para Computador (lg >= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:col-span-5 gap-5">
        {/* Card 1: Seleção Rápida de Múltiplos Equipamentos */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Seleção Rápida do Estoque
              </h3>
            </div>
            <button
              type="button"
              onClick={onIrParaEstoque}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition"
            >
              <span>Gerenciar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 mb-3">
            Clique em um ou mais itens abaixo para adicioná-los à entrega:
          </p>

          {itens.length > 0 ? (
            <>
              <div className="relative mb-3">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={buscaLateral}
                  onChange={(e) => setBuscaLateral(e.target.value)}
                  placeholder="Filtrar catálogo rápido..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {itensPainelLateral.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Nenhum equipamento encontrado.
                  </p>
                ) : (
                  itensPainelLateral.map((item) => {
                    const semSaldo = item.quantidade <= 0;
                    const estoqueBaixo = !semSaldo && item.quantidade <= item.estoque_minimo;
                    const selecionado = idsSelecionadosSet.has(item.id);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={semSaldo}
                        onClick={() => adicionarOuAlternarEquipamento(item, false)}
                        className={`w-full flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                          semSaldo
                            ? 'border-slate-100 bg-slate-50/70 text-slate-400 cursor-not-allowed'
                            : selecionado
                            ? 'border-blue-500 bg-blue-50/80 text-blue-950 shadow-sm'
                            : 'border-slate-200/80 bg-white hover:border-blue-300 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              selecionado
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : semSaldo
                                ? 'border-slate-200 bg-slate-100'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {selecionado ? (
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            ) : null}
                          </span>
                          <span className="text-xs font-semibold truncate">
                            {item.nome}
                          </span>
                        </div>

                        <span
                          className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            semSaldo
                              ? 'bg-red-100 text-red-700'
                              : selecionado
                              ? 'bg-blue-600 text-white'
                              : estoqueBaixo
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          }`}
                        >
                          {semSaldo ? '0 un.' : `${item.quantidade} un.`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 py-3">
              Cadastre itens na aba Estoque para visualizá-los aqui.
            </p>
          )}
        </div>

        {/* Card 2: Últimas Saídas / Empréstimos Recentes */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Últimas Entregas Emitidas
              </h3>
            </div>
            {onIrParaHistorico ? (
              <button
                type="button"
                onClick={onIrParaHistorico}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition"
              >
                <span>Histórico</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {ultimasEntregas.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl">
              Nenhuma entrega registrada ainda.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {ultimasEntregas.map((mov) => {
                const ehEmp = mov.tipo === 'EMPRESTIMO';
                return (
                  <div
                    key={mov.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono font-bold text-slate-400">
                          #{String(mov.lote_id ?? mov.id).padStart(4, '0')}
                        </span>
                        {ehEmp ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-violet-100 text-violet-800 shrink-0">
                            EMP
                          </span>
                        ) : null}
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {mov.item_nome}
                        </span>
                        <span className="text-[11px] font-bold text-blue-700 shrink-0">
                          ({mov.quantidade}x)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {mov.secretaria || '—'} • {mov.recebedor || '—'} •{' '}
                        {formatarDataCurta(mov.criado_em)}
                      </p>
                    </div>

                    {onAbrirComprovante ? (
                      <button
                        type="button"
                        onClick={() =>
                          onAbrirComprovante(montarComprovanteDeMov(mov))
                        }
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition"
                      >
                        <Receipt className="w-3 h-3" />
                        <span>Nota</span>
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

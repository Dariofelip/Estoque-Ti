'use client';

import React from 'react';
import { X, Printer, MessageCircle, MonitorCheck } from 'lucide-react';
import { DadosComprovante, ItemComprovante } from '@/types/estoque';

interface ReceiptModalProps {
  comprovante: DadosComprovante | null;
  onClose: () => void;
}

function formatarDataHoraCompleta(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatarDataSimples(dataIso?: string | null): string | null {
  if (!dataIso) return null;
  const partes = dataIso.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return dataIso;
}

export default function ReceiptModal({ comprovante, onClose }: ReceiptModalProps) {
  if (!comprovante) return null;

  const tipoDoc = comprovante.tipo ?? 'SAIDA';
  const ehEmprestimo = tipoDoc === 'EMPRESTIMO';
  const ehDevolucao = tipoDoc === 'DEVOLUCAO';

  const listaItens: ItemComprovante[] =
    comprovante.itens && comprovante.itens.length > 0
      ? comprovante.itens
      : [{ item_nome: comprovante.item_nome, quantidade: comprovante.quantidade }];

  const multiplosItens = listaItens.length > 1;
  const totalUnidades = listaItens.reduce((acc, i) => acc + i.quantidade, 0);

  const protocoloFormatado = `#${String(comprovante.id).padStart(5, '0')}`;
  const protocoloOrigemFormatado = comprovante.movimentacao_origem_id
    ? `#${String(comprovante.movimentacao_origem_id).padStart(5, '0')}`
    : null;
  const dataHoraFormatada = formatarDataHoraCompleta(comprovante.criado_em);
  const previsaoFormatada = formatarDataSimples(comprovante.previsao_devolucao);

  const condicaoTexto =
    comprovante.condicao_devolucao === 'COM_DEFEITO'
      ? 'Com defeito / avaria'
      : 'Em boas condições';

  const handleEnviarWhatsApp = () => {
    const tituloWhats = ehDevolucao
      ? '*COMPROVANTE DE DEVOLUÇÃO DE EQUIPAMENTO - TI*'
      : ehEmprestimo
      ? '*TERMO DE EMPRÉSTIMO TEMPORÁRIO - TI*'
      : '*COMPROVANTE DE ENTREGA DE EQUIPAMENTO - TI*';

    const blocoItens = multiplosItens
      ? [
          `*Itens (${listaItens.length} tipos / ${totalUnidades} unid.):*`,
          ...listaItens.map((i) => `• ${i.quantidade}x ${i.item_nome}`),
        ]
      : [
          `*Equipamento:* ${listaItens[0].item_nome}`,
          `*Quantidade:* ${listaItens[0].quantidade} unid.`,
        ];

    const linhas = [
      tituloWhats,
      '----------------------------------------',
      `*Protocolo:* ${protocoloFormatado}`,
      ...(ehDevolucao && protocoloOrigemFormatado
        ? [`*Ref. Protocolo Original:* ${protocoloOrigemFormatado}`]
        : []),
      `*Data/Hora:* ${dataHoraFormatada}`,
      ...blocoItens,
      `*Secretaria/Setor:* ${comprovante.secretaria}`,
      ehDevolucao
        ? `*Devolvido por:* ${comprovante.recebedor}`
        : `*Recebedor:* ${comprovante.recebedor}`,
      ehDevolucao
        ? `*Recebido na TI por:* ${comprovante.usuario_ti}`
        : `*Entregue por (TI):* ${comprovante.usuario_ti}`,
      ...(ehEmprestimo && previsaoFormatada
        ? [`*Previsão de Devolução:* ${previsaoFormatada}`]
        : []),
      ...(ehDevolucao ? [`*Condição na Devolução:* ${condicaoTexto}`] : []),
      comprovante.observacao
        ? `*Observação:* ${comprovante.observacao}`
        : '*Observação:* —',
      '----------------------------------------',
      '_Controle Interno de Estoque e Cessão de TI_',
    ];

    const texto = encodeURIComponent(linhas.join('\n'));
    window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
  };

  const handleImprimir = () => {
    window.print();
  };

  const badgeTopo = ehDevolucao
    ? {
        texto: 'Comprovante de Devolução',
        classe: 'text-teal-800 bg-teal-100',
      }
    : ehEmprestimo
    ? {
        texto: 'Termo de Empréstimo Emitido',
        classe: 'text-violet-800 bg-violet-100',
      }
    : {
        texto: 'Nota de Entrega Emitida',
        classe: 'text-emerald-700 bg-emerald-100',
      };

  const tituloPrincipal = ehDevolucao
    ? 'COMPROVANTE DE DEVOLUÇÃO DE EQUIPAMENTO'
    : ehEmprestimo
    ? 'TERMO DE EMPRÉSTIMO TEMPORÁRIO DE EQUIPAMENTO'
    : 'TERMO DE ENTREGA / CESSÃO DE EQUIPAMENTO';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto print-receipt-root">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto flex flex-col print-receipt-card">
        {/* Barra Superior do Modal (oculta na impressão) */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50 no-print">
          <span
            className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${badgeTopo.classe}`}
          >
            {badgeTopo.texto}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comprovante"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo Institucional do Recibo (visível na tela e na impressão) */}
        <div className="p-6 sm:p-7 space-y-5 bg-white text-slate-900">
          {/* Cabeçalho do Recibo */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <MonitorCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Administração Pública • Setor de Tecnologia da Informação
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug mt-0.5">
                  {tituloPrincipal}
                </h2>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Protocolo
              </span>
              <span className="block text-lg font-mono font-extrabold text-slate-900">
                {protocoloFormatado}
              </span>
            </div>
          </div>

          {/* Dados da Movimentação */}
          <div className="rounded-xl border border-slate-300 divide-y divide-slate-200 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {ehDevolucao && protocoloOrigemFormatado
                    ? 'Protocolo / Ref. Origem'
                    : 'Protocolo'}
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {ehDevolucao && protocoloOrigemFormatado
                    ? `${protocoloFormatado} (Ref. ${protocoloOrigemFormatado})`
                    : protocoloFormatado}
                </span>
              </div>
              <div className="p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Data e Hora da Emissão
                </span>
                <span className="font-semibold text-slate-900">{dataHoraFormatada}</span>
              </div>
            </div>

            {/* Bloco de Equipamento Único ou Lista de Múltiplos Equipamentos */}
            {multiplosItens ? (
              <div className="bg-slate-50/70">
                <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {ehEmprestimo
                      ? `Equipamentos Emprestados (${listaItens.length} itens)`
                      : `Equipamentos / Materiais Entregues (${listaItens.length} itens)`}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Qtd.
                  </span>
                </div>

                <div className="divide-y divide-slate-200/80">
                  {listaItens.map((item, idx) => (
                    <div
                      key={`${item.item_nome}-${idx}`}
                      className="px-3 py-2.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-bold text-slate-900 text-sm">
                        {idx + 1}. {item.item_nome}
                      </span>
                      <span className="font-extrabold text-slate-900 shrink-0">
                        {item.quantidade} un.
                      </span>
                    </div>
                  ))}
                </div>

                <div className="px-3 py-2 bg-slate-100/80 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">
                    Total de volumes/unidades
                  </span>
                  <span className="font-extrabold text-slate-900">
                    {totalUnidades} un.
                  </span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 divide-x divide-slate-200 bg-slate-50/70">
                <div className="col-span-2 p-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {ehDevolucao
                      ? 'Equipamento / Material Devolvido'
                      : ehEmprestimo
                      ? 'Equipamento / Material Emprestado'
                      : 'Equipamento / Material Entregue'}
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {listaItens[0].item_nome}
                  </span>
                </div>
                <div className="p-3 text-center">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Quantidade
                  </span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {listaItens[0].quantidade} un.
                  </span>
                </div>
              </div>
            )}

            {ehEmprestimo && previsaoFormatada ? (
              <div className="p-3 bg-violet-50/50">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-700">
                  Data Prevista para Devolução
                </span>
                <span className="font-extrabold text-violet-950">
                  {previsaoFormatada}
                </span>
              </div>
            ) : null}

            {ehDevolucao ? (
              <div className="p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Condição do Equipamento na Devolução
                </span>
                <span
                  className={`font-extrabold ${
                    comprovante.condicao_devolucao === 'COM_DEFEITO'
                      ? 'text-red-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {condicaoTexto}
                </span>
              </div>
            ) : null}

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Secretaria / Setor
              </span>
              <span className="font-bold text-slate-900">{comprovante.secretaria}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {ehDevolucao
                  ? 'Servidor / Responsável pela Devolução'
                  : 'Recebedor (Servidor Responsável)'}
              </span>
              <span className="font-bold text-slate-900">{comprovante.recebedor}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {ehDevolucao
                  ? 'Recebido na TI por (Técnico)'
                  : 'Entregue por (Técnico TI)'}
              </span>
              <span className="font-medium text-slate-800">{comprovante.usuario_ti}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {ehDevolucao
                  ? 'Detalhes / Observação da Devolução'
                  : 'Observação / Patrimônio / Tombamento'}
              </span>
              <span className="text-slate-800 whitespace-pre-wrap">
                {comprovante.observacao || '—'}
              </span>
            </div>
          </div>

          {/* Declaração e Linha para Assinatura Física */}
          <div className="pt-2 space-y-8">
            <p className="text-[11px] text-slate-600 leading-relaxed text-justify">
              {ehDevolucao
                ? 'Certificamos a devolução ao Setor de Tecnologia da Informação do(s) equipamento(s) / material(is) discriminado(s) acima, nas condições registradas neste comprovante.'
                : ehEmprestimo
                ? 'Declaro ter recebido por EMPRÉSTIMO TEMPORÁRIO do Setor de Tecnologia da Informação o(s) equipamento(s) discriminado(s) acima, em perfeitas condições de uso, comprometendo-me a zelar por sua guarda e restituí-lo(s) ao término da atividade/evento.'
                : 'Declaro ter recebido do Setor de Tecnologia da Informação o(s) equipamento(s) / material(is) discriminado(s) acima, em perfeitas condições de uso, para atendimento às demandas da secretaria/setor informado.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6">
              <div className="text-center">
                <div className="border-t border-slate-800 pt-2">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {comprovante.recebedor}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    {ehDevolucao
                      ? 'Assinatura de Quem Devolveu'
                      : 'Assinatura do Recebedor'}
                  </p>
                </div>
              </div>

              <div className="text-center">
                <div className="border-t border-slate-800 pt-2">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {comprovante.usuario_ti}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    {ehDevolucao
                      ? 'Recebido por (Equipe TI)'
                      : 'Responsável pela Entrega (TI)'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé com Botões de Ação (oculto na impressão) */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-2.5 no-print">
          <button
            type="button"
            onClick={handleEnviarWhatsApp}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold py-3.5 px-4 text-sm shadow-md shadow-emerald-600/20 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Enviar no WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleImprimir}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold py-3.5 px-4 text-sm shadow-md transition"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / Salvar PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { X, Printer, MessageCircle, MonitorCheck } from 'lucide-react';
import { DadosComprovante } from '@/types/estoque';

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

export default function ReceiptModal({ comprovante, onClose }: ReceiptModalProps) {
  if (!comprovante) return null;

  const protocoloFormatado = `#${String(comprovante.id).padStart(5, '0')}`;
  const dataHoraFormatada = formatarDataHoraCompleta(comprovante.criado_em);

  const handleEnviarWhatsApp = () => {
    const linhas = [
      '*COMPROVANTE DE ENTREGA DE EQUIPAMENTO - TI*',
      '----------------------------------------',
      `*Protocolo:* ${protocoloFormatado}`,
      `*Data/Hora:* ${dataHoraFormatada}`,
      `*Equipamento:* ${comprovante.item_nome}`,
      `*Quantidade:* ${comprovante.quantidade} unid.`,
      `*Secretaria/Destino:* ${comprovante.secretaria}`,
      `*Recebedor:* ${comprovante.recebedor}`,
      `*Entregue por (TI):* ${comprovante.usuario_ti}`,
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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto print-receipt-root">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto flex flex-col print-receipt-card">
        {/* Barra Superior do Modal (oculta na impressão) */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50 no-print">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
            Nota de Entrega Emitida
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
                  TERMO DE ENTREGA / CESSÃO DE EQUIPAMENTO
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
                  Protocolo de Saída
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {protocoloFormatado}
                </span>
              </div>
              <div className="p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Data e Hora da Emissão
                </span>
                <span className="font-semibold text-slate-900">{dataHoraFormatada}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200 bg-slate-50/70">
              <div className="col-span-2 p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Equipamento / Material Entregue
                </span>
                <span className="text-base font-extrabold text-slate-900">
                  {comprovante.item_nome}
                </span>
              </div>
              <div className="p-3 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Quantidade
                </span>
                <span className="text-lg font-extrabold text-slate-900">
                  {comprovante.quantidade} un.
                </span>
              </div>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Secretaria / Setor de Destino
              </span>
              <span className="font-bold text-slate-900">{comprovante.secretaria}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Recebedor (Servidor Responsável)
              </span>
              <span className="font-bold text-slate-900">{comprovante.recebedor}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Entregue por (Técnico TI)
              </span>
              <span className="font-medium text-slate-800">{comprovante.usuario_ti}</span>
            </div>

            <div className="p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Observação / Patrimônio / Tombamento
              </span>
              <span className="text-slate-800 whitespace-pre-wrap">
                {comprovante.observacao || '—'}
              </span>
            </div>
          </div>

          {/* Declaração e Linha para Assinatura Física */}
          <div className="pt-2 space-y-8">
            <p className="text-[11px] text-slate-600 leading-relaxed text-justify">
              Declaro ter recebido do Setor de Tecnologia da Informação o(s) equipamento(s) /
              material(is) discriminado(s) acima, em perfeitas condições de uso, para
              atendimento às demandas da secretaria/setor informado.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6">
              <div className="text-center">
                <div className="border-t border-slate-800 pt-2">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {comprovante.recebedor}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Assinatura do Recebedor
                  </p>
                </div>
              </div>

              <div className="text-center">
                <div className="border-t border-slate-800 pt-2">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {comprovante.usuario_ti}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Responsável pela Entrega (TI)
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

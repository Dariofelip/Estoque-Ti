'use client';

import React from 'react';
import { Send, Package, History } from 'lucide-react';
import { AbaAtiva } from '@/types/estoque';

interface BottomNavProps {
  abaAtiva: AbaAtiva;
  onChangeAba: (aba: AbaAtiva) => void;
  alertasEstoqueCount: number;
}

export default function BottomNav({
  abaAtiva,
  onChangeAba,
  alertasEstoqueCount,
}: BottomNavProps) {
  const abas: {
    id: AbaAtiva;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'saida',
      label: 'Saída Rápida',
      icon: Send,
    },
    {
      id: 'estoque',
      label: 'Estoque',
      icon: Package,
      badge: alertasEstoqueCount > 0 ? alertasEstoqueCount : undefined,
    },
    {
      id: 'historico',
      label: 'Histórico',
      icon: History,
    },
  ];

  return (
    <nav
      aria-label="Navegação principal mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pb-safe no-print"
    >
      <div className="max-w-2xl mx-auto grid grid-cols-3">
        {abas.map((aba) => {
          const Icon = aba.icon;
          const ativa = abaAtiva === aba.id;

          return (
            <button
              key={aba.id}
              type="button"
              onClick={() => onChangeAba(aba.id)}
              className={`relative flex flex-col items-center justify-center py-2.5 px-2 transition ${
                ativa
                  ? 'text-blue-600 font-semibold'
                  : 'text-slate-500 hover:text-slate-800 font-medium'
              }`}
            >
              {ativa && (
                <span className="absolute top-0 inset-x-6 h-0.5 rounded-b-full bg-blue-600" />
              )}

              <div className="relative">
                <Icon className={`w-5 h-5 ${ativa ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                {aba.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                    {aba.badge > 99 ? '99+' : aba.badge}
                  </span>
                )}
              </div>

              <span className="text-[11px] mt-1 leading-none">{aba.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

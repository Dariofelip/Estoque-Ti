'use client';

import React, { useState } from 'react';
import {
  LogOut,
  MonitorCheck,
  RefreshCw,
  Users,
  Send,
  Package,
  History,
} from 'lucide-react';
import { AbaAtiva } from '@/types/estoque';

interface HeaderProps {
  nomeTecnico: string;
  emailTecnico: string;
  avatarUrl?: string | null;
  isAdmin?: boolean;
  abaAtiva: AbaAtiva;
  onChangeAba: (aba: AbaAtiva) => void;
  alertasEstoqueCount: number;
  atualizando: boolean;
  onRefresh: () => void;
  onOpenEquipe?: () => void;
  onSignOut: () => Promise<void>;
}

export default function Header({
  nomeTecnico,
  emailTecnico,
  avatarUrl,
  isAdmin = false,
  abaAtiva,
  onChangeAba,
  alertasEstoqueCount,
  atualizando,
  onRefresh,
  onOpenEquipe,
  onSignOut,
}: HeaderProps) {
  const [imgError, setImgError] = useState(false);

  const iniciais = nomeTecnico
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? '')
    .join('');

  const abasDesktop: {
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
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-6 lg:px-8 py-2.5 md:py-3 no-print">
      <div className="max-w-2xl md:max-w-6xl mx-auto flex items-center justify-between gap-3">
        {/* Identidade do Sistema */}
        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
            <MonitorCheck className="w-5 h-5 text-blue-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm md:text-base font-bold text-slate-900 truncate leading-tight">
              Estoque TI
            </h1>
            <p className="text-[11px] text-slate-500 truncate leading-tight md:hidden">
              {nomeTecnico || emailTecnico}
            </p>
            <p className="hidden md:block text-xs text-slate-500 truncate leading-tight">
              Controle de Almoxarifado &amp; Cessão
            </p>
          </div>
        </div>

        {/* Navegação Superior Exclusiva para Tablet / Computador */}
        <nav
          aria-label="Navegação principal desktop"
          className="hidden md:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80"
        >
          {abasDesktop.map((aba) => {
            const Icon = aba.icon;
            const ativa = abaAtiva === aba.id;

            return (
              <button
                key={aba.id}
                type="button"
                onClick={() => onChangeAba(aba.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs lg:text-sm font-semibold transition ${
                  ativa
                    ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{aba.label}</span>
                {aba.badge !== undefined ? (
                  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center">
                    {aba.badge > 99 ? '99+' : aba.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Ações e Perfil */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {isAdmin && onOpenEquipe ? (
            <button
              type="button"
              onClick={onOpenEquipe}
              title="Gerenciar equipe autorizada"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-95 px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-semibold text-blue-700 transition"
            >
              <Users className="w-3.5 h-3.5 md:w-4 md:h-4" />
              <span>Equipe</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRefresh}
            disabled={atualizando}
            title="Atualizar dados"
            aria-label="Atualizar dados"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${atualizando ? 'animate-spin text-blue-600' : ''}`}
            />
          </button>

          <div className="flex items-center gap-2 pl-0.5 md:pl-2 md:border-l md:border-slate-200">
            {avatarUrl && !imgError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={nomeTecnico}
                onError={() => setImgError(true)}
                referrerPolicy="no-referrer"
                className="w-8 h-8 md:w-9 md:h-9 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200">
                {iniciais || 'TI'}
              </div>
            )}

            <div className="hidden lg:block max-w-[150px]">
              <p className="text-xs font-semibold text-slate-800 truncate leading-tight">
                {nomeTecnico}
              </p>
              <p className="text-[11px] text-slate-400 truncate leading-tight">
                {isAdmin ? 'Administrador' : 'Técnico TI'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-95 px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-medium text-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-500" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
}

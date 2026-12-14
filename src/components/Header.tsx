'use client';

import React, { useState } from 'react';
import { LogOut, MonitorCheck, RefreshCw, Users } from 'lucide-react';

interface HeaderProps {
  nomeTecnico: string;
  emailTecnico: string;
  avatarUrl?: string | null;
  isAdmin?: boolean;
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

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-2.5 no-print">
      <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <MonitorCheck className="w-5 h-5 text-blue-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 truncate leading-tight">
              Estoque TI
            </h1>
            <p className="text-[11px] text-slate-500 truncate leading-tight">
              {nomeTecnico || emailTecnico}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdmin && onOpenEquipe ? (
            <button
              type="button"
              onClick={onOpenEquipe}
              title="Gerenciar equipe autorizada"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition"
            >
              <Users className="w-3.5 h-3.5" />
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
            <RefreshCw className={`w-4 h-4 ${atualizando ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          {avatarUrl && !imgError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={nomeTecnico}
              onError={() => setImgError(true)}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200">
              {iniciais || 'TI'}
            </div>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-95 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-500" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
}

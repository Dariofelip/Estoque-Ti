'use client';

import React, { useState } from 'react';
import { ShieldAlert, LogOut, RefreshCw, Mail } from 'lucide-react';

interface RestrictedScreenProps {
  email: string;
  onSignOut: () => Promise<void>;
  onRetryCheck: () => Promise<void>;
}

export default function RestrictedScreen({
  email,
  onSignOut,
  onRetryCheck,
}: RestrictedScreenProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    await onSignOut();
    setSigningOut(false);
  };

  const handleRetry = async () => {
    setRetrying(true);
    await onRetryCheck();
    setRetrying(false);
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-5 py-10 bg-slate-100">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-red-100 p-7 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-100 mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">
          Acesso Restrito à Equipe de TI
        </h1>

        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Sua conta Google foi autenticada, mas este endereço de e-mail não consta na lista de
          técnicos autorizados do sistema.
        </p>

        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-center gap-2 text-sm font-medium text-slate-800 break-all">
          <Mail className="w-4 h-4 text-slate-500 shrink-0" />
          <span>{email}</span>
        </div>

        <p className="mt-4 text-xs text-slate-500 leading-relaxed">
          Solicite ao administrador de TI a inclusão do seu e-mail na tabela{' '}
          <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
            usuarios_autorizados
          </code>{' '}
          no Supabase.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-semibold py-3.5 px-4 text-sm shadow-sm transition disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>{signingOut ? 'Saindo...' : 'Sair / Trocar Conta'}</span>
          </button>

          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2.5 px-4 text-xs transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>{retrying ? 'Verificando...' : 'Já fui autorizado, verificar novamente'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

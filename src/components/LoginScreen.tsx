'use client';

import React, { useState } from 'react';
import { MonitorCheck, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar a autenticação com o Google.'
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-5 py-10 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 p-7">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 mb-4">
            <MonitorCheck className="w-8 h-8" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            Setor Público • Uso Interno TI
          </span>

          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Estoque &amp; Cessão de TI
          </h1>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            Controle rápido de almoxarifado, entregas para secretarias e emissão de nota digital.
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Configuração pendente</p>
              <p className="mt-0.5 text-amber-700">
                Defina <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> e{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> no ambiente.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-5 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="mt-7 w-full flex items-center justify-center gap-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold py-3.5 px-4 text-sm shadow-md transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Redirecionando ao Google...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.2-.9 2.3-2 3l3.2 2.5c1.9-1.7 3-4.3 3-7.4 0-.7-.1-1.4-.2-2H12z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.8 8 22 12 22z"
                />
                <path
                  fill="#4A90E2"
                  d="M6.2 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.3-2.6z"
                />
                <path
                  fill="#FBBC05"
                  d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.2 2.9 7.6l3.3 2.6C7 7.7 9.3 5.9 12 5.9z"
                />
              </svg>
              <span>Entrar com Google</span>
            </>
          )}
        </button>

        <p className="mt-5 text-center text-[11px] text-slate-400">
          Acesso permitido somente para e-mails cadastrados na tabela de equipe de TI.
        </p>
      </div>
    </div>
  );
}

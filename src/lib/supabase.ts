import { createClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(rawUrl?: string): string {
  if (!rawUrl || !rawUrl.trim()) {
    return 'https://placeholder-project.supabase.co';
  }
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

// Remove eventuais tokens antigos que tenham ficado gravados em localStorage
if (typeof window !== 'undefined') {
  try {
    const chavesAntigas: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const chave = window.localStorage.key(i);
      if (chave && chave.startsWith('sb-') && chave.includes('-auth-token')) {
        chavesAntigas.push(chave);
      }
    }
    chavesAntigas.forEach((chave) => window.localStorage.removeItem(chave));
  } catch {
    // Ignora caso o acesso ao localStorage esteja restrito no navegador
  }
}

// Armazena a sessão apenas em sessionStorage (memória da aba aberta):
// mantém o login ao dar F5, mas encerra automaticamente ao fechar a aba ou o navegador.
const sessionOnlyStorage = {
  getItem: (key: string): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Ignora falhas de quota/modo restrito
    }
  },
  removeItem: (key: string): void => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignora falhas de modo restrito
    }
  },
};

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || 'placeholder-anon-key';

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder-project') &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('seu-projeto-id')
);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storage: sessionOnlyStorage,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

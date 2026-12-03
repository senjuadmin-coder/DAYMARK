import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { isSupabaseConfigured, missingSupabaseEnvVars, supabase } from '../lib/supabase';

interface AuthGateProps {
  onAuthenticated?: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#181715]">
        <header className="border-b border-[#E5E1D8] bg-[#FAF8F5]">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-10 h-16 flex items-center justify-between">
            <span className="font-serif text-[22px] font-semibold tracking-[-0.02em] text-[#181715]">
              Daymark
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9C968B]">
              Supabase Setup Required
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-[560px] bg-[#F8F6F0] border border-[#E8E4DA] rounded-sm p-8 space-y-6">
            <div className="pb-4 border-b border-[#E5E1D8]">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#C85A32]">
                Environment Configuration
              </span>
              <h1 className="mt-2 font-serif text-[30px] leading-[38px] font-semibold text-[#181715]">
                Connect Your Supabase Ledger
              </h1>
              <p className="mt-2 text-[14px] leading-[22px] text-[#5E5A54]">
                Daymark persists all commitments, folios, agenda anchors, and daily marginalia in
                Supabase with per-user Row Level Security. Configure the client environment
                variables below to continue.
              </p>
            </div>

            <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-sm p-4 space-y-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#181715]">
                <KeyRound className="w-3.5 h-3.5 text-[#C85A32]" aria-hidden="true" />
                <span>Missing Vite Environment Variables</span>
              </div>
              <ul className="space-y-1.5 pt-1 font-mono text-[12.5px] text-[#5E5A54]">
                {missingSupabaseEnvVars.map((varName) => (
                  <li key={varName} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" aria-hidden="true" />
                    <span className="text-[#181715] font-medium">{varName}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 text-[13px] leading-[20px] text-[#5E5A54]">
              <p className="font-semibold text-[#181715]">Setup checklist:</p>
              <ol className="list-decimal pl-5 space-y-1">
                <li>
                  Add <code className="font-mono text-[12px] text-[#181715]">VITE_SUPABASE_URL</code>{' '}
                  and{' '}
                  <code className="font-mono text-[12px] text-[#181715]">VITE_SUPABASE_ANON_KEY</code>{' '}
                  to your environment (see <code className="font-mono text-[12px]">.env.example</code>).
                </li>
                <li>
                  Run <code className="font-mono text-[12px] text-[#181715]">supabase/migrations/001_daymark_schema.sql</code>{' '}
                  in your Supabase SQL Editor.
                </li>
                <li>Reload the application once environment variables are saved.</li>
              </ol>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        onAuthenticated?.();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          onAuthenticated?.();
        } else {
          setInfoMsg(
            'Account created. Check your inbox to confirm your email address, then sign in.'
          );
          setMode('signin');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#181715]">
      <header className="border-b border-[#E5E1D8] bg-[#FAF8F5]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-10 h-16 flex items-center justify-between">
          <span className="font-serif text-[22px] font-semibold tracking-[-0.02em] text-[#181715]">
            Daymark
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5E5A54]">
            Editorial Daily Planner &amp; Studio
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[440px] bg-[#F8F6F0] border border-[#E8E4DA] rounded-sm p-8 space-y-6">
          <div className="pb-4 border-b border-[#E5E1D8]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5E5A54]">
              Studio Access
            </span>
            <h1 className="mt-2 font-serif text-[30px] leading-[38px] font-semibold text-[#181715]">
              {mode === 'signin' ? 'Open Your Ledger' : 'Create Studio Account'}
            </h1>
            <p className="mt-1.5 font-serif italic text-[15px] text-[#5E5A54]">
              {mode === 'signin'
                ? 'Sign in to access your daily broadsheet, folios, and reflections.'
                : 'Establish your private editorial workspace backed by Supabase.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF8F5] border border-[#E5E1D8] rounded-sm">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-1.5 text-[12px] font-semibold rounded-sm transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#181715] text-[#FAF8F5]'
                  : 'text-[#5E5A54] hover:text-[#181715]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-1.5 text-[12px] font-semibold rounded-sm transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#181715] text-[#FAF8F5]'
                  : 'text-[#5E5A54] hover:text-[#181715]'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 bg-[#FFDAD6]/40 border border-[#BA1A1A]/40 rounded-sm text-[13px] text-[#93000A]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 bg-[#EBF1EC] border border-[#6B7F6E]/40 rounded-sm text-[13px] text-[#181715]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#6B7F6E]" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="auth-email"
                className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5E5A54] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="editor@studio.org"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF8F5] border border-[#E5E1D8] focus:border-[1.5px] focus:border-[#C85A32] rounded-sm text-[#181715] placeholder:text-[#9C968B]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5E5A54] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF8F5] border border-[#E5E1D8] focus:border-[1.5px] focus:border-[#C85A32] rounded-sm text-[#181715] placeholder:text-[#9C968B]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#181715] text-[#FAF8F5] hover:bg-[#C85A32] disabled:opacity-60 rounded-sm text-[13px] font-semibold transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {isSubmitting
                  ? 'Authenticating...'
                  : mode === 'signin'
                  ? 'Sign In to Ledger'
                  : 'Create Studio Account'}
              </span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { validateAuthInput } from '../../utils/validation';
import { Lock, Mail, User, ArrowRight, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';

type AuthMode = 'login' | 'signup' | 'reset';

export const AuthScreen: React.FC = () => {
  const { signIn, signUp, resetPassword, enterGuestMode } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const validation = validateAuthInput({ email, password, mode });
    if (!validation.valid) {
      setErrorMsg(Object.values(validation.errors)[0]);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const err = await signIn(email, password);
        if (err) setErrorMsg(err);
      } else if (mode === 'signup') {
        const { error, needsConfirmation } = await signUp(email, password, displayName);
        if (error) {
          setErrorMsg(error);
        } else if (needsConfirmation) {
          setInfoMsg('Account created! Please check your email to confirm your address before signing in.');
          setMode('login');
        }
      } else {
        const err = await resetPassword(email);
        if (err) setErrorMsg(err);
        else setInfoMsg('Password reset instructions have been sent to your email.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#f8f9fc] dark:bg-dark-950 text-neutral-800 dark:text-neutral-100">
      <div className="w-full max-w-md glass-panel rounded-3xl p-8 space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white font-extrabold text-xl shadow-md shadow-brand-500/20">
            T
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-neutral-50">
            TaskMate <span className="text-brand-500">AI</span>
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Student-first productivity workspace
          </p>
        </div>

        {/* Mode Switcher */}
        {mode !== 'reset' && (
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-neutral-100 dark:bg-dark-900 border border-neutral-200/50 dark:border-white/5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Full Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Johnson"
                  className="w-full glass-input pl-10 text-sm"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="w-full glass-input pl-10 text-sm"
                required
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setErrorMsg(null);
                    }}
                    className="text-[11px] font-semibold text-brand-500 hover:text-brand-400 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full glass-input pl-10 text-sm"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-md shadow-brand-500/20 cursor-pointer"
          >
            {submitting ? (
              'Please wait...'
            ) : mode === 'login' ? (
              <>
                Sign In <ArrowRight className="h-4 w-4" />
              </>
            ) : mode === 'signup' ? (
              <>
                Create Account <Sparkles className="h-4 w-4" />
              </>
            ) : (
              'Send Reset Link'
            )}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-xs font-semibold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 py-1 cursor-pointer"
            >
              Back to Sign In
            </button>
          )}
        </form>

        <div className="pt-4 border-t border-neutral-200/50 dark:border-white/10 text-center space-y-2">
          <button
            type="button"
            onClick={enterGuestMode}
            className="text-xs font-semibold text-neutral-500 hover:text-brand-500 dark:text-neutral-400 dark:hover:text-brand-400 transition-colors cursor-pointer"
          >
            Continue in Local Offline Mode
          </button>
        </div>
      </div>
    </div>
  );
};

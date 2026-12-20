import { useState, useEffect, FormEvent } from 'react';
import {
  Lock,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Unlock,
  ArrowLeft,
  Clock,
} from 'lucide-react';

export interface AdminAuthState {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unconfigured';
  authenticated: boolean;
  expiresAt: number | null;
  statusLoadFailed?: boolean;
  locked?: boolean;
  lockedUntil?: number | null;
  remainingAttempts?: number;
}

interface AdminAccessGateProps {
  targetLabel: string;
  targetDescription: string;
  setupDescription?: string;
  footerNote?: string;
  authState: AdminAuthState;
  isCheckingStatus: boolean;
  onAuthenticated: (token: string, mode: 'env' | 'claimed', expiresAt: number | null) => void;
  onRefreshStatus: () => Promise<void>;
  onCancelBack?: () => void;
  cancelBackLabel?: string;
}

export function AdminAccessGate({
  targetLabel,
  targetDescription,
  setupDescription,
  footerNote,
  authState,
  isCheckingStatus,
  onAuthenticated,
  onRefreshStatus,
  onCancelBack,
  cancelBackLabel = "Retour au Masque Chef d'Équipe",
}: AdminAccessGateProps) {
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(
    authState.locked && authState.lockedUntil ? authState.lockedUntil : null
  );
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(
    typeof authState.remainingAttempts === 'number' ? authState.remainingAttempts : null
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (authState.locked && authState.lockedUntil && authState.lockedUntil > Date.now()) {
      setLockedUntil(authState.lockedUntil);
      setRemainingAttempts(0);
    } else if (authState.locked === false) {
      setLockedUntil(null);
      if (typeof authState.remainingAttempts === 'number') {
        setRemainingAttempts(authState.remainingAttempts);
      }
    }
  }, [authState.locked, authState.lockedUntil, authState.remainingAttempts]);

  useEffect(() => {
    if (!lockedUntil) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockedUntil) {
        window.clearInterval(timer);
        setLockedUntil(null);
        setErrorMsg(null);
        setRemainingAttempts(5);
        void onRefreshStatus();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, onRefreshStatus]);

  const remainingLockSec = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - nowMs) / 1000)) : 0;
  const isLockedOut = remainingLockSec > 0;
  const lockMinutes = Math.floor(remainingLockSec / 60);
  const lockSeconds = remainingLockSec % 60;
  const formattedLockCountdown = `${String(lockMinutes).padStart(2, '0')}:${String(lockSeconds).padStart(2, '0')}`;

  const isStatusError = Boolean(authState.statusLoadFailed);
  const isSetupMode = !isStatusError && (!authState.configured || authState.mode === 'unconfigured');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isLockedOut) {
      return;
    }

    if (!password) {
      setErrorMsg('Veuillez saisir le mot de passe.');
      return;
    }

    if (isSetupMode) {
      if (password.length < 4) {
        setErrorMsg('Le mot de passe doit contenir au moins 4 caractères.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('La confirmation ne correspond pas au mot de passe.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = isSetupMode ? '/api/admin-auth/setup' : '/api/admin-auth/login';
      const bodyPayload = isSetupMode
        ? { password, confirmPassword }
        : { password };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.success || !data?.token) {
        if (data?.locked) {
          const until =
            typeof data.lockedUntil === 'number'
              ? data.lockedUntil
              : Date.now() + Number(data.retryAfterSec || 3600) * 1000;
          setLockedUntil(until);
          setRemainingAttempts(0);
          setNowMs(Date.now());
          setPassword('');
        } else if (typeof data?.remainingAttempts === 'number') {
          setRemainingAttempts(data.remainingAttempts);
        }
        if (data?.needsSetup) {
          await onRefreshStatus();
        }
        setErrorMsg(data?.message || 'Autorisation refusée.');
        return;
      }

      setLockedUntil(null);
      setRemainingAttempts(5);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(
        data.token,
        data.mode || (isSetupMode ? 'claimed' : authState.mode),
        data.expiresAt ?? null
      );
    } catch {
      setErrorMsg('Impossible de contacter le serveur de vérification.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isCheckingStatus) {
    return (
      <div className="bg-slate-900 border border-slate-800/90 rounded-xl p-10 flex flex-col items-center justify-center gap-3 text-slate-300 shadow-md shadow-black/25">
        <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
        <span className="text-xs font-medium text-slate-400">
          Vérification de l&apos;autorisation d&apos;accès...
        </span>
      </div>
    );
  }

  if (isStatusError) {
    return (
      <div className="bg-slate-900 border border-rose-500/35 rounded-2xl p-6 sm:p-10 shadow-xl shadow-black/35">
        <div className="max-w-md mx-auto flex flex-col items-center text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-300 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-50">
            Serveur d&apos;authentification indisponible
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Impossible de vérifier si un mot de passe administrateur est déjà configuré. Le serveur est peut-être en cours de démarrage.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 w-full">
            <button
              type="button"
              onClick={() => void onRefreshStatus()}
              className="py-2.5 px-5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors"
            >
              Réessayer
            </button>
            {onCancelBack && (
              <button
                type="button"
                onClick={onCancelBack}
                className="py-2.5 px-4 text-xs font-semibold text-slate-300 hover:text-white bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl transition-colors flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{cancelBackLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-amber-500/35 rounded-2xl p-6 sm:p-10 shadow-xl shadow-black/35 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-20 -right-20 w-60 h-60 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative max-w-md mx-auto space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shadow-lg shadow-amber-950/30">
            <Lock className="w-7 h-7" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {isSetupMode ? 'Configuration initiale requise' : 'Accès restreint par mot de passe'}
            </span>
          </div>

          <h2 className="text-xl font-extrabold text-slate-50 tracking-tight">
            {isSetupMode
              ? 'Définir le mot de passe d’autorisation'
              : `Autorisation requise : ${targetLabel}`}
          </h2>

          <p className="text-xs text-slate-400 leading-relaxed">
            {isSetupMode
              ? setupDescription ||
                'Aucun mot de passe administrateur n’est encore configuré. Créez-en un maintenant pour protéger les rubriques Parametres_Production et Opérateurs & Types de Coupe.'
              : targetDescription}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-300">
              {isSetupMode ? 'Nouveau mot de passe administrateur' : 'Mot de passe d’autorisation'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLockedOut}
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                placeholder={
                  isLockedOut
                    ? 'Accès bloqué temporairement'
                    : isSetupMode
                    ? 'Choisissez un mot de passe (min. 4 caractères)'
                    : 'Saisissez le mot de passe...'
                }
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                autoFocus={!isLockedOut}
              />
              <button
                type="button"
                disabled={isLockedOut}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 rounded disabled:opacity-40"
                title={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isSetupMode && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLockedOut}
                  autoComplete="new-password"
                  placeholder="Répétez le mot de passe..."
                  className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          )}

          {isLockedOut && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/45 text-xs text-rose-100 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-rose-300">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Accès bloqué pendant 1 heure</span>
              </div>
              <p className="text-rose-200/90 leading-relaxed">
                5 tentatives de mot de passe incorrectes ont été détectées. Veuillez réessayer dans{' '}
                <strong className="font-mono text-white text-sm tabular-nums">
                  {formattedLockCountdown}
                </strong>
                .
              </p>
            </div>
          )}

          {!isLockedOut && errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-semibold text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!isLockedOut && !isSetupMode && !errorMsg && remainingAttempts !== null && remainingAttempts < 5 && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-semibold text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Il vous reste {remainingAttempts} tentative{remainingAttempts > 1 ? 's' : ''} avant un blocage d&apos;une heure.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isLockedOut}
            className="w-full py-2.5 px-4 text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 rounded-xl shadow-lg shadow-amber-950/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLockedOut ? (
              <>
                <Clock className="w-4 h-4" />
                <span className="font-mono tabular-nums">Bloqué ({formattedLockCountdown})</span>
              </>
            ) : isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Vérification...</span>
              </>
            ) : (
              <>
                <Unlock className="w-4 h-4" />
                <span>
                  {isSetupMode
                    ? 'Enregistrer et déverrouiller l’accès'
                    : 'Déverrouiller les rubriques protégées'}
                </span>
              </>
            )}
          </button>
          {onCancelBack && (
            <button
              type="button"
              onClick={onCancelBack}
              className="w-full py-2 px-4 text-xs font-semibold text-slate-300 hover:text-white bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{cancelBackLabel}</span>
            </button>
          )}
        </form>

        <div className="pt-3 border-t border-slate-800/80 text-[11px] text-slate-400 text-center space-y-1.5">
          {footerNote ? (
            <span>{footerNote}</span>
          ) : (
            <>
              Une fois déverrouillée, l’autorisation donne accès aux rubriques{' '}
              <strong className="text-slate-200">1. Parametres_Production</strong> et{' '}
              <strong className="text-slate-200">4. Opérateurs &amp; Types de Coupe</strong> pour votre session en cours.
            </>
          )}
          {isSetupMode && (
            <div className="text-[11px] text-amber-200/95 leading-relaxed bg-amber-500/10 border border-amber-500/25 rounded-lg p-3 text-left space-y-1.5">
              <p className="font-semibold text-amber-300">
                Pourquoi cet écran s&apos;affiche-t-il après un redémarrage ?
              </p>
              <p className="text-slate-300">
                Sans la variable d&apos;environnement serveur{' '}
                <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-200 font-mono">
                  ADMIN_ACCESS_PASSWORD
                </code>
                , le mot de passe saisi ici est effacé dès que le serveur redémarre ou se met en veille (fréquent sur Render gratuit).
              </p>
              <p className="text-slate-300">
                Ajoutez <strong className="text-amber-200">ADMIN_ACCESS_PASSWORD</strong> une seule fois dans les paramètres d&apos;environnement de votre hébergeur (Render → <em>Environment</em>) pour qu&apos;on ne vous demande plus que votre mot de passe habituel.
              </p>
              <button
                type="button"
                onClick={() => void onRefreshStatus()}
                className="text-amber-300 hover:text-amber-200 underline font-semibold pt-0.5"
              >
                Variable déjà ajoutée ? Revérifier maintenant
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

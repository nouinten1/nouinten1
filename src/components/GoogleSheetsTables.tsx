import { useState } from 'react';
import {
  Sheet,
  Copy,
  Check,
  Edit2,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Table,
  CheckCircle2,
  ShieldCheck,
  Settings2,
  RefreshCw,
  AlertTriangle,
  User,
  Scissors,
  Flame,
  Layers,
  HelpCircle,
  Send,
  Lock,
  Unlock,
  KeyRound,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { AdminAccessGate, AdminAuthState } from './AdminAccessGate';
import {
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  LinkedSheetConfig,
  OperateurRecord,
  TypeCuttRecord,
} from '../types/production';
import {
  copyTableTSVToClipboard,
  getOperateursDetailed,
  getCuttTypesDetailed,
  syncAllReferencesToGoogleSheetWebhook,
  ensureStandardParametres,
  sanitizeWorkTime,
  sanitizeDefectKg,
  sanitizeShrinkingDefect,
  sanitizeLongueurMetre,
  roundWeightKg,
  formatWeightKg,
  parseShrinkingOperateurs,
} from '../utils/storage';
import { ProductivityBadge } from './ProductivityBadge';
import { SizeBadge } from './SizeBadge';

interface GoogleSheetsTablesProps {
  parametres: SizeParameter[];
  cuttingRecords: ProductionCuttingRecord[];
  tapringRecords: ProductionTapringRecord[];
  shrinkingRecords: ProductionShrinkingRecord[];
  operateursDetailed?: OperateurRecord[];
  cuttTypesDetailed?: TypeCuttRecord[];
  onUpdateParametres: (params: SizeParameter[]) => any;
  onResetParametres: () => void;
  onDeleteCutting: (id: string) => void;
  onDeleteTapring: (id: string) => void;
  onDeleteShrinking: (id: string) => void;
  onAddOperateur?: (
    name: string,
    matricule?: string,
    poste?: string,
    statut?: 'Actif' | 'Inactif'
  ) => void;
  onUpdateOperateurStatut?: (idOrNom: string, statut: 'Actif' | 'Inactif') => void;
  onDeleteOperateur?: (id: string) => void;
  onAddTypeCutt?: (name: string, description?: string, calibres?: string) => void;
  onDeleteTypeCutt?: (id: string) => void;
  onOpenGoogleDriveModal?: () => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
  onOpenLinkSheetModal?: () => void;
  onSyncFromSheet?: () => Promise<any>;
  onPushAllToSheet?: () => Promise<any>;
  onResetProductionRecords?: () => void;
  isSyncing?: boolean;
  adminToken?: string | null;
  adminAuthState?: AdminAuthState;
  isCheckingAdminAuth?: boolean;
  onAdminAuthenticated?: (token: string, mode: 'env' | 'claimed', expiresAt: number | null) => void;
  onAdminLock?: () => Promise<void> | void;
  onRefreshAdminAuth?: () => Promise<void>;
  onVerifyAdminSession?: () => Promise<boolean>;
}

export function GoogleSheetsTables({
  parametres,
  cuttingRecords,
  tapringRecords,
  shrinkingRecords,
  operateursDetailed: propOps,
  cuttTypesDetailed: propTypes,
  onUpdateParametres,
  onResetParametres,
  onDeleteCutting,
  onDeleteTapring,
  onDeleteShrinking,
  onAddOperateur,
  onUpdateOperateurStatut,
  onDeleteOperateur,
  onAddTypeCutt,
  onDeleteTypeCutt,
  linkedSheetConfig,
  onOpenLinkSheetModal,
  onOpenGoogleDriveModal,
  onSyncFromSheet,
  isSyncing,
  adminToken,
  adminAuthState,
  isCheckingAdminAuth = false,
  onAdminAuthenticated,
  onAdminLock,
  onRefreshAdminAuth,
}: GoogleSheetsTablesProps) {
  const [activeSheet, setActiveSheet] = useState<
    'parametres' | 'cutting' | 'tapring' | 'shrinking' | 'operateurs_types'
  >('cutting');
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);
  const [syncRefFeedback, setSyncRefFeedback] = useState<string | null>(null);
  const [syncPushFeedback, setSyncPushFeedback] = useState<string | null>(null);

  // Change password inline state (for claimed local admin password)
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState<string>('');
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState<string>('');
  const [passwordChangeMsg, setPasswordChangeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);

  const isTabProtected = (tab: 'parametres' | 'cutting' | 'tapring' | 'shrinking' | 'operateurs_types') =>
    tab === 'parametres' || tab === 'operateurs_types';
  const isAdminUnlocked = Boolean(adminAuthState?.authenticated && adminToken);

  const fallbackAuthState: AdminAuthState = adminAuthState || {
    configured: false,
    mode: 'unconfigured',
    authenticated: false,
    expiresAt: null,
    statusLoadFailed: true,
  };

  const handleSelectTab = (tab: 'parametres' | 'cutting' | 'tapring' | 'shrinking' | 'operateurs_types') => {
    setActiveSheet(tab);
    if (isTabProtected(tab) && !isAdminUnlocked && onRefreshAdminAuth) {
      void onRefreshAdminAuth();
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeMsg(null);
    if (!adminToken) {
      setPasswordChangeMsg({ type: 'err', text: 'Session expirée. Veuillez vous reconnecter.' });
      return;
    }
    if (newPasswordInput.length < 4) {
      setPasswordChangeMsg({ type: 'err', text: 'Le nouveau mot de passe doit contenir au moins 4 caractères.' });
      return;
    }
    if (newPasswordInput !== confirmNewPasswordInput) {
      setPasswordChangeMsg({ type: 'err', text: 'La confirmation ne correspond pas.' });
      return;
    }
    setIsSavingPassword(true);
    try {
      const response = await fetch('/api/admin-auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPasswordInput,
          newPassword: newPasswordInput,
          confirmPassword: confirmNewPasswordInput,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.token) {
        setPasswordChangeMsg({
          type: 'err',
          text: data?.message || 'Impossible de modifier le mot de passe.',
        });
        return;
      }
      onAdminAuthenticated?.(data.token, 'claimed', data.expiresAt ?? null);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmNewPasswordInput('');
      setPasswordChangeMsg({ type: 'ok', text: data.message || 'Mot de passe modifié avec succès.' });
      setTimeout(() => {
        setIsChangingPassword(false);
        setPasswordChangeMsg(null);
      }, 2500);
    } catch {
      setPasswordChangeMsg({ type: 'err', text: 'Erreur de communication avec le serveur.' });
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Fallback to storage if props not yet loaded and ensure standard calibers
  const effectiveParams = ensureStandardParametres(parametres);
  const currentOps = propOps || getOperateursDetailed();
  const currentTypes = propTypes || getCuttTypesDetailed();

  // Local modal states for adding operator & cut type
  const [isAddingOp, setIsAddingOp] = useState<boolean>(false);
  const [newOpNom, setNewOpNom] = useState<string>('');
  const [newOpMatricule, setNewOpMatricule] = useState<string>('');
  const [newOpPoste, setNewOpPoste] = useState<string>('Opérateur Production');
  const [newOpStatut, setNewOpStatut] = useState<'Actif' | 'Inactif'>('Actif');

  const [isAddingType, setIsAddingType] = useState<boolean>(false);
  const [newTypeNom, setNewTypeNom] = useState<string>('');
  const [newTypeDesc, setNewTypeDesc] = useState<string>('');
  const [newTypeCalibres, setNewTypeCalibres] = useState<string>('1/4", 3/8", 1/2", 5/8"');


  // Editing state for Parametres_Production
  const [editingParamId, setEditingParamId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<SizeParameter | null>(null);

  // New size parameter state
  const [isAddingSize, setIsAddingSize] = useState<boolean>(false);
  const [newSize, setNewSize] = useState<string>('3/4"');
  const [newPoids, setNewPoids] = useState<number>(0.0032);
  const [newRefCutt, setNewRefCutt] = useState<number>(8500);
  const [newRefTap, setNewRefTap] = useState<number>(7000);
  const [newRefShrink, setNewRefShrink] = useState<number>(7000);
  const [newEquiv, setNewEquiv] = useState<string>('19.05 mm');

  const startEditParam = (param: SizeParameter) => {
    setEditingParamId(param.id);
    setEditForm({
      ...param,
      productionRefShrinking: param.productionRefShrinking ?? param.productionRefTapring,
    });
  };

  const saveEditParam = async () => {
    if (!editForm) return;
    const roundedPoids = roundWeightKg(Number(editForm.poidsUnitaire));
    const cleanEditForm: SizeParameter = {
      ...editForm,
      poidsUnitaire: roundedPoids,
      productionRefShrinking: Number(editForm.productionRefShrinking ?? editForm.productionRefTapring) || editForm.productionRefTapring,
    };
    const updated = effectiveParams.map((p) => (p.id === cleanEditForm.id ? cleanEditForm : p));
    const savedSize = cleanEditForm.size;
    const savedPoids = cleanEditForm.poidsUnitaire;
    setEditingParamId(null);
    setEditForm(null);

    setSyncPushFeedback(`⏳ Envoi du nouveau poids unitaire (${formatWeightKg(savedPoids)} Kg) pour le calibre ${savedSize}...`);
    const res = await onUpdateParametres(updated);
    if (res?.success) {
      setSyncPushFeedback(`✓ ${res.message || `Poids unitaire (${formatWeightKg(savedPoids)} Kg) pour le calibre ${savedSize} synchronisé avec Google Sheets !`}`);
    } else {
      setSyncPushFeedback(`⚠️ ${res?.message || 'Enregistré localement, mais échec de la transmission à Google Sheets.'}`);
    }
    setTimeout(() => setSyncPushFeedback(null), 7000);
  };

  const handleAddNewSize = async () => {
    if (!newSize.trim() || newPoids <= 0 || newRefCutt <= 0 || newRefTap <= 0 || newRefShrink <= 0) return;
    const newParam: SizeParameter = {
      id: `param-${Date.now()}`,
      size: newSize.trim(),
      poidsUnitaire: newPoids,
      productionRefCutting: newRefCutt,
      productionRefTapring: newRefTap,
      productionRefShrinking: newRefShrink,
      typesCuttAllow: ['Coupe tube', 'Cutting Saw'],
      equivalentMm: newEquiv.trim() || undefined,
      description: 'Nouveau calibre configuré',
    };
    setIsAddingSize(false);

    setSyncPushFeedback(`⏳ Enregistrement du nouveau calibre ${newSize}...`);
    const res = await onUpdateParametres([...effectiveParams, newParam]);
    if (res?.success) {
      setSyncPushFeedback(`✓ ${res.message || `Nouveau calibre ${newSize} enregistré et synchronisé avec Google Sheets !`}`);
    } else {
      setSyncPushFeedback(`⚠️ ${res?.message || `Calibre ${newSize} enregistré localement.`}`);
    }
    setTimeout(() => setSyncPushFeedback(null), 7000);
  };

  const handlePushOnlyParams = async () => {
    setSyncPushFeedback(`⏳ Envoi des ${effectiveParams.length} calibres et poids unitaires vers Google Sheets...`);
    const res = await onUpdateParametres(effectiveParams);
    if (res?.success) {
      setSyncPushFeedback(`✓ ${res.message || 'Poids unitaires synchronisés avec succès vers Google Sheets !'}`);
    } else {
      setSyncPushFeedback(`⚠️ ${res?.message || 'Échec de transmission vers Google Sheets.'}`);
    }
    setTimeout(() => setSyncPushFeedback(null), 7000);
  };

  const handleDeleteSize = (id: string) => {
    if (!isAdminUnlocked) return;
    if (effectiveParams.length <= 1) {
      alert('Il est nécessaire de conserver au moins un calibre dans les paramètres.');
      return;
    }
    const updated = effectiveParams.filter((p) => p.id !== id);
    onUpdateParametres(updated);
  };

  const handleCopyOperateurs = async () => {
    if (!isAdminUnlocked) return;
    const headers = ['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut'];
    const rows = currentOps.map((o) => [o.id, o.nom, o.matricule || '', o.poste || '', o.statut || 'Actif']);
    await copyTableTSVToClipboard(headers, rows);
    setCopiedNotification('operateurs');
    setTimeout(() => setCopiedNotification(null), 2500);
  };

  const handleCopyTypesCutt = async () => {
    if (!isAdminUnlocked) return;
    const headers = ['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut'];
    const rows = currentTypes.map((t) => [t.id, t.nom, t.description || '', t.calibresCompatibles || '', t.statut || 'Actif']);
    await copyTableTSVToClipboard(headers, rows);
    setCopiedNotification('types');
    setTimeout(() => setCopiedNotification(null), 2500);
  };

  const handlePushReferencesToGoogleSheet = async () => {
    if (!isAdminUnlocked) return;
    if (!linkedSheetConfig?.webhookUrl) return;
    setSyncRefFeedback('Envoi des tables vers Google Sheets...');
    const res = await syncAllReferencesToGoogleSheetWebhook(linkedSheetConfig.webhookUrl);
    setSyncRefFeedback(res.message || 'Opération terminée');
    setTimeout(() => setSyncRefFeedback(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Barre de commande rapide Google Sheets (toujours visible sur tout poste) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-4 rounded-xl bg-slate-900/90 border border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
              linkedSheetConfig?.isConnected && linkedSheetConfig.syncError
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : linkedSheetConfig?.isConnected
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-teal-500/15 border-teal-500/35 text-teal-300'
            }`}
          >
            <Sheet className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-100">
              {linkedSheetConfig?.isConnected && linkedSheetConfig.syncError
                ? 'Liaison Google Sheets : Lecture bloquée (Action requise)'
                : linkedSheetConfig?.isConnected
                ? 'Classeur Google Sheets Connecté'
                : 'Accès & Liaison Google Sheets'}
            </div>
            <div className={`text-xs ${linkedSheetConfig?.syncError ? 'text-rose-300' : 'text-slate-400'}`}>
              {linkedSheetConfig?.isConnected && linkedSheetConfig.syncError
                ? !linkedSheetConfig.webhookUrl
                  ? 'Feuille privée : ajoutez votre URL Apps Script (Onglet 2) ou activez le partage en lecture dans Google Sheets.'
                  : linkedSheetConfig.syncError
                : linkedSheetConfig?.isConnected && linkedSheetConfig.spreadsheetId
                ? `Feuille active : ${linkedSheetConfig.spreadsheetId.slice(0, 18)}...`
                : 'Liez votre feuille Google Sheets une seule fois : la configuration est partagée sur tous vos postes.'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {linkedSheetConfig?.isConnected && linkedSheetConfig.spreadsheetId && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(linkedSheetConfig.spreadsheetId)}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm shadow-emerald-950/50 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ouvrir Google Sheets</span>
            </a>
          )}

          {linkedSheetConfig?.isConnected && onSyncFromSheet && (
            <button
              type="button"
              onClick={() => void onSyncFromSheet()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sync...' : 'Actualiser (Sync)'}</span>
            </button>
          )}

          {onOpenLinkSheetModal && (
            <button
              type="button"
              onClick={onOpenLinkSheetModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-teal-200 bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 rounded-lg transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>
                {linkedSheetConfig?.isConnected
                  ? 'Configurer la liaison Google Sheets'
                  : 'Lier une Feuille Google Sheets'}
              </span>
            </button>
          )}

          {onOpenGoogleDriveModal && (
            <button
              type="button"
              onClick={onOpenGoogleDriveModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-300" />
              <span>Modèle Drive</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Push Feedback notification */}
      {syncPushFeedback && (
        <div className="p-3 bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncPushFeedback}</span>
        </div>
      )}

      {/* Google Sheets Model Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 overflow-x-auto">
        <button
          onClick={() => handleSelectTab('parametres')}
          className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-all whitespace-nowrap shrink-0 ${
            activeSheet === 'parametres'
              ? 'border-amber-400 text-slate-50 bg-slate-900/90'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Table className="w-4 h-4 text-slate-300" />
          <span>1. Parametres_Production ({effectiveParams.length} calibres)</span>
          {isAdminUnlocked ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold"
              title="Accès autorisé pour cette session"
            >
              <Unlock className="w-3 h-3" />
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold"
              title="Accès protégé par mot de passe"
            >
              <Lock className="w-3 h-3" />
            </span>
          )}
        </button>

        <button
          onClick={() => handleSelectTab('cutting')}
          className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-all whitespace-nowrap shrink-0 ${
            activeSheet === 'cutting'
              ? 'border-indigo-400 text-indigo-300 bg-indigo-500/10'
              : 'border-transparent text-slate-400 hover:text-indigo-300'
          }`}
        >
          <Sheet className="w-4 h-4 text-indigo-400" />
          <span>2. Production_Cutting ({cuttingRecords.length} saisies)</span>
        </button>

        <button
          onClick={() => handleSelectTab('tapring')}
          className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-all whitespace-nowrap shrink-0 ${
            activeSheet === 'tapring'
              ? 'border-emerald-400 text-emerald-300 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-emerald-300'
          }`}
        >
          <Sheet className="w-4 h-4 text-emerald-400" />
          <span>3. Production_Tapring ({tapringRecords.length} saisies)</span>
        </button>

        <button
          onClick={() => handleSelectTab('shrinking')}
          className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-all whitespace-nowrap shrink-0 ${
            activeSheet === 'shrinking'
              ? 'border-sky-400 text-sky-300 bg-sky-500/10'
              : 'border-transparent text-slate-400 hover:text-sky-300'
          }`}
        >
          <Flame className="w-4 h-4 text-sky-400" />
          <span>4. Shrinking ({shrinkingRecords.length} saisies)</span>
        </button>

        <button
          onClick={() => handleSelectTab('operateurs_types')}
          className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-all whitespace-nowrap shrink-0 ${
            activeSheet === 'operateurs_types'
              ? 'border-amber-400 text-amber-200 bg-amber-500/10 font-extrabold'
              : 'border-transparent text-slate-400 hover:text-amber-300'
          }`}
        >
          <User className="w-4 h-4 text-amber-400" />
          <span>5. Opérateurs & Types de Coupe ({currentOps.length} op. · {currentTypes.length} types)</span>
          {isAdminUnlocked ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold"
              title="Accès autorisé pour cette session"
            >
              <Unlock className="w-3 h-3" />
              <span>Feuille Ref</span>
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold"
              title="Accès protégé par mot de passe"
            >
              <Lock className="w-3 h-3" />
              <span>Feuille Ref</span>
            </span>
          )}
        </button>
      </div>

      {/* Authorized Session Bar for Protected Tabs */}
      {isAdminUnlocked && (
        <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-emerald-100">Accès autorisé :</strong> Les rubriques{' '}
                <code className="text-slate-200">Parametres_Production</code> et{' '}
                <code className="text-amber-200">Opérateurs &amp; Types de Coupe</code> sont déverrouillées pour cette session.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {fallbackAuthState.mode === 'claimed' ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPassword((prev) => !prev);
                    setPasswordChangeMsg(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isChangingPassword ? 'Fermer' : 'Changer le mot de passe'}</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 bg-slate-900/80 border border-slate-700/80"
                  title="Pour changer ce mot de passe, mettez à jour la variable ADMIN_ACCESS_PASSWORD dans les paramètres de votre hébergeur."
                >
                  <KeyRound className="w-3 h-3 text-emerald-400" />
                  <span>Mot de passe fixé par variable serveur</span>
                </span>
              )}
              {onAdminLock && (
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPassword(false);
                    void onAdminLock();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Verrouiller l&apos;accès</span>
                </button>
              )}
            </div>
          </div>

          {isChangingPassword && fallbackAuthState.mode === 'claimed' && (
            <form
              onSubmit={handleChangePasswordSubmit}
              className="pt-3 border-t border-emerald-500/20 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Mot de passe actuel
                </label>
                <input
                  type="password"
                  value={currentPasswordInput}
                  onChange={(e) => setCurrentPasswordInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Nouveau mot de passe
                </label>
                <input
                  type="password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Confirmer le nouveau
                </label>
                <input
                  type="password"
                  value={confirmNewPasswordInput}
                  onChange={(e) => setConfirmNewPasswordInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isSavingPassword}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors disabled:opacity-50"
              >
                {isSavingPassword ? 'Enregistrement...' : 'Mettre à jour'}
              </button>
              {passwordChangeMsg && (
                <div
                  className={`sm:col-span-4 text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
                    passwordChangeMsg.type === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                  }`}
                >
                  {passwordChangeMsg.text}
                </div>
              )}
            </form>
          )}
        </div>
      )}


      {/* TAB 1: Parametres_Production (Protégé par mot de passe) */}
      {activeSheet === 'parametres' && (
        !isAdminUnlocked ? (
          <AdminAccessGate
            targetLabel="1. Parametres_Production"
            targetDescription="Cette rubrique contient les poids unitaires fixes (Poids_Un) et les objectifs de référence par calibre. Saisissez le mot de passe pour consulter ou modifier ces paramètres."
            authState={fallbackAuthState}
            isCheckingStatus={isCheckingAdminAuth}
            onAuthenticated={(token, mode, expiresAt) =>
              onAdminAuthenticated?.(token, mode, expiresAt)
            }
            onRefreshStatus={async () => {
              await onRefreshAdminAuth?.();
            }}
          />
        ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 p-4 border border-indigo-500/30 rounded-xl shadow-md shadow-black/20">
            <div className="text-xs text-slate-300">
              <strong className="text-indigo-200 font-bold">Règle des poids unitaires :</strong> Le <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-indigo-300 font-mono">Poids_Un</code> est fixé pour chacun des calibres en pouces (<strong className="text-slate-100">1/4", 3/8", 1/2", 5/8"</strong>). Les formulaires appliquent automatiquement ces constantes.
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handlePushOnlyParams}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors shadow-sm shadow-emerald-950/50"
                title="Pousser immédiatement les poids unitaires modifiés vers votre Google Sheet"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Pousser Poids vers Sheet ⬆️</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAddingSize(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors shadow-sm shadow-indigo-950/50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un calibre</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm('Voulez-vous rétablir les calibres par défaut (1/4", 3/8", 1/2", 5/8") ?')) {
                    onResetParametres();
                  }
                }}
                className="flex items-center gap-1 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 bg-slate-950/70 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors font-medium"
                title="Rétablir les calibres initiaux"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Défaut</span>
              </button>
            </div>
          </div>

          {/* Add Size Form Modal / Panel */}
          {isAddingSize && (
            <div className="bg-slate-900 border-2 border-indigo-500/70 rounded-xl p-5 shadow-xl shadow-black/40 space-y-4">
              <h3 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-400" />
                <span>Nouveau Calibre dans Parametres_Production</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Size (Pouces)
                  </label>
                  <input
                    type="text"
                    value={newSize}
                    onChange={(e) => setNewSize(e.target.value)}
                    placeholder='Ex: 3/4"'
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg font-mono font-bold focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Équivalent mm
                  </label>
                  <input
                    type="text"
                    value={newEquiv}
                    onChange={(e) => setNewEquiv(e.target.value)}
                    placeholder="Ex: 19.05 mm"
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Poids_Un FIXE (Kg)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.00001"
                    value={newPoids}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setNewPoids(!isNaN(v) ? roundWeightKg(v) : 0);
                    }}
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700/80 text-emerald-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Réf Cutting (pcs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="100"
                    value={newRefCutt}
                    onChange={(e) => setNewRefCutt(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700/80 text-slate-100 rounded-lg font-mono focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Réf Tappring (pcs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="100"
                    value={newRefTap}
                    onChange={(e) => setNewRefTap(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700/80 text-slate-100 rounded-lg font-mono focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-sky-300 mb-1">
                    Réf Shrinking (pcs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="100"
                    value={newRefShrink}
                    onChange={(e) => setNewRefShrink(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-sky-500/50 text-sky-200 rounded-lg font-mono focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingSize(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleAddNewSize}
                  className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
                >
                  Ajouter au catalogue
                </button>
              </div>
            </div>
          )}

          {/* Table View of Parametres_Production */}
          <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25">
            <div className="max-h-[420px] overflow-auto table-scrollbar">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-950">
                  <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-4">Size (Pouces)</th>
                    <th className="py-2.5 px-4">Équiv mm</th>
                    <th className="py-2.5 px-4 text-right">Poids_Un FIXE (Kg)</th>
                    <th className="py-2.5 px-4 text-right">Réf Cutting_12cm (pcs)</th>
                    <th className="py-2.5 px-4 text-right">Réf Tappring (pcs)</th>
                    <th className="py-2.5 px-4 text-right text-sky-300">Réf Shrinking (pcs)</th>
                    <th className="py-2.5 px-4">Types Coupe</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {effectiveParams.map((param) => {
                    const isEditing = editingParamId === param.id;

                    if (isEditing && editForm) {
                      return (
                        <tr key={param.id} className="bg-indigo-950/35">
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={editForm.size}
                              onChange={(e) =>
                                setEditForm({ ...editForm, size: e.target.value })
                              }
                              className="w-24 px-2 py-1 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded font-mono font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={editForm.equivalentMm || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, equivalentMm: e.target.value })
                              }
                              className="w-24 px-2 py-1 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="any"
                              min="0.00001"
                              value={editForm.poidsUnitaire}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditForm({
                                  ...editForm,
                                  poidsUnitaire: !isNaN(val) ? roundWeightKg(val) : 0,
                                });
                              }}
                              className="w-28 px-2 py-1 text-xs bg-slate-950 border border-slate-700 rounded font-mono text-right font-bold text-emerald-300 focus:ring-1 focus:ring-emerald-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              value={editForm.productionRefCutting}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  productionRefCutting: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-28 px-2 py-1 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded font-mono text-right focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              value={editForm.productionRefTapring}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  productionRefTapring: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-28 px-2 py-1 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded font-mono text-right focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              value={editForm.productionRefShrinking ?? editForm.productionRefTapring}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  productionRefShrinking: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-28 px-2 py-1 text-xs bg-slate-950 border border-sky-500/50 text-sky-200 rounded font-mono text-right focus:ring-1 focus:ring-sky-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-slate-400">
                            {editForm.typesCuttAllow?.join(', ')}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={editForm.description || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, description: e.target.value })
                              }
                              className="w-full px-2 py-1 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={saveEditParam}
                                className="p-1 text-emerald-400 hover:bg-emerald-500/20 rounded transition-colors"
                                title="Enregistrer"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingParamId(null);
                                  setEditForm(null);
                                }}
                                className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded transition-colors"
                                title="Annuler"
                              >
                                ✕
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={param.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-semibold text-slate-100 whitespace-nowrap">
                          <SizeBadge size={param.size} sizeStyle="md" />
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-400">
                          {param.equivalentMm || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-400 tabular-nums text-sm whitespace-nowrap">
                          {formatWeightKg(param.poidsUnitaire)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200 tabular-nums">
                          {param.productionRefCutting.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200 tabular-nums">
                          {param.productionRefTapring.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-sky-300 tabular-nums">
                          {(param.productionRefShrinking ?? param.productionRefTapring).toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-slate-300">
                          {param.typesCuttAllow?.join(', ') || 'Standard'}
                        </td>
                        <td className="py-2.5 px-4 text-slate-400">
                          {param.description || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditParam(param)}
                              className="p-1 text-slate-400 hover:text-indigo-300 rounded transition-colors"
                              title="Modifier les valeurs fixes"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSize(param.id)}
                              className="p-1 text-slate-500 hover:text-rose-400 rounded transition-colors"
                              title="Supprimer ce calibre"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        )
      )}

      {/* TAB 2: Production_Cutting */}
      {activeSheet === 'cutting' && (
        <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25">
          <div className="p-4 bg-indigo-950/40 border-b border-indigo-500/25 flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
              <Sheet className="w-4 h-4 text-indigo-400" />
              <span>Feuille Google Sheets : <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-indigo-300 font-mono">Production_Cutting</code></span>
            </span>
            <span className="text-xs text-indigo-200 font-mono font-bold bg-slate-950/90 px-2.5 py-1 rounded border border-indigo-500/35">
              {cuttingRecords.length} ligne{cuttingRecords.length > 1 ? 's' : ''} enregistrée{cuttingRecords.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="w-full max-h-[460px] overflow-auto table-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-950">
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 text-[11px] leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2 px-1.5 font-mono whitespace-nowrap">ID</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Date</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Shift</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Opérateur</th>
                  <th className="py-2 px-1.5">Size<br /><span className="text-[9px] text-slate-500">(Pouces)</span></th>
                  <th className="py-2 px-1.5">Type<br />Coupe</th>
                  <th className="py-2 px-1.5 text-right">Poids_Un<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-right">Poids_SH<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-right">Quantité<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Réf_Cutt<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Temps<br /><span className="text-[9px] text-slate-500">(h)</span></th>
                  <th className="py-2 px-1.5 text-right">Defect<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Productivité</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Notes</th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {cuttingRecords.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2.5 max-w-lg mx-auto px-4">
                        {linkedSheetConfig?.syncError ? (
                          <>
                            <AlertTriangle className="w-7 h-7 text-amber-400" />
                            <p className="text-sm font-bold text-amber-200">
                              Lecture bloquée ou onglet non accessible dans Google Sheets
                            </p>
                            <p className="text-xs text-amber-300/90">{linkedSheetConfig.syncError}</p>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                            <p className="text-sm font-semibold text-slate-200">
                              Aucune ligne enregistrée dans l'onglet{' '}
                              <code className="px-1.5 py-0.5 bg-slate-950 border border-slate-800 rounded text-indigo-300 font-mono text-xs">
                                {linkedSheetConfig?.sheetNameCutting || 'Production_Cutting'}
                              </code>
                              .
                            </p>
                            <p className="text-xs text-slate-400">
                              Les saisies créées dans le formulaire ou directement dans Google Sheets apparaîtront ici dès la synchronisation.
                            </p>
                          </>
                        )}
                        {linkedSheetConfig?.isConnected && (
                          <div className="flex items-center gap-2 pt-2">
                            {onSyncFromSheet && (
                              <button
                                type="button"
                                onClick={onSyncFromSheet}
                                disabled={isSyncing}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 rounded-lg transition-colors disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 text-indigo-300 ${isSyncing ? 'animate-spin' : ''}`} />
                                <span>{isSyncing ? 'Lecture en cours...' : 'Actualiser depuis Google Sheets'}</span>
                              </button>
                            )}
                            {onOpenLinkSheetModal && (
                              <button
                                type="button"
                                onClick={onOpenLinkSheetModal}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-200 bg-slate-950 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                                <span>Vérifier l'onglet / script</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  cuttingRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-indigo-500/5 transition-colors">
                      <td className="py-2 px-1.5 font-mono font-bold text-slate-200 bg-slate-950/60 tabular-nums whitespace-nowrap max-w-[74px] truncate" title={`#${r.id}`}>#{r.id}</td>
                      <td className="py-2 px-1.5 font-mono whitespace-nowrap text-slate-300">{r.date}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap text-slate-400">{r.shift || '-'}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap font-semibold text-slate-100 max-w-[115px] truncate" title={r.nomOperateur}>{r.nomOperateur}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap"><SizeBadge size={r.size} sizeStyle="sm" /></td>
                      <td className="py-2 px-1.5 whitespace-nowrap text-slate-300 max-w-[85px] truncate" title={r.typeCutt}>{r.typeCutt}</td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap text-slate-300 tabular-nums">{formatWeightKg(r.poidsUn)}</td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-medium text-slate-200 tabular-nums">
                        {formatWeightKg(r.poidsShCutt)}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-extrabold text-slate-100 tabular-nums">
                        {r.quantiteCutt.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums">
                        {r.productionRefCutt.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-indigo-300 tabular-nums">
                        {sanitizeWorkTime(r.tempsTravail).toFixed(2)}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-rose-400 tabular-nums">
                        {formatWeightKg(sanitizeDefectKg(r.defectKg))}
                      </td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <ProductivityBadge value={r.productiviteCutt} size="sm" showLabel={false} />
                      </td>
                      <td className="py-2 px-1.5 text-slate-400 max-w-[90px] truncate" title={r.notes || '-'}>{r.notes || '-'}</td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteCutting(r.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Production_Tapring */}
      {activeSheet === 'tapring' && (
        <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25">
          <div className="p-4 bg-emerald-950/40 border-b border-emerald-500/25 flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
              <Sheet className="w-4 h-4 text-emerald-400" />
              <span>Feuille Google Sheets : <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-mono">Production_Tapring</code></span>
            </span>
            <span className="text-xs text-emerald-200 font-mono font-bold bg-slate-950/90 px-2.5 py-1 rounded border border-emerald-500/35">
              {tapringRecords.length} ligne{tapringRecords.length > 1 ? 's' : ''} enregistrée{tapringRecords.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="w-full max-h-[460px] overflow-auto table-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-950">
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 text-[11px] leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2 px-1.5 font-mono whitespace-nowrap">ID</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Date</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Shift</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Opérateur</th>
                  <th className="py-2 px-1.5">Size<br /><span className="text-[9px] text-slate-500">(Pouces)</span></th>
                  <th className="py-2 px-1.5 text-right">Poids_Un<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-right">Poids_SH_Tap<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-right">Quantité<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Réf_Tap<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Temps<br /><span className="text-[9px] text-slate-500">(h)</span></th>
                  <th className="py-2 px-1.5 text-right">Defect<br /><span className="text-[9px] text-slate-500">(Kg)</span></th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Productivité</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Notes</th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {tapringRecords.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2.5 max-w-lg mx-auto px-4">
                        {linkedSheetConfig?.syncError ? (
                          <>
                            <AlertTriangle className="w-7 h-7 text-amber-400" />
                            <p className="text-sm font-bold text-amber-200">
                              Lecture bloquée ou onglet non accessible dans Google Sheets
                            </p>
                            <p className="text-xs text-amber-300/90">{linkedSheetConfig.syncError}</p>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                            <p className="text-sm font-semibold text-slate-200">
                              Aucune ligne enregistrée dans l'onglet{' '}
                              <code className="px-1.5 py-0.5 bg-slate-950 border border-slate-800 rounded text-emerald-300 font-mono text-xs">
                                {linkedSheetConfig?.sheetNameTapring || 'Production_Tapring'}
                              </code>
                              .
                            </p>
                            <p className="text-xs text-slate-400">
                              Les saisies d'effilage créées dans le formulaire ou directement dans Google Sheets apparaîtront ici dès la synchronisation.
                            </p>
                          </>
                        )}
                        {linkedSheetConfig?.isConnected && (
                          <div className="flex items-center gap-2 pt-2">
                            {onSyncFromSheet && (
                              <button
                                type="button"
                                onClick={onSyncFromSheet}
                                disabled={isSyncing}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-lg transition-colors disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 text-emerald-300 ${isSyncing ? 'animate-spin' : ''}`} />
                                <span>{isSyncing ? 'Lecture en cours...' : 'Actualiser depuis Google Sheets'}</span>
                              </button>
                            )}
                            {onOpenLinkSheetModal && (
                              <button
                                type="button"
                                onClick={onOpenLinkSheetModal}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-200 bg-slate-950 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                                <span>Vérifier l'onglet / script</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  tapringRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-emerald-500/5 transition-colors">
                      <td className="py-2 px-1.5 font-mono font-bold text-slate-200 bg-slate-950/60 tabular-nums whitespace-nowrap max-w-[78px] truncate" title={`#${r.id}`}>#{r.id}</td>
                      <td className="py-2 px-1.5 font-mono whitespace-nowrap text-slate-300">{r.date}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap text-slate-400">{r.shift || '-'}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap font-semibold text-slate-100 max-w-[125px] truncate" title={r.nomOperateur}>{r.nomOperateur}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap"><SizeBadge size={r.size} sizeStyle="sm" /></td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap text-slate-300 tabular-nums">{formatWeightKg(r.poidsUn)}</td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-medium text-slate-200 tabular-nums">
                        {formatWeightKg(r.poidsShTap)}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-extrabold text-slate-100 tabular-nums">
                        {r.quantiteTap.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums">
                        {r.productionRefTap.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-emerald-300 tabular-nums">
                        {sanitizeWorkTime(r.tempsTravail).toFixed(2)}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-rose-400 tabular-nums">
                        {formatWeightKg(sanitizeDefectKg(r.defectKg))}
                      </td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <ProductivityBadge value={r.productiviteTap} size="sm" showLabel={false} />
                      </td>
                      <td className="py-2 px-1.5 text-slate-400 max-w-[100px] truncate" title={r.notes || '-'}>{r.notes || '-'}</td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteTapring(r.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Shrinking */}
      {activeSheet === 'shrinking' && (
        <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25">
          <div className="p-4 bg-sky-950/40 border-b border-sky-500/25 flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-sky-400" />
              <span>Feuille Google Sheets : <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-sky-300 font-mono">{linkedSheetConfig?.sheetNameShrinking || 'Shrinking'}</code></span>
            </span>
            <span className="text-xs text-sky-200 font-mono font-bold bg-slate-950/90 px-2.5 py-1 rounded border border-sky-500/35">
              {shrinkingRecords.length} ligne{shrinkingRecords.length > 1 ? 's' : ''} enregistrée{shrinkingRecords.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="w-full max-h-[460px] overflow-auto table-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-950">
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 text-[11px] leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2 px-1.5 font-mono whitespace-nowrap">ID</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Date</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Lot_Welding</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Shift</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Opérateur</th>
                  <th className="py-2 px-1.5">Size<br /><span className="text-[9px] text-slate-500">(Pouces)</span></th>
                  <th className="py-2 px-1.5 text-right whitespace-nowrap">Longueur<br /><span className="text-[9px] text-slate-500">(m)</span></th>
                  <th className="py-2 px-1.5 text-right">Quantité<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Quantité_Réf<br /><span className="text-[9px] text-slate-500">(pcs)</span></th>
                  <th className="py-2 px-1.5 text-right">Heure_Travail<br /><span className="text-[9px] text-slate-500">(h)</span></th>
                  <th className="py-2 px-1.5 text-right">Defect</th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Productivité</th>
                  <th className="py-2 px-1.5 whitespace-nowrap">Remarques</th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {shrinkingRecords.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2.5 max-w-lg mx-auto px-4">
                        <CheckCircle2 className="w-6 h-6 text-sky-400" />
                        <p className="text-sm font-semibold text-slate-200">
                          Aucune ligne enregistrée dans l'onglet{' '}
                          <code className="px-1.5 py-0.5 bg-slate-950 border border-slate-800 rounded text-sky-300 font-mono text-xs">
                            {linkedSheetConfig?.sheetNameShrinking || 'Shrinking'}
                          </code>
                          .
                        </p>
                        <p className="text-xs text-slate-400">
                          Les saisies Shrinking créées dans le formulaire ou synchronisées depuis Google Sheets apparaîtront ici.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  shrinkingRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-sky-500/5 transition-colors">
                      <td className="py-2 px-1.5 font-mono font-bold text-slate-200 bg-slate-950/60 tabular-nums whitespace-nowrap max-w-[78px] truncate" title={`#${r.id}`}>#{r.id}</td>
                      <td className="py-2 px-1.5 font-mono whitespace-nowrap text-slate-300">{r.date}</td>
                      <td className="py-2 px-1.5 font-mono font-semibold whitespace-nowrap text-sky-300 max-w-[120px] truncate" title={r.lotWelding}>{r.lotWelding}</td>
                      <td className="py-2 px-1.5 whitespace-nowrap text-slate-400">{r.shift || '-'}</td>
                      <td className="py-2 px-1.5 font-semibold text-slate-100 max-w-[200px]" title={r.nomOperateur}>
                        {(() => {
                          const ops = parseShrinkingOperateurs(r.nomOperateur);
                          if (ops.length <= 1) {
                            return <span className="block whitespace-nowrap truncate">{r.nomOperateur}</span>;
                          }
                          return (
                            <div className="flex flex-wrap gap-1">
                              {ops.map((op) => (
                                <span
                                  key={op}
                                  className="inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200 text-[10px] font-semibold whitespace-nowrap"
                                >
                                  {op}
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2 px-1.5 whitespace-nowrap"><SizeBadge size={r.size} sizeStyle="sm" /></td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-sky-200 tabular-nums">
                        {sanitizeLongueurMetre(r.longueurMetre)} m
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-extrabold text-slate-100 tabular-nums">
                        {r.quantiteShrinking.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums">
                        {r.productionRefShrinking.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-sky-300 tabular-nums">
                        {sanitizeWorkTime(r.tempsTravail).toFixed(2)}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono whitespace-nowrap font-semibold text-rose-400 tabular-nums">
                        {sanitizeShrinkingDefect(r.defect)}
                      </td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <ProductivityBadge value={r.productiviteShrinking} size="sm" showLabel={false} />
                      </td>
                      <td className="py-2 px-1.5 text-slate-400 max-w-[110px] truncate" title={r.notes || '-'}>{r.notes || '-'}</td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteShrinking(r.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                          title="Supprimer cette saisie Shrinking"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Opérateurs & Types de Coupe (Protégé par mot de passe) */}
      {activeSheet === 'operateurs_types' && (
        !isAdminUnlocked ? (
          <AdminAccessGate
            targetLabel="5. Opérateurs & Types de Coupe"
            targetDescription="Cette rubrique gère les référentiels officiels des opérateurs et des types de coupe de l’atelier. Saisissez le mot de passe pour consulter ou modifier ces listes."
            authState={fallbackAuthState}
            isCheckingStatus={isCheckingAdminAuth}
            onAuthenticated={(token, mode, expiresAt) =>
              onAdminAuthenticated?.(token, mode, expiresAt)
            }
            onRefreshStatus={async () => {
              await onRefreshAdminAuth?.();
            }}
          />
        ) : (
        <div className="space-y-6">
          {/* Header Explanation Banner */}
          <div className="p-5 rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-950/50 via-slate-900 to-slate-900 shadow-md shadow-black/25 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-amber-200">
                    Tables de Référence Google Sheets : Opérateurs & Types de Coupe
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                    Ces tables définissent les listes officielles d'opérateurs et de types de coupe d'atelier. Vous pouvez les copier directement dans 2 onglets dédiés (<code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 font-mono">Operateurs</code> et <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-purple-300 font-mono">Types_Coupe</code>) de votre feuille Google Sheets pour alimenter vos menus déroulants !
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyOperateurs}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 rounded-lg transition-colors"
                >
                  {copiedNotification === 'operateurs' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300 font-extrabold">Table Opérateurs copiée !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                      <span>Copier Operateurs (TSV)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyTypesCutt}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 rounded-lg transition-colors"
                >
                  {copiedNotification === 'types' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300 font-extrabold">Table Types copiée !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-purple-300" />
                      <span>Copier Types_Coupe (TSV)</span>
                    </>
                  )}
                </button>

                {linkedSheetConfig?.webhookUrl && (
                  <button
                    type="button"
                    onClick={handlePushReferencesToGoogleSheet}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 rounded-lg transition-all shadow-sm shadow-amber-950/50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Envoyer vers Google Sheets</span>
                  </button>
                )}
              </div>
            </div>

            {syncRefFeedback && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/35 rounded-lg text-xs font-bold text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{syncRefFeedback}</span>
              </div>
            )}
          </div>

          {/* Side-by-side Tables: Opérateurs & Types de Coupe */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Table 1: Operateurs */}
            <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25 flex flex-col">
              <div className="p-4 bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <User className="w-4 h-4 text-amber-400" />
                  <span className="font-extrabold text-sm text-slate-100">
                    Onglet <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 font-mono">Operateurs</code> ({currentOps.length} opérateurs)
                  </span>
                  {currentOps.some((o) => o.statut === 'Inactif') && (
                    <span className="text-[11px] font-semibold text-rose-300">
                      • {currentOps.filter((o) => o.statut === 'Inactif').length} inactif(s) masqué(s) à la saisie
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingOp(!isAddingOp)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 rounded-lg transition-colors border border-amber-500/35 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAddingOp ? 'Fermer' : 'Ajouter'}</span>
                </button>
              </div>

              {/* Inline Form to Add Operator */}
              {isAddingOp && (
                <div className="p-4 bg-amber-950/25 border-b border-amber-500/25 space-y-3">
                  <span className="text-xs font-bold text-amber-200 block">Nouvel Opérateur d'atelier</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Nom complet (ex: Ahmed Rami)"
                      value={newOpNom}
                      onChange={(e) => setNewOpNom(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Matricule (ex: OP-107)"
                      value={newOpMatricule}
                      onChange={(e) => setNewOpMatricule(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Poste (ex: Coupeur)"
                      value={newOpPoste}
                      onChange={(e) => setNewOpPoste(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                    <select
                      aria-label="Statut du nouvel opérateur"
                      value={newOpStatut}
                      onChange={(e) => setNewOpStatut(e.target.value as 'Actif' | 'Inactif')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border outline-none cursor-pointer [color-scheme:dark] ${
                        newOpStatut === 'Inactif'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 focus:ring-1 focus:ring-rose-500'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 focus:ring-1 focus:ring-emerald-500'
                      }`}
                    >
                      <option value="Actif" className="bg-slate-950 text-emerald-300 font-bold">
                        Actif
                      </option>
                      <option value="Inactif" className="bg-slate-950 text-rose-400 font-bold">
                        Inactif
                      </option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newOpNom.trim()) return;
                        if (onAddOperateur) {
                          onAddOperateur(
                            newOpNom.trim(),
                            newOpMatricule.trim() || undefined,
                            newOpPoste.trim() || undefined,
                            newOpStatut
                          );
                        }
                        setNewOpNom('');
                        setNewOpMatricule('');
                        setNewOpStatut('Actif');
                        setIsAddingOp(false);
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-amber-600 text-white rounded-lg hover:bg-amber-500 transition-colors"
                    >
                      Enregistrer l'opérateur
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-auto flex-1 max-h-96 table-scrollbar">
                <table className="w-full text-left text-xs text-slate-300 divide-y divide-slate-800">
                  <thead className="bg-slate-950 text-slate-300 font-bold sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3">Nom_Operateur</th>
                      <th className="py-2.5 px-3">Matricule</th>
                      <th className="py-2.5 px-3">Poste / Rôle</th>
                      <th className="py-2.5 px-3 text-center">Statut</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-900">
                    {currentOps.map((op) => {
                      const isInactive = op.statut === 'Inactif';
                      return (
                        <tr
                          key={op.id}
                          className={`transition-colors ${
                            isInactive
                              ? 'bg-rose-950/15 hover:bg-rose-950/25'
                              : 'hover:bg-amber-500/5'
                          }`}
                        >
                          <td className={`py-2.5 px-3 font-bold ${isInactive ? 'text-slate-400' : 'text-slate-100'}`}>
                            {op.nom}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">{op.matricule || '-'}</td>
                          <td className={`py-2.5 px-3 ${isInactive ? 'text-slate-400' : 'text-slate-300'}`}>
                            {op.poste || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <select
                              aria-label={`Statut de ${op.nom}`}
                              value={isInactive ? 'Inactif' : 'Actif'}
                              onChange={(e) =>
                                onUpdateOperateurStatut?.(
                                  op.id || op.nom,
                                  e.target.value as 'Actif' | 'Inactif'
                                )
                              }
                              disabled={!onUpdateOperateurStatut}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border outline-none cursor-pointer transition-colors [color-scheme:dark] ${
                                isInactive
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 hover:bg-rose-500/30 focus:ring-2 focus:ring-rose-500/35'
                                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25 focus:ring-2 focus:ring-emerald-500/35'
                              }`}
                            >
                              <option value="Actif" className="bg-slate-950 text-emerald-300 font-bold">
                                Actif
                              </option>
                              <option value="Inactif" className="bg-slate-950 text-rose-400 font-bold">
                                Inactif
                              </option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {onDeleteOperateur && (
                              <button
                                type="button"
                                onClick={() => onDeleteOperateur(op.id)}
                                className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                                title="Supprimer cet opérateur"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 2: Types_Coupe */}
            <div className="bg-slate-900 border border-slate-800/90 rounded-xl overflow-hidden shadow-md shadow-black/25 flex flex-col">
              <div className="p-4 bg-gradient-to-r from-purple-950/40 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-purple-400" />
                  <span className="font-extrabold text-sm text-slate-100">
                    Onglet <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-purple-300 font-mono">Types_Coupe</code> ({currentTypes.length} types)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingType(!isAddingType)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 rounded-lg transition-colors border border-purple-500/35"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAddingType ? 'Fermer' : 'Ajouter'}</span>
                </button>
              </div>

              {/* Inline Form to Add Cut Type */}
              {isAddingType && (
                <div className="p-4 bg-purple-950/25 border-b border-purple-500/25 space-y-3">
                  <span className="text-xs font-bold text-purple-200 block">Nouveau Type de Coupe</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Nom (ex: Ébavuré Fin)"
                      value={newTypeNom}
                      onChange={(e) => setNewTypeNom(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-purple-500 outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Description"
                      value={newTypeDesc}
                      onChange={(e) => setNewTypeDesc(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-purple-500 outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Calibres (ex: 1/4, 3/8)"
                      value={newTypeCalibres}
                      onChange={(e) => setNewTypeCalibres(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-1 focus:ring-purple-500 outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTypeNom.trim()) return;
                        if (onAddTypeCutt) {
                          onAddTypeCutt(newTypeNom.trim(), newTypeDesc.trim() || undefined, newTypeCalibres.trim() || undefined);
                        }
                        setNewTypeNom('');
                        setNewTypeDesc('');
                        setIsAddingType(false);
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-purple-600 text-white rounded-lg hover:bg-purple-500 transition-colors"
                    >
                      Enregistrer le type
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-auto flex-1 max-h-96 table-scrollbar">
                <table className="w-full text-left text-xs text-slate-300 divide-y divide-slate-800">
                  <thead className="bg-slate-950 text-slate-300 font-bold sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3">Type_Cutt</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3">Calibres Compatibles</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-900">
                    {currentTypes.map((t) => (
                      <tr key={t.id} className="hover:bg-purple-500/5 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-slate-100">{t.nom}</td>
                        <td className="py-2.5 px-3 text-slate-300">{t.description || '-'}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">{t.calibresCompatibles || 'Tous'}</td>
                        <td className="py-2.5 px-3 text-right">
                          {onDeleteTypeCutt && (
                            <button
                              type="button"
                              onClick={() => onDeleteTypeCutt(t.id)}
                              className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                              title="Supprimer ce type de coupe"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Dropdown Integration Guide Box */}
          <div className="p-5 rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/45 via-slate-900 to-slate-900 shadow-md shadow-black/25 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-indigo-400" />
              <h4 className="font-extrabold text-indigo-200 text-sm">
                Comment configurer les Menus Déroulants (Dropdowns) dans votre feuille Google Sheets ?
              </h4>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Pour que les personnes saisissant directement dans votre Google Sheet puissent sélectionner les mêmes noms d’opérateurs et types de coupe sans fautes de frappe :
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-slate-950/85 border border-indigo-500/25 rounded-lg space-y-1.5">
                <span className="font-bold text-indigo-200 block">Étape 1 : Créer les 2 onglets</span>
                <p className="text-slate-400 text-[11px]">
                  Dans votre Google Sheet, créez deux onglets nommés <code className="px-1 py-0.5 rounded bg-slate-900 text-amber-300 font-mono">Operateurs</code> et <code className="px-1 py-0.5 rounded bg-slate-900 text-purple-300 font-mono">Types_Coupe</code> et collez les deux tables ci-dessus avec leurs en-têtes.
                </p>
              </div>

              <div className="p-3.5 bg-slate-950/85 border border-indigo-500/25 rounded-lg space-y-1.5">
                <span className="font-bold text-indigo-200 block">Étape 2 : Menu Déroulant Opérateur</span>
                <p className="text-slate-400 text-[11px]">
                  Sélectionnez la colonne C (Nom_Operateur) dans <code className="px-1 py-0.5 rounded bg-slate-900 text-indigo-300 font-mono">Production_Cutting</code> et <code className="px-1 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono">Production_Tapring</code> &gt; <em>Données &gt; Validation des données &gt; Menu déroulant (d'une plage)</em> :
                </p>
                <code className="block bg-indigo-500/15 p-1.5 rounded font-mono text-[10px] text-indigo-200 font-bold border border-indigo-500/30">
                  =Operateurs!$B$2:$B$100
                </code>
              </div>

              <div className="p-3.5 bg-slate-950/85 border border-indigo-500/25 rounded-lg space-y-1.5">
                <span className="font-bold text-indigo-200 block">Étape 3 : Menu Déroulant Type_Cutt</span>
                <p className="text-slate-400 text-[11px]">
                  Sélectionnez la colonne E (Type_Cutt) dans <code className="px-1 py-0.5 rounded bg-slate-900 text-indigo-300 font-mono">Production_Cutting</code> &gt; <em>Données &gt; Validation des données &gt; Menu déroulant (d'une plage)</em> :
                </p>
                <code className="block bg-indigo-500/15 p-1.5 rounded font-mono text-[10px] text-indigo-200 font-bold border border-indigo-500/30">
                  =Types_Coupe!$B$2:$B$50
                </code>
              </div>
            </div>
          </div>
        </div>
        )
      )}
    </div>
  );
}

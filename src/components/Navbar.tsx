import {
  Scissors,
  Gauge,
  Flame,
  BarChart3,
  Sheet,
  Link2,
  RefreshCw,
  ExternalLink,
  Settings2,
  ClipboardCheck,
  ShieldCheck,
  Lock,
  ArrowLeft,
  QrCode,
  WifiOff,
  CloudUpload,
} from 'lucide-react';
import { LinkedSheetConfig } from '../types/production';
import { PWAInstallButton } from './PWAInstallButton';
import { BenroProdBrand } from './BenroProdBrand';

export type ActiveTab = 'cutting' | 'tapring' | 'shrinking' | 'kpi' | 'sheets';
export type WorkspaceMode = 'chef' | 'admin';

interface NavbarProps {
  workspaceMode: WorkspaceMode;
  onWorkspaceModeChange: (mode: WorkspaceMode) => void;
  isAdminAuthenticated: boolean;
  onAdminLock?: () => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
  onOpenLinkSheetModal?: () => void;
  onOpenQrModal?: () => void;
  isKioskMode?: boolean;
  onSyncFromSheet?: () => Promise<any>;
  isSyncing?: boolean;
  isOnline?: boolean;
  pendingOfflineCount?: number;
}

export function Navbar({
  workspaceMode,
  onWorkspaceModeChange,
  isAdminAuthenticated,
  onAdminLock,
  activeTab,
  onTabChange,
  linkedSheetConfig,
  onOpenLinkSheetModal,
  onOpenQrModal,
  isKioskMode = false,
  onSyncFromSheet,
  isSyncing,
  isOnline = true,
  pendingOfflineCount = 0,
}: NavbarProps) {
  const showAdminWorkspace = workspaceMode === 'admin' && isAdminAuthenticated;
  const isChefMode = workspaceMode === 'chef';

  return (
    <header
      className={`sticky top-0 z-30 backdrop-blur-xl border-b transition-colors ${
        isChefMode
          ? 'bg-white/95 border-slate-200 shadow-sm shadow-slate-200/60'
          : 'bg-slate-950/85 border-slate-800/80 shadow-lg shadow-black/25'
      }`}
    >
      <div className="max-w-[1520px] mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => {
              if (showAdminWorkspace) onTabChange('kpi');
              else onWorkspaceModeChange('chef');
            }}
            className="flex items-center shrink-0 group text-left cursor-pointer"
            title="BenroProd — Suivi Production"
          >
            <BenroProdBrand
              tone={isChefMode ? 'light' : 'dark'}
              size="md"
              subtitle={
                isChefMode
                  ? "Masque Chef d'Équipe"
                  : 'Admin / Resp. Production'
              }
            />
          </button>

          {/* Zone 2: Navigation Tabs (Only when Admin / Resp. Production is unlocked) */}
          {showAdminWorkspace ? (
            <nav className="hidden md:flex items-center gap-1 min-w-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => onTabChange('cutting')}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  activeTab === 'cutting'
                    ? 'bg-indigo-500/15 text-indigo-200 border border-indigo-400/35 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Scissors className={`w-3.5 h-3.5 ${activeTab === 'cutting' ? 'text-indigo-400' : 'text-slate-500'}`} />
                <span>1. Cutting_12cm</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('tapring')}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  activeTab === 'tapring'
                    ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/35 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Gauge className={`w-3.5 h-3.5 ${activeTab === 'tapring' ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>2. Tappring</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('shrinking')}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  activeTab === 'shrinking'
                    ? 'bg-sky-500/15 text-sky-200 border border-sky-400/35 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${activeTab === 'shrinking' ? 'text-sky-400' : 'text-slate-500'}`} />
                <span>3. Shrinking</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('kpi')}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  activeTab === 'kpi'
                    ? 'bg-violet-500/15 text-violet-200 border border-violet-400/35 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <BarChart3 className={`w-3.5 h-3.5 ${activeTab === 'kpi' ? 'text-violet-400' : 'text-slate-500'}`} />
                <span>
                  <span className="hidden xl:inline">4. Tableau de bord KPI</span>
                  <span className="xl:hidden">4. KPI</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('sheets')}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  activeTab === 'sheets'
                    ? 'bg-teal-500/15 text-teal-200 border border-teal-400/35 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Sheet className={`w-3.5 h-3.5 ${activeTab === 'sheets' ? 'text-teal-400' : 'text-slate-500'}`} />
                <span>
                  <span className="hidden xl:inline">Tables Google Sheets</span>
                  <span className="xl:hidden">Tables Sheets</span>
                </span>
              </button>
            </nav>
          ) : (
            <div
              className={`hidden md:flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg border ${
                isChefMode
                  ? 'text-slate-700 bg-slate-100 border-slate-200'
                  : 'text-slate-300 bg-slate-900/90 border-slate-800'
              }`}
            >
              <ClipboardCheck className={`w-4 h-4 ${isChefMode ? 'text-emerald-600' : 'text-emerald-400'}`} />
              <span>
                {isChefMode
                  ? 'Saisie des réalisations uniquement (Cutting, Tappring & Shrinking)'
                  : 'Vérification accès Administrateur / Responsable Production'}
              </span>
            </div>
          )}

          {/* Zone 3: Role Switch & Admin Google Sheet Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <span
                title="Connexion Internet coupée : les saisies sont enregistrées localement et synchronisées au retour du réseau"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border rounded-lg whitespace-nowrap shrink-0 ${
                  isChefMode
                    ? 'text-amber-900 bg-amber-100 border-amber-300'
                    : 'text-amber-200 bg-amber-500/20 border-amber-400/40'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Hors-ligne</span>
              </span>
            )}

            {pendingOfflineCount > 0 && (
              <span
                title={`${pendingOfflineCount} saisie(s) en attente d'envoi vers Google Sheets`}
                className={`flex items-center gap-1 px-2 py-1.5 text-xs font-mono font-bold border rounded-lg whitespace-nowrap shrink-0 ${
                  isChefMode
                    ? 'text-indigo-800 bg-indigo-50 border-indigo-200'
                    : 'text-indigo-200 bg-indigo-500/20 border-indigo-400/40'
                }`}
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                <span>{pendingOfflineCount}</span>
              </span>
            )}

            <PWAInstallButton tone={isChefMode ? 'light' : 'dark'} />

            {linkedSheetConfig?.isConnected && onSyncFromSheet && (isChefMode || showAdminWorkspace) && (
              <button
                type="button"
                onClick={onSyncFromSheet}
                disabled={isSyncing || !isOnline}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  isChefMode
                    ? 'text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100'
                    : 'text-indigo-200 bg-indigo-500/15 border-indigo-400/30 hover:bg-indigo-500/25'
                }`}
                title={
                  isOnline
                    ? 'Actualiser les données depuis Google Sheets'
                    : 'Actualisation indisponible hors-ligne'
                }
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isChefMode ? 'text-indigo-600' : 'text-indigo-400'} ${
                    isSyncing ? 'animate-spin' : ''
                  }`}
                />
                <span className="hidden sm:inline">{isSyncing ? 'Sync...' : 'Sync'}</span>
              </button>
            )}

            {showAdminWorkspace && linkedSheetConfig?.isConnected && linkedSheetConfig.spreadsheetId && (
              <a
                href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(linkedSheetConfig.spreadsheetId)}/edit`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 rounded-lg hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0"
                title="Ouvrir votre feuille dans Google Sheets"
              >
                <span className="hidden sm:inline">Google Sheets</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}

            {showAdminWorkspace && onOpenLinkSheetModal && (
              <button
                type="button"
                onClick={onOpenLinkSheetModal}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  linkedSheetConfig?.isConnected && linkedSheetConfig.syncError
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/50 hover:bg-rose-500/30'
                    : linkedSheetConfig?.isConnected && !linkedSheetConfig.webhookUrl
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 hover:bg-amber-500/30'
                    : linkedSheetConfig?.isConnected
                    ? 'text-slate-200 bg-slate-900 border-slate-700/80 hover:bg-slate-800'
                    : 'bg-teal-500/20 text-teal-200 border-teal-400/45 hover:bg-teal-500/30'
                }`}
                title={
                  linkedSheetConfig?.isConnected && !linkedSheetConfig.webhookUrl
                    ? "URL Apps Script (/exec) manquante : cliquez pour activer l'écriture dans Google Sheets"
                    : 'Gérer la liaison et le script Apps Script Google Sheets'
                }
              >
                {linkedSheetConfig?.isConnected ? (
                  <>
                    <Settings2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        linkedSheetConfig.syncError
                          ? 'text-rose-300'
                          : !linkedSheetConfig.webhookUrl
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }`}
                    />
                    <span className="hidden sm:inline">
                      {linkedSheetConfig.syncError
                        ? 'Liaison (!)'
                        : !linkedSheetConfig.webhookUrl
                        ? 'Liaison (Script requis)'
                        : 'Liaison'}
                    </span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                    <span className="hidden sm:inline">Lier Google Sheets</span>
                  </>
                )}
              </button>
            )}

            {onOpenQrModal && !isKioskMode && (isChefMode || showAdminWorkspace) && (
              <button
                type="button"
                onClick={onOpenQrModal}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isChefMode
                    ? 'text-slate-700 bg-slate-100 border-slate-300 hover:bg-slate-200'
                    : 'text-violet-200 bg-violet-500/15 border-violet-400/35 hover:bg-violet-500/25'
                }`}
                title="Générer un Code QR pour la saisie sur tablette ou mobile"
              >
                <QrCode className={`w-3.5 h-3.5 ${isChefMode ? 'text-indigo-600' : 'text-violet-300'}`} />
                <span className="hidden sm:inline">Code QR</span>
              </button>
            )}

            {isChefMode ? (
              !isKioskMode && (
                <button
                  type="button"
                  onClick={() => onWorkspaceModeChange('admin')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-all whitespace-nowrap shrink-0 shadow-2xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Admin / Resp. Prod</span>
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onWorkspaceModeChange('chef')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-lg transition-all whitespace-nowrap shrink-0"
                  title="Basculer vers le masque de saisie Chef d'Équipe"
                >
                  {showAdminWorkspace ? (
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span className="hidden xl:inline">Masque Chef d&apos;Équipe</span>
                  <span className="hidden sm:inline xl:hidden">Chef d&apos;Équipe</span>
                  <span className="sm:hidden">Chef</span>
                </button>

                {showAdminWorkspace && onAdminLock && (
                  <button
                    type="button"
                    onClick={onAdminLock}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 rounded-lg transition-all whitespace-nowrap shrink-0"
                    title="Verrouiller l'espace Administrateur et revenir au masque Chef d'Équipe"
                  >
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                    <span className="hidden xl:inline">Verrouiller</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Mobile Navigation Row (Only when Admin / Resp. Production is unlocked) */}
        {showAdminWorkspace && (
          <div className="md:hidden flex items-center justify-between border-t border-slate-800/80 py-2 overflow-x-auto gap-2">
            <button
              type="button"
              onClick={() => onTabChange('cutting')}
              className={`px-3 py-1.5 text-xs rounded-md font-semibold whitespace-nowrap shrink-0 ${
                activeTab === 'cutting' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              1. Cutting_12cm
            </button>
            <button
              type="button"
              onClick={() => onTabChange('tapring')}
              className={`px-3 py-1.5 text-xs rounded-md font-semibold whitespace-nowrap shrink-0 ${
                activeTab === 'tapring' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              2. Tappring
            </button>
            <button
              type="button"
              onClick={() => onTabChange('shrinking')}
              className={`px-3 py-1.5 text-xs rounded-md font-semibold whitespace-nowrap shrink-0 ${
                activeTab === 'shrinking' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              3. Shrinking
            </button>
            <button
              type="button"
              onClick={() => onTabChange('kpi')}
              className={`px-3 py-1.5 text-xs rounded-md font-semibold whitespace-nowrap shrink-0 ${
                activeTab === 'kpi' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              4. KPI
            </button>
            <button
              type="button"
              onClick={() => onTabChange('sheets')}
              className={`px-3 py-1.5 text-xs rounded-md font-semibold whitespace-nowrap shrink-0 ${
                activeTab === 'sheets' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sheets
            </button>
          </div>
        )}
      </div>
    </header>
  );
}


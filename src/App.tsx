/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, Code2, ExternalLink, RefreshCw } from 'lucide-react';
import {
  ActiveTab,
  WorkspaceMode,
  Navbar,
} from './components/Navbar';
import { CuttingForm } from './components/CuttingForm';
import { TapringForm } from './components/TapringForm';
import { ShrinkingForm } from './components/ShrinkingForm';
import { KPIDashboard } from './components/KPIDashboard';
import { GoogleSheetsTables } from './components/GoogleSheetsTables';
import { GoogleDriveExportModal } from './components/GoogleDriveExportModal';
import { LinkExistingSheetModal } from './components/LinkExistingSheetModal';
import { AdminAccessGate, AdminAuthState } from './components/AdminAccessGate';
import { ChefSaisieView } from './components/ChefSaisieView';
import { QrCodeSaisieModal } from './components/QrCodeSaisieModal';
import {
  OperationType,
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  LinkedSheetConfig,
  OperateurRecord,
  TypeCuttRecord,
  SaveRecordSyncResult,
} from './types/production';

import {
  getParametres,
  saveParametres,
  resetParametres,
  getCuttingRecords,
  addCuttingRecord,
  deleteCuttingRecord,
  getTapringRecords,
  addTapringRecord,
  deleteTapringRecord,
  getShrinkingRecords,
  addShrinkingRecord,
  deleteShrinkingRecord,
  getShrinkingLengths,
  addShrinkingLength,
  getOperateurs,
  getOperateursDetailed,
  saveOperateursDetailed,
  addOperateur,
  updateOperateurStatut,
  deleteOperateur,
  getCuttTypes,
  getCuttTypesDetailed,
  saveCuttTypesDetailed,
  addCuttType,
  deleteCuttType,
  getLinkedSheetConfig,
  saveLinkedSheetConfig,
  clearLinkedSheetConfig,
  syncRecordToGoogleSheetWebhook,
  deleteRecordFromGoogleSheetWebhook,
  syncOperateurToGoogleSheetWebhook,
  syncOperateurStatutToGoogleSheetWebhook,
  deleteOperateurFromGoogleSheetWebhook,
  syncTypeCuttToGoogleSheetWebhook,
  deleteTypeCuttFromGoogleSheetWebhook,
  syncParametresToGoogleSheetWebhook,
  syncFullWorkbookToGoogleSheetWebhook,
  syncFromGoogleSheet,
  setStorageItem,
  STORAGE_KEYS,
  resetProductionRecords,
  isCombinedOperatorTeam,
} from './utils/storage';
import { parseMobileSaisieParams } from './utils/qrLink';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  OfflineQueueItem,
  cancelPendingSaveIfQueued,
  enqueueOfflineDelete,
  enqueueOfflineSave,
  flushOfflineQueue,
  getOfflineQueue,
  getPendingOfflineRecordKeys,
  mergeRecordsWithOfflineQueue,
} from './utils/offlineQueue';

export default function App() {
  // Workspace Role Mode:
  // 'chef' = Masque de saisie Chef d'Équipe (réalisations Cutting & Tapring uniquement)
  // 'admin' = Module complet Administrateur / Responsable Production
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('chef');
  // Navigation State as per Main Algorithm:
  // 1. Cutting_12cm | 2. Tapring | 3. Tableau de bord KPI | (+ Tables Google Sheets)
  const [activeTab, setActiveTab] = useState<ActiveTab>('cutting');
  const [isGoogleDriveModalOpen, setIsGoogleDriveModalOpen] = useState<boolean>(false);
  const [isLinkSheetModalOpen, setIsLinkSheetModalOpen] = useState<boolean>(false);
  const [linkSheetInitialTab, setLinkSheetInitialTab] = useState<'config' | 'webhook' | 'import'>('config');
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [chefInitialOperation, setChefInitialOperation] = useState<OperationType | undefined>(undefined);
  const [isKioskMode, setIsKioskMode] = useState<boolean>(false);

  const openLinkSheetModal = (tab: 'config' | 'webhook' | 'import' = 'config') => {
    setLinkSheetInitialTab(tab);
    setIsLinkSheetModalOpen(true);
  };

  // Application Data States
  const [parametres, setParametres] = useState<SizeParameter[]>(() => getParametres());
  const [cuttingRecords, setCuttingRecords] = useState<ProductionCuttingRecord[]>(() => getCuttingRecords());
  const [tapringRecords, setTapringRecords] = useState<ProductionTapringRecord[]>(() => getTapringRecords());
  const [shrinkingRecords, setShrinkingRecords] = useState<ProductionShrinkingRecord[]>(() => getShrinkingRecords());
  const [shrinkingLengths, setShrinkingLengths] = useState<number[]>(() => getShrinkingLengths());
  const [operateurs, setOperateurs] = useState<string[]>([]);
  const [operateursDetailed, setOperateursDetailed] = useState<OperateurRecord[]>([]);
  const [cuttTypes, setCuttTypes] = useState<string[]>([]);
  const [cuttTypesDetailed, setCuttTypesDetailed] = useState<TypeCuttRecord[]>([]);
  const [linkedSheetConfig, setLinkedSheetConfig] = useState<LinkedSheetConfig | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const isOnline = useOnlineStatus();
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => getOfflineQueue());
  const [isFlushingQueue, setIsFlushingQueue] = useState<boolean>(false);
  // Admin session token held strictly in React memory (never persisted in Web Storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthState, setAdminAuthState] = useState<AdminAuthState>({
    configured: true,
    mode: 'unconfigured',
    authenticated: false,
    expiresAt: null,
    statusLoadFailed: false,
  });
  const [isCheckingAdminAuth, setIsCheckingAdminAuth] = useState<boolean>(true);

  const pendingWebhookOpsRef = useRef<number>(0);
  const isSyncInFlightRef = useRef<boolean>(false);
  const lastSyncTimeRef = useRef<number>(0);
  const latestConfigRef = useRef<LinkedSheetConfig | null>(null);
  const serverHasSheetConfigRef = useRef<boolean | null>(null);
  const serverMissingWebhookRef = useRef<boolean>(false);
  const wasOnlineRef = useRef<boolean>(isOnline);

  const refreshOfflineQueueState = useCallback(() => {
    setOfflineQueue(getOfflineQueue());
  }, []);

  const pushSheetConfigToServer = useCallback(
    async (config: LinkedSheetConfig, tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : adminToken;
      if (!tokenToUse || !config?.isConnected || !config?.spreadsheetId) return;
      try {
        const res = await fetch('/api/sheet-config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenToUse}`,
          },
          body: JSON.stringify({ config }),
        });
        if (res.ok) {
          serverHasSheetConfigRef.current = true;
        }
      } catch {
        // Non-blocking server backup error
      }
    },
    [adminToken]
  );

  const clearSheetConfigOnServer = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/sheet-config', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (res.ok) {
        serverHasSheetConfigRef.current = false;
      }
    } catch {
      // Non-blocking server delete error
    }
  }, [adminToken]);

  const fetchAdminAuthStatus = useCallback(
    async (tokenOverride?: string | null) => {
      setIsCheckingAdminAuth(true);
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : adminToken;
      try {
        const headers: Record<string, string> = {};
        if (tokenToUse) {
          headers.Authorization = `Bearer ${tokenToUse}`;
        }
        const response = await fetch('/api/admin-auth/status', {
          method: 'GET',
          headers,
          cache: 'no-store',
        });
        const data = await response.json().catch(() => null);
        if (response.ok && data) {
          const isAuth = Boolean(data.authenticated && tokenToUse);
          if (!isAuth && tokenToUse) {
            setAdminToken(null);
          }
          setAdminAuthState({
            configured: Boolean(data.configured),
            mode: data.mode || 'unconfigured',
            authenticated: isAuth,
            expiresAt: isAuth ? data.expiresAt ?? null : null,
            statusLoadFailed: false,
            locked: Boolean(data.locked),
            lockedUntil: data.lockedUntil ?? null,
            remainingAttempts:
              typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
          });
        } else {
          setAdminAuthState((prev) => ({
            ...prev,
            authenticated: false,
            expiresAt: null,
            statusLoadFailed: true,
          }));
        }
      } catch {
        setAdminAuthState((prev) => ({
          ...prev,
          authenticated: false,
          expiresAt: null,
          statusLoadFailed: true,
        }));
      } finally {
        setIsCheckingAdminAuth(false);
      }
    },
    [adminToken]
  );

  const handleAdminAuthenticated = useCallback(
    (token: string, mode: 'env' | 'claimed', expiresAt: number | null) => {
      setAdminToken(token);
      setAdminAuthState({
        configured: true,
        mode,
        authenticated: true,
        expiresAt,
        statusLoadFailed: false,
        locked: false,
        lockedUntil: null,
        remainingAttempts: 5,
      });
    },
    []
  );

  const handleAdminLock = useCallback(async () => {
    const currentToken = adminToken;
    setAdminToken(null);
    setAdminAuthState((prev) => ({
      ...prev,
      authenticated: false,
      expiresAt: null,
    }));
    setWorkspaceMode('chef');
    if (currentToken) {
      try {
        await fetch('/api/admin-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Ignore network errors during local lock
      }
    }
    await fetchAdminAuthStatus(null);
  }, [adminToken, fetchAdminAuthStatus]);

  const verifyAdminSessionForMutation = useCallback(async (): Promise<boolean> => {
    if (!adminToken) {
      await fetchAdminAuthStatus(null);
      return false;
    }
    try {
      const response = await fetch('/api/admin-auth/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.authenticated) {
        return true;
      }
    } catch {
      // Verification failed
    }
    setAdminToken(null);
    setAdminAuthState((prev) => ({
      ...prev,
      authenticated: false,
      expiresAt: null,
    }));
    return false;
  }, [adminToken, fetchAdminAuthStatus]);

  // Initialize data from local storage (or factory defaults) & check admin auth status
  useEffect(() => {
    setParametres(getParametres());
    setCuttingRecords(getCuttingRecords());
    setTapringRecords(getTapringRecords());
    setShrinkingRecords(getShrinkingRecords());
    setShrinkingLengths(getShrinkingLengths());
    setOperateurs(getOperateurs());
    setOperateursDetailed(getOperateursDetailed());
    setCuttTypes(getCuttTypes());
    setCuttTypesDetailed(getCuttTypesDetailed());
    const localCfg = getLinkedSheetConfig();
    const urlParams =
      typeof window !== 'undefined'
        ? parseMobileSaisieParams(window.location.search, window.location.hash)
        : null;

    let effectiveCfg = localCfg;
    if (urlParams?.sheetConfigFromUrl) {
      const incoming = urlParams.sheetConfigFromUrl;
      const sameSheet = localCfg?.spreadsheetId === incoming.spreadsheetId;
      effectiveCfg = {
        ...(sameSheet && localCfg ? localCfg : {}),
        ...incoming,
        webhookUrl: incoming.webhookUrl || (sameSheet ? localCfg?.webhookUrl : undefined),
        isConnected: true,
        autoSyncEnabled: true,
      };
      saveLinkedSheetConfig(effectiveCfg);
    }

    if (urlParams?.isSaisieMode) {
      setWorkspaceMode('chef');
      if (urlParams.initialOperation) {
        setChefInitialOperation(urlParams.initialOperation);
      }
      if (urlParams.isKioskMode) {
        setIsKioskMode(true);
      }
      if (typeof window !== 'undefined' && urlParams.sheetConfigFromUrl) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('sid');
        cleanUrl.searchParams.delete('wh');
        cleanUrl.searchParams.delete('wid');
        cleanUrl.searchParams.delete('sn');
        cleanUrl.hash = '';
        if (!cleanUrl.searchParams.get('mode')) {
          cleanUrl.searchParams.set('mode', 'saisie');
        }
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    }

    setLinkedSheetConfig(effectiveCfg);
    latestConfigRef.current = effectiveCfg;
    setIsLoaded(true);
    void fetchAdminAuthStatus(null);

    // Charger la liaison Google Sheets partagée depuis le serveur (y compris webhookUrl depuis env Render)
    void (async () => {
      try {
        const res = await fetch('/api/sheet-config', { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.config?.isConnected && data.config.spreadsheetId) {
          serverHasSheetConfigRef.current = true;
          serverMissingWebhookRef.current = !data.config.webhookUrl;
          const serverCfg = data.config as LinkedSheetConfig;
          const currentLocal = latestConfigRef.current;
          const shouldAdoptServer =
            !currentLocal?.isConnected ||
            currentLocal.spreadsheetId !== serverCfg.spreadsheetId ||
            (!currentLocal.webhookUrl && Boolean(serverCfg.webhookUrl));
          if (shouldAdoptServer) {
            const mergedCfg: LinkedSheetConfig =
              currentLocal?.isConnected && currentLocal.spreadsheetId === serverCfg.spreadsheetId
                ? {
                    ...serverCfg,
                    ...currentLocal,
                    webhookUrl: currentLocal.webhookUrl || serverCfg.webhookUrl,
                  }
                : serverCfg;
            saveLinkedSheetConfig(mergedCfg);
            latestConfigRef.current = mergedCfg;
            setLinkedSheetConfig(mergedCfg);
          }
        } else {
          serverHasSheetConfigRef.current = false;
          serverMissingWebhookRef.current = true;
        }
      } catch {
        // Ignore transient network errors on initial check
      }
    })();
  }, []);

  useEffect(() => {
    if (
      adminToken &&
      linkedSheetConfig?.isConnected &&
      linkedSheetConfig.spreadsheetId &&
      (serverHasSheetConfigRef.current === false ||
        (serverMissingWebhookRef.current && Boolean(linkedSheetConfig.webhookUrl)))
    ) {
      serverMissingWebhookRef.current = false;
      void pushSheetConfigToServer(linkedSheetConfig, adminToken);
    }
  }, [adminToken, linkedSheetConfig, pushSheetConfigToServer]);

  useEffect(() => {
    latestConfigRef.current = linkedSheetConfig;
  }, [linkedSheetConfig]);

  // Synchronisation en direct depuis la feuille Google Sheets
  const handleSyncFromGoogleSheet = async (configOverride?: LinkedSheetConfig) => {
    const config = configOverride || latestConfigRef.current || linkedSheetConfig;
    if (!config || !config.isConnected) {
      return { success: false, message: 'Aucune feuille Google Sheets liée' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        success: false,
        offline: true,
        message: 'Mode hors-ligne actif : données locales conservées.',
      };
    }
    if (!configOverride && pendingWebhookOpsRef.current > 0) {
      return { success: false, message: 'Écriture ou suppression vers Google Sheets en cours...' };
    }
    if (!configOverride && isSyncInFlightRef.current) {
      return { success: false, message: 'Synchronisation déjà en cours...' };
    }

    isSyncInFlightRef.current = true;
    lastSyncTimeRef.current = Date.now();
    setIsSyncing(true);
    try {
      // Avant de lire Google Sheets, envoyer d'abord les saisies hors-ligne en attente
      if (config.webhookUrl && getOfflineQueue().length > 0) {
        setIsFlushingQueue(true);
        try {
          await flushOfflineQueue(config);
          refreshOfflineQueueState();
        } finally {
          setIsFlushingQueue(false);
        }
      }

      const res = await syncFromGoogleSheet(config);

      // Si une écriture ou suppression locale a démarré pendant le fetch, ne pas écraser l'état local avec un snapshot antérieur
      if (!configOverride && pendingWebhookOpsRef.current > 0) {
        return { success: false, message: 'Opération locale prioritaire en cours' };
      }

      if (res.success) {
        const remainingQueue = getOfflineQueue();
        // Règle : Google Sheets est la Source de Vérité, tout en préservant les saisies/suppressions hors-ligne non encore transmises.
        if (Array.isArray(res.cuttingRecords)) {
          const mergedCutting = mergeRecordsWithOfflineQueue(
            res.cuttingRecords,
            'Cutting_12cm',
            remainingQueue
          );
          setCuttingRecords(mergedCutting);
          setStorageItem(STORAGE_KEYS.CUTTING, mergedCutting);
        }
        if (Array.isArray(res.tapringRecords)) {
          const mergedTapring = mergeRecordsWithOfflineQueue(
            res.tapringRecords,
            'Tapring',
            remainingQueue
          );
          setTapringRecords(mergedTapring);
          setStorageItem(STORAGE_KEYS.TAPRING, mergedTapring);
        }
        if (Array.isArray(res.shrinkingRecords)) {
          const mergedShrinking = mergeRecordsWithOfflineQueue(
            res.shrinkingRecords,
            'Shrinking',
            remainingQueue
          );
          setShrinkingRecords(mergedShrinking);
          setStorageItem(STORAGE_KEYS.SHRINKING, mergedShrinking);
        }

        // Mettre à jour les listes d'opérateurs (y compris si supprimés dans Sheets -> [])
        if (Array.isArray(res.operateursRecords)) {
          const cleanOps = res.operateursRecords.filter(
            (o) => o && o.nom && !isCombinedOperatorTeam(o.nom)
          );
          saveOperateursDetailed(cleanOps);
          setOperateursDetailed(cleanOps);
          setOperateurs(cleanOps.filter((o) => o.statut !== 'Inactif').map((o) => o.nom));
        } else if (res.operateursNames && res.operateursNames.length > 0) {
          res.operateursNames
            .filter((name) => name && !isCombinedOperatorTeam(name))
            .forEach((name) => addOperateur(name));
          setOperateurs(getOperateurs());
          setOperateursDetailed(getOperateursDetailed());
        }

        // Mettre à jour les types de coupe (y compris si supprimés dans Sheets -> [])
        if (Array.isArray(res.cuttTypesRecords)) {
          setCuttTypesDetailed(res.cuttTypesRecords);
          setCuttTypes(res.cuttTypesRecords.filter((t) => t.statut !== 'Inactif').map((t) => t.nom));
        } else if (res.cuttTypesNames && res.cuttTypesNames.length > 0) {
          res.cuttTypesNames.forEach((name) => addCuttType(name));
          setCuttTypes(getCuttTypes());
          setCuttTypesDetailed(getCuttTypesDetailed());
        }

        // Mettre à jour les paramètres de production (Poids unitaires, références)
        if (res.parametres && res.parametres.length > 0) {
          setParametres(res.parametres);
          saveParametres(res.parametres);
        }

        const currentCfg = latestConfigRef.current || config;
        const updatedConfig: LinkedSheetConfig = {
          ...currentCfg,
          sheetNameCutting: res.detectedSheetNames?.cutting || currentCfg.sheetNameCutting,
          sheetNameTapring: res.detectedSheetNames?.tapring || currentCfg.sheetNameTapring,
          sheetNameShrinking: res.detectedSheetNames?.shrinking || currentCfg.sheetNameShrinking,
          sheetNameParams: res.detectedSheetNames?.params || currentCfg.sheetNameParams,
          sheetNameOperateurs: res.detectedSheetNames?.operateurs || currentCfg.sheetNameOperateurs,
          sheetNameTypesCutt: res.detectedSheetNames?.typesCutt || currentCfg.sheetNameTypesCutt,
          lastFetchedAt: new Date().toISOString(),
          syncError: undefined,
          fetchedCounts: {
            cutting: res.cuttingRecords?.length || 0,
            tapring: res.tapringRecords?.length || 0,
            shrinking: res.shrinkingRecords?.length || 0,
            params: res.parametres?.length || 0,
            operateurs: res.operateursRecords?.length || 0,
            typesCutt: res.cuttTypesRecords?.length || 0,
          },
        };
        saveLinkedSheetConfig(updatedConfig);
        latestConfigRef.current = updatedConfig;
        setLinkedSheetConfig(updatedConfig);

        return {
          success: true,
          message: res.message,
          cuttingCount: res.cuttingRecords?.length || 0,
          tapringCount: res.tapringRecords?.length || 0,
          shrinkingCount: res.shrinkingRecords?.length || 0,
          operateursCount: res.operateursRecords?.length || 0,
          typesCuttCount: res.cuttTypesRecords?.length || 0,
        };
      } else {
        const currentCfg = latestConfigRef.current || config;
        const updatedConfig: LinkedSheetConfig = {
          ...currentCfg,
          syncError: res.message,
        };
        saveLinkedSheetConfig(updatedConfig);
        latestConfigRef.current = updatedConfig;
        setLinkedSheetConfig(updatedConfig);

        return {
          success: false,
          message: res.message,
          isAccessRestricted: res.isAccessRestricted,
        };
      }
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Erreur lors de la synchronisation',
      };
    } finally {
      isSyncInFlightRef.current = false;
      setIsSyncing(false);
    }
  };

  // Synchronisation automatique en temps réel : au démarrage, toutes les 10s, et instantanément au retour sur l'onglet
  useEffect(() => {
    if (!linkedSheetConfig?.isConnected || linkedSheetConfig?.autoSyncEnabled === false) {
      return;
    }

    // Lecture immédiate à la connexion / ouverture
    handleSyncFromGoogleSheet(linkedSheetConfig);

    // Scrutation automatique toutes les 10 secondes
    const interval = setInterval(() => {
      handleSyncFromGoogleSheet();
    }, 10000);

    // Déclenchement instantané lorsque l'utilisateur revient de Google Sheets vers l'application
    const triggerInstantSync = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Date.now() - lastSyncTimeRef.current < 1500) return;
      handleSyncFromGoogleSheet();
    };

    window.addEventListener('focus', triggerInstantSync);
    document.addEventListener('visibilitychange', triggerInstantSync);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', triggerInstantSync);
      document.removeEventListener('visibilitychange', triggerInstantSync);
    };
  }, [
    linkedSheetConfig?.spreadsheetId,
    linkedSheetConfig?.webhookUrl,
    linkedSheetConfig?.autoSyncEnabled,
    linkedSheetConfig?.isConnected,
  ]);

  const handleFlushOfflineQueue = useCallback(async () => {
    const config = latestConfigRef.current || linkedSheetConfig;
    if (!config?.isConnected || !config.webhookUrl) {
      return { flushedCount: 0, remainingCount: getOfflineQueue().length };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        flushedCount: 0,
        remainingCount: getOfflineQueue().length,
        lastError: 'Appareil hors-ligne',
      };
    }

    setIsFlushingQueue(true);
    try {
      const result = await flushOfflineQueue(config);
      refreshOfflineQueueState();
      if (result.flushedCount > 0) {
        await handleSyncFromGoogleSheet(config);
      }
      return result;
    } finally {
      setIsFlushingQueue(false);
    }
  }, [linkedSheetConfig, refreshOfflineQueueState]);

  // Envoi automatique de la file hors-ligne dès le retour de la connexion Internet
  useEffect(() => {
    const justReconnected = !wasOnlineRef.current && isOnline;
    wasOnlineRef.current = isOnline;

    if (!isOnline || !linkedSheetConfig?.isConnected) return;

    if (getOfflineQueue().length > 0 && linkedSheetConfig.webhookUrl) {
      void handleFlushOfflineQueue();
    } else if (justReconnected) {
      void handleSyncFromGoogleSheet(linkedSheetConfig);
    }
  }, [
    isOnline,
    linkedSheetConfig?.isConnected,
    linkedSheetConfig?.webhookUrl,
    handleFlushOfflineQueue,
  ]);

  // Handlers for Cutting
  const handleSaveCutting = async (
    record: Omit<ProductionCuttingRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionCuttingRecord) => void
  ): Promise<SaveRecordSyncResult> => {
    const saved = addCuttingRecord(record);
    setCuttingRecords((prev) => [saved, ...prev]);
    onCreated?.(saved);

    if (!linkedSheetConfig?.isConnected) {
      return { status: 'local_only' };
    }

    if (!linkedSheetConfig.webhookUrl) {
      enqueueOfflineSave(
        'Cutting_12cm',
        saved,
        linkedSheetConfig.sheetNameCutting,
        'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
      );
      refreshOfflineQueueState();
      return {
        status: 'missing_webhook',
        message: "URL Apps Script (/exec) manquante dans Liaison > Onglet 2 : saisie conservée en attente.",
      };
    }

    // Envoi direct Webhook Apps Script si connecté (sinon mise en file d'attente hors-ligne)
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSave('Cutting_12cm', saved, linkedSheetConfig.sheetNameCutting);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: "Mode hors-ligne : saisie en attente d'envoi vers Google Sheets.",
      };
    }
    pendingWebhookOpsRef.current++;
    try {
      const res = await syncRecordToGoogleSheetWebhook(
        saved,
        'Cutting_12cm',
        linkedSheetConfig.webhookUrl,
        linkedSheetConfig.sheetNameCutting
      );
      if (!res.success) {
        enqueueOfflineSave('Cutting_12cm', saved, linkedSheetConfig.sheetNameCutting, res.message);
        refreshOfflineQueueState();
        return {
          status: 'queued',
          message: res.message || "Échec d'envoi vers Google Sheets (conservé en file d'attente).",
        };
      }
      if (linkedSheetConfig.syncError) {
        const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
        saveLinkedSheetConfig(updatedCfg);
        setLinkedSheetConfig(updatedCfg);
      }
      return { status: 'synced', message: res.message };
    } catch (err: any) {
      enqueueOfflineSave('Cutting_12cm', saved, linkedSheetConfig.sheetNameCutting, err?.message);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: err?.message || "Erreur réseau lors de l'envoi vers Google Sheets.",
      };
    } finally {
      pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
    }
  };

  const handleDeleteCutting = async (id: string) => {
    const targetRecord = cuttingRecords.find((r) => r.id === id);
    const remaining = cuttingRecords.filter((r) => r.id !== id);
    deleteCuttingRecord(id);
    setCuttingRecords(remaining);

    if (linkedSheetConfig?.isConnected && targetRecord) {
      if (!linkedSheetConfig.webhookUrl) {
        enqueueOfflineDelete(
          'Cutting_12cm',
          targetRecord,
          linkedSheetConfig.sheetNameCutting,
          'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
        );
        refreshOfflineQueueState();
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineDelete('Cutting_12cm', targetRecord, linkedSheetConfig.sheetNameCutting);
        refreshOfflineQueueState();
        return;
      }
      if (cancelPendingSaveIfQueued('Cutting_12cm', targetRecord)) {
        refreshOfflineQueueState();
        return;
      }
      pendingWebhookOpsRef.current++;
      try {
        const res = await deleteRecordFromGoogleSheetWebhook(
          targetRecord,
          'Cutting_12cm',
          linkedSheetConfig.webhookUrl,
          {
            sheetName: linkedSheetConfig.sheetNameCutting,
            remainingCuttingRecords: remaining,
            sheetNames: {
              cutting: linkedSheetConfig.sheetNameCutting,
              tapring: linkedSheetConfig.sheetNameTapring,
              shrinking: linkedSheetConfig.sheetNameShrinking,
              params: linkedSheetConfig.sheetNameParams,
              operateurs: linkedSheetConfig.sheetNameOperateurs,
              typesCutt: linkedSheetConfig.sheetNameTypesCutt,
            },
          }
        );
        if (!res.success && res.message) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineDelete('Cutting_12cm', targetRecord, linkedSheetConfig.sheetNameCutting, res.message);
            refreshOfflineQueueState();
          } else {
            const updatedCfg = { ...linkedSheetConfig, syncError: res.message };
            saveLinkedSheetConfig(updatedCfg);
            setLinkedSheetConfig(updatedCfg);
          }
        } else if (res.success && linkedSheetConfig.syncError) {
          const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
          saveLinkedSheetConfig(updatedCfg);
          setLinkedSheetConfig(updatedCfg);
        }
      } catch (err: any) {
        enqueueOfflineDelete('Cutting_12cm', targetRecord, linkedSheetConfig.sheetNameCutting, err?.message);
        refreshOfflineQueueState();
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  // Handlers for Tapring
  const handleSaveTapring = async (
    record: Omit<ProductionTapringRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionTapringRecord) => void
  ): Promise<SaveRecordSyncResult> => {
    const saved = addTapringRecord(record);
    setTapringRecords((prev) => [saved, ...prev]);
    onCreated?.(saved);

    if (!linkedSheetConfig?.isConnected) {
      return { status: 'local_only' };
    }

    if (!linkedSheetConfig.webhookUrl) {
      enqueueOfflineSave(
        'Tapring',
        saved,
        linkedSheetConfig.sheetNameTapring,
        'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
      );
      refreshOfflineQueueState();
      return {
        status: 'missing_webhook',
        message: "URL Apps Script (/exec) manquante dans Liaison > Onglet 2 : saisie conservée en attente.",
      };
    }

    // Envoi direct Webhook Apps Script si connecté (sinon mise en file d'attente hors-ligne)
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSave('Tapring', saved, linkedSheetConfig.sheetNameTapring);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: "Mode hors-ligne : saisie en attente d'envoi vers Google Sheets.",
      };
    }
    pendingWebhookOpsRef.current++;
    try {
      const res = await syncRecordToGoogleSheetWebhook(
        saved,
        'Tapring',
        linkedSheetConfig.webhookUrl,
        linkedSheetConfig.sheetNameTapring
      );
      if (!res.success) {
        enqueueOfflineSave('Tapring', saved, linkedSheetConfig.sheetNameTapring, res.message);
        refreshOfflineQueueState();
        return {
          status: 'queued',
          message: res.message || "Échec d'envoi vers Google Sheets (conservé en file d'attente).",
        };
      }
      if (linkedSheetConfig.syncError) {
        const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
        saveLinkedSheetConfig(updatedCfg);
        setLinkedSheetConfig(updatedCfg);
      }
      return { status: 'synced', message: res.message };
    } catch (err: any) {
      enqueueOfflineSave('Tapring', saved, linkedSheetConfig.sheetNameTapring, err?.message);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: err?.message || "Erreur réseau lors de l'envoi vers Google Sheets.",
      };
    } finally {
      pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
    }
  };

  const handleDeleteTapring = async (id: string) => {
    const targetRecord = tapringRecords.find((r) => r.id === id);
    const remaining = tapringRecords.filter((r) => r.id !== id);
    deleteTapringRecord(id);
    setTapringRecords(remaining);

    if (linkedSheetConfig?.isConnected && targetRecord) {
      if (!linkedSheetConfig.webhookUrl) {
        enqueueOfflineDelete(
          'Tapring',
          targetRecord,
          linkedSheetConfig.sheetNameTapring,
          'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
        );
        refreshOfflineQueueState();
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineDelete('Tapring', targetRecord, linkedSheetConfig.sheetNameTapring);
        refreshOfflineQueueState();
        return;
      }
      if (cancelPendingSaveIfQueued('Tapring', targetRecord)) {
        refreshOfflineQueueState();
        return;
      }
      pendingWebhookOpsRef.current++;
      try {
        const res = await deleteRecordFromGoogleSheetWebhook(
          targetRecord,
          'Tapring',
          linkedSheetConfig.webhookUrl,
          {
            sheetName: linkedSheetConfig.sheetNameTapring,
            remainingTapringRecords: remaining,
            sheetNames: {
              cutting: linkedSheetConfig.sheetNameCutting,
              tapring: linkedSheetConfig.sheetNameTapring,
              shrinking: linkedSheetConfig.sheetNameShrinking,
              params: linkedSheetConfig.sheetNameParams,
              operateurs: linkedSheetConfig.sheetNameOperateurs,
              typesCutt: linkedSheetConfig.sheetNameTypesCutt,
            },
          }
        );
        if (!res.success && res.message) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineDelete('Tapring', targetRecord, linkedSheetConfig.sheetNameTapring, res.message);
            refreshOfflineQueueState();
          } else {
            const updatedCfg = { ...linkedSheetConfig, syncError: res.message };
            saveLinkedSheetConfig(updatedCfg);
            setLinkedSheetConfig(updatedCfg);
          }
        } else if (res.success && linkedSheetConfig.syncError) {
          const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
          saveLinkedSheetConfig(updatedCfg);
          setLinkedSheetConfig(updatedCfg);
        }
      } catch (err: any) {
        enqueueOfflineDelete('Tapring', targetRecord, linkedSheetConfig.sheetNameTapring, err?.message);
        refreshOfflineQueueState();
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  // Handlers for Shrinking
  const handleSaveShrinking = async (
    record: Omit<ProductionShrinkingRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionShrinkingRecord) => void
  ): Promise<SaveRecordSyncResult> => {
    const saved = addShrinkingRecord(record);
    setShrinkingRecords((prev) => [saved, ...prev]);
    onCreated?.(saved);

    if (!linkedSheetConfig?.isConnected) {
      return { status: 'local_only' };
    }

    const sheetName = linkedSheetConfig.sheetNameShrinking || 'Shrinking';
    if (!linkedSheetConfig.webhookUrl) {
      enqueueOfflineSave(
        'Shrinking',
        saved,
        sheetName,
        'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
      );
      refreshOfflineQueueState();
      return {
        status: 'missing_webhook',
        message: "URL Apps Script (/exec) manquante dans Liaison > Onglet 2 : saisie conservée en attente.",
      };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSave('Shrinking', saved, sheetName);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: "Mode hors-ligne : saisie en attente d'envoi vers Google Sheets.",
      };
    }
    pendingWebhookOpsRef.current++;
    try {
      const res = await syncRecordToGoogleSheetWebhook(
        saved,
        'Shrinking',
        linkedSheetConfig.webhookUrl,
        sheetName
      );
      if (!res.success) {
        enqueueOfflineSave('Shrinking', saved, sheetName, res.message);
        refreshOfflineQueueState();
        return {
          status: 'queued',
          message: res.message || "Échec d'envoi vers Google Sheets (conservé en file d'attente).",
        };
      }
      if (isCombinedOperatorTeam(saved.nomOperateur)) {
        // Si l'ancien Apps Script encore déployé a ajouté l'équipe combinée dans l'onglet Operateurs, la supprimer immédiatement
        await deleteOperateurFromGoogleSheetWebhook(
          { nom: saved.nomOperateur },
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameOperateurs
        ).catch(() => {});
      }
      if (linkedSheetConfig.syncError) {
        const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
        saveLinkedSheetConfig(updatedCfg);
        setLinkedSheetConfig(updatedCfg);
      }
      return { status: 'synced', message: res.message };
    } catch (err: any) {
      enqueueOfflineSave('Shrinking', saved, sheetName, err?.message);
      refreshOfflineQueueState();
      return {
        status: 'queued',
        message: err?.message || "Erreur réseau lors de l'envoi vers Google Sheets.",
      };
    } finally {
      pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
    }
  };

  const handleDeleteShrinking = async (id: string) => {
    const targetRecord = shrinkingRecords.find((r) => r.id === id);
    const remaining = shrinkingRecords.filter((r) => r.id !== id);
    deleteShrinkingRecord(id);
    setShrinkingRecords(remaining);

    if (linkedSheetConfig?.isConnected && targetRecord) {
      const sheetName = linkedSheetConfig.sheetNameShrinking || 'Shrinking';
      if (!linkedSheetConfig.webhookUrl) {
        enqueueOfflineDelete(
          'Shrinking',
          targetRecord,
          sheetName,
          'URL Apps Script (/exec) manquante dans Liaison > Onglet 2'
        );
        refreshOfflineQueueState();
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineDelete('Shrinking', targetRecord, sheetName);
        refreshOfflineQueueState();
        return;
      }
      if (cancelPendingSaveIfQueued('Shrinking', targetRecord)) {
        refreshOfflineQueueState();
        return;
      }
      pendingWebhookOpsRef.current++;
      try {
        const res = await deleteRecordFromGoogleSheetWebhook(
          targetRecord,
          'Shrinking',
          linkedSheetConfig.webhookUrl,
          {
            sheetName,
            remainingShrinkingRecords: remaining,
            sheetNames: {
              cutting: linkedSheetConfig.sheetNameCutting,
              tapring: linkedSheetConfig.sheetNameTapring,
              shrinking: linkedSheetConfig.sheetNameShrinking,
              params: linkedSheetConfig.sheetNameParams,
              operateurs: linkedSheetConfig.sheetNameOperateurs,
              typesCutt: linkedSheetConfig.sheetNameTypesCutt,
            },
          }
        );
        if (!res.success && res.message) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineDelete('Shrinking', targetRecord, sheetName, res.message);
            refreshOfflineQueueState();
          } else {
            const updatedCfg = { ...linkedSheetConfig, syncError: res.message };
            saveLinkedSheetConfig(updatedCfg);
            setLinkedSheetConfig(updatedCfg);
          }
        } else if (res.success && linkedSheetConfig.syncError) {
          const updatedCfg = { ...linkedSheetConfig, syncError: undefined };
          saveLinkedSheetConfig(updatedCfg);
          setLinkedSheetConfig(updatedCfg);
        }
      } catch (err: any) {
        enqueueOfflineDelete('Shrinking', targetRecord, sheetName, err?.message);
        refreshOfflineQueueState();
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  // Handlers for Parametres_Production (Poids unitaires, références)
  const handleUpdateParametres = async (
    updated: SizeParameter[]
  ): Promise<{ success: boolean; message: string }> => {
    saveParametres(updated);
    setParametres(updated);

    // Synchronisation instantanée vers Google Sheets si Webhook configuré
    if (linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      try {
        const res = await syncParametresToGoogleSheetWebhook(
          updated,
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameParams
        );
        return res;
      } catch (err: any) {
        console.warn('Erreur transmission paramètres vers Google Sheets:', err);
        return { success: false, message: err?.message || 'Erreur transmission Webhook' };
      }
    } else if (linkedSheetConfig?.isConnected) {
      return {
        success: false,
        message:
          "Poids enregistrés localement. Pour écrire directement dans Google Sheets, configurez l'Application Web Apps Script (Onglet 2 de 'Lier Feuille').",
      };
    }
    return { success: true, message: 'Paramètres enregistrés localement dans l’application.' };
  };

  // Envoi et synchronisation forcée des 6 tables vers Google Sheets
  const handlePushAllToGoogleSheet = async () => {
    if (!linkedSheetConfig?.isConnected) {
      setIsLinkSheetModalOpen(true);
      return { success: false, message: 'Veuillez d’abord lier votre feuille Google Sheets' };
    }
    if (!linkedSheetConfig.webhookUrl) {
      setIsLinkSheetModalOpen(true);
      return {
        success: false,
        message: 'Pour écrire et modifier directement dans Google Sheets, l’URL Apps Script (Onglet 2) est nécessaire.',
      };
    }

    setIsSyncing(true);
    try {
      const res = await syncFullWorkbookToGoogleSheetWebhook(linkedSheetConfig.webhookUrl, {
        parametres,
        cuttingRecords,
        tapringRecords,
        shrinkingRecords,
        operateurs: operateursDetailed.filter((o) => o && o.nom && !isCombinedOperatorTeam(o.nom)),
        typesCutt: cuttTypesDetailed,
        sheetNames: {
          cutting: linkedSheetConfig.sheetNameCutting,
          tapring: linkedSheetConfig.sheetNameTapring,
          shrinking: linkedSheetConfig.sheetNameShrinking,
          params: linkedSheetConfig.sheetNameParams,
          operateurs: linkedSheetConfig.sheetNameOperateurs,
          typesCutt: linkedSheetConfig.sheetNameTypesCutt,
        },
      });
      return res;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetParametres = () => {
    const defaults = resetParametres();
    setParametres(defaults);
    if (linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      syncParametresToGoogleSheetWebhook(defaults, linkedSheetConfig.webhookUrl).catch(console.error);
    }
  };

  // Handlers for Linked Google Sheet
  const handleSaveLinkedConfig = (config: LinkedSheetConfig) => {
    const cleanConfig: LinkedSheetConfig = {
      ...config,
      syncError: undefined,
    };
    saveLinkedSheetConfig(cleanConfig);
    latestConfigRef.current = cleanConfig;
    setLinkedSheetConfig(cleanConfig);
    void pushSheetConfigToServer(cleanConfig);
    // Déclencher immédiatement l'envoi de la file en attente + synchronisation des données
    void handleSyncFromGoogleSheet(cleanConfig);
  };

  const handleClearLinkedConfig = () => {
    clearLinkedSheetConfig();
    latestConfigRef.current = null;
    setLinkedSheetConfig(null);
    void clearSheetConfigOnServer();
  };

  const handleImportCuttingRecords = (imported: ProductionCuttingRecord[]) => {
    imported.forEach((rec) => {
      const { id, createdAt, ...rest } = rec;
      addCuttingRecord(rest);
    });
    setCuttingRecords(getCuttingRecords());
  };

  const handleImportTapringRecords = (imported: ProductionTapringRecord[]) => {
    imported.forEach((rec) => {
      const { id, createdAt, ...rest } = rec;
      addTapringRecord(rest);
    });
    setTapringRecords(getTapringRecords());
  };

  const handleImportShrinkingRecords = (imported: ProductionShrinkingRecord[]) => {
    imported.forEach((rec) => {
      const { id, createdAt, ...rest } = rec;
      addShrinkingRecord(rest);
    });
    setShrinkingRecords(getShrinkingRecords());
  };

  const handleResetProductionRecords = () => {
    const restored = resetProductionRecords();
    setCuttingRecords(restored.cutting);
    setTapringRecords(restored.tapring);
    setShrinkingRecords(getShrinkingRecords());
  };

  // Handlers for Operators
  const handleAddOperateur = async (
    name: string,
    matricule?: string,
    poste?: string,
    statut: 'Actif' | 'Inactif' = 'Actif'
  ) => {
    const updatedNames = addOperateur(name, matricule, poste, statut);
    setOperateurs(updatedNames);
    const detailed = getOperateursDetailed();
    setOperateursDetailed(detailed);

    // Sync to Google Sheet webhook if connected
    const newlyAdded = detailed.find((o) => o.nom.toLowerCase() === name.trim().toLowerCase());
    if (newlyAdded && linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      pendingWebhookOpsRef.current++;
      try {
        await syncOperateurToGoogleSheetWebhook(
          newlyAdded,
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameOperateurs
        );
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  const handleUpdateOperateurStatut = async (
    idOrNom: string,
    statut: 'Actif' | 'Inactif'
  ) => {
    const updatedDetailed = updateOperateurStatut(idOrNom, statut);
    setOperateursDetailed(updatedDetailed);
    setOperateurs(updatedDetailed.filter((o) => o.statut !== 'Inactif').map((o) => o.nom));

    const targetOp = updatedDetailed.find(
      (o) => o.id === idOrNom || o.nom.toLowerCase() === String(idOrNom || '').trim().toLowerCase()
    );
    if (targetOp && linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      pendingWebhookOpsRef.current++;
      try {
        await syncOperateurStatutToGoogleSheetWebhook(
          targetOp,
          updatedDetailed,
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameOperateurs
        );
      } catch (err) {
        console.warn(err);
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  const handleDeleteOperateur = async (idOrNom: string) => {
    const targetOp = operateursDetailed.find((o) => o.id === idOrNom || o.nom === idOrNom);
    deleteOperateur(idOrNom);
    setOperateursDetailed(getOperateursDetailed());
    setOperateurs(getOperateurs());

    if (linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      pendingWebhookOpsRef.current++;
      try {
        await deleteOperateurFromGoogleSheetWebhook(
          targetOp || { id: idOrNom, nom: idOrNom },
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameOperateurs
        );
      } catch (err) {
        console.warn(err);
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  // Handlers for Types of Cut
  const handleAddTypeCutt = async (name: string, description?: string, calibres?: string) => {
    const updatedTypes = addCuttType(name, description, calibres);
    setCuttTypes(updatedTypes);
    const detailed = getCuttTypesDetailed();
    setCuttTypesDetailed(detailed);

    // Sync to Google Sheet webhook if connected
    const newlyAdded = detailed.find((t) => t.nom.toLowerCase() === name.trim().toLowerCase());
    if (newlyAdded && linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      pendingWebhookOpsRef.current++;
      try {
        await syncTypeCuttToGoogleSheetWebhook(newlyAdded, linkedSheetConfig.webhookUrl);
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  const handleDeleteTypeCutt = async (idOrNom: string) => {
    const targetType = cuttTypesDetailed.find((t) => t.id === idOrNom || t.nom === idOrNom);
    deleteCuttType(idOrNom);
    setCuttTypesDetailed(getCuttTypesDetailed());
    setCuttTypes(getCuttTypes());

    if (linkedSheetConfig?.isConnected && linkedSheetConfig.webhookUrl) {
      pendingWebhookOpsRef.current++;
      try {
        await deleteTypeCuttFromGoogleSheetWebhook(
          targetType || { id: idOrNom, nom: idOrNom },
          linkedSheetConfig.webhookUrl,
          linkedSheetConfig.sheetNameTypesCutt
        );
      } catch (err) {
        console.warn(err);
      } finally {
        pendingWebhookOpsRef.current = Math.max(0, pendingWebhookOpsRef.current - 1);
      }
    }
  };

  const handleAddShrinkingLength = (rawLength: number | string) => {
    const updated = addShrinkingLength(rawLength);
    setShrinkingLengths(updated);
  };

  const handleImportOperateurs = (newOps: any[]) => {
    if (!newOps || newOps.length === 0) return;
    const current = getOperateursDetailed().filter((o) => !isCombinedOperatorTeam(o.nom));
    const existingNames = new Set(current.map((o) => o.nom.trim().toLowerCase()));
    const merged = [...current];
    newOps.forEach((op) => {
      const opNom = String(op?.nom || '').trim();
      if (!opNom || isCombinedOperatorTeam(opNom)) return;
      if (!existingNames.has(opNom.toLowerCase())) {
        merged.push({ ...op, nom: opNom });
        existingNames.add(opNom.toLowerCase());
      }
    });
    setOperateursDetailed(merged);
    setOperateurs(merged.filter((o) => o.statut !== 'Inactif').map((o) => o.nom));
    saveOperateursDetailed(merged);
  };

  const handleImportTypesCutt = (newTypes: any[]) => {
    if (!newTypes || newTypes.length === 0) return;
    const current = getCuttTypesDetailed();
    const existingNames = new Set(current.map((t) => t.nom.trim().toLowerCase()));
    const merged = [...current];
    newTypes.forEach((t) => {
      if (!existingNames.has(t.nom.trim().toLowerCase())) {
        merged.push(t);
        existingNames.add(t.nom.trim().toLowerCase());
      }
    });
    setCuttTypesDetailed(merged);
    setCuttTypes(merged.filter((t) => t.statut !== 'Inactif').map((t) => t.nom));
    saveCuttTypesDetailed(merged);
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-300 font-mono">
          Initialisation de l'application de production...
        </div>
      </div>
    );
  }

  const isAdminUnlocked = Boolean(adminAuthState.authenticated && adminToken);
  const isChefMode = workspaceMode === 'chef';
  const pendingOfflineKeys = getPendingOfflineRecordKeys(offlineQueue);
  const pendingOfflineCount = offlineQueue.length;

  return (
    <div
      className={`min-h-screen flex flex-col font-sans antialiased relative transition-colors ${
        isChefMode
          ? 'bg-[#EEF2F7] text-slate-900 selection:bg-indigo-200 selection:text-slate-900'
          : 'bg-[#070B14] text-slate-100 selection:bg-indigo-500/30 selection:text-white'
      }`}
    >
      {/* Subtle ambient radial wash */}
      <div
        className={`pointer-events-none fixed inset-0 ${
          isChefMode
            ? 'bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.06),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.05),_transparent_50%)]'
            : 'bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.10),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.06),_transparent_50%)]'
        }`}
      />
      <div className="relative z-10 flex flex-col min-h-screen">
      {/* Top Bar Contract Navigation */}
      <Navbar
        workspaceMode={workspaceMode}
        onWorkspaceModeChange={(mode) => {
          if (isKioskMode && mode === 'admin') return;
          setWorkspaceMode(mode);
          if (mode === 'admin' && !isAdminUnlocked) {
            void fetchAdminAuthStatus();
          }
        }}
        isAdminAuthenticated={isAdminUnlocked}
        onAdminLock={handleAdminLock}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        linkedSheetConfig={linkedSheetConfig}
        onOpenLinkSheetModal={() =>
          openLinkSheetModal(
            linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl ? 'webhook' : 'config'
          )
        }
        onOpenQrModal={() => setIsQrModalOpen(true)}
        isKioskMode={isKioskMode}
        onSyncFromSheet={() => handleSyncFromGoogleSheet()}
        isSyncing={isSyncing}
        isOnline={isOnline}
        pendingOfflineCount={pendingOfflineCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto px-3 sm:px-5 lg:px-6 py-8">
        {workspaceMode === 'chef' || isKioskMode ? (
          <ChefSaisieView
            parametres={parametres}
            operateurs={operateurs}
            cuttTypes={cuttTypes}
            shrinkingLengths={shrinkingLengths}
            cuttingRecords={cuttingRecords}
            tapringRecords={tapringRecords}
            shrinkingRecords={shrinkingRecords}
            onSaveCutting={handleSaveCutting}
            onSaveTapring={handleSaveTapring}
            onSaveShrinking={handleSaveShrinking}
            onDeleteCutting={handleDeleteCutting}
            onDeleteTapring={handleDeleteTapring}
            onDeleteShrinking={handleDeleteShrinking}
            onAddShrinkingLength={handleAddShrinkingLength}
            linkedSheetConfig={linkedSheetConfig}
            initialOperation={chefInitialOperation}
            isKioskMode={isKioskMode}
            onSyncFromSheet={() => handleSyncFromGoogleSheet()}
            isSyncing={isSyncing}
            isOnline={isOnline}
            pendingOfflineCount={pendingOfflineCount}
            pendingOfflineKeys={pendingOfflineKeys}
            onFlushOfflineQueue={handleFlushOfflineQueue}
            isFlushingQueue={isFlushingQueue}
          />
        ) : !isAdminUnlocked ? (
          <div className="max-w-2xl mx-auto py-6">
            <AdminAccessGate
              targetLabel="Espace Administrateur / Responsable Production"
              targetDescription="Ce module complet (Tableau de bord KPI, paramètres de production, gestion des opérateurs et tables Google Sheets) est réservé à l'administrateur et au responsable production."
              setupDescription="Aucun mot de passe administrateur n’est encore configuré. Définissez-en un maintenant pour sécuriser l'espace Administrateur / Responsable Production."
              footerNote="Une fois connecté, vous accédez à l'ensemble du module Administrateur / Responsable Production (Cutting_12cm, Tappring, Shrinking, KPI et Tables Google Sheets)."
              authState={adminAuthState}
              isCheckingStatus={isCheckingAdminAuth}
              onAuthenticated={handleAdminAuthenticated}
              onRefreshStatus={() => fetchAdminAuthStatus()}
              onCancelBack={() => setWorkspaceMode('chef')}
            />
          </div>
        ) : (
          <>
            {linkedSheetConfig?.isConnected && (linkedSheetConfig.syncError || !linkedSheetConfig.webhookUrl) && (
              <div
                className={`mb-6 p-4 rounded-xl border shadow-sm space-y-3 ${
                  linkedSheetConfig.syncError
                    ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
                    : 'bg-amber-950/40 border-amber-500/45 text-amber-100'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        linkedSheetConfig.syncError ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <div className="space-y-1">
                      <div
                        className={`text-sm font-extrabold ${
                          linkedSheetConfig.syncError ? 'text-rose-100' : 'text-amber-100'
                        }`}
                      >
                        {linkedSheetConfig.syncError
                          ? 'Synchronisation Google Sheets bloquée — Données non chargées sur ce poste'
                          : 'Écriture dans Google Sheets non activée (Mode lecture seule)'}
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${
                          linkedSheetConfig.syncError ? 'text-rose-200/90' : 'text-amber-200/90'
                        }`}
                      >
                        {!linkedSheetConfig.webhookUrl
                          ? linkedSheetConfig.syncError
                            ? "Votre classeur Google Sheets est privé : pour lire et enregistrer vos saisies dans Google Sheets, collez l'URL Apps Script (/exec) dans l'Onglet 2 (Extensions > Apps Script > Déployer > Gérer les déploiements)."
                            : `La lecture depuis Google Sheets fonctionne, mais vos nouvelles saisies (Cutting, Tappring, Shrinking) ne peuvent pas être écrites dans votre Google Sheet tant que l'URL Apps Script (/exec) n'est pas collée dans l'Onglet 2.${
                                pendingOfflineCount > 0
                                  ? ` (${pendingOfflineCount} saisie(s) locale(s) en attente seront envoyées automatiquement dès configuration.)`
                                  : ''
                              }`
                          : linkedSheetConfig.syncError}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openLinkSheetModal(!linkedSheetConfig.webhookUrl ? 'webhook' : 'config')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white rounded-lg shadow-sm transition-colors cursor-pointer ${
                        linkedSheetConfig.syncError
                          ? 'bg-rose-600 hover:bg-rose-500'
                          : 'bg-amber-600 hover:bg-amber-500'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>
                        {!linkedSheetConfig.webhookUrl
                          ? "Coller l'URL Apps Script (Onglet 2)"
                          : 'Vérifier la liaison'}
                      </span>
                    </button>
                    {linkedSheetConfig.spreadsheetId && (
                      <a
                        href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(linkedSheetConfig.spreadsheetId)}/edit`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ouvrir Google Sheets</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncFromGoogleSheet()}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>{isSyncing ? 'Synchro...' : 'Réessayer'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
            {/* 1. Cutting_12cm View */}
            {activeTab === 'cutting' && (
              <CuttingForm
                parametres={parametres}
                operateurs={operateurs}
                cuttTypes={cuttTypes}
                recentRecords={cuttingRecords}
                onSaveRecord={handleSaveCutting}
                onDeleteRecord={handleDeleteCutting}
                onAddOperateur={handleAddOperateur}
                onAddTypeCutt={handleAddTypeCutt}
                onNavigateToKPI={() => setActiveTab('kpi')}
                linkedSheetConfig={linkedSheetConfig}
                onOpenLinkSheetModal={() =>
                  openLinkSheetModal(
                    linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl
                      ? 'webhook'
                      : 'config'
                  )
                }
              />
            )}

            {/* 2. Tapring View */}
            {activeTab === 'tapring' && (
              <TapringForm
                parametres={parametres}
                operateurs={operateurs}
                recentRecords={tapringRecords}
                onSaveRecord={handleSaveTapring}
                onDeleteRecord={handleDeleteTapring}
                onAddOperateur={handleAddOperateur}
                onNavigateToKPI={() => setActiveTab('kpi')}
                linkedSheetConfig={linkedSheetConfig}
                onOpenLinkSheetModal={() =>
                  openLinkSheetModal(
                    linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl
                      ? 'webhook'
                      : 'config'
                  )
                }
              />
            )}

            {/* 3. Shrinking View */}
            {activeTab === 'shrinking' && (
              <ShrinkingForm
                parametres={parametres}
                operateurs={operateurs}
                shrinkingLengths={shrinkingLengths}
                recentRecords={shrinkingRecords}
                onSaveRecord={handleSaveShrinking}
                onDeleteRecord={handleDeleteShrinking}
                onAddOperateur={handleAddOperateur}
                onAddShrinkingLength={handleAddShrinkingLength}
                onNavigateToKPI={() => setActiveTab('kpi')}
                linkedSheetConfig={linkedSheetConfig}
                onOpenLinkSheetModal={() =>
                  openLinkSheetModal(
                    linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl
                      ? 'webhook'
                      : 'config'
                  )
                }
              />
            )}

            {/* 4. Tableau de bord KPI View */}
            {activeTab === 'kpi' && (
              <KPIDashboard
                cuttingRecords={cuttingRecords}
                tapringRecords={tapringRecords}
                shrinkingRecords={shrinkingRecords}
                parametres={parametres}
                operateurs={operateurs}
                onNavigateToCutting={() => setActiveTab('cutting')}
                onNavigateToTapring={() => setActiveTab('tapring')}
                onNavigateToShrinking={() => setActiveTab('shrinking')}
              />
            )}

            {/* 5. Google Sheets Tables & Fixed Parameters View */}
            {activeTab === 'sheets' && (
              <GoogleSheetsTables
                parametres={parametres}
                cuttingRecords={cuttingRecords}
                tapringRecords={tapringRecords}
                shrinkingRecords={shrinkingRecords}
                operateursDetailed={operateursDetailed}
                cuttTypesDetailed={cuttTypesDetailed}
                onUpdateParametres={async (updated) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) {
                    return { success: false, message: 'Autorisation requise pour modifier les paramètres.' };
                  }
                  return handleUpdateParametres(updated);
                }}
                onResetParametres={async () => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  handleResetParametres();
                }}
                onDeleteCutting={handleDeleteCutting}
                onDeleteTapring={handleDeleteTapring}
                onDeleteShrinking={handleDeleteShrinking}
                onAddOperateur={async (name, matricule, poste, statut) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  await handleAddOperateur(name, matricule, poste, statut);
                }}
                onUpdateOperateurStatut={async (idOrNom, statut) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  await handleUpdateOperateurStatut(idOrNom, statut);
                }}
                onDeleteOperateur={async (id) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  await handleDeleteOperateur(id);
                }}
                onAddTypeCutt={async (name, description, calibres) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  await handleAddTypeCutt(name, description, calibres);
                }}
                onDeleteTypeCutt={async (id) => {
                  const allowed = await verifyAdminSessionForMutation();
                  if (!allowed) return;
                  await handleDeleteTypeCutt(id);
                }}
                onOpenGoogleDriveModal={() => setIsGoogleDriveModalOpen(true)}
                linkedSheetConfig={linkedSheetConfig}
                onOpenLinkSheetModal={() =>
                  openLinkSheetModal(
                    linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl
                      ? 'webhook'
                      : 'config'
                  )
                }
                onSyncFromSheet={() => handleSyncFromGoogleSheet()}
                onPushAllToSheet={handlePushAllToGoogleSheet}
                onResetProductionRecords={handleResetProductionRecords}
                isSyncing={isSyncing}
                adminToken={adminToken}
                adminAuthState={adminAuthState}
                isCheckingAdminAuth={isCheckingAdminAuth}
                onAdminAuthenticated={handleAdminAuthenticated}
                onAdminLock={handleAdminLock}
                onRefreshAdminAuth={() => fetchAdminAuthStatus()}
                onVerifyAdminSession={verifyAdminSessionForMutation}
              />
            )}
          </>
        )}
      </main>


      {/* Link Existing Google Sheet Modal (Admin only) */}
      {workspaceMode === 'admin' && isAdminUnlocked && (
        <>
          <LinkExistingSheetModal
            isOpen={isLinkSheetModalOpen}
            onClose={() => setIsLinkSheetModalOpen(false)}
            currentConfig={linkedSheetConfig}
            onSaveConfig={handleSaveLinkedConfig}
            onClearConfig={handleClearLinkedConfig}
            onImportCuttingRecords={handleImportCuttingRecords}
            onImportTapringRecords={handleImportTapringRecords}
            onImportShrinkingRecords={handleImportShrinkingRecords}
            onImportParametres={handleUpdateParametres}
            onImportOperateurs={handleImportOperateurs}
            onImportTypesCutt={handleImportTypesCutt}
            onSyncFromSheet={handleSyncFromGoogleSheet}
            initialTab={linkSheetInitialTab}
          />

          {/* Google Drive Zero-Access Export Modal */}
          <GoogleDriveExportModal
            isOpen={isGoogleDriveModalOpen}
            onClose={() => setIsGoogleDriveModalOpen(false)}
            parametres={parametres}
            cuttingRecords={cuttingRecords}
            tapringRecords={tapringRecords}
            shrinkingRecords={shrinkingRecords}
          />
        </>
      )}

      {/* QR Code Saisie Tablette & Mobile Modal */}
      {!isKioskMode && (
        <QrCodeSaisieModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          linkedSheetConfig={linkedSheetConfig}
        />
      )}

      {/* Clean quiet footer */}
      <footer
        className={`border-t py-5 mt-12 text-xs transition-colors ${
          isChefMode
            ? 'bg-white/90 border-slate-200 text-slate-600'
            : 'bg-slate-950/80 border-slate-800/80 text-slate-400'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          {workspaceMode === 'chef' || !isAdminUnlocked ? (
            <>
              <div className="flex items-center gap-2">
                <span className={`font-semibold ${isChefMode ? 'text-slate-800' : 'text-slate-200'}`}>
                  Masque de Saisie Chef d&apos;Équipe · Cutting_12cm, Tappring &amp; Shrinking
                </span>
              </div>
              <div className={isChefMode ? 'text-slate-500' : 'text-slate-400'}>
                Introduction des réalisations de production par shift
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-200">
                  Système de Suivi Production 12cm, Tappring &amp; Shrinking
                </span>
                <span aria-hidden="true">·</span>
                <span>6 Tables Google Sheets intégrées</span>
              </div>
              <div className="flex items-center gap-2.5 font-mono text-[11px] flex-wrap text-slate-400">
                <span>Production_Cutting</span>
                <span aria-hidden="true">·</span>
                <span>Production_Tapring</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-400">Shrinking</span>
                <span aria-hidden="true">·</span>
                <span>Parametres_Production</span>
                <span aria-hidden="true">·</span>
                <span className="text-teal-400">Operateurs</span>
                <span aria-hidden="true">·</span>
                <span className="text-purple-400">Types_Coupe</span>
              </div>
            </>
          )}
        </div>
      </footer>
      </div>
    </div>
  );
}

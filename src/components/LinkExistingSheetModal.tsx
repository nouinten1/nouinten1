import { useState, useEffect } from 'react';
import {
  Sheet,
  Link2,
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Unlink,
  Radio,
  FileSpreadsheet,
  Upload,
  ArrowRight,
  ShieldCheck,
  Settings2,
  Code2,
  RefreshCw,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import {
  LinkedSheetConfig,
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  OperateurRecord,
  TypeCuttRecord,
} from '../types/production';
import {
  extractSpreadsheetId,
  generateAppsScriptCode,
  syncRecordToGoogleSheetWebhook,
  syncFromGoogleSheet,
  addOperateur,
  addCuttType,
  sendProxyRequest,
  fetchSheetCsvSmart,
  rowsToCuttingRecords,
  rowsToTapringRecords,
  rowsToShrinkingRecords,
  ensureProductionColumnsInGoogleSheetWebhook,
  isCombinedOperatorTeam,
} from '../utils/storage';

interface LinkExistingSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentConfig: LinkedSheetConfig | null;
  onSaveConfig: (config: LinkedSheetConfig) => void;
  onClearConfig: () => void;
  onImportCuttingRecords?: (records: ProductionCuttingRecord[]) => void;
  onImportTapringRecords?: (records: ProductionTapringRecord[]) => void;
  onImportShrinkingRecords?: (records: ProductionShrinkingRecord[]) => void;
  onImportParametres?: (params: SizeParameter[]) => void;
  onImportOperateurs?: (records: OperateurRecord[]) => void;
  onImportTypesCutt?: (records: TypeCuttRecord[]) => void;
  onSyncFromSheet?: (config: LinkedSheetConfig) => Promise<{
    success: boolean;
    message: string;
    isAccessRestricted?: boolean;
    cuttingCount?: number;
    tapringCount?: number;
    shrinkingCount?: number;
    operateursCount?: number;
    typesCuttCount?: number;
  }>;
  initialTab?: 'config' | 'webhook' | 'import';
}

export function LinkExistingSheetModal({
  isOpen,
  onClose,
  currentConfig,
  onSaveConfig,
  onClearConfig,
  onImportCuttingRecords,
  onImportTapringRecords,
  onImportShrinkingRecords,
  onImportParametres,
  onImportOperateurs,
  onImportTypesCutt,
  onSyncFromSheet,
  initialTab = 'config',
}: LinkExistingSheetModalProps) {
  const [activeTab, setActiveTab] = useState<'config' | 'webhook' | 'import'>(initialTab);

  // Configuration fields (6 Google Sheets tabs)
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string>('');
  const [sheetNameCutting, setSheetNameCutting] = useState<string>('Production_Cutting');
  const [sheetNameTapring, setSheetNameTapring] = useState<string>('Production_Tapring');
  const [sheetNameShrinking, setSheetNameShrinking] = useState<string>('Shrinking');
  const [sheetNameParams, setSheetNameParams] = useState<string>('Parametres_Production');
  const [sheetNameOperateurs, setSheetNameOperateurs] = useState<string>('Operateurs');
  const [sheetNameTypesCutt, setSheetNameTypesCutt] = useState<string>('Types_Coupe');
  const [webhookUrl, setWebhookUrl] = useState<string>('');

  // Status & Feedback states
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedRenderKey, setCopiedRenderKey] = useState<'sheet' | 'webhook' | null>(null);
  const [testStatus, setTestStatus] = useState<{
    tested: boolean;
    success?: boolean;
    message?: string;
    loading?: boolean;
  }>({ tested: false });

  // Live Read & Sync states
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [isReadingLive, setIsReadingLive] = useState<boolean>(false);
  const [liveSyncFeedback, setLiveSyncFeedback] = useState<{
    success?: boolean;
    message?: string;
    isAccessRestricted?: boolean;
    source?: string;
    cuttingCount?: number;
    tapringCount?: number;
    shrinkingCount?: number;
    operateursCount?: number;
    typesCuttCount?: number;
  } | null>(null);

  // Paste / Import data states (6 tables)
  const [importTarget, setImportTarget] = useState<'cutting' | 'tapring' | 'shrinking' | 'operateurs' | 'types_cutt'>('cutting');
  const [pasteData, setPasteData] = useState<string>('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Détection automatique des onglets
  const [isDetectingTabs, setIsDetectingTabs] = useState<boolean>(false);
  const [detectFeedback, setDetectFeedback] = useState<string | null>(null);
  const [detectedSheetList, setDetectedSheetList] = useState<string[] | null>(null);

  // Sync inputs with current configuration when modal opens
  useEffect(() => {
    if (currentConfig) {
      setSpreadsheetUrl(currentConfig.spreadsheetUrl || '');
      setSheetNameCutting(currentConfig.sheetNameCutting || 'Production_Cutting');
      setSheetNameTapring(currentConfig.sheetNameTapring || 'Production_Tapring');
      setSheetNameShrinking(currentConfig.sheetNameShrinking || 'Shrinking');
      setSheetNameParams(currentConfig.sheetNameParams || 'Parametres_Production');
      setSheetNameOperateurs(currentConfig.sheetNameOperateurs || 'Operateurs');
      setSheetNameTypesCutt(currentConfig.sheetNameTypesCutt || 'Types_Coupe');
      setWebhookUrl(currentConfig.webhookUrl || '');
      setAutoSyncEnabled(currentConfig.autoSyncEnabled !== false);
    } else {
      setSpreadsheetUrl('');
      setSheetNameCutting('Production_Cutting');
      setSheetNameTapring('Production_Tapring');
      setSheetNameShrinking('Shrinking');
      setSheetNameParams('Parametres_Production');
      setSheetNameOperateurs('Operateurs');
      setSheetNameTypesCutt('Types_Coupe');
      setWebhookUrl('');
      setAutoSyncEnabled(true);
    }
    setTestStatus({ tested: false });
    setImportStatus(null);
    setLiveSyncFeedback(null);
    setDetectFeedback(null);
    setDetectedSheetList(null);
    if (isOpen) {
      setActiveTab(initialTab || 'config');
    }
  }, [currentConfig, isOpen, initialTab]);

  if (!isOpen) return null;

  const detectedId = extractSpreadsheetId(spreadsheetUrl);
  const generatedScript = generateAppsScriptCode(
    sheetNameCutting,
    sheetNameTapring,
    sheetNameParams,
    sheetNameOperateurs,
    sheetNameTypesCutt,
    sheetNameShrinking
  );

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(generatedScript);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // Détecter automatiquement tous les onglets du classeur
  const handleDetectTabsFromSheet = async () => {
    const cleanWebhook = webhookUrl.trim();
    const cleanSheetId = detectedId || extractSpreadsheetId(spreadsheetUrl);

    if (!cleanWebhook && !cleanSheetId) {
      setDetectFeedback('Veuillez d’abord saisir l’URL de votre feuille Google Sheets ou l’URL Webhook.');
      return;
    }

    setIsDetectingTabs(true);
    setDetectFeedback('🔍 Analyse de votre classeur Google Sheets en cours...');

    try {
      // 1. Essai prioritaire via Apps Script (renvoie la liste exhaustive des feuilles du classeur)
      if (cleanWebhook && cleanWebhook.startsWith('http')) {
        const getUrl = `${cleanWebhook}${cleanWebhook.includes('?') ? '&' : '?'}action=GET_DATA&t=${Date.now()}`;
        const proxyRes = await sendProxyRequest(getUrl, 'GET');

        if (proxyRes.isAuthError) {
          setDetectFeedback(
            '⚠️ Apps Script est en accès restreint ("Moi uniquement"). Dans Apps Script > Déployer > Gérer les déploiements, modifiez et réglez "Qui a accès" sur "Tout le monde" (Anyone).'
          );
          setIsDetectingTabs(false);
          return;
        }

        if (proxyRes.success && proxyRes.data) {
          let json = typeof proxyRes.data === 'object' ? proxyRes.data : null;
          if (!json && typeof proxyRes.data === 'string') {
            try {
              json = JSON.parse(proxyRes.data);
            } catch {}
          }

          if (json && json.status === 'success') {
            if (json.allSheetsInWorkbook && Array.isArray(json.allSheetsInWorkbook)) {
              setDetectedSheetList(json.allSheetsInWorkbook);
            }
            if (json.paramsSheetUsed) setSheetNameParams(json.paramsSheetUsed);
            if (json.cuttingSheetUsed) setSheetNameCutting(json.cuttingSheetUsed);
            if (json.tapringSheetUsed) setSheetNameTapring(json.tapringSheetUsed);
            if (json.shrinkingSheetUsed) setSheetNameShrinking(json.shrinkingSheetUsed);
            if (json.operateursSheetUsed) setSheetNameOperateurs(json.operateursSheetUsed);
            if (json.typesCuttSheetUsed) setSheetNameTypesCutt(json.typesCuttSheetUsed);

            const allFound = json.allSheetsInWorkbook?.join(', ') || '6 tables';
            setDetectFeedback(
              `✓ ${json.allSheetsInWorkbook?.length || 6} onglets détectés dans "${json.spreadsheetTitle || 'votre classeur'}" : [${allFound}]. Noms automatiquement mis à jour !`
            );
            setIsDetectingTabs(false);
            return;
          }
        }
      }

      // 2. Essai via GVIZ CSV si Webhook non configuré
      if (cleanSheetId) {
        const foundTabs: string[] = [];
        const checkTab = async (name: string) => {
          try {
            const csv = await fetchSheetCsvSmart(cleanSheetId, name);
            if (csv && csv.trim().length > 0 && !csv.includes('ACCES_RESTREINT')) {
              foundTabs.push(name);
              return true;
            }
          } catch {}
          return false;
        };

        const candidates = [
          sheetNameCutting,
          'Production_Cutting',
          'Cutting',
          sheetNameTapring,
          'Production_Tapring',
          'Production_Tappring',
          'Tapring',
          'Tappring',
          sheetNameShrinking,
          'Shrinking',
          'Production_Shrinking',
          sheetNameParams,
          'Parametres_Production',
          'Paramètres',
          'Parametres',
          'Poids',
          sheetNameOperateurs,
          'Operateurs',
          'Opérateurs',
          sheetNameTypesCutt,
          'Types_Coupe',
          'Type_Cutt',
        ];

        for (const cand of candidates) {
          if (!foundTabs.includes(cand)) {
            await checkTab(cand);
          }
        }

        if (foundTabs.length > 0) {
          setDetectedSheetList(foundTabs);
          setDetectFeedback(`✓ Onglets actifs reconnus : [${foundTabs.join(', ')}].`);
        } else {
          setDetectFeedback(
            '⚠️ Aucune réponse publique. Si votre feuille est privée, déployez le script Apps Script (Onglet 2) avec "Qui a accès : Tout le monde" pour autoriser la lecture directe.'
          );
        }
      }
    } catch (err: any) {
      setDetectFeedback(`Erreur lors de la détection : ${err?.message || 'Erreur réseau'}`);
    } finally {
      setIsDetectingTabs(false);
    }
  };

  const handleTestWebhook = async () => {
    const cleanUrl = webhookUrl.trim().replace(/^["']+|["']+$/g, '');
    if (!cleanUrl) {
      setTestStatus({
        tested: true,
        success: false,
        message: 'Veuillez saisir une URL Webhook valide avant de tester.',
      });
      return;
    }

    if (cleanUrl.includes('docs.google.com/spreadsheets')) {
      setTestStatus({
        tested: true,
        success: false,
        message:
          "⚠️ Attention : Vous avez collé le lien de votre classeur Google Sheets dans le champ Webhook ! Le Webhook Apps Script commence par 'https://script.google.com/macros/s/...' et se termine par '/exec' (obtenu via Extensions > Apps Script > Déployer > Gérer les déploiements).",
      });
      return;
    }

    if (cleanUrl.endsWith('/edit') || cleanUrl.includes('/edit?')) {
      setTestStatus({
        tested: true,
        success: false,
        message:
          "⚠️ Attention : Votre URL se termine par '/edit' (page d'édition). Dans Google Sheets > Extensions > Apps Script, cliquez sur 'Déployer > Nouveau déploiement > Application Web' et copiez l'URL du déploiement se terminant par '/exec'.",
      });
      return;
    }

    if (cleanUrl.includes('/dev')) {
      setTestStatus({
        tested: true,
        success: false,
        message:
          "Attention : Votre URL se termine par '/dev' (mode test). Cliquez sur 'Déployer > Nouveau déploiement > Application Web' et utilisez l'URL se terminant par '/exec' avec 'Qui a accès : Tout le monde'.",
      });
      return;
    }

    if (!cleanUrl.includes('script.google.com/macros/s/')) {
      setTestStatus({
        tested: true,
        success: false,
        message:
          "⚠️ Format non reconnu : L'URL Webhook Apps Script doit avoir la forme 'https://script.google.com/macros/s/AKfycb.../exec'.",
      });
      return;
    }

    setTestStatus({ tested: true, loading: true });

    try {
      // 1. Tester la lecture GET via le proxy serveur (zéro CORS, zéro blocage iframe)
      const getUrl = `${cleanUrl}${cleanUrl.includes('?') ? '&' : '?'}action=GET_DATA&t=${Date.now()}`;
      const proxyRes = await sendProxyRequest(getUrl, 'GET');

      if (proxyRes.isAuthError) {
        setTestStatus({
          tested: true,
          loading: false,
          success: false,
          message:
            "❌ Blocage d'accès Google : Votre Webhook Apps Script est configuré sur 'Moi uniquement'. Dans Google Sheets > Extensions > Apps Script > Déployer > Gérer les déploiements, modifiez et réglez impérativement 'Qui a accès' sur 'Tout le monde' (Anyone).",
        });
        return;
      }

      if (proxyRes.success && proxyRes.data) {
        let json = typeof proxyRes.data === 'object' ? proxyRes.data : null;
        if (!json && typeof proxyRes.data === 'string') {
          try {
            json = JSON.parse(proxyRes.data);
          } catch {}
        }

        if (json && json.status === 'success') {
          const nextParamsName = json.paramsSheetUsed || sheetNameParams.trim() || 'Parametres_Production';
          const nextCuttingName = json.cuttingSheetUsed || sheetNameCutting.trim() || 'Production_Cutting';
          const nextTapringName = json.tapringSheetUsed || sheetNameTapring.trim() || 'Production_Tapring';
          const nextShrinkingName = json.shrinkingSheetUsed || sheetNameShrinking.trim() || 'Shrinking';
          const nextOpsName = json.operateursSheetUsed || sheetNameOperateurs.trim() || 'Operateurs';
          const nextTypesName = json.typesCuttSheetUsed || sheetNameTypesCutt.trim() || 'Types_Coupe';

          if (json.paramsSheetUsed) setSheetNameParams(json.paramsSheetUsed);
          if (json.cuttingSheetUsed) setSheetNameCutting(json.cuttingSheetUsed);
          if (json.tapringSheetUsed) setSheetNameTapring(json.tapringSheetUsed);
          if (json.shrinkingSheetUsed) setSheetNameShrinking(json.shrinkingSheetUsed);
          if (json.operateursSheetUsed) setSheetNameOperateurs(json.operateursSheetUsed);
          if (json.typesCuttSheetUsed) setSheetNameTypesCutt(json.typesCuttSheetUsed);
          if (json.allSheetsInWorkbook && Array.isArray(json.allSheetsInWorkbook)) {
            setDetectedSheetList(json.allSheetsInWorkbook);
          }

          const effectiveSheetId =
            detectedId ||
            currentConfig?.spreadsheetId ||
            (typeof json.spreadsheetId === 'string' ? json.spreadsheetId.trim() : '');
          if (effectiveSheetId) {
            const resolvedUrl =
              spreadsheetUrl.trim() ||
              currentConfig?.spreadsheetUrl ||
              `https://docs.google.com/spreadsheets/d/${encodeURIComponent(effectiveSheetId)}/edit`;
            if (!spreadsheetUrl.trim()) {
              setSpreadsheetUrl(resolvedUrl);
            }
            onSaveConfig({
              spreadsheetUrl: resolvedUrl,
              spreadsheetId: effectiveSheetId,
              sheetNameCutting: nextCuttingName,
              sheetNameTapring: nextTapringName,
              sheetNameShrinking: nextShrinkingName,
              sheetNameParams: nextParamsName,
              sheetNameOperateurs: nextOpsName,
              sheetNameTypesCutt: nextTypesName,
              webhookUrl: cleanUrl,
              isConnected: true,
              autoSyncEnabled,
              linkedAt: currentConfig?.linkedAt || new Date().toISOString(),
              lastSyncedAt: new Date().toISOString(),
            });
          }

          const sheetsList = json.allSheetsInWorkbook?.join(', ') || '6 tables';
          setTestStatus({
            tested: true,
            loading: false,
            success: true,
            message: `✓ Liaison Apps Script 100% opérationnelle et enregistrée ! Classeur "${json.spreadsheetTitle || 'Google Sheets'}" connecté. Onglets détectés : [${sheetsList}].`,
          });
          return;
        }
      }

      // 2. Tester l'envoi d'écriture ping
      const dummyRecord = {
        date: new Date().toISOString().split('T')[0],
        shift: 'Test Liaison',
        nomOperateur: 'Test Automatique',
        size: '1/4"',
        typeCutt: 'Test',
        poidsUn: 0.00045,
        productionRefCutt: 18000,
        poidsShCutt: 8.1,
        quantiteCutt: 18000,
        tempsTravail: 7.25,
        defectKg: 0,
        productiviteCutt: 100,
        notes: 'Test de liaison réussi depuis l’application',
      };

      const res = await syncRecordToGoogleSheetWebhook(
        dummyRecord,
        'Cutting_12cm',
        cleanUrl
      );

      if (res.success) {
        const effectiveSheetId = detectedId || currentConfig?.spreadsheetId || '';
        if (effectiveSheetId) {
          onSaveConfig({
            spreadsheetUrl:
              spreadsheetUrl.trim() ||
              currentConfig?.spreadsheetUrl ||
              `https://docs.google.com/spreadsheets/d/${encodeURIComponent(effectiveSheetId)}/edit`,
            spreadsheetId: effectiveSheetId,
            sheetNameCutting: sheetNameCutting.trim() || 'Production_Cutting',
            sheetNameTapring: sheetNameTapring.trim() || 'Production_Tapring',
            sheetNameShrinking: sheetNameShrinking.trim() || 'Shrinking',
            sheetNameParams: sheetNameParams.trim() || 'Parametres_Production',
            sheetNameOperateurs: sheetNameOperateurs.trim() || 'Operateurs',
            sheetNameTypesCutt: sheetNameTypesCutt.trim() || 'Types_Coupe',
            webhookUrl: cleanUrl,
            isConnected: true,
            autoSyncEnabled,
            linkedAt: currentConfig?.linkedAt || new Date().toISOString(),
            lastSyncedAt: new Date().toISOString(),
          });
        }
      }

      setTestStatus({
        tested: true,
        loading: false,
        success: res.success,
        message: res.success
          ? '✓ Signal d’écriture envoyé et Webhook enregistré avec succès !'
          : res.message || 'Échec de transmission',
      });
    } catch (err: any) {
      setTestStatus({
        tested: true,
        loading: false,
        success: false,
        message: `Échec du test : ${err?.message || 'Erreur réseau'}`,
      });
    }
  };

  const handleAddWorkTimeColumnNow = async () => {
    const cleanUrl = webhookUrl.trim();
    if (!cleanUrl) return;

    setTestStatus({
      tested: false,
      loading: true,
      success: false,
      message: 'Ajout des colonnes Temps_Travail_h, Defect_Kg & Nb_Operateurs dans Google Sheets...',
    });

    try {
      const res = await ensureProductionColumnsInGoogleSheetWebhook(cleanUrl, {
        cutting: sheetNameCutting.trim() || 'Production_Cutting',
        tapring: sheetNameTapring.trim() || 'Production_Tapring',
        shrinking: sheetNameShrinking.trim() || 'Shrinking',
      });
      setTestStatus({
        tested: true,
        loading: false,
        success: res.success,
        message: res.message,
      });
    } catch (err: any) {
      setTestStatus({
        tested: true,
        loading: false,
        success: false,
        message: `Erreur : ${err?.message || 'Échec réseau'}`,
      });
    }
  };

  const handleReadDataNow = async () => {
    const configToTest: LinkedSheetConfig = {
      spreadsheetUrl: spreadsheetUrl.trim(),
      spreadsheetId: detectedId || spreadsheetUrl.trim(),
      sheetNameCutting: sheetNameCutting.trim() || 'Production_Cutting',
      sheetNameTapring: sheetNameTapring.trim() || 'Production_Tapring',
      sheetNameShrinking: sheetNameShrinking.trim() || 'Shrinking',
      sheetNameParams: sheetNameParams.trim() || 'Parametres_Production',
      sheetNameOperateurs: sheetNameOperateurs.trim() || 'Operateurs',
      sheetNameTypesCutt: sheetNameTypesCutt.trim() || 'Types_Coupe',
      webhookUrl: webhookUrl.trim() || undefined,
      isConnected: true,
      autoSyncEnabled,
      lastSyncedAt: new Date().toISOString(),
    };

    if (!configToTest.spreadsheetId && !configToTest.webhookUrl) {
      setLiveSyncFeedback({
        success: false,
        message: 'Veuillez saisir une URL ou identifiant de feuille Google Sheets valide.',
      });
      return;
    }

    setIsReadingLive(true);
    setLiveSyncFeedback(null);

    try {
      if (onSyncFromSheet) {
        const res = await onSyncFromSheet(configToTest);
        setLiveSyncFeedback({
          success: res.success,
          message: res.message,
          isAccessRestricted: res.isAccessRestricted,
          cuttingCount: res.cuttingCount,
          tapringCount: res.tapringCount,
          shrinkingCount: res.shrinkingCount,
          operateursCount: res.operateursCount,
          typesCuttCount: res.typesCuttCount,
        });
      } else {
        const res = await syncFromGoogleSheet(configToTest);
        if (res.cuttingRecords !== undefined && onImportCuttingRecords) {
          onImportCuttingRecords(res.cuttingRecords);
        }
        if (res.tapringRecords !== undefined && onImportTapringRecords) {
          onImportTapringRecords(res.tapringRecords);
        }
        if (res.shrinkingRecords !== undefined && onImportShrinkingRecords) {
          onImportShrinkingRecords(res.shrinkingRecords);
        }
        if (res.parametres && onImportParametres) {
          onImportParametres(res.parametres);
        }
        if (res.operateursRecords && onImportOperateurs) {
          onImportOperateurs(res.operateursRecords);
        }
        if (res.cuttTypesRecords && onImportTypesCutt) {
          onImportTypesCutt(res.cuttTypesRecords);
        }
        setLiveSyncFeedback({
          success: res.success,
          message: res.message,
          isAccessRestricted: res.isAccessRestricted,
          source: res.source,
          cuttingCount: res.cuttingRecords?.length || 0,
          tapringCount: res.tapringRecords?.length || 0,
          shrinkingCount: res.shrinkingRecords?.length || 0,
          operateursCount: res.operateursRecords?.length || 0,
          typesCuttCount: res.cuttTypesRecords?.length || 0,
        });
      }
    } catch (err: any) {
      setLiveSyncFeedback({
        success: false,
        message: err?.message || 'Erreur lors de la lecture de la feuille.',
      });
    } finally {
      setIsReadingLive(false);
    }
  };

  const handleSave = async () => {
    const cleanSheetUrl = spreadsheetUrl.trim();
    const effectiveSheetId = detectedId || currentConfig?.spreadsheetId || cleanSheetUrl;
    if (!effectiveSheetId) {
      setActiveTab('config');
      setDetectFeedback('Veuillez renseigner une URL ou un identifiant de feuille Google Sheets valide.');
      return;
    }

    const cleanWebhook = webhookUrl.trim().replace(/^["']+|["']+$/g, '');
    if (cleanWebhook) {
      if (cleanWebhook.includes('docs.google.com/spreadsheets')) {
        setActiveTab('webhook');
        setTestStatus({
          tested: true,
          success: false,
          message:
            "⚠️ Vous avez collé le lien Google Sheets dans le champ Webhook. Collez ici l'URL Apps Script commençant par 'https://script.google.com/macros/s/...' et finissant par '/exec'.",
        });
        return;
      }
      if (cleanWebhook.endsWith('/edit') || cleanWebhook.includes('/edit?')) {
        setActiveTab('webhook');
        setTestStatus({
          tested: true,
          success: false,
          message:
            "⚠️ Cette URL se termine par '/edit'. Déployez le script (Déployer > Nouveau déploiement > Application Web) et collez l'URL se terminant par '/exec'.",
        });
        return;
      }
      if (cleanWebhook.includes('/dev')) {
        setActiveTab('webhook');
        setTestStatus({
          tested: true,
          success: false,
          message:
            "⚠️ Cette URL se termine par '/dev' (test). Utilisez l'URL de déploiement se terminant par '/exec'.",
        });
        return;
      }
      if (!cleanWebhook.includes('script.google.com/macros/s/')) {
        setActiveTab('webhook');
        setTestStatus({
          tested: true,
          success: false,
          message:
            "⚠️ URL Apps Script non reconnue : elle doit avoir la forme 'https://script.google.com/macros/s/.../exec'.",
        });
        return;
      }
    }

    const newConfig: LinkedSheetConfig = {
      spreadsheetUrl:
        cleanSheetUrl ||
        currentConfig?.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${encodeURIComponent(effectiveSheetId)}/edit`,
      spreadsheetId: effectiveSheetId,
      sheetNameCutting: sheetNameCutting.trim() || 'Production_Cutting',
      sheetNameTapring: sheetNameTapring.trim() || 'Production_Tapring',
      sheetNameShrinking: sheetNameShrinking.trim() || 'Shrinking',
      sheetNameParams: sheetNameParams.trim() || 'Parametres_Production',
      sheetNameOperateurs: sheetNameOperateurs.trim() || 'Operateurs',
      sheetNameTypesCutt: sheetNameTypesCutt.trim() || 'Types_Coupe',
      webhookUrl: cleanWebhook || undefined,
      isConnected: true,
      autoSyncEnabled,
      linkedAt: currentConfig?.linkedAt || new Date().toISOString(),
      lastSyncedAt: new Date().toISOString(),
    };

    onSaveConfig(newConfig);
    onClose();
  };

  const handleUnlink = () => {
    if (confirm('Voulez-vous vraiment détacher cette feuille Google Sheets de l’application ?')) {
      onClearConfig();
      setSpreadsheetUrl('');
      setWebhookUrl('');
      onClose();
    }
  };

  // Simple importer from TSV copied straight from Google Sheets
  const handleParseAndImport = () => {
    if (!pasteData.trim()) return;

    try {
      const lines = pasteData
        .trim()
        .split('\n')
        .map((l) => l.split('\t').map((c) => c.trim().replace(/^"|"$/g, '')));

      if (lines.length === 0) return;

      const firstLine = lines[0].join(' ').toLowerCase();
      const hasHeader =
        firstLine.includes('date') ||
        firstLine.includes('opérateur') ||
        firstLine.includes('size') ||
        firstLine.includes('nom') ||
        firstLine.includes('type_cutt') ||
        firstLine.includes('lot_welding') ||
        firstLine.includes('longueur') ||
        firstLine.includes('id');
      const dataRows: string[][] = lines.slice(hasHeader ? 1 : 0);

      const looksLikeSizeCell = (val: string) => /["'″]|mm|\b\d+\/\d+\b/i.test(String(val || '').trim());
      const stripInlineNbOpCol = (rows: string[][], candidateIdx: number): string[][] => {
        if (
          rows.length > 0 &&
          rows[0].length > candidateIdx + 1 &&
          /^\d{1,2}$/.test(String(rows[0][candidateIdx] || '').trim()) &&
          looksLikeSizeCell(rows[0][candidateIdx + 1])
        ) {
          return rows.map((r) => r.filter((_, idx) => idx !== candidateIdx));
        }
        return rows;
      };

      if (importTarget === 'cutting' && onImportCuttingRecords) {
        let inputRows = lines;
        if (!hasHeader) {
          const normalizedLines = stripInlineNbOpCol(stripInlineNbOpCol(lines, 4), 3);
          const colCount = normalizedLines[0].length;
          const col10Num = parseFloat(String(normalizedLines[0][10] || '').replace(',', '.'));
          const col11Str = String(normalizedLines[0][11] || '');
          const col11Num = parseFloat(col11Str.replace(',', '.'));
          const looksLikeTempsInCol10 =
            colCount >= 12 &&
            !String(normalizedLines[0][10] || '').includes('%') &&
            !isNaN(col10Num) &&
            col10Num > 0 &&
            col10Num <= 7.25;
          const looksLikeDefectInCol11 =
            looksLikeTempsInCol10 &&
            colCount >= 13 &&
            !col11Str.includes('%') &&
            !isNaN(col11Num) &&
            col11Num >= 0 &&
            String(normalizedLines[0][12] || '').includes('%');
          const dummyHeader =
            colCount >= 14 || looksLikeDefectInCol11
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Type_Cutt', 'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg', 'Quantite_Cutt', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt', 'Notes']
              : colCount >= 13 || looksLikeTempsInCol10
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Type_Cutt', 'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg', 'Quantite_Cutt', 'Temps_Travail_h', 'Productivite_Cutt', 'Notes']
              : colCount >= 11
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Type_Cutt', 'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg', 'Quantite_Cutt', 'Productivite_Cutt', 'Notes']
              : ['Date', 'Shift', 'Nom_Operateur', 'Size', 'Type_Cutt', 'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg', 'Quantite_Cutt', 'Productivite_Cutt', 'Notes'];
          inputRows = [dummyHeader, ...normalizedLines];
        }

        const parsed = rowsToCuttingRecords(inputRows);

        if (parsed.length > 0) {
          onImportCuttingRecords(parsed);
          setImportStatus(`✓ ${parsed.length} saisies Cutting_12cm importées avec succès !`);
          setPasteData('');
        } else {
          setImportStatus('Aucune ligne valide détectée. Vérifiez le format.');
        }
      } else if (importTarget === 'tapring' && onImportTapringRecords) {
        let inputRows = lines;
        if (!hasHeader) {
          const normalizedLines = stripInlineNbOpCol(stripInlineNbOpCol(lines, 4), 3);
          const colCount = normalizedLines[0].length;
          const col9Num = parseFloat(String(normalizedLines[0][9] || '').replace(',', '.'));
          const col10Str = String(normalizedLines[0][10] || '');
          const col10Num = parseFloat(col10Str.replace(',', '.'));
          const looksLikeTempsInCol9 =
            colCount >= 11 &&
            !String(normalizedLines[0][9] || '').includes('%') &&
            !isNaN(col9Num) &&
            col9Num > 0 &&
            col9Num <= 7.25;
          const looksLikeDefectInCol10 =
            looksLikeTempsInCol9 &&
            colCount >= 12 &&
            !col10Str.includes('%') &&
            !isNaN(col10Num) &&
            col10Num >= 0 &&
            String(normalizedLines[0][11] || '').includes('%');
          const dummyHeader =
            colCount >= 13 || looksLikeDefectInCol10
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Poids_Un_Kg', 'Production_Ref_Tap', 'Poids_SH_Tap_Kg', 'Quantite_Tap', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap', 'Notes']
              : colCount >= 12 || looksLikeTempsInCol9
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Poids_Un_Kg', 'Production_Ref_Tap', 'Poids_SH_Tap_Kg', 'Quantite_Tap', 'Temps_Travail_h', 'Productivite_Tap', 'Notes']
              : colCount >= 10
              ? ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Poids_Un_Kg', 'Production_Ref_Tap', 'Poids_SH_Tap_Kg', 'Quantite_Tap', 'Productivite_Tap', 'Notes']
              : ['Date', 'Shift', 'Nom_Operateur', 'Size', 'Poids_Un_Kg', 'Production_Ref_Tap', 'Poids_SH_Tap_Kg', 'Quantite_Tap', 'Productivite_Tap', 'Notes'];
          inputRows = [dummyHeader, ...normalizedLines];
        }

        const parsed = rowsToTapringRecords(inputRows);

        if (parsed.length > 0) {
          onImportTapringRecords(parsed);
          setImportStatus(`✓ ${parsed.length} saisies Tappring importées avec succès !`);
          setPasteData('');
        } else {
          setImportStatus('Aucune ligne valide détectée. Vérifiez le format.');
        }
      } else if (importTarget === 'shrinking' && onImportShrinkingRecords) {
        let inputRows = lines;
        if (!hasHeader) {
          const normalizedLines = stripInlineNbOpCol(stripInlineNbOpCol(lines, 5), 4);
          const colCount = normalizedLines[0].length;
          const firstCell = String(normalizedLines[0][0] || '').trim();
          const firstColLooksLikeDate =
            /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(firstCell) ||
            /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(firstCell);
          const hasIdCol = !firstColLooksLikeDate && colCount >= 12;

          let dummyHeader: string[];
          if (hasIdCol) {
            const looksLikeLengthWithId =
              colCount >= 13 ||
              (!String(normalizedLines[0][10] || '').includes('%') &&
                String(normalizedLines[0][11] || '').includes('%'));
            dummyHeader = looksLikeLengthWithId
              ? ['ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Size', 'Longueur_m', 'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques']
              : ['ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Size', 'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques'];
          } else {
            const looksLikeLengthNoId =
              colCount >= 12 ||
              (colCount >= 11 &&
                !String(normalizedLines[0][9] || '').includes('%') &&
                String(normalizedLines[0][10] || '').includes('%'));
            dummyHeader = looksLikeLengthNoId
              ? ['Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Size', 'Longueur_m', 'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques']
              : ['Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Size', 'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques'];
          }
          inputRows = [dummyHeader, ...normalizedLines];
        }

        const parsed = rowsToShrinkingRecords(inputRows);

        if (parsed.length > 0) {
          onImportShrinkingRecords(parsed);
          setImportStatus(`✓ ${parsed.length} saisies Shrinking importées avec succès !`);
          setPasteData('');
        } else {
          setImportStatus('Aucune ligne valide détectée. Vérifiez le format.');
        }
      } else if (importTarget === 'operateurs') {
        const parsedOps: OperateurRecord[] = [];
        dataRows.forEach((cols, idx) => {
          let nom = cols[0] || '';
          let matricule = '';
          let poste = 'Opérateur Polyvalent';
          if (cols.length >= 2 && (cols[0].toLowerCase().startsWith('op-') || cols[0].length < 6)) {
            // First column might be ID
            if (cols.length >= 3) {
              nom = cols[1];
              matricule = cols[2];
              poste = cols[3] || 'Opérateur';
            } else {
              nom = cols[1];
            }
          } else if (cols.length >= 2) {
            matricule = cols[1];
            poste = cols[2] || 'Opérateur';
          }

          if (nom && nom.trim().length > 1 && !isCombinedOperatorTeam(nom.trim())) {
            parsedOps.push({
              id: `op-import-${Date.now()}-${idx}`,
              nom: nom.trim(),
              matricule: matricule.trim() || undefined,
              poste: poste.trim() || 'Opérateur Polyvalent',
              statut: 'Actif',
            });
          }
        });

        if (parsedOps.length > 0) {
          if (onImportOperateurs) {
            onImportOperateurs(parsedOps);
          } else {
            parsedOps.forEach((op) => addOperateur(op.nom, op.matricule, op.poste));
          }
          setImportStatus(`✓ ${parsedOps.length} opérateurs importés avec succès !`);
          setPasteData('');
        } else {
          setImportStatus('Aucun nom d’opérateur valide détecté.');
        }
      } else if (importTarget === 'types_cutt') {
        const parsedTypes: TypeCuttRecord[] = [];
        dataRows.forEach((cols, idx) => {
          let nom = cols[0] || '';
          let description = '';
          let calibres = '1/4", 3/8", 1/2", 5/8"';

          if (cols.length >= 2 && cols[0].toLowerCase().startsWith('cut-')) {
            nom = cols[1];
            description = cols[2] || '';
            calibres = cols[3] || calibres;
          } else if (cols.length >= 2) {
            description = cols[1];
            calibres = cols[2] || calibres;
          }

          if (nom && nom.trim().length > 1) {
            parsedTypes.push({
              id: `cut-import-${Date.now()}-${idx}`,
              nom: nom.trim(),
              description: description.trim() || undefined,
              calibresCompatibles: calibres.trim(),
              statut: 'Actif',
            });
          }
        });

        if (parsedTypes.length > 0) {
          if (onImportTypesCutt) {
            onImportTypesCutt(parsedTypes);
          } else {
            parsedTypes.forEach((t) => addCuttType(t.nom, t.description, t.calibresCompatibles));
          }
          setImportStatus(`✓ ${parsedTypes.length} types de coupe importés avec succès !`);
          setPasteData('');
        } else {
          setImportStatus('Aucun type de coupe valide détecté.');
        }
      }
    } catch (err: any) {
      setImportStatus(`Erreur lors de l’importation : ${err?.message || 'Format invalide'}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl max-w-4xl w-full border border-slate-800 shadow-2xl shadow-black/60 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="shrink-0 p-4 sm:p-5 bg-gradient-to-r from-teal-900 via-emerald-900 to-indigo-950 border-b border-slate-800 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white ring-1 ring-white/20 shadow-sm shrink-0">
              <Link2 className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-100">
                  Lier une Feuille Google Sheets Existante
                </h2>
                {currentConfig?.isConnected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                    <CheckCircle2 className="w-3 h-3" />
                    Feuille Active
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-200/85 mt-0.5">
                Prenez le contrôle total : liez votre classeur en ligne sans autorisations invasives
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            title="Fermer"
          >
            ✕
          </button>
        </div>

        {/* Security / Privacy Banner */}
        <div className="shrink-0 px-5 sm:px-6 py-2.5 bg-emerald-950/50 border-b border-emerald-500/25 flex items-center gap-2 text-xs text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-emerald-100">Garantie Zéro-Accès Externe :</strong> L’application ne demande aucun accès OAuth à vos fichiers Drive personnels.
          </span>
        </div>

        {/* 3 Control Tabs - Always clearly visible without horizontal scrollbar */}
        <div className="shrink-0 bg-slate-950 border-b border-slate-800 px-4 sm:px-6 py-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center leading-snug ${
                activeTab === 'config'
                  ? 'bg-teal-500/20 border-teal-400 text-teal-200 shadow-sm shadow-teal-950/50'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5 shrink-0" />
              <span>1. Configuration de la Feuille</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('webhook')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center leading-snug ${
                activeTab === 'webhook'
                  ? 'bg-teal-500/20 border-teal-400 text-teal-200 shadow-sm shadow-teal-950/50'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" />
              <span>2. Enregistrement Direct (Apps Script)</span>
              {webhookUrl ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center leading-snug ${
                activeTab === 'import'
                  ? 'bg-teal-500/20 border-teal-400 text-teal-200 shadow-sm shadow-teal-950/50'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>3. Rapprochement &amp; Import Données</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto min-h-0 space-y-6 flex-1 text-sm text-slate-300">
          {/* TAB 1: Configuration */}
          {activeTab === 'config' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  URL ou Identifiant de votre feuille Google Sheets existante :
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={spreadsheetUrl}
                    onChange={(e) => setSpreadsheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                </div>
                <div className="flex items-center justify-between mt-2 flex-wrap gap-2 text-xs">
                  {detectedId ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ID de feuille détecté : <code className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 px-1.5 py-0.5 rounded text-[11px] font-mono">{detectedId}</code>
                    </span>
                  ) : spreadsheetUrl ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                      Identifiant introuvable dans ce lien. Assurez-vous de coller l'URL du navigateur.
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Collez l'URL de votre classeur ouvert dans votre navigateur.
                    </span>
                  )}

                  {detectedId && (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${detectedId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-teal-400 hover:text-teal-300 hover:underline"
                    >
                      <span>Ouvrir la feuille dans un nouvel onglet</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Active sync error alert if sheet is private or unreachable */}
              {currentConfig?.syncError && (
                <div className="p-3.5 bg-rose-950/50 border border-rose-500/45 rounded-xl text-xs text-rose-200 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 font-bold text-rose-100 text-sm">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>Synchronisation bloquée : accès Google Sheets restreint</span>
                    </div>
                    {!webhookUrl && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('webhook')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-500 transition shadow-sm cursor-pointer"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Coller l&apos;URL Apps Script (Onglet 2) →</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-rose-200/90 leading-relaxed">
                    {currentConfig.syncError}
                  </p>
                </div>
              )}

              {/* Notice explaining why private sheets & modifications require Webhook Apps Script */}
              {!webhookUrl && (
                <div className="p-3.5 bg-amber-950/35 border border-amber-500/35 rounded-xl text-xs text-amber-200 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 font-bold text-amber-100 text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>URL Apps Script manquante (Feuille privée / Écriture bloquée)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('webhook')}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-500 transition shadow-sm cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Configurer l&apos;Onglet 2 (Apps Script) →</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-200/85 leading-relaxed">
                    Si votre classeur Google Sheets est privé, l&apos;application ne peut ni lire ni écrire vos données sans l&apos;URL Webhook de l&apos;<strong className="text-amber-100">Onglet 2</strong> (disponible dans votre Google Sheet via <strong className="text-amber-100">Extensions &gt; Apps Script &gt; Déployer &gt; Gérer les déploiements</strong>), ou sans activer le partage public en lecture dans Google Sheets.
                  </p>
                </div>
              )}

              {/* Sheet tabs mapping - 6 ONGLETS DE VOTRE CLASSEUR */}
              <div className="border border-slate-800 rounded-xl p-4 bg-slate-950/75 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-teal-400" />
                    <span>Correspondance des 6 Onglets dans votre feuille Google Sheets :</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleDetectTabsFromSheet}
                    disabled={isDetectingTabs}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-500 transition shadow-sm disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isDetectingTabs ? 'animate-spin' : ''}`} />
                    <span>{isDetectingTabs ? 'Analyse...' : '🔍 Détecter les 6 onglets'}</span>
                  </button>
                </div>

                {detectFeedback && (
                  <div className={`p-2.5 rounded-lg text-xs font-medium ${
                    detectFeedback.includes('✓')
                      ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-200'
                      : 'bg-amber-500/15 border border-amber-500/35 text-amber-200'
                  }`}>
                    {detectFeedback}
                  </div>
                )}

                {detectedSheetList && detectedSheetList.length > 0 && (
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs space-y-1">
                    <span className="font-semibold text-slate-300">Onglets trouvés dans votre classeur Google Sheets :</span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {detectedSheetList.map((name) => (
                        <span key={name} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-[11px] text-slate-200 font-medium">
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Helpful note for renamed sheets */}
                <div className="p-3 bg-blue-950/35 border border-blue-500/30 rounded-lg text-xs text-blue-200 flex items-start gap-2">
                  <span className="text-blue-300 font-bold shrink-0">💡 Note :</span>
                  <div className="space-y-1">
                    <p>
                      <strong className="text-blue-100">Vous avez renommé la feuille ou un onglet dans Google Sheets ?</strong>
                    </p>
                    <p className="text-[11px] text-blue-200/85 leading-relaxed">
                      Si vous avez renommé un onglet en bas (ex: <code className="bg-slate-950 border border-slate-800 px-1 py-0.5 rounded text-blue-300 font-mono">Paramètres</code>, <code className="bg-slate-950 border border-slate-800 px-1 py-0.5 rounded text-blue-300 font-mono">Shrinking</code>, <code className="bg-slate-950 border border-slate-800 px-1 py-0.5 rounded text-blue-300 font-mono">Cutting</code>), écrivez simplement son nom exact ci-dessous ou cliquez sur <strong className="text-blue-100">Détecter les 6 onglets</strong>. Le script Apps Script intègre un moteur intelligent pour retrouver automatiquement vos onglets !
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {/* Onglet 1: Cutting */}
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-200">
                        Onglet 1 : Cutting
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-1 py-0.5 rounded">
                        Saisie
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameCutting}
                      onChange={(e) => setSheetNameCutting(e.target.value)}
                      placeholder="Production_Cutting"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-700/80 rounded bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:ring-1 focus:ring-teal-500 outline-none"
                    />
                  </div>

                  {/* Onglet 2: Tapring */}
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-200">
                        Onglet 2 : Tappring
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1 py-0.5 rounded">
                        Saisie
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameTapring}
                      onChange={(e) => setSheetNameTapring(e.target.value)}
                      placeholder="Production_Tapring"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-700/80 rounded bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:ring-1 focus:ring-teal-500 outline-none"
                    />
                  </div>

                  {/* Onglet 3: Shrinking */}
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-sky-500/35">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-sky-200">
                        Onglet 3 : Shrinking
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30 px-1 py-0.5 rounded">
                        Saisie
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameShrinking}
                      onChange={(e) => setSheetNameShrinking(e.target.value)}
                      placeholder="Shrinking"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-sky-500/40 rounded bg-slate-950 text-sky-200 placeholder:text-slate-500 focus:ring-1 focus:ring-sky-500 outline-none font-semibold"
                    />
                  </div>

                  {/* Onglet 4: Parametres */}
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-200">
                        Onglet 4 : Paramètres
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1 py-0.5 rounded">
                        Référence
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameParams}
                      onChange={(e) => setSheetNameParams(e.target.value)}
                      placeholder="Parametres_Production"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-700/80 rounded bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:ring-1 focus:ring-teal-500 outline-none"
                    />
                  </div>

                  {/* Onglet 5: Operateurs (créé manuellement) */}
                  <div className="bg-gradient-to-b from-teal-950/45 to-slate-900 p-2.5 rounded-lg border border-teal-500/35">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-teal-200">
                        Onglet 5 : Opérateurs
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-teal-500/20 text-teal-300 border border-teal-500/30 px-1 py-0.5 rounded" title="Créé manuellement dans votre Google Sheet">
                        Manuel
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameOperateurs}
                      onChange={(e) => setSheetNameOperateurs(e.target.value)}
                      placeholder="Operateurs"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-teal-500/40 rounded bg-slate-950 focus:ring-1 focus:ring-teal-500 text-teal-200 font-semibold outline-none"
                    />
                  </div>

                  {/* Onglet 6: Types de Coupe (créé manuellement) */}
                  <div className="bg-gradient-to-b from-purple-950/45 to-slate-900 p-2.5 rounded-lg border border-purple-500/35">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-purple-200">
                        Onglet 6 : Types Coupe
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1 py-0.5 rounded" title="Créé manuellement dans votre Google Sheet">
                        Manuel
                      </span>
                    </div>
                    <input
                      type="text"
                      value={sheetNameTypesCutt}
                      onChange={(e) => setSheetNameTypesCutt(e.target.value)}
                      placeholder="Types_Coupe"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-purple-500/40 rounded bg-slate-950 focus:ring-1 focus:ring-purple-500 text-purple-200 font-semibold outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                  <p>
                    Ces 6 noms correspondent fidèlement aux 6 onglets de votre feuille (dont <strong className="text-sky-300">Shrinking</strong>, <strong className="text-teal-300">Operateurs</strong> et <strong className="text-purple-300">Types_Coupe</strong>).
                  </p>
                  <span className="text-emerald-300 font-semibold inline-flex items-center gap-1 shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Lecture & Écriture 6/6
                  </span>
                </div>
              </div>

              {/* Live Reading & Synchronisation Box */}
              <div className="p-4 sm:p-5 rounded-xl border border-indigo-500/35 bg-gradient-to-r from-indigo-950/45 via-slate-900 to-slate-900 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-indigo-200 uppercase tracking-wider flex items-center gap-2">
                      <RefreshCw className={`w-4 h-4 text-indigo-400 ${isReadingLive ? 'animate-spin' : ''}`} />
                      <span>Lecture & Affichage Réel des Données Modifiées</span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Chargez instantanément les lignes modifiées dans votre Google Sheet vers l'application.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleReadDataNow}
                    disabled={isReadingLive || (!spreadsheetUrl.trim() && !webhookUrl.trim())}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 rounded-lg shadow-sm shadow-indigo-950/50 transition-all disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isReadingLive ? 'animate-spin' : ''}`} />
                    <span>{isReadingLive ? 'Chargement en direct...' : 'Lire les données de la feuille'}</span>
                  </button>
                </div>

                {/* Auto-sync periodic checkbox */}
                <div className="flex items-center gap-2 pt-2 border-t border-indigo-500/20 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-indigo-200">
                    <input
                      type="checkbox"
                      checked={autoSyncEnabled}
                      onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-950 text-indigo-500 focus:ring-indigo-500 h-4 w-4"
                    />
                    <span>Actualiser automatiquement en arrière-plan (toutes les 30 secondes)</span>
                  </label>
                </div>

                {/* Feedback result */}
                {liveSyncFeedback && (
                  <div>
                    {liveSyncFeedback.success ? (
                      <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/35 rounded-lg text-xs text-emerald-200 space-y-2">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold text-emerald-100">{liveSyncFeedback.message}</div>
                            <div className="text-[11px] text-emerald-300/85 mt-0.5">
                              Les tableaux, graphiques et KPI de l'application affichent désormais les données réelles de votre feuille.
                            </div>
                          </div>
                        </div>

                        {/* Counts per tab */}
                        <div className="flex items-center gap-2 flex-wrap text-[11px] pt-2 border-t border-emerald-500/25">
                          {liveSyncFeedback.cuttingCount !== undefined && (
                            <span className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 px-2 py-0.5 rounded font-mono font-medium">
                              ✂️ Cutting : {liveSyncFeedback.cuttingCount}
                            </span>
                          )}
                          {liveSyncFeedback.tapringCount !== undefined && (
                            <span className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 px-2 py-0.5 rounded font-mono font-medium">
                              🔄 Tappring : {liveSyncFeedback.tapringCount}
                            </span>
                          )}
                          {liveSyncFeedback.shrinkingCount !== undefined && (
                            <span className="bg-sky-500/20 border border-sky-500/30 text-sky-200 px-2 py-0.5 rounded font-mono font-medium">
                              🔥 Shrinking : {liveSyncFeedback.shrinkingCount}
                            </span>
                          )}
                          {liveSyncFeedback.operateursCount !== undefined && liveSyncFeedback.operateursCount > 0 && (
                            <span className="bg-teal-500/20 border border-teal-500/30 text-teal-200 px-2 py-0.5 rounded font-mono font-medium">
                              👤 Opérateurs : {liveSyncFeedback.operateursCount}
                            </span>
                          )}
                          {liveSyncFeedback.typesCuttCount !== undefined && liveSyncFeedback.typesCuttCount > 0 && (
                            <span className="bg-purple-500/20 border border-purple-500/30 text-purple-200 px-2 py-0.5 rounded font-mono font-medium">
                              📐 Types Coupe : {liveSyncFeedback.typesCuttCount}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-amber-950/40 border border-amber-500/35 rounded-xl text-xs text-amber-200 space-y-2">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <div className="font-bold text-amber-100">
                              {liveSyncFeedback.isAccessRestricted
                                ? 'Votre feuille Google Sheets est actuellement en accès restreint / privé'
                                : 'Synchronisation impossible pour le moment'}
                            </div>
                            <p className="mt-1 text-amber-200/85 leading-relaxed">
                              {liveSyncFeedback.message}
                            </p>
                          </div>
                        </div>

                        {liveSyncFeedback.isAccessRestricted && (
                          <div className="mt-3 p-3 bg-slate-950/85 rounded-lg border border-amber-500/25 text-slate-300 space-y-1.5 text-[11px]">
                            <div className="font-bold text-slate-100">
                              👉 Comment autoriser l'affichage en direct en 30 secondes :
                            </div>
                            <ol className="list-decimal list-inside space-y-1 text-slate-300">
                              <li>Ouvrez votre feuille Google Sheets dans Google Drive.</li>
                              <li>Cliquez sur le bouton bleu ou vert <strong className="text-slate-100">« Partager »</strong> en haut à droite.</li>
                              <li>Sous <em>Accès général</em>, changez « Accès limité » par <strong className="text-slate-100">« Tous les utilisateurs disposant du lien »</strong> (rôle : Lecteur).</li>
                              <li>Cliquez sur <strong className="text-slate-100">Terminé</strong>, puis cliquez à nouveau sur le bouton <strong className="text-slate-100">« Lire les données de la feuille »</strong> ci-dessus !</li>
                            </ol>
                            <p className="text-slate-400 italic pt-1">
                              Astuce : Si vous souhaitez conserver la feuille strictement privée, rendez-vous dans l'onglet <strong className="text-slate-200">2. Enregistrement Direct</strong> et déployez l'application Web Apps Script.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-teal-500/30 bg-teal-950/25 flex items-start gap-3">
                <Sheet className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-300 space-y-1">
                  <div className="font-bold text-teal-200">
                    Comment lier votre feuille en 2 clics :
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-400">
                    <li>Ouvrez votre feuille Google Sheets existante dans Google Drive.</li>
                    <li>Copiez son URL dans la barre d'adresse du navigateur et collez-la ci-dessus.</li>
                    <li>
                      Optionnel mais recommandé : Allez dans l'onglet <strong className="text-slate-200">2. Enregistrement Direct</strong> pour activer la transmission instantanée de chaque saisie de lot !
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Direct Sync Webhook */}
          {activeTab === 'webhook' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-blue-950/35 border border-blue-500/30 text-xs text-blue-200 flex items-start gap-3">
                <Radio className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-sm text-blue-100">Synchronisation Instantanée Bidirectionnelle (6 Onglets)</div>
                  <p className="mt-1 text-blue-200/85 leading-relaxed">
                    Grâce à cette macro Google Apps Script personnelle hébergée <em>directement dans votre classeur Google Sheets</em>, 
                    <strong className="text-blue-100"> toute modification effectuée dans l'application est écrite instantanément dans vos 6 onglets</strong> :
                  </p>
                  <ul className="mt-1.5 space-y-1 list-disc list-inside text-blue-200 font-medium">
                    <li>Changement des <strong className="text-blue-100">Poids Unitaires (Kg)</strong> et cadences de référence dans <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-blue-300 font-mono">Parametres_Production</code></li>
                    <li>Ajout et modification des <strong className="text-blue-100">Opérateurs</strong> et des <strong className="text-blue-100">Types de Coupe</strong></li>
                    <li>Enregistrement des lots de <strong className="text-blue-100">Cutting_12cm</strong>, <strong className="text-blue-100">Tappring</strong> et <strong className="text-sky-200">Shrinking</strong> (avec ajout automatique de la colonne <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-sky-300 font-mono">Nb_Operateurs</code> uniquement dans Google Sheets)</li>
                  </ul>
                  <p className="mt-1.5 text-[11px] text-blue-300/90">
                    🔒 <strong className="text-blue-200">Zéro accès externe :</strong> C'est votre propre compte Google qui exécute la macro. L'application ne possède aucun mot de passe ni accès à votre Drive.
                  </p>
                </div>
              </div>

              {/* Step by step */}
              <div className="space-y-3">
                <div className="p-3.5 bg-rose-950/35 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <span className="font-extrabold text-rose-100 text-sm block">
                      ⚡ Mise à jour du Script Apps Script : Support des colonnes Temps_Travail_h (max 7.25h), Defect_Kg &amp; Suppression synchronisée
                    </span>
                    <p className="text-[11px] text-rose-200/85 leading-relaxed">
                      Ce script intègre automatiquement les colonnes <strong className="text-rose-100">Temps_Travail_h</strong> et <strong className="text-rose-100">Defect_Kg</strong> dans <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-rose-300 font-mono">Production_Cutting</code> et <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-rose-300 font-mono">Production_Tapring</code> (même sur une feuille existante, sans décaler vos colonnes actuelles) et conserve le mappage strict des colonnes numériques ainsi que la suppression automatique.
                    </p>
                    <div className="p-2.5 bg-slate-950/85 rounded-lg border border-rose-500/25 text-[11px] text-slate-200 font-semibold">
                      👉 <strong className="text-rose-200">Comment appliquer la mise à jour dans votre feuille :</strong>
                      <ol className="list-decimal list-inside font-normal text-slate-300 mt-1 space-y-0.5">
                        <li>Copiez le script ci-dessous avec le bouton <em>« Copier le Code Mis à Jour »</em>.</li>
                        <li>Dans votre Google Sheets, ouvrez <strong className="text-slate-100">Extensions &gt; Apps Script</strong>, remplacez tout le code et cliquez sur la <strong className="text-slate-100">Disquette (Enregistrer)</strong>.</li>
                        <li>Cliquez sur <strong className="text-slate-100">Déployer &gt; Gérer les déploiements</strong>, cliquez sur l'icône <strong className="text-slate-100">Crayon (Modifier)</strong>, sélectionnez <strong className="text-slate-100">Version : Nouvelle version</strong>, puis cliquez sur <strong className="text-slate-100">Déployer</strong>.</li>
                      </ol>
                    </div>
                  </div>
                </div>

                <div className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Étape 1 : Copiez le script ci-dessous
                </div>
                <div className="relative">
                  <pre className="p-3.5 bg-slate-950 border border-slate-800 text-slate-200 rounded-xl font-mono text-[11px] max-h-48 overflow-y-auto leading-relaxed">
                    {generatedScript}
                  </pre>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="absolute top-2.5 right-2.5 px-3 py-1.5 text-xs font-bold bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-lg flex items-center gap-1.5 backdrop-blur-xs transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Code Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-300" />
                        <span>Copier le Code Mis à Jour</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs font-bold text-slate-200 uppercase tracking-wider pt-2">
                  Étape 2 : Installez-le dans votre feuille
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300 space-y-1.5">
                  <p>1. Dans votre feuille Google Sheets, cliquez sur le menu <strong className="text-slate-100">Extensions &gt; Apps Script</strong>.</p>
                  <p>2. Effacez le code existant et collez le script copié ci-dessus.</p>
                  <p>3. Cliquez sur <strong className="text-slate-100">Déployer &gt; Nouveau déploiement</strong> (ou <em>Gérer les déploiements</em> si déjà déployé).</p>
                  <p>4. Choisissez type : <strong className="text-slate-100">Application Web</strong>.</p>
                  <p>5. Configurez : <em>Exécuter en tant que : Moi</em> | <em>Qui a accès : Tout le monde (Anyone)</em>.</p>
                  <p>6. Cliquez sur <strong className="text-slate-100">Déployer</strong> et copiez l'URL de l'application Web générée (qui se termine par <code className="px-1 py-0.5 rounded bg-slate-900 text-teal-300 font-mono">/exec</code>).</p>
                </div>

                {/* Important notice for Failed to fetch */}
                <div className="p-3.5 bg-amber-950/35 border border-amber-500/35 rounded-xl text-xs text-amber-200 space-y-1.5">
                  <div className="font-bold flex items-center gap-2 text-amber-100 text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Important : Comment éviter l'erreur « TypeError: Failed to fetch » :</span>
                  </div>
                  <p className="text-[11px] text-amber-200/85 leading-relaxed">
                    Si votre navigateur affiche l'erreur <code className="px-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 font-mono">Failed to fetch</code>, c'est que Google bloque la requête car le déploiement est resté sur <em>« Qui a accès : Moi uniquement »</em>.
                  </p>
                  <div className="p-2.5 bg-slate-950/85 rounded-lg border border-amber-500/25 text-[11px] text-slate-300 font-medium space-y-1">
                    <div>1. Dans Apps Script, cliquez sur <strong className="text-slate-100">Déployer &gt; Gérer les déploiements</strong> puis sur l'icône Crayon (Modifier).</div>
                    <div>2. Vérifiez que <strong className="text-slate-100">« Qui a accès »</strong> est bien sur <strong className="text-slate-100">« Tout le monde » (Anyone)</strong>.</div>
                    <div>3. Vérifiez que l'URL se termine bien par <strong className="text-slate-100">/exec</strong> (et NON par /dev).</div>
                  </div>
                </div>

                <div className="text-xs font-bold text-slate-200 uppercase tracking-wider pt-2">
                  Étape 3 : Collez l'URL de l'Application Web ci-dessous
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycbx.../exec"
                    className="flex-1 min-w-[220px] px-3.5 py-2 text-xs font-mono bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleTestWebhook}
                    disabled={testStatus.loading || !webhookUrl.trim()}
                    className="px-3.5 py-2 text-xs font-bold text-teal-200 bg-teal-500/15 border border-teal-500/35 rounded-lg hover:bg-teal-500/25 transition-colors disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                  >
                    {testStatus.loading ? (
                      <span>En cours...</span>
                    ) : (
                      <>
                        <Radio className="w-3.5 h-3.5 text-teal-300" />
                        <span>Tester la liaison</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddWorkTimeColumnNow}
                    disabled={testStatus.loading || !webhookUrl.trim()}
                    className="px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5 shrink-0 shadow-sm shadow-indigo-950/50"
                    title="Insérer immédiatement les colonnes Temps_Travail_h, Defect_Kg et Nb_Operateurs dans vos feuilles Google Sheets"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Ajouter colonnes Sheets</span>
                  </button>
                </div>

                {testStatus.tested && (
                  <div
                    className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                      testStatus.success
                        ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/35'
                        : 'bg-rose-500/15 text-rose-200 border border-rose-500/35'
                    }`}
                  >
                    {testStatus.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span>{testStatus.message}</span>
                  </div>
                )}

                {/* Render Environment Variable persistence tip */}
                <div className="p-3.5 bg-slate-950/90 border border-slate-800 rounded-xl text-xs text-slate-300 space-y-2">
                  <div className="font-bold text-slate-100">
                    Hébergement Render (Plan Gratuit) : conserver l&apos;écriture définitivement
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Sur Render gratuit, les fichiers locaux sont réinitialisés lorsque le serveur se met en veille. Pour ne jamais repasser en mode lecture seule après un redémarrage, ajoutez ces deux variables dans <strong className="text-slate-200">Render &gt; Environment &gt; Environment Variables</strong> :
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="min-w-0 truncate">
                        <span className="text-teal-300 font-bold">GOOGLE_SHEET_ID</span>
                        {detectedId && (
                          <span className="block text-slate-400 truncate">{detectedId}</span>
                        )}
                      </div>
                      {detectedId && (
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(detectedId);
                            setCopiedRenderKey('sheet');
                            setTimeout(() => setCopiedRenderKey(null), 2000);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans font-semibold shrink-0 cursor-pointer"
                        >
                          {copiedRenderKey === 'sheet' ? 'Copié' : 'Copier'}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="min-w-0 truncate">
                        <span className="text-sky-300 font-bold">GOOGLE_APPS_SCRIPT_WEBHOOK_URL</span>
                        {webhookUrl.trim() && (
                          <span className="block text-slate-400 truncate">{webhookUrl.trim()}</span>
                        )}
                      </div>
                      {webhookUrl.trim() && (
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(webhookUrl.trim());
                            setCopiedRenderKey('webhook');
                            setTimeout(() => setCopiedRenderKey(null), 2000);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans font-semibold shrink-0 cursor-pointer"
                        >
                          {copiedRenderKey === 'webhook' ? 'Copié' : 'Copier'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Import / Rapprochement */}
          {activeTab === 'import' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/30 text-xs text-purple-200">
                <div className="font-bold text-purple-100 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-purple-400" />
                  <span>Importer des lignes depuis votre feuille existante vers l'application</span>
                </div>
                <p className="mt-1 text-purple-200/85">
                  Sélectionnez les lignes dans votre feuille Google Sheets, faites <strong className="text-purple-100">Ctrl+C</strong> (Copier),
                  puis collez-les dans la zone ci-dessous pour les intégrer instantanément dans l'application locale.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold flex-wrap text-slate-300">
                <span className="text-slate-400">Importer vers l'onglet :</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importTarget"
                    value="cutting"
                    checked={importTarget === 'cutting'}
                    onChange={() => setImportTarget('cutting')}
                    className="text-indigo-500 bg-slate-950 border-slate-600 focus:ring-indigo-500"
                  />
                  <span>1. Production_Cutting</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importTarget"
                    value="tapring"
                    checked={importTarget === 'tapring'}
                    onChange={() => setImportTarget('tapring')}
                    className="text-emerald-500 bg-slate-950 border-slate-600 focus:ring-emerald-500"
                  />
                  <span>2. Production_Tapring</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importTarget"
                    value="shrinking"
                    checked={importTarget === 'shrinking'}
                    onChange={() => setImportTarget('shrinking')}
                    className="text-sky-500 bg-slate-950 border-slate-600 focus:ring-sky-500"
                  />
                  <span className="text-sky-300 font-bold">3. Shrinking</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importTarget"
                    value="operateurs"
                    checked={importTarget === 'operateurs'}
                    onChange={() => setImportTarget('operateurs')}
                    className="text-teal-500 bg-slate-950 border-slate-600 focus:ring-teal-500"
                  />
                  <span className="text-teal-300 font-bold">5. Operateurs</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importTarget"
                    value="types_cutt"
                    checked={importTarget === 'types_cutt'}
                    onChange={() => setImportTarget('types_cutt')}
                    className="text-purple-500 bg-slate-950 border-slate-600 focus:ring-purple-500"
                  />
                  <span className="text-purple-300 font-bold">6. Types_Coupe</span>
                </label>
              </div>

              <div>
                <textarea
                  rows={5}
                  value={pasteData}
                  onChange={(e) => setPasteData(e.target.value)}
                  placeholder={
                    importTarget === 'cutting'
                      ? `Collez ici les lignes copiées directement depuis Google Sheets...
Exemple (avec ID, Temps_Travail_h et Defect_Kg) :
1\t2026-03-30\tMatin\tRostom SEKOUTTI\t1/4"\tCoupe tube\t0.00045\t18000\t8.1\t18000\t7.25\t0.12\t100%`
                      : importTarget === 'tapring'
                      ? `Collez ici les lignes copiées directement depuis Google Sheets...
Exemple (avec ID, Temps_Travail_h et Defect_Kg) :
1\t2026-03-30\tMatin\tRostom SEKOUTTI\t1/4"\t0.00045\t14000\t6.3\t14000\t7.25\t0.12\t100%`
                      : importTarget === 'shrinking'
                      ? `Collez ici les lignes copiées directement depuis votre onglet Shrinking...
Exemple (avec Longueur_m) :
1\t2026-03-30\tLOT-W-2026-01\tMatin\tRostom SEKOUTTI\t1/4"\t150.5\t14000\t13800\t7.25\t4\t98.57%`
                      : importTarget === 'operateurs'
                      ? `Collez ici les noms ou lignes d'opérateurs depuis votre onglet Operateurs...
Exemples acceptés :
Mohamed Alami
Youssef Benali\tOP-002\tOpérateur Coupe
Fatima Zahra\tOP-003\tOpératrice Effilage`
                      : `Collez ici les types de coupe depuis votre onglet Types_Coupe...
Exemples acceptés :
cutt-type-1\tCoupe tube\tCoupe tube standard atelier\t1/4", 3/8", 1/2", 5/8"
cutt-type-2\tCutting Saw\tScie de découpe haute précision\t1/4", 3/8", 1/2", 5/8"`
                  }
                  className="w-full p-3 font-mono text-xs bg-slate-950 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleParseAndImport}
                  disabled={!pasteData.trim()}
                  className="px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm shadow-purple-950/50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer les lignes collées</span>
                </button>

                {importStatus && (
                  <span className="text-xs font-medium text-emerald-200 bg-emerald-500/15 px-3 py-1.5 rounded-lg border border-emerald-500/35">
                    {importStatus}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="shrink-0 p-4 sm:p-5 bg-slate-950/90 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            {currentConfig?.isConnected && (
              <button
                type="button"
                onClick={handleUnlink}
                className="flex items-center gap-1.5 text-xs font-semibold text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 px-3 py-1.5 rounded-lg transition-colors border border-rose-500/30"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Dissocier la feuille existante</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-700 hover:bg-slate-800 hover:text-slate-100 rounded-lg transition-colors"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 rounded-lg shadow-sm shadow-emerald-950/50 transition-all flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Valider & Enregistrer la liaison</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

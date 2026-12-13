import { LinkedSheetConfig, OperationType } from '../types/production';

export type QrOperationTarget = 'all' | OperationType;

export interface BuildMobileSaisieUrlOptions {
  baseUrl?: string;
  operation?: QrOperationTarget;
  kioskMode?: boolean;
  linkedSheetConfig?: LinkedSheetConfig | null;
}

export interface ParsedMobileSaisieParams {
  isSaisieMode: boolean;
  initialOperation?: OperationType;
  isKioskMode: boolean;
  sheetConfigFromUrl?: LinkedSheetConfig;
}

const DEFAULT_SHEET_NAMES = {
  cutting: 'Production_Cutting',
  tapring: 'Production_Tapring',
  shrinking: 'Shrinking',
  params: 'Parametres_Production',
  operateurs: 'Operateurs',
  typesCutt: 'Types_Coupe',
};

const VALID_OPERATIONS: OperationType[] = ['Cutting_12cm', 'Tapring', 'Shrinking'];

function isValidSpreadsheetId(val: string): boolean {
  return /^[a-zA-Z0-9_-]{10,120}$/.test(val.trim());
}

function isValidAppsScriptId(val: string): boolean {
  return /^[a-zA-Z0-9_-]{16,180}$/.test(val.trim());
}

function isValidAppsScriptUrl(val: string): boolean {
  try {
    const u = new URL(val.trim());
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'script.google.com' || u.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

function extractAppsScriptMacroId(webhookUrl: string): string | null {
  const match = /^https:\/\/script\.google\.com\/macros\/s\/([a-zA-Z0-9_-]{16,180})\/exec\/?(?:\?.*)?$/i.exec(
    webhookUrl.trim()
  );
  return match ? match[1] : null;
}

export function getDefaultAppBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildMobileSaisieUrl({
  baseUrl,
  operation = 'all',
  kioskMode = false,
  linkedSheetConfig,
}: BuildMobileSaisieUrlOptions): string {
  const rawBase = (baseUrl || getDefaultAppBaseUrl()).trim();
  if (!rawBase) return '';

  let url: URL;
  try {
    url = new URL(rawBase);
  } catch {
    return '';
  }

  // Utiliser des paramètres de requête compacts afin qu'ils survivent aux redirections mobiles
  url.search = '';
  url.hash = '';
  url.searchParams.set('mode', 'saisie');

  if (operation !== 'all' && VALID_OPERATIONS.includes(operation)) {
    url.searchParams.set('op', operation);
  }

  if (kioskMode) {
    url.searchParams.set('kiosk', '1');
  }

  if (linkedSheetConfig?.isConnected && linkedSheetConfig.spreadsheetId) {
    const sid = linkedSheetConfig.spreadsheetId.trim();
    if (isValidSpreadsheetId(sid)) {
      url.searchParams.set('sid', sid);
    }

    const wh = (linkedSheetConfig.webhookUrl || '').trim();
    if (wh && isValidAppsScriptUrl(wh)) {
      const macroId = extractAppsScriptMacroId(wh);
      if (macroId) {
        url.searchParams.set('wid', macroId);
      } else {
        url.searchParams.set('wh', wh);
      }
    }

    const customNames: Record<string, string> = {};
    if (
      linkedSheetConfig.sheetNameCutting &&
      linkedSheetConfig.sheetNameCutting.trim() !== DEFAULT_SHEET_NAMES.cutting
    ) {
      customNames.c = linkedSheetConfig.sheetNameCutting.trim();
    }
    if (
      linkedSheetConfig.sheetNameTapring &&
      linkedSheetConfig.sheetNameTapring.trim() !== DEFAULT_SHEET_NAMES.tapring
    ) {
      customNames.t = linkedSheetConfig.sheetNameTapring.trim();
    }
    if (
      linkedSheetConfig.sheetNameShrinking &&
      linkedSheetConfig.sheetNameShrinking.trim() !== DEFAULT_SHEET_NAMES.shrinking
    ) {
      customNames.s = linkedSheetConfig.sheetNameShrinking.trim();
    }
    if (
      linkedSheetConfig.sheetNameParams &&
      linkedSheetConfig.sheetNameParams.trim() !== DEFAULT_SHEET_NAMES.params
    ) {
      customNames.p = linkedSheetConfig.sheetNameParams.trim();
    }
    if (
      linkedSheetConfig.sheetNameOperateurs &&
      linkedSheetConfig.sheetNameOperateurs.trim() !== DEFAULT_SHEET_NAMES.operateurs
    ) {
      customNames.o = linkedSheetConfig.sheetNameOperateurs.trim();
    }
    if (
      linkedSheetConfig.sheetNameTypesCutt &&
      linkedSheetConfig.sheetNameTypesCutt.trim() !== DEFAULT_SHEET_NAMES.typesCutt
    ) {
      customNames.tc = linkedSheetConfig.sheetNameTypesCutt.trim();
    }

    if (Object.keys(customNames).length > 0) {
      url.searchParams.set('sn', JSON.stringify(customNames));
    }
  }

  return url.toString();
}

export function parseMobileSaisieParams(
  search: string,
  hash: string = ''
): ParsedMobileSaisieParams {
  const searchParams = new URLSearchParams(search || '');
  const cleanHash = (hash || '').replace(/^#/, '');
  const hashParams = new URLSearchParams(cleanHash);

  const getParam = (key: string) =>
    (searchParams.get(key) || hashParams.get(key) || '').trim();

  const modeParam = getParam('mode').toLowerCase();
  const opParam = getParam('op') as OperationType;
  const kioskParam = getParam('kiosk') === '1';

  const initialOperation = VALID_OPERATIONS.includes(opParam) ? opParam : undefined;
  const isSaisieMode = modeParam === 'saisie' || Boolean(initialOperation) || kioskParam;

  const sidParam = getParam('sid');
  const widParam = getParam('wid');
  const whParam = getParam('wh');

  let sheetConfigFromUrl: LinkedSheetConfig | undefined;
  if (sidParam && isValidSpreadsheetId(sidParam)) {
    let parsedCustom: Record<string, string> = {};
    const snParam = getParam('sn');
    if (snParam) {
      try {
        const candidate = JSON.parse(snParam);
        if (candidate && typeof candidate === 'object') {
          parsedCustom = candidate;
        }
      } catch {
        parsedCustom = {};
      }
    }

    const safeName = (key: string, fallback: string) => {
      const val = typeof parsedCustom[key] === 'string' ? parsedCustom[key].trim() : '';
      return val && val.length <= 60 ? val : fallback;
    };

    let validWebhook: string | undefined;
    if (widParam && isValidAppsScriptId(widParam)) {
      validWebhook = `https://script.google.com/macros/s/${widParam}/exec`;
    } else if (whParam && isValidAppsScriptUrl(whParam)) {
      validWebhook = whParam;
    }

    sheetConfigFromUrl = {
      spreadsheetId: sidParam,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${sidParam}/edit`,
      webhookUrl: validWebhook,
      sheetNameCutting: safeName('c', DEFAULT_SHEET_NAMES.cutting),
      sheetNameTapring: safeName('t', DEFAULT_SHEET_NAMES.tapring),
      sheetNameShrinking: safeName('s', DEFAULT_SHEET_NAMES.shrinking),
      sheetNameParams: safeName('p', DEFAULT_SHEET_NAMES.params),
      sheetNameOperateurs: safeName('o', DEFAULT_SHEET_NAMES.operateurs),
      sheetNameTypesCutt: safeName('tc', DEFAULT_SHEET_NAMES.typesCutt),
      autoSyncEnabled: true,
      isConnected: true,
    };
  }

  return {
    isSaisieMode,
    initialOperation,
    isKioskMode: kioskParam,
    sheetConfigFromUrl,
  };
}

import {
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  ShrinkingShiftSummary,
  DashboardFilters,
  KPIStats,
  LinkedSheetConfig,
  OperateurRecord,
  TypeCuttRecord,
} from '../types/production';

export const STORAGE_KEYS = {
  PARAMETRES: 'prod_app_parametres_v2_inches',
  CUTTING: 'prod_app_cutting_v2_inches',
  TAPRING: 'prod_app_tapring_v2_inches',
  SHRINKING: 'prod_app_shrinking_v1_inches',
  OPERATEURS: 'prod_app_operateurs_v2',
  OPERATEURS_DETAILED: 'prod_app_operateurs_detailed_v2',
  TYPES_CUTT: 'prod_app_types_cutt_v2',
  TYPES_CUTT_DETAILED: 'prod_app_types_cutt_detailed_v2',
  SHRINKING_LENGTHS: 'prod_app_shrinking_lengths_v1',
};

export const MAX_WORK_HOURS = 7.25;

export function formatOperationLabel(operation: string): string {
  return operation === 'Tapring' ? 'Tappring' : operation;
}

export function sanitizeWorkTime(raw: any): number {
  const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'));
  if (isNaN(num) || num <= 0) return MAX_WORK_HOURS;
  return Math.min(MAX_WORK_HOURS, parseFloat(num.toFixed(2)));
}

export function sanitizeDefectKg(raw: any): number {
  const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'));
  if (isNaN(num) || num < 0) return 0;
  return roundWeightKg(num);
}

export function calculateProductivityWithTime(
  quantite: number,
  productionRef: number,
  tempsTravail: number
): number {
  if (!productionRef || productionRef <= 0 || !tempsTravail || tempsTravail <= 0) return 0;
  const clampedTime = Math.min(MAX_WORK_HOURS, tempsTravail);
  return ((quantite * MAX_WORK_HOURS) / (productionRef * clampedTime)) * 100;
}

export function roundWeightKg(val: number): number {
  if (isNaN(val)) return 0;
  return parseFloat(val.toFixed(5));
}

export function formatWeightKg(val: number, minDecimals = 2): string {
  const num = Number(val);
  if (isNaN(num)) return (0).toFixed(minDecimals);
  const rounded = parseFloat(num.toFixed(5));
  const str = String(rounded);
  const dotIdx = str.indexOf('.');
  const decCount = dotIdx === -1 ? 0 : str.length - dotIdx - 1;
  return decCount < minDecimals ? rounded.toFixed(minDecimals) : str;
}

export function isLegacyCuttType(t: string): boolean {
  const norm = String(t || '').trim().toLowerCase();
  return (
    norm === 'droit standard' ||
    norm === 'biseaute' ||
    norm === 'biseauté' ||
    norm === 'arrondi / conique' ||
    norm === 'arrondi' ||
    norm === 'double coupe'
  );
}

// Calibres en POUCES demandés : 1/4", 3/8", 1/2", 5/8" avec poids unitaire FIXE en Kg/unité
export const DEFAULT_PARAMETRES: SizeParameter[] = [
  {
    id: 'param-1-4',
    size: '1/4"',
    poidsUnitaire: 0.00045, // en kilogrammes (Kg/unité)
    productionRefCutting: 18000,
    productionRefTapring: 14000,
    productionRefShrinking: 14000,
    typesCuttAllow: ['Coupe tube', 'Cutting Saw'],
    diametreMm: 6.35,
    equivalentMm: '6.35 mm',
    colorTheme: 'red',
    description: 'Diamètre 1/4 pouce (6.35 mm) - Standard fin',
  },
  {
    id: 'param-3-8',
    size: '3/8"',
    poidsUnitaire: 0.00085, // en kilogrammes (Kg/unité)
    productionRefCutting: 15000,
    productionRefTapring: 12000,
    productionRefShrinking: 12000,
    typesCuttAllow: ['Coupe tube', 'Cutting Saw'],
    diametreMm: 9.53,
    equivalentMm: '9.53 mm',
    colorTheme: 'emerald',
    description: 'Diamètre 3/8 pouce (9.53 mm) - Intermédiaire',
  },
  {
    id: 'param-1-2',
    size: '1/2"',
    poidsUnitaire: 0.00145, // en kilogrammes (Kg/unité)
    productionRefCutting: 12000,
    productionRefTapring: 10000,
    productionRefShrinking: 10000,
    typesCuttAllow: ['Coupe tube', 'Cutting Saw'],
    diametreMm: 12.7,
    equivalentMm: '12.70 mm',
    colorTheme: 'yellow',
    description: 'Diamètre 1/2 pouce (12.70 mm) - Fort calibre',
  },
  {
    id: 'param-5-8',
    size: '5/8"',
    poidsUnitaire: 0.00225, // en kilogrammes (Kg/unité)
    productionRefCutting: 9500,
    productionRefTapring: 8000,
    productionRefShrinking: 8000,
    typesCuttAllow: ['Coupe tube', 'Cutting Saw'],
    diametreMm: 15.88,
    equivalentMm: '15.88 mm',
    colorTheme: 'purple',
    description: 'Diamètre 5/8 pouce (15.88 mm) - Section lourde',
  },
];

// Uniquement les 2 types officiels de coupe de l'atelier : "Coupe tube" et "Cutting Saw"
export const DEFAULT_CUTT_TYPES_DETAILED: TypeCuttRecord[] = [
  {
    id: 'cutt-type-1',
    nom: 'Coupe tube',
    description: 'Coupe tube standard atelier',
    calibresCompatibles: '1/4", 3/8", 1/2", 5/8"',
    statut: 'Actif',
  },
  {
    id: 'cutt-type-2',
    nom: 'Cutting Saw',
    description: 'Scie de découpe haute précision (Cutting Saw)',
    calibresCompatibles: '1/4", 3/8", 1/2", 5/8"',
    statut: 'Actif',
  },
];

export const DEFAULT_CUTT_TYPES = ['Coupe tube', 'Cutting Saw'];

export const DEFAULT_OPERATEURS_DETAILED: OperateurRecord[] = [
  {
    id: 'op-1',
    nom: 'Rostom SEKOUTTI',
    matricule: 'OP-01',
    poste: 'Opérateur Production',
    statut: 'Actif',
  },
];

export const DEFAULT_OPERATEURS = ['Rostom SEKOUTTI'];

export const FAKE_MOCK_NAMES = [
  'mohamed alami',
  'rachid tazi',
  'yassine berrada',
  'khadija mansouri',
  'fatima zahra',
  'karim benjelloun',
];

export function isFakeMockOperator(name: string): boolean {
  const norm = String(name || '').trim().toLowerCase();
  return FAKE_MOCK_NAMES.includes(norm);
}

// Les tables de production sont vides par défaut afin de respecter Google Sheets comme source de vérité unique
export const INITIAL_CUTTING_RECORDS: ProductionCuttingRecord[] = [];
export const INITIAL_TAPRING_RECORDS: ProductionTapringRecord[] = [];
export const INITIAL_SHRINKING_RECORDS: ProductionShrinkingRecord[] = [];

// Helper to safely access localStorage
export function getStorageItem<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (e) {
    console.error(`Error reading key ${key} from storage:`, e);
    return defaultValue;
  }
}

export function setStorageItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Error writing key ${key} to storage:`, e);
  }
}

// Helper to normalize caliber sizes cleanly (e.g. '1/4', '1/4"', '0.25' -> '1/4"')
export function normalizeSize(raw: string): string {
  const str = String(raw || '').trim().replace(/^["']+|["']+$/g, '');
  if (str.includes('1/4') || str === '0.25') return '1/4"';
  if (str.includes('3/8') || str === '0.375') return '3/8"';
  if (str.includes('1/2') || str === '0.5') return '1/2"';
  if (str.includes('5/8') || str === '0.625') return '5/8"';
  if (str.includes('3/4') || str === '0.75') return '3/4"';
  return str.endsWith('"') ? str : `${str}"`;
}

// Garantit que les 4 calibres de base (1/4", 3/8", 1/2", 5/8") sont TOUJOURS présents, ordonnés et sans doublons
export function ensureStandardParametres(params?: SizeParameter[]): SizeParameter[] {
  const map = new Map<string, SizeParameter>();

  // 1. Démarrer avec les 4 calibres par défaut
  DEFAULT_PARAMETRES.forEach((dp) => {
    map.set(dp.size, { ...dp });
  });

  // 2. Fusionner avec les paramètres reçus (en conservant les modifications de poids ou ref)
  if (Array.isArray(params)) {
    params.forEach((p) => {
      if (!p || !p.size) return;
      const norm = normalizeSize(p.size);
      const existing = map.get(norm);
      if (existing) {
        const cleanTypes = Array.isArray(p.typesCuttAllow)
          ? p.typesCuttAllow.filter((t: string) => !isLegacyCuttType(t))
          : [];
        const typesCuttAllow = cleanTypes.length > 0 ? cleanTypes : ['Coupe tube', 'Cutting Saw'];

        map.set(norm, {
          ...existing,
          ...p,
          size: norm,
          typesCuttAllow,
          poidsUnitaire: typeof p.poidsUnitaire === 'number' && p.poidsUnitaire > 0 ? roundWeightKg(p.poidsUnitaire) : existing.poidsUnitaire,
          productionRefCutting: typeof p.productionRefCutting === 'number' && p.productionRefCutting > 0 ? p.productionRefCutting : existing.productionRefCutting,
          productionRefTapring: typeof p.productionRefTapring === 'number' && p.productionRefTapring > 0 ? p.productionRefTapring : existing.productionRefTapring,
          productionRefShrinking:
            typeof p.productionRefShrinking === 'number' && p.productionRefShrinking > 0
              ? p.productionRefShrinking
              : existing.productionRefShrinking || existing.productionRefTapring,
          equivalentMm: p.equivalentMm || existing.equivalentMm,
        });
      } else {
        const cleanTypes = Array.isArray(p.typesCuttAllow)
          ? p.typesCuttAllow.filter((t: string) => !isLegacyCuttType(t))
          : [];
        map.set(norm, {
          ...p,
          size: norm,
          productionRefShrinking:
            typeof p.productionRefShrinking === 'number' && p.productionRefShrinking > 0
              ? p.productionRefShrinking
              : p.productionRefTapring || 10000,
          typesCuttAllow: cleanTypes.length > 0 ? cleanTypes : ['Coupe tube', 'Cutting Saw'],
          id: p.id || `param-${norm.replace(/[^a-zA-Z0-9]/g, '')}`,
        });
      }
    });
  }

  // 3. Ordonnancement strict : 1/4", 3/8", 1/2", 5/8", puis calibres personnalisés
  const standardOrder = ['1/4"', '3/8"', '1/2"', '5/8"'];
  const result: SizeParameter[] = [];
  standardOrder.forEach((sz) => {
    const found = map.get(sz);
    if (found) {
      result.push(found);
      map.delete(sz);
    }
  });
  map.forEach((item) => {
    result.push(item);
  });

  return result;
}

// Paramètres de production (avec auto-guérison immédiate et déduplication des calibres)
export function getParametres(): SizeParameter[] {
  const stored = getStorageItem<SizeParameter[]>(STORAGE_KEYS.PARAMETRES, DEFAULT_PARAMETRES);
  const validated = ensureStandardParametres(Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_PARAMETRES);

  // Auto-guérison dans le localStorage en cas de corruption ou doublons passés
  if (
    !Array.isArray(stored) ||
    stored.length !== validated.length ||
    stored.some((s, idx) => s.size !== validated[idx]?.size || s.poidsUnitaire !== validated[idx]?.poidsUnitaire)
  ) {
    setStorageItem(STORAGE_KEYS.PARAMETRES, validated);
  }
  return validated;
}

export function saveParametres(params: SizeParameter[]): void {
  const validated = ensureStandardParametres(params);
  setStorageItem(STORAGE_KEYS.PARAMETRES, validated);
}

export function resetParametres(): SizeParameter[] {
  setStorageItem(STORAGE_KEYS.PARAMETRES, DEFAULT_PARAMETRES);
  return DEFAULT_PARAMETRES;
}

export function getOperateursDetailed(): OperateurRecord[] {
  const hasKey = typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.OPERATEURS_DETAILED) !== null;
  const linkedCfg = typeof window !== 'undefined' ? getLinkedSheetConfig() : null;
  const isSheetConnected = Boolean(linkedCfg?.isConnected);

  const stored = getStorageItem<OperateurRecord[]>(STORAGE_KEYS.OPERATEURS_DETAILED, DEFAULT_OPERATEURS_DETAILED);
  const clean = Array.isArray(stored)
    ? stored.filter((o) => o && o.nom && !isFakeMockOperator(o.nom) && !isCombinedOperatorTeam(o.nom))
    : [];
  if (clean.length === 0) {
    if (hasKey && isSheetConnected) {
      return [];
    }
    setStorageItem(STORAGE_KEYS.OPERATEURS_DETAILED, DEFAULT_OPERATEURS_DETAILED);
    setStorageItem(STORAGE_KEYS.OPERATEURS, DEFAULT_OPERATEURS);
    return DEFAULT_OPERATEURS_DETAILED;
  }
  if (clean.length !== stored.length) {
    setStorageItem(STORAGE_KEYS.OPERATEURS_DETAILED, clean);
    setStorageItem(STORAGE_KEYS.OPERATEURS, clean.filter((o) => o.statut !== 'Inactif').map((o) => o.nom));
  }
  return clean;
}

export function saveOperateursDetailed(ops: OperateurRecord[]): void {
  const clean = (Array.isArray(ops) ? ops : []).filter(
    (o) => o && o.nom && !isFakeMockOperator(o.nom) && !isCombinedOperatorTeam(o.nom)
  );
  setStorageItem(STORAGE_KEYS.OPERATEURS_DETAILED, clean);
  setStorageItem(STORAGE_KEYS.OPERATEURS, clean.filter((o) => o.statut !== 'Inactif').map((o) => o.nom));
}

export function getOperateurs(): string[] {
  const detailed = getOperateursDetailed();
  if (detailed && detailed.length > 0) {
    return detailed.filter((o) => o.statut !== 'Inactif').map((o) => o.nom);
  }
  return getStorageItem<string[]>(STORAGE_KEYS.OPERATEURS, DEFAULT_OPERATEURS).filter(
    (nom) => !isCombinedOperatorTeam(nom)
  );
}

export function addOperateur(
  name: string,
  matricule?: string,
  poste?: string,
  statut: 'Actif' | 'Inactif' = 'Actif'
): string[] {
  const trimmed = name.trim();
  if (!trimmed || isCombinedOperatorTeam(trimmed)) return getOperateurs();

  const detailed = getOperateursDetailed();
  const existingIdx = detailed.findIndex((o) => o.nom.toLowerCase() === trimmed.toLowerCase());

  let updatedDetailed: OperateurRecord[];
  if (existingIdx !== -1) {
    updatedDetailed = [...detailed];
    updatedDetailed[existingIdx] = {
      ...updatedDetailed[existingIdx],
      statut,
      matricule: matricule || updatedDetailed[existingIdx].matricule,
      poste: poste || updatedDetailed[existingIdx].poste,
    };
  } else {
    const newOp: OperateurRecord = {
      id: `op-${Date.now()}`,
      nom: trimmed,
      matricule: matricule || `OP-${detailed.length + 101}`,
      poste: poste || 'Opérateur Production',
      statut,
    };
    updatedDetailed = [...detailed, newOp];
  }

  saveOperateursDetailed(updatedDetailed);
  return updatedDetailed.filter((o) => o.statut !== 'Inactif').map((o) => o.nom);
}

export function updateOperateurStatut(
  idOrNom: string,
  statut: 'Actif' | 'Inactif'
): OperateurRecord[] {
  const target = String(idOrNom || '').trim();
  const detailed = getOperateursDetailed();
  if (!target) return detailed;

  const updated = detailed.map((o) =>
    o.id === target || o.nom.toLowerCase() === target.toLowerCase()
      ? { ...o, statut }
      : o
  );
  saveOperateursDetailed(updated);
  return updated;
}

export function deleteOperateur(idOrNom: string): OperateurRecord[] {
  const detailed = getOperateursDetailed();
  const updated = detailed.filter((o) => o.id !== idOrNom && o.nom !== idOrNom);
  saveOperateursDetailed(updated);
  return updated;
}

// ==========================================
// GESTION DES TYPES DE COUPE (Cutting Types)
// ==========================================
export function getCuttTypesDetailed(): TypeCuttRecord[] {
  const hasKey = typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.TYPES_CUTT_DETAILED) !== null;
  const linkedCfg = typeof window !== 'undefined' ? getLinkedSheetConfig() : null;
  const isSheetConnected = Boolean(linkedCfg?.isConnected);

  const stored = getStorageItem<TypeCuttRecord[]>(STORAGE_KEYS.TYPES_CUTT_DETAILED, DEFAULT_CUTT_TYPES_DETAILED);
  if (!Array.isArray(stored) || stored.length === 0) {
    if (hasKey && isSheetConnected) {
      return [];
    }
    setStorageItem(STORAGE_KEYS.TYPES_CUTT_DETAILED, DEFAULT_CUTT_TYPES_DETAILED);
    setStorageItem(STORAGE_KEYS.TYPES_CUTT, DEFAULT_CUTT_TYPES);
    return DEFAULT_CUTT_TYPES_DETAILED;
  }

  // Filtrer les anciens types obsolètes (Droit Standard, Biseauté, Arrondi, Double coupe)
  const cleaned = stored.filter((t) => t && t.nom && !isLegacyCuttType(t.nom));

  // Garantir la présence des deux types requis hors mode feuille liée synchronisée
  if (!isSheetConnected) {
    DEFAULT_CUTT_TYPES_DETAILED.forEach((std) => {
      if (!cleaned.some((t) => t.nom.toLowerCase() === std.nom.toLowerCase())) {
        cleaned.push(std);
      }
    });
  }

  if (cleaned.length !== stored.length) {
    setStorageItem(STORAGE_KEYS.TYPES_CUTT_DETAILED, cleaned);
    setStorageItem(STORAGE_KEYS.TYPES_CUTT, cleaned.filter((t) => t.statut !== 'Inactif').map((t) => t.nom));
  }
  return cleaned;
}

export function saveCuttTypesDetailed(types: TypeCuttRecord[], preserveExactFromSheet = false): void {
  const cleaned = types.filter((t) => t && t.nom && !isLegacyCuttType(t.nom));
  if (!preserveExactFromSheet) {
    DEFAULT_CUTT_TYPES_DETAILED.forEach((std) => {
      if (!cleaned.some((t) => t.nom.toLowerCase() === std.nom.toLowerCase())) {
        cleaned.push(std);
      }
    });
  }
  setStorageItem(STORAGE_KEYS.TYPES_CUTT_DETAILED, cleaned);
  setStorageItem(STORAGE_KEYS.TYPES_CUTT, cleaned.filter((t) => t.statut !== 'Inactif').map((t) => t.nom));
}

export function getCuttTypes(): string[] {
  const detailed = getCuttTypesDetailed();
  if (detailed && detailed.length > 0) {
    return detailed.filter((t) => t.statut !== 'Inactif').map((t) => t.nom);
  }
  return DEFAULT_CUTT_TYPES;
}

export function addCuttType(name: string, description?: string, calibres?: string): string[] {
  const trimmed = name.trim();
  if (!trimmed) return getCuttTypes();

  const detailed = getCuttTypesDetailed();
  const existingIdx = detailed.findIndex((t) => t.nom.toLowerCase() === trimmed.toLowerCase());

  let updatedDetailed: TypeCuttRecord[];
  if (existingIdx !== -1) {
    updatedDetailed = [...detailed];
    updatedDetailed[existingIdx] = {
      ...updatedDetailed[existingIdx],
      statut: 'Actif',
      description: description || updatedDetailed[existingIdx].description,
      calibresCompatibles: calibres || updatedDetailed[existingIdx].calibresCompatibles,
    };
  } else {
    const newType: TypeCuttRecord = {
      id: `cutt-type-${Date.now()}`,
      nom: trimmed,
      description: description || 'Type de coupe configuré',
      calibresCompatibles: calibres || '1/4", 3/8", 1/2", 5/8"',
      statut: 'Actif',
    };
    updatedDetailed = [...detailed, newType];
  }

  saveCuttTypesDetailed(updatedDetailed);
  return updatedDetailed.filter((t) => t.statut !== 'Inactif').map((t) => t.nom);
}

export function deleteCuttType(idOrNom: string): TypeCuttRecord[] {
  const detailed = getCuttTypesDetailed();
  const updated = detailed.filter((t) => t.id !== idOrNom && t.nom !== idOrNom);
  saveCuttTypesDetailed(updated);
  return updated;
}


// Cutting
export function getCuttingRecords(): ProductionCuttingRecord[] {
  const records = getStorageItem<ProductionCuttingRecord[]>(
    STORAGE_KEYS.CUTTING,
    []
  );
  if (!Array.isArray(records)) return [];
  // Purger automatiquement les anciens faux enregistrements de test (Mohamed Alami, etc.)
  const clean = records
    .filter((r) => r && r.nomOperateur && !isFakeMockOperator(r.nomOperateur))
    .map((r) => ({
      ...r,
      tempsTravail: sanitizeWorkTime(r.tempsTravail),
      defectKg: sanitizeDefectKg(r.defectKg),
    }));
  if (clean.length !== records.length) {
    setStorageItem(STORAGE_KEYS.CUTTING, clean);
  }
  return clean;
}

export function resetProductionRecords(): {
  cutting: ProductionCuttingRecord[];
  tapring: ProductionTapringRecord[];
  shrinking: ProductionShrinkingRecord[];
} {
  setStorageItem(STORAGE_KEYS.CUTTING, []);
  setStorageItem(STORAGE_KEYS.TAPRING, []);
  setStorageItem(STORAGE_KEYS.SHRINKING, []);
  return {
    cutting: [],
    tapring: [],
    shrinking: [],
  };
}

export function addCuttingRecord(record: Omit<ProductionCuttingRecord, 'id' | 'createdAt'>): ProductionCuttingRecord {
  const current = getCuttingRecords();
  let maxId = 0;
  for (const r of current) {
    if (r && r.id) {
      const num = parseInt(String(r.id).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(num) && num > maxId) {
        maxId = num;
      }
    }
  }
  const nextId = maxId > 0 ? maxId + 1 : current.length + 1;

  const newRecord: ProductionCuttingRecord = {
    ...record,
    tempsTravail: sanitizeWorkTime(record.tempsTravail),
    defectKg: sanitizeDefectKg(record.defectKg),
    id: String(nextId),
    createdAt: new Date().toISOString(),
  };
  const updated = [newRecord, ...current];
  setStorageItem(STORAGE_KEYS.CUTTING, updated);
  return newRecord;
}

export function deleteCuttingRecord(id: string): void {
  const current = getCuttingRecords();
  const updated = current.filter((r) => r.id !== id);
  setStorageItem(STORAGE_KEYS.CUTTING, updated);
}

// Tapring
export function getTapringRecords(): ProductionTapringRecord[] {
  const records = getStorageItem<ProductionTapringRecord[]>(
    STORAGE_KEYS.TAPRING,
    []
  );
  if (!Array.isArray(records)) return [];
  // Purger automatiquement les anciens faux enregistrements de test
  const clean = records
    .filter((r) => r && r.nomOperateur && !isFakeMockOperator(r.nomOperateur))
    .map((r) => ({
      ...r,
      tempsTravail: sanitizeWorkTime(r.tempsTravail),
      defectKg: sanitizeDefectKg(r.defectKg),
    }));
  if (clean.length !== records.length) {
    setStorageItem(STORAGE_KEYS.TAPRING, clean);
  }
  return clean;
}

export function addTapringRecord(record: Omit<ProductionTapringRecord, 'id' | 'createdAt'>): ProductionTapringRecord {
  const current = getTapringRecords();
  let maxId = 0;
  for (const r of current) {
    if (r && r.id) {
      const num = parseInt(String(r.id).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(num) && num > maxId) {
        maxId = num;
      }
    }
  }
  const nextId = maxId > 0 ? maxId + 1 : current.length + 1;

  const newRecord: ProductionTapringRecord = {
    ...record,
    tempsTravail: sanitizeWorkTime(record.tempsTravail),
    defectKg: sanitizeDefectKg(record.defectKg),
    id: String(nextId),
    createdAt: new Date().toISOString(),
  };
  const updated = [newRecord, ...current];
  setStorageItem(STORAGE_KEYS.TAPRING, updated);
  return newRecord;
}

export function deleteTapringRecord(id: string): void {
  const current = getTapringRecords();
  const updated = current.filter((r) => r.id !== id);
  setStorageItem(STORAGE_KEYS.TAPRING, updated);
}

// Shrinking
export const DEFAULT_SHRINKING_LENGTHS: number[] = [2.5, 3, 3.5, 4, 5, 7, 10];
export const MAX_SHRINKING_OPERATEURS = 4;

export function parseShrinkingOperateurs(raw: string): string[] {
  const str = String(raw || '').trim();
  if (!str) return [];
  const parts = str
    .split(/\s*(?:\/|\+|,|;|\||&)\s*/g)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const p of parts) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(p);
    }
  }
  return result.slice(0, MAX_SHRINKING_OPERATEURS);
}

export function formatShrinkingOperateurs(ops: string[]): string {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of ops) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      clean.push(trimmed);
    }
  }
  return clean.slice(0, MAX_SHRINKING_OPERATEURS).join(' / ');
}

export function isCombinedOperatorTeam(name: string): boolean {
  return parseShrinkingOperateurs(name).length > 1;
}

export function countOperateursInRecord(raw?: string): number {
  const str = String(raw || '').trim();
  if (!str) return 0;
  const parts = str
    .split(/\s*(?:\/|\+|,|;|\||&)\s*/g)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  for (const p of parts) {
    seen.add(p.toLowerCase());
  }
  return seen.size;
}

export function sanitizeLongueurMetre(raw: any): number {
  const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'));
  if (isNaN(num) || num < 0) return 0;
  return parseFloat(num.toFixed(2));
}

export function getShrinkingLengths(): number[] {
  const hasKey =
    typeof window !== 'undefined' &&
    localStorage.getItem(STORAGE_KEYS.SHRINKING_LENGTHS) !== null;
  if (!hasKey) {
    setStorageItem(STORAGE_KEYS.SHRINKING_LENGTHS, DEFAULT_SHRINKING_LENGTHS);
    return [...DEFAULT_SHRINKING_LENGTHS];
  }
  const stored = getStorageItem<unknown>(
    STORAGE_KEYS.SHRINKING_LENGTHS,
    DEFAULT_SHRINKING_LENGTHS
  );
  if (!Array.isArray(stored) || stored.length === 0) {
    return [...DEFAULT_SHRINKING_LENGTHS];
  }
  const cleaned = Array.from(
    new Set(
      stored
        .map((v) => sanitizeLongueurMetre(v))
        .filter((v) => v > 0)
    )
  ).sort((a, b) => a - b);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_SHRINKING_LENGTHS];
}

export function saveShrinkingLengths(lengths: number[]): number[] {
  const cleaned = Array.from(
    new Set(
      lengths
        .map((v) => sanitizeLongueurMetre(v))
        .filter((v) => v > 0)
    )
  ).sort((a, b) => a - b);
  const finalList = cleaned.length > 0 ? cleaned : [...DEFAULT_SHRINKING_LENGTHS];
  setStorageItem(STORAGE_KEYS.SHRINKING_LENGTHS, finalList);
  return finalList;
}

export function addShrinkingLength(rawLength: number | string): number[] {
  const parsed = sanitizeLongueurMetre(rawLength);
  const current = getShrinkingLengths();
  if (parsed <= 0) return current;
  if (!current.includes(parsed)) {
    return saveShrinkingLengths([...current, parsed]);
  }
  return current;
}

export function deleteShrinkingLength(lengthVal: number): number[] {
  const current = getShrinkingLengths();
  const filtered = current.filter((v) => v !== lengthVal);
  if (filtered.length === 0) return current;
  return saveShrinkingLengths(filtered);
}

export function sanitizeShrinkingDefect(raw: any): number {
  const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'));
  if (isNaN(num) || num < 0) return 0;
  return parseFloat(num.toFixed(2));
}

export function getShrinkingRecords(): ProductionShrinkingRecord[] {
  const records = getStorageItem<ProductionShrinkingRecord[]>(
    STORAGE_KEYS.SHRINKING,
    []
  );
  if (!Array.isArray(records)) return [];
  const clean = records
    .filter((r) => {
      if (!r || !r.nomOperateur) return false;
      const ops = parseShrinkingOperateurs(r.nomOperateur);
      if (ops.length === 0) return !isFakeMockOperator(r.nomOperateur);
      return !ops.some((op) => isFakeMockOperator(op));
    })
    .map((r) => {
      const ops = parseShrinkingOperateurs(r.nomOperateur);
      return {
        ...r,
        nomOperateur: ops.length > 0 ? formatShrinkingOperateurs(ops) : String(r.nomOperateur || '').trim(),
        lotWelding: String(r.lotWelding || '').trim(),
        longueurMetre: sanitizeLongueurMetre(r.longueurMetre),
        tempsTravail: sanitizeWorkTime(r.tempsTravail),
        defect: sanitizeShrinkingDefect(r.defect),
      };
    });
  if (clean.length !== records.length) {
    setStorageItem(STORAGE_KEYS.SHRINKING, clean);
  }
  return clean;
}

export function addShrinkingRecord(
  record: Omit<ProductionShrinkingRecord, 'id' | 'createdAt'>
): ProductionShrinkingRecord {
  const current = getShrinkingRecords();
  let maxId = 0;
  for (const r of current) {
    if (r && r.id) {
      const num = parseInt(String(r.id).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(num) && num > maxId) {
        maxId = num;
      }
    }
  }
  const nextId = maxId > 0 ? maxId + 1 : current.length + 1;
  const ops = parseShrinkingOperateurs(record.nomOperateur);

  const newRecord: ProductionShrinkingRecord = {
    ...record,
    nomOperateur: ops.length > 0 ? formatShrinkingOperateurs(ops) : String(record.nomOperateur || '').trim(),
    lotWelding: String(record.lotWelding || '').trim(),
    longueurMetre: sanitizeLongueurMetre(record.longueurMetre),
    tempsTravail: sanitizeWorkTime(record.tempsTravail),
    defect: sanitizeShrinkingDefect(record.defect),
    id: String(nextId),
    createdAt: new Date().toISOString(),
  };
  const updated = [newRecord, ...current];
  setStorageItem(STORAGE_KEYS.SHRINKING, updated);
  return newRecord;
}

export function deleteShrinkingRecord(id: string): void {
  const current = getShrinkingRecords();
  const updated = current.filter((r) => r.id !== id);
  setStorageItem(STORAGE_KEYS.SHRINKING, updated);
}

// Clear all data or reset to default
export function resetAllDataToDefault(): void {
  setStorageItem(STORAGE_KEYS.PARAMETRES, DEFAULT_PARAMETRES);
  setStorageItem(STORAGE_KEYS.CUTTING, INITIAL_CUTTING_RECORDS);
  setStorageItem(STORAGE_KEYS.TAPRING, INITIAL_TAPRING_RECORDS);
  setStorageItem(STORAGE_KEYS.SHRINKING, INITIAL_SHRINKING_RECORDS);
  setStorageItem(STORAGE_KEYS.OPERATEURS, DEFAULT_OPERATEURS);
}

// Color and design theme for each size
export function getSizeColorTheme(size: string): {
  bgLight: string;
  textDark: string;
  border: string;
  pillBg: string;
  barColor: string;
  accentHex: string;
  badgeClass: string;
} {
  const clean = size.replace(/\s+/g, '');
  if (clean.includes('1/4')) {
    return {
      bgLight: 'bg-red-950/40',
      textDark: 'text-red-200',
      border: 'border-red-500/40',
      pillBg: 'bg-red-500/15 text-red-300 border-red-500/40',
      barColor: 'bg-red-500',
      accentHex: '#ef4444',
      badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40 ring-1 ring-red-500/20',
    };
  }
  if (clean.includes('3/8')) {
    return {
      bgLight: 'bg-emerald-950/40',
      textDark: 'text-emerald-200',
      border: 'border-emerald-500/40',
      pillBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      barColor: 'bg-emerald-500',
      accentHex: '#10b981',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 ring-1 ring-emerald-500/20',
    };
  }
  if (clean.includes('1/2')) {
    return {
      bgLight: 'bg-yellow-950/35',
      textDark: 'text-yellow-200',
      border: 'border-yellow-500/45',
      pillBg: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/45',
      barColor: 'bg-yellow-400',
      accentHex: '#eab308',
      badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/45 ring-1 ring-yellow-500/20',
    };
  }
  if (clean.includes('5/8')) {
    return {
      bgLight: 'bg-purple-950/40',
      textDark: 'text-purple-200',
      border: 'border-purple-500/40',
      pillBg: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
      barColor: 'bg-purple-500',
      accentHex: '#a855f7',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40 ring-1 ring-purple-500/20',
    };
  }
  // Default fallback (Indigo/Slate)
  return {
    bgLight: 'bg-indigo-950/40',
    textDark: 'text-indigo-200',
    border: 'border-indigo-500/40',
    pillBg: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
    barColor: 'bg-indigo-500',
    accentHex: '#6366f1',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40 ring-1 ring-indigo-500/20',
  };
}

// Regroupe la production Shrinking par (Date, Shift, Opérateur) quel que soit le Lot welding, Size ou Longueur
// Quantité_shift = somme des quantités du shift
// Productivité = (Quantité_shift * 7.25 / (Quantité_Réf * Heure travail)) * 100
export function aggregateShrinkingByShift(
  records: ProductionShrinkingRecord[]
): ShrinkingShiftSummary[] {
  const groups = new Map<
    string,
    {
      date: string;
      shift: string;
      nomOperateur: string;
      records: ProductionShrinkingRecord[];
    }
  >();

  records.forEach((r) => {
    const normDate = String(r.date || '').trim();
    const normShift = String(r.shift || 'Matin').trim() || 'Matin';
    const ops = parseShrinkingOperateurs(r.nomOperateur);
    const displayOp = ops.length > 0 ? formatShrinkingOperateurs(ops) : String(r.nomOperateur || '').trim() || 'Opérateur';
    const normOpKey =
      ops.length > 0
        ? [...ops].map((o) => o.toLowerCase()).sort().join('|')
        : displayOp.toLowerCase();
    const key = `${normDate}__${normShift.toLowerCase()}__${normOpKey}`;

    const existing = groups.get(key);
    if (existing) {
      existing.records.push(r);
    } else {
      groups.set(key, {
        date: normDate,
        shift: normShift,
        nomOperateur: displayOp,
        records: [r],
      });
    }
  });

  const summaries: ShrinkingShiftSummary[] = [];

  groups.forEach((group, key) => {
    const recs = group.records;
    const quantiteShift = recs.reduce((acc, r) => acc + Math.max(0, Number(r.quantiteShrinking || 0)), 0);
    const longueurTotale = sanitizeLongueurMetre(
      recs.reduce((acc, r) => acc + sanitizeLongueurMetre(r.longueurMetre), 0)
    );
    const defectTotal = sanitizeShrinkingDefect(
      recs.reduce((acc, r) => acc + sanitizeShrinkingDefect(r.defect), 0)
    );

    const hoursList = recs.map((r) => sanitizeWorkTime(r.tempsTravail));
    const heureTravail = Math.min(MAX_WORK_HOURS, Math.max(...hoursList));

    const validRefs = recs
      .map((r) => Number(r.productionRefShrinking) || 0)
      .filter((v) => v > 0);
    const uniqueRefs = Array.from(new Set(validRefs));

    let quantiteRef = 14000;
    if (uniqueRefs.length === 1) {
      quantiteRef = uniqueRefs[0];
    } else if (uniqueRefs.length > 1) {
      const equivShifts = recs.reduce((acc, r) => {
        const ref = Number(r.productionRefShrinking) || 0;
        const q = Math.max(0, Number(r.quantiteShrinking) || 0);
        return ref > 0 ? acc + q / ref : acc;
      }, 0);
      if (equivShifts > 0 && quantiteShift > 0) {
        quantiteRef = Math.max(1, Math.round(quantiteShift / equivShifts));
      } else {
        quantiteRef = Math.round(
          validRefs.reduce((acc, v) => acc + v, 0) / validRefs.length
        );
      }
    }

    const productivite = parseFloat(
      calculateProductivityWithTime(quantiteShift, quantiteRef, heureTravail).toFixed(2)
    );

    const sizes = Array.from(
      new Set(recs.map((r) => String(r.size || '').trim()).filter(Boolean))
    );
    const longueurs = Array.from(
      new Set(
        recs
          .map((r) => sanitizeLongueurMetre(r.longueurMetre))
          .filter((l) => l > 0)
      )
    ).sort((a, b) => a - b);
    const lotWeldings = Array.from(
      new Set(
        recs
          .map((r) => String(r.lotWelding || '').trim())
          .filter((l) => l && l !== '-')
      )
    );
    const notesParts = Array.from(
      new Set(recs.map((r) => String(r.notes || '').trim()).filter(Boolean))
    );

    summaries.push({
      id: `shift-${key}`,
      date: group.date,
      shift: group.shift,
      nomOperateur: group.nomOperateur,
      sizes,
      lotWeldings,
      lotCount: recs.length,
      longueurs,
      longueurTotale,
      quantiteShift,
      quantiteRef,
      heureTravail,
      defectTotal,
      productivite,
      notes: notesParts.length > 0 ? notesParts.join(' | ') : undefined,
    });
  });

  summaries.sort((a, b) => {
    const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateCmp !== 0) return dateCmp;
    return a.nomOperateur.localeCompare(b.nomOperateur);
  });

  return summaries;
}

// KPI Calculation engine
export function calculateKPIs(
  cuttingRecords: ProductionCuttingRecord[],
  tapringRecords: ProductionTapringRecord[],
  filters: DashboardFilters,
  shrinkingRecords: ProductionShrinkingRecord[] = []
): {
  stats: KPIStats;
  filteredCutting: ProductionCuttingRecord[];
  filteredTapring: ProductionTapringRecord[];
  filteredShrinking: ProductionShrinkingRecord[];
  shrinkingShifts: ShrinkingShiftSummary[];
} {
  const dateDebut = filters.dateDebut ? new Date(filters.dateDebut) : null;
  const dateFin = filters.dateFin ? new Date(filters.dateFin + 'T23:59:59') : null;

  const hasSizeFilter = Array.isArray(filters.sizes) && filters.sizes.length > 0;
  const hasLongueurFilter = Array.isArray(filters.longueurs) && filters.longueurs.length > 0;
  const hasOpFilter = Array.isArray(filters.nomOperateurs) && filters.nomOperateurs.length > 0;
  const hasOperationFilter = Array.isArray(filters.operations) && filters.operations.length > 0;

  const getSortedTeamKey = (raw: string): string => {
    const ops = parseShrinkingOperateurs(raw);
    return ops.length > 0
      ? [...ops].map((o) => o.toLowerCase()).sort().join('|')
      : String(raw || '').trim().toLowerCase();
  };

  const matchFilter = (r: { date: string; size: string; nomOperateur: string }) => {
    const rDate = new Date(r.date);
    if (dateDebut && rDate < dateDebut) return false;
    if (dateFin && rDate > dateFin) return false;
    if (hasSizeFilter && !filters.sizes.includes(r.size)) return false;
    if (hasOpFilter) {
      const ops = parseShrinkingOperateurs(r.nomOperateur);
      const rTeamKey = getSortedTeamKey(r.nomOperateur);
      const matches = filters.nomOperateurs.some((selected) => {
        const selectedOps = parseShrinkingOperateurs(selected);
        if (selectedOps.length > 1) {
          return ops.length > 1 && rTeamKey === getSortedTeamKey(selected);
        }
        const selectedLower = String(selected || '').trim().toLowerCase();
        return (
          String(r.nomOperateur || '').trim().toLowerCase() === selectedLower ||
          ops.some((op) => op.toLowerCase() === selectedLower)
        );
      });
      if (!matches) return false;
    }
    return true;
  };

  const filteredCutting =
    !hasLongueurFilter && (!hasOperationFilter || filters.operations.includes('Cutting_12cm'))
      ? cuttingRecords.filter(matchFilter)
      : [];
  const filteredTapring =
    !hasLongueurFilter && (!hasOperationFilter || filters.operations.includes('Tapring'))
      ? tapringRecords.filter(matchFilter)
      : [];
  const filteredShrinking =
    !hasOperationFilter || filters.operations.includes('Shrinking')
      ? shrinkingRecords.filter((r) => {
          if (!matchFilter(r)) return false;
          if (
            hasLongueurFilter &&
            !filters.longueurs!.includes(String(sanitizeLongueurMetre(r.longueurMetre)))
          ) {
            return false;
          }
          return true;
        })
      : [];

  const shrinkingShifts = aggregateShrinkingByShift(filteredShrinking);

  const totalLots = filteredCutting.length + filteredTapring.length + shrinkingShifts.length;

  const totalQuantite =
    filteredCutting.reduce((acc, r) => acc + r.quantiteCutt, 0) +
    filteredTapring.reduce((acc, r) => acc + r.quantiteTap, 0) +
    shrinkingShifts.reduce((acc, s) => acc + s.quantiteShift, 0);

  const totalPoidsKg =
    filteredCutting.reduce((acc, r) => acc + r.poidsShCutt, 0) +
    filteredTapring.reduce((acc, r) => acc + r.poidsShTap, 0);

  const totalDefectKg = roundWeightKg(
    filteredCutting.reduce((acc, r) => acc + sanitizeDefectKg(r.defectKg), 0) +
      filteredTapring.reduce((acc, r) => acc + sanitizeDefectKg(r.defectKg), 0)
  );

  const totalDefectShrinking = sanitizeShrinkingDefect(
    shrinkingShifts.reduce((acc, s) => acc + s.defectTotal, 0)
  );

  // Calcul productivité moyenne pondérée selon la formule ((Quantité * 7.25) / (Réf * Temps_Travail)) * 100
  const totalWeightedNumCutting = filteredCutting.reduce(
    (acc, r) => acc + r.quantiteCutt * MAX_WORK_HOURS,
    0
  );
  const totalWeightedDenomCutting = filteredCutting.reduce(
    (acc, r) => acc + r.productionRefCutt * sanitizeWorkTime(r.tempsTravail),
    0
  );
  const prodMoyenneCutting =
    totalWeightedDenomCutting > 0 ? (totalWeightedNumCutting / totalWeightedDenomCutting) * 100 : 0;

  const totalWeightedNumTapring = filteredTapring.reduce(
    (acc, r) => acc + r.quantiteTap * MAX_WORK_HOURS,
    0
  );
  const totalWeightedDenomTapring = filteredTapring.reduce(
    (acc, r) => acc + r.productionRefTap * sanitizeWorkTime(r.tempsTravail),
    0
  );
  const prodMoyenneTapring =
    totalWeightedDenomTapring > 0 ? (totalWeightedNumTapring / totalWeightedDenomTapring) * 100 : 0;

  // Shrinking calculé par shift (Quantité_shift)
  const totalWeightedNumShrinking = shrinkingShifts.reduce(
    (acc, s) => acc + s.quantiteShift * MAX_WORK_HOURS,
    0
  );
  const totalWeightedDenomShrinking = shrinkingShifts.reduce(
    (acc, s) => acc + s.quantiteRef * s.heureTravail,
    0
  );
  const prodMoyenneShrinking =
    totalWeightedDenomShrinking > 0
      ? (totalWeightedNumShrinking / totalWeightedDenomShrinking) * 100
      : 0;

  const totalWeightedNumGlobal =
    totalWeightedNumCutting + totalWeightedNumTapring + totalWeightedNumShrinking;
  const totalWeightedDenomGlobal =
    totalWeightedDenomCutting + totalWeightedDenomTapring + totalWeightedDenomShrinking;
  const productiviteMoyenne =
    totalWeightedDenomGlobal > 0 ? (totalWeightedNumGlobal / totalWeightedDenomGlobal) * 100 : 0;

  // Taux de succès objectif (>= 100%)
  const lotsAtteints =
    filteredCutting.filter((r) => r.productiviteCutt >= 100).length +
    filteredTapring.filter((r) => r.productiviteTap >= 100).length +
    shrinkingShifts.filter((s) => s.productivite >= 100).length;
  const tauxSuccesObjectif = totalLots > 0 ? (lotsAtteints / totalLots) * 100 : 0;

  // Top opérateur
  const opMap: Record<string, { weightedNum: number; weightedDenom: number; count: number }> = {};
  filteredCutting.forEach((r) => {
    if (!opMap[r.nomOperateur]) opMap[r.nomOperateur] = { weightedNum: 0, weightedDenom: 0, count: 0 };
    opMap[r.nomOperateur].weightedNum += r.quantiteCutt * MAX_WORK_HOURS;
    opMap[r.nomOperateur].weightedDenom += r.productionRefCutt * sanitizeWorkTime(r.tempsTravail);
    opMap[r.nomOperateur].count += 1;
  });
  filteredTapring.forEach((r) => {
    if (!opMap[r.nomOperateur]) opMap[r.nomOperateur] = { weightedNum: 0, weightedDenom: 0, count: 0 };
    opMap[r.nomOperateur].weightedNum += r.quantiteTap * MAX_WORK_HOURS;
    opMap[r.nomOperateur].weightedDenom += r.productionRefTap * sanitizeWorkTime(r.tempsTravail);
    opMap[r.nomOperateur].count += 1;
  });
  shrinkingShifts.forEach((s) => {
    const ops = parseShrinkingOperateurs(s.nomOperateur);
    const targets = ops.length > 0 ? ops : [s.nomOperateur];
    targets.forEach((opName) => {
      if (!opMap[opName]) opMap[opName] = { weightedNum: 0, weightedDenom: 0, count: 0 };
      opMap[opName].weightedNum += s.quantiteShift * MAX_WORK_HOURS;
      opMap[opName].weightedDenom += s.quantiteRef * s.heureTravail;
      opMap[opName].count += 1;
    });
  });

  let topOperateur: KPIStats['topOperateur'] = null;
  let maxProd = -1;
  Object.entries(opMap).forEach(([name, data]) => {
    if (data.weightedDenom > 0) {
      const prod = (data.weightedNum / data.weightedDenom) * 100;
      if (prod > maxProd) {
        maxProd = prod;
        topOperateur = { name, productivite: prod, count: data.count };
      }
    }
  });

  return {
    stats: {
      totalLots,
      totalQuantite,
      totalPoidsKg,
      totalDefectKg,
      totalDefectShrinking,
      productiviteMoyenne,
      tauxSuccesObjectif,
      topOperateur,
      productiviteCutting: prodMoyenneCutting,
      productiviteTapring: prodMoyenneTapring,
      productiviteShrinking: prodMoyenneShrinking,
    },
    filteredCutting,
    filteredTapring,
    filteredShrinking,
    shrinkingShifts,
  };
}

// Google Sheets / CSV Format generator
export function generateCSV(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const content = [
    headers.map(escapeCell).join(';'),
    ...rows.map((row) => row.map(escapeCell).join(';')),
  ].join('\r\n');
  return '\uFEFF' + content; // UTF-8 BOM for Excel and Google Sheets
}

export function downloadCSV(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function copyTableTSVToClipboard(headers: string[], rows: (string | number)[][]): Promise<void> {
  const tsv = [headers.join('\t'), ...rows.map((row) => row.join('\t'))].join('\n');
  return navigator.clipboard.writeText(tsv);
}

// Générateur de classeur multi-onglets (Format XML Spreadsheet 2003)
// 100% compatible Google Drive & Google Sheets : contient directement les 3 tables
// sans nécessiter la moindre autorisation ou connexion OAuth au compte de l'utilisateur !
export function generateMultiSheetWorkbookXML(
  parametres: SizeParameter[],
  cuttingRecords: ProductionCuttingRecord[],
  tapringRecords: ProductionTapringRecord[],
  shrinkingRecords: ProductionShrinkingRecord[] = []
): string {
  const escapeXML = (val: any) => {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  const renderRow = (cells: Array<{ val: any; type?: 'String' | 'Number'; style?: string }>) => {
    const cellsXml = cells
      .map((c) => {
        const type = c.type || (typeof c.val === 'number' ? 'Number' : 'String');
        const styleAttr = c.style ? ` ss:StyleID="${c.style}"` : '';
        return `<Cell${styleAttr}><Data ss:Type="${type}">${escapeXML(c.val)}</Data></Cell>`;
      })
      .join('');
    return `<Row>${cellsXml}</Row>`;
  };

  // Sheet 1: Parametres_Production
  const paramHeaders = [
    'Size (Pouces)',
    'Équivalent Métrique',
    'Poids_Unitaire_Fixe (Kg)',
    'Production_Ref_Cutting (pcs)',
    'Production_Ref_Tapring (pcs)',
    'Production_Ref_Shrinking (pcs)',
    'Types_Coupe_Autorises',
    'Description',
  ];
  const paramRows = [
    renderRow(paramHeaders.map((h) => ({ val: h, style: 'ParamHeader' }))),
    ...parametres.map((p) =>
      renderRow([
        { val: p.size, type: 'String' },
        { val: p.equivalentMm || '', type: 'String' },
        { val: p.poidsUnitaire, type: 'Number', style: 'DecimalStyle' },
        { val: p.productionRefCutting, type: 'Number', style: 'IntegerStyle' },
        { val: p.productionRefTapring, type: 'Number', style: 'IntegerStyle' },
        { val: p.productionRefShrinking || p.productionRefTapring, type: 'Number', style: 'IntegerStyle' },
        { val: p.typesCuttAllow?.join(', ') || 'Standard', type: 'String' },
        { val: p.description || '', type: 'String' },
      ])
    ),
  ].join('');

  // Sheet 2: Production_Cutting
  const cuttHeaders = [
    'ID',
    'Date',
    'Shift',
    'Nom_Operateur',
    'Nb_Operateurs',
    'Size (Pouces)',
    'Type_Cutt',
    'Poids_Un_Kg',
    'Production_Ref_Cutt',
    'Poids_SH_Cutt_Kg',
    'Quantite_Cutt_pcs',
    'Temps_Travail_h',
    'Defect_Kg',
    'Productivite_Cutt_Pourcent',
    'Notes',
  ];
  const cuttRows = [
    renderRow(cuttHeaders.map((h) => ({ val: h, style: 'CuttingHeader' }))),
    ...cuttingRecords.map((r) =>
      renderRow([
        { val: r.id, type: 'String' },
        { val: r.date, type: 'String' },
        { val: r.shift || '', type: 'String' },
        { val: r.nomOperateur, type: 'String' },
        { val: countOperateursInRecord(r.nomOperateur), type: 'Number', style: 'IntegerStyle' },
        { val: r.size, type: 'String' },
        { val: r.typeCutt, type: 'String' },
        { val: r.poidsUn, type: 'Number', style: 'DecimalStyle' },
        { val: r.productionRefCutt, type: 'Number', style: 'IntegerStyle' },
        { val: r.poidsShCutt, type: 'Number', style: 'DecimalStyle' },
        { val: r.quantiteCutt, type: 'Number', style: 'IntegerStyle' },
        { val: sanitizeWorkTime(r.tempsTravail), type: 'Number', style: 'DecimalStyle' },
        { val: sanitizeDefectKg(r.defectKg), type: 'Number', style: 'DecimalStyle' },
        { val: r.productiviteCutt, type: 'Number', style: 'PercentStyle' },
        { val: r.notes || '', type: 'String' },
      ])
    ),
  ].join('');

  // Sheet 3: Production_Tapring
  const tapHeaders = [
    'ID',
    'Date',
    'Shift',
    'Nom_Operateur',
    'Nb_Operateurs',
    'Size (Pouces)',
    'Poids_Un_Kg',
    'Production_Ref_Tap',
    'Poids_SH_Tap_Kg',
    'Quantite_Tap_pcs',
    'Temps_Travail_h',
    'Defect_Kg',
    'Productivite_Tap_Pourcent',
    'Notes',
  ];
  const tapRows = [
    renderRow(tapHeaders.map((h) => ({ val: h, style: 'TapringHeader' }))),
    ...tapringRecords.map((r) =>
      renderRow([
        { val: r.id, type: 'String' },
        { val: r.date, type: 'String' },
        { val: r.shift || '', type: 'String' },
        { val: r.nomOperateur, type: 'String' },
        { val: countOperateursInRecord(r.nomOperateur), type: 'Number', style: 'IntegerStyle' },
        { val: r.size, type: 'String' },
        { val: r.poidsUn, type: 'Number', style: 'DecimalStyle' },
        { val: r.productionRefTap, type: 'Number', style: 'IntegerStyle' },
        { val: r.poidsShTap, type: 'Number', style: 'DecimalStyle' },
        { val: r.quantiteTap, type: 'Number', style: 'IntegerStyle' },
        { val: sanitizeWorkTime(r.tempsTravail), type: 'Number', style: 'DecimalStyle' },
        { val: sanitizeDefectKg(r.defectKg), type: 'Number', style: 'DecimalStyle' },
        { val: r.productiviteTap, type: 'Number', style: 'PercentStyle' },
        { val: r.notes || '', type: 'String' },
      ])
    ),
  ].join('');

  // Sheet 4: Shrinking
  const shrinkHeaders = [
    'ID',
    'Date',
    'Lot_Welding',
    'Shift',
    'Nom_Operateur',
    'Nb_Operateurs',
    'Size (Pouces)',
    'Longueur_m (m)',
    'Quantite_Ref',
    'Quantite',
    'Heure_Travail_h',
    'Defect',
    'Productivite_Pourcent',
    'Remarques',
  ];
  const shrinkRows = [
    renderRow(shrinkHeaders.map((h) => ({ val: h, style: 'ShrinkingHeader' }))),
    ...shrinkingRecords.map((r) =>
      renderRow([
        { val: r.id, type: 'String' },
        { val: r.date, type: 'String' },
        { val: r.lotWelding || '', type: 'String' },
        { val: r.shift || '', type: 'String' },
        { val: r.nomOperateur, type: 'String' },
        { val: countOperateursInRecord(r.nomOperateur), type: 'Number', style: 'IntegerStyle' },
        { val: r.size, type: 'String' },
        { val: sanitizeLongueurMetre(r.longueurMetre), type: 'Number', style: 'DecimalStyle' },
        { val: r.productionRefShrinking, type: 'Number', style: 'IntegerStyle' },
        { val: r.quantiteShrinking, type: 'Number', style: 'IntegerStyle' },
        { val: sanitizeWorkTime(r.tempsTravail), type: 'Number', style: 'DecimalStyle' },
        { val: sanitizeShrinkingDefect(r.defect), type: 'Number', style: 'DecimalStyle' },
        { val: r.productiviteShrinking, type: 'Number', style: 'PercentStyle' },
        { val: r.notes || '', type: 'String' },
      ])
    ),
  ].join('');

  // Sheet 5: Operateurs
  const opHeaders = ['ID', 'Nom_Operateur', 'Matricule', 'Poste / Rôle', 'Statut'];

  const detailedOps = getOperateursDetailed();
  const opRows = [
    renderRow(opHeaders.map((h) => ({ val: h, style: 'OpHeader' }))),
    ...detailedOps.map((o) =>
      renderRow([
        { val: o.id, type: 'String' },
        { val: o.nom, type: 'String' },
        { val: o.matricule || '', type: 'String' },
        { val: o.poste || '', type: 'String' },
        { val: o.statut || 'Actif', type: 'String' },
      ])
    ),
  ].join('');

  // Sheet 6: Types_Coupe
  const typeHeaders = ['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut'];
  const detailedTypes = getCuttTypesDetailed();
  const typeRows = [
    renderRow(typeHeaders.map((h) => ({ val: h, style: 'TypeHeader' }))),
    ...detailedTypes.map((t) =>
      renderRow([
        { val: t.id, type: 'String' },
        { val: t.nom, type: 'String' },
        { val: t.description || '', type: 'String' },
        { val: t.calibresCompatibles || '', type: 'String' },
        { val: t.statut || 'Actif', type: 'String' },
      ])
    ),
  ].join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#000000"/>
  </Style>
  <Style ss:ID="ParamHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1D4ED8"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E40AF" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CuttingHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#4338CA"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#3730A3" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TapringHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#047857"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#065F46" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="ShrinkingHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0284C7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0369A1" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="OpHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#D97706"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#B45309" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TypeHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#7C3AED"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#6D28D9" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="DecimalStyle">
   <NumberFormat ss:Format="#,##0.000"/>
  </Style>
  <Style ss:ID="IntegerStyle">
   <NumberFormat ss:Format="#,##0"/>
  </Style>
  <Style ss:ID="PercentStyle">
   <NumberFormat ss:Format="#,##0.00&quot;%&quot;"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Parametres_Production">
  <Table>${paramRows}</Table>
 </Worksheet>
 <Worksheet ss:Name="Production_Cutting">
  <Table>${cuttRows}</Table>
 </Worksheet>
 <Worksheet ss:Name="Production_Tapring">
  <Table>${tapRows}</Table>
 </Worksheet>
 <Worksheet ss:Name="Shrinking">
  <Table>${shrinkRows}</Table>
 </Worksheet>
 <Worksheet ss:Name="Operateurs">
  <Table>${opRows}</Table>
 </Worksheet>
 <Worksheet ss:Name="Types_Coupe">
  <Table>${typeRows}</Table>
 </Worksheet>
</Workbook>`;
}

export function downloadGoogleDriveWorkbook(
  filename: string,
  xmlContent: string
): void {
  const blob = new Blob([xmlContent], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ==========================================
// GESTION DE LA LIAISON AVEC UNE FEUILLE EXISTANTE
// ==========================================
const LINKED_SHEET_KEY = 'prod_app_linked_sheet_v1';

export function extractSpreadsheetId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();
  // If it's already an ID (alphanumeric string without slashes of length > 25)
  if (/^[a-zA-Z0-9_-]{25,}$/.test(trimmed)) {
    return trimmed;
  }
  // Try matching /spreadsheets/d/{id}
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return null;
}

export function getLinkedSheetConfig(): LinkedSheetConfig | null {
  return getStorageItem<LinkedSheetConfig | null>(LINKED_SHEET_KEY, null);
}

export function saveLinkedSheetConfig(config: LinkedSheetConfig): void {
  setStorageItem(LINKED_SHEET_KEY, config);
}

export function clearLinkedSheetConfig(): void {
  localStorage.removeItem(LINKED_SHEET_KEY);
}

// ==========================================
// MOTEUR DE RELAIS PROXY SÉCURISÉ (ZERO CORS / ZERO IFRAME RESTRICTION)
// ==========================================

export async function sendProxyRequest(
  targetUrl: string,
  method: 'GET' | 'POST',
  body?: any
): Promise<{
  success: boolean;
  status?: number;
  data?: any;
  message?: string;
  isAuthError?: boolean;
}> {
  const cleanTargetUrl = targetUrl.trim().replace(/^["']+|["']+$/g, '');
  if (!cleanTargetUrl || !cleanTargetUrl.startsWith('http')) {
    return { success: false, message: 'URL cible invalide ou manquante' };
  }

  // 1. Essai prioritaire via le proxy Express local (contourne à 100% les restrictions CORS et iframe)
  try {
    const proxyRes = await fetch('/api/sheets-proxy', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: cleanTargetUrl,
        method,
        body,
      }),
    });

    const responseText = await proxyRes.text();
    let json: any = null;
    try {
      json = JSON.parse(responseText);
    } catch {
      // responseText is not JSON (e.g. HTML from Nginx or error page)
    }

    // Check if the response indicates Google authentication is required
    const isGoogleAuth =
      (json && (json.code === 'GOOGLE_AUTH_REQUIRED' || json.isAuthError)) ||
      proxyRes.status === 403 ||
      (json && json.status === 403) ||
      responseText.includes('accounts.google.com') ||
      responseText.includes('ServiceLogin') ||
      responseText.includes('Sign in to your Google Account');

    if (isGoogleAuth) {
      return {
        success: false,
        isAuthError: true,
        message:
          'Google Apps Script requiert une connexion (Erreur 403). Votre déploiement est en mode "Moi uniquement". Dans Google Sheets > Extensions > Apps Script > Déployer > Gérer les déploiements, modifiez et réglez "Qui a accès" sur "Tout le monde" (Anyone).',
      };
    }

    if (json) {
      if (proxyRes.ok && json.success !== false) {
        return {
          success: true,
          status: proxyRes.status,
          data: json.data,
          message: typeof json.data === 'object' && json.data?.message ? json.data.message : (json.message || 'OK'),
        };
      } else {
        let errMsg = json.message;
        if (!errMsg || errMsg.includes('Erreur serveur proxy')) {
          if (proxyRes.status === 404 || json.status === 404 || json.isNotFound) {
            errMsg = "L'adresse Webhook Apps Script ou Google Sheets est introuvable (Erreur 404 renvoyée par Google). Vérifiez que vous avez bien copié l'URL complète se terminant par '/exec' (Google Sheets > Extensions > Apps Script > Déployer > Gérer les déploiements).";
          } else if (proxyRes.status === 403 || json.status === 403) {
            errMsg = "Accès Google refusé (Erreur 403). Déployez votre script Apps Script avec 'Qui a accès : Tout le monde'.";
          } else {
            errMsg = `Échec de communication (${proxyRes.status || json.status || 'Erreur réseau'})`;
          }
        }
        return {
          success: false,
          status: proxyRes.status,
          message: errMsg,
        };
      }
    }

    // If it was HTML or unparseable, don't crash
    if (responseText.trim().startsWith('<')) {
      const is404 = proxyRes.status === 404 || responseText.includes('Page not found') || responseText.includes('does not exist');
      return {
        success: false,
        message: is404
          ? "L'adresse Webhook Apps Script est introuvable sur Google (Erreur 404). Vérifiez l'URL de déploiement se terminant par '/exec'."
          : 'Le serveur a renvoyé un contenu HTML au lieu de données exploitables.',
      };
    }

    return {
      success: proxyRes.ok,
      data: responseText,
      message: 'OK',
    };
  } catch (proxyErr) {
    console.warn('[SheetsProxy] Serveur local non joignable, bascule vers direct:', proxyErr);
  }

  // 2. Bascule en secours direct depuis le navigateur
  try {
    if (method === 'POST') {
      await fetch(targetUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      return { success: true, message: 'Envoyé directement en mode de secours navigateur' };
    } else {
      const res = await fetch(targetUrl, { method: 'GET' });
      if (res.ok) {
        const text = await res.text();
        let parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch {}
        return { success: true, data: parsed || text };
      }
      return { success: false, message: `HTTP ${res.status}` };
    }
  } catch (directErr: any) {
    return { success: false, message: directErr?.message || 'Erreur réseau direct' };
  }
}

export async function fetchSheetCsvSmart(spreadsheetId: string, sheetName: string): Promise<string> {
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}&t=${Date.now()}`;

  const validateCsvResponseText = (text: string): string => {
    const trimmed = (text || '').trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML') || trimmed.includes('accounts.google.com')) {
      throw new Error('ACCES_RESTREINT');
    }
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && parsed.success === false) {
          if (parsed.isAuthError || parsed.status === 403 || parsed.code === 'GOOGLE_AUTH_REQUIRED') {
            throw new Error('ACCES_RESTREINT');
          }
          throw new Error(parsed.message || 'SHEET_PROXY_ERROR');
        }
      } catch (jsonErr: any) {
        if (jsonErr?.message === 'ACCES_RESTREINT' || jsonErr?.message === 'SHEET_PROXY_ERROR') {
          throw jsonErr;
        }
      }
    }
    if (trimmed.startsWith('google.visualization.Query.setResponse')) {
      throw new Error('ACCES_RESTREINT');
    }
    return text;
  };

  // 1. Essai prioritaire via le proxy serveur (évite les blocages d'iframe)
  try {
    const proxyUrl = `/api/sheets-proxy?raw=true&url=${encodeURIComponent(gvizUrl)}`;
    const res = await fetch(proxyUrl, { cache: 'no-store' });
    const text = await res.text();
    if (res.status === 403) {
      throw new Error('ACCES_RESTREINT');
    }
    if (res.ok) {
      return validateCsvResponseText(text);
    }
    // Check JSON error message from proxy even on non-200
    validateCsvResponseText(text);
  } catch (err: any) {
    if (err?.message === 'ACCES_RESTREINT') throw err;
  }

  // 2. Secours direct navigateur
  try {
    const res = await fetch(gvizUrl, { cache: 'no-store' });
    if (res.status === 403 || res.status === 401) throw new Error('ACCES_RESTREINT');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return validateCsvResponseText(text);
  } catch (directErr: any) {
    if (directErr?.message === 'ACCES_RESTREINT') throw directErr;
    throw new Error('ACCES_RESTREINT');
  }
}

// Envoi asynchrone sécurisé d'une nouvelle saisie vers le Google Apps Script de la feuille existante
export async function syncRecordToGoogleSheetWebhook(
  record: any,
  operation: 'Cutting_12cm' | 'Tapring' | 'Shrinking',
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  const payload = {
    action: 'ADD_RECORD',
    operation,
    sheetName,
    timestamp: new Date().toISOString(),
    record: record
      ? {
          ...record,
          nbOperateurs: countOperateursInRecord(record.nomOperateur),
        }
      : record,
  };

  if (webhookUrl.includes('/dev')) {
    console.warn("L'URL Webhook se termine par /dev. Google Apps Script requiert l'URL de déploiement /exec.");
  }

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  if (res.isAuthError) {
    return {
      success: false,
      message: res.message,
    };
  }
  return {
    success: res.success,
    message: res.message || (res.success ? 'Données transmises à votre feuille Google Sheets' : 'Échec de transmission'),
  };
}

// Suppression synchronisée d'une saisie de production dans Google Sheets via Webhook Apps Script
export async function deleteRecordFromGoogleSheetWebhook(
  record: ProductionCuttingRecord | ProductionTapringRecord | ProductionShrinkingRecord,
  operation: 'Cutting_12cm' | 'Tapring' | 'Shrinking',
  webhookUrl: string,
  options?: {
    sheetName?: string;
    remainingCuttingRecords?: ProductionCuttingRecord[];
    remainingTapringRecords?: ProductionTapringRecord[];
    remainingShrinkingRecords?: ProductionShrinkingRecord[];
    sheetNames?: {
      cutting?: string;
      tapring?: string;
      shrinking?: string;
      params?: string;
      operateurs?: string;
      typesCutt?: string;
    };
  }
): Promise<{ success: boolean; message?: string; needsScriptUpdate?: boolean }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  const defaultSheet =
    operation === 'Cutting_12cm'
      ? 'Production_Cutting'
      : operation === 'Tapring'
      ? 'Production_Tapring'
      : 'Shrinking';

  const payload = {
    action: 'DELETE_RECORD',
    operation,
    sheetName: options?.sheetName || defaultSheet,
    timestamp: new Date().toISOString(),
    record,
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  if (res.isAuthError) {
    return {
      success: false,
      message: res.message,
    };
  }

  // Si le script Apps Script déployé supporte DELETE_RECORD, il renvoie explicitement `deleted` (boolean)
  if (res.success && res.data && typeof res.data === 'object' && typeof res.data.deleted === 'boolean') {
    return {
      success: true,
      message: res.data.deleted
        ? `Ligne supprimée dans Google Sheets (${res.data.sheetUpdated || operation})`
        : 'Aucune ligne correspondante restante à supprimer dans Google Sheets',
    };
  }

  // Repli automatique si l'utilisateur utilise encore l'ancienne version du script Apps Script (sans action DELETE_RECORD)
  if (res.success) {
    const remainingCutting =
      operation === 'Cutting_12cm'
        ? (options?.remainingCuttingRecords ?? getCuttingRecords())
        : undefined;
    const remainingTapring =
      operation === 'Tapring'
        ? (options?.remainingTapringRecords ?? getTapringRecords())
        : undefined;
    const remainingShrinking =
      operation === 'Shrinking'
        ? (options?.remainingShrinkingRecords ?? getShrinkingRecords())
        : undefined;
    const remainingCount =
      operation === 'Cutting_12cm'
        ? (remainingCutting?.length || 0)
        : operation === 'Tapring'
        ? (remainingTapring?.length || 0)
        : (remainingShrinking?.length || 0);

    if (remainingCount > 0) {
      const fallbackRes = await syncFullWorkbookToGoogleSheetWebhook(webhookUrl, {
        cuttingRecords: remainingCutting,
        tapringRecords: remainingTapring,
        shrinkingRecords: remainingShrinking,
        parametres: [],
        operateurs: [],
        typesCutt: [],
        sheetNames: options?.sheetNames,
      });
      return {
        success: fallbackRes.success,
        message: fallbackRes.success
          ? 'Ligne supprimée et table réécrite dans Google Sheets'
          : fallbackRes.message,
      };
    }

    return {
      success: false,
      needsScriptUpdate: true,
      message:
        "Suppression effectuée localement. Pour supprimer automatiquement les lignes (y compris la dernière) dans Google Sheets, mettez à jour le script Apps Script dans 'Gérer la liaison > Onglet 2'.",
    };
  }

  return {
    success: false,
    message: res.message || 'Échec de suppression dans Google Sheets',
  };
}

// Suppression synchronisée d'un opérateur dans Google Sheets
export async function deleteOperateurFromGoogleSheetWebhook(
  operateur: OperateurRecord | { id?: string; nom?: string },
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }
  const res = await sendProxyRequest(webhookUrl, 'POST', {
    action: 'DELETE_OPERATEUR',
    sheetName: sheetName || 'Operateurs',
    operateur,
  });
  return { success: res.success, message: res.message };
}

// Suppression synchronisée d'un type de coupe dans Google Sheets
export async function deleteTypeCuttFromGoogleSheetWebhook(
  typeCutt: TypeCuttRecord | { id?: string; nom?: string },
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }
  const res = await sendProxyRequest(webhookUrl, 'POST', {
    action: 'DELETE_TYPE_CUTT',
    sheetName: sheetName || 'Types_Coupe',
    typeCutt,
  });
  return { success: res.success, message: res.message };
}

// Envoi d'un nouvel opérateur vers la feuille Google Sheets
export async function syncOperateurToGoogleSheetWebhook(
  operateur: OperateurRecord,
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  const payload = {
    action: 'ADD_OPERATEUR',
    sheetName: sheetName || 'Operateurs',
    timestamp: new Date().toISOString(),
    operateur,
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  return {
    success: res.success,
    message: res.message || (res.success ? `Opérateur ${operateur.nom} synchronisé avec Google Sheets` : 'Échec de synchronisation'),
  };
}

// Mise à jour du statut (Actif / Inactif) d'un opérateur vers Google Sheets
export async function syncOperateurStatutToGoogleSheetWebhook(
  operateur: OperateurRecord,
  allOperateurs: OperateurRecord[],
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }
  if (webhookUrl.includes('/dev')) {
    return {
      success: false,
      message: "URL Webhook /dev non prise en charge. Utilisez l'URL de déploiement /exec.",
    };
  }

  const targetSheetName = sheetName || 'Operateurs';
  const payload = {
    action: 'UPDATE_OPERATEUR_STATUT',
    sheetName: targetSheetName,
    timestamp: new Date().toISOString(),
    operateur,
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  // Si l'Apps Script déployé est une version antérieure (qui ignore UPDATE_OPERATEUR_STATUT),
  // basculer sur SETUP_ALL_SHEETS avec uniquement la table Operateurs pour persister le statut.
  if (
    res.success &&
    typeof res.data === 'object' &&
    res.data !== null &&
    res.data.action !== 'UPDATE_OPERATEUR_STATUT' &&
    allOperateurs.length > 0
  ) {
    const fallbackRes = await sendProxyRequest(webhookUrl, 'POST', {
      action: 'SETUP_ALL_SHEETS',
      timestamp: new Date().toISOString(),
      sheetNames: { operateurs: targetSheetName },
      operateurs: allOperateurs,
    });
    return {
      success: fallbackRes.success,
      message:
        fallbackRes.message ||
        (fallbackRes.success
          ? `Statut de ${operateur.nom} (${operateur.statut || 'Actif'}) synchronisé avec Google Sheets`
          : 'Échec de synchronisation du statut'),
    };
  }

  return {
    success: res.success,
    message:
      res.message ||
      (res.success
        ? `Statut de ${operateur.nom} (${operateur.statut || 'Actif'}) synchronisé avec Google Sheets`
        : 'Échec de synchronisation'),
  };
}

// Envoi d'un nouveau type de coupe vers la feuille Google Sheets
export async function syncTypeCuttToGoogleSheetWebhook(
  typeCutt: TypeCuttRecord,
  webhookUrl: string,
  sheetName?: string
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  const payload = {
    action: 'ADD_TYPE_CUTT',
    sheetName: sheetName || 'Types_Coupe',
    timestamp: new Date().toISOString(),
    typeCutt,
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  return {
    success: res.success,
    message: res.message || (res.success ? `Type de coupe ${typeCutt.nom} synchronisé avec Google Sheets` : 'Échec de synchronisation'),
  };
}

// Mise à jour instantanée des Paramètres de Production (Poids unitaires, références) vers Google Sheets
export async function syncParametresToGoogleSheetWebhook(
  parametres: SizeParameter[],
  webhookUrl: string,
  preferredSheetName?: string
): Promise<{ success: boolean; message: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return {
      success: false,
      message: "URL Webhook Apps Script manquante. Configurez l'onglet 2 dans le menu 'Lier Feuille' pour activer l'écriture directe.",
    };
  }

  if (webhookUrl.includes('/dev')) {
    return {
      success: false,
      message: "Attention : l'URL Webhook se termine par /dev (mode test). Veuillez utiliser l'URL du déploiement se terminant par /exec avec 'Qui a accès : Tout le monde'.",
    };
  }

  const payload = {
    action: 'UPDATE_PARAMETRES',
    sheetName: preferredSheetName || 'Parametres_Production',
    timestamp: new Date().toISOString(),
    parametres,
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  if (res.isAuthError) {
    return {
      success: false,
      message: res.message || 'Erreur d’autorisation Google Apps Script (Moi uniquement)',
    };
  }

  if (res.success) {
    const sheetUsed = res.data?.sheetUpdated || preferredSheetName || 'Paramètres';
    return {
      success: true,
      message: `Poids unitaires et paramètres transmis avec succès à l'onglet "${sheetUsed}" de votre Google Sheet !`,
    };
  }

  return {
    success: false,
    message: res.message || 'Échec de l’envoi des paramètres vers Google Sheets',
  };
}

// Initialisation / Déploiement complet des 5 tables vers Google Sheets
export async function syncAllReferencesToGoogleSheetWebhook(
  webhookUrl: string,
  sheetConfig?: {
    sheetParams?: string;
    sheetOperateurs?: string;
    sheetTypesCutt?: string;
  }
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  const payload = {
    action: 'SETUP_ALL_SHEETS',
    timestamp: new Date().toISOString(),
    sheetParams: sheetConfig?.sheetParams || 'Parametres_Production',
    sheetOperateurs: sheetConfig?.sheetOperateurs || 'Operateurs',
    sheetTypesCutt: sheetConfig?.sheetTypesCutt || 'Types_Coupe',
    operateurs: getOperateursDetailed(),
    typesCutt: getCuttTypesDetailed(),
    parametres: getParametres(),
  };

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  return {
    success: res.success,
    message: res.message || (res.success ? 'Toutes les tables synchronisées avec Google Sheets' : 'Échec de synchronisation'),
  };
}

// Synchronisation bidirectionnelle complète : Envoie l'intégralité des tables vers Google Sheets
export async function syncFullWorkbookToGoogleSheetWebhook(
  webhookUrl: string,
  data?: {
    parametres?: SizeParameter[];
    cuttingRecords?: ProductionCuttingRecord[];
    tapringRecords?: ProductionTapringRecord[];
    shrinkingRecords?: ProductionShrinkingRecord[];
    operateurs?: OperateurRecord[];
    typesCutt?: TypeCuttRecord[];
    sheetNames?: {
      cutting?: string;
      tapring?: string;
      shrinking?: string;
      params?: string;
      operateurs?: string;
      typesCutt?: string;
    };
  }
): Promise<{ success: boolean; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide' };
  }

  if (webhookUrl.includes('/dev')) {
    return {
      success: false,
      message: "Attention : l'URL Webhook se termine par /dev (mode test). Veuillez utiliser l'URL de déploiement /exec avec 'Qui a accès : Tout le monde'.",
    };
  }

  const payload: Record<string, any> = {
    action: 'SYNC_FULL_WORKBOOK',
    timestamp: new Date().toISOString(),
    sheetNames: data?.sheetNames,
  };
  if (data?.parametres === undefined) payload.parametres = getParametres();
  else if (data.parametres.length > 0) payload.parametres = data.parametres;

  const enrichWithOpCount = <T extends { nomOperateur?: string }>(rows: T[]) =>
    rows.map((r) => ({ ...r, nbOperateurs: countOperateursInRecord(r.nomOperateur) }));

  if (data?.cuttingRecords === undefined) payload.cutting = enrichWithOpCount(getCuttingRecords());
  else payload.cutting = enrichWithOpCount(data.cuttingRecords);

  if (data?.tapringRecords === undefined) payload.tapring = enrichWithOpCount(getTapringRecords());
  else payload.tapring = enrichWithOpCount(data.tapringRecords);

  if (data?.shrinkingRecords === undefined) payload.shrinking = enrichWithOpCount(getShrinkingRecords());
  else payload.shrinking = enrichWithOpCount(data.shrinkingRecords);

  if (data?.operateurs === undefined) payload.operateurs = getOperateursDetailed();
  else if (data.operateurs.length > 0) payload.operateurs = data.operateurs;

  if (data?.typesCutt === undefined) payload.typesCutt = getCuttTypesDetailed();
  else if (data.typesCutt.length > 0) payload.typesCutt = data.typesCutt;

  const res = await sendProxyRequest(webhookUrl, 'POST', payload);
  if (res.isAuthError) {
    return {
      success: false,
      message: res.message,
    };
  }

  return {
    success: res.success,
    message: res.message || (res.success ? 'Les 6 tables ont été synchronisées vers Google Sheets !' : 'Échec d’envoi vers Google Sheets'),
  };
}

// Ajout automatique des colonnes Temps_Travail_h, Defect_Kg et Nb_Operateurs dans les feuilles de production Google Sheets
export async function ensureProductionColumnsInGoogleSheetWebhook(
  webhookUrl: string,
  sheetNames?: {
    cutting?: string;
    tapring?: string;
    shrinking?: string;
  }
): Promise<{ success: boolean; message: string; needsScriptUpdate?: boolean }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, message: 'URL Webhook manquante ou invalide.' };
  }
  if (webhookUrl.includes('/dev')) {
    return {
      success: false,
      message: "Attention : l'URL Webhook se termine par /dev (mode test). Utilisez l'URL /exec.",
    };
  }

  const res = await sendProxyRequest(webhookUrl, 'POST', {
    action: 'ADD_PRODUCTION_COLUMNS',
    timestamp: new Date().toISOString(),
    sheetNames,
  });

  if (res.isAuthError) {
    return { success: false, message: res.message || 'Erreur autorisation Apps Script' };
  }

  if (res.success && res.data && typeof res.data === 'object' && res.data.operatorCountColumnSynced) {
    return {
      success: true,
      message:
        res.data.message ||
        '✓ Colonnes Temps_Travail_h, Defect_Kg et Nb_Operateurs vérifiées et ajoutées dans Google Sheets !',
    };
  }

  if (res.success && res.data && typeof res.data === 'object' && (res.data.defectColumnSynced || res.data.workTimeColumnSynced)) {
    return {
      success: false,
      needsScriptUpdate: true,
      message:
        "Temps_Travail_h et Defect_Kg sont déjà présents, mais votre script Apps Script déployé utilise une ancienne version sans la colonne Nb_Operateurs. Copiez le nouveau script ci-dessus puis cliquez sur « Déployer > Gérer les déploiements > Nouvelle version ».",
    };
  }

  if (res.success) {
    return {
      success: false,
      needsScriptUpdate: true,
      message:
        "Votre script Google Apps Script déployé utilise une ancienne version. Copiez le nouveau script puis cliquez sur « Déployer > Gérer les déploiements > Nouvelle version » pour ajouter automatiquement les colonnes (dont Nb_Operateurs).",
    };
  }

  return {
    success: false,
    message: res.message || "Échec lors de l'ajout des colonnes dans Google Sheets.",
  };
}

export async function ensureWorkTimeColumnInGoogleSheetWebhook(
  webhookUrl: string,
  sheetNames?: {
    cutting?: string;
    tapring?: string;
    shrinking?: string;
  }
): Promise<{ success: boolean; message: string; needsScriptUpdate?: boolean }> {
  return ensureProductionColumnsInGoogleSheetWebhook(webhookUrl, sheetNames);
}

// ==========================================
// PARSEUR ET MOTEUR DE LECTURE GOOGLE SHEETS
// ==========================================

export function parseCSVText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotedCell = false;
  let cellStarted = false;

  // Détection automatique du délimiteur (tabulation, point-virgule ou virgule)
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delimiter =
    tabCount > commaCount && tabCount > semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  // Helper: count remaining double-quotes until end of current physical line
  const countQuotesToLineEnd = (startIdx: number): number => {
    let qCount = 0;
    for (let j = startIdx; j < clean.length; j++) {
      if (clean[j] === '\n' || clean[j] === '\r') break;
      if (clean[j] === '"') qCount++;
    }
    return qCount;
  };

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    const nextChar = clean[i + 1];

    if (!cellStarted) {
      cellStarted = true;
      // Une cellule n'est en mode "échappée" que si le TOUT PREMIER caractère est un guillemet double
      if (char === '"') {
        inQuotedCell = true;
        continue;
      }
    }

    if (inQuotedCell) {
      if (char === '"') {
        if (nextChar === '"') {
          const charAfterPair = clean[i + 2];
          const endsAtBoundary =
            i + 2 >= clean.length ||
            charAfterPair === delimiter ||
            charAfterPair === '\r' ||
            charAfterPair === '\n';

          // Cas spécial calibres en pouces (ex: "5/8"",Coupe tube) : 2 guillemets juste avant un délimiteur avec parité paire sur la ligne
          if (endsAtBoundary && currentCell.length > 0 && countQuotesToLineEnd(i + 2) % 2 === 0) {
            currentCell += '"';
            i++;
            inQuotedCell = false;
          } else {
            currentCell += '"';
            i++; // ignore le guillemet doublé d'échappement
          }
        } else {
          // Fin de la cellule protégée par guillemets
          inQuotedCell = false;
        }
      } else {
        currentCell += char;
      }
    } else {
      // Pour une cellule non entourée de guillemets, un guillemet intérieur (ex: 1/4", 3/8") est un texte littéral !
      if (char === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
        cellStarted = false;
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && nextChar === '\n') {
          i++;
        }
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
        cellStarted = false;
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function normalizeHeader(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function isOperatorCountHeader(h: string): boolean {
  return (
    h.includes('nboperat') ||
    h.includes('nbroperat') ||
    h.includes('nbreoperat') ||
    h.includes('nbagent') ||
    ((h.includes('nombre') ||
      h.includes('count') ||
      h.includes('total') ||
      h.includes('qte') ||
      h.includes('quantit')) &&
      (h.includes('operat') || h.includes('agent'))) ||
    h.includes('effectif') ||
    h === 'nbop' ||
    h === 'nbops' ||
    h === 'nbrop' ||
    h === 'nbreop'
  );
}

function parseSheetNumber(raw: any): number {
  const str = String(raw ?? '')
    .replace(/[\s\u00A0\u202F%]/g, '')
    .replace(/(pcs|pc|g|kg|mm)$/i, '')
    .trim();
  if (!str) return NaN;
  // Format anglais avec séparateur de milliers (ex: 9,500 ou 18,000)
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(str)) {
    return parseFloat(str.replace(/,/g, ''));
  }
  return parseFloat(str.replace(',', '.'));
}

function normalizeSheetDate(raw: any): string {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString().split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return s.split('T')[0];
}

function cleanRecordId(rawId: any, fallbackSeq: number): string {
  const s = String(rawId || '').trim();
  if (!s) return String(fallbackSeq);
  // Google Sheets formate parfois le chiffre 1 ou 0 en date d'époque (1899-12-30 / 1899-12-31 / 1900-01-01)
  if (/^(1899|1900)-/.test(s)) {
    return String(fallbackSeq);
  }
  return s;
}

export function rowsToCuttingRecords(rows: string[][]): ProductionCuttingRecord[] {
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);

  // Détection stricte de la colonne ID (ne doit JAMAIS matcher 'poids' ou autre)
  let idIdx = headers.findIndex(
    (h) => h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h === 'lot' || h.startsWith('id_') || h.endsWith('_id')
  );

  // Fallback : Si la colonne 0 contient un nombre entier dans la 1ère ligne de données, c'est l'ID
  if (idIdx === -1 && rows.length > 1 && rows[1][0] !== undefined && /^\d+$/.test(String(rows[1][0]).trim())) {
    idIdx = 0;
  }

  const dateIdx = headers.findIndex((h) => h.includes('date') && !h.includes('enr') && !h.includes('created') && !h.includes('timestamp'));
  const shiftIdx = headers.findIndex((h) => h.includes('shift') || h.includes('poste') || h.includes('equipe') || h.includes('tour'));
  const opIdx = headers.findIndex((h) => !isOperatorCountHeader(h) && (h.includes('operat') || h.includes('agent') || h.includes('nom')) && !h.includes('poids'));
  const sizeIdx = headers.findIndex((h) => h.includes('size') || h.includes('pouce') || h.includes('diametr') || h.includes('calibr'));
  const typeIdx = headers.findIndex((h) => (h.includes('type') || h.includes('coupe') || h.includes('scie') || h === 'cutt' || h === 'typecutt') && !h.includes('ref') && !h.includes('poids') && !h.includes('quantit') && !h.includes('productiv'));
  const poidsUnIdx = headers.findIndex((h) => h.includes('poidsun') || h.includes('unitaire') || h.includes('poidsu'));
  const refIdx = headers.findIndex((h) => (h.includes('ref') || h.includes('standard') || h.includes('objectif')) && !h.includes('refid'));
  const poidsShIdx = headers.findIndex((h) => (h.includes('poidssh') || (h.includes('sh') && !h.includes('shift')) || h.includes('pesee') || h.includes('sortie')) && !h.includes('poidsun'));
  const qteIdx = headers.findIndex((h) => h.includes('quantit') || h.includes('qte') || h.includes('pcs') || h.includes('piece'));
  const tempsIdx = headers.findIndex(
    (h) =>
      (h.includes('tempstravail') ||
        h.includes('temps') ||
        h.includes('duree') ||
        h.includes('heure') ||
        h.includes('worktime') ||
        h.includes('hours')) &&
      !h.includes('enr') &&
      !h.includes('created') &&
      !h.includes('timestamp')
  );
  const defectIdx = headers.findIndex(
    (h) =>
      h.includes('defect') ||
      h.includes('rebut') ||
      h.includes('dechet') ||
      h.includes('scrap') ||
      h.includes('defaut')
  );
  const prodIdx = headers.findIndex((h) => h.includes('productiv') || h.includes('rendement') || h.includes('taux') || h.includes('pourcent') || h.includes('%'));
  const notesIdx = headers.findIndex((h) => h.includes('note') || h.includes('remarq') || h.includes('obs'));

  const actualIdIdx = idIdx !== -1 ? idIdx : 0;
  const actualDateIdx = dateIdx !== -1 ? dateIdx : (idIdx === 0 ? 1 : 0);
  const actualShiftIdx = shiftIdx !== -1 ? shiftIdx : (idIdx === 0 ? 2 : 1);
  const actualOpIdx = opIdx !== -1 ? opIdx : (idIdx === 0 ? 3 : 2);
  const actualSizeIdx = sizeIdx !== -1 ? sizeIdx : (idIdx === 0 ? 4 : 3);
  const actualTypeIdx = typeIdx !== -1 ? typeIdx : (idIdx === 0 ? 5 : 4);
  const actualPoidsUnIdx = poidsUnIdx !== -1 ? poidsUnIdx : (idIdx === 0 ? 6 : 5);
  const actualPoidsShIdx = poidsShIdx !== -1 ? poidsShIdx : (idIdx === 0 ? 7 : 6);
  const actualQteIdx = qteIdx !== -1 ? qteIdx : (idIdx === 0 ? 8 : 7);
  const actualRefIdx = refIdx !== -1 ? refIdx : (idIdx === 0 ? 9 : 8);
  const actualProdIdx = prodIdx !== -1 ? prodIdx : (idIdx === 0 ? 10 : 9);
  const actualNotesIdx = notesIdx !== -1 ? notesIdx : (idIdx === 0 ? 11 : 10);

  const records: ProductionCuttingRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0 || row.every((c) => !c)) continue;

    const idVal = cleanRecordId(idIdx !== -1 ? row[actualIdIdx] : '', records.length + 1);
    const dateVal = normalizeSheetDate(row[actualDateIdx]);
    const shiftVal = String(row[actualShiftIdx] ?? '').trim() || 'Matin';
    const opVal = String(row[actualOpIdx] ?? '').trim() || 'Opérateur';
    const rawSizeVal = String(row[actualSizeIdx] ?? '').trim();
    const sizeVal = rawSizeVal ? normalizeSize(rawSizeVal) : '1/4"';
    let typeVal = String(row[actualTypeIdx] ?? '').trim() || 'Coupe tube';
    if (isLegacyCuttType(typeVal)) {
      typeVal = typeVal.toLowerCase().includes('bise') ? 'Cutting Saw' : 'Coupe tube';
    }

    const pUnRaw = parseSheetNumber(row[actualPoidsUnIdx]);
    const pUn = !isNaN(pUnRaw) && pUnRaw > 0 ? roundWeightKg(pUnRaw) : 0.00045;

    const refParsed = parseSheetNumber(row[actualRefIdx]);
    const ref = !isNaN(refParsed) && refParsed > 0 ? Math.round(refParsed) : 18000;

    const pShRaw = parseSheetNumber(row[actualPoidsShIdx]);
    const pSh = !isNaN(pShRaw) && pShRaw >= 0 ? pShRaw : 0;

    const qteParsed = parseSheetNumber(row[actualQteIdx]);
    let qte = !isNaN(qteParsed) && qteParsed > 0 ? Math.round(qteParsed) : 0;
    if (qte <= 0) {
      qte = pUn > 0 ? Math.round(pSh / pUn) : 0;
    }

    const tempsRaw = tempsIdx !== -1 ? parseSheetNumber(row[tempsIdx]) : NaN;
    const tempsTravail = !isNaN(tempsRaw) && tempsRaw > 0
      ? Math.min(MAX_WORK_HOURS, parseFloat(tempsRaw.toFixed(2)))
      : MAX_WORK_HOURS;

    const defectRaw = defectIdx !== -1 ? parseSheetNumber(row[defectIdx]) : NaN;
    const defectKg = !isNaN(defectRaw) && defectRaw >= 0 ? roundWeightKg(defectRaw) : 0;

    let prod = parseSheetNumber(row[actualProdIdx]);
    if (isNaN(prod)) {
      prod = calculateProductivityWithTime(qte, ref, tempsTravail);
    } else if (prod > 0 && prod <= 1.5 && String(row[actualProdIdx] || '').includes('%') === false && qte > 0 && ref > 0 && (qte / ref) > 0.1) {
      // Si Google Sheets a exporté un pourcentage brut en décimal (ex: 0.4625 pour 46.25%)
      prod = prod * 100;
    }

    records.push({
      id: idVal,
      date: dateVal,
      shift: (['Matin', 'Après-midi', 'Nuit'].includes(shiftVal) ? shiftVal : 'Matin') as 'Matin' | 'Après-midi' | 'Nuit',
      nomOperateur: opVal,
      size: sizeVal,
      typeCutt: typeVal,
      poidsUn: pUn,
      productionRefCutt: ref,
      poidsShCutt: pSh,
      quantiteCutt: qte,
      tempsTravail,
      defectKg,
      productiviteCutt: parseFloat(prod.toFixed(2)),
      notes: String(row[actualNotesIdx] ?? '').trim() || undefined,
      createdAt: new Date().toISOString(),
    });
  }

  return records;
}

export function rowsToTapringRecords(rows: string[][]): ProductionTapringRecord[] {
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);

  // Détection stricte de la colonne ID
  let idIdx = headers.findIndex(
    (h) => h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h === 'lot' || h.startsWith('id_') || h.endsWith('_id')
  );

  if (idIdx === -1 && rows.length > 1 && rows[1][0] !== undefined && /^\d+$/.test(String(rows[1][0]).trim())) {
    idIdx = 0;
  }

  const dateIdx = headers.findIndex((h) => h.includes('date') && !h.includes('enr') && !h.includes('created') && !h.includes('timestamp'));
  const shiftIdx = headers.findIndex((h) => h.includes('shift') || h.includes('poste') || h.includes('equipe') || h.includes('tour'));
  const opIdx = headers.findIndex((h) => !isOperatorCountHeader(h) && (h.includes('operat') || h.includes('agent') || h.includes('nom')) && !h.includes('poids'));
  const sizeIdx = headers.findIndex((h) => h.includes('size') || h.includes('pouce') || h.includes('diametr') || h.includes('calibr'));
  const poidsUnIdx = headers.findIndex((h) => h.includes('poidsun') || h.includes('unitaire') || h.includes('poidsu'));
  const refIdx = headers.findIndex((h) => (h.includes('ref') || h.includes('standard') || h.includes('objectif')) && !h.includes('refid'));
  const poidsShIdx = headers.findIndex((h) => (h.includes('sh') || h.includes('pesee') || h.includes('poidssh') || h.includes('sortie')) && !h.includes('shift'));
  const qteIdx = headers.findIndex((h) => h.includes('quantit') || h.includes('qte') || h.includes('pcs') || h.includes('piece'));
  const tempsIdx = headers.findIndex(
    (h) =>
      (h.includes('tempstravail') ||
        h.includes('temps') ||
        h.includes('duree') ||
        h.includes('heure') ||
        h.includes('worktime') ||
        h.includes('hours')) &&
      !h.includes('enr') &&
      !h.includes('created') &&
      !h.includes('timestamp')
  );
  const defectIdx = headers.findIndex(
    (h) =>
      h.includes('defect') ||
      h.includes('rebut') ||
      h.includes('dechet') ||
      h.includes('scrap') ||
      h.includes('defaut')
  );
  const prodIdx = headers.findIndex((h) => h.includes('productiv') || h.includes('rendement') || h.includes('taux') || h.includes('pourcent') || h.includes('%'));
  const notesIdx = headers.findIndex((h) => h.includes('note') || h.includes('remarq') || h.includes('obs'));

  const actualIdIdx = idIdx !== -1 ? idIdx : 0;
  const actualDateIdx = dateIdx !== -1 ? dateIdx : (idIdx === 0 ? 1 : 0);
  const actualShiftIdx = shiftIdx !== -1 ? shiftIdx : (idIdx === 0 ? 2 : 1);
  const actualOpIdx = opIdx !== -1 ? opIdx : (idIdx === 0 ? 3 : 2);
  const actualSizeIdx = sizeIdx !== -1 ? sizeIdx : (idIdx === 0 ? 4 : 3);
  const actualPoidsUnIdx = poidsUnIdx !== -1 ? poidsUnIdx : (idIdx === 0 ? 5 : 4);
  const actualPoidsShIdx = poidsShIdx !== -1 ? poidsShIdx : (idIdx === 0 ? 6 : 5);
  const actualQteIdx = qteIdx !== -1 ? qteIdx : (idIdx === 0 ? 7 : 6);
  const actualRefIdx = refIdx !== -1 ? refIdx : (idIdx === 0 ? 8 : 7);
  const actualProdIdx = prodIdx !== -1 ? prodIdx : (idIdx === 0 ? 9 : 8);
  const actualNotesIdx = notesIdx !== -1 ? notesIdx : (idIdx === 0 ? 10 : 9);

  const records: ProductionTapringRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0 || row.every((c) => !c)) continue;

    const idVal = cleanRecordId(idIdx !== -1 ? row[actualIdIdx] : '', records.length + 1);
    const dateVal = normalizeSheetDate(row[actualDateIdx]);
    const shiftVal = String(row[actualShiftIdx] ?? '').trim() || 'Matin';
    const opVal = String(row[actualOpIdx] ?? '').trim() || 'Opérateur';
    const rawSizeVal = String(row[actualSizeIdx] ?? '').trim();
    const sizeVal = rawSizeVal ? normalizeSize(rawSizeVal) : '1/4"';

    const pUnRaw = parseSheetNumber(row[actualPoidsUnIdx]);
    const pUn = !isNaN(pUnRaw) && pUnRaw > 0 ? roundWeightKg(pUnRaw) : 0.00045;

    const refParsed = parseSheetNumber(row[actualRefIdx]);
    const ref = !isNaN(refParsed) && refParsed > 0 ? Math.round(refParsed) : 14000;

    const pShRaw = parseSheetNumber(row[actualPoidsShIdx]);
    const pSh = !isNaN(pShRaw) && pShRaw >= 0 ? pShRaw : 0;

    const qteParsed = parseSheetNumber(row[actualQteIdx]);
    let qte = !isNaN(qteParsed) && qteParsed > 0 ? Math.round(qteParsed) : 0;
    if (qte <= 0) {
      qte = pUn > 0 ? Math.round(pSh / pUn) : 0;
    }

    const tempsRaw = tempsIdx !== -1 ? parseSheetNumber(row[tempsIdx]) : NaN;
    const tempsTravail = !isNaN(tempsRaw) && tempsRaw > 0
      ? Math.min(MAX_WORK_HOURS, parseFloat(tempsRaw.toFixed(2)))
      : MAX_WORK_HOURS;

    const defectRaw = defectIdx !== -1 ? parseSheetNumber(row[defectIdx]) : NaN;
    const defectKg = !isNaN(defectRaw) && defectRaw >= 0 ? roundWeightKg(defectRaw) : 0;

    let prod = parseSheetNumber(row[actualProdIdx]);
    if (isNaN(prod)) {
      prod = calculateProductivityWithTime(qte, ref, tempsTravail);
    } else if (prod > 0 && prod <= 1.5 && String(row[actualProdIdx] || '').includes('%') === false && qte > 0 && ref > 0 && (qte / ref) > 0.1) {
      prod = prod * 100;
    }

    records.push({
      id: idVal,
      date: dateVal,
      shift: (['Matin', 'Après-midi', 'Nuit'].includes(shiftVal) ? shiftVal : 'Matin') as 'Matin' | 'Après-midi' | 'Nuit',
      nomOperateur: opVal,
      size: sizeVal,
      poidsUn: pUn,
      productionRefTap: ref,
      poidsShTap: pSh,
      quantiteTap: qte,
      tempsTravail,
      defectKg,
      productiviteTap: parseFloat(prod.toFixed(2)),
      notes: String(row[actualNotesIdx] ?? '').trim() || undefined,
      createdAt: new Date().toISOString(),
    });
  }

  return records;
}


export function rowsToShrinkingRecords(rows: string[][]): ProductionShrinkingRecord[] {
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);

  let idIdx = headers.findIndex(
    (h) => h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h.startsWith('id_') || h.endsWith('_id')
  );
  if (idIdx === -1 && rows.length > 1 && rows[1][0] !== undefined && /^\d+$/.test(String(rows[1][0]).trim())) {
    idIdx = 0;
  }

  const dateIdx = headers.findIndex((h) => h.includes('date') && !h.includes('enr') && !h.includes('created') && !h.includes('timestamp'));
  const lotIdx = headers.findIndex((h) => h.includes('lotwelding') || h.includes('welding') || (h.includes('lot') && !h.includes('id')));
  const shiftIdx = headers.findIndex((h) => h.includes('shift') || h.includes('poste') || h.includes('equipe') || h.includes('tour'));
  const opIdx = headers.findIndex((h) => !isOperatorCountHeader(h) && (h.includes('operat') || h.includes('agent') || h.includes('nom')) && !h.includes('poids'));
  const sizeIdx = headers.findIndex((h) => h.includes('size') || h.includes('pouce') || h.includes('diametr') || h.includes('calibr'));
  const longueurIdx = headers.findIndex((h) => (h.includes('longueur') || h.includes('metre') || h.includes('length')) && !h.includes('ref'));
  const refIdx = headers.findIndex((h) => (h.includes('quantiteref') || h.includes('qteref') || h.includes('ref') || h.includes('standard') || h.includes('objectif')) && !h.includes('refid'));
  const qteIdx = headers.findIndex((h) => (h.includes('quantit') || h.includes('qte') || h.includes('pcs') || h.includes('piece')) && !h.includes('ref'));
  const tempsIdx = headers.findIndex(
    (h) =>
      (h.includes('heuretravail') ||
        h.includes('tempstravail') ||
        h.includes('temps') ||
        h.includes('duree') ||
        h.includes('heure') ||
        h.includes('worktime') ||
        h.includes('hours')) &&
      !h.includes('enr') &&
      !h.includes('created') &&
      !h.includes('timestamp')
  );
  const defectIdx = headers.findIndex(
    (h) =>
      h.includes('defect') ||
      h.includes('rebut') ||
      h.includes('dechet') ||
      h.includes('scrap') ||
      h.includes('defaut')
  );
  const prodIdx = headers.findIndex((h) => h.includes('productiv') || h.includes('rendement') || h.includes('taux') || h.includes('pourcent') || h.includes('%'));
  const notesIdx = headers.findIndex((h) => h.includes('remarq') || h.includes('note') || h.includes('obs'));

  const hasIdOffset = idIdx === 0;
  const actualIdIdx = idIdx !== -1 ? idIdx : 0;
  const actualDateIdx = dateIdx !== -1 ? dateIdx : (hasIdOffset ? 1 : 0);
  const actualLotIdx = lotIdx !== -1 ? lotIdx : (hasIdOffset ? 2 : 1);
  const actualShiftIdx = shiftIdx !== -1 ? shiftIdx : (hasIdOffset ? 3 : 2);
  const actualOpIdx = opIdx !== -1 ? opIdx : (hasIdOffset ? 4 : 3);
  const actualSizeIdx = sizeIdx !== -1 ? sizeIdx : (hasIdOffset ? 5 : 4);
  const actualLongueurIdx = longueurIdx;
  const actualRefIdx = refIdx !== -1 ? refIdx : (hasIdOffset ? 6 : 5);
  const actualQteIdx = qteIdx !== -1 ? qteIdx : (hasIdOffset ? 7 : 6);
  const actualTempsIdx = tempsIdx !== -1 ? tempsIdx : (hasIdOffset ? 8 : 7);
  const actualDefectIdx = defectIdx !== -1 ? defectIdx : (hasIdOffset ? 9 : 8);
  const actualProdIdx = prodIdx !== -1 ? prodIdx : (hasIdOffset ? 10 : 9);
  const actualNotesIdx = notesIdx !== -1 ? notesIdx : (hasIdOffset ? 11 : 10);

  const records: ProductionShrinkingRecord[] = [];
  const defaultParams = ensureStandardParametres();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0 || row.every((c) => !c)) continue;

    const idVal = cleanRecordId(idIdx !== -1 ? row[actualIdIdx] : '', records.length + 1);
    const dateVal = normalizeSheetDate(row[actualDateIdx]);
    const lotWelding = String(row[actualLotIdx] ?? '').trim() || '-';
    const shiftVal = String(row[actualShiftIdx] ?? '').trim() || 'Matin';
    const opVal = String(row[actualOpIdx] ?? '').trim() || 'Opérateur';
    const rawSizeVal = String(row[actualSizeIdx] ?? '').trim();
    const sizeVal = rawSizeVal ? normalizeSize(rawSizeVal) : '1/4"';

    const longueurRaw = actualLongueurIdx !== -1 ? parseSheetNumber(row[actualLongueurIdx]) : NaN;
    const longueurMetre = !isNaN(longueurRaw) && longueurRaw >= 0 ? parseFloat(longueurRaw.toFixed(2)) : 0;

    const matchedParam = defaultParams.find((d) => d.size === sizeVal);
    const refParsed = parseSheetNumber(row[actualRefIdx]);
    const ref = !isNaN(refParsed) && refParsed > 0
      ? Math.round(refParsed)
      : (matchedParam?.productionRefShrinking || matchedParam?.productionRefTapring || 14000);

    const qteParsed = parseSheetNumber(row[actualQteIdx]);
    const qte = !isNaN(qteParsed) && qteParsed >= 0 ? Math.round(qteParsed) : 0;

    const tempsRaw = actualTempsIdx !== -1 ? parseSheetNumber(row[actualTempsIdx]) : NaN;
    const tempsTravail = !isNaN(tempsRaw) && tempsRaw > 0
      ? Math.min(MAX_WORK_HOURS, parseFloat(tempsRaw.toFixed(2)))
      : MAX_WORK_HOURS;

    const defectRaw = actualDefectIdx !== -1 ? parseSheetNumber(row[actualDefectIdx]) : NaN;
    const defect = !isNaN(defectRaw) && defectRaw >= 0 ? parseFloat(defectRaw.toFixed(2)) : 0;

    let prod = parseSheetNumber(row[actualProdIdx]);
    if (isNaN(prod)) {
      prod = calculateProductivityWithTime(qte, ref, tempsTravail);
    } else if (
      prod > 0 &&
      prod <= 1.5 &&
      String(row[actualProdIdx] || '').includes('%') === false &&
      qte > 0 &&
      ref > 0 &&
      qte / ref > 0.1
    ) {
      prod = prod * 100;
    }

    records.push({
      id: idVal,
      date: dateVal,
      lotWelding,
      shift: (['Matin', 'Après-midi', 'Nuit'].includes(shiftVal) ? shiftVal : 'Matin') as
        | 'Matin'
        | 'Après-midi'
        | 'Nuit',
      nomOperateur: opVal,
      size: sizeVal,
      longueurMetre,
      productionRefShrinking: ref,
      quantiteShrinking: qte,
      tempsTravail,
      defect,
      productiviteShrinking: parseFloat(prod.toFixed(2)),
      notes: String(row[actualNotesIdx] ?? '').trim() || undefined,
      createdAt: new Date().toISOString(),
    });
  }

  return records;
}


export function rowsToParametres(rows: string[][]): SizeParameter[] {
  if (rows.length < 2) return ensureStandardParametres();
  const headers = rows[0].map(normalizeHeader);

  const getColIdx = (aliases: string[], fallbackIdx: number): number => {
    const found = headers.findIndex((h) => aliases.some((a) => h.includes(a)));
    return found !== -1 ? found : fallbackIdx;
  };

  const sizeIdx = getColIdx(['size', 'pouce', 'diametre', 'taille', 'calibre'], 0);
  const equivIdx = getColIdx(['equivalent', 'equiv', 'mm', 'metrique'], 1);
  const pUnIdx = getColIdx(['poidsun', 'unitaire', 'poid', 'fix', 'weight', 'poids'], 2);
  const refCuttIdx = getColIdx(['cutting', 'cutt', 'decoup'], 3);
  const refTapIdx = getColIdx(['tapring', 'tap', 'effil'], 4);
  const refShrinkIdx = headers.findIndex((h) => h.includes('shrink'));
  const typesIdx = getColIdx(['type', 'coupe', 'autorise'], refShrinkIdx !== -1 ? 6 : 5);
  const descIdx = getColIdx(['desc', 'info', 'note'], refShrinkIdx !== -1 ? 7 : 6);

  const params: SizeParameter[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0 || row[sizeIdx] === undefined || row[sizeIdx] === null || String(row[sizeIdx]).trim() === '') continue;

    const rawSize = String(row[sizeIdx]).trim();
    if (!rawSize || rawSize.toLowerCase() === 'size' || (rawSize.toLowerCase().includes('pouce') && !rawSize.match(/[0-9]/))) {
      continue;
    }

    const size = normalizeSize(rawSize);
    const equiv = String(row[equivIdx] ?? '').trim();

    // Décodage intelligent du poids unitaire en Kg (précision jusqu'à 5 décimales)
    const pUnRawStr = String(row[pUnIdx] ?? '').replace(/[^0-9.,]/g, '').replace(',', '.');
    const pUnParsed = parseFloat(pUnRawStr);
    const defaultForSize = DEFAULT_PARAMETRES.find((d) => d.size === size);
    const pUn = !isNaN(pUnParsed) && pUnParsed > 0 ? roundWeightKg(pUnParsed) : (defaultForSize?.poidsUnitaire || 0.00045);

    // Décodage des objectifs de référence (ex: "18,000", "15 000", "12.000")
    const refCuttRaw = parseInt(String(row[refCuttIdx] ?? '').replace(/[^0-9]/g, ''), 10);
    const refCutt = !isNaN(refCuttRaw) && refCuttRaw > 0 ? refCuttRaw : (defaultForSize?.productionRefCutting || 18000);

    const refTapRaw = parseInt(String(row[refTapIdx] ?? '').replace(/[^0-9]/g, ''), 10);
    const refTap = !isNaN(refTapRaw) && refTapRaw > 0 ? refTapRaw : (defaultForSize?.productionRefTapring || 14000);

    const refShrinkRaw =
      refShrinkIdx !== -1
        ? parseInt(String(row[refShrinkIdx] ?? '').replace(/[^0-9]/g, ''), 10)
        : NaN;
    const refShrink =
      !isNaN(refShrinkRaw) && refShrinkRaw > 0
        ? refShrinkRaw
        : (defaultForSize?.productionRefShrinking || refTap);

    const typesRaw = String(row[typesIdx] ?? '').trim() || defaultForSize?.typesCuttAllow?.join(', ') || 'Coupe tube, Cutting Saw';
    const rawTypesArr = typesRaw.split(/[,;/]+/).map((s) => s.trim()).filter(Boolean);
    const typesArr = rawTypesArr.filter((t) => !isLegacyCuttType(t));

    params.push({
      id: `param-${size.replace(/[^a-zA-Z0-9]/g, '')}`,
      size,
      poidsUnitaire: pUn,
      productionRefCutting: refCutt,
      productionRefTapring: refTap,
      productionRefShrinking: refShrink,
      diametreMm: defaultForSize?.diametreMm || 6.35,
      equivalentMm: equiv || defaultForSize?.equivalentMm || '',
      colorTheme: defaultForSize?.colorTheme || 'blue',
      typesCuttAllow: typesArr.length > 0 ? typesArr : ['Coupe tube', 'Cutting Saw'],
      description: String(row[descIdx] ?? '').trim() || defaultForSize?.description || `Calibre ${size}`,
    });
  }

  return ensureStandardParametres(params);
}

export function rowsToOperateurRecords(rows: string[][]): OperateurRecord[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map(normalizeHeader);

  const getColIdx = (aliases: string[], fallbackIdx: number): number => {
    const found = headers.findIndex((h) => aliases.some((a) => h.includes(a)));
    return found !== -1 ? found : fallbackIdx;
  };

  const idIdx = getColIdx(['id', 'code'], 0);
  const nomIdx = getColIdx(['nom', 'operateur', 'name'], 1);
  const matIdx = getColIdx(['matricule', 'badge'], 2);
  const posteIdx = getColIdx(['poste', 'role', 'fonction'], 3);
  const statutIdx = getColIdx(['statut', 'actif', 'etat'], 4);

  const ops: OperateurRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;
    const nom = String(row[nomIdx] ?? row[0] ?? '').trim();
    if (!nom || nom.toLowerCase() === 'nom_operateur' || nom.toLowerCase() === 'nom') continue;
    if (isCombinedOperatorTeam(nom)) continue;

    ops.push({
      id: String(row[idIdx] ?? '').trim() || `op-${i}-${Date.now()}`,
      nom,
      matricule: String(row[matIdx] ?? '').trim() || `OP-${100 + i}`,
      poste: String(row[posteIdx] ?? '').trim() || 'Opérateur Production',
      statut: String(row[statutIdx] ?? '').toLowerCase().includes('inact') ? 'Inactif' : 'Actif',
    });
  }
  return ops;
}

export function rowsToTypeCuttRecords(rows: string[][]): TypeCuttRecord[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map(normalizeHeader);

  const getColIdx = (aliases: string[], fallbackIdx: number): number => {
    const found = headers.findIndex((h) => aliases.some((a) => h.includes(a)));
    return found !== -1 ? found : fallbackIdx;
  };

  const idIdx = getColIdx(['id', 'code'], 0);
  const nomIdx = getColIdx(['type', 'coupe', 'cutt'], 1);
  const descIdx = getColIdx(['desc', 'info', 'note'], 2);
  const calIdx = getColIdx(['calibre', 'size', 'diametre'], 3);
  const statutIdx = getColIdx(['statut', 'actif'], 4);

  const types: TypeCuttRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;
    const nom = String(row[nomIdx] ?? row[0] ?? '').trim();
    if (!nom || nom.toLowerCase() === 'type_cutt' || nom.toLowerCase() === 'type') continue;

    types.push({
      id: String(row[idIdx] ?? '').trim() || `type-${i}-${Date.now()}`,
      nom,
      description: String(row[descIdx] ?? '').trim() || 'Type de coupe',
      calibresCompatibles: String(row[calIdx] ?? '').trim() || '1/4", 3/8", 1/2", 5/8"',
      statut: String(row[statutIdx] ?? '').toLowerCase().includes('inact') ? 'Inactif' : 'Actif',
    });
  }
  return types;
}

// Validateurs de signature d'en-têtes CSV pour contrer le repli silencieux GVIZ vers le 1er onglet (gid=0)
function isValidCuttingHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 3) return false;
  const hasProdMarker = norm.some((h) => h.includes('date') || h.includes('shift') || h.includes('operat') || h.includes('poidssh') || h.includes('quantit'));
  const hasCuttingMarker = norm.some((h) => h.includes('typecutt') || h.includes('poidsshcutt') || h.includes('quantitecutt') || h.includes('productionrefcutt') || h.includes('productivitecutt') || (h.includes('cutt') && !h.includes('productionrefcutting')));
  const isTapring = norm.some((h) => h.includes('poidsshtap') || h.includes('quantitetap') || h.includes('productionreftap') || h.includes('productivitetap'));
  const isShrinking = norm.some((h) => h.includes('lotwelding') || h.includes('welding') || h.includes('shrink'));
  const isParams = norm.some((h) => h.includes('equivalent') || h.includes('typescoupeautorises') || h.includes('productionrefcutting'));
  const isRefOnly = norm.some((h) => h.includes('matricule') || h.includes('calibrescompatibles'));
  if (isTapring || isShrinking || isParams || isRefOnly) return false;
  return hasCuttingMarker || (hasProdMarker && norm.some((h) => h.includes('size') || h.includes('pouce')));
}

function isValidTapringHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 3) return false;
  const isCutting = norm.some((h) => h.includes('typecutt') || h.includes('poidsshcutt') || h.includes('quantitecutt'));
  const isShrinking = norm.some((h) => h.includes('lotwelding') || h.includes('welding') || h.includes('shrink'));
  const isParams = norm.some((h) => h.includes('equivalent') || h.includes('typescoupeautorises') || h.includes('productionrefcutting'));
  const isRefOnly = norm.some((h) => h.includes('matricule') || h.includes('calibrescompatibles'));
  if (isCutting || isShrinking || isParams || isRefOnly) return false;
  const hasTapMarker = norm.some((h) => h.includes('tap') || h.includes('effil'));
  const hasProdMarker = norm.some((h) => h.includes('date') || h.includes('shift') || h.includes('operat') || h.includes('poidssh') || h.includes('quantit'));
  return hasTapMarker && hasProdMarker;
}

function isValidShrinkingHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 3) return false;
  const isCutting = norm.some((h) => h.includes('typecutt') || h.includes('poidsshcutt') || h.includes('quantitecutt'));
  const isTapring = norm.some((h) => h.includes('poidsshtap') || h.includes('quantitetap') || h.includes('productionreftap'));
  const isParams = norm.some((h) => h.includes('equivalent') || h.includes('typescoupeautorises') || h.includes('productionrefcutting'));
  const isRefOnly = norm.some((h) => h.includes('matricule') || h.includes('calibrescompatibles'));
  if (isCutting || isTapring || isParams || isRefOnly) return false;
  const hasShrinkMarker = norm.some((h) => h.includes('lotwelding') || h.includes('welding') || h.includes('shrink'));
  const hasProdMarker = norm.some((h) => h.includes('date') || h.includes('shift') || h.includes('operat') || h.includes('quantit'));
  return hasShrinkMarker && hasProdMarker;
}

function isValidParamsHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 3) return false;
  const hasSize = norm.some((h) => h.includes('size') || h.includes('pouce') || h.includes('calibre'));
  const hasParamCols = norm.some((h) => h.includes('poidsun') || h.includes('poids') || h.includes('equivalent') || h.includes('cutting') || h.includes('tapring'));
  const isProdLog = norm.some((h) => h.includes('shift') || h.includes('nomoperateur') || h.includes('poidssh') || h.includes('lotwelding'));
  return hasSize && hasParamCols && !isProdLog;
}

function isValidOperateursHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 2) return false;
  const hasName = norm.some((h) => h.includes('nom') || h.includes('operat'));
  const hasOpMeta = norm.some((h) => h.includes('matricule') || h.includes('poste') || h.includes('statut'));
  const isProdLog = norm.some((h) => h.includes('size') || h.includes('poidssh') || h.includes('date') || h.includes('lotwelding'));
  return hasName && hasOpMeta && !isProdLog;
}

function isValidTypesCuttHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeader);
  if (norm.length < 2) return false;
  const hasType = norm.some((h) => h.includes('type') || h.includes('cutt') || h.includes('coupe'));
  const hasTypeMeta = norm.some((h) => h.includes('desc') || h.includes('calibr') || h.includes('statut'));
  const isProdLog = norm.some((h) => h.includes('date') || h.includes('poidssh') || h.includes('nomoperateur') || h.includes('matricule'));
  return hasType && hasTypeMeta && !isProdLog;
}

// Fonction de synchronisation bidirectionnelle : lecture réelle de la feuille Google Sheets
export async function syncFromGoogleSheet(config: LinkedSheetConfig): Promise<{
  success: boolean;
  message: string;
  cuttingRecords?: ProductionCuttingRecord[];
  tapringRecords?: ProductionTapringRecord[];
  shrinkingRecords?: ProductionShrinkingRecord[];
  parametres?: SizeParameter[];
  operateursRecords?: OperateurRecord[];
  cuttTypesRecords?: TypeCuttRecord[];
  operateursNames?: string[];
  cuttTypesNames?: string[];
  detectedSheetNames?: {
    cutting?: string;
    tapring?: string;
    shrinking?: string;
    params?: string;
    operateurs?: string;
    typesCutt?: string;
  };
  allSheetsInWorkbook?: string[];
  source: 'WEBHOOK' | 'GVIZ' | 'NONE';
  isAccessRestricted?: boolean;
}> {
  if (!config.spreadsheetId && !config.webhookUrl) {
    return {
      success: false,
      message: 'Aucun identifiant de feuille Google Sheets ou URL Webhook configuré.',
      source: 'NONE',
    };
  }

  let webhookFetchFailed = false;
  let webhookFailureReason = '';

  // Helper GVIZ avec validation stricte des en-têtes
  const fetchAllViaGviz = async () => {
    if (!config.spreadsheetId) return null;

    const tryFetchWithFallbacks = async (
      configuredName: string,
      fallbacks: string[],
      headerValidator: (headers: string[]) => boolean
    ): Promise<{ usedName: string; rows: string[][]; matched: boolean }> => {
      const candidates = [
        configuredName,
        ...fallbacks.filter((f) => f.toLowerCase() !== configuredName.toLowerCase()),
      ];
      for (const candidate of candidates) {
        if (!candidate) continue;
        try {
          const csv = await fetchSheetCsvSmart(config.spreadsheetId!, candidate);
          if (csv && csv.trim().length > 0 && !csv.includes('ACCES_RESTREINT')) {
            const parsed = parseCSVText(csv);
            if (parsed.length >= 1 && headerValidator(parsed[0])) {
              return { usedName: candidate, rows: parsed, matched: true };
            }
          }
        } catch (e: any) {
          if (e?.message === 'ACCES_RESTREINT') throw e;
        }
      }
      return { usedName: configuredName, rows: [], matched: false };
    };

    const [cuttRes, tapRes, shrinkRes, paramRes, opRes, typeRes] = await Promise.all([
      tryFetchWithFallbacks(
        config.sheetNameCutting || 'Production_Cutting',
        [
          'Production_Cutting',
          'Cutting',
          'Cutting_12cm',
          'Production Cutting',
          'Suivi_Cutting',
          'Découpe',
          'Decoupe',
          'Coupe',
          'Feuille 1',
          'Feuille1',
          'Sheet1',
          'Sheet 1',
          'Feuille 2',
          'Feuille2',
          'Sheet2',
        ],
        isValidCuttingHeaders
      ),
      tryFetchWithFallbacks(
        config.sheetNameTapring || 'Production_Tapring',
        [
          'Production_Tapring',
          'Tapring',
          'Taprime',
          'Production Tapring',
          'Effilage',
          'Feuille 2',
          'Feuille2',
          'Sheet2',
          'Feuille 3',
          'Feuille3',
          'Sheet3',
        ],
        isValidTapringHeaders
      ),
      tryFetchWithFallbacks(
        config.sheetNameShrinking || 'Shrinking',
        [
          'Shrinking',
          'Production_Shrinking',
          'Production Shrinking',
          'Shrink',
          'Feuille 6',
          'Sheet6',
        ],
        isValidShrinkingHeaders
      ),
      tryFetchWithFallbacks(
        config.sheetNameParams || 'Parametres_Production',
        [
          'Parametres_Production',
          'Paramtres_Production',
          'Paramètres_Production',
          'Paramètres',
          'Parametres',
          'Paramtres',
          'Params',
          'Poids',
          'Poids_Unitaires',
          'Poids unitaires',
          'Poids_Un',
          'Configuration',
          'Feuille 1',
          'Feuille 3',
          'Sheet 3',
          'Feuille3',
          'Sheet3',
        ],
        isValidParamsHeaders
      ),
      tryFetchWithFallbacks(
        config.sheetNameOperateurs || 'Operateurs',
        [
          'Operateurs',
          'Opérateurs',
          'Operateurs_Production',
          'Noms_Operateurs',
          'Personnel',
          'Feuille 4',
          'Sheet4',
        ],
        isValidOperateursHeaders
      ),
      tryFetchWithFallbacks(
        config.sheetNameTypesCutt || 'Types_Coupe',
        [
          'Types_Coupe',
          'Type_Cutt',
          'Types_de_coupe',
          'Types Coupe',
          'Types',
          'Feuille 5',
          'Sheet5',
        ],
        isValidTypesCuttHeaders
      ),
    ]);

    return { cuttRes, tapRes, shrinkRes, paramRes, opRes, typeRes };
  };

  // 1. Essai prioritaire : Via l'URL Webhook Google Apps Script (Lecture directe même sur feuille privée)
  if (config.webhookUrl && config.webhookUrl.startsWith('http')) {
    try {
      const url = `${config.webhookUrl}${config.webhookUrl.includes('?') ? '&' : '?'}action=GET_DATA&t=${Date.now()}`;
      const proxyRes = await sendProxyRequest(url, 'GET');

      if (proxyRes.isAuthError) {
        webhookFetchFailed = true;
        webhookFailureReason =
          'Apps Script est en mode privé ("Moi uniquement"). Déployez avec "Qui a accès : Tout le monde" (Anyone).';
      } else if (proxyRes.success && proxyRes.data) {
        let json = typeof proxyRes.data === 'object' ? proxyRes.data : null;
        if (!json && typeof proxyRes.data === 'string') {
          try {
            json = JSON.parse(proxyRes.data);
          } catch {}
        }
        if (json && json.status === 'success') {
          const getProp = (obj: any, keys: string[], excludeSubstrings: string[] = []) => {
            if (!obj) return '';
            const objKeys = Object.keys(obj);
            // 1. Correspondance exacte prioritaire
            for (const key of keys) {
              const normKey = normalizeHeader(key);
              const exact = objKeys.find((k) => normalizeHeader(k) === normKey);
              if (exact && obj[exact] !== undefined && obj[exact] !== null && String(obj[exact]).trim() !== '') {
                return String(obj[exact]);
              }
            }
            // 2. Correspondance partielle sécurisée
            for (const key of keys) {
              const normKey = normalizeHeader(key);
              const matched = objKeys.find((k) => {
                const nk = normalizeHeader(k);
                if (excludeSubstrings.some((ex) => nk.includes(ex))) return false;
                return nk.includes(normKey);
              });
              if (matched && obj[matched] !== undefined && obj[matched] !== null && String(obj[matched]).trim() !== '') {
                return String(obj[matched]);
              }
            }
            return '';
          };

          const cuttingRows: string[][] = Array.isArray(json.cutting)
            ? [
                ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Type_Cutt', 'Poids_Un', 'Poids_SH_Cutt', 'Quantite_Cutt', 'Production_Ref_Cutt', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt', 'Notes'],
                ...json.cutting.map((r: any, idx: number) => [
                  getProp(r, ['id', 'num', 'numero', 'code', 'lot'], ['poids', 'quantit', 'productiv']) || String(idx + 1),
                  getProp(r, ['date', 'jour'], ['enreg', 'created']),
                  getProp(r, ['shift', 'poste', 'equipe']),
                  getProp(r, ['nomoperateur', 'operat', 'agent', 'nom'], ['poids', 'nboperat', 'nbroperat', 'nbreoperat', 'nbagent', 'nombre', 'count', 'effectif', 'nbop']),
                  getProp(r, ['size', 'pouce', 'diametr', 'calibr']),
                  getProp(r, ['typecutt', 'typecoupe', 'type', 'coupe', 'scie'], ['poids', 'ref', 'quantit', 'productiv', 'defect']),
                  getProp(r, ['poidsun', 'unitaire', 'poidsu']),
                  getProp(r, ['poidssh', 'pesee', 'sortie', 'sh'], ['shift', 'poidsun']),
                  getProp(r, ['quantit', 'qte', 'pcs', 'piece']),
                  getProp(r, ['productionref', 'ref', 'standard', 'objectif'], ['refid']),
                  getProp(r, ['tempstravail', 'temps', 'duree', 'heure', 'worktime'], ['date', 'enreg', 'created', 'timestamp']) || '7.25',
                  getProp(r, ['defectkg', 'defect', 'rebut', 'dechet', 'scrap', 'defaut']) || '0',
                  getProp(r, ['productiv', 'rendement', 'taux', 'pourcent']),
                  getProp(r, ['note', 'remarq', 'obs']),
                ]),
              ]
            : [];

          const tapringRows: string[][] = Array.isArray(json.tapring)
            ? [
                ['ID', 'Date', 'Shift', 'Nom_Operateur', 'Size', 'Poids_Un', 'Poids_SH_Tap', 'Quantite_Tap', 'Production_Ref_Tap', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap', 'Notes'],
                ...json.tapring.map((r: any, idx: number) => [
                  getProp(r, ['id', 'num', 'numero', 'code', 'lot'], ['poids', 'quantit', 'productiv']) || String(idx + 1),
                  getProp(r, ['date', 'jour'], ['enreg', 'created']),
                  getProp(r, ['shift', 'poste', 'equipe']),
                  getProp(r, ['nomoperateur', 'operat', 'agent', 'nom'], ['poids', 'nboperat', 'nbroperat', 'nbreoperat', 'nbagent', 'nombre', 'count', 'effectif', 'nbop']),
                  getProp(r, ['size', 'pouce', 'diametr', 'calibr']),
                  getProp(r, ['poidsun', 'unitaire', 'poidsu']),
                  getProp(r, ['poidssh', 'pesee', 'sortie', 'sh'], ['shift', 'poidsun']),
                  getProp(r, ['quantit', 'qte', 'pcs', 'piece']),
                  getProp(r, ['productionref', 'ref', 'standard', 'objectif'], ['refid']),
                  getProp(r, ['tempstravail', 'temps', 'duree', 'heure', 'worktime'], ['date', 'enreg', 'created', 'timestamp']) || '7.25',
                  getProp(r, ['defectkg', 'defect', 'rebut', 'dechet', 'scrap', 'defaut']) || '0',
                  getProp(r, ['productiv', 'rendement', 'taux', 'pourcent']),
                  getProp(r, ['note', 'remarq', 'obs']),
                ]),
              ]
            : [];

          const shrinkingRows: string[][] = Array.isArray(json.shrinking)
            ? [
                ['ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Size', 'Longueur_m', 'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques'],
                ...json.shrinking.map((r: any, idx: number) => [
                  getProp(r, ['id', 'num', 'numero', 'code'], ['poids', 'quantit', 'productiv', 'welding']) || String(idx + 1),
                  getProp(r, ['date', 'jour'], ['enreg', 'created']),
                  getProp(r, ['lotwelding', 'welding', 'lot']),
                  getProp(r, ['shift', 'poste', 'equipe']),
                  getProp(r, ['nomoperateur', 'operat', 'agent', 'nom'], ['poids', 'nboperat', 'nbroperat', 'nbreoperat', 'nbagent', 'nombre', 'count', 'effectif', 'nbop']),
                  getProp(r, ['size', 'pouce', 'diametr', 'calibr']),
                  getProp(r, ['longueurm', 'longueur', 'metre', 'length'], ['ref']) || '0',
                  getProp(r, ['quantiteref', 'qteref', 'productionref', 'ref', 'standard', 'objectif'], ['refid']),
                  getProp(r, ['quantit', 'qte', 'pcs', 'piece'], ['ref']),
                  getProp(r, ['heuretravail', 'tempstravail', 'temps', 'duree', 'heure', 'worktime'], ['date', 'enreg', 'created', 'timestamp']) || '7.25',
                  getProp(r, ['defect', 'rebut', 'dechet', 'scrap', 'defaut']) || '0',
                  getProp(r, ['productiv', 'rendement', 'taux', 'pourcent']),
                  getProp(r, ['remarq', 'note', 'obs']),
                ]),
              ]
            : [];

          let cuttingRecords = rowsToCuttingRecords(cuttingRows);
          let tapringRecords = rowsToTapringRecords(tapringRows);
          let shrinkingRecords = rowsToShrinkingRecords(shrinkingRows);
          let cuttingSheetDetected = json.cuttingSheetUsed;
          let tapringSheetDetected = json.tapringSheetUsed;
          let shrinkingSheetDetected = json.shrinkingSheetUsed;

          const webhookFoundCuttingSheet =
            json.cuttingSheetFound === true ||
            (Array.isArray(json.allSheetsInWorkbook) &&
              typeof json.cuttingSheetUsed === 'string' &&
              json.allSheetsInWorkbook.includes(json.cuttingSheetUsed));
          const webhookFoundTapringSheet =
            json.tapringSheetFound === true ||
            (Array.isArray(json.allSheetsInWorkbook) &&
              typeof json.tapringSheetUsed === 'string' &&
              json.allSheetsInWorkbook.includes(json.tapringSheetUsed));
          const webhookFoundShrinkingSheet =
            json.shrinkingSheetFound === true ||
            (Array.isArray(json.allSheetsInWorkbook) &&
              typeof json.shrinkingSheetUsed === 'string' &&
              json.allSheetsInWorkbook.includes(json.shrinkingSheetUsed));
          const webhookFoundOpSheet =
            json.opSheetFound === true ||
            (Array.isArray(json.allSheetsInWorkbook) &&
              typeof json.operateursSheetUsed === 'string' &&
              json.allSheetsInWorkbook.includes(json.operateursSheetUsed));
          const webhookFoundTypeSheet =
            json.typeSheetFound === true ||
            (Array.isArray(json.allSheetsInWorkbook) &&
              typeof json.typesCuttSheetUsed === 'string' &&
              json.allSheetsInWorkbook.includes(json.typesCuttSheetUsed));

          const needGvizForCutting = !webhookFoundCuttingSheet && cuttingRecords.length === 0;
          const needGvizForTapring = !webhookFoundTapringSheet && tapringRecords.length === 0;
          const needGvizForShrinking = !webhookFoundShrinkingSheet && shrinkingRecords.length === 0;
          const needGvizForOps =
            !webhookFoundOpSheet && (!Array.isArray(json.operateurs) || json.operateurs.length === 0);

          let gvizOpsFromFallback: OperateurRecord[] = [];
          let gvizOpsMatched = false;

          if (
            (needGvizForCutting || needGvizForTapring || needGvizForShrinking || needGvizForOps) &&
            config.spreadsheetId
          ) {
            try {
              const gvizCheck = await fetchAllViaGviz();
              if (gvizCheck) {
                if (needGvizForCutting && gvizCheck.cuttRes.matched && gvizCheck.cuttRes.rows.length > 1) {
                  const gvizCutt = rowsToCuttingRecords(gvizCheck.cuttRes.rows);
                  if (gvizCutt.length > 0) {
                    cuttingRecords = gvizCutt;
                    cuttingSheetDetected = gvizCheck.cuttRes.usedName;
                  }
                }
                if (needGvizForTapring && gvizCheck.tapRes.matched && gvizCheck.tapRes.rows.length > 1) {
                  const gvizTap = rowsToTapringRecords(gvizCheck.tapRes.rows);
                  if (gvizTap.length > 0) {
                    tapringRecords = gvizTap;
                    tapringSheetDetected = gvizCheck.tapRes.usedName;
                  }
                }
                if (needGvizForShrinking && gvizCheck.shrinkRes.matched && gvizCheck.shrinkRes.rows.length > 1) {
                  const gvizShrink = rowsToShrinkingRecords(gvizCheck.shrinkRes.rows);
                  if (gvizShrink.length > 0) {
                    shrinkingRecords = gvizShrink;
                    shrinkingSheetDetected = gvizCheck.shrinkRes.usedName;
                  }
                }
                if (needGvizForOps && gvizCheck.opRes.matched) {
                  gvizOpsMatched = true;
                  if (gvizCheck.opRes.rows.length > 1) {
                    gvizOpsFromFallback = rowsToOperateurRecords(gvizCheck.opRes.rows);
                  }
                }
              }
            } catch {
              // Feuille privée ou GVIZ indisponible, on conserve le résultat Webhook
            }
          }

          // Si l'utilisateur n'a pas encore mis à jour son Apps Script pour Shrinking, ne pas écraser ses saisies locales Shrinking
          const shrinkingResult =
            Array.isArray(json.shrinking) || webhookFoundShrinkingSheet || shrinkingRecords.length > 0
              ? shrinkingRecords
              : undefined;

          // Synchroniser les Opérateurs reçus de la feuille (Source de vérité : si supprimé dans Sheets -> supprimé dans l'app)
          let syncedOps: OperateurRecord[] = [];
          if (Array.isArray(json.operateurs) && json.operateurs.length > 0) {
            const pollutedCombined: Array<{ id?: string; nom: string }> = [];
            const opRows: string[][] = [
              ['ID', 'Nom_Operateur', 'Matricule', 'Poste', 'Statut'],
              ...json.operateurs.map((o: any) => {
                const rawId = String(getProp(o, ['id', 'code']) || o?.ID || o?.id || '').trim();
                const rawNom = String(
                  getProp(o, ['nomoperateur', 'operat', 'agent', 'nom', 'name'], ['poids', 'poste', 'matricule', 'statut', 'nboperat', 'nbroperat', 'nbreoperat', 'nbagent', 'nombre', 'count', 'effectif', 'nbop']) ||
                    o?.Nom_Operateur ||
                    o?.nomOperateur ||
                    o?.nom ||
                    o?.Operateur ||
                    ''
                ).trim();
                if (rawNom && isCombinedOperatorTeam(rawNom)) {
                  pollutedCombined.push({ id: rawId || undefined, nom: rawNom });
                }
                return [
                  rawId,
                  rawNom,
                  String(getProp(o, ['matricule', 'badge']) || o?.Matricule || o?.matricule || ''),
                  String(getProp(o, ['poste', 'role', 'fonction']) || o?.Poste_Role || o?.Poste || o?.poste || ''),
                  String(getProp(o, ['statut', 'actif', 'etat']) || o?.Statut || o?.statut || 'Actif'),
                ];
              }),
            ];
            syncedOps = rowsToOperateurRecords(opRows);
            if (pollutedCombined.length > 0 && config.webhookUrl) {
              pollutedCombined.forEach((badOp) => {
                void deleteOperateurFromGoogleSheetWebhook(
                  badOp,
                  config.webhookUrl!,
                  json.operateursSheetUsed || config.sheetNameOperateurs
                );
              });
            }
          } else if (gvizOpsFromFallback.length > 0) {
            syncedOps = gvizOpsFromFallback;
          }

          // Synchroniser les Types de Coupe reçus de la feuille
          let syncedTypes: TypeCuttRecord[] = [];
          if (Array.isArray(json.types_coupe) && json.types_coupe.length > 0) {
            const typeRows: string[][] = [
              ['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut'],
              ...json.types_coupe.map((t: any) => [
                String(t?.ID ?? t?.id ?? ''),
                String(t?.Type_Cutt ?? t?.typeCutt ?? t?.nom ?? t?.Type ?? ''),
                String(t?.Description ?? t?.description ?? ''),
                String(t?.Calibres_Compatibles ?? t?.calibresCompatibles ?? ''),
                String(t?.Statut ?? t?.statut ?? 'Actif'),
              ]),
            ];
            syncedTypes = rowsToTypeCuttRecords(typeRows);
          }

          if (syncedOps.length > 0 || webhookFoundOpSheet || gvizOpsMatched || Array.isArray(json.operateurs)) {
            if (syncedOps.length === 0 && !webhookFoundOpSheet && !gvizOpsMatched) {
              const opsFromProd = new Set<string>();
              cuttingRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
              tapringRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
              shrinkingRecords.forEach((r) => {
                if (!r.nomOperateur) return;
                const parts = parseShrinkingOperateurs(r.nomOperateur);
                if (parts.length > 0) parts.forEach((p) => opsFromProd.add(p));
                else opsFromProd.add(r.nomOperateur);
              });
              syncedOps = Array.from(opsFromProd).map((opName, idx) => ({
                id: `op-sync-${idx + 1}`,
                nom: opName,
                matricule: `OP-${101 + idx}`,
                poste: 'Opérateur Production',
                statut: 'Actif' as const,
              }));
            }
            saveOperateursDetailed(syncedOps);
          } else if (cuttingRecords.length > 0 || tapringRecords.length > 0 || shrinkingRecords.length > 0) {
            const opsFromProd = new Set<string>();
            cuttingRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
            tapringRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
            shrinkingRecords.forEach((r) => {
              if (!r.nomOperateur) return;
              const parts = parseShrinkingOperateurs(r.nomOperateur);
              if (parts.length > 0) parts.forEach((p) => opsFromProd.add(p));
              else opsFromProd.add(r.nomOperateur);
            });
            if (opsFromProd.size > 0) {
              syncedOps = Array.from(opsFromProd).map((opName, idx) => ({
                id: `op-sync-${idx + 1}`,
                nom: opName,
                matricule: `OP-${101 + idx}`,
                poste: 'Opérateur Production',
                statut: 'Actif' as const,
              }));
              saveOperateursDetailed(syncedOps);
            }
          }

          if (syncedTypes.length > 0 || webhookFoundTypeSheet || Array.isArray(json.types_coupe)) {
            if (syncedTypes.length === 0 && !webhookFoundTypeSheet) {
              const typesFromProd = new Set<string>();
              cuttingRecords.forEach((r) => r.typeCutt && typesFromProd.add(r.typeCutt));
              syncedTypes = Array.from(typesFromProd).map((tName, idx) => ({
                id: `cutt-type-sync-${idx + 1}`,
                nom: tName,
                description: 'Type de coupe',
                calibresCompatibles: '1/4", 3/8", 1/2", 5/8"',
                statut: 'Actif' as const,
              }));
            }
            saveCuttTypesDetailed(syncedTypes, true);
          }

          // Synchroniser les Paramètres & Poids unitaires reçus de la feuille
          let syncedParams: SizeParameter[] | undefined = undefined;
          if (Array.isArray(json.parametres) && json.parametres.length > 0) {
            const paramRows: string[][] = [
              ['Size', 'Equivalent', 'Poids_Un', 'Cutting', 'Tapring', 'Shrinking', 'Types', 'Description'],
              ...json.parametres.map((p: any) => [
                String(getProp(p, ['size', 'pouce', 'diametre']) || p?.['Size (Pouces)'] || p?.Size || p?.size || ''),
                String(getProp(p, ['equiv', 'mm']) || p?.['Equivalent (mm)'] || p?.Equivalent || p?.equivalentMm || ''),
                String(getProp(p, ['poids', 'unitaire', 'fix', 'weight']) || p?.['Poids_Un_Fixe (Kg)'] || p?.Poids_Un_Kg || p?.['Poids_Un_Fixe (g)'] || p?.['Poids_Un_Fix'] || p?.Poids_Un_g || p?.Poids_Un || p?.poidsUnitaire || ''),
                String(getProp(p, ['cutting', 'cutt', 'decoup']) || p?.['Production_Ref_Cutting (pcs)'] || p?.Production_Ref_Cutting || p?.productionRefCutting || ''),
                String(getProp(p, ['tapring', 'tap', 'effil']) || p?.['Production_Ref_Tapring (pcs)'] || p?.Production_Ref_Tapring || p?.productionRefTapring || ''),
                String(getProp(p, ['shrinking', 'shrink']) || p?.['Production_Ref_Shrinking (pcs)'] || p?.Production_Ref_Shrinking || p?.productionRefShrinking || ''),
                String(getProp(p, ['type', 'autorise']) || p?.Types_Coupe_Autorises || p?.typesCuttAllow || ''),
                String(getProp(p, ['desc', 'info', 'note']) || p?.Description || p?.description || ''),
              ]),
            ];
            syncedParams = rowsToParametres(paramRows);
            if (syncedParams.length > 0) {
              saveParametres(syncedParams);
            }
          }

          return {
            success: true,
            message: `Données synchronisées avec succès via Google Apps Script (${cuttingRecords.length} Cutting, ${tapringRecords.length} Tapring, ${shrinkingRecords.length} Shrinking, ${syncedParams?.length || 0} Paramètres, ${syncedOps.length} Opérateurs, ${syncedTypes.length} Types de Coupe).`,
            cuttingRecords,
            tapringRecords,
            shrinkingRecords: shrinkingResult,
            parametres: syncedParams,
            operateursRecords: syncedOps,
            cuttTypesRecords: syncedTypes,
            operateursNames: syncedOps.filter((o) => o.statut !== 'Inactif').map((o) => o.nom),
            cuttTypesNames: syncedTypes.filter((t) => t.statut !== 'Inactif').map((t) => t.nom),
            detectedSheetNames: {
              cutting: cuttingSheetDetected,
              tapring: tapringSheetDetected,
              shrinking: shrinkingSheetDetected,
              params: json.paramsSheetUsed,
              operateurs: json.operateursSheetUsed,
              typesCutt: json.typesCuttSheetUsed,
            },
            allSheetsInWorkbook: json.allSheetsInWorkbook,
            source: 'WEBHOOK',
          };
        }
      }
    } catch (webhookErr: any) {
      webhookFetchFailed = true;
      webhookFailureReason = webhookErr?.message || 'Failed to fetch';
      console.warn('Tentative de lecture Webhook Apps Script échouée, bascule vers GVIZ:', webhookErr);
    }
  }

  // 2. Essai : Via l'API Google Sheets Visualization (GVIZ CSV avec détection et validation d'en-têtes)
  if (config.spreadsheetId) {
    try {
      const gviz = await fetchAllViaGviz();
      if (!gviz) {
        return {
          success: false,
          message: 'Identifiant de feuille manquant.',
          source: 'NONE',
        };
      }

      const { cuttRes, tapRes, shrinkRes, paramRes, opRes, typeRes } = gviz;
      const cuttingRows = cuttRes.rows;
      const tapringRows = tapRes.rows;
      const shrinkingRows = shrinkRes.rows;
      const paramRows = paramRes.rows;
      const opRows = opRes.rows;
      const typeRows = typeRes.rows;

      const cuttingRecords = cuttingRows.length > 1 ? rowsToCuttingRecords(cuttingRows) : [];
      const tapringRecords = tapringRows.length > 1 ? rowsToTapringRecords(tapringRows) : [];
      const shrinkingRecords = shrinkRes.matched
        ? (shrinkingRows.length > 1 ? rowsToShrinkingRecords(shrinkingRows) : [])
        : undefined;
      const syncedParams = paramRows.length > 1 ? rowsToParametres(paramRows) : undefined;
      if (syncedParams && syncedParams.length > 0) {
        saveParametres(syncedParams);
      }
      let syncedOps: OperateurRecord[] | undefined = undefined;
      if (opRes.matched) {
        syncedOps = opRows.length > 1 ? rowsToOperateurRecords(opRows) : [];
        saveOperateursDetailed(syncedOps);
      } else if (cuttingRecords.length > 0 || tapringRecords.length > 0 || (shrinkingRecords && shrinkingRecords.length > 0)) {
        const opsFromProd = new Set<string>();
        cuttingRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
        tapringRecords.forEach((r) => r.nomOperateur && opsFromProd.add(r.nomOperateur));
        shrinkingRecords?.forEach((r) => {
          if (!r.nomOperateur) return;
          const parts = parseShrinkingOperateurs(r.nomOperateur);
          if (parts.length > 0) parts.forEach((p) => opsFromProd.add(p));
          else opsFromProd.add(r.nomOperateur);
        });
        syncedOps = Array.from(opsFromProd).map((opName, idx) => ({
          id: `op-sync-${idx + 1}`,
          nom: opName,
          matricule: `OP-${101 + idx}`,
          poste: 'Opérateur Production',
          statut: 'Actif' as const,
        }));
        saveOperateursDetailed(syncedOps);
      }

      let syncedTypes: TypeCuttRecord[] | undefined = undefined;
      if (typeRes.matched) {
        syncedTypes = typeRows.length > 1 ? rowsToTypeCuttRecords(typeRows) : [];
        saveCuttTypesDetailed(syncedTypes, true);
      } else if (cuttingRecords.length > 0) {
        const typesFromProd = new Set<string>();
        cuttingRecords.forEach((r) => r.typeCutt && typesFromProd.add(r.typeCutt));
        syncedTypes = Array.from(typesFromProd).map((tName, idx) => ({
          id: `cutt-type-sync-${idx + 1}`,
          nom: tName,
          description: 'Type de coupe',
          calibresCompatibles: '1/4", 3/8", 1/2", 5/8"',
          statut: 'Actif' as const,
        }));
        saveCuttTypesDetailed(syncedTypes, true);
      }

      const totalCount = cuttingRecords.length + tapringRecords.length + (shrinkingRecords?.length || 0);

      const detectedInfo = [];
      if (cuttRes.matched && cuttRes.usedName !== config.sheetNameCutting) {
        detectedInfo.push(`Cutting : '${cuttRes.usedName}'`);
      }
      if (tapRes.matched && tapRes.usedName !== config.sheetNameTapring) {
        detectedInfo.push(`Tapring : '${tapRes.usedName}'`);
      }
      if (shrinkRes.matched && shrinkRes.usedName !== (config.sheetNameShrinking || 'Shrinking')) {
        detectedInfo.push(`Shrinking : '${shrinkRes.usedName}'`);
      }
      if (paramRes.matched && paramRes.usedName !== config.sheetNameParams && syncedParams?.length) {
        detectedInfo.push(`Paramètres : '${paramRes.usedName}'`);
      }
      if (opRes.matched && opRes.usedName !== config.sheetNameOperateurs && syncedOps?.length) {
        detectedInfo.push(`Opérateurs : '${opRes.usedName}'`);
      }
      if (typeRes.matched && typeRes.usedName !== config.sheetNameTypesCutt && syncedTypes?.length) {
        detectedInfo.push(`Types : '${typeRes.usedName}'`);
      }

      const extraNote = detectedInfo.length > 0 ? ` [Onglets renommés détectés : ${detectedInfo.join(', ')}]` : '';

      return {
        success: true,
        message: totalCount > 0
          ? `Feuille Google Sheets lue en direct avec succès (${cuttingRecords.length} Cutting, ${tapringRecords.length} Tapring, ${shrinkingRecords?.length || 0} Shrinking, ${syncedParams?.length || 0} Paramètres, ${syncedOps?.length || 0} Opérateurs, ${syncedTypes?.length || 0} Types de Coupe).${extraNote}`
          : `Feuille Google Sheets synchronisée avec succès : les tableaux de production ont été vidés conformément à votre feuille Google Sheets (Source de vérité).`,
        cuttingRecords,
        tapringRecords,
        shrinkingRecords,
        parametres: syncedParams,
        operateursRecords: syncedOps,
        cuttTypesRecords: syncedTypes,
        operateursNames: syncedOps ? syncedOps.filter((o) => o.statut !== 'Inactif').map((o) => o.nom) : undefined,
        cuttTypesNames: syncedTypes ? syncedTypes.filter((t) => t.statut !== 'Inactif').map((t) => t.nom) : undefined,
        detectedSheetNames: {
          cutting: cuttRes.matched ? cuttRes.usedName : config.sheetNameCutting,
          tapring: tapRes.matched ? tapRes.usedName : config.sheetNameTapring,
          shrinking: shrinkRes.matched ? shrinkRes.usedName : (config.sheetNameShrinking || 'Shrinking'),
          params: paramRes.matched ? paramRes.usedName : config.sheetNameParams,
          operateurs: opRes.matched ? opRes.usedName : config.sheetNameOperateurs,
          typesCutt: typeRes.matched ? typeRes.usedName : config.sheetNameTypesCutt,
        },
        source: 'GVIZ',
      };
    } catch (gvizErr: any) {
      const isRestricted =
        gvizErr?.message === 'ACCES_RESTREINT' ||
        gvizErr?.message?.includes('Failed to fetch') ||
        gvizErr?.name === 'TypeError';

      let helpfulMessage = '';
      if (isRestricted) {
        helpfulMessage =
          "Accès restreint à la feuille : Pour que l'application puisse lire directement vos modifications, activez le partage public ('Tous les utilisateurs disposant du lien' en Lecteur) OU déployez le script Apps Script (Onglet 2) avec 'Qui a accès : Tout le monde'.";
      } else {
        helpfulMessage = `Erreur lors de la lecture de la feuille : ${gvizErr?.message || 'Erreur réseau'}`;
      }

      if (webhookFetchFailed) {
        helpfulMessage += ` (Note : La tentative via Apps Script a renvoyé '${webhookFailureReason}'. Vérifiez que votre déploiement a 'Qui a accès : Tout le monde' et une URL se terminant par /exec).`;
      }

      return {
        success: false,
        isAccessRestricted: isRestricted,
        message: helpfulMessage,
        source: 'NONE',
      };
    }
  }

  return {
    success: false,
    message: 'Impossible de synchroniser avec la feuille.',
    source: 'NONE',
  };
}

// Générateur de script Google Apps Script prêt à coller dans Extensions > Apps Script
// Permet à la fois l'écriture en temps réel ET la lecture complète des modifications de la feuille
// Comprend la DÉTECTION INTELLIGENTE des onglets renommés et les 6 TABLES !
export function generateAppsScriptCode(
  sheetCutting = 'Production_Cutting',
  sheetTapring = 'Production_Tapring',
  sheetParams = 'Parametres_Production',
  sheetOperateurs = 'Operateurs',
  sheetTypesCutt = 'Types_Coupe',
  sheetShrinking = 'Shrinking'
): string {
  return `/**
 * Script de Synchronisation Complète & Détection Intelligente d'Onglets Renommés
 * Atelier Production Cutting, Tapring & Shrinking (6 Tables)
 * 1. ${sheetCutting}
 * 2. ${sheetTapring}
 * 3. ${sheetShrinking}
 * 4. ${sheetParams} (Poids unitaires & références)
 * 5. ${sheetOperateurs}
 * 6. ${sheetTypesCutt}
 *
 * GUIDE DE DÉPLOIEMENT POUR ÉVITER 'Failed to fetch' :
 * 1. Dans Google Sheets > Extensions > Apps Script
 * 2. Collez ce code intégral et cliquez sur Enregistrer (Disquette)
 * 3. Cliquez sur : Déployer > Gérer les déploiements (ou Nouveau déploiement > Application Web)
 * 4. Vérifiez OBLIGATOIREMENT :
 *    - Exécuter en tant que : Moi (votre adresse email)
 *    - Qui a accès : Tout le monde (Anyone)  <--- CRUCIAL pour autoriser l'écriture !
 * 5. Copiez l'URL de l'application Web (se terminant par /exec) et collez-la dans l'application.
 */

// Recherche intelligente d'un onglet même si l'utilisateur l'a renommé (ex: 'Paramètres', 'Poids', 'Cutting', 'Feuille 1')
function findSheetSmart(ss, preferredName, aliases, requiredHeaders) {
  if (!ss) return null;
  var allSheets = ss.getSheets();
  if (!allSheets || allSheets.length === 0) return null;

  function norm(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  // 1. Recherche par nom exact ou préféré
  if (preferredName) {
    var exact = ss.getSheetByName(preferredName);
    if (exact) return exact;

    var prefNorm = norm(preferredName);
    for (var i = 0; i < allSheets.length; i++) {
      if (norm(allSheets[i].getName()) === prefNorm) {
        return allSheets[i];
      }
    }
  }

  // 2. Recherche par mots-clés sémantiques (alias) avec protection anti-collision
  if (Array.isArray(aliases)) {
    for (var a = 0; a < aliases.length; a++) {
      var aliasNorm = norm(aliases[a]);
      if (!aliasNorm || aliasNorm.length < 3) continue;
      for (var j = 0; j < allSheets.length; j++) {
        var sheetNorm = norm(allSheets[j].getName());
        if (!sheetNorm) continue;
        if (sheetNorm.indexOf(aliasNorm) !== -1 || (sheetNorm.length >= 4 && aliasNorm.indexOf(sheetNorm) !== -1)) {
          return allSheets[j];
        }
      }
    }
  }

  // 3. Recherche par inspection des colonnes (en-têtes de la 1ère ligne)
  // Même si l'utilisateur a renommé l'onglet en 'Feuille 1', 'Données' ou autre, on inspecte le contenu !
  if (Array.isArray(requiredHeaders) && requiredHeaders.length > 0) {
    for (var k = 0; k < allSheets.length; k++) {
      var s = allSheets[k];
      if (s.getLastRow() >= 1 && s.getLastColumn() >= 1) {
        var firstRow = s.getRange(1, 1, 1, Math.min(s.getLastColumn(), 20)).getValues()[0];
        var headersNorm = firstRow.map(function(h) { return norm(h); }).join(' ');
        var matches = requiredHeaders.filter(function(req) {
          return headersNorm.indexOf(norm(req)) !== -1;
        });
        if (matches.length >= Math.min(2, requiredHeaders.length)) {
          return s;
        }
      }
    }
  }

  return null;
}

// Fonction utilitaire de lecture intelligente à partir d'un objet Sheet déjà résolu
function readRowsFromSheet(sheet) {
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var rawValues = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = rawValues[0].map(function(h) { return String(h || '').trim(); });
  var rows = [];

  for (var i = 1; i < rawValues.length; i++) {
    var rowValues = rawValues[i];
    var hasContent = rowValues.some(function(v) { return v !== '' && v !== null && v !== undefined; });
    if (!hasContent) continue;

    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var h = headers[j] || ('Col_' + j);
      var val = rowValues[j];
      if (val instanceof Date) {
        // Ne pas corrompre l'ID numérique si Google Sheets l'a formaté en date d'époque (1899-12-30/31)
        if (j === 0 && val.getFullYear() <= 1900) {
          val = i;
        } else {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
      }
      obj[h] = val;
    }
    rows.push(obj);
  }
  return rows;
}

// LECTURE DIRECTE : Renvoie les données en temps réel de votre feuille Google Sheets
function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var allSheets = ss.getSheets();
    var sheetNamesList = allSheets.map(function(s) { return s.getName(); });

    // Trouver ou initialiser l'onglet Paramètres
    var paramSheet = findSheetSmart(ss, '${sheetParams}', ['parametres_production', 'paramtres', 'parametres', 'poids_un', 'calibre', 'reglage'], ['size', 'poids']);
    if (!paramSheet) {
      paramSheet = ss.insertSheet('${sheetParams}');
      paramSheet.appendRow([
        'Size (Pouces)', 'Equivalent (mm)', 'Poids_Un_Fixe (Kg)',
        'Production_Ref_Cutting (pcs)', 'Production_Ref_Tapring (pcs)', 'Production_Ref_Shrinking (pcs)',
        'Types_Coupe_Autorises', 'Description'
      ]);
      paramSheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#DBEAFE');
      var defaultParams = [
        ['1/4"', '6.35 mm', 0.00045, 18000, 14000, 14000, 'Coupe tube, Cutting Saw', 'Calibre 1/4" standard'],
        ['3/8"', '9.52 mm', 0.00085, 15000, 12000, 12000, 'Coupe tube, Cutting Saw', 'Calibre 3/8" standard'],
        ['1/2"', '12.70 mm', 0.00145, 12000, 10000, 10000, 'Coupe tube, Cutting Saw', 'Calibre 1/2" intermédiaire'],
        ['5/8"', '15.88 mm', 0.00225, 9500, 8000, 8000, 'Coupe tube, Cutting Saw', 'Calibre 5/8" section lourde']
      ];
      defaultParams.forEach(function(row) { paramSheet.appendRow(row); });
    }

    // Trouver ou initialiser l'onglet Opérateurs
    var opSheet = findSheetSmart(ss, '${sheetOperateurs}', ['operateurs', 'operateur', 'personnel', 'equipe'], ['nom', 'matricule']);
    if (!opSheet) {
      opSheet = ss.insertSheet('${sheetOperateurs}');
      opSheet.appendRow(['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut']);
      opSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#FEF3C7');
      opSheet.appendRow(['op-1', 'Rostom SEKOUTTI', 'OP-01', 'Opérateur Production', 'Actif']);
    }

    // Trouver ou initialiser l'onglet Types de Coupe (sans alias trop courts comme 'cutt' qui capturent Production_Cutting)
    var typeSheet = findSheetSmart(ss, '${sheetTypesCutt}', ['types_coupe', 'typescoupe', 'type_cutt', 'typecutt', 'types_de_coupe'], ['type', 'calibr']);
    if (!typeSheet) {
      typeSheet = ss.insertSheet('${sheetTypesCutt}');
      typeSheet.appendRow(['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut']);
      typeSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#EDE9FE');
      var defaultTypes = [
        ['cutt-type-1', 'Coupe tube', 'Coupe tube standard atelier', '1/4", 3/8", 1/2", 5/8"', 'Actif'],
        ['cutt-type-2', 'Cutting Saw', 'Scie de découpe haute précision (Cutting Saw)', '1/4", 3/8", 1/2", 5/8"', 'Actif']
      ];
      defaultTypes.forEach(function(row) { typeSheet.appendRow(row); });
    }

    var cuttingSheet = findSheetSmart(ss, '${sheetCutting}', ['production_cutting', 'cutting_12cm', 'cutting', 'decoup'], ['date', 'typecutt']);
    if (!cuttingSheet) {
      cuttingSheet = ss.insertSheet('${sheetCutting}');
      cuttingSheet.appendRow([
        'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
        'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
        'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
      ]);
      cuttingSheet.getRange(1, 1, 1, 16).setFontWeight('bold').setBackground('#E0E7FF');
    } else {
      try {
        ensureOperatorCountColumnOnSheet(cuttingSheet, '#E0E7FF', 'cutting', false);
        ensureWorkTimeColumnOnSheet(cuttingSheet, '#E0E7FF', false);
        ensureDefectColumnOnSheet(cuttingSheet, '#E0E7FF', false);
      } catch (colErr1) {}
    }

    var tapringSheet = findSheetSmart(ss, '${sheetTapring}', ['production_tapring', 'production_tappring', 'tapring', 'tappring', 'taprime', 'effilage', 'biseaut'], ['date', 'tap']);
    if (!tapringSheet) {
      tapringSheet = ss.insertSheet('${sheetTapring}');
      tapringSheet.appendRow([
        'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
        'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
        'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
      ]);
      tapringSheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#D1FAE5');
    } else {
      try {
        ensureOperatorCountColumnOnSheet(tapringSheet, '#D1FAE5', 'tapring', false);
        ensureWorkTimeColumnOnSheet(tapringSheet, '#D1FAE5', true);
        ensureDefectColumnOnSheet(tapringSheet, '#D1FAE5', true);
      } catch (colErr2) {}
    }

    var shrinkingSheet = findSheetSmart(ss, '${sheetShrinking}', ['shrinking', 'production_shrinking', 'shrink'], ['lotwelding', 'quantite']);
    if (!shrinkingSheet) {
      shrinkingSheet = ss.insertSheet('${sheetShrinking}');
      shrinkingSheet.appendRow([
        'ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Longueur_m',
        'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques', 'Date_Enregistrement'
      ]);
      shrinkingSheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#E0F2FE');
    } else {
      try {
        ensureOperatorCountColumnOnSheet(shrinkingSheet, '#E0F2FE', 'shrinking', false);
        ensureShrinkingLengthColumnOnSheet(shrinkingSheet, '#E0F2FE');
      } catch (colErr3) {}
    }

    var result = {
      status: 'success',
      timestamp: new Date().toISOString(),
      spreadsheetId: ss.getId(),
      spreadsheetTitle: ss.getName(),
      allSheetsInWorkbook: sheetNamesList,
      cuttingSheetFound: Boolean(cuttingSheet),
      tapringSheetFound: Boolean(tapringSheet),
      shrinkingSheetFound: Boolean(shrinkingSheet),
      paramsSheetFound: Boolean(paramSheet),
      opSheetFound: Boolean(opSheet),
      typeSheetFound: Boolean(typeSheet),
      cuttingSheetUsed: cuttingSheet ? cuttingSheet.getName() : '${sheetCutting}',
      tapringSheetUsed: tapringSheet ? tapringSheet.getName() : '${sheetTapring}',
      shrinkingSheetUsed: shrinkingSheet ? shrinkingSheet.getName() : '${sheetShrinking}',
      paramsSheetUsed: paramSheet.getName(),
      operateursSheetUsed: opSheet.getName(),
      typesCuttSheetUsed: typeSheet.getName(),
      cutting: readRowsFromSheet(cuttingSheet),
      tapring: readRowsFromSheet(tapringSheet),
      shrinking: readRowsFromSheet(shrinkingSheet),
      parametres: readRowsFromSheet(paramSheet),
      operateurs: readRowsFromSheet(opSheet),
      types_coupe: readRowsFromSheet(typeSheet)
    };

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ÉCRITURE : Met à jour ou insère automatiquement chaque lot, paramètre de poids, opérateur ou type de coupe
function doPost(e) {
  try {
    var raw = '';
    if (e && e.postData && e.postData.contents) {
      raw = e.postData.contents;
    } else if (e && e.parameter && e.parameter.data) {
      raw = e.parameter.data;
    }
    var data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Mise à jour instantanée des Paramètres de Production (Poids unitaires, références)
    if (data.action === 'UPDATE_PARAMETRES' || data.action === 'SYNC_PARAMETRES') {
      var params = data.parametres;
      if (Array.isArray(params) && params.length > 0) {
        var preferred = data.sheetName || '${sheetParams}';
        var pSheet = findSheetSmart(ss, preferred, ['param', 'poid', 'unitaire', 'calibre', 'size', 'reglage'], ['size', 'poids']) || ss.insertSheet(preferred);
        pSheet.clear();
        pSheet.appendRow([
          'Size (Pouces)', 'Equivalent (mm)', 'Poids_Un_Fixe (Kg)',
          'Production_Ref_Cutting (pcs)', 'Production_Ref_Tapring (pcs)', 'Production_Ref_Shrinking (pcs)',
          'Types_Coupe_Autorises', 'Description'
        ]);
        pSheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#DBEAFE');
        for (var pIdx = 0; pIdx < params.length; pIdx++) {
          var p = params[pIdx];
          var typesStr = Array.isArray(p.typesCuttAllow) ? p.typesCuttAllow.join(', ') : (p.typesCuttAllow || 'Coupe tube, Cutting Saw');
          pSheet.appendRow([
            p.size,
            p.equivalentMm || '',
            p.poidsUnitaire,
            p.productionRefCutting,
            p.productionRefTapring,
            p.productionRefShrinking || p.productionRefTapring || 10000,
            typesStr,
            p.description || ''
          ]);
        }
        return ContentService.createTextOutput(JSON.stringify({
          status: 'success',
          message: 'Poids et paramètres mis à jour dans l onglet ' + pSheet.getName(),
          sheetUpdated: pSheet.getName()
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    // 2. Synchronisation complète de l'ensemble des 6 tables
    else if (data.action === 'SYNC_FULL_WORKBOOK' || data.action === 'SETUP_ALL_SHEETS') {
      // 2.1 Paramètres & Poids unitaires
      if (Array.isArray(data.parametres) && data.parametres.length > 0) {
        var prefP = (data.sheetNames && data.sheetNames.params) || '${sheetParams}';
        var pSheet = findSheetSmart(ss, prefP, ['param', 'poid', 'unitaire', 'calibre', 'size', 'reglage']) || ss.insertSheet(prefP);
        pSheet.clear();
        pSheet.appendRow([
          'Size (Pouces)', 'Equivalent (mm)', 'Poids_Un_Fixe (Kg)',
          'Production_Ref_Cutting (pcs)', 'Production_Ref_Tapring (pcs)', 'Production_Ref_Shrinking (pcs)',
          'Types_Coupe_Autorises', 'Description'
        ]);
        pSheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#DBEAFE');
        for (var i = 0; i < data.parametres.length; i++) {
          var p = data.parametres[i];
          var typesStr = Array.isArray(p.typesCuttAllow) ? p.typesCuttAllow.join(', ') : (p.typesCuttAllow || 'Coupe tube, Cutting Saw');
          pSheet.appendRow([
            p.size, p.equivalentMm || '', p.poidsUnitaire,
            p.productionRefCutting, p.productionRefTapring, p.productionRefShrinking || p.productionRefTapring || 10000,
            typesStr, p.description || ''
          ]);
        }
      }
      // 2.2 Opérateurs
      if (Array.isArray(data.operateurs) && data.operateurs.length > 0) {
        var prefO = (data.sheetNames && data.sheetNames.operateurs) || '${sheetOperateurs}';
        var oSheet = findSheetSmart(ss, prefO, ['operat', 'agent', 'personnel', 'nom', 'equipe']) || ss.insertSheet(prefO);
        oSheet.clear();
        oSheet.appendRow(['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut']);
        oSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#FEF3C7');
        for (var i = 0; i < data.operateurs.length; i++) {
          var o = data.operateurs[i];
          oSheet.appendRow([o.id || ('op-' + i), o.nom, o.matricule || '', o.poste || '', o.statut || 'Actif']);
        }
      }
      // 2.3 Types de Coupe
      if (Array.isArray(data.typesCutt) && data.typesCutt.length > 0) {
        var prefT = (data.sheetNames && data.sheetNames.typesCutt) || '${sheetTypesCutt}';
        var tSheet = findSheetSmart(ss, prefT, ['types_coupe', 'type_cutt', 'type', 'cutt', 'coupe']) || ss.insertSheet(prefT);
        tSheet.clear();
        tSheet.appendRow(['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut']);
        tSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#EDE9FE');
        for (var i = 0; i < data.typesCutt.length; i++) {
          var t = data.typesCutt[i];
          tSheet.appendRow([t.id || ('type-' + i), t.nom, t.description || '', t.calibresCompatibles || '', t.statut || 'Actif']);
        }
      }

      // 2.4 Cutting_12cm (Table de production Découpe 12cm avec ID en Col 1)
      if (Array.isArray(data.cutting)) {
        var prefC = (data.sheetNames && data.sheetNames.cutting) || '${sheetCutting}';
        var cSheet = findSheetSmart(ss, prefC, ['production_cutting', 'cutting_12cm', 'cutting', 'decoup'], ['date', 'typecutt']) || ss.insertSheet(prefC);
        cSheet.clear();
        try { cSheet.getRange(1, 5, Math.max(1, cSheet.getMaxRows()), 1).clearDataValidations(); } catch (dvErrC) {}
        cSheet.appendRow([
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
          'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
          'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
        ]);
        cSheet.getRange(1, 1, 1, 16).setFontWeight('bold').setBackground('#E0E7FF');
        for (var i = 0; i < data.cutting.length; i++) {
          var c = data.cutting[i];
          var cId = parseInt(String(c.id || '').replace(/[^0-9]/g, ''), 10) || (i + 1);
          var cTemps = Math.min(7.25, Number(c.tempsTravail) || 7.25);
          var cDefect = Math.max(0, Number(c.defectKg) || 0);
          var cNbOps = countOperateursFromText(c.nomOperateur) || (Number(c.nbOperateurs) > 0 ? Math.round(Number(c.nbOperateurs)) : 0);
          cSheet.appendRow([
            cId,
            c.date,
            c.shift || '',
            c.nomOperateur,
            cNbOps,
            c.size,
            c.typeCutt || 'Coupe tube',
            c.poidsUn,
            c.productionRefCutt,
            c.poidsShCutt,
            c.quantiteCutt,
            cTemps,
            cDefect,
            (c.productiviteCutt || 0) + '%',
            c.notes || '',
            c.createdAt || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ]);
        }
        if (data.cutting.length > 0) {
          cSheet.getRange(2, 1, data.cutting.length, 1).setNumberFormat('0');
          cSheet.getRange(2, 5, data.cutting.length, 1).setNumberFormat('0').setHorizontalAlignment('center');
        }
      }

      // 2.5 Tapring (Table de production Tapring avec ID en Col 1)
      if (Array.isArray(data.tapring)) {
        var prefTap = (data.sheetNames && data.sheetNames.tapring) || '${sheetTapring}';
        var tapSheet = findSheetSmart(ss, prefTap, ['production_tapring', 'production_tappring', 'tapring', 'tappring', 'taprime', 'tapr', 'effil', 'biseaut'], ['date', 'tap']) || ss.insertSheet(prefTap);
        tapSheet.clear();
        try { tapSheet.getRange(1, 5, Math.max(1, tapSheet.getMaxRows()), 1).clearDataValidations(); } catch (dvErrT) {}
        tapSheet.appendRow([
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
          'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
          'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
        ]);
        tapSheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#D1FAE5');
        for (var i = 0; i < data.tapring.length; i++) {
          var tap = data.tapring[i];
          var tId = parseInt(String(tap.id || '').replace(/[^0-9]/g, ''), 10) || (i + 1);
          var tTemps = Math.min(7.25, Number(tap.tempsTravail) || 7.25);
          var tDefect = Math.max(0, Number(tap.defectKg) || 0);
          var tNbOps = countOperateursFromText(tap.nomOperateur) || (Number(tap.nbOperateurs) > 0 ? Math.round(Number(tap.nbOperateurs)) : 0);
          tapSheet.appendRow([
            tId,
            tap.date,
            tap.shift || '',
            tap.nomOperateur,
            tNbOps,
            tap.size,
            tap.poidsUn,
            tap.productionRefTap,
            tap.poidsShTap,
            tap.quantiteTap,
            tTemps,
            tDefect,
            (tap.productiviteTap || 0) + '%',
            tap.notes || '',
            tap.createdAt || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ]);
        }
        if (data.tapring.length > 0) {
          tapSheet.getRange(2, 1, data.tapring.length, 1).setNumberFormat('0');
          tapSheet.getRange(2, 5, data.tapring.length, 1).setNumberFormat('0').setHorizontalAlignment('center');
        }
      }

      // 2.6 Shrinking (Table de production Shrinking avec ID en Col 1)
      if (Array.isArray(data.shrinking)) {
        var prefShrink = (data.sheetNames && data.sheetNames.shrinking) || '${sheetShrinking}';
        var shrinkSheet = findSheetSmart(ss, prefShrink, ['shrinking', 'production_shrinking', 'shrink'], ['lotwelding', 'quantite']) || ss.insertSheet(prefShrink);
        shrinkSheet.clear();
        try { shrinkSheet.getRange(1, 6, Math.max(1, shrinkSheet.getMaxRows()), 1).clearDataValidations(); } catch (dvErrS) {}
        shrinkSheet.appendRow([
          'ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Longueur_m',
          'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques', 'Date_Enregistrement'
        ]);
        shrinkSheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#E0F2FE');
        for (var i = 0; i < data.shrinking.length; i++) {
          var sh = data.shrinking[i];
          var sId = parseInt(String(sh.id || '').replace(/[^0-9]/g, ''), 10) || (i + 1);
          var sLongueur = Math.max(0, Number(sh.longueurMetre) || 0);
          var sTemps = Math.min(7.25, Number(sh.tempsTravail) || 7.25);
          var sDefect = Math.max(0, Number(sh.defect) || 0);
          var sNbOps = countOperateursFromText(sh.nomOperateur) || (Number(sh.nbOperateurs) > 0 ? Math.round(Number(sh.nbOperateurs)) : 0);
          shrinkSheet.appendRow([
            sId,
            sh.date,
            sh.lotWelding || '',
            sh.shift || '',
            sh.nomOperateur,
            sNbOps,
            sh.size,
            sLongueur,
            sh.productionRefShrinking || 10000,
            sh.quantiteShrinking || 0,
            sTemps,
            sDefect,
            (sh.productiviteShrinking || 0) + '%',
            sh.notes || '',
            sh.createdAt || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ]);
        }
        if (data.shrinking.length > 0) {
          shrinkSheet.getRange(2, 1, data.shrinking.length, 1).setNumberFormat('0');
          shrinkSheet.getRange(2, 6, data.shrinking.length, 1).setNumberFormat('0').setHorizontalAlignment('center');
        }
      }
    }

    // 3. Suppression synchronisée d'une ligne de production (Cutting, Tapring ou Shrinking)
    else if (data.action === 'DELETE_RECORD') {
      var op = data.operation;
      var rec = data.record || {};
      var targetSheet = null;
      if (op === 'Cutting_12cm') {
        targetSheet = findSheetSmart(ss, data.sheetName || '${sheetCutting}', ['production_cutting', 'cutting_12cm', 'cutting', 'decoup'], ['date', 'typecutt']);
      } else if (op === 'Tapring') {
        targetSheet = findSheetSmart(ss, data.sheetName || '${sheetTapring}', ['production_tapring', 'production_tappring', 'tapring', 'tappring', 'taprime', 'tapr', 'effil', 'biseaut'], ['date', 'tap']);
      } else if (op === 'Shrinking') {
        targetSheet = findSheetSmart(ss, data.sheetName || '${sheetShrinking}', ['shrinking', 'production_shrinking', 'shrink'], ['lotwelding', 'quantite']);
      }

      var deletedCount = 0;
      if (targetSheet && targetSheet.getLastRow() > 1) {
        var vals = targetSheet.getDataRange().getValues();
        var hdrs = vals[0].map(function(h) {
          return String(h || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        });

        var colId = hdrs.findIndex(function(h) { return h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code'; });
        if (colId === -1) colId = 0;
        var colDate = hdrs.findIndex(function(h) { return h.indexOf('date') !== -1 && h.indexOf('enr') === -1 && h.indexOf('created') === -1; });
        var colShift = hdrs.findIndex(function(h) { return h.indexOf('shift') !== -1 || h.indexOf('poste') !== -1; });
        var colOp = hdrs.findIndex(function(h) { return !isOperatorCountHeaderName(h) && (h.indexOf('operat') !== -1 || h.indexOf('nom') !== -1) && h.indexOf('poids') === -1; });
        var colSize = hdrs.findIndex(function(h) { return h.indexOf('size') !== -1 || h.indexOf('pouce') !== -1 || h.indexOf('calibr') !== -1; });
        var colPoidsSh = hdrs.findIndex(function(h) { return h.indexOf('poidssh') !== -1 || (h.indexOf('sh') !== -1 && h.indexOf('shift') === -1 && h.indexOf('shrink') === -1); });
        var colQte = hdrs.findIndex(function(h) { return (h.indexOf('quantit') !== -1 || h.indexOf('qte') !== -1 || h.indexOf('pcs') !== -1) && h.indexOf('ref') === -1; });

        var normText = function(v) { return String(v || '').trim().toLowerCase(); };
        var normSizeVal = function(v) { return String(v || '').trim().replace(/^["']+|["']+$/g, '').toLowerCase(); };
        var formatCellDate = function(v) {
          if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
          return String(v || '').trim().slice(0, 10);
        };

        var targetId = String(rec.id || '').trim();
        var targetDate = String(rec.date || '').trim().slice(0, 10);
        var targetShift = normText(rec.shift);
        var targetOp = normText(rec.nomOperateur);
        var targetSize = normSizeVal(rec.size);
        var targetPoidsSh = Number(op === 'Cutting_12cm' ? rec.poidsShCutt : (op === 'Tapring' ? rec.poidsShTap : NaN));
        var targetQte = Number(op === 'Cutting_12cm' ? rec.quantiteCutt : (op === 'Tapring' ? rec.quantiteTap : rec.quantiteShrinking));

        for (var rIdx = vals.length - 1; rIdx >= 1; rIdx--) {
          var row = vals[rIdx];
          var rawRowId = row[colId];
          var isEpochDateId = (rawRowId instanceof Date) && rawRowId.getFullYear() <= 1900;
          var rowId = isEpochDateId ? '' : String(rawRowId || '').trim();
          var rowDate = colDate !== -1 ? formatCellDate(row[colDate]) : '';
          var rowShift = colShift !== -1 ? normText(row[colShift]) : '';
          var rowOp = colOp !== -1 ? normText(row[colOp]) : '';
          var rowSize = colSize !== -1 ? normSizeVal(row[colSize]) : '';
          var rowPoidsSh = colPoidsSh !== -1 ? Number(String(row[colPoidsSh] || '').replace(',', '.')) : NaN;
          var rowQte = colQte !== -1 ? Number(String(row[colQte] || '').replace(/[^0-9.,-]/g, '').replace(',', '.')) : NaN;

          var sameSignature =
            targetDate && rowDate === targetDate &&
            targetOp && rowOp === targetOp &&
            (!targetSize || rowSize === targetSize) &&
            (!targetShift || !rowShift || rowShift === targetShift) &&
            ((!isNaN(targetPoidsSh) && !isNaN(rowPoidsSh) && Math.abs(rowPoidsSh - targetPoidsSh) < 0.01) ||
             (!isNaN(targetQte) && !isNaN(rowQte) && Math.abs(rowQte - targetQte) <= 1));

          var sameExactId = targetId && rowId && rowId === targetId && (!targetOp || !rowOp || rowOp === targetOp) && (!targetDate || !rowDate || rowDate === targetDate);

          if (sameSignature || sameExactId) {
            targetSheet.deleteRow(rIdx + 1);
            deletedCount++;
            break;
          }
        }
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        deleted: deletedCount > 0,
        deletedCount: deletedCount,
        sheetUpdated: targetSheet ? targetSheet.getName() : ''
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // 3b. Action dédiée : Ajouter/vérifier les colonnes Temps_Travail_h, Defect_Kg et Nb_Operateurs dans les feuilles de production
    else if (data.action === 'ADD_WORK_TIME_COLUMN' || data.action === 'ADD_DEFECT_COLUMN' || data.action === 'ADD_PRODUCTION_COLUMNS') {
      var prefCutCol = (data.sheetNames && data.sheetNames.cutting) || '${sheetCutting}';
      var cSheetCol = findSheetSmart(ss, prefCutCol, ['production_cutting', 'cutting_12cm', 'cutting', 'decoup'], ['date', 'typecutt']) || ss.insertSheet(prefCutCol);
      var cutNbOpRes = ensureOperatorCountColumnOnSheet(cSheetCol, '#E0E7FF', 'cutting', true);
      var cutTimeRes = ensureWorkTimeColumnOnSheet(cSheetCol, '#E0E7FF', false);
      var cutDefectRes = ensureDefectColumnOnSheet(cSheetCol, '#E0E7FF', false);

      var prefTapCol = (data.sheetNames && data.sheetNames.tapring) || '${sheetTapring}';
      var tSheetCol = findSheetSmart(ss, prefTapCol, ['production_tapring', 'production_tappring', 'tapring', 'tappring', 'taprime', 'tapr', 'effil', 'biseaut'], ['date', 'tap']) || ss.insertSheet(prefTapCol);
      var tapNbOpRes = ensureOperatorCountColumnOnSheet(tSheetCol, '#D1FAE5', 'tapring', true);
      var tapTimeRes = ensureWorkTimeColumnOnSheet(tSheetCol, '#D1FAE5', true);
      var tapDefectRes = ensureDefectColumnOnSheet(tSheetCol, '#D1FAE5', true);

      var prefShrinkCol = (data.sheetNames && data.sheetNames.shrinking) || '${sheetShrinking}';
      var sSheetCol = findSheetSmart(ss, prefShrinkCol, ['shrinking', 'production_shrinking', 'shrink'], ['lotwelding', 'quantite']) || ss.insertSheet(prefShrinkCol);
      var shrinkNbOpRes = ensureOperatorCountColumnOnSheet(sSheetCol, '#E0F2FE', 'shrinking', true);
      var shrinkLenRes = ensureShrinkingLengthColumnOnSheet(sSheetCol, '#E0F2FE');

      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        workTimeColumnSynced: true,
        defectColumnSynced: true,
        operatorCountColumnSynced: true,
        cutting: { nbOperateurs: cutNbOpRes, time: cutTimeRes, defect: cutDefectRes },
        tapring: { nbOperateurs: tapNbOpRes, time: tapTimeRes, defect: tapDefectRes },
        shrinking: { nbOperateurs: shrinkNbOpRes, length: shrinkLenRes },
        message: 'Colonnes prêtes (Temps_Travail_h, Defect_Kg et Nb_Operateurs) dans "' + cSheetCol.getName() + '", "' + tSheetCol.getName() + '" et "' + sSheetCol.getName() + '" !'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // 4. Ajout d'une saisie de lot de production avec AUTO-INCRÉMENTATION DE L'ID (1, 2, 3...) ET ZÉRO DÉCALAGE
    else if (data.action === 'ADD_RECORD' || data.operation) {
      if (data.operation === 'Cutting_12cm') {
        var prefC = data.sheetName || '${sheetCutting}';
        var sheet = findSheetSmart(ss, prefC, ['production_cutting', 'cutting_12cm', 'cutting', 'decoup'], ['date', 'typecutt']) || ss.insertSheet(prefC);
        var r = data.record || {};
        var recTemps = Math.min(7.25, Number(r.tempsTravail) || 7.25);
        var recDefect = Math.max(0, Number(r.defectKg) || 0);
        var recNbOps = countOperateursFromText(r.nomOperateur) || (Number(r.nbOperateurs) > 0 ? Math.round(Number(r.nbOperateurs)) : 0);

        if (sheet.getLastRow() === 0) {
          sheet.appendRow([
            'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
            'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
            'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
          ]);
          sheet.getRange(1, 1, 1, 16).setFontWeight('bold').setBackground('#E0E7FF');
        }

        // Calcul dynamique du prochain ID numérique séquentiel dans la colonne A
        var lastRow = sheet.getLastRow();
        var maxId = 0;
        if (lastRow > 1) {
          var colAValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
          for (var k = 0; k < colAValues.length; k++) {
            if (colAValues[k][0] instanceof Date && colAValues[k][0].getFullYear() <= 1900) continue;
            var rawVal = String(colAValues[k][0] || '').trim();
            var parsedNum = parseInt(rawVal.replace(/[^0-9]/g, ''), 10);
            if (!isNaN(parsedNum) && parsedNum > maxId) {
              maxId = parsedNum;
            }
          }
        }
        var nextCalculatedId = maxId > 0 ? (maxId + 1) : Math.max(1, lastRow);
        var clientPassedNum = parseInt(String(r.id || '').replace(/[^0-9]/g, ''), 10);
        var recId = (!isNaN(clientPassedNum) && clientPassedNum > 0) ? clientPassedNum : nextCalculatedId;

        function getCuttingField(headerStr) {
          var h = String(headerStr || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\\u0300-\\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');

          // 1. Identifiant
          if (h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h === 'lot') return 'ID';

          // 2. Horodatage enregistrement
          if (h.indexOf('dateenr') !== -1 || h.indexOf('horodat') !== -1 || h.indexOf('timestamp') !== -1 || h.indexOf('created') !== -1) return 'CREATED_AT';

          // 3. Date
          if (h.indexOf('date') !== -1) return 'DATE';

          // 4. Shift
          if (h.indexOf('shift') !== -1 || h.indexOf('poste') !== -1 || h.indexOf('equipe') !== -1 || h.indexOf('tour') !== -1) return 'SHIFT';

          // 4b. Nombre d'opérateurs (toujours testé avant OPERATEUR)
          if (isOperatorCountHeaderName(h)) return 'NB_OPERATEURS';

          // 5. Opérateur
          if ((h.indexOf('operat') !== -1 || h.indexOf('agent') !== -1 || h.indexOf('nom') !== -1) && h.indexOf('poids') === -1) return 'OPERATEUR';

          // 6. Calibre / Taille
          if (h.indexOf('size') !== -1 || h.indexOf('diametr') !== -1 || h.indexOf('calibr') !== -1 || h.indexOf('pouce') !== -1) return 'SIZE';

          // 7. Poids Unitaire (ex: Poids_Un_Kg, Poids_Unitaire, etc.)
          if (h.indexOf('poidsun') !== -1 || h.indexOf('unitaire') !== -1 || h.indexOf('poidsu') !== -1) return 'POIDS_UN';

          // 8. Production de Référence / Objectif (ex: Production_Ref_Cutt, Ref_Cutt, etc.)
          if (h.indexOf('ref') !== -1 || h.indexOf('standard') !== -1 || h.indexOf('objectif') !== -1 || h.indexOf('cadence') !== -1) return 'REF';

          // 9. Poids SH / Pesée Sortie (ex: Poids_SH_Cutt_Kg, Pesee, Sortie, SH)
          if (h.indexOf('poidssh') !== -1 || (h.indexOf('sh') !== -1 && h.indexOf('shift') === -1) || h.indexOf('pesee') !== -1 || h.indexOf('sortie') !== -1) return 'POIDS_SH';

          // 10. Quantité Découpée (ex: Quantite_Cutt_pcs, Qte, Pcs, Piece)
          if (h.indexOf('quantit') !== -1 || h.indexOf('qte') !== -1 || h.indexOf('pcs') !== -1 || h.indexOf('piece') !== -1) return 'QUANTITE';

          // 11. Temps de travail (ex: Temps_Travail_h, Temps, Duree, Heures)
          if (h.indexOf('tempstravail') !== -1 || h.indexOf('temps') !== -1 || h.indexOf('duree') !== -1 || h.indexOf('heure') !== -1 || h.indexOf('worktime') !== -1) return 'TEMPS_TRAVAIL';

          // 12. Defect généré (ex: Defect_Kg, Rebut, Dechet)
          if (h.indexOf('defect') !== -1 || h.indexOf('rebut') !== -1 || h.indexOf('dechet') !== -1 || h.indexOf('scrap') !== -1 || h.indexOf('defaut') !== -1) return 'DEFECT';

          // 13. Productivité / Rendement (ex: Productivite_Cutt_Pourcent, Rendement, Taux, Pourcent, %)
          if (h.indexOf('productiv') !== -1 || h.indexOf('rendement') !== -1 || h.indexOf('taux') !== -1 || h.indexOf('pourcent') !== -1 || h.indexOf('%') !== -1) return 'PRODUCTIVITE';

          // 14. Type de Coupe : UNIQUEMENT pour la colonne type de découpe (ex: Type_Cutt, Type_Coupe, etc.)
          if ((h.indexOf('type') !== -1 || h.indexOf('coupe') !== -1 || h.indexOf('scie') !== -1 || h === 'typecutt' || h === 'cutt') &&
              h.indexOf('ref') === -1 && h.indexOf('poids') === -1 && h.indexOf('quantit') === -1 && h.indexOf('productiv') === -1) {
            return 'TYPE_CUTT';
          }

          // 15. Remarques / Notes
          if (h.indexOf('note') !== -1 || h.indexOf('obs') !== -1 || h.indexOf('remarq') !== -1 || h.indexOf('comment') !== -1) return 'NOTES';

          return 'OTHER';
        }

        // Ajouter automatiquement Nb_Operateurs, Temps_Travail_h et Defect_Kg si absents
        ensureOperatorCountColumnOnSheet(sheet, '#E0E7FF', 'cutting', false);
        ensureWorkTimeColumnOnSheet(sheet, '#E0E7FF', false);
        ensureDefectColumnOnSheet(sheet, '#E0E7FF', false);
        var lastCol = Math.max(1, sheet.getLastColumn());
        var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

        var rowData = [];
        var nbOpColIdx = -1;
        for (var cIdx = 0; cIdx < rawHeaders.length; cIdx++) {
          var field = getCuttingField(rawHeaders[cIdx]);
          switch (field) {
            case 'ID': rowData.push(recId); break;
            case 'DATE': rowData.push(r.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')); break;
            case 'SHIFT': rowData.push(r.shift || 'Matin'); break;
            case 'OPERATEUR': rowData.push(r.nomOperateur || ''); break;
            case 'NB_OPERATEURS': rowData.push(recNbOps); nbOpColIdx = cIdx; break;
            case 'SIZE': rowData.push(r.size || '1/4"'); break;
            case 'TYPE_CUTT': rowData.push(r.typeCutt || 'Coupe tube'); break;
            case 'POIDS_UN': rowData.push(r.poidsUn); break;
            case 'REF': rowData.push(r.productionRefCutt); break;
            case 'POIDS_SH': rowData.push(r.poidsShCutt); break;
            case 'QUANTITE': rowData.push(r.quantiteCutt); break;
            case 'TEMPS_TRAVAIL': rowData.push(recTemps); break;
            case 'DEFECT': rowData.push(recDefect); break;
            case 'PRODUCTIVITE': rowData.push((r.productiviteCutt || 0) + '%'); break;
            case 'NOTES': rowData.push(r.notes || ''); break;
            case 'CREATED_AT': rowData.push(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')); break;
            default: rowData.push(''); break;
          }
        }

        if (rowData.length === 0 || !rowData.some(function(cell) { return cell !== ''; })) {
          rowData = [
            recId, r.date, r.shift || '', r.nomOperateur, recNbOps, r.size, r.typeCutt || 'Coupe tube',
            r.poidsUn, r.productionRefCutt, r.poidsShCutt,
            r.quantiteCutt, recTemps, recDefect, (r.productiviteCutt || 0) + '%', r.notes || '',
            Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ];
          nbOpColIdx = 4;
        }

        sheet.appendRow(rowData);
        var appendedCutRow = sheet.getLastRow();
        sheet.getRange(appendedCutRow, 1).setNumberFormat('0').setValue(recId);
        if (nbOpColIdx !== -1) {
          sheet.getRange(appendedCutRow, nbOpColIdx + 1).setNumberFormat('0').setHorizontalAlignment('center').setValue(recNbOps);
        }
        checkAndAddOperateurToSheet(ss, r.nomOperateur);
      } else if (data.operation === 'Tapring') {
        var prefTap = data.sheetName || '${sheetTapring}';
        var sheet = findSheetSmart(ss, prefTap, ['production_tapring', 'production_tappring', 'tapring', 'tappring', 'taprime', 'tapr', 'effil', 'biseaut'], ['date', 'tap']) || ss.insertSheet(prefTap);
        var r = data.record || {};
        var recTemps = Math.min(7.25, Number(r.tempsTravail) || 7.25);
        var recDefect = Math.max(0, Number(r.defectKg) || 0);
        var recNbOps = countOperateursFromText(r.nomOperateur) || (Number(r.nbOperateurs) > 0 ? Math.round(Number(r.nbOperateurs)) : 0);

        if (sheet.getLastRow() === 0) {
          sheet.appendRow([
            'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
            'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
            'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
          ]);
          sheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#D1FAE5');
        }

        // Calcul dynamique du prochain ID numérique séquentiel dans la colonne A
        var lastRow = sheet.getLastRow();
        var maxId = 0;
        if (lastRow > 1) {
          var colAValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
          for (var k = 0; k < colAValues.length; k++) {
            if (colAValues[k][0] instanceof Date && colAValues[k][0].getFullYear() <= 1900) continue;
            var rawVal = String(colAValues[k][0] || '').trim();
            var parsedNum = parseInt(rawVal.replace(/[^0-9]/g, ''), 10);
            if (!isNaN(parsedNum) && parsedNum > maxId) {
              maxId = parsedNum;
            }
          }
        }
        var nextCalculatedId = maxId > 0 ? (maxId + 1) : Math.max(1, lastRow);
        var clientPassedNum = parseInt(String(r.id || '').replace(/[^0-9]/g, ''), 10);
        var recId = (!isNaN(clientPassedNum) && clientPassedNum > 0) ? clientPassedNum : nextCalculatedId;

        function getTapringField(headerStr) {
          var h = String(headerStr || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\\u0300-\\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');

          if (h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h === 'lot') return 'ID';
          if (h.indexOf('dateenr') !== -1 || h.indexOf('horodat') !== -1 || h.indexOf('timestamp') !== -1 || h.indexOf('created') !== -1) return 'CREATED_AT';
          if (h.indexOf('date') !== -1) return 'DATE';
          if (h.indexOf('shift') !== -1 || h.indexOf('poste') !== -1 || h.indexOf('equipe') !== -1 || h.indexOf('tour') !== -1) return 'SHIFT';
          if (isOperatorCountHeaderName(h)) return 'NB_OPERATEURS';
          if ((h.indexOf('operat') !== -1 || h.indexOf('agent') !== -1 || h.indexOf('nom') !== -1) && h.indexOf('poids') === -1) return 'OPERATEUR';
          if (h.indexOf('size') !== -1 || h.indexOf('diametr') !== -1 || h.indexOf('calibr') !== -1 || h.indexOf('pouce') !== -1) return 'SIZE';
          if (h.indexOf('poidsun') !== -1 || h.indexOf('unitaire') !== -1 || h.indexOf('poidsu') !== -1) return 'POIDS_UN';
          if (h.indexOf('ref') !== -1 || h.indexOf('standard') !== -1 || h.indexOf('objectif') !== -1 || h.indexOf('cadence') !== -1) return 'REF';
          if (h.indexOf('poidssh') !== -1 || (h.indexOf('sh') !== -1 && h.indexOf('shift') === -1) || h.indexOf('pesee') !== -1 || h.indexOf('sortie') !== -1) return 'POIDS_SH';
          if (h.indexOf('quantit') !== -1 || h.indexOf('qte') !== -1 || h.indexOf('pcs') !== -1 || h.indexOf('piece') !== -1) return 'QUANTITE';
          if (h.indexOf('tempstravail') !== -1 || h.indexOf('temps') !== -1 || h.indexOf('duree') !== -1 || h.indexOf('heure') !== -1 || h.indexOf('worktime') !== -1) return 'TEMPS_TRAVAIL';
          if (h.indexOf('defect') !== -1 || h.indexOf('rebut') !== -1 || h.indexOf('dechet') !== -1 || h.indexOf('scrap') !== -1 || h.indexOf('defaut') !== -1) return 'DEFECT';
          if (h.indexOf('productiv') !== -1 || h.indexOf('rendement') !== -1 || h.indexOf('taux') !== -1 || h.indexOf('pourcent') !== -1 || h.indexOf('%') !== -1) return 'PRODUCTIVITE';
          if (h.indexOf('note') !== -1 || h.indexOf('obs') !== -1 || h.indexOf('remarq') !== -1 || h.indexOf('comment') !== -1) return 'NOTES';
          return 'OTHER';
        }

        // Ajouter automatiquement Nb_Operateurs, Temps_Travail_h et Defect_Kg si absents
        ensureOperatorCountColumnOnSheet(sheet, '#D1FAE5', 'tapring', false);
        ensureWorkTimeColumnOnSheet(sheet, '#D1FAE5', true);
        ensureDefectColumnOnSheet(sheet, '#D1FAE5', true);
        var lastCol = Math.max(1, sheet.getLastColumn());
        var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

        var rowData = [];
        var nbOpColIdx = -1;
        for (var cIdx = 0; cIdx < rawHeaders.length; cIdx++) {
          var field = getTapringField(rawHeaders[cIdx]);
          switch (field) {
            case 'ID': rowData.push(recId); break;
            case 'DATE': rowData.push(r.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')); break;
            case 'SHIFT': rowData.push(r.shift || 'Matin'); break;
            case 'OPERATEUR': rowData.push(r.nomOperateur || ''); break;
            case 'NB_OPERATEURS': rowData.push(recNbOps); nbOpColIdx = cIdx; break;
            case 'SIZE': rowData.push(r.size || '1/4"'); break;
            case 'POIDS_UN': rowData.push(r.poidsUn); break;
            case 'REF': rowData.push(r.productionRefTap); break;
            case 'POIDS_SH': rowData.push(r.poidsShTap); break;
            case 'QUANTITE': rowData.push(r.quantiteTap); break;
            case 'TEMPS_TRAVAIL': rowData.push(recTemps); break;
            case 'DEFECT': rowData.push(recDefect); break;
            case 'PRODUCTIVITE': rowData.push((r.productiviteTap || 0) + '%'); break;
            case 'NOTES': rowData.push(r.notes || ''); break;
            case 'CREATED_AT': rowData.push(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')); break;
            default: rowData.push(''); break;
          }
        }

        if (rowData.length === 0 || !rowData.some(function(cell) { return cell !== ''; })) {
          rowData = [
            recId, r.date, r.shift || '', r.nomOperateur, recNbOps, r.size,
            r.poidsUn, r.productionRefTap, r.poidsShTap,
            r.quantiteTap, recTemps, recDefect, (r.productiviteTap || 0) + '%', r.notes || '',
            Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ];
          nbOpColIdx = 4;
        }

        sheet.appendRow(rowData);
        var appendedTapRow = sheet.getLastRow();
        sheet.getRange(appendedTapRow, 1).setNumberFormat('0').setValue(recId);
        if (nbOpColIdx !== -1) {
          sheet.getRange(appendedTapRow, nbOpColIdx + 1).setNumberFormat('0').setHorizontalAlignment('center').setValue(recNbOps);
        }
        checkAndAddOperateurToSheet(ss, r.nomOperateur);
      } else if (data.operation === 'Shrinking') {
        var prefShrinkAdd = data.sheetName || '${sheetShrinking}';
        var sheet = findSheetSmart(ss, prefShrinkAdd, ['shrinking', 'production_shrinking', 'shrink'], ['lotwelding', 'quantite']) || ss.insertSheet(prefShrinkAdd);
        var r = data.record || {};
        var recLongueur = Math.max(0, Number(r.longueurMetre) || 0);
        var recTemps = Math.min(7.25, Number(r.tempsTravail) || 7.25);
        var recDefect = Math.max(0, Number(r.defect) || 0);
        var recNbOps = countOperateursFromText(r.nomOperateur) || (Number(r.nbOperateurs) > 0 ? Math.round(Number(r.nbOperateurs)) : 0);

        if (sheet.getLastRow() === 0) {
          sheet.appendRow([
            'ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Longueur_m',
            'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques', 'Date_Enregistrement'
          ]);
          sheet.getRange(1, 1, 1, 15).setFontWeight('bold').setBackground('#E0F2FE');
        } else {
          ensureOperatorCountColumnOnSheet(sheet, '#E0F2FE', 'shrinking', false);
          ensureShrinkingLengthColumnOnSheet(sheet, '#E0F2FE');
        }

        var lastRow = sheet.getLastRow();
        var maxId = 0;
        if (lastRow > 1) {
          var colAValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
          for (var k = 0; k < colAValues.length; k++) {
            if (colAValues[k][0] instanceof Date && colAValues[k][0].getFullYear() <= 1900) continue;
            var rawVal = String(colAValues[k][0] || '').trim();
            var parsedNum = parseInt(rawVal.replace(/[^0-9]/g, ''), 10);
            if (!isNaN(parsedNum) && parsedNum > maxId) {
              maxId = parsedNum;
            }
          }
        }
        var nextCalculatedId = maxId > 0 ? (maxId + 1) : Math.max(1, lastRow);
        var clientPassedNum = parseInt(String(r.id || '').replace(/[^0-9]/g, ''), 10);
        var recId = (!isNaN(clientPassedNum) && clientPassedNum > 0) ? clientPassedNum : nextCalculatedId;

        var lastCol = Math.max(1, sheet.getLastColumn());
        var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

        function getShrinkingField(headerStr) {
          var h = String(headerStr || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\\u0300-\\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');

          if (h.indexOf('lotweld') !== -1 || h.indexOf('welding') !== -1) return 'LOT_WELDING';
          if (h === 'id' || h === 'no' || h === 'num' || h === 'numero' || h === 'code' || h === 'identifiant' || h === 'refid' || h === 'lot') return 'ID';
          if (h.indexOf('dateenr') !== -1 || h.indexOf('horodat') !== -1 || h.indexOf('timestamp') !== -1 || h.indexOf('created') !== -1) return 'CREATED_AT';
          if (h.indexOf('date') !== -1) return 'DATE';
          if (h.indexOf('shift') !== -1 || h.indexOf('poste') !== -1 || h.indexOf('equipe') !== -1 || h.indexOf('tour') !== -1) return 'SHIFT';
          if (isOperatorCountHeaderName(h)) return 'NB_OPERATEURS';
          if ((h.indexOf('operat') !== -1 || h.indexOf('agent') !== -1 || h.indexOf('nom') !== -1) && h.indexOf('poids') === -1) return 'OPERATEUR';
          if (h.indexOf('size') !== -1 || h.indexOf('diametr') !== -1 || h.indexOf('calibr') !== -1 || h.indexOf('pouce') !== -1) return 'SIZE';
          if ((h.indexOf('longueur') !== -1 || h.indexOf('metre') !== -1 || h.indexOf('length') !== -1) && h.indexOf('ref') === -1) return 'LONGUEUR_M';
          if (h.indexOf('ref') !== -1 || h.indexOf('standard') !== -1 || h.indexOf('objectif') !== -1 || h.indexOf('cadence') !== -1) return 'REF';
          if (h.indexOf('quantit') !== -1 || h.indexOf('qte') !== -1 || h.indexOf('pcs') !== -1 || h.indexOf('piece') !== -1) return 'QUANTITE';
          if (h.indexOf('heure') !== -1 || h.indexOf('tempstravail') !== -1 || h.indexOf('temps') !== -1 || h.indexOf('duree') !== -1 || h.indexOf('worktime') !== -1) return 'TEMPS_TRAVAIL';
          if (h.indexOf('defect') !== -1 || h.indexOf('rebut') !== -1 || h.indexOf('dechet') !== -1 || h.indexOf('scrap') !== -1 || h.indexOf('defaut') !== -1) return 'DEFECT';
          if (h.indexOf('productiv') !== -1 || h.indexOf('rendement') !== -1 || h.indexOf('taux') !== -1 || h.indexOf('pourcent') !== -1 || h.indexOf('%') !== -1) return 'PRODUCTIVITE';
          if (h.indexOf('remarq') !== -1 || h.indexOf('note') !== -1 || h.indexOf('obs') !== -1 || h.indexOf('comment') !== -1) return 'NOTES';
          return 'OTHER';
        }

        var rowData = [];
        var nbOpColIdx = -1;
        for (var cIdx = 0; cIdx < rawHeaders.length; cIdx++) {
          var field = getShrinkingField(rawHeaders[cIdx]);
          switch (field) {
            case 'ID': rowData.push(recId); break;
            case 'DATE': rowData.push(r.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')); break;
            case 'LOT_WELDING': rowData.push(r.lotWelding || ''); break;
            case 'SHIFT': rowData.push(r.shift || 'Matin'); break;
            case 'OPERATEUR': rowData.push(r.nomOperateur || ''); break;
            case 'NB_OPERATEURS': rowData.push(recNbOps); nbOpColIdx = cIdx; break;
            case 'SIZE': rowData.push(r.size || '1/4"'); break;
            case 'LONGUEUR_M': rowData.push(recLongueur); break;
            case 'REF': rowData.push(r.productionRefShrinking || 10000); break;
            case 'QUANTITE': rowData.push(r.quantiteShrinking || 0); break;
            case 'TEMPS_TRAVAIL': rowData.push(recTemps); break;
            case 'DEFECT': rowData.push(recDefect); break;
            case 'PRODUCTIVITE': rowData.push((r.productiviteShrinking || 0) + '%'); break;
            case 'NOTES': rowData.push(r.notes || ''); break;
            case 'CREATED_AT': rowData.push(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')); break;
            default: rowData.push(''); break;
          }
        }

        if (rowData.length === 0 || !rowData.some(function(cell) { return cell !== ''; })) {
          rowData = [
            recId, r.date, r.lotWelding || '', r.shift || '', r.nomOperateur, recNbOps, r.size, recLongueur,
            r.productionRefShrinking || 10000, r.quantiteShrinking || 0, recTemps, recDefect,
            (r.productiviteShrinking || 0) + '%', r.notes || '',
            Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
          ];
          nbOpColIdx = 5;
        }

        sheet.appendRow(rowData);
        var appendedShrinkRow = sheet.getLastRow();
        sheet.getRange(appendedShrinkRow, 1).setNumberFormat('0').setValue(recId);
        if (nbOpColIdx !== -1) {
          sheet.getRange(appendedShrinkRow, nbOpColIdx + 1).setNumberFormat('0').setHorizontalAlignment('center').setValue(recNbOps);
        }
        // En Shrinking, ne jamais enregistrer une équipe combinée comme un opérateur dans l'onglet Operateurs
        var shrinkOps = String(r.nomOperateur || '').split(/\\s*(?:\\/|\\+|,|;|\\||&)\\s*/g);
        for (var soi = 0; soi < shrinkOps.length; soi++) {
          var singleShrinkOp = String(shrinkOps[soi] || '').trim();
          if (singleShrinkOp) {
            checkAndAddOperateurToSheet(ss, singleShrinkOp);
          }
        }
      }
    }

    // 5. Ajout, modification de statut ou suppression d'un Opérateur
    else if (data.action === 'ADD_OPERATEUR') {
      var op = data.operateur;
      if (op && op.nom) {
        checkAndAddOperateurToSheet(ss, op.nom, op.matricule, op.poste, op.statut);
      }
    }
    else if (data.action === 'UPDATE_OPERATEUR_STATUT') {
      var opStatut = data.operateur || {};
      var targetStatut = String(opStatut.statut || '').toLowerCase().indexOf('inact') !== -1 ? 'Inactif' : 'Actif';
      var opSheetSt = findSheetSmart(ss, data.sheetName || '${sheetOperateurs}', ['operateurs', 'operateur', 'personnel', 'equipe'], ['nom', 'matricule']) || ss.insertSheet(data.sheetName || '${sheetOperateurs}');
      if (opSheetSt.getLastRow() === 0) {
        opSheetSt.appendRow(['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut']);
        opSheetSt.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#FEF3C7');
      }
      var stVals = opSheetSt.getDataRange().getValues();
      var stHeaders = stVals[0] || [];
      var stColIdx = -1;
      for (var shi = 0; shi < stHeaders.length; shi++) {
        var nh = String(stHeaders[shi] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (nh.indexOf('statut') !== -1 || nh.indexOf('actif') !== -1 || nh.indexOf('etat') !== -1) {
          stColIdx = shi;
          break;
        }
      }
      if (stColIdx === -1) {
        stColIdx = stHeaders.length;
        opSheetSt.getRange(1, stColIdx + 1).setValue('Statut').setFontWeight('bold').setBackground('#FEF3C7');
      }
      var updatedRow = false;
      for (var si = 1; si < stVals.length; si++) {
        var rowStId = String(stVals[si][0] || '').trim();
        var rowStNom = String(stVals[si][1] || '').trim().toLowerCase();
        if ((opStatut.id && rowStId === String(opStatut.id).trim()) || (opStatut.nom && rowStNom === String(opStatut.nom).trim().toLowerCase())) {
          opSheetSt.getRange(si + 1, stColIdx + 1).setValue(targetStatut);
          updatedRow = true;
          break;
        }
      }
      if (!updatedRow && opStatut.nom) {
        opSheetSt.appendRow([
          opStatut.id || ('op-' + new Date().getTime()),
          opStatut.nom,
          opStatut.matricule || ('OP-' + (stVals.length + 100)),
          opStatut.poste || 'Opérateur Production',
          targetStatut
        ]);
      }
      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        action: 'UPDATE_OPERATEUR_STATUT',
        statut: targetStatut
      })).setMimeType(ContentService.MimeType.JSON);
    }
    else if (data.action === 'DELETE_OPERATEUR') {
      var opDel = data.operateur || {};
      var opSheetDel = findSheetSmart(ss, data.sheetName || '${sheetOperateurs}', ['operateurs', 'operateur', 'personnel', 'equipe'], ['nom', 'matricule']);
      if (opSheetDel && opSheetDel.getLastRow() > 1) {
        var opVals = opSheetDel.getDataRange().getValues();
        for (var oi = opVals.length - 1; oi >= 1; oi--) {
          var rowOpId = String(opVals[oi][0] || '').trim();
          var rowOpNom = String(opVals[oi][1] || '').trim().toLowerCase();
          if ((opDel.id && rowOpId === String(opDel.id).trim()) || (opDel.nom && rowOpNom === String(opDel.nom).trim().toLowerCase())) {
            opSheetDel.deleteRow(oi + 1);
            break;
          }
        }
      }
    }

    // 6. Ajout ou suppression d'un Type de Coupe
    else if (data.action === 'ADD_TYPE_CUTT') {
      var tc = data.typeCutt;
      if (tc && tc.nom) {
        var prefT = data.sheetName || '${sheetTypesCutt}';
        var typeSheet = findSheetSmart(ss, prefT, ['types_coupe', 'typescoupe', 'type_cutt', 'typecutt', 'types_de_coupe'], ['type', 'calibr']) || ss.insertSheet(prefT);
        if (typeSheet.getLastRow() === 0) {
          typeSheet.appendRow(['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut']);
          typeSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#EDE9FE');
        }
        typeSheet.appendRow([
          tc.id || ('type-' + new Date().getTime()),
          tc.nom,
          tc.description || 'Type de coupe',
          tc.calibresCompatibles || '1/4", 3/8", 1/2", 5/8"',
          tc.statut || 'Actif'
        ]);
      }
    }
    else if (data.action === 'DELETE_TYPE_CUTT') {
      var tcDel = data.typeCutt || {};
      var tcSheetDel = findSheetSmart(ss, data.sheetName || '${sheetTypesCutt}', ['types_coupe', 'typescoupe', 'type_cutt', 'typecutt', 'types_de_coupe'], ['type', 'calibr']);
      if (tcSheetDel && tcSheetDel.getLastRow() > 1) {
        var tcVals = tcSheetDel.getDataRange().getValues();
        for (var ti = tcVals.length - 1; ti >= 1; ti--) {
          var rowTcId = String(tcVals[ti][0] || '').trim();
          var rowTcNom = String(tcVals[ti][1] || '').trim().toLowerCase();
          if ((tcDel.id && rowTcId === String(tcDel.id).trim()) || (tcDel.nom && rowTcNom === String(tcDel.nom).trim().toLowerCase())) {
            tcSheetDel.deleteRow(ti + 1);
            break;
          }
        }
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ status: 'success' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Fonction interne d'enregistrement automatique d'un opérateur dans l'onglet Opérateurs
function checkAndAddOperateurToSheet(ss, nomOperateur, matricule, poste, statut) {
  if (!nomOperateur) return;
  var parts = String(nomOperateur)
    .split(/\\s*(?:\\/|\\+|,|;|\\||&)\\s*/g)
    .map(function(s) { return s.trim(); })
    .filter(Boolean);
  if (parts.length === 0) return;
  if (parts.length > 1) {
    for (var pi = 0; pi < parts.length; pi++) {
      checkAndAddOperateurToSheet(ss, parts[pi]);
    }
    return;
  }
  var singleNom = parts[0];

  var sheet = findSheetSmart(ss, '${sheetOperateurs}', ['operat', 'agent', 'personnel', 'nom', 'equipe']) || ss.insertSheet('${sheetOperateurs}');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut']);
    sheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#FEF3C7');
  }

  var values = sheet.getDataRange().getValues();
  var exists = false;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').trim().toLowerCase() === singleNom.toLowerCase()) {
      exists = true;
      break;
    }
  }

  if (!exists) {
    var safeStatut = String(statut || '').toLowerCase().indexOf('inact') !== -1 ? 'Inactif' : 'Actif';
    sheet.appendRow([
      'op-' + new Date().getTime(),
      singleNom,
      matricule || ('OP-' + (values.length + 100)),
      poste || 'Opérateur Production',
      safeStatut
    ]);
  }
}

// Compte le nombre d'opérateurs distincts présents dans une cellule Nom_Operateur (ex: "Ali / Ayoub" -> 2)
function countOperateursFromText(raw) {
  var str = String(raw || '').trim();
  if (!str) return 0;
  var parts = str
    .split(/\\s*(?:\\/|\\+|,|;|\\||&)\\s*/g)
    .map(function(s) { return s.trim(); })
    .filter(Boolean);
  var seen = {};
  var count = 0;
  for (var i = 0; i < parts.length; i++) {
    var key = parts[i].toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      count++;
    }
  }
  return count;
}

// Reconnaît un en-tête normalisé correspondant à la colonne Nb_Operateurs (évite toute collision avec Nom_Operateur)
function isOperatorCountHeaderName(h) {
  return (
    h.indexOf('nboperat') !== -1 ||
    h.indexOf('nbroperat') !== -1 ||
    h.indexOf('nbreoperat') !== -1 ||
    h.indexOf('nbagent') !== -1 ||
    ((h.indexOf('nombre') !== -1 || h.indexOf('count') !== -1 || h.indexOf('total') !== -1 || h.indexOf('qte') !== -1 || h.indexOf('quantit') !== -1) &&
      (h.indexOf('operat') !== -1 || h.indexOf('agent') !== -1)) ||
    h.indexOf('effectif') !== -1 ||
    h === 'nbop' ||
    h === 'nbops' ||
    h === 'nbrop' ||
    h === 'nbreop'
  );
}

// Ajoute proprement la colonne Nb_Operateurs juste après Nom_Operateur (visible dans Google Sheets uniquement)
function ensureOperatorCountColumnOnSheet(sheet, bgColor, sheetKind, recalculateAll) {
  if (!sheet) return { added: false, sheetName: '' };
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    var defaultHeaders;
    if (sheetKind === 'shrinking') {
      defaultHeaders = [
        'ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Longueur_m',
        'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques', 'Date_Enregistrement'
      ];
    } else if (sheetKind === 'tapring') {
      defaultHeaders = [
        'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
        'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
        'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
      ];
    } else {
      defaultHeaders = [
        'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
        'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
        'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
      ];
    }
    sheet.appendRow(defaultHeaders);
    sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold').setBackground(bgColor || '#E0E7FF');
    return { added: true, sheetName: sheet.getName() };
  }

  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  function normH(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  var nbIdx = rawHeaders.findIndex(function(h) {
    return isOperatorCountHeaderName(normH(h));
  });

  var opIdx = rawHeaders.findIndex(function(h) {
    var nh = normH(h);
    return !isOperatorCountHeaderName(nh) && (nh.indexOf('operat') !== -1 || nh.indexOf('agent') !== -1 || nh.indexOf('nom') !== -1) && nh.indexOf('poids') === -1;
  });

  if (nbIdx === -1) {
    var targetCol = opIdx !== -1 ? (opIdx + 2) : (lastCol + 1);
    if (opIdx !== -1 && targetCol <= lastCol) {
      sheet.insertColumnBefore(targetCol);
    }
    try {
      sheet.getRange(1, targetCol, Math.max(1, sheet.getMaxRows()), 1).clearDataValidations();
    } catch (dvErr) {}

    sheet.getRange(1, targetCol).setValue('Nb_Operateurs').setFontWeight('bold').setBackground(bgColor || '#E0E7FF');

    if (lastRow > 1) {
      var sampleCols = sheet.getRange(2, 1, lastRow - 1, Math.min(sheet.getLastColumn(), 8)).getValues();
      var opValues = opIdx !== -1 ? sheet.getRange(2, opIdx + 1, lastRow - 1, 1).getValues() : null;
      var fillValues = [];
      for (var r = 0; r < lastRow - 1; r++) {
        var rowHasData = sampleCols[r].some(function(v) { return v !== '' && v !== null && v !== undefined; });
        var opCell = opValues ? opValues[r][0] : '';
        fillValues.push([rowHasData ? countOperateursFromText(opCell) : '']);
      }
      sheet.getRange(2, targetCol, lastRow - 1, 1).setValues(fillValues).setNumberFormat('0').setHorizontalAlignment('center');
    }

    return { added: true, sheetName: sheet.getName(), columnIndex: targetCol };
  }

  // Si la colonne existe déjà, remplir uniquement les cellules vides (ou recalculer toutes les lignes sur demande)
  if (lastRow > 1 && opIdx !== -1) {
    var existingNbVals = sheet.getRange(2, nbIdx + 1, lastRow - 1, 1).getValues();
    var currentOpVals = sheet.getRange(2, opIdx + 1, lastRow - 1, 1).getValues();
    var updatedVals = [];
    var hasChanges = false;
    for (var ri = 0; ri < lastRow - 1; ri++) {
      var curOp = String(currentOpVals[ri][0] || '').trim();
      var curNb = existingNbVals[ri][0];
      var isBlank = curNb === '' || curNb === null || curNb === undefined;
      if (curOp && (isBlank || (recalculateAll && Number(curNb) !== countOperateursFromText(curOp)))) {
        updatedVals.push([countOperateursFromText(curOp)]);
        hasChanges = true;
      } else {
        updatedVals.push([curNb]);
      }
    }
    if (hasChanges) {
      sheet.getRange(2, nbIdx + 1, lastRow - 1, 1).setValues(updatedVals).setNumberFormat('0').setHorizontalAlignment('center');
    }
  }

  return { added: false, sheetName: sheet.getName(), columnIndex: nbIdx + 1 };
}

// Ajoute proprement la colonne Temps_Travail_h avant la colonne Productivité (ou à la fin) si elle est absente
function ensureWorkTimeColumnOnSheet(sheet, bgColor, isTapring) {
  if (!sheet) return { added: false, sheetName: '' };
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    var defaultHeaders = isTapring
      ? [
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
          'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
          'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
        ]
      : [
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
          'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
          'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
        ];
    sheet.appendRow(defaultHeaders);
    sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold').setBackground(bgColor || '#E0E7FF');
    return { added: true, sheetName: sheet.getName() };
  }

  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  function normH(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  var hasTemps = rawHeaders.some(function(h) {
    var nh = normH(h);
    return (
      nh.indexOf('tempstravail') !== -1 ||
      nh.indexOf('temps') !== -1 ||
      nh.indexOf('duree') !== -1 ||
      nh.indexOf('heure') !== -1 ||
      nh.indexOf('worktime') !== -1
    );
  });

  if (hasTemps) {
    return { added: false, sheetName: sheet.getName() };
  }

  // Insérer juste avant Productivité si présente, sinon en fin de ligne
  var prodIdx = rawHeaders.findIndex(function(h) {
    var nh = normH(h);
    return nh.indexOf('productiv') !== -1 || nh.indexOf('rendement') !== -1 || nh.indexOf('taux') !== -1 || String(h || '').indexOf('%') !== -1;
  });

  var targetCol = prodIdx !== -1 ? (prodIdx + 1) : (lastCol + 1);
  if (prodIdx !== -1) {
    sheet.insertColumnBefore(targetCol);
  }

  sheet.getRange(1, targetCol).setValue('Temps_Travail_h').setFontWeight('bold').setBackground(bgColor || '#E0E7FF');

  if (lastRow > 1) {
    var fillValues = [];
    for (var r = 2; r <= lastRow; r++) {
      fillValues.push([7.25]);
    }
    sheet.getRange(2, targetCol, lastRow - 1, 1).setValues(fillValues).setNumberFormat('0.00');
  }

  return { added: true, sheetName: sheet.getName(), columnIndex: targetCol };
}

// Ajoute proprement la colonne Defect_Kg avant la colonne Productivité (ou à la fin) si elle est absente
function ensureDefectColumnOnSheet(sheet, bgColor, isTapring) {
  if (!sheet) return { added: false, sheetName: '' };
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    var defaultHeaders = isTapring
      ? [
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)',
          'Poids_Un_Kg', 'Production_Ref_Tap_pcs', 'Poids_SH_Tap_Kg',
          'Quantite_Tap_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Tap_Pourcent', 'Notes', 'Date_Enregistrement'
        ]
      : [
          'ID', 'Date', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Type_Cutt',
          'Poids_Un_Kg', 'Production_Ref_Cutt', 'Poids_SH_Cutt_Kg',
          'Quantite_Cutt_pcs', 'Temps_Travail_h', 'Defect_Kg', 'Productivite_Cutt_Pourcent', 'Notes', 'Date_Enregistrement'
        ];
    sheet.appendRow(defaultHeaders);
    sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold').setBackground(bgColor || '#E0E7FF');
    return { added: true, sheetName: sheet.getName() };
  }

  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  function normH(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  var hasDefect = rawHeaders.some(function(h) {
    var nh = normH(h);
    return (
      nh.indexOf('defect') !== -1 ||
      nh.indexOf('rebut') !== -1 ||
      nh.indexOf('dechet') !== -1 ||
      nh.indexOf('scrap') !== -1 ||
      nh.indexOf('defaut') !== -1
    );
  });

  if (hasDefect) {
    return { added: false, sheetName: sheet.getName() };
  }

  // Insérer juste avant Productivité si présente, sinon en fin de ligne
  var prodIdx = rawHeaders.findIndex(function(h) {
    var nh = normH(h);
    return nh.indexOf('productiv') !== -1 || nh.indexOf('rendement') !== -1 || nh.indexOf('taux') !== -1 || String(h || '').indexOf('%') !== -1;
  });

  var targetCol = prodIdx !== -1 ? (prodIdx + 1) : (lastCol + 1);
  if (prodIdx !== -1) {
    sheet.insertColumnBefore(targetCol);
  }

  sheet.getRange(1, targetCol).setValue('Defect_Kg').setFontWeight('bold').setBackground(bgColor || '#E0E7FF');

  if (lastRow > 1) {
    var fillValues = [];
    for (var r = 2; r <= lastRow; r++) {
      fillValues.push([0]);
    }
    sheet.getRange(2, targetCol, lastRow - 1, 1).setValues(fillValues).setNumberFormat('0.000');
  }

  return { added: true, sheetName: sheet.getName(), columnIndex: targetCol };
}

// Ajoute proprement la colonne Longueur_m après Size (Pouces) dans la feuille Shrinking si elle est absente
function ensureShrinkingLengthColumnOnSheet(sheet, bgColor) {
  if (!sheet) return { added: false, sheetName: '' };
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    var defaultHeaders = [
      'ID', 'Date', 'Lot_Welding', 'Shift', 'Nom_Operateur', 'Nb_Operateurs', 'Size (Pouces)', 'Longueur_m',
      'Quantite_Ref', 'Quantite', 'Heure_Travail_h', 'Defect', 'Productivite_Pourcent', 'Remarques', 'Date_Enregistrement'
    ];
    sheet.appendRow(defaultHeaders);
    sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold').setBackground(bgColor || '#E0F2FE');
    return { added: true, sheetName: sheet.getName() };
  }

  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  function normH(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  var hasLength = rawHeaders.some(function(h) {
    var nh = normH(h);
    return (nh.indexOf('longueur') !== -1 || nh.indexOf('metre') !== -1 || nh.indexOf('length') !== -1) && nh.indexOf('ref') === -1;
  });

  if (hasLength) {
    return { added: false, sheetName: sheet.getName() };
  }

  var sizeIdx = rawHeaders.findIndex(function(h) {
    var nh = normH(h);
    return nh.indexOf('size') !== -1 || nh.indexOf('pouce') !== -1 || nh.indexOf('calibr') !== -1 || nh.indexOf('diametr') !== -1;
  });

  var targetCol = sizeIdx !== -1 ? (sizeIdx + 2) : (lastCol + 1);
  if (sizeIdx !== -1 && targetCol <= lastCol) {
    sheet.insertColumnBefore(targetCol);
  }

  sheet.getRange(1, targetCol).setValue('Longueur_m').setFontWeight('bold').setBackground(bgColor || '#E0F2FE');

  if (lastRow > 1) {
    var fillValues = [];
    for (var r = 2; r <= lastRow; r++) {
      fillValues.push([0]);
    }
    sheet.getRange(2, targetCol, lastRow - 1, 1).setValues(fillValues).setNumberFormat('0.00');
  }

  return { added: true, sheetName: sheet.getName(), columnIndex: targetCol };
}
`;
}



export type OperationType = 'Cutting_12cm' | 'Tapring' | 'Shrinking';

export interface SizeParameter {
  id: string;
  size: string; // "1/4\"", "3/8\"", "1/2\"", "5/8\""
  poidsUnitaire: number; // Poids Unitaire FIXE pour cette taille (en kilogrammes, Kg/unité)
  productionRefCutting: number; // Référence de production standard Cutting (pièces / shift)
  productionRefTapring: number; // Référence de production standard Tapring (pièces / shift)
  productionRefShrinking?: number; // Référence de production standard Shrinking (pièces / shift)
  typesCuttAllow?: string[]; // Types de coupes disponibles pour cette taille
  diametreMm?: number;
  equivalentMm?: string; // ex: "6.35 mm", "9.53 mm"
  colorTheme?: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' | 'indigo' | 'red' | 'yellow';
  description?: string;
}

export interface ProductionCuttingRecord {
  id: string;
  date: string; // YYYY-MM-DD
  shift?: 'Matin' | 'Après-midi' | 'Nuit';
  nomOperateur: string;
  size: string;
  typeCutt: string; // ex: "Coupe tube", "Cutting Saw"
  poidsUn: number; // Poids unitaire (fixe selon Size, en Kg/unité)
  productionRefCutt: number; // Référence de production
  poidsShCutt: number; // Poids pesé du shift / lot (en Kg)
  quantiteCutt: number; // Calculé : Poids_SH_Cutt / Poids_Un
  tempsTravail: number; // Temps de travail saisi (en heures, max 7.25)
  defectKg: number; // Defect généré saisi (en Kg, >= 0)
  productiviteCutt: number; // Calculé : ((Quantite_Cutt * 7.25) / (Production_Ref_Cutt * Temps_Travail)) * 100
  notes?: string;
  createdAt: string; // ISO string
}

export interface ProductionTapringRecord {
  id: string;
  date: string; // YYYY-MM-DD
  shift?: 'Matin' | 'Après-midi' | 'Nuit';
  nomOperateur: string;
  size: string;
  poidsUn: number; // Poids unitaire (fixe selon Size, en Kg/unité)
  productionRefTap: number; // Référence de production
  poidsShTap: number; // Poids pesé du shift / lot (en Kg)
  quantiteTap: number; // Calculé : Poids_SH_Tap / Poids_Un
  tempsTravail: number; // Temps de travail saisi (en heures, max 7.25)
  defectKg: number; // Defect généré saisi (en Kg, >= 0)
  productiviteTap: number; // Calculé : ((Quantite_Tap * 7.25) / (Production_Ref_Tap * Temps_Travail)) * 100
  notes?: string;
  createdAt: string; // ISO string
}

export interface ProductionShrinkingRecord {
  id: string;
  date: string; // YYYY-MM-DD
  lotWelding: string; // Lot welding
  shift?: 'Matin' | 'Après-midi' | 'Nuit';
  nomOperateur: string;
  size: string;
  longueurMetre: number; // Longueur en mètre (m)
  productionRefShrinking: number; // Quantité_Réf de référence pour Shrinking
  quantiteShrinking: number; // Quantité réalisée saisie directement (pièces)
  tempsTravail: number; // Heure travail saisie (en heures, > 0 et <= 7.25)
  defect: number; // Defect saisi (>= 0)
  productiviteShrinking: number; // Calculé : (Quantite * 7.25 / (Quantite_Ref * Temps_Travail)) * 100
  notes?: string; // Remarques
  createdAt: string; // ISO string
}

export interface ShrinkingShiftSummary {
  id: string;
  date: string;
  shift: 'Matin' | 'Après-midi' | 'Nuit' | string;
  nomOperateur: string;
  sizes: string[];
  lotWeldings: string[];
  lotCount: number;
  longueurs: number[];
  longueurTotale: number;
  quantiteShift: number;
  quantiteRef: number;
  heureTravail: number;
  defectTotal: number;
  productivite: number;
  notes?: string;
}

export type AnyProductionRecord =
  | (ProductionCuttingRecord & { operation: 'Cutting_12cm' })
  | (ProductionTapringRecord & { operation: 'Tapring' })
  | (ProductionShrinkingRecord & { operation: 'Shrinking' });

export interface DashboardFilters {
  dateDebut: string;
  dateFin: string;
  operations: OperationType[]; // [] = Toutes les opérations
  sizes: string[]; // [] = Toutes les tailles
  longueurs?: string[]; // [] = Toutes les longueurs (Shrinking)
  nomOperateurs: string[]; // [] = Tous les opérateurs
}

export interface KPIStats {
  totalLots: number;
  totalQuantite: number;
  totalPoidsKg: number;
  totalDefectKg: number;
  totalDefectShrinking: number;
  productiviteMoyenne: number;
  tauxSuccesObjectif: number; // % of lots >= 100%
  topOperateur: { name: string; productivite: number; count: number } | null;
  productiviteCutting: number;
  productiviteTapring: number;
  productiviteShrinking: number;
}

export interface OperateurRecord {
  id: string;
  nom: string;
  matricule?: string;
  poste?: string;
  statut?: 'Actif' | 'Inactif';
}

export interface TypeCuttRecord {
  id: string;
  nom: string;
  description?: string;
  calibresCompatibles?: string;
  statut?: 'Actif' | 'Inactif';
}

export interface LinkedSheetConfig {
  spreadsheetUrl: string; // URL complète de la feuille Google Sheets
  spreadsheetId: string; // ID extrait de l'URL
  sheetNameCutting: string; // Nom de l'onglet pour Cutting (défaut: Production_Cutting)
  sheetNameTapring: string; // Nom de l'onglet pour Tapring (défaut: Production_Tapring)
  sheetNameShrinking?: string; // Nom de l'onglet pour Shrinking (défaut: Shrinking)
  sheetNameParams: string; // Nom de l'onglet pour Paramètres (défaut: Parametres_Production)
  sheetNameOperateurs?: string; // Nom de l'onglet pour Opérateurs (défaut: Operateurs)
  sheetNameTypesCutt?: string; // Nom de l'onglet pour Types de Coupe (défaut: Types_Coupe)
  webhookUrl?: string; // URL du Web App Google Apps Script pour l'enregistrement direct et la lecture
  isConnected: boolean;
  linkedAt?: string;
  lastSyncedAt?: string;
  lastFetchedAt?: string;
  autoSyncEnabled?: boolean;
  autoSyncIntervalSec?: number;
  syncError?: string;
  fetchedCounts?: {
    cutting: number;
    tapring: number;
    shrinking?: number;
    params?: number;
    operateurs?: number;
    typesCutt?: number;
  };
}

export interface SaveRecordSyncResult {
  status: 'synced' | 'queued' | 'missing_webhook' | 'local_only';
  message?: string;
}





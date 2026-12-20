import { useState, useMemo, useEffect } from 'react';
import {
  BarChart3,
  Filter,
  Calendar,
  Layers,
  User,
  Scissors,
  Gauge,
  Flame,
  TrendingUp,
  Download,
  Copy,
  Check,
  RefreshCw,
  Search,
  ArrowUpDown,
  Trophy,
  PieChart,
  X,
} from 'lucide-react';
import {
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  DashboardFilters,
  SizeParameter,
  OperationType,
} from '../types/production';
import {
  calculateKPIs,
  generateCSV,
  downloadCSV,
  copyTableTSVToClipboard,
  getSizeColorTheme,
  MAX_WORK_HOURS,
  sanitizeWorkTime,
  sanitizeDefectKg,
  sanitizeShrinkingDefect,
  sanitizeLongueurMetre,
  getShrinkingLengths,
  formatWeightKg,
  parseShrinkingOperateurs,
  formatShrinkingOperateurs,
  formatOperationLabel,
} from '../utils/storage';
import { ProductivityBadge } from './ProductivityBadge';
import { SizeBadge } from './SizeBadge';
import { MultiSelectDropdown } from './MultiSelectDropdown';

interface KPIDashboardProps {
  cuttingRecords: ProductionCuttingRecord[];
  tapringRecords: ProductionTapringRecord[];
  shrinkingRecords: ProductionShrinkingRecord[];
  parametres: SizeParameter[];
  operateurs: string[];
  onNavigateToCutting: () => void;
  onNavigateToTapring: () => void;
  onNavigateToShrinking?: () => void;
}

export function KPIDashboard({
  cuttingRecords,
  tapringRecords,
  shrinkingRecords,
  parametres,
  operateurs,
  onNavigateToCutting,
  onNavigateToTapring,
}: KPIDashboardProps) {
  // Filters state (tableaux vides = tout sélectionné)
  const [filters, setFilters] = useState<DashboardFilters>({
    dateDebut: '',
    dateFin: '',
    operations: [],
    sizes: [],
    longueurs: [],
    nomOperateurs: [],
  });

  // Enregistrements filtrés par période et opération(s) sélectionnée(s) pour alimenter en cascade Size et Opérateur
  const scopedRecordsByOperation = useMemo(() => {
    const dateDebut = filters.dateDebut ? new Date(filters.dateDebut) : null;
    const dateFin = filters.dateFin ? new Date(filters.dateFin + 'T23:59:59') : null;
    const hasOperationFilter = filters.operations.length > 0;

    const matchDate = (r: { date: string }) => {
      if (!dateDebut && !dateFin) return true;
      const rDate = new Date(r.date);
      if (dateDebut && rDate < dateDebut) return false;
      if (dateFin && rDate > dateFin) return false;
      return true;
    };

    const scopedCutting =
      !hasOperationFilter || filters.operations.includes('Cutting_12cm')
        ? cuttingRecords.filter(matchDate)
        : [];
    const scopedTapring =
      !hasOperationFilter || filters.operations.includes('Tapring')
        ? tapringRecords.filter(matchDate)
        : [];
    const scopedShrinking =
      !hasOperationFilter || filters.operations.includes('Shrinking')
        ? shrinkingRecords.filter(matchDate)
        : [];

    return {
      scopedCutting,
      scopedTapring,
      scopedShrinking,
      isScoped: hasOperationFilter || Boolean(filters.dateDebut) || Boolean(filters.dateFin),
    };
  }, [cuttingRecords, tapringRecords, shrinkingRecords, filters.operations, filters.dateDebut, filters.dateFin]);

  // Opérateurs et équipes Shrinking (1 à 4 opérateurs) filtrés selon l'opération et la période choisies
  const allOperatorOptions = useMemo(() => {
    const { scopedCutting, scopedTapring, scopedShrinking, isScoped } = scopedRecordsByOperation;
    const individualSet = new Set<string>(isScoped ? [] : operateurs);
    scopedCutting.forEach((r) => r.nomOperateur && individualSet.add(r.nomOperateur));
    scopedTapring.forEach((r) => r.nomOperateur && individualSet.add(r.nomOperateur));

    // Équipes Shrinking (1, 2, 3 ou 4 opérateurs) ayant effectivement travaillé dans la sélection
    const shrinkingTeamsByKey = new Map<string, { display: string; count: number }>();
    scopedShrinking.forEach((r) => {
      if (!r.nomOperateur) return;
      const ops = parseShrinkingOperateurs(r.nomOperateur);
      if (ops.length > 0) {
        ops.forEach((op) => individualSet.add(op));
        if (ops.length > 1) {
          const teamDisplay = formatShrinkingOperateurs(ops);
          const sortedKey = [...ops].map((o) => o.toLowerCase()).sort().join('|');
          if (!shrinkingTeamsByKey.has(sortedKey)) {
            shrinkingTeamsByKey.set(sortedKey, { display: teamDisplay, count: ops.length });
          }
        }
      } else {
        individualSet.add(r.nomOperateur);
      }
    });

    const optionsList: Array<{ value: string; label: string; subLabel?: string; dotColor?: string }> = [];

    shrinkingTeamsByKey.forEach((team) => {
      optionsList.push({
        value: team.display,
        label: team.display,
        subLabel: `Équipe ${team.count} op.`,
        dotColor: '#38bdf8',
      });
    });

    individualSet.forEach((op) => {
      if (!op) return;
      // Éviter un éventuel doublon si un nom combiné s'est glissé dans cutting/tapring
      if (parseShrinkingOperateurs(op).length > 1) return;
      optionsList.push({
        value: op,
        label: op,
      });
    });

    return optionsList.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [operateurs, scopedRecordsByOperation]);

  const operationOptions = useMemo(
    () => [
      { value: 'Cutting_12cm', label: '1. Cutting_12cm', dotColor: '#818cf8' },
      { value: 'Tapring', label: '2. Tappring', dotColor: '#34d399' },
      { value: 'Shrinking', label: '3. Shrinking', dotColor: '#38bdf8' },
    ],
    []
  );

  // Tailles (Pouces) filtrées selon l'opération et la période choisies
  const sizeOptions = useMemo(() => {
    const { scopedCutting, scopedTapring, scopedShrinking, isScoped } = scopedRecordsByOperation;
    const paramBySize = new Map(parametres.map((p) => [p.size, p]));

    if (!isScoped) {
      const allSizesSet = new Set<string>(parametres.map((p) => p.size));
      scopedCutting.forEach((r) => r.size && allSizesSet.add(r.size));
      scopedTapring.forEach((r) => r.size && allSizesSet.add(r.size));
      scopedShrinking.forEach((r) => r.size && allSizesSet.add(r.size));

      return Array.from(allSizesSet).map((size) => {
        const param = paramBySize.get(size);
        return {
          value: size,
          label: size,
          subLabel: param?.equivalentMm || undefined,
          dotColor: getSizeColorTheme(size).accentHex,
        };
      });
    }

    const usedSizesSet = new Set<string>();
    scopedCutting.forEach((r) => r.size && usedSizesSet.add(r.size));
    scopedTapring.forEach((r) => r.size && usedSizesSet.add(r.size));
    scopedShrinking.forEach((r) => r.size && usedSizesSet.add(r.size));

    // Conserver l'ordre standard des paramètres, puis ajouter d'éventuelles tailles personnalisées
    const orderedSizes: string[] = [];
    parametres.forEach((p) => {
      if (usedSizesSet.has(p.size) && !orderedSizes.includes(p.size)) {
        orderedSizes.push(p.size);
      }
    });
    Array.from(usedSizesSet)
      .sort((a, b) => a.localeCompare(b, 'fr'))
      .forEach((sz) => {
        if (!orderedSizes.includes(sz)) {
          orderedSizes.push(sz);
        }
      });

    return orderedSizes.map((size) => {
      const param = paramBySize.get(size);
      return {
        value: size,
        label: size,
        subLabel: param?.equivalentMm || undefined,
        dotColor: getSizeColorTheme(size).accentHex,
      };
    });
  }, [parametres, scopedRecordsByOperation]);

  // Longueurs (m) Shrinking filtrées selon l'opération et la période choisies
  const longueurOptions = useMemo(() => {
    const { scopedShrinking, isScoped } = scopedRecordsByOperation;
    const lengthsSet = new Set<number>(isScoped ? [] : getShrinkingLengths());
    scopedShrinking.forEach((r) => {
      const len = sanitizeLongueurMetre(r.longueurMetre);
      if (len > 0) lengthsSet.add(len);
    });

    return Array.from(lengthsSet)
      .sort((a, b) => a - b)
      .map((len) => ({
        value: String(len),
        label: `${len} m`,
        dotColor: '#38bdf8',
      }));
  }, [scopedRecordsByOperation]);

  // Nettoyer automatiquement les tailles/longueurs/opérateurs sélectionnés qui ne concernent pas les opérations filtrées
  useEffect(() => {
    const validSizes = new Set(sizeOptions.map((o) => o.value));
    const validLongueurs = new Set(longueurOptions.map((o) => o.value));
    const validOps = new Set(allOperatorOptions.map((o) => o.value));
    setFilters((prev) => {
      const currentLongueurs = prev.longueurs || [];
      const nextSizes = prev.sizes.filter((s) => validSizes.has(s));
      const nextLongueurs = currentLongueurs.filter((l) => validLongueurs.has(l));
      const nextOps = prev.nomOperateurs.filter((op) => validOps.has(op));
      if (
        nextSizes.length === prev.sizes.length &&
        nextLongueurs.length === currentLongueurs.length &&
        nextOps.length === prev.nomOperateurs.length
      ) {
        return prev;
      }
      return {
        ...prev,
        sizes: nextSizes,
        longueurs: nextLongueurs,
        nomOperateurs: nextOps,
      };
    });
  }, [sizeOptions, longueurOptions, allOperatorOptions]);

  // Table active tab & search
  const [activeTableTab, setActiveTableTab] = useState<'all' | 'cutting' | 'tapring' | 'shrinking'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);
  const [chartMetricMode, setChartMetricMode] = useState<'both' | 'productivity' | 'quantity' | 'time'>('both');
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  // Quick preset helper
  const setDatePreset = (preset: 'all' | 'today' | 'week' | 'month') => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    if (preset === 'all') {
      setFilters((prev) => ({ ...prev, dateDebut: '', dateFin: '' }));
    } else if (preset === 'today') {
      setFilters((prev) => ({ ...prev, dateDebut: todayStr, dateFin: todayStr }));
    } else if (preset === 'week') {
      const past = new Date();
      past.setDate(past.getDate() - 7);
      setFilters((prev) => ({
        ...prev,
        dateDebut: past.toISOString().split('T')[0],
        dateFin: todayStr,
      }));
    } else if (preset === 'month') {
      const past = new Date();
      past.setDate(past.getDate() - 30);
      setFilters((prev) => ({
        ...prev,
        dateDebut: past.toISOString().split('T')[0],
        dateFin: todayStr,
      }));
    }
  };

  // KPI Calculations
  const { stats, filteredCutting, filteredTapring, filteredShrinking, shrinkingShifts } = useMemo(() => {
    return calculateKPIs(cuttingRecords, tapringRecords, filters, shrinkingRecords);
  }, [cuttingRecords, tapringRecords, shrinkingRecords, filters]);

  // Combined records for global view (Shrinking est regroupé par Opérateur & Shift, non détaillé par lot)
  const combinedRecords = useMemo(() => {
    const rawList: Array<{
      id: string;
      date: string;
      shift?: string;
      operationName: 'Cutting_12cm' | 'Tapring' | 'Shrinking';
      nomOperateur: string;
      size: string;
      sizesList?: string[];
      typeCutt?: string;
      lotWeldings?: string[];
      lotCount?: number;
      longueursList?: number[];
      longueurMetre: number | null;
      poidsUn: number | null;
      poidsSh: number | null;
      quantite: number;
      productionRef: number;
      tempsTravail: number;
      defectValue: number;
      isDefectKg: boolean;
      productivite: number;
      notes?: string;
    }> = [
      ...filteredCutting.map((r) => ({
        id: r.id,
        date: r.date,
        shift: r.shift,
        operationName: 'Cutting_12cm' as const,
        nomOperateur: r.nomOperateur,
        size: r.size,
        typeCutt: r.typeCutt,
        longueurMetre: null,
        poidsUn: r.poidsUn,
        poidsSh: r.poidsShCutt,
        quantite: r.quantiteCutt,
        productionRef: r.productionRefCutt,
        tempsTravail: r.tempsTravail,
        defectValue: sanitizeDefectKg(r.defectKg),
        isDefectKg: true,
        productivite: r.productiviteCutt,
        notes: r.notes,
      })),
      ...filteredTapring.map((r) => ({
        id: r.id,
        date: r.date,
        shift: r.shift,
        operationName: 'Tapring' as const,
        nomOperateur: r.nomOperateur,
        size: r.size,
        longueurMetre: null,
        poidsUn: r.poidsUn,
        poidsSh: r.poidsShTap,
        quantite: r.quantiteTap,
        productionRef: r.productionRefTap,
        tempsTravail: r.tempsTravail,
        defectValue: sanitizeDefectKg(r.defectKg),
        isDefectKg: true,
        productivite: r.productiviteTap,
        notes: r.notes,
      })),
      ...shrinkingShifts.map((s) => ({
        id: s.id,
        date: s.date,
        shift: s.shift,
        operationName: 'Shrinking' as const,
        nomOperateur: s.nomOperateur,
        size: s.sizes.join(', ') || '1/4"',
        sizesList: s.sizes,
        lotWeldings: s.lotWeldings,
        lotCount: s.lotCount,
        longueursList: s.longueurs,
        longueurMetre: null,
        poidsUn: null,
        poidsSh: null,
        quantite: s.quantiteShift,
        productionRef: s.quantiteRef,
        tempsTravail: s.heureTravail,
        defectValue: s.defectTotal,
        isDefectKg: false,
        productivite: s.productivite,
        notes: s.notes,
      })),
    ];

    // Sort by date descending
    rawList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Assign strictly unique React keys (operations share numeric IDs starting at 1)
    const seenKeys = new Map<string, number>();
    const list = rawList.map((r) => {
      const baseKey = `${r.operationName}-${r.id}`;
      const count = (seenKeys.get(baseKey) || 0) + 1;
      seenKeys.set(baseKey, count);
      return {
        ...r,
        _rowKey: count === 1 ? baseKey : `${baseKey}#${count}`,
      };
    });

    if (!searchTerm.trim()) return list;

    const query = searchTerm.toLowerCase();
    return list.filter(
      (r) =>
        r.nomOperateur.toLowerCase().includes(query) ||
        r.size.toLowerCase().includes(query) ||
        r.date.includes(query) ||
        (r.shift && r.shift.toLowerCase().includes(query)) ||
        (r.lotWeldings && r.lotWeldings.some((l) => l.toLowerCase().includes(query))) ||
        (r.notes && r.notes.toLowerCase().includes(query))
    );
  }, [filteredCutting, filteredTapring, shrinkingShifts, searchTerm]);

  const cuttingInTable = useMemo(
    () => combinedRecords.filter((r) => r.operationName === 'Cutting_12cm'),
    [combinedRecords]
  );

  const tapringInTable = useMemo(
    () => combinedRecords.filter((r) => r.operationName === 'Tapring'),
    [combinedRecords]
  );

  const shrinkingInTable = useMemo(
    () => combinedRecords.filter((r) => r.operationName === 'Shrinking'),
    [combinedRecords]
  );

  const displayedRecords = useMemo(() => {
    if (activeTableTab === 'cutting') return cuttingInTable;
    if (activeTableTab === 'tapring') return tapringInTable;
    if (activeTableTab === 'shrinking') return shrinkingInTable;
    return combinedRecords;
  }, [activeTableTab, combinedRecords, cuttingInTable, tapringInTable, shrinkingInTable]);

  const tableTotals = useMemo(() => {
    return displayedRecords.reduce(
      (acc, r) => {
        return {
          totalQuantite: acc.totalQuantite + Number(r.quantite || 0),
          totalPoidsKg: acc.totalPoidsKg + Number(r.poidsSh || 0),
          totalDefectKg: acc.totalDefectKg + (r.isDefectKg ? r.defectValue : 0),
          totalDefectShrinking: acc.totalDefectShrinking + (!r.isDefectKg ? r.defectValue : 0),
        };
      },
      { totalQuantite: 0, totalPoidsKg: 0, totalDefectKg: 0, totalDefectShrinking: 0 }
    );
  }, [displayedRecords]);

  // Data for Chart 1: Daily Productivity, Quantities & Realization Time Trend
  const dailyTrend = useMemo(() => {
    const dateMap: Record<
      string,
      {
        totalQty: number;
        totalHours: number;
        cuttingQty: number;
        tapringQty: number;
        shrinkingQty: number;
        totalNum: number;
        totalDenom: number;
        cuttingNum: number;
        cuttingDenom: number;
        tapringNum: number;
        tapringDenom: number;
        shrinkingNum: number;
        shrinkingDenom: number;
      }
    > = {};

    const ensureDay = (date: string) => {
      if (!dateMap[date]) {
        dateMap[date] = {
          totalQty: 0,
          totalHours: 0,
          cuttingQty: 0,
          tapringQty: 0,
          shrinkingQty: 0,
          totalNum: 0,
          totalDenom: 0,
          cuttingNum: 0,
          cuttingDenom: 0,
          tapringNum: 0,
          tapringDenom: 0,
          shrinkingNum: 0,
          shrinkingDenom: 0,
        };
      }
    };

    filteredCutting.forEach((r) => {
      ensureDay(r.date);
      const tt = sanitizeWorkTime(r.tempsTravail);
      const num = r.quantiteCutt * MAX_WORK_HOURS;
      const denom = r.productionRefCutt * tt;
      dateMap[r.date].totalQty += r.quantiteCutt;
      dateMap[r.date].totalHours += tt;
      dateMap[r.date].cuttingQty += r.quantiteCutt;
      dateMap[r.date].totalNum += num;
      dateMap[r.date].totalDenom += denom;
      dateMap[r.date].cuttingNum += num;
      dateMap[r.date].cuttingDenom += denom;
    });

    filteredTapring.forEach((r) => {
      ensureDay(r.date);
      const tt = sanitizeWorkTime(r.tempsTravail);
      const num = r.quantiteTap * MAX_WORK_HOURS;
      const denom = r.productionRefTap * tt;
      dateMap[r.date].totalQty += r.quantiteTap;
      dateMap[r.date].totalHours += tt;
      dateMap[r.date].tapringQty += r.quantiteTap;
      dateMap[r.date].totalNum += num;
      dateMap[r.date].totalDenom += denom;
      dateMap[r.date].tapringNum += num;
      dateMap[r.date].tapringDenom += denom;
    });

    shrinkingShifts.forEach((s) => {
      ensureDay(s.date);
      const tt = sanitizeWorkTime(s.heureTravail);
      const num = s.quantiteShift * MAX_WORK_HOURS;
      const denom = s.quantiteRef * tt;
      dateMap[s.date].totalQty += s.quantiteShift;
      dateMap[s.date].totalHours += tt;
      dateMap[s.date].shrinkingQty += s.quantiteShift;
      dateMap[s.date].totalNum += num;
      dateMap[s.date].totalDenom += denom;
      dateMap[s.date].shrinkingNum += num;
      dateMap[s.date].shrinkingDenom += denom;
    });

    const dates = Object.keys(dateMap).sort();
    return dates.map((date) => {
      const data = dateMap[date];
      const prodGlobal = data.totalDenom > 0 ? (data.totalNum / data.totalDenom) * 100 : 0;
      const prodCutting = data.cuttingDenom > 0 ? (data.cuttingNum / data.cuttingDenom) * 100 : null;
      const prodTapring = data.tapringDenom > 0 ? (data.tapringNum / data.tapringDenom) * 100 : null;
      const prodShrinking = data.shrinkingDenom > 0 ? (data.shrinkingNum / data.shrinkingDenom) * 100 : null;
      return {
        date,
        prodGlobal,
        prodCutting,
        prodTapring,
        prodShrinking,
        volume: data.totalQty,
        totalHours: parseFloat(data.totalHours.toFixed(2)),
        cuttingQty: data.cuttingQty,
        tapringQty: data.tapringQty,
        shrinkingQty: data.shrinkingQty,
      };
    });
  }, [filteredCutting, filteredTapring, shrinkingShifts]);

  // Data for Chart 2: Operator Comparison
  const operatorStats = useMemo(() => {
    const map: Record<
      string,
      { totalQty: number; totalHours: number; weightedNum: number; weightedDenom: number; count: number }
    > = {};
    filteredCutting.forEach((r) => {
      if (!map[r.nomOperateur]) {
        map[r.nomOperateur] = { totalQty: 0, totalHours: 0, weightedNum: 0, weightedDenom: 0, count: 0 };
      }
      const tt = sanitizeWorkTime(r.tempsTravail);
      map[r.nomOperateur].totalQty += r.quantiteCutt;
      map[r.nomOperateur].totalHours += tt;
      map[r.nomOperateur].weightedNum += r.quantiteCutt * MAX_WORK_HOURS;
      map[r.nomOperateur].weightedDenom += r.productionRefCutt * tt;
      map[r.nomOperateur].count += 1;
    });
    filteredTapring.forEach((r) => {
      if (!map[r.nomOperateur]) {
        map[r.nomOperateur] = { totalQty: 0, totalHours: 0, weightedNum: 0, weightedDenom: 0, count: 0 };
      }
      const tt = sanitizeWorkTime(r.tempsTravail);
      map[r.nomOperateur].totalQty += r.quantiteTap;
      map[r.nomOperateur].totalHours += tt;
      map[r.nomOperateur].weightedNum += r.quantiteTap * MAX_WORK_HOURS;
      map[r.nomOperateur].weightedDenom += r.productionRefTap * tt;
      map[r.nomOperateur].count += 1;
    });
    shrinkingShifts.forEach((s) => {
      const ops = parseShrinkingOperateurs(s.nomOperateur);
      const targets = ops.length > 0 ? ops : [s.nomOperateur];
      const tt = sanitizeWorkTime(s.heureTravail);
      targets.forEach((opName) => {
        if (!map[opName]) {
          map[opName] = { totalQty: 0, totalHours: 0, weightedNum: 0, weightedDenom: 0, count: 0 };
        }
        map[opName].totalQty += s.quantiteShift;
        map[opName].totalHours += tt;
        map[opName].weightedNum += s.quantiteShift * MAX_WORK_HOURS;
        map[opName].weightedDenom += s.quantiteRef * tt;
        map[opName].count += 1;
      });
    });

    return Object.entries(map)
      .map(([name, d]) => ({
        name,
        productivity: d.weightedDenom > 0 ? (d.weightedNum / d.weightedDenom) * 100 : 0,
        totalQty: d.totalQty,
        totalHours: parseFloat(d.totalHours.toFixed(2)),
        count: d.count,
      }))
      .sort((a, b) => b.productivity - a.productivity);
  }, [filteredCutting, filteredTapring, shrinkingShifts]);

  // Data for Chart 3: Size Volume Distribution (Inch sizes with specific colors)
  const sizeDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    filteredCutting.forEach((r) => {
      map[r.size] = (map[r.size] || 0) + r.quantiteCutt;
    });
    filteredTapring.forEach((r) => {
      map[r.size] = (map[r.size] || 0) + r.quantiteTap;
    });
    filteredShrinking.forEach((r) => {
      map[r.size] = (map[r.size] || 0) + r.quantiteShrinking;
    });
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    return Object.entries(map)
      .map(([size, qty]) => {
        const theme = getSizeColorTheme(size);
        return {
          size,
          qty,
          percent: total > 0 ? (qty / total) * 100 : 0,
          theme,
        };
      })
      .sort((a, b) => b.qty - a.qty);
  }, [filteredCutting, filteredTapring, filteredShrinking]);

  // Export handlers
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Date',
      'Shift',
      'Operation',
      'Nom_Operateur',
      'Size_Pouce',
      'Type_Cutt_ou_Lot_Welding',
      'Longueur_m',
      'Poids_Un_Kg',
      'Poids_SH_Kg',
      'Quantite_Calculee',
      'Production_Ref',
      'Temps_Travail_h',
      'Defect',
      'Productivite_Pct',
      'Notes',
    ];

    const rows = displayedRecords.map((r) => [
      r.id,
      r.date,
      r.shift || '',
      formatOperationLabel(r.operationName),
      r.nomOperateur,
      r.size,
      r.operationName === 'Cutting_12cm'
        ? r.typeCutt || ''
        : r.operationName === 'Shrinking'
        ? (r.lotWeldings && r.lotWeldings.length > 0 ? r.lotWeldings.join(', ') : `${r.lotCount || 0} lots`)
        : 'N/A',
      r.longueursList && r.longueursList.length > 0
        ? r.longueursList.map((l) => `${l} m`).join(', ')
        : 'N/A',
      r.poidsUn ?? 'N/A',
      r.poidsSh ?? 'N/A',
      r.quantite,
      r.productionRef,
      sanitizeWorkTime(r.tempsTravail),
      r.defectValue,
      r.productivite,
      r.notes || '',
    ]);

    const csv = generateCSV(headers, rows);
    downloadCSV(`KPI_Production_${new Date().toISOString().split('T')[0]}.csv`, csv);
  };

  const handleCopyTSV = async () => {
    const headers = [
      'Date',
      'Shift',
      'Opération',
      'Opérateur',
      'Size (Pouce)',
      'Type Coupe / Lot Welding',
      'Longueur',
      'Poids Unitaire (Kg)',
      'Poids SH (Kg)',
      'Quantité',
      'Production Réf',
      'Temps Travail (h)',
      'Defect',
      'Productivité (%)',
    ];

    const rows = displayedRecords.map((r) => [
      r.date,
      r.shift || '',
      formatOperationLabel(r.operationName),
      r.nomOperateur,
      r.size,
      r.operationName === 'Cutting_12cm'
        ? r.typeCutt || ''
        : r.operationName === 'Shrinking'
        ? (r.lotWeldings && r.lotWeldings.length > 0 ? r.lotWeldings.join(', ') : `${r.lotCount || 0} lots`)
        : 'N/A',
      r.longueursList && r.longueursList.length > 0
        ? r.longueursList.map((l) => `${l} m`).join(', ')
        : 'N/A',
      r.poidsUn ?? 'N/A',
      r.poidsSh ?? 'N/A',
      r.quantite,
      r.productionRef,
      sanitizeWorkTime(r.tempsTravail),
      r.defectValue,
      `${r.productivite.toFixed(2)}%`,
    ]);

    await copyTableTSVToClipboard(headers, rows);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800/90 bg-gradient-to-r from-slate-900 via-[#10182B] to-slate-900/95 p-6 rounded-xl shadow-lg shadow-black/25">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-violet-300 tracking-wide mb-1.5">
            <span className="p-1.5 rounded-lg bg-violet-500/20 text-violet-300 border border-violet-500/30">
              <BarChart3 className="w-3.5 h-3.5" />
            </span>
            <span>Tableau de Bord KPI</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400 font-medium">Diamètres : 1/4", 3/8", 1/2", 5/8"</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Tableau de Bord des Performances
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Suivi consolidé de Cutting_12cm, Tappring et Shrinking. Taux d'atteinte de la cadence de référence et analyse des volumes par calibre en pouces.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleCopyTSV}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-950/90 border border-slate-700/80 rounded-lg hover:bg-slate-800 hover:border-violet-500/40 transition-all whitespace-nowrap shrink-0"
            title="Copier pour coller directement dans Google Sheets"
          >
            {copiedNotification ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300 font-bold">Copié pour Google Sheets !</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-violet-400" />
                <span>Copier pour Google Sheets</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-lg transition-all shadow-md shadow-indigo-950/50 border border-violet-400/25 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-200">
            <span className="p-1.5 rounded-lg bg-slate-800 text-indigo-300 border border-slate-700">
              <Filter className="w-3.5 h-3.5" />
            </span>
            <span>Filtres de Sélection & Analyse</span>
          </div>
          <button
            type="button"
            onClick={() =>
              setFilters({
                dateDebut: '',
                dateFin: '',
                operations: [],
                sizes: [],
                longueurs: [],
                nomOperateurs: [],
              })
            }
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 font-semibold transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Réinitialiser les filtres</span>
          </button>
        </div>

        {/* Quick Date Presets */}
        <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
          <span className="text-slate-400 font-medium">Période rapide :</span>
          <button
            type="button"
            onClick={() => setDatePreset('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              !filters.dateDebut && !filters.dateFin
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700/70'
            }`}
          >
            Tout l'historique
          </button>
          <button
            type="button"
            onClick={() => setDatePreset('today')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              filters.dateDebut && filters.dateDebut === filters.dateFin
                ? 'bg-violet-600 text-white shadow-sm'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700/70'
            }`}
          >
            Aujourd'hui
          </button>
          <button
            type="button"
            onClick={() => setDatePreset('week')}
            className="px-3 py-1.5 rounded-lg font-semibold bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700/70 transition-colors"
          >
            7 derniers jours
          </button>
          <button
            type="button"
            onClick={() => setDatePreset('month')}
            className="px-3 py-1.5 rounded-lg font-semibold bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700/70 transition-colors"
          >
            30 derniers jours
          </button>
        </div>

        {/* Filters Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 pt-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Date Début
            </label>
            <input
              type="date"
              value={filters.dateDebut}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateDebut: e.target.value }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-700/80 rounded-lg bg-slate-950 text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Date Fin
            </label>
            <input
              type="date"
              value={filters.dateFin}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateFin: e.target.value }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-700/80 rounded-lg bg-slate-950 text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500"
            />
          </div>

          <MultiSelectDropdown
            label="Opération (multi-choix)"
            allLabel="Toutes les opérations"
            options={operationOptions}
            selectedValues={filters.operations}
            onChange={(next) =>
              setFilters((prev) => ({ ...prev, operations: next as OperationType[] }))
            }
          />

          <MultiSelectDropdown
            label="Size (Pouces) (multi-choix)"
            allLabel="Toutes les tailles"
            options={sizeOptions}
            selectedValues={filters.sizes}
            onChange={(next) => setFilters((prev) => ({ ...prev, sizes: next }))}
            boldTrigger
          />

          <MultiSelectDropdown
            label="Longueur (multi-choix)"
            allLabel="Toutes les longueurs"
            options={longueurOptions}
            selectedValues={filters.longueurs || []}
            onChange={(next) => setFilters((prev) => ({ ...prev, longueurs: next }))}
          />

          <MultiSelectDropdown
            label="Opérateur (multi-choix)"
            allLabel="Tous les opérateurs"
            options={allOperatorOptions}
            selectedValues={filters.nomOperateurs}
            onChange={(next) =>
              setFilters((prev) => ({ ...prev, nomOperateurs: next }))
            }
            searchable
            searchPlaceholder="Filtrer opérateur ou équipe..."
            dropdownAlign="right"
          />
        </div>

        {(filters.operations.length > 0 ||
          filters.sizes.length > 0 ||
          (filters.longueurs && filters.longueurs.length > 0) ||
          filters.nomOperateurs.length > 0) && (
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400 font-semibold mr-1">Sélection active :</span>
            {filters.operations.map((op) => (
              <button
                key={`op-${op}`}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    operations: prev.operations.filter((v) => v !== op),
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-200 border border-indigo-500/35 hover:bg-indigo-500/25 font-medium"
              >
                <span>{formatOperationLabel(op)}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
            {filters.sizes.map((sz) => (
              <button
                key={`sz-${sz}`}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    sizes: prev.sizes.filter((v) => v !== sz),
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-200 border border-violet-500/35 hover:bg-violet-500/25 font-mono font-bold"
              >
                <span>{sz}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
            {(filters.longueurs || []).map((len) => (
              <button
                key={`len-${len}`}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    longueurs: (prev.longueurs || []).filter((v) => v !== len),
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-200 border border-sky-500/35 hover:bg-sky-500/25 font-mono font-bold"
              >
                <span>{len} m</span>
                <X className="w-3 h-3" />
              </button>
            ))}
            {filters.nomOperateurs.map((name) => (
              <button
                key={`usr-${name}`}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    nomOperateurs: prev.nomOperateurs.filter((v) => v !== name),
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 hover:bg-emerald-500/25 font-medium"
              >
                <span>{name}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* KPI Headline Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Productivité Moyenne Globale */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-400 to-teal-400" />
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
            <span>Productivité Moyenne</span>
            <span className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`text-3xl font-black font-mono tabular-nums ${
                stats.productiviteMoyenne >= 100
                  ? 'text-emerald-400'
                  : stats.productiviteMoyenne >= 85
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {stats.productiviteMoyenne.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 font-mono">/ 100% réf</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-1.5 text-xs text-slate-400 flex-wrap">
            <span className="flex items-center gap-1">
              <Scissors className="w-3 h-3 text-indigo-400" />
              <strong className="font-mono text-indigo-300 tabular-nums">{stats.productiviteCutting.toFixed(1)}%</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1">
              <Gauge className="w-3 h-3 text-emerald-400" />
              <strong className="font-mono text-emerald-300 tabular-nums">{stats.productiviteTapring.toFixed(1)}%</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1">
              <Flame className="w-3 h-3 text-sky-400" />
              <strong className="font-mono text-sky-300 tabular-nums">{stats.productiviteShrinking.toFixed(1)}%</strong>
            </span>
          </div>
        </div>

        {/* Card 2: Quantité Totale Produite */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-400 to-blue-400" />
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
            <span>Quantité Totale</span>
            <span className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-white tabular-nums">
              {stats.totalQuantite.toLocaleString('fr-FR')}
            </span>
            <span className="text-xs text-indigo-400 font-bold">pièces</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-800 text-xs text-slate-400">
            Sur <strong className="text-slate-200 font-mono tabular-nums">{stats.totalLots}</strong> lots et shifts enregistrés
          </div>
        </div>

        {/* Card 3: Poids SH Pesé Total */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-sky-400 to-cyan-400" />
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
            <span>Masse Matière Traitée</span>
            <span className="text-[11px] font-mono font-bold text-sky-300 bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 rounded">
              Poids_SH
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-white tabular-nums">
              {stats.totalPoidsKg.toFixed(2)}
            </span>
            <span className="text-xs text-slate-400 font-medium">Kg de matière</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400 flex-wrap">
            <span>
              <strong className="text-slate-200 font-mono tabular-nums">
                {(stats.totalPoidsKg / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
              </strong>{' '}
              t
            </span>
            <span className="text-rose-400 font-semibold font-mono tabular-nums">
              Defect : {formatWeightKg(stats.totalDefectKg)} Kg
              {stats.totalDefectShrinking > 0 ? ` + ${stats.totalDefectShrinking} Shrink` : ''}
            </span>
          </div>
        </div>

        {/* Card 4: Taux d'atteinte d'objectif & Top Opérateur */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-400 to-orange-400" />
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
            <span>Taux de Réussite Cible</span>
            <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/25">
              <Trophy className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-white tabular-nums">
              {stats.tauxSuccesObjectif.toFixed(1)}%
            </span>
            <span className="text-xs text-emerald-400 font-semibold">lots ≥ 100%</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-800 text-xs text-slate-400 truncate">
            {stats.topOperateur ? (
              <span>
                Top : <strong className="text-white font-semibold">{stats.topOperateur.name}</strong>{' '}
                <span className="font-mono text-amber-300">({stats.topOperateur.productivite.toFixed(1)}%)</span>
              </span>
            ) : (
              <span>Aucun shift dans cette sélection</span>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Daily Productivity, Quantities & Realization Time Evolution (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 flex flex-col justify-between">
          <div className="flex flex-col gap-3 mb-4 pb-3 border-b border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-400" />
                  <span>Évolution : Productivité, Quantités &amp; Temps</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Quantités produites (pcs), temps de réalisation (h) et productivité (%) avec objectif 100%
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setChartMetricMode('both')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors cursor-pointer ${
                    chartMetricMode === 'both'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Tout
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetricMode('quantity')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors cursor-pointer ${
                    chartMetricMode === 'quantity'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Quantités (pcs)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetricMode('productivity')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors cursor-pointer ${
                    chartMetricMode === 'productivity'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Productivité (%)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetricMode('time')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors cursor-pointer ${
                    chartMetricMode === 'time'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Temps (h)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                {(chartMetricMode === 'both' || chartMetricMode === 'quantity') && (
                  <span className="flex items-center gap-1.5 text-sky-300 font-semibold">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/70 border border-sky-300 inline-block" />
                    Quantités (pcs)
                  </span>
                )}
                {(chartMetricMode === 'both' || chartMetricMode === 'productivity') && (
                  <>
                    <span className="flex items-center gap-1.5 text-indigo-300 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block" />
                      Productivité (%)
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                      <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
                      Objectif 100%
                    </span>
                  </>
                )}
                {(chartMetricMode === 'both' || chartMetricMode === 'time') && (
                  <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                    <span className="w-2.5 h-2.5 rounded-sm rotate-45 bg-amber-400 inline-block" />
                    Temps réalisation (h)
                  </span>
                )}
              </div>

              {hoveredTrendIdx !== null && dailyTrend[hoveredTrendIdx] && (
                <div className="flex flex-wrap items-center gap-2.5 px-2.5 py-1 rounded-md bg-slate-950/90 border border-slate-700/80 font-mono text-[11px]">
                  <span className="text-slate-300 font-bold">{dailyTrend[hoveredTrendIdx].date}</span>
                  <span className="text-sky-300 font-bold tabular-nums">
                    {dailyTrend[hoveredTrendIdx].volume.toLocaleString('fr-FR')} pcs
                  </span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {dailyTrend[hoveredTrendIdx].totalHours.toFixed(2)} h
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      dailyTrend[hoveredTrendIdx].prodGlobal >= 100 ? 'text-emerald-400' : 'text-indigo-300'
                    }`}
                  >
                    {dailyTrend[hoveredTrendIdx].prodGlobal.toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {dailyTrend.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              Aucune donnée à afficher pour cette sélection.
            </div>
          ) : (
            <div className="h-76 w-full">
              {(() => {
                const showProd = chartMetricMode === 'both' || chartMetricMode === 'productivity';
                const showQty = chartMetricMode === 'both' || chartMetricMode === 'quantity';
                const showTime = chartMetricMode === 'both' || chartMetricMode === 'time';

                const rawMaxProd = Math.max(...dailyTrend.map((d) => d.prodGlobal), 100);
                const maxProdScale = Math.max(120, Math.ceil(rawMaxProd / 20) * 20);

                const rawMaxVol = Math.max(...dailyTrend.map((d) => d.volume), 1);
                const exp = Math.pow(10, Math.floor(Math.log10(rawMaxVol)));
                const norm = rawMaxVol / exp;
                const niceMult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
                const maxVolScale = niceMult * exp;

                const rawMaxHours = Math.max(...dailyTrend.map((d) => d.totalHours), MAX_WORK_HOURS);
                const hourStep = rawMaxHours <= 10 ? 2 : rawMaxHours <= 25 ? 5 : rawMaxHours <= 60 ? 10 : 25;
                const maxHoursScale = Math.max(8, Math.ceil(rawMaxHours / hourStep) * hourStep);

                const formatCompactQty = (qty: number): string => {
                  if (qty >= 1_000_000) {
                    return `${(qty / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
                  }
                  if (qty >= 10_000) {
                    return `${Math.round(qty / 1000)}k`;
                  }
                  if (qty >= 1000) {
                    return `${(qty / 1000).toFixed(1).replace(/\.0$/, '')}k`;
                  }
                  return String(qty);
                };

                const formatHoursCompact = (h: number): string => `${parseFloat(h.toFixed(2))}h`;

                const leftX = 46;
                const rightX = 574;
                const plotW = rightX - leftX;
                const topY = 28;
                const bottomY = 176;
                const plotH = bottomY - topY;

                const target100Y = bottomY - (100 / maxProdScale) * plotH;
                const midProdVal = Math.round(maxProdScale / 2);
                const midProdY = bottomY - (midProdVal / maxProdScale) * plotH;

                const count = dailyTrend.length;
                const slotWidth = count > 1 ? (plotW - 24) / (count - 1) : plotW;
                const barWidth = count === 1 ? 42 : Math.min(34, Math.max(8, slotWidth * 0.56));
                const xLabelStep = count > 12 ? Math.ceil(count / 10) : 1;

                const points = dailyTrend.map((d, idx) => {
                  const x = count === 1 ? (leftX + rightX) / 2 : leftX + 12 + idx * slotWidth;
                  const clampedProd = Math.max(0, Math.min(maxProdScale, d.prodGlobal));
                  const prodY = bottomY - (clampedProd / maxProdScale) * plotH;
                  const barH = Math.max(2, (d.volume / maxVolScale) * plotH);
                  const barY = bottomY - barH;
                  const timeBarH = Math.max(2, (d.totalHours / maxHoursScale) * plotH);
                  const timeY = bottomY - timeBarH;
                  return { x, prodY, barH, barY, timeBarH, timeY, ...d };
                });

                const pathStr = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.prodY}`).join(' ');
                const timePathStr = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.timeY}`).join(' ');

                return (
                  <svg
                    viewBox="0 0 640 242"
                    className="w-full h-full overflow-visible select-none"
                    onMouseLeave={() => setHoveredTrendIdx(null)}
                  >
                    <defs>
                      <linearGradient id="areaGradientDark" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#818cf8" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#818cf8" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="qtyBarGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity={showProd ? '0.50' : '0.85'} />
                        <stop offset="100%" stopColor="#0284c7" stopOpacity={showProd ? '0.16' : '0.35'} />
                      </linearGradient>
                      <linearGradient id="timeBarGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.82" />
                        <stop offset="100%" stopColor="#d97706" stopOpacity="0.30" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal reference grid lines */}
                    <line x1={leftX} y1={topY} x2={rightX} y2={topY} stroke="#1e293b" strokeWidth="1" />
                    <line x1={leftX} y1={midProdY} x2={rightX} y2={midProdY} stroke="#1e293b" strokeWidth="1" />
                    <line x1={leftX} y1={bottomY} x2={rightX} y2={bottomY} stroke="#334155" strokeWidth="1" />

                    {/* Left Y-axis labels (Productivité % OR Temps h in dedicated time mode) */}
                    {showProd && (
                      <>
                        <text x={leftX - 8} y={topY + 4} textAnchor="end" className="text-[10px] fill-slate-400 font-mono">
                          {maxProdScale}%
                        </text>
                        <text x={leftX - 8} y={target100Y + 4} textAnchor="end" className="text-[10px] fill-emerald-400 font-mono font-bold">
                          100%
                        </text>
                        <text x={leftX - 8} y={midProdY + 4} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
                          {midProdVal}%
                        </text>
                        <text x={leftX - 8} y={bottomY + 4} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
                          0%
                        </text>
                      </>
                    )}

                    {chartMetricMode === 'time' && (
                      <>
                        <text x={leftX - 8} y={topY + 4} textAnchor="end" className="text-[10px] fill-amber-400 font-mono font-semibold">
                          {formatHoursCompact(maxHoursScale)}
                        </text>
                        <text x={leftX - 8} y={(topY + bottomY) / 2 + 4} textAnchor="end" className="text-[10px] fill-amber-400/80 font-mono">
                          {formatHoursCompact(maxHoursScale / 2)}
                        </text>
                        <text x={leftX - 8} y={bottomY + 4} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
                          0h
                        </text>
                      </>
                    )}

                    {/* Right Y-axis labels (Quantités pcs) */}
                    {showQty && (
                      <>
                        <text
                          x={showProd ? rightX + 8 : leftX - 8}
                          y={topY + 4}
                          textAnchor={showProd ? 'start' : 'end'}
                          className="text-[10px] fill-sky-400 font-mono font-semibold"
                        >
                          {formatCompactQty(maxVolScale)} pcs
                        </text>
                        <text
                          x={showProd ? rightX + 8 : leftX - 8}
                          y={(topY + bottomY) / 2 + 4}
                          textAnchor={showProd ? 'start' : 'end'}
                          className="text-[10px] fill-sky-500/80 font-mono"
                        >
                          {formatCompactQty(Math.round(maxVolScale / 2))} pcs
                        </text>
                        <text
                          x={showProd ? rightX + 8 : leftX - 8}
                          y={bottomY + 4}
                          textAnchor={showProd ? 'start' : 'end'}
                          className="text-[10px] fill-slate-500 font-mono"
                        >
                          0
                        </text>
                      </>
                    )}

                    {/* Target line at 100% */}
                    {showProd && (
                      <line
                        x1={leftX}
                        y1={target100Y}
                        x2={rightX}
                        y2={target100Y}
                        stroke="#34d399"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                        strokeOpacity="0.8"
                      />
                    )}

                    {/* Quantity Bars */}
                    {showQty &&
                      points.map((p, i) => {
                        const isHovered = hoveredTrendIdx === i;
                        return (
                          <g key={`bar-${p.date}`}>
                            <rect
                              x={p.x - barWidth / 2}
                              y={p.barY}
                              width={barWidth}
                              height={p.barH}
                              rx="3"
                              fill="url(#qtyBarGradient)"
                              stroke={isHovered ? '#7dd3fc' : '#38bdf8'}
                              strokeWidth={isHovered ? '1.5' : '0.8'}
                              strokeOpacity={isHovered ? '0.95' : '0.5'}
                            />
                            {chartMetricMode === 'quantity' && (
                              <text
                                x={p.x}
                                y={Math.max(topY + 10, p.barY - 6)}
                                textAnchor="middle"
                                className="text-[10px] font-mono font-bold fill-sky-200 tabular-nums"
                              >
                                {formatCompactQty(p.volume)}
                              </text>
                            )}
                          </g>
                        );
                      })}

                    {/* Dedicated Realization Time Bars in 'time' mode */}
                    {chartMetricMode === 'time' &&
                      points.map((p, i) => {
                        const isHovered = hoveredTrendIdx === i;
                        return (
                          <g key={`time-bar-${p.date}`}>
                            <rect
                              x={p.x - barWidth / 2}
                              y={p.timeY}
                              width={barWidth}
                              height={p.timeBarH}
                              rx="3"
                              fill="url(#timeBarGradient)"
                              stroke={isHovered ? '#fde68a' : '#fbbf24'}
                              strokeWidth={isHovered ? '1.5' : '0.9'}
                            />
                            <text
                              x={p.x}
                              y={Math.max(topY + 10, p.timeY - 6)}
                              textAnchor="middle"
                              className="text-[10px] font-mono font-bold fill-amber-200 tabular-nums"
                            >
                              {formatHoursCompact(p.totalHours)}
                            </text>
                          </g>
                        );
                      })}

                    {/* Realization Time Trend Line (when combined or time mode) */}
                    {showTime && (
                      <path
                        d={timePathStr}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={chartMetricMode === 'time' ? '2.5' : '2'}
                        strokeDasharray={chartMetricMode === 'both' ? '5 3' : undefined}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Productivity Line & Area */}
                    {showProd && (
                      <>
                        {points.length > 1 && (
                          <path
                            d={`${pathStr} L ${points[points.length - 1].x} ${bottomY} L ${points[0].x} ${bottomY} Z`}
                            fill="url(#areaGradientDark)"
                          />
                        )}
                        <path
                          d={pathStr}
                          fill="none"
                          stroke="#818cf8"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </>
                    )}

                    {/* Points, X-axis Date, Quantity & Realization Time labels, and Hover Hitboxes */}
                    {points.map((p, i) => {
                      const isHovered = hoveredTrendIdx === i;
                      const showLabel = i % xLabelStep === 0 || i === count - 1 || isHovered;
                      const hitWidth = count > 1 ? Math.max(18, slotWidth) : 80;

                      return (
                        <g
                          key={`pt-${p.date}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTrendIdx(i)}
                          onClick={() => setHoveredTrendIdx(isHovered ? null : i)}
                        >
                          {/* Invisible wide hover target */}
                          <rect
                            x={p.x - hitWidth / 2}
                            y={topY - 12}
                            width={hitWidth}
                            height={bottomY - topY + 68}
                            fill="transparent"
                          />

                          {showTime && (
                            <rect
                              x={p.x - (isHovered ? 4 : 3)}
                              y={p.timeY - (isHovered ? 4 : 3)}
                              width={isHovered ? 8 : 6}
                              height={isHovered ? 8 : 6}
                              transform={`rotate(45 ${p.x} ${p.timeY})`}
                              className="fill-amber-400 stroke-slate-950 stroke-[1.5]"
                            />
                          )}

                          {showProd && (
                            <>
                              <circle
                                cx={p.x}
                                cy={p.prodY}
                                r={isHovered ? '7' : '5'}
                                className={
                                  p.prodGlobal >= 100
                                    ? 'fill-emerald-400 stroke-slate-950 stroke-2'
                                    : 'fill-indigo-400 stroke-slate-950 stroke-2'
                                }
                              />
                              {showLabel && (
                                <text
                                  x={p.x}
                                  y={Math.max(12, p.prodY - 10)}
                                  textAnchor="middle"
                                  className="text-[10px] font-mono font-bold fill-slate-100 tabular-nums"
                                >
                                  {p.prodGlobal.toFixed(0)}%
                                </text>
                              )}
                            </>
                          )}

                          {showLabel && (
                            <>
                              <text
                                x={p.x}
                                y={bottomY + 16}
                                textAnchor="middle"
                                className={`text-[9px] font-mono ${
                                  isHovered ? 'fill-white font-bold' : 'fill-slate-400'
                                }`}
                              >
                                {p.date.slice(5)}
                              </text>
                              {showQty && (
                                <text
                                  x={p.x}
                                  y={bottomY + 29}
                                  textAnchor="middle"
                                  className={`text-[9px] font-mono font-bold tabular-nums ${
                                    isHovered ? 'fill-sky-200' : 'fill-sky-400'
                                  }`}
                                >
                                  {formatCompactQty(p.volume)}
                                </text>
                              )}
                              {showTime && chartMetricMode !== 'time' && (
                                <text
                                  x={p.x}
                                  y={bottomY + (showQty ? 41 : 29)}
                                  textAnchor="middle"
                                  className={`text-[9px] font-mono font-bold tabular-nums ${
                                    isHovered ? 'fill-amber-200' : 'fill-amber-400'
                                  }`}
                                >
                                  {formatHoursCompact(p.totalHours)}
                                </text>
                              )}
                            </>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>
          )}
        </div>

        {/* Chart 2: Operator Leaderboard & Inch Size Distribution (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800/90 rounded-xl p-5 shadow-md shadow-black/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <User className="w-4 h-4 text-violet-400" />
                <span>Performances par Opérateur</span>
              </h3>
              <span className="text-xs text-slate-400 font-mono font-semibold">Moyenne</span>
            </div>

            <div className="space-y-3.5">
              {operatorStats.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">Aucune donnée opérateur.</p>
              ) : (
                operatorStats.slice(0, 5).map((op, idx) => (
                  <div key={op.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200 flex items-center gap-1.5 truncate">
                        <span className="text-slate-500 font-mono text-[11px]">{idx + 1}.</span>
                        {op.name}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {op.productivity.toFixed(1)}%
                      </span>
                    </div>
                    <div className="relative h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          op.productivity >= 100
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : op.productivity >= 85
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                            : 'bg-gradient-to-r from-rose-500 to-orange-400'
                        }`}
                        style={{ width: `${Math.min(100, (op.productivity / 120) * 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>
                        {op.count} shifts · <span className="text-amber-300">{parseFloat(op.totalHours.toFixed(2))}h</span>
                      </span>
                      <span>{op.totalQty.toLocaleString('fr-FR')} pcs</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Color-coded Inch Sizes Volume Distribution */}
          <div className="mt-5 pt-4 border-t border-slate-800">
            <span className="text-xs font-bold text-slate-200 block mb-2.5 flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-indigo-400" />
              <span>Répartition par Calibre en Pouces</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {sizeDistribution.map((s) => (
                <div
                  key={s.size}
                  className={`p-2.5 rounded-lg border text-xs flex flex-col justify-between ${s.theme.bgLight} ${s.theme.border}`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className={`font-mono text-sm ${s.theme.textDark}`}>{s.size}</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-200">{s.percent.toFixed(0)}%</span>
                  </div>
                  <div className="text-[10px] text-slate-300/80 font-mono mt-1 tabular-nums">
                    {s.qty.toLocaleString('fr-FR')} pcs
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Data Table Section */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl shadow-lg shadow-black/25 overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-950/60">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTableTab('all')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
                activeTableTab === 'all'
                  ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Toutes ({combinedRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('cutting')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
                activeTableTab === 'cutting'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-indigo-300'
              }`}
            >
              Cutting_12cm ({cuttingInTable.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('tapring')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
                activeTableTab === 'tapring'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-emerald-300'
              }`}
            >
              Tappring ({tapringInTable.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('shrinking')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
                activeTableTab === 'shrinking'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-sky-300'
              }`}
            >
              Shrinking ({shrinkingInTable.length} {shrinkingInTable.length <= 1 ? 'shift' : 'shifts'})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Rechercher calibre 1/4, 3/8, opérateur..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500 bg-slate-950 text-slate-100 placeholder:text-slate-500"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>

        {(activeTableTab === 'shrinking' || shrinkingInTable.length > 0) && (
          <div className="px-4 sm:px-5 py-2.5 bg-sky-950/35 border-b border-sky-500/20 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200">
            <div className="flex items-center gap-2">
              <Flame className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                <strong>Shrinking consolidé par Opérateur &amp; Shift</strong> : totalisation{' '}
                <span className="font-mono text-sky-300 font-semibold">Quantité_shift</span> (tous lots welding, sizes et longueurs confondus).
              </span>
            </div>
            <span className="font-mono text-[11px] text-sky-300 font-semibold">
              Productivité = Quantité_shift × 7.25 / (Quantité_Réf × Heure travail) × 100 %
            </span>
          </div>
        )}

        {/* Data Grid */}
        <div className="max-h-[480px] overflow-auto table-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-950">
              <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3 px-3 whitespace-nowrap">Date</th>
                <th className="py-3 px-3 whitespace-nowrap">Shift</th>
                <th className="py-3 px-3 whitespace-nowrap">Opération</th>
                <th className="py-3 px-3 whitespace-nowrap">Opérateur</th>
                <th className="py-3 px-3 whitespace-nowrap">Size (Pouces)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap min-w-[82px]">
                  Longueur
                </th>
                {activeTableTab !== 'shrinking' && (
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    Poids_SH (Kg)
                  </th>
                )}
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  {activeTableTab === 'shrinking' ? 'Quantité_shift (pcs)' : 'Quantité (pcs)'}
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap min-w-[88px]">
                  {activeTableTab === 'shrinking' ? 'Quantité_Réf (pcs)' : 'Réf (pcs)'}
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap min-w-[84px]">
                  {activeTableTab === 'shrinking' ? 'Heure travail (h)' : 'Temps (h)'}
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap min-w-[92px]">Defect</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Productivité</th>
                <th className="py-3 px-3 whitespace-nowrap">Observations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {displayedRecords.map((r) => {
                const isCutting = r.operationName === 'Cutting_12cm';
                const isShrinking = r.operationName === 'Shrinking';
                const obsText = isShrinking
                  ? `[${r.lotCount || 0} lot${(r.lotCount || 0) > 1 ? 's' : ''}${
                      r.lotWeldings && r.lotWeldings.length > 0 ? `: ${r.lotWeldings.join(', ')}` : ''
                    }]${r.notes ? ` ${r.notes}` : ''}`
                  : r.notes || '-';

                return (
                  <tr key={r._rowKey} className="hover:bg-slate-800/45 transition-colors">
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-300">
                      {r.date}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-400">
                      {r.shift || '-'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                      <span
                        className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded text-[11px] ${
                          isCutting
                            ? 'text-indigo-300 bg-indigo-500/15 border border-indigo-500/35'
                            : isShrinking
                            ? 'text-sky-300 bg-sky-500/15 border border-sky-500/35'
                            : 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/35'
                        }`}
                      >
                        {isCutting ? (
                          <Scissors className="w-3 h-3" />
                        ) : isShrinking ? (
                          <Flame className="w-3 h-3" />
                        ) : (
                          <Gauge className="w-3 h-3" />
                        )}
                        {formatOperationLabel(r.operationName)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white max-w-[220px]" title={r.nomOperateur}>
                      {isShrinking && parseShrinkingOperateurs(r.nomOperateur).length > 1 ? (
                        <div className="flex flex-wrap gap-1">
                          {parseShrinkingOperateurs(r.nomOperateur).map((op) => (
                            <span
                              key={op}
                              className="inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200 text-[11px] font-semibold whitespace-nowrap"
                            >
                              {op}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="whitespace-nowrap">{r.nomOperateur}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {r.sizesList && r.sizesList.length > 1 ? (
                        <div className="flex flex-wrap gap-1">
                          {r.sizesList.map((sz) => (
                            <SizeBadge key={sz} size={sz} sizeStyle="sm" />
                          ))}
                        </div>
                      ) : (
                        <SizeBadge size={r.sizesList?.[0] || r.size} sizeStyle="sm" />
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-medium tabular-nums min-w-[82px] ${
                        r.longueursList && r.longueursList.length > 0
                          ? 'text-sky-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {r.longueursList && r.longueursList.length > 1 ? (
                        <div className="flex flex-wrap justify-end gap-1">
                          {r.longueursList.map((len) => (
                            <span
                              key={len}
                              className="inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200 text-[11px] font-semibold whitespace-nowrap"
                            >
                              {len} m
                            </span>
                          ))}
                        </div>
                      ) : r.longueursList && r.longueursList.length === 1 ? (
                        <span className="whitespace-nowrap">{r.longueursList[0]} m</span>
                      ) : (
                        '-'
                      )}
                    </td>
                    {activeTableTab !== 'shrinking' && (
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-medium text-slate-200 tabular-nums">
                        {r.poidsSh !== null ? formatWeightKg(Number(r.poidsSh)) : '-'}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-extrabold text-white tabular-nums">
                      {Number(r.quantite).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums min-w-[88px]">
                      {Number(r.productionRef).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-semibold text-indigo-300 tabular-nums min-w-[84px]">
                      {sanitizeWorkTime(r.tempsTravail).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-semibold text-rose-400 tabular-nums min-w-[92px]">
                      {r.isDefectKg ? `${formatWeightKg(r.defectValue)} Kg` : `${r.defectValue}`}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <ProductivityBadge value={Number(r.productivite)} size="sm" showLabel={false} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-400 max-w-xs truncate" title={obsText}>
                      {obsText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {displayedRecords.length === 0 && (
            <div className="p-12 text-center text-sm text-slate-400">
              Aucune saisie ne correspond aux filtres actifs. Modifiez vos critères ou saisissez une nouvelle production.
            </div>
          )}
        </div>

        {/* Table Footer Summary */}
        <div className="p-4 bg-slate-950/75 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400 gap-2 font-mono">
          <div>
            Affichage de <strong className="text-white">{displayedRecords.length}</strong>{' '}
            {activeTableTab === 'shrinking'
              ? displayedRecords.length <= 1
                ? 'shift filtré'
                : 'shifts filtrés'
              : displayedRecords.length <= 1
              ? 'saisie filtrée'
              : 'saisies filtrées'}
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <span>Total pièces : <strong className="text-white tabular-nums">{tableTotals.totalQuantite.toLocaleString('fr-FR')}</strong></span>
            <span>Masse : <strong className="text-white tabular-nums">{tableTotals.totalPoidsKg.toFixed(2)} Kg</strong></span>
            <span>Defect : <strong className="text-rose-400 tabular-nums">{formatWeightKg(tableTotals.totalDefectKg)} Kg</strong></span>
            {tableTotals.totalDefectShrinking > 0 && (
              <span>Defect Shrinking : <strong className="text-sky-300 tabular-nums">{tableTotals.totalDefectShrinking}</strong></span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

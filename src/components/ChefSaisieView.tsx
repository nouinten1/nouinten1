import { useState, useId, useEffect, useMemo, FormEvent } from 'react';
import {
  Scissors,
  Gauge,
  Flame,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Calendar,
  User,
  Users,
  X,
  Clock,
  ClipboardCheck,
  Radio,
  PackageCheck,
  Trash2,
  Hash,
  Layers,
  Ruler,
  Plus,
  RefreshCw,
  Lock,
  WifiOff,
  CloudUpload,
} from 'lucide-react';
import {
  getDefaultShiftForTime,
  ShiftType,
} from '../utils/shiftSchedule';
import {
  OperationType,
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
  LinkedSheetConfig,
} from '../types/production';
import { SizeBadge } from './SizeBadge';
import {
  getSizeColorTheme,
  ensureStandardParametres,
  MAX_WORK_HOURS,
  MAX_SHRINKING_OPERATEURS,
  calculateProductivityWithTime,
  roundWeightKg,
  formatWeightKg,
  sanitizeDefectKg,
  sanitizeShrinkingDefect,
  sanitizeLongueurMetre,
  DEFAULT_SHRINKING_LENGTHS,
  parseShrinkingOperateurs,
  formatShrinkingOperateurs,
  formatOperationLabel,
} from '../utils/storage';

interface ChefSaisieViewProps {
  parametres: SizeParameter[];
  operateurs: string[];
  cuttTypes: string[];
  shrinkingLengths?: number[];
  cuttingRecords: ProductionCuttingRecord[];
  tapringRecords: ProductionTapringRecord[];
  shrinkingRecords: ProductionShrinkingRecord[];
  onSaveCutting: (
    record: Omit<ProductionCuttingRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionCuttingRecord) => void
  ) => void;
  onSaveTapring: (
    record: Omit<ProductionTapringRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionTapringRecord) => void
  ) => void;
  onSaveShrinking: (
    record: Omit<ProductionShrinkingRecord, 'id' | 'createdAt'>,
    onCreated?: (saved: ProductionShrinkingRecord) => void
  ) => void;
  onDeleteCutting: (id: string) => void;
  onDeleteTapring: (id: string) => void;
  onDeleteShrinking: (id: string) => void;
  onAddShrinkingLength?: (lengthVal: number | string) => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
  initialOperation?: OperationType;
  isKioskMode?: boolean;
  onSyncFromSheet?: () => Promise<any>;
  isSyncing?: boolean;
  isOnline?: boolean;
  pendingOfflineCount?: number;
  pendingOfflineKeys?: Set<string>;
  onFlushOfflineQueue?: () => Promise<any>;
  isFlushingQueue?: boolean;
}

interface LastRealisationBanner {
  recordId: string;
  createdAt?: string;
  operation: OperationType;
  date: string;
  lotWelding?: string;
  shift: string;
  nomOperateur: string;
  size: string;
  typeCutt?: string;
  longueurMetre?: number;
  poidsNet?: number;
  quantite: number;
  tempsTravail: number;
  defectValue: number;
  productivite?: number;
  sheetName?: string;
}

export function ChefSaisieView({
  parametres,
  operateurs,
  cuttTypes,
  shrinkingLengths = DEFAULT_SHRINKING_LENGTHS,
  cuttingRecords,
  tapringRecords,
  shrinkingRecords,
  onSaveCutting,
  onSaveTapring,
  onSaveShrinking,
  onDeleteCutting,
  onDeleteTapring,
  onDeleteShrinking,
  onAddShrinkingLength,
  linkedSheetConfig,
  initialOperation,
  isKioskMode = false,
  onSyncFromSheet,
  isSyncing = false,
  isOnline = true,
  pendingOfflineCount = 0,
  pendingOfflineKeys,
  onFlushOfflineQueue,
  isFlushingQueue = false,
}: ChefSaisieViewProps) {
  const formId = useId();

  const getLocalDateStr = (d: Date = new Date()): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Live clock for shift entry authorization windows & today's local date
  const [nowTime, setNowTime] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const todayStr = getLocalDateStr(nowTime);

  const effectiveParams = ensureStandardParametres(parametres);
  const defaultParam =
    effectiveParams.find((p) => p.size === '1/4"') || effectiveParams[0];

  // Operation mode: Cutting_12cm, Tapring, or Shrinking
  const [operation, setOperation] = useState<OperationType>(
    initialOperation || 'Cutting_12cm'
  );

  useEffect(() => {
    if (initialOperation) {
      setOperation(initialOperation);
    }
  }, [initialOperation]);

  // Form inputs (realizations only)
  const [date, setDate] = useState<string>(() => getLocalDateStr());
  useEffect(() => {
    setDate(todayStr);
  }, [todayStr]);
  const [lotWelding, setLotWelding] = useState<string>('');
  const [shift, setShift] = useState<ShiftType>(() => getDefaultShiftForTime());
  const [nomOperateur, setNomOperateur] = useState<string>('');
  const [shrinkingOperateurs, setShrinkingOperateurs] = useState<string[]>(['']);
  const [selectedSize, setSelectedSize] = useState<string>(
    defaultParam?.size || '1/4"'
  );
  const [typeCutt, setTypeCutt] = useState<string>(cuttTypes[0] || 'Coupe tube');
  const [poidsSortie, setPoidsSortie] = useState<string>('');
  const [tareKg, setTareKg] = useState<string>('');
  const [longueurShrinkingInput, setLongueurShrinkingInput] = useState<string>('');
  const [isAddingNewLength, setIsAddingNewLength] = useState<boolean>(false);
  const [newLengthValue, setNewLengthValue] = useState<string>('');
  const [newLengthError, setNewLengthError] = useState<string>('');
  const [quantiteShrinkingInput, setQuantiteShrinkingInput] = useState<string>('');
  const [tempsTravail, setTempsTravail] = useState<string>(String(MAX_WORK_HOURS));
  const [defectKg, setDefectKg] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [lastSubmitted, setLastSubmitted] = useState<LastRealisationBanner | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmBannerDelete, setConfirmBannerDelete] = useState<boolean>(false);

  // Keep selectedSize valid against parameters
  const currentParam =
    effectiveParams.find((p) => p.size === selectedSize) || defaultParam;
  const poidsUn = roundWeightKg(currentParam?.poidsUnitaire || 0.00045);
  const productionRef =
    operation === 'Cutting_12cm'
      ? currentParam?.productionRefCutting || 18000
      : operation === 'Tapring'
      ? currentParam?.productionRefTapring || 14000
      : currentParam?.productionRefShrinking || currentParam?.productionRefTapring || 14000;

  // Keep valid cut type list for Cutting_12cm
  const validCutTypes = useMemo(() => {
    const isLegacy = (t: string) =>
      ['droit standard', 'biseaute', 'biseauté', 'arrondi / conique', 'arrondi', 'double coupe'].includes(
        String(t || '').trim().toLowerCase()
      );
    const candidates = [
      ...(cuttTypes || ['Coupe tube', 'Cutting Saw']),
      ...(currentParam?.typesCuttAllow || []),
    ]
      .filter(Boolean)
      .filter((t) => !isLegacy(t));
    const unique = Array.from(new Set(candidates));
    return unique.length > 0 ? unique : ['Coupe tube', 'Cutting Saw'];
  }, [cuttTypes, currentParam]);

  useEffect(() => {
    if (validCutTypes.length > 0 && !validCutTypes.includes(typeCutt)) {
      setTypeCutt(validCutTypes[0]);
    }
  }, [validCutTypes, typeCutt]);

  useEffect(() => {
    if (nomOperateur && !operateurs.includes(nomOperateur)) {
      setNomOperateur('');
    }
    setShrinkingOperateurs((prev) => {
      let changed = false;
      const next = prev.map((op) => {
        if (op && !operateurs.includes(op)) {
          changed = true;
          return '';
        }
        return op;
      });
      return changed ? next : prev;
    });
  }, [operateurs, nomOperateur]);

  // Live calculations for realization preview
  const parseDecimal = (raw: string) => parseFloat(String(raw || '').replace(',', '.'));
  const parsedBrut = parseDecimal(poidsSortie);
  const parsedTare = tareKg.trim() === '' ? 0 : parseDecimal(tareKg);
  const hasBrut = !isNaN(parsedBrut) && parsedBrut > 0;
  const hasValidTare = !isNaN(parsedTare) && parsedTare >= 0;
  const parsedPoidsNet = hasBrut && hasValidTare ? roundWeightKg(parsedBrut - parsedTare) : NaN;
  const isNetNegative = hasBrut && hasValidTare && parsedPoidsNet <= 0;
  const validPoidsNet = !isNaN(parsedPoidsNet) && parsedPoidsNet > 0;

  const estimatedQty =
    validPoidsNet && poidsUn > 0 ? Math.round(parsedPoidsNet / poidsUn) : null;

  const parsedTemps = parseFloat(String(tempsTravail || '').replace(',', '.'));
  const isTempsTooHigh = !isNaN(parsedTemps) && parsedTemps > MAX_WORK_HOURS;
  const validTemps = !isNaN(parsedTemps) && parsedTemps > 0 && parsedTemps <= MAX_WORK_HOURS;

  const isCutting = operation === 'Cutting_12cm';
  const isTapring = operation === 'Tapring';
  const isShrinking = operation === 'Shrinking';

  const parsedShrinkingLongueur = parseFloat(String(longueurShrinkingInput || '').replace(',', '.'));
  const validShrinkingLongueur = !isNaN(parsedShrinkingLongueur) && parsedShrinkingLongueur > 0;
  const parsedShrinkingQty = parseFloat(String(quantiteShrinkingInput || '').replace(',', '.'));
  const validShrinkingQty = !isNaN(parsedShrinkingQty) && parsedShrinkingQty > 0;
  const shrinkingProductivity =
    isShrinking && validShrinkingQty && productionRef > 0 && validTemps
      ? calculateProductivityWithTime(Math.round(parsedShrinkingQty), productionRef, parsedTemps)
      : null;

  const validShrinkingOps = shrinkingOperateurs.map((s) => s.trim()).filter(Boolean);
  const formattedShrinkingOps = formatShrinkingOperateurs(validShrinkingOps);

  const handleChangeShrinkingOpSlot = (index: number, val: string) => {
    setShrinkingOperateurs((prev) => prev.map((item, idx) => (idx === index ? val : item)));
    if (val.trim()) {
      setErrors((prev) => {
        if (!prev.nomOperateur) return prev;
        const copy = { ...prev };
        delete copy.nomOperateur;
        return copy;
      });
    }
  };

  const handleAddShrinkingOpSlot = () => {
    setShrinkingOperateurs((prev) => {
      if (prev.length >= MAX_SHRINKING_OPERATEURS) return prev;
      return [...prev, ''];
    });
  };

  const handleRemoveShrinkingOpSlot = (index: number) => {
    setShrinkingOperateurs((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleOperationSwitch = (nextOp: OperationType) => {
    setOperation(nextOp);
    setErrors({});
    setConfirmDeleteId(null);
    setConfirmBannerDelete(false);
  };

  const handleResetForm = () => {
    setLotWelding('');
    setNomOperateur('');
    setShrinkingOperateurs(['']);
    setPoidsSortie('');
    setTareKg('');
    setLongueurShrinkingInput('');
    setIsAddingNewLength(false);
    setNewLengthValue('');
    setNewLengthError('');
    setQuantiteShrinkingInput('');
    setTempsTravail(String(MAX_WORK_HOURS));
    setDefectKg('0');
    setNotes('');
    setErrors({});
  };

  const handleAddNewLength = () => {
    const parsed = parseFloat(newLengthValue.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      setNewLengthError('Saisissez une longueur > 0.');
      return;
    }
    const clean = sanitizeLongueurMetre(parsed);
    onAddShrinkingLength?.(clean);
    setLongueurShrinkingInput(String(clean));
    setErrors((prev) => {
      if (!prev.longueurShrinking) return prev;
      const copy = { ...prev };
      delete copy.longueurShrinking;
      return copy;
    });
    setNewLengthValue('');
    setNewLengthError('');
    setIsAddingNewLength(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const submitNow = new Date();
    setNowTime(submitNow);
    const submitTodayStr = getLocalDateStr(submitNow);

    const newErrors: { [key: string]: string } = {};

    if (!date || date !== submitTodayStr) {
      setDate(submitTodayStr);
      newErrors.date = "La date de saisie doit être uniquement celle d'aujourd'hui.";
    }
    if (isShrinking && !lotWelding.trim()) {
      newErrors.lotWelding = 'Le Lot welding est obligatoire.';
    }
    if (isShrinking) {
      if (!formattedShrinkingOps) {
        newErrors.nomOperateur = 'Veuillez sélectionner au moins un opérateur (1 à 4 max).';
      }
    } else if (!nomOperateur.trim()) {
      newErrors.nomOperateur = "Veuillez sélectionner un nom d'opérateur.";
    }
    if (!selectedSize) newErrors.size = 'Veuillez sélectionner un calibre.';
    if (isCutting && !typeCutt) newErrors.typeCutt = 'Veuillez sélectionner le type de coupe.';

    const brutVal = parseDecimal(poidsSortie);
    const tareVal = tareKg.trim() === '' ? 0 : parseDecimal(tareKg);
    const shrinkLongueurVal = parseFloat(String(longueurShrinkingInput || '').replace(',', '.'));
    const shrinkQtyVal = parseFloat(String(quantiteShrinkingInput || '').replace(',', '.'));

    if (isShrinking) {
      if (isNaN(shrinkLongueurVal) || shrinkLongueurVal <= 0) {
        newErrors.longueurShrinking = 'Veuillez sélectionner une longueur.';
      }
      if (isNaN(shrinkQtyVal) || shrinkQtyVal <= 0) {
        newErrors.quantiteShrinking = 'La quantité doit être strictement supérieure à 0.';
      }
    } else {
      if (isNaN(brutVal) || brutVal <= 0) {
        newErrors.poidsSortie = 'Le poids sortie / shift doit être supérieur à 0.';
      } else if (isNaN(tareVal) || tareVal < 0) {
        newErrors.tareKg = 'La tare doit être un nombre positif ou nul.';
      } else if (brutVal - tareVal <= 0) {
        newErrors.tareKg = 'La tare ne peut pas être supérieure ou égale au poids sortie / shift.';
      }
    }

    const tempsVal = parseFloat(String(tempsTravail || '').replace(',', '.'));
    if (isNaN(tempsVal) || tempsVal <= 0) {
      newErrors.tempsTravail = "L'heure de travail doit être supérieure à 0.";
    } else if (tempsVal > MAX_WORK_HOURS) {
      newErrors.tempsTravail = `L'heure de travail ne doit pas dépasser ${MAX_WORK_HOURS} heures.`;
    }

    const defectVal = parseFloat(String(defectKg || '0').replace(',', '.'));
    if (defectKg.trim() !== '' && (isNaN(defectVal) || defectVal < 0)) {
      newErrors.defectKg = isShrinking
        ? 'Le defect doit être supérieur ou égal à 0.'
        : 'Le défaut généré doit être supérieur ou égal à 0 Kg.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    const cleanTemps = parseFloat(tempsVal.toFixed(2));
    let createdId = '';
    let createdAt = '';

    if (isShrinking) {
      const longueurMetre = sanitizeLongueurMetre(shrinkLongueurVal);
      const quantite = Math.round(shrinkQtyVal);
      const cleanDefect = sanitizeShrinkingDefect(isNaN(defectVal) ? 0 : defectVal);
      const productivite = parseFloat(
        calculateProductivityWithTime(quantite, productionRef, cleanTemps).toFixed(2)
      );

      onSaveShrinking(
        {
          date: submitTodayStr,
          lotWelding: lotWelding.trim(),
          shift,
          nomOperateur: formattedShrinkingOps,
          size: selectedSize,
          longueurMetre,
          productionRefShrinking: productionRef,
          quantiteShrinking: quantite,
          tempsTravail: cleanTemps,
          defect: cleanDefect,
          productiviteShrinking: productivite,
          notes: notes.trim() || undefined,
        },
        (saved) => {
          createdId = saved.id;
          createdAt = saved.createdAt;
        }
      );

      setConfirmDeleteId(null);
      setConfirmBannerDelete(false);
      setLastSubmitted({
        recordId: createdId,
        createdAt,
        operation,
        date: submitTodayStr,
        lotWelding: lotWelding.trim(),
        shift,
        nomOperateur: formattedShrinkingOps,
        size: selectedSize,
        longueurMetre,
        quantite,
        tempsTravail: cleanTemps,
        defectValue: cleanDefect,
        productivite,
        sheetName: linkedSheetConfig?.sheetNameShrinking || 'Shrinking',
      });

      setLotWelding('');
      setShrinkingOperateurs(['']);
      setLongueurShrinkingInput('');
      setQuantiteShrinkingInput('');
      setTempsTravail(String(MAX_WORK_HOURS));
      setDefectKg('0');
      setNotes('');
      return;
    }

    const netVal = roundWeightKg(brutVal - tareVal);
    const quantite = Math.round(netVal / poidsUn);
    const cleanDefect = roundWeightKg(Math.max(0, isNaN(defectVal) ? 0 : defectVal));
    const productivite = parseFloat(
      calculateProductivityWithTime(quantite, productionRef, cleanTemps).toFixed(2)
    );

    if (isCutting) {
      onSaveCutting(
        {
          date: submitTodayStr,
          shift,
          nomOperateur: nomOperateur.trim(),
          size: selectedSize,
          typeCutt,
          poidsUn,
          productionRefCutt: productionRef,
          poidsShCutt: netVal,
          quantiteCutt: quantite,
          tempsTravail: cleanTemps,
          defectKg: cleanDefect,
          productiviteCutt: productivite,
          notes: notes.trim() || undefined,
        },
        (saved) => {
          createdId = saved.id;
          createdAt = saved.createdAt;
        }
      );
    } else {
      onSaveTapring(
        {
          date: submitTodayStr,
          shift,
          nomOperateur: nomOperateur.trim(),
          size: selectedSize,
          poidsUn,
          productionRefTap: productionRef,
          poidsShTap: netVal,
          quantiteTap: quantite,
          tempsTravail: cleanTemps,
          defectKg: cleanDefect,
          productiviteTap: productivite,
          notes: notes.trim() || undefined,
        },
        (saved) => {
          createdId = saved.id;
          createdAt = saved.createdAt;
        }
      );
    }

    setConfirmDeleteId(null);
    setConfirmBannerDelete(false);
    setLastSubmitted({
      recordId: createdId,
      createdAt,
      operation,
      date: submitTodayStr,
      shift,
      nomOperateur: nomOperateur.trim(),
      size: selectedSize,
      typeCutt: isCutting ? typeCutt : undefined,
      poidsNet: netVal,
      quantite,
      tempsTravail: cleanTemps,
      defectValue: cleanDefect,
      productivite,
      sheetName: isCutting
        ? linkedSheetConfig?.sheetNameCutting || 'Production_Cutting'
        : linkedSheetConfig?.sheetNameTapring || 'Production_Tapring',
    });

    // Reset fields for the next team realization
    setNomOperateur('');
    setPoidsSortie('');
    setTareKg('');
    setTempsTravail(String(MAX_WORK_HOURS));
    setDefectKg('0');
    setNotes('');
  };

  // Day N (selected date, defaulting to today) and Day N-1
  const getPreviousDayStr = (dateStr: string): string => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
    if (!match) return '';
    const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().split('T')[0];
  };

  const dayN = (date || todayStr).trim().slice(0, 10);
  const dayNMinus1 = getPreviousDayStr(dayN);

  // Concerned operator(s): active dropdown selection, or just-validated operator(s) right after submit reset
  const concernedShrinkingOps = isShrinking
    ? validShrinkingOps.length > 0
      ? validShrinkingOps
      : lastSubmitted && lastSubmitted.operation === 'Shrinking'
      ? parseShrinkingOperateurs(lastSubmitted.nomOperateur)
      : []
    : [];

  const concernedOperator = isShrinking
    ? formatShrinkingOperateurs(concernedShrinkingOps)
    : (
        nomOperateur.trim() ||
        (lastSubmitted && lastSubmitted.operation === operation
          ? lastSubmitted.nomOperateur
          : '')
      ).trim();

  // Recent realizations list strictly filtered by active operation, concerned operator(s), and days N / N-1
  const activeRealisations = useMemo(() => {
    if (!concernedOperator) return [];

    const targetOp = concernedOperator.toLowerCase();
    const targetShrinkingSet = new Set(
      concernedShrinkingOps.map((op) => op.trim().toLowerCase()).filter(Boolean)
    );
    const source =
      operation === 'Cutting_12cm'
        ? cuttingRecords.map((r) => ({
            _key: `cutting-${r.id}`,
            id: r.id,
            createdAt: r.createdAt,
            operation: 'Cutting_12cm' as OperationType,
            date: r.date,
            lotWelding: '-',
            shift: r.shift || '-',
            nomOperateur: r.nomOperateur,
            size: r.size,
            typeCutt: r.typeCutt || '-',
            longueurMetre: 0,
            poidsNet: r.poidsShCutt,
            quantite: r.quantiteCutt,
            tempsTravail: Number(r.tempsTravail ?? MAX_WORK_HOURS),
            defectValue: sanitizeDefectKg(r.defectKg),
            productivite: r.productiviteCutt,
            notes: r.notes || '-',
          }))
        : operation === 'Tapring'
        ? tapringRecords.map((r) => ({
            _key: `tapring-${r.id}`,
            id: r.id,
            createdAt: r.createdAt,
            operation: 'Tapring' as OperationType,
            date: r.date,
            lotWelding: '-',
            shift: r.shift || '-',
            nomOperateur: r.nomOperateur,
            size: r.size,
            typeCutt: '-',
            longueurMetre: 0,
            poidsNet: r.poidsShTap,
            quantite: r.quantiteTap,
            tempsTravail: Number(r.tempsTravail ?? MAX_WORK_HOURS),
            defectValue: sanitizeDefectKg(r.defectKg),
            productivite: r.productiviteTap,
            notes: r.notes || '-',
          }))
        : shrinkingRecords.map((r) => ({
            _key: `shrinking-${r.id}`,
            id: r.id,
            createdAt: r.createdAt,
            operation: 'Shrinking' as OperationType,
            date: r.date,
            lotWelding: r.lotWelding || '-',
            shift: r.shift || '-',
            nomOperateur: r.nomOperateur,
            size: r.size,
            typeCutt: '-',
            longueurMetre: sanitizeLongueurMetre(r.longueurMetre),
            poidsNet: 0,
            quantite: r.quantiteShrinking,
            tempsTravail: Number(r.tempsTravail ?? MAX_WORK_HOURS),
            defectValue: sanitizeShrinkingDefect(r.defect),
            productivite: r.productiviteShrinking,
            notes: r.notes || '-',
          }));

    return source
      .filter((item) => {
        if (operation === 'Shrinking') {
          const itemOps = parseShrinkingOperateurs(item.nomOperateur).map((o) =>
            o.toLowerCase()
          );
          const matchesTeam =
            itemOps.some((op) => targetShrinkingSet.has(op)) ||
            String(item.nomOperateur || '').trim().toLowerCase() === targetOp;
          if (!matchesTeam) return false;
        } else {
          const itemOp = String(item.nomOperateur || '').trim().toLowerCase();
          if (itemOp !== targetOp) return false;
        }
        const itemDate = String(item.date || '').trim().slice(0, 10);
        return itemDate === dayN || (dayNMinus1 !== '' && itemDate === dayNMinus1);
      })
      .sort((a, b) => {
        const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
        if (dateCmp !== 0) return dateCmp;
        const idB = parseInt(String(b.id || '').replace(/[^0-9]/g, ''), 10) || 0;
        const idA = parseInt(String(a.id || '').replace(/[^0-9]/g, ''), 10) || 0;
        return idB - idA;
      });
  }, [cuttingRecords, tapringRecords, shrinkingRecords, operation, concernedOperator, concernedShrinkingOps, dayN, dayNMinus1]);

  const getLightSizeCardClasses = (size: string) => {
    const clean = size.replace(/\s+/g, '');
    if (clean.includes('1/4')) return 'bg-red-50 border-red-400 text-red-950';
    if (clean.includes('3/8')) return 'bg-emerald-50 border-emerald-400 text-emerald-950';
    if (clean.includes('1/2')) return 'bg-amber-50 border-amber-400 text-amber-950';
    if (clean.includes('5/8')) return 'bg-purple-50 border-purple-400 text-purple-950';
    return 'bg-indigo-50 border-indigo-400 text-indigo-950';
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div
        className={`flex flex-col md:flex-row md:items-center md:justify-between gap-4 border p-6 rounded-xl shadow-sm transition-colors ${
          isCutting
            ? 'border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-slate-50'
            : isTapring
            ? 'border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-slate-50'
            : 'border-sky-200 bg-gradient-to-r from-sky-50 via-white to-slate-50'
        }`}
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-1 text-slate-600">
            <span
              className={`p-1 rounded text-white shadow-sm ${
                isCutting ? 'bg-indigo-600' : isTapring ? 'bg-emerald-600' : 'bg-sky-600'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
            </span>
            <span>
              {isKioskMode
                ? "Poste Atelier Tablette & Mobile · Chef d'Équipe / Opérateur"
                : "Masque de Saisie · Chef d'Équipe"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Saisie des Réalisations Production
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Choisissez l&apos;opération (<strong className="text-indigo-700">Cutting_12cm</strong>,{' '}
            <strong className="text-emerald-700">Tappring</strong> ou{' '}
            <strong className="text-sky-700">Shrinking</strong>), sélectionnez l&apos;opérateur et saisissez les réalisations du shift.
          </p>

          {/* Google Sheets & Offline Sync Status Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!isOnline ? (
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
                <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>
                  Mode Hors-Ligne actif · Saisie locale disponible ({operateurs.length} opérateur(s) en cache)
                  {pendingOfflineCount > 0 && ` · ${pendingOfflineCount} saisie(s) en attente d'envoi`}
                </span>
              </div>
            ) : linkedSheetConfig?.isConnected ? (
              linkedSheetConfig.syncError ? (
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Synchro Google Sheets : {linkedSheetConfig.syncError}</span>
                  {onSyncFromSheet && (
                    <button
                      type="button"
                      onClick={() => void onSyncFromSheet()}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>Réessayer</span>
                    </button>
                  )}
                </div>
              ) : !linkedSheetConfig.webhookUrl ? (
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    Google Sheets en lecture seule ({operateurs.length} opérateur(s)) — L&apos;Admin doit configurer l&apos;URL Apps Script (/exec) dans Liaison &gt; Onglet 2 pour enregistrer dans Sheets
                  </span>
                </div>
              ) : (
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50/90 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <Radio className={`w-3.5 h-3.5 text-emerald-600 shrink-0 ${isSyncing ? 'animate-pulse' : ''}`} />
                  <span>
                    {isSyncing
                      ? 'Synchronisation des opérateurs Google Sheets...'
                      : `Google Sheets connecté · ${operateurs.length} opérateur(s) chargé(s)`}
                  </span>
                  {onSyncFromSheet && (
                    <button
                      type="button"
                      onClick={() => void onSyncFromSheet()}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>Actualiser</span>
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Aucune feuille Google Sheets liée sur cet appareil. Scannez le QR Code depuis le poste connecté à Google Sheets.
                </span>
              </div>
            )}

            {isOnline && pendingOfflineCount > 0 && linkedSheetConfig?.webhookUrl && onFlushOfflineQueue && (
              <button
                type="button"
                onClick={() => void onFlushOfflineQueue()}
                disabled={isFlushingQueue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className={`w-3.5 h-3.5 ${isFlushingQueue ? 'animate-pulse' : ''}`} />
                <span>
                  {isFlushingQueue
                    ? 'Envoi vers Google Sheets...'
                    : `Envoyer vers Google Sheets (${pendingOfflineCount} en attente)`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Operation Selector Pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 border border-slate-200 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => handleOperationSwitch('Cutting_12cm')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              isCutting
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <Scissors className="w-4 h-4" />
            <span>Cutting_12cm</span>
          </button>

          <button
            type="button"
            onClick={() => handleOperationSwitch('Tapring')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              isTapring
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>Tappring</span>
          </button>

          <button
            type="button"
            onClick={() => handleOperationSwitch('Shrinking')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              isShrinking
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Shrinking</span>
          </button>
        </div>
      </div>

      {/* Dedicated Offline Continuity Notice */}
      {(!isOnline || pendingOfflineCount > 0) && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
            !isOnline
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-indigo-50 border-indigo-200 text-indigo-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {!isOnline ? (
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <CloudUpload className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <div className="font-extrabold">
                {!isOnline
                  ? 'Coupure Internet détectée — Travail hors-ligne activé'
                  : `Connexion rétablie — ${pendingOfflineCount} saisie(s) en attente d'envoi`}
              </div>
              <p className="leading-relaxed opacity-90">
                {!isOnline
                  ? 'Vous pouvez continuer à saisir toutes vos réalisations normalement. Chaque saisie est sauvegardée localement sur cet appareil et sera transmise automatiquement vers Google Sheets dès le retour du réseau.'
                  : 'Les saisies enregistrées pendant la coupure Internet sont prêtes à être envoyées vers Google Sheets.'}
              </p>
            </div>
          </div>

          {isOnline && pendingOfflineCount > 0 && linkedSheetConfig?.webhookUrl && onFlushOfflineQueue && (
            <button
              type="button"
              onClick={() => void onFlushOfflineQueue()}
              disabled={isFlushingQueue}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold shrink-0 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className={`w-3.5 h-3.5 ${isFlushingQueue ? 'animate-pulse' : ''}`} />
              <span>
                {isFlushingQueue ? 'Synchronisation...' : `Synchroniser (${pendingOfflineCount})`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Main Entry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-7 shadow-sm">
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Date, Lot welding (if Shrinking) & Shift */}
            <div className={`grid grid-cols-1 ${isShrinking ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
              <div>
                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                  <label
                    htmlFor={`${formId}-date`}
                    className="block text-xs font-bold text-slate-700"
                  >
                    Date <span className="text-rose-600">*</span>
                  </label>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    <Lock className="w-2.5 h-2.5" />
                    Aujourd&apos;hui uniquement
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-date`}
                    type="date"
                    value={todayStr}
                    min={todayStr}
                    max={todayStr}
                    readOnly
                    disabled
                    title="La date est verrouillée sur la date d'aujourd'hui uniquement"
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-lg bg-slate-100 text-slate-900 cursor-not-allowed [color-scheme:light]"
                    required
                  />
                  <Calendar className="w-4 h-4 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                </div>
                {errors.date && (
                  <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.date}</p>
                )}
              </div>

              {isShrinking && (
                <div>
                  <label
                    htmlFor={`${formId}-lot`}
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Lot welding <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id={`${formId}-lot`}
                      type="text"
                      placeholder="Ex: LW-2025-041"
                      value={lotWelding}
                      onChange={(e) => {
                        setLotWelding(e.target.value);
                        if (e.target.value.trim()) {
                          setErrors((prev) => {
                            if (!prev.lotWelding) return prev;
                            const copy = { ...prev };
                            delete copy.lotWelding;
                            return copy;
                          });
                        }
                      }}
                      className={`w-full px-3 py-2 pr-8 text-sm font-mono font-bold border rounded-lg focus:outline-none focus:ring-2 bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light] ${
                        errors.lotWelding
                          ? 'border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:ring-sky-500/30 focus:border-sky-500'
                      }`}
                      required
                    />
                    <Hash className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                  </div>
                  {errors.lotWelding && (
                    <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.lotWelding}</p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor={`${formId}-shift`}
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Shift / Équipe
                </label>
                <select
                  id={`${formId}-shift`}
                  value={shift}
                  onChange={(e) => setShift(e.target.value as ShiftType)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 bg-white text-slate-900 [color-scheme:light]"
                >
                  <option value="Matin">1er Shift - Matin (06h - 14h)</option>
                  <option value="Après-midi">2ème Shift - Après-midi (14h - 22h)</option>
                  <option value="Nuit">3ème Shift - Nuit (22h - 06h)</option>
                </select>
              </div>
            </div>

            {/* Operator (1-4 max for Shrinking, single operator for Cutting/Tapring) */}
            {isShrinking ? (
              <div className="p-4 rounded-xl border-2 border-sky-200 bg-sky-50/40 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor={`${formId}-shrink-op-0`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                  >
                    <Users className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      Opérateurs Shrinking <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    {linkedSheetConfig?.isConnected && onSyncFromSheet && (
                      <button
                        type="button"
                        onClick={() => void onSyncFromSheet()}
                        disabled={isSyncing}
                        title="Actualiser la liste des opérateurs depuis Google Sheets"
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md bg-white hover:bg-sky-100 text-sky-700 border border-sky-200 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>Actualiser</span>
                      </button>
                    )}
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                      1 à {MAX_SHRINKING_OPERATEURS} max ({validShrinkingOps.length}/
                      {MAX_SHRINKING_OPERATEURS})
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {shrinkingOperateurs.map((slotVal, idx) => {
                    const availableOps = operateurs.filter(
                      (op) =>
                        op === slotVal ||
                        !shrinkingOperateurs.some(
                          (chosen, otherIdx) =>
                            otherIdx !== idx && chosen.trim().toLowerCase() === op.toLowerCase()
                        )
                    );
                    return (
                      <div key={`chef-shrink-op-${idx}`} className="flex items-center gap-2">
                        <span className="shrink-0 w-14 text-center py-2 text-[11px] font-mono font-bold rounded-lg bg-white border border-sky-200 text-sky-800">
                          Op. {idx + 1}
                          {idx === 0 ? ' *' : ''}
                        </span>
                        <div className="relative flex-1">
                          <select
                            id={`${formId}-shrink-op-${idx}`}
                            value={slotVal}
                            onChange={(e) => handleChangeShrinkingOpSlot(idx, e.target.value)}
                            className={`w-full px-3 py-2.5 pr-8 text-sm border rounded-lg focus:outline-none focus:ring-2 bg-white cursor-pointer [color-scheme:light] ${
                              errors.nomOperateur && idx === 0
                                ? 'border-rose-500 text-rose-700 focus:ring-rose-500/25'
                                : !slotVal
                                ? 'border-slate-300 text-slate-500 focus:ring-sky-500/30 focus:border-sky-500'
                                : 'border-sky-300 text-slate-900 font-semibold focus:ring-sky-500/30 focus:border-sky-500'
                            }`}
                          >
                            <option value="">
                              {isSyncing && operateurs.length <= 1
                                ? '-- Chargement depuis Google Sheets... --'
                                : operateurs.length === 0
                                ? '-- Aucun opérateur configuré --'
                                : idx === 0
                                ? '-- Sélectionner l’opérateur 1 --'
                                : `-- Sélectionner l’opérateur ${idx + 1} (optionnel) --`}
                            </option>
                            {availableOps.map((op) => (
                              <option key={op} value={op} className="text-slate-900">
                                {op}
                              </option>
                            ))}
                          </select>
                          <User className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                        </div>
                        {shrinkingOperateurs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveShrinkingOpSlot(idx)}
                            title={`Retirer l'opérateur ${idx + 1}`}
                            className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 bg-white border border-slate-300 hover:border-rose-300 rounded-lg transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                  {shrinkingOperateurs.length < MAX_SHRINKING_OPERATEURS ? (
                    <button
                      type="button"
                      onClick={handleAddShrinkingOpSlot}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-800 bg-white hover:bg-sky-50 border border-dashed border-sky-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-sky-600" />
                      <span>
                        Ajouter un opérateur ({shrinkingOperateurs.length}/{MAX_SHRINKING_OPERATEURS})
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-sky-800">
                      Équipe complète : maximum {MAX_SHRINKING_OPERATEURS} opérateurs atteint (4/4).
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    1, 2, 3 ou 4 opérateurs max sur ce lot
                  </span>
                </div>

                {errors.nomOperateur && (
                  <p className="text-xs text-rose-600 mt-1 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.nomOperateur}</span>
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-op`}
                    className="block text-xs font-bold text-slate-700"
                  >
                    Nom Opérateur <span className="text-rose-600">*</span>
                  </label>
                  {linkedSheetConfig?.isConnected && onSyncFromSheet && (
                    <button
                      type="button"
                      onClick={() => void onSyncFromSheet()}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-800 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>{isSyncing ? 'Synchro...' : 'Actualiser Google Sheets'}</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <select
                    id={`${formId}-op`}
                    value={nomOperateur}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNomOperateur(val);
                      if (val.trim()) {
                        setErrors((prev) => {
                          if (!prev.nomOperateur) return prev;
                          const copy = { ...prev };
                          delete copy.nomOperateur;
                          return copy;
                        });
                      }
                    }}
                    className={`w-full px-3 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 bg-white [color-scheme:light] ${
                      errors.nomOperateur
                        ? 'border-rose-500 text-rose-700 focus:ring-rose-500/25'
                        : !nomOperateur
                        ? 'border-slate-300 text-slate-500 focus:ring-indigo-500/30'
                        : 'border-slate-300 text-slate-900 focus:ring-indigo-500/30'
                    }`}
                  >
                    <option value="">
                      {isSyncing && operateurs.length <= 1
                        ? '-- Chargement depuis Google Sheets... --'
                        : operateurs.length === 0
                        ? '-- Aucun opérateur configuré --'
                        : '-- Sélectionner un opérateur --'}
                    </option>
                    {operateurs.map((op) => (
                      <option key={op} value={op} className="text-slate-900">
                        {op}
                      </option>
                    ))}
                  </select>
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                </div>
                {errors.nomOperateur && (
                  <p className="text-xs text-rose-600 mt-1.5 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.nomOperateur}</span>
                  </p>
                )}
              </div>
            )}

            {/* Calibre Selector (1/4", 3/8", 1/2", 5/8") */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-800">
                  Size en Pouces (Diamètre) <span className="text-rose-600">*</span>
                </label>
                <span className="text-xs text-slate-500 font-medium">
                  Cliquez sur le diamètre produit
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {effectiveParams.map((p) => {
                  const isSelected = selectedSize === p.size;
                  const theme = getSizeColorTheme(p.size);

                  return (
                    <button
                      key={p.size}
                      type="button"
                      onClick={() => setSelectedSize(p.size)}
                      className={`relative flex flex-col items-center justify-center p-3.5 rounded-xl border-2 transition-all cursor-pointer text-center ${
                        isSelected
                          ? `${getLightSizeCardClasses(p.size)} ring-2 ${
                              isCutting ? 'ring-indigo-500/25' : isTapring ? 'ring-emerald-500/25' : 'ring-sky-500/25'
                            } shadow-sm scale-102`
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full mb-1.5 shadow-sm"
                        style={{ backgroundColor: theme.accentHex }}
                      />
                      <span className="text-lg font-extrabold font-mono text-slate-900 tracking-tight">
                        {p.size}
                      </span>
                      <span className="text-xs font-medium text-slate-600 mt-0.5">
                        {p.equivalentMm || p.size}
                      </span>
                      {isSelected && (
                        <div
                          className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                            isCutting ? 'bg-indigo-600' : isTapring ? 'bg-emerald-600' : 'bg-sky-600'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.size && (
                <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.size}</p>
              )}
            </div>

            {/* Type_Cutt (Only for Cutting_12cm) */}
            {isCutting && (
              <div>
                <label
                  htmlFor={`${formId}-typecutt`}
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Type de Coupe <span className="text-rose-600">*</span>
                </label>
                <select
                  id={`${formId}-typecutt`}
                  value={typeCutt}
                  onChange={(e) => setTypeCutt(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 bg-white text-slate-900 [color-scheme:light]"
                  required
                >
                  {validCutTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {errors.typeCutt && (
                  <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.typeCutt}</p>
                )}
              </div>
            )}

            {/* Quantité & Longueur en mètre (Shrinking) OR Pesée Sortie / Shift, Tare (Cutting/Tapring) & Temps de travail */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {isShrinking ? (
                <>
                  <div
                    className={`sm:col-span-5 p-4 border-2 rounded-xl transition-colors ${
                      errors.longueurShrinking
                        ? 'bg-rose-50 border-rose-300'
                        : 'bg-slate-50 border-sky-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label
                        htmlFor={`${formId}-shrinklong`}
                        className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                      >
                        <Ruler className="w-3.5 h-3.5 text-sky-600" />
                        <span>
                          Longueur <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                          mètres
                        </span>
                        {onAddShrinkingLength && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingNewLength((prev) => !prev);
                              setNewLengthError('');
                            }}
                            className="text-xs text-sky-700 hover:text-sky-900 font-semibold underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{isAddingNewLength ? 'Annuler' : 'Ajouter'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isAddingNewLength ? (
                      <div className="space-y-1.5">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Ex: 12 ou 6.5"
                            value={newLengthValue}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw !== '' && !/^\d*([.,]\d*)?$/.test(raw)) return;
                              setNewLengthValue(raw);
                              if (newLengthError) setNewLengthError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddNewLength();
                              }
                            }}
                            className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono font-bold border-2 border-sky-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light]"
                          />
                          <button
                            type="button"
                            onClick={handleAddNewLength}
                            className="px-3.5 py-2 text-xs font-bold bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors shrink-0 cursor-pointer"
                          >
                            Valider
                          </button>
                        </div>
                        {newLengthError && (
                          <p className="text-xs text-rose-600 font-semibold">{newLengthError}</p>
                        )}
                      </div>
                    ) : (
                      <select
                        id={`${formId}-shrinklong`}
                        value={longueurShrinkingInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLongueurShrinkingInput(val);
                          if (val) {
                            setErrors((prev) => {
                              if (!prev.longueurShrinking) return prev;
                              const copy = { ...prev };
                              delete copy.longueurShrinking;
                              return copy;
                            });
                          }
                        }}
                        className={`w-full px-3.5 py-3 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-white cursor-pointer [color-scheme:light] ${
                          errors.longueurShrinking
                            ? 'border-rose-500 text-rose-700 focus:ring-rose-500/20'
                            : !longueurShrinkingInput
                            ? 'border-sky-300 text-slate-500 focus:border-sky-500 focus:ring-sky-500/20'
                            : 'border-sky-300 text-slate-900 focus:border-sky-500 focus:ring-sky-500/20'
                        }`}
                        required
                      >
                        <option value="">-- Sélectionner (m) --</option>
                        {shrinkingLengths.map((len) => (
                          <option key={len} value={String(len)} className="text-slate-900">
                            {len} m
                          </option>
                        ))}
                      </select>
                    )}

                    <p className="text-xs text-slate-500 mt-1.5">
                      Sélectionnez une longueur ou ajoutez-en une nouvelle.
                    </p>
                    {errors.longueurShrinking && (
                      <p className="text-xs text-rose-600 mt-1 font-semibold">
                        {errors.longueurShrinking}
                      </p>
                    )}
                  </div>

                  <div
                    className={`sm:col-span-7 p-4 border-2 rounded-xl transition-colors ${
                      errors.quantiteShrinking
                        ? 'bg-rose-50 border-rose-300'
                        : 'bg-sky-50/60 border-sky-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor={`${formId}-shrinkqty`}
                        className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                      >
                        <Layers className="w-3.5 h-3.5 text-sky-600" />
                        <span>
                          Quantité réalisée <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <span className="text-xs font-semibold text-sky-700">
                        Réf: {productionRef.toLocaleString('fr-FR')} pcs
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        id={`${formId}-shrinkqty`}
                        type="text"
                        inputMode="numeric"
                        placeholder="Ex: 11500"
                        value={quantiteShrinkingInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw !== '' && !/^\d+$/.test(raw)) return;
                          setQuantiteShrinkingInput(raw);
                          setErrors((prev) => {
                            if (!prev.quantiteShrinking) return prev;
                            const copy = { ...prev };
                            delete copy.quantiteShrinking;
                            return copy;
                          });
                        }}
                        className={`w-full px-3.5 py-3 pr-12 text-lg font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light] ${
                          errors.quantiteShrinking
                            ? 'border-rose-500 focus:ring-rose-500/20'
                            : 'border-sky-300 focus:border-sky-500 focus:ring-sky-500/20'
                        }`}
                        required
                      />
                      <span className="absolute right-3.5 top-3.5 text-sm font-bold text-sky-600">
                        pcs
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      Nombre de pièces conformes réalisées sur ce lot Shrinking.
                    </p>
                    {errors.quantiteShrinking && (
                      <p className="text-xs text-rose-600 mt-1 font-semibold">
                        {errors.quantiteShrinking}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div
                  className={`sm:col-span-7 p-4 border-2 rounded-xl transition-colors ${
                    isNetNegative || errors.poidsSortie || errors.tareKg
                      ? 'bg-rose-50 border-rose-300'
                      : isCutting
                      ? 'bg-indigo-50/60 border-indigo-200'
                      : 'bg-emerald-50/60 border-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold text-slate-800">
                      Pesée Sortie / Shift &amp; Tare
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        isCutting ? 'text-indigo-700' : 'text-emerald-700'
                      }`}
                    >
                      Net = Sortie − Tare
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-7">
                      <label
                        htmlFor={`${formId}-poidssh`}
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Poids Sortie / Shift <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id={`${formId}-poidssh`}
                          type="text"
                          inputMode="decimal"
                          placeholder={isCutting ? 'Ex: 8.325' : 'Ex: 4.50'}
                          value={poidsSortie}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw !== '' && !/^\d*([.,]\d*)?$/.test(raw)) return;
                            setPoidsSortie(raw);
                            setErrors((prev) => {
                              if (!prev.poidsSortie && !prev.tareKg) return prev;
                              const copy = { ...prev };
                              delete copy.poidsSortie;
                              delete copy.tareKg;
                              return copy;
                            });
                          }}
                          className={`w-full px-3 py-2.5 pr-10 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light] ${
                            errors.poidsSortie
                              ? 'border-rose-500 focus:ring-rose-500/20'
                              : isCutting
                              ? 'border-indigo-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                              : 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20'
                          }`}
                          required
                        />
                        <span
                          className={`absolute right-3 top-3 text-xs font-bold ${
                            isCutting ? 'text-indigo-600' : 'text-emerald-600'
                          }`}
                        >
                          Kg
                        </span>
                      </div>
                    </div>

                    <div className="sm:col-span-5">
                      <label
                        htmlFor={`${formId}-tare`}
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Tare (Contenant)
                      </label>
                      <div className="relative">
                        <input
                          id={`${formId}-tare`}
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={tareKg}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw !== '' && !/^\d*([.,]\d*)?$/.test(raw)) return;
                            setTareKg(raw);
                            setErrors((prev) => {
                              if (!prev.tareKg) return prev;
                              const copy = { ...prev };
                              delete copy.tareKg;
                              return copy;
                            });
                          }}
                          className={`w-full px-3 py-2.5 pr-10 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light] ${
                            errors.tareKg || isNetNegative
                              ? 'border-rose-500 text-rose-700 focus:ring-rose-500/20'
                              : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                          }`}
                        />
                        <span className="absolute right-3 top-3 text-xs font-bold text-slate-500">
                          Kg
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Live Net Weight Readout */}
                  <div
                    className={`mt-2.5 pt-2 border-t flex items-center justify-between text-xs font-mono ${
                      isCutting ? 'border-indigo-200' : 'border-emerald-200'
                    }`}
                  >
                    <span className="text-slate-600 font-semibold">Poids net retenu :</span>
                    {validPoidsNet ? (
                      <span className="font-extrabold text-emerald-700 tabular-nums">
                        {formatWeightKg(parsedPoidsNet)} Kg
                      </span>
                    ) : isNetNegative ? (
                      <span className="font-bold text-rose-600 tabular-nums">
                        {formatWeightKg(parsedPoidsNet)} Kg (invalide)
                      </span>
                    ) : (
                      <span className="text-slate-400">-- Kg</span>
                    )}
                  </div>

                  {errors.poidsSortie && (
                    <p className="text-xs text-rose-600 mt-1.5 font-semibold">{errors.poidsSortie}</p>
                  )}
                  {errors.tareKg && (
                    <p className="text-xs text-rose-600 mt-1.5 font-semibold">{errors.tareKg}</p>
                  )}
                </div>
              )}

              {/* Temps / Heure de travail */}
              <div
                className={`${isShrinking ? 'sm:col-span-12' : 'sm:col-span-5'} p-4 border-2 rounded-xl transition-colors ${
                  isTempsTooHigh || errors.tempsTravail
                    ? 'bg-rose-50 border-rose-300'
                    : isCutting
                    ? 'bg-slate-50 border-indigo-200'
                    : isTapring
                    ? 'bg-slate-50 border-emerald-200'
                    : 'bg-slate-50 border-sky-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-temps`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                  >
                    <Clock
                      className={`w-3.5 h-3.5 ${
                        isCutting ? 'text-indigo-600' : isTapring ? 'text-emerald-600' : 'text-sky-600'
                      }`}
                    />
                    <span>
                      {isShrinking ? 'Heure travail' : 'Temps de travail'}{' '}
                      <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                      isCutting
                        ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                        : isTapring
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-sky-100 text-sky-800 border-sky-200'
                    }`}
                  >
                    Max {MAX_WORK_HOURS} h
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-temps`}
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={MAX_WORK_HOURS}
                    placeholder="7.25"
                    value={tempsTravail}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setTempsTravail(raw);
                      const v = parseFloat(raw.replace(',', '.'));
                      if (!isNaN(v) && v > MAX_WORK_HOURS) {
                        setErrors((prev) => ({
                          ...prev,
                          tempsTravail: `L'heure de travail ne doit pas dépasser ${MAX_WORK_HOURS} heures.`,
                        }));
                      } else {
                        setErrors((prev) => {
                          if (!prev.tempsTravail) return prev;
                          const copy = { ...prev };
                          delete copy.tempsTravail;
                          return copy;
                        });
                      }
                    }}
                    className={`w-full px-3.5 py-3 pr-12 text-lg font-mono font-extrabold border-2 rounded-lg focus:outline-none tabular-nums bg-white [color-scheme:light] ${
                      isTempsTooHigh || errors.tempsTravail
                        ? 'border-rose-500 text-rose-700 focus:ring-2 focus:ring-rose-500/20'
                        : isCutting
                        ? 'border-indigo-300 text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                        : isTapring
                        ? 'border-emerald-300 text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                        : 'border-sky-300 text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20'
                    }`}
                    required
                  />
                  <span
                    className={`absolute right-3.5 top-3.5 text-sm font-bold ${
                      isCutting ? 'text-indigo-600' : isTapring ? 'text-emerald-600' : 'text-sky-600'
                    }`}
                  >
                    h
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Ne doit pas dépasser {MAX_WORK_HOURS} h.
                </p>
                {errors.tempsTravail && (
                  <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.tempsTravail}</p>
                )}
              </div>
            </div>

            {/* Defect & Observations / Remarques */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-5 p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-defect`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>{isShrinking ? 'Defect' : 'Defect généré (Kg)'}</span>
                  </label>
                  <span className="text-[10px] font-bold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded">
                    Rebut / Défaut
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-defect`}
                    type="number"
                    step="any"
                    min="0"
                    placeholder={isShrinking ? '0' : '0.00'}
                    value={defectKg}
                    onChange={(e) => setDefectKg(e.target.value)}
                    className={`w-full px-3 py-2 ${isShrinking ? '' : 'pr-10'} text-sm font-mono font-bold border rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-white [color-scheme:light] ${
                      errors.defectKg
                        ? 'border-rose-500 text-rose-700 focus:ring-rose-500/20'
                        : 'border-rose-300 text-rose-800 focus:border-rose-500 focus:ring-rose-500/20'
                    }`}
                  />
                  {!isShrinking && (
                    <span className="absolute right-3 top-2 text-xs font-bold text-rose-600">Kg</span>
                  )}
                </div>
                {errors.defectKg && (
                  <p className="text-xs text-rose-600 mt-1 font-semibold">{errors.defectKg}</p>
                )}
              </div>

              <div className="sm:col-span-7">
                <label
                  htmlFor={`${formId}-notes`}
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {isShrinking ? 'Remarques (optionnel)' : 'Observations de réalisation (optionnel)'}
                </label>
                <input
                  id={`${formId}-notes`}
                  type="text"
                  placeholder={
                    isShrinking
                      ? 'Ex: Lot conforme, réglage four OK...'
                      : 'Ex: Lot régulier, arrêt machine, changement outillage...'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 bg-white text-slate-900 placeholder:text-slate-400 [color-scheme:light]"
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleResetForm}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Effacer saisie
              </button>
              <button
                type="submit"
                className={`flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white shadow-md active:scale-98 cursor-pointer rounded-lg transition-all ${
                  isCutting
                    ? 'bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-600 hover:from-indigo-500 hover:to-blue-500 shadow-indigo-600/20'
                    : isTapring
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-600/20'
                    : 'bg-gradient-to-r from-sky-600 via-cyan-600 to-sky-600 hover:from-sky-500 hover:to-cyan-500 shadow-sky-600/20'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Enregistrer la réalisation</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Side: Realization Summary & Confirmation Only */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white text-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 relative overflow-hidden">
            <div
              className={`absolute -top-12 -right-12 w-44 h-44 rounded-full blur-2xl pointer-events-none ${
                isCutting ? 'bg-indigo-100/80' : isTapring ? 'bg-emerald-100/80' : 'bg-sky-100/80'
              }`}
            />

            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span
                    className={`p-1.5 rounded-md border ${
                      isCutting
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : isTapring
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                    }`}
                  >
                    <PackageCheck className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Résumé de la Réalisation
                  </span>
                </div>
                <SizeBadge size={selectedSize} sizeStyle="sm" tone="light" />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block mb-1">Opération</span>
                  <span
                    className={`font-bold ${
                      isCutting ? 'text-indigo-700' : isTapring ? 'text-emerald-700' : 'text-sky-700'
                    }`}
                  >
                    {formatOperationLabel(operation)}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block mb-1">Équipe / Date</span>
                  <span className="font-mono font-bold text-slate-800">
                    {shift} · {date}
                  </span>
                </div>

                {isShrinking ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block mb-1">Lot welding · Longueur</span>
                    <span className="font-mono font-extrabold text-sm text-sky-700 truncate block">
                      {lotWelding.trim() || '--'} ·{' '}
                      {validShrinkingLongueur ? `${sanitizeLongueurMetre(parsedShrinkingLongueur)} m` : '-- m'}
                    </span>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block mb-1">Poids Net Pesé</span>
                    <span className="font-mono font-extrabold text-base text-emerald-700 tabular-nums">
                      {validPoidsNet ? `${formatWeightKg(parsedPoidsNet)} Kg` : '-- Kg'}
                    </span>
                  </div>
                )}

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block mb-1">
                    {isShrinking ? 'Heure travail & Defect' : 'Temps & Defect'}
                  </span>
                  <span className="font-mono font-bold text-slate-800 tabular-nums">
                    {validTemps ? `${parsedTemps} h` : '-- h'} ·{' '}
                    <span className="text-rose-600">
                      {isShrinking
                        ? defectKg.trim() || '0'
                        : defectKg.trim()
                        ? `${defectKg} Kg`
                        : '0 Kg'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Estimated pieces count / Shrinking Productivity */}
              <div className="pt-4 border-t border-slate-200 text-center">
                {isShrinking ? (
                  <>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block mb-1 font-semibold">
                      Quantité &amp; Productivité Shrinking
                    </span>
                    <div className="text-3xl font-black font-mono tracking-tight tabular-nums my-1.5 flex items-center justify-center gap-3 flex-wrap">
                      <span className="text-sky-700">
                        {validShrinkingQty
                          ? `${Math.round(parsedShrinkingQty).toLocaleString('fr-FR')} pcs`
                          : '-- pcs'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          shrinkingProductivity === null
                            ? 'text-slate-300'
                            : shrinkingProductivity >= 100
                            ? 'text-emerald-600'
                            : shrinkingProductivity >= 85
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }
                      >
                        {shrinkingProductivity !== null
                          ? `${shrinkingProductivity.toFixed(2)} %`
                          : '-- %'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block mb-1 font-semibold">
                      Quantité Réalisée Estimée
                    </span>
                    <div className="text-4xl font-black font-mono tracking-tight tabular-nums my-1.5">
                      {estimatedQty !== null ? (
                        <span className={isCutting ? 'text-indigo-700' : 'text-emerald-700'}>
                          {estimatedQty.toLocaleString('fr-FR')} <span className="text-lg">pcs</span>
                        </span>
                      ) : (
                        <span className="text-slate-300">-- pcs</span>
                      )}
                    </div>
                  </>
                )}
                <p className="text-xs text-slate-500 mt-1">
                  {isShrinking
                    ? formattedShrinkingOps
                      ? `${validShrinkingOps.length > 1 ? `Opérateurs (${validShrinkingOps.length})` : 'Opérateur sélectionné'} : ${formattedShrinkingOps}`
                      : 'Sélectionnez 1 à 4 opérateurs et saisissez le lot & la quantité'
                    : nomOperateur
                    ? `Opérateur sélectionné : ${nomOperateur}`
                    : 'Sélectionnez un opérateur et saisissez la pesée'}
                </p>
              </div>
            </div>
          </div>

          {/* Last Submitted Confirmation Banner */}
          {lastSubmitted && lastSubmitted.operation === operation && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-emerald-900">
                    Réalisation {formatOperationLabel(lastSubmitted.operation)} enregistrée
                  </h4>
                  <div className="mt-2 text-xs text-emerald-900 space-y-1 font-mono">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-emerald-700">
                        {parseShrinkingOperateurs(lastSubmitted.nomOperateur).length > 1
                          ? 'Opérateurs :'
                          : 'Opérateur :'}
                      </span>{' '}
                      {lastSubmitted.nomOperateur} ·{' '}
                      <SizeBadge size={lastSubmitted.size} sizeStyle="sm" tone="light" />
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-700">Date / Shift :</span>{' '}
                      <span className="font-bold text-slate-900">
                        {lastSubmitted.date} ({lastSubmitted.shift})
                      </span>
                    </div>
                    {lastSubmitted.lotWelding && (
                      <div>
                        <span className="font-semibold text-emerald-700">Lot welding :</span>{' '}
                        <span className="font-bold text-sky-800">{lastSubmitted.lotWelding}</span>
                      </div>
                    )}
                    {lastSubmitted.operation === 'Shrinking' && typeof lastSubmitted.longueurMetre === 'number' && (
                      <div>
                        <span className="font-semibold text-emerald-700">Longueur :</span>{' '}
                        <span className="font-bold text-sky-800 tabular-nums">
                          {sanitizeLongueurMetre(lastSubmitted.longueurMetre)} m
                        </span>
                      </div>
                    )}
                    {lastSubmitted.typeCutt && (
                      <div>
                        <span className="font-semibold text-emerald-700">Type Coupe :</span>{' '}
                        <span className="font-bold text-slate-900">{lastSubmitted.typeCutt}</span>
                      </div>
                    )}
                    {typeof lastSubmitted.poidsNet === 'number' && (
                      <div>
                        <span className="font-semibold text-emerald-700">Poids Net :</span>{' '}
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatWeightKg(lastSubmitted.poidsNet)} Kg
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="font-semibold text-emerald-700">Quantité :</span>{' '}
                      <span className="font-bold text-slate-900 tabular-nums">
                        {lastSubmitted.quantite.toLocaleString('fr-FR')} pcs
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-700">
                        {lastSubmitted.operation === 'Shrinking' ? 'Heure / Defect :' : 'Temps / Defect :'}
                      </span>{' '}
                      <span className="font-bold text-slate-900 tabular-nums">
                        {lastSubmitted.tempsTravail} h ·{' '}
                        <span className="text-rose-700">
                          {lastSubmitted.operation === 'Shrinking'
                            ? lastSubmitted.defectValue
                            : `${formatWeightKg(lastSubmitted.defectValue)} Kg`}
                        </span>
                      </span>
                    </div>
                    {lastSubmitted.operation === 'Shrinking' && typeof lastSubmitted.productivite === 'number' && (
                      <div>
                        <span className="font-semibold text-emerald-700">Productivité :</span>{' '}
                        <span className="font-bold text-emerald-800 tabular-nums">
                          {lastSubmitted.productivite.toFixed(2)} %
                        </span>
                      </div>
                    )}
                    {linkedSheetConfig?.isConnected && (
                      <div className="mt-2 pt-2 border-t border-emerald-200 text-xs flex items-center gap-1.5 font-sans font-medium">
                        {!linkedSheetConfig.webhookUrl ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>
                              Enregistré en file d&apos;attente locale — L&apos;Admin doit coller l&apos;URL Apps Script (/exec) dans Liaison &gt; Onglet 2 pour écrire dans Google Sheets ({lastSubmitted.sheetName})
                            </span>
                          </span>
                        ) : !isOnline ||
                        pendingOfflineKeys?.has(`${lastSubmitted.operation}:${lastSubmitted.recordId}`) ||
                        (lastSubmitted.createdAt &&
                          pendingOfflineKeys?.has(`${lastSubmitted.operation}:ts:${lastSubmitted.createdAt}`)) ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
                            <CloudUpload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>
                              Sauvegardé hors-ligne — Envoi automatique vers Google Sheets ({lastSubmitted.sheetName}) au retour d&apos;Internet
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-emerald-800">
                            <Radio className="w-3.5 h-3.5 text-sky-600 animate-pulse" />
                            <span>Transmis vers Google Sheets ({lastSubmitted.sheetName})</span>
                          </span>
                        )}
                      </div>
                    )}
                    {lastSubmitted.recordId && (
                      <div className="mt-3 pt-2.5 border-t border-emerald-200 flex items-center justify-between gap-2 font-sans">
                        {confirmBannerDelete ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="text-xs font-semibold text-rose-700">
                              Supprimer cette saisie ?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (lastSubmitted.operation === 'Cutting_12cm') {
                                    onDeleteCutting(lastSubmitted.recordId);
                                  } else if (lastSubmitted.operation === 'Tapring') {
                                    onDeleteTapring(lastSubmitted.recordId);
                                  } else {
                                    onDeleteShrinking(lastSubmitted.recordId);
                                  }
                                  setLastSubmitted(null);
                                  setConfirmBannerDelete(false);
                                }}
                                className="px-2.5 py-1 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-md transition-colors cursor-pointer"
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmBannerDelete(false)}
                                className="px-2.5 py-1 text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md transition-colors cursor-pointer"
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmBannerDelete(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-white/90 hover:bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Erreur de saisie ? Supprimer cet enregistrement</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Simple Diameter Reference Card (visual reminder only) */}
          <div
            className={`rounded-xl p-4 text-xs space-y-2 border ${
              isCutting
                ? 'bg-indigo-50/70 border-indigo-200 text-slate-700'
                : isTapring
                ? 'bg-emerald-50/70 border-emerald-200 text-slate-700'
                : 'bg-sky-50/70 border-sky-200 text-slate-700'
            }`}
          >
            <div className="font-bold text-slate-900">
              Mode Chef d&apos;Équipe · Saisie directe
            </div>
            <p className="text-slate-600">
              Toutes les réalisations saisies ici alimentent automatiquement le suivi du Responsable Production pour{' '}
              <strong className="text-slate-900">Cutting_12cm</strong>,{' '}
              <strong className="text-slate-900">Tappring</strong> et{' '}
              <strong className="text-slate-900">Shrinking</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Realizations Table (Strictly filtered by active operation, concerned operator & N / N-1) */}
      <div className="w-full border border-slate-200 rounded-xl bg-white overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              {isCutting ? (
                <Scissors className="w-4 h-4 text-indigo-600" />
              ) : isTapring ? (
                <Gauge className="w-4 h-4 text-emerald-600" />
              ) : (
                <Flame className="w-4 h-4 text-sky-600" />
              )}
              <span>Dernières Réalisations {formatOperationLabel(operation)}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {concernedOperator ? (
                <>
                  Opérateur : <strong className="text-slate-800">{concernedOperator}</strong> · Journée N (
                  <span className="font-mono">{dayN}</span>) &amp; N-1 (
                  <span className="font-mono">{dayNMinus1}</span>)
                </>
              ) : (
                <>
                  Sélectionnez un opérateur pour afficher ses réalisations des journées N (
                  <span className="font-mono">{dayN}</span>) &amp; N-1 (
                  <span className="font-mono">{dayNMinus1}</span>)
                </>
              )}
            </p>
          </div>

          <span
            className={`text-xs font-mono font-bold px-2.5 py-1 rounded-md border ${
              isCutting
                ? 'text-indigo-700 bg-indigo-50 border-indigo-200'
                : isTapring
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-sky-700 bg-sky-50 border-sky-200'
            }`}
          >
            {activeRealisations.length} saisies
          </span>
        </div>

        {!concernedOperator ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Sélectionnez un opérateur dans le formulaire ci-dessus pour afficher uniquement ses réalisations des journées N (
            <span className="font-mono font-semibold text-slate-700">{dayN}</span>) et N-1 (
            <span className="font-mono font-semibold text-slate-700">{dayNMinus1}</span>).
          </div>
        ) : activeRealisations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Aucune réalisation {formatOperationLabel(operation)} enregistrée pour <strong className="text-slate-700">{concernedOperator}</strong> sur les journées N (
            <span className="font-mono">{dayN}</span>) et N-1 (
            <span className="font-mono">{dayNMinus1}</span>).
          </div>
        ) : (
          <div className="w-full max-h-[380px] overflow-auto table-scrollbar-light">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100">
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 text-xs leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                  {isShrinking && <th className="py-2.5 px-3 whitespace-nowrap">Lot welding</th>}
                  <th className="py-2.5 px-3 whitespace-nowrap">Shift</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Opérateur</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Size</th>
                  {isCutting && <th className="py-2.5 px-3 whitespace-nowrap">Type Coupe</th>}
                  {isShrinking && (
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Longueur</th>
                  )}
                  {!isShrinking && (
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Poids Net (Kg)</th>
                  )}
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Quantité (pcs)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    {isShrinking ? 'Heure (h)' : 'Temps (h)'}
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    {isShrinking ? 'Defect' : 'Defect (Kg)'}
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    {isShrinking ? 'Remarques' : 'Observations'}
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {activeRealisations.map((item) => {
                  const isItemPendingOffline = Boolean(
                    pendingOfflineKeys &&
                      (pendingOfflineKeys.has(`${item.operation}:${item.id}`) ||
                        (item.createdAt && pendingOfflineKeys.has(`${item.operation}:ts:${item.createdAt}`)))
                  );
                  return (
                  <tr
                    key={item._key}
                    className={`transition-colors ${
                      isCutting
                        ? 'hover:bg-indigo-50/60'
                        : isTapring
                        ? 'hover:bg-emerald-50/60'
                        : 'hover:bg-sky-50/60'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <span>{item.date}</span>
                        {isItemPendingOffline && (
                          <span
                            title="Sauvegardé hors-ligne, en attente d'envoi vers Google Sheets"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-sans text-[10px] font-bold"
                          >
                            <CloudUpload className="w-2.5 h-2.5" />
                            Hors-ligne
                          </span>
                        )}
                      </div>
                    </td>
                    {isShrinking && (
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap font-bold text-sky-700">
                        {item.lotWelding}
                      </td>
                    )}
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {item.shift}
                    </td>
                    <td
                      className="py-2.5 px-3 font-semibold text-slate-900 max-w-[210px]"
                      title={item.nomOperateur}
                    >
                      {isShrinking && parseShrinkingOperateurs(item.nomOperateur).length > 1 ? (
                        <div className="flex flex-wrap gap-1">
                          {parseShrinkingOperateurs(item.nomOperateur).map((op) => (
                            <span
                              key={op}
                              className="inline-block px-1.5 py-0.5 rounded bg-sky-100 border border-sky-200 text-sky-900 text-[11px] font-semibold whitespace-nowrap"
                            >
                              {op}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="block truncate whitespace-nowrap">{item.nomOperateur}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <SizeBadge size={item.size} sizeStyle="sm" tone="light" />
                    </td>
                    {isCutting && (
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {item.typeCutt}
                      </td>
                    )}
                    {isShrinking && (
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-semibold text-sky-800 tabular-nums">
                        {sanitizeLongueurMetre(item.longueurMetre)} m
                      </td>
                    )}
                    {!isShrinking && (
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-semibold text-slate-800 tabular-nums">
                        {formatWeightKg(item.poidsNet)}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap font-bold text-slate-900 tabular-nums">
                      {item.quantite.toLocaleString('fr-FR')}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono whitespace-nowrap font-semibold tabular-nums ${
                        isCutting ? 'text-indigo-700' : isTapring ? 'text-emerald-700' : 'text-sky-700'
                      }`}
                    >
                      {item.tempsTravail.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-rose-600 font-semibold tabular-nums">
                      {isShrinking ? item.defectValue : formatWeightKg(item.defectValue)}
                    </td>
                    <td
                      className="py-2.5 px-3 text-slate-600 max-w-[160px] truncate"
                      title={item.notes}
                    >
                      {item.notes}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.operation === 'Cutting_12cm') {
                                onDeleteCutting(item.id);
                              } else if (item.operation === 'Tapring') {
                                onDeleteTapring(item.id);
                              } else {
                                onDeleteShrinking(item.id);
                              }
                              if (lastSubmitted?.recordId === item.id) {
                                setLastSubmitted(null);
                                setConfirmBannerDelete(false);
                              }
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded transition-colors cursor-pointer"
                          >
                            Suppr.
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded transition-colors cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          title="Supprimer cet enregistrement"
                          className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

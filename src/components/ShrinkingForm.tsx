import { useState, useId, useEffect, FormEvent } from 'react';
import {
  Flame,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Plus,
  Calendar,
  User,
  Users,
  X,
  ArrowRight,
  TrendingUp,
  Trash2,
  Link2,
  Radio,
  Clock,
  Hash,
  Layers,
  Ruler,
} from 'lucide-react';
import {
  SizeParameter,
  ProductionShrinkingRecord,
  LinkedSheetConfig,
  SaveRecordSyncResult,
} from '../types/production';
import { SizeBadge } from './SizeBadge';
import {
  getSizeColorTheme,
  ensureStandardParametres,
  MAX_WORK_HOURS,
  MAX_SHRINKING_OPERATEURS,
  calculateProductivityWithTime,
  sanitizeShrinkingDefect,
  sanitizeLongueurMetre,
  DEFAULT_SHRINKING_LENGTHS,
  parseShrinkingOperateurs,
  formatShrinkingOperateurs,
} from '../utils/storage';

interface ShrinkingFormProps {
  parametres: SizeParameter[];
  operateurs: string[];
  shrinkingLengths?: number[];
  recentRecords: ProductionShrinkingRecord[];
  onSaveRecord: (
    record: Omit<ProductionShrinkingRecord, 'id' | 'createdAt'>
  ) => Promise<SaveRecordSyncResult | void> | void;
  onDeleteRecord: (id: string) => void;
  onAddOperateur: (name: string) => void;
  onAddShrinkingLength?: (lengthVal: number | string) => void;
  onNavigateToKPI: () => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
  onOpenLinkSheetModal?: () => void;
}

export function ShrinkingForm({
  parametres,
  operateurs,
  shrinkingLengths = DEFAULT_SHRINKING_LENGTHS,
  recentRecords,
  onSaveRecord,
  onDeleteRecord,
  onAddOperateur,
  onAddShrinkingLength,
  onNavigateToKPI,
  linkedSheetConfig,
  onOpenLinkSheetModal,
}: ShrinkingFormProps) {
  const formId = useId();
  const todayStr = new Date().toISOString().split('T')[0];

  const effectiveParams = ensureStandardParametres(parametres);
  const defaultParam =
    effectiveParams.find((p) => p.size === '1/4"') || effectiveParams[0];

  // Form states
  const [date, setDate] = useState<string>(todayStr);
  const [lotWelding, setLotWelding] = useState<string>('');
  const [shift, setShift] = useState<'Matin' | 'Après-midi' | 'Nuit'>('Matin');
  const [selectedOperateurs, setSelectedOperateurs] = useState<string[]>(['']);
  const [isAddingNewOp, setIsAddingNewOp] = useState<boolean>(false);
  const [newOpName, setNewOpName] = useState<string>('');

  const [selectedSize, setSelectedSize] = useState<string>(
    defaultParam?.size || '1/4"'
  );

  const currentParam =
    effectiveParams.find((p) => p.size === selectedSize) || defaultParam;
  const [productionRefShrinking, setProductionRefShrinking] = useState<number>(
    currentParam?.productionRefShrinking || currentParam?.productionRefTapring || 14000
  );

  useEffect(() => {
    const matched = effectiveParams.find((p) => p.size === selectedSize) || effectiveParams[0];
    if (matched) {
      if (matched.size !== selectedSize && !effectiveParams.some((p) => p.size === selectedSize)) {
        setSelectedSize(matched.size);
      }
      setProductionRefShrinking(
        matched.productionRefShrinking || matched.productionRefTapring || 14000
      );
    }
  }, [parametres, selectedSize]);

  useEffect(() => {
    setSelectedOperateurs((prev) => {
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
  }, [operateurs]);

  const [longueurInput, setLongueurInput] = useState<string>('');
  const [isAddingNewLength, setIsAddingNewLength] = useState<boolean>(false);
  const [newLengthValue, setNewLengthValue] = useState<string>('');
  const [newLengthError, setNewLengthError] = useState<string>('');
  const [quantiteInput, setQuantiteInput] = useState<string>('');
  const [tempsTravail, setTempsTravail] = useState<string>(String(MAX_WORK_HOURS));
  const [defectInput, setDefectInput] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [lastSubmitted, setLastSubmitted] = useState<ProductionShrinkingRecord | null>(null);
  const [submitSyncState, setSubmitSyncState] = useState<{
    status: 'sending' | 'synced' | 'queued' | 'missing_webhook' | 'local_only';
    message?: string;
  } | null>(null);

  const handleSelectSize = (newSize: string) => {
    setSelectedSize(newSize);
    const param = effectiveParams.find((p) => p.size === newSize);
    if (param) {
      setProductionRefShrinking(
        param.productionRefShrinking || param.productionRefTapring || 14000
      );
    }
  };

  // Real-time calculations: Productivité = Quantité × 7.25 / (Quantité_Réf × Heure travail) × 100 %
  const parsedLongueur = parseFloat(longueurInput.replace(',', '.'));
  const validLongueur = !isNaN(parsedLongueur) && parsedLongueur > 0;
  const parsedQuantite = parseFloat(quantiteInput.replace(',', '.'));
  const validQuantite = !isNaN(parsedQuantite) && parsedQuantite > 0;
  const parsedTemps = parseFloat(tempsTravail.replace(',', '.'));
  const validRef = productionRefShrinking > 0;
  const isTempsTooHigh = !isNaN(parsedTemps) && parsedTemps > MAX_WORK_HOURS;
  const isTempsValid = !isNaN(parsedTemps) && parsedTemps > 0 && parsedTemps <= MAX_WORK_HOURS;

  const currentProductivite =
    validQuantite && validRef && isTempsValid
      ? calculateProductivityWithTime(Math.round(parsedQuantite), productionRefShrinking, parsedTemps)
      : null;

  const selectedTheme = getSizeColorTheme(selectedSize);

  const validSelectedOperateurs = selectedOperateurs.map((s) => s.trim()).filter(Boolean);
  const formattedOperateurs = formatShrinkingOperateurs(validSelectedOperateurs);

  const handleChangeOperatorSlot = (index: number, val: string) => {
    setSelectedOperateurs((prev) => prev.map((item, idx) => (idx === index ? val : item)));
    if (val.trim()) {
      setErrors((prev) => {
        if (!prev.nomOperateur) return prev;
        const copy = { ...prev };
        delete copy.nomOperateur;
        return copy;
      });
    }
  };

  const handleAddOperatorSlot = () => {
    setSelectedOperateurs((prev) => {
      if (prev.length >= MAX_SHRINKING_OPERATEURS) return prev;
      return [...prev, ''];
    });
  };

  const handleRemoveOperatorSlot = (index: number) => {
    setSelectedOperateurs((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    if (!date) newErrors.date = 'La date est obligatoire.';
    if (!lotWelding.trim()) newErrors.lotWelding = 'Le Lot welding est obligatoire.';
    if (!formattedOperateurs) {
      newErrors.nomOperateur = 'Veuillez sélectionner au moins un opérateur (1 à 4 max).';
    }
    if (!selectedSize) newErrors.size = 'Veuillez sélectionner un diamètre en pouce.';

    if (isNaN(productionRefShrinking) || productionRefShrinking <= 0) {
      newErrors.productionRefShrinking =
        'La quantité de référence doit être strictement positive (Quantité_Réf > 0).';
    }

    const longueurVal = parseFloat(longueurInput.replace(',', '.'));
    if (isNaN(longueurVal) || longueurVal <= 0) {
      newErrors.longueurMetre = 'Veuillez sélectionner une longueur.';
    }

    const qteVal = parseFloat(quantiteInput.replace(',', '.'));
    if (isNaN(qteVal) || qteVal <= 0) {
      newErrors.quantiteShrinking = 'Veuillez saisir une quantité strictement supérieure à 0.';
    }

    const tempsVal = parseFloat(tempsTravail.replace(',', '.'));
    if (isNaN(tempsVal) || tempsVal <= 0) {
      newErrors.tempsTravail = "L'heure de travail doit être strictement supérieure à 0 h.";
    } else if (tempsVal > MAX_WORK_HOURS) {
      newErrors.tempsTravail = `L'heure de travail ne doit pas dépasser ${MAX_WORK_HOURS} heures.`;
    }

    const defectRaw = defectInput.trim().replace(',', '.');
    const defectVal = defectRaw === '' ? 0 : parseFloat(defectRaw);
    if (defectRaw !== '' && (isNaN(defectVal) || defectVal < 0)) {
      newErrors.defect = 'Le defect doit être supérieur ou égal à 0.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    const longueurMetre = sanitizeLongueurMetre(longueurVal);
    const quantiteShrinking = Math.round(qteVal);
    const cleanTemps = parseFloat(tempsVal.toFixed(2));
    const cleanDefect = sanitizeShrinkingDefect(isNaN(defectVal) ? 0 : defectVal);
    const productiviteShrinking = calculateProductivityWithTime(
      quantiteShrinking,
      productionRefShrinking,
      cleanTemps
    );

    const recordToSave: Omit<ProductionShrinkingRecord, 'id' | 'createdAt'> = {
      date,
      lotWelding: lotWelding.trim(),
      shift,
      nomOperateur: formattedOperateurs,
      size: selectedSize,
      longueurMetre,
      productionRefShrinking,
      quantiteShrinking,
      tempsTravail: cleanTemps,
      defect: cleanDefect,
      productiviteShrinking: parseFloat(productiviteShrinking.toFixed(2)),
      notes: notes.trim() || undefined,
    };

    setLastSubmitted({
      ...recordToSave,
      id: 'recent-' + Date.now(),
      createdAt: new Date().toISOString(),
    });
    setSubmitSyncState(
      linkedSheetConfig?.isConnected
        ? { status: 'sending' }
        : { status: 'local_only' }
    );

    // Reset input fields for next batch, keeping date & operators
    setLotWelding('');
    setLongueurInput('');
    setQuantiteInput('');
    setTempsTravail(String(MAX_WORK_HOURS));
    setDefectInput('0');
    setNotes('');

    void Promise.resolve(onSaveRecord(recordToSave)).then((res) => {
      if (res && typeof res === 'object' && 'status' in res) {
        setSubmitSyncState(res);
      } else if (linkedSheetConfig?.isConnected && !linkedSheetConfig?.webhookUrl) {
        setSubmitSyncState({
          status: 'missing_webhook',
          message: "URL Apps Script (/exec) non configurée dans Liaison > Onglet 2.",
        });
      }
    });
  };

  const handleAddNewOperator = () => {
    const trimmed = newOpName.trim();
    if (!trimmed) return;
    onAddOperateur(trimmed);
    setSelectedOperateurs((prev) => {
      if (prev.some((p) => p.toLowerCase() === trimmed.toLowerCase())) return prev;
      const emptyIdx = prev.findIndex((p) => !p.trim());
      if (emptyIdx !== -1) {
        return prev.map((item, idx) => (idx === emptyIdx ? trimmed : item));
      }
      if (prev.length < MAX_SHRINKING_OPERATEURS) {
        return [...prev, trimmed];
      }
      return [...prev.slice(0, MAX_SHRINKING_OPERATEURS - 1), trimmed];
    });
    setErrors((prev) => {
      if (!prev.nomOperateur) return prev;
      const copy = { ...prev };
      delete copy.nomOperateur;
      return copy;
    });
    setNewOpName('');
    setIsAddingNewOp(false);
  };

  const handleAddNewLength = () => {
    const parsed = parseFloat(newLengthValue.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      setNewLengthError('Saisissez une longueur > 0.');
      return;
    }
    const clean = sanitizeLongueurMetre(parsed);
    onAddShrinkingLength?.(clean);
    setLongueurInput(String(clean));
    setErrors((prev) => {
      if (!prev.longueurMetre) return prev;
      const copy = { ...prev };
      delete copy.longueurMetre;
      return copy;
    });
    setNewLengthValue('');
    setNewLengthError('');
    setIsAddingNewLength(false);
  };

  const targetSheetName = linkedSheetConfig?.sheetNameShrinking || 'Shrinking';

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-sky-500/25 bg-gradient-to-r from-sky-950/50 via-slate-900/90 to-slate-900/90 p-6 rounded-xl shadow-md shadow-black/20">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400 uppercase tracking-wider mb-1">
            <span className="p-1 rounded bg-sky-600 text-white shadow-sm shadow-sky-500/30">
              <Flame className="w-3.5 h-3.5" />
            </span>
            <span>Opération 3</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Feuille: {targetSheetName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-50">
            Formulaire Shrinking (Thermorétraction)
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Saisie par <strong className="text-sky-300">Lot welding</strong>, longueur en m, quantité produite, défauts et heure de travail (≤ {MAX_WORK_HOURS} h) avec calcul automatique de la productivité.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenLinkSheetModal && (
            <button
              type="button"
              onClick={onOpenLinkSheetModal}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-all whitespace-nowrap ${
                linkedSheetConfig?.isConnected
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35 hover:bg-sky-500/25'
                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
              title="Gérer la liaison avec Google Sheets"
            >
              <Link2 className="w-3.5 h-3.5 text-sky-400" />
              <span>{linkedSheetConfig?.isConnected ? 'Google Sheet Lié' : 'Lier Google Sheet'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNavigateToKPI}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-sky-300 bg-slate-950 border border-sky-500/35 rounded-lg hover:bg-sky-500/15 hover:text-sky-200 transition-all whitespace-nowrap"
          >
            <span>Voir KPI globaux</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Grid: Form Left, Real-time Result Card Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800/90 rounded-xl p-6 sm:p-7 shadow-md shadow-black/20">
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Date, Lot welding & Shift Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor={`${formId}-date`}
                  className="block text-xs font-bold text-slate-300 mb-1.5"
                >
                  Date <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id={`${formId}-date`}
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 bg-slate-950 text-slate-100"
                    required
                  />
                  <Calendar className="w-4 h-4 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                </div>
                {errors.date && (
                  <p className="text-xs text-rose-400 mt-1">{errors.date}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${formId}-lot`}
                  className="block text-xs font-bold text-slate-300 mb-1.5"
                >
                  Lot welding <span className="text-rose-400">*</span>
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
                    className={`w-full px-3 py-2 pr-8 text-sm font-mono font-bold border rounded-lg focus:outline-none focus:ring-2 bg-slate-950 text-slate-100 placeholder:text-slate-600 ${
                      errors.lotWelding
                        ? 'border-rose-500 focus:ring-rose-500/30'
                        : 'border-slate-700/80 focus:ring-sky-500/40 focus:border-sky-500'
                    }`}
                    required
                  />
                  <Hash className="w-4 h-4 text-slate-500 absolute right-2.5 top-2.5 pointer-events-none" />
                </div>
                {errors.lotWelding && (
                  <p className="text-xs text-rose-400 mt-1">{errors.lotWelding}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${formId}-shift`}
                  className="block text-xs font-bold text-slate-300 mb-1.5"
                >
                  Shift
                </label>
                <select
                  id={`${formId}-shift`}
                  value={shift}
                  onChange={(e) => setShift(e.target.value as 'Matin' | 'Après-midi' | 'Nuit')}
                  className="w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 bg-slate-950 text-slate-100"
                >
                  <option value="Matin">Shift 1 - Matin (06h - 14h)</option>
                  <option value="Après-midi">Shift 2 - Après-midi (14h - 22h)</option>
                  <option value="Nuit">Shift 3 - Nuit (22h - 06h)</option>
                </select>
              </div>
            </div>

            {/* Operator Selection (1 to 4 operators max) */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/50 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`${formId}-op-0`}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-200"
                  >
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      Opérateurs Shrinking <span className="text-rose-400">*</span>
                    </span>
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    1 à {MAX_SHRINKING_OPERATEURS} max ({validSelectedOperateurs.length}/{MAX_SHRINKING_OPERATEURS})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingNewOp(!isAddingNewOp)}
                  className="text-xs text-sky-400 hover:text-sky-300 font-semibold underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  {isAddingNewOp ? 'Annuler' : 'Créer un opérateur'}
                </button>
              </div>

              {isAddingNewOp && (
                <div className="flex gap-2 p-2.5 rounded-lg bg-slate-900 border border-sky-500/35">
                  <input
                    type="text"
                    placeholder="Prénom Nom du nouvel opérateur"
                    value={newOpName}
                    onChange={(e) => setNewOpName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNewOperator();
                      }
                    }}
                    className="flex-1 px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-slate-950 text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewOperator}
                    className="px-4 py-2 text-xs font-bold bg-sky-600 text-white rounded-lg hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    Valider
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {selectedOperateurs.map((slotVal, idx) => {
                  const availableOps = operateurs.filter(
                    (op) =>
                      op === slotVal ||
                      !selectedOperateurs.some(
                        (chosen, otherIdx) =>
                          otherIdx !== idx && chosen.trim().toLowerCase() === op.toLowerCase()
                      )
                  );
                  return (
                    <div key={`shrink-op-slot-${idx}`} className="flex items-center gap-2">
                      <span className="shrink-0 w-14 text-center py-2 text-[11px] font-mono font-bold rounded-lg bg-slate-900 border border-slate-700/80 text-sky-300">
                        Op. {idx + 1}
                        {idx === 0 ? ' *' : ''}
                      </span>
                      <div className="relative flex-1">
                        <select
                          id={`${formId}-op-${idx}`}
                          value={slotVal}
                          onChange={(e) => handleChangeOperatorSlot(idx, e.target.value)}
                          className={`w-full px-3 py-2 pr-8 text-sm border rounded-lg focus:outline-none focus:ring-2 bg-slate-950 cursor-pointer ${
                            errors.nomOperateur && idx === 0
                              ? 'border-rose-500 text-rose-200 focus:ring-rose-500/30'
                              : !slotVal
                              ? 'border-slate-700/80 text-slate-400 focus:ring-sky-500/40'
                              : 'border-sky-500/40 text-slate-100 font-medium focus:ring-sky-500/40'
                          }`}
                        >
                          <option value="">
                            {operateurs.length === 0
                              ? '-- Aucun opérateur dans la feuille --'
                              : idx === 0
                              ? '-- Sélectionner l’opérateur 1 --'
                              : `-- Sélectionner l’opérateur ${idx + 1} (optionnel) --`}
                          </option>
                          {availableOps.map((op) => (
                            <option key={op} value={op} className="text-slate-100">
                              {op}
                            </option>
                          ))}
                        </select>
                        <User className="w-4 h-4 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                      </div>
                      {selectedOperateurs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOperatorSlot(idx)}
                          title={`Retirer l'opérateur ${idx + 1}`}
                          className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-700/80 hover:border-rose-500/35 rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                {selectedOperateurs.length < MAX_SHRINKING_OPERATEURS ? (
                  <button
                    type="button"
                    onClick={handleAddOperatorSlot}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-dashed border-sky-500/40 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      Ajouter un opérateur ({selectedOperateurs.length}/{MAX_SHRINKING_OPERATEURS})
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] font-semibold text-sky-300">
                    Équipe complète : maximum {MAX_SHRINKING_OPERATEURS} opérateurs atteint (4/4).
                  </span>
                )}
                <span className="text-[11px] text-slate-400">
                  1 à 4 opérateurs sur ce lot
                </span>
              </div>

              {errors.nomOperateur && (
                <p className="text-xs text-rose-400 mt-1 font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.nomOperateur}</span>
                </p>
              )}
            </div>

            {/* Size selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-200">
                  Size (Pouces) pour Shrinking <span className="text-rose-400">*</span>
                </label>
                <span className="text-xs text-slate-400 font-medium">
                  Sélectionnez le calibre
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {effectiveParams.map((p) => {
                  const isSelected = selectedSize === p.size;
                  const theme = getSizeColorTheme(p.size);
                  const refShrink = p.productionRefShrinking || p.productionRefTapring || 10000;

                  return (
                    <button
                      key={p.size}
                      type="button"
                      onClick={() => handleSelectSize(p.size)}
                      className={`relative flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all cursor-pointer text-center ${
                        isSelected
                          ? `${theme.bgLight} ${theme.border} ring-2 ring-sky-500/35 shadow-md shadow-black/25 scale-102`
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600 hover:bg-slate-900'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full mb-1 shadow-sm"
                        style={{ backgroundColor: theme.accentHex }}
                      />
                      <span className="text-lg font-extrabold font-mono text-slate-50 tracking-tight">
                        {p.size}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 mt-0.5">
                        {p.equivalentMm || p.size}
                      </span>
                      <div className="mt-2 pt-1.5 border-t border-slate-800/80 w-full flex flex-col text-[10px] text-slate-400">
                        <span className="text-sky-300 font-mono font-bold">
                          Réf Shrink: {refShrink.toLocaleString('fr-FR')}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-sky-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.size && (
                <p className="text-xs text-rose-400 mt-1">{errors.size}</p>
              )}
            </div>

            {/* Quantité_Réf (from Parametres_Production) */}
            <div className={`p-4 rounded-xl border ${selectedTheme.bgLight} ${selectedTheme.border}`}>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={`${formId}-ref`}
                  className="block text-xs font-bold text-slate-200"
                >
                  Quantité_Réf Shrinking (pièces / 7.25 h) <span className="text-rose-400">*</span>
                </label>
                <span className="text-[10px] uppercase font-extrabold tracking-wider text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded-full border border-sky-500/35">
                  Calibre {selectedSize}
                </span>
              </div>
              <div className="relative">
                <input
                  id={`${formId}-ref`}
                  type="number"
                  min="1"
                  step="any"
                  value={productionRefShrinking}
                  onChange={(e) =>
                    setProductionRefShrinking(parseInt(e.target.value, 10) || 0)
                  }
                  className="w-full px-3 py-2 pr-12 text-sm font-mono font-bold border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-slate-950 text-slate-100 tabular-nums"
                  required
                />
                <span className="absolute right-3 top-2 text-xs font-semibold text-slate-400">pcs</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Référence issue de <code className="text-slate-300">Parametres_Production</code> pour le calcul : Productivité = Quantité × 7.25 / (Quantité_Réf × Heure travail) × 100 %.
              </p>
              {errors.productionRefShrinking && (
                <p className="text-xs text-rose-400 mt-1">{errors.productionRefShrinking}</p>
              )}
            </div>

            {/* Longueur en mètre & Quantité réalisée */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className={`sm:col-span-5 p-4 border-2 rounded-xl transition-colors ${
                errors.longueurMetre
                  ? 'bg-rose-950/25 border-rose-500/50'
                  : 'bg-slate-950/80 border-sky-500/35'
              }`}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor={`${formId}-longueur`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100"
                  >
                    <Ruler className="w-3.5 h-3.5 text-sky-400" />
                    <span>Longueur <span className="text-rose-400">*</span></span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      mètres
                    </span>
                    {onAddShrinkingLength && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewLength((prev) => !prev);
                          setNewLengthError('');
                        }}
                        className="text-[11px] text-sky-400 hover:text-sky-300 font-semibold underline flex items-center gap-0.5"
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
                        className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono font-bold border border-sky-500/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 bg-slate-950 text-slate-50 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={handleAddNewLength}
                        className="px-3.5 py-2 text-xs font-bold bg-sky-600 text-white rounded-lg hover:bg-sky-500 transition-colors shrink-0"
                      >
                        Valider
                      </button>
                    </div>
                    {newLengthError && (
                      <p className="text-[11px] text-rose-400 font-semibold">{newLengthError}</p>
                    )}
                  </div>
                ) : (
                  <select
                    id={`${formId}-longueur`}
                    value={longueurInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLongueurInput(val);
                      if (val) {
                        setErrors((prev) => {
                          if (!prev.longueurMetre) return prev;
                          const copy = { ...prev };
                          delete copy.longueurMetre;
                          return copy;
                        });
                      }
                    }}
                    className={`w-full px-3.5 py-3 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 cursor-pointer ${
                      errors.longueurMetre
                        ? 'border-rose-500 text-rose-200 focus:ring-rose-500/25'
                        : !longueurInput
                        ? 'border-sky-500/50 text-slate-400 focus:border-sky-400 focus:ring-sky-500/25'
                        : 'border-sky-500/50 text-slate-50 focus:border-sky-400 focus:ring-sky-500/25'
                    }`}
                    required
                  >
                    <option value="">-- Sélectionner (m) --</option>
                    {shrinkingLengths.map((len) => (
                      <option key={len} value={String(len)} className="text-slate-100">
                        {len} m
                      </option>
                    ))}
                  </select>
                )}

                <p className="text-[11px] text-slate-400 mt-1">
                  Choisissez une longueur prédéfinie ou cliquez sur « Ajouter ».
                </p>
                {errors.longueurMetre && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.longueurMetre}</p>
                )}
              </div>

              <div className={`sm:col-span-7 p-4 border-2 rounded-xl transition-colors ${
                errors.quantiteShrinking
                  ? 'bg-rose-950/25 border-rose-500/50'
                  : 'bg-sky-950/25 border-sky-500/40'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-qte`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100"
                  >
                    <Layers className="w-3.5 h-3.5 text-sky-400" />
                    <span>Quantité réalisée <span className="text-rose-400">*</span></span>
                  </label>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                    Saisie directe (pcs)
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-qte`}
                    type="text"
                    inputMode="numeric"
                    placeholder="Ex: 11500"
                    value={quantiteInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw !== '' && !/^\d+$/.test(raw)) return;
                      setQuantiteInput(raw);
                      setErrors((prev) => {
                        if (!prev.quantiteShrinking) return prev;
                        const copy = { ...prev };
                        delete copy.quantiteShrinking;
                        return copy;
                      });
                    }}
                    className={`w-full px-3.5 py-3 pr-14 text-lg font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 text-slate-50 placeholder:text-slate-600 ${
                      errors.quantiteShrinking
                        ? 'border-rose-500 focus:ring-rose-500/25'
                        : 'border-sky-500/50 focus:border-sky-400 focus:ring-sky-500/25'
                    }`}
                    required
                  />
                  <span className="absolute right-3.5 top-3.5 text-sm font-bold text-sky-400">
                    pcs
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Nombre total de pièces conformes produites sur le lot.
                </p>
                {errors.quantiteShrinking && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.quantiteShrinking}</p>
                )}
              </div>
            </div>

            {/* Heure travail & Defect */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className={`sm:col-span-6 p-4 border-2 rounded-xl transition-colors ${
                isTempsTooHigh || errors.tempsTravail
                  ? 'bg-rose-950/35 border-rose-500/60'
                  : 'bg-slate-950/80 border-cyan-500/35'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-temps`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100"
                  >
                    <Clock className="w-3.5 h-3.5 text-sky-400" />
                    <span>Heure travail <span className="text-rose-400">*</span></span>
                  </label>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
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
                    className={`w-full px-3.5 py-2.5 pr-12 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none tabular-nums bg-slate-950 ${
                      isTempsTooHigh || errors.tempsTravail
                        ? 'border-rose-500 text-rose-300 focus:ring-2 focus:ring-rose-500/25'
                        : 'border-sky-500/50 text-slate-50 focus:border-sky-400 focus:ring-2 focus:ring-sky-500/25'
                    }`}
                    required
                  />
                  <span className="absolute right-3.5 top-3 text-sm font-bold text-sky-400">
                    h
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Ne doit pas dépasser {MAX_WORK_HOURS} h.
                </p>
                {errors.tempsTravail && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.tempsTravail}</p>
                )}
              </div>

              <div className="sm:col-span-6 p-4 bg-rose-950/20 border border-rose-500/35 rounded-xl">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-defect`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    <span>Defect</span>
                  </label>
                  <span className="text-[10px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded">
                    Rebut / Défaut
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-defect`}
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0"
                    value={defectInput}
                    onChange={(e) => setDefectInput(e.target.value)}
                    className={`w-full px-3.5 py-2.5 text-base font-mono font-bold border rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 ${
                      errors.defect
                        ? 'border-rose-500 text-rose-300 focus:ring-rose-500/25'
                        : 'border-rose-500/40 text-rose-200 focus:border-rose-400 focus:ring-rose-500/25'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Nombre ou quantité de rebuts constatés (≥ 0).
                </p>
                {errors.defect && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.defect}</p>
                )}
              </div>
            </div>

            {/* Remarques */}
            <div>
              <label
                htmlFor={`${formId}-notes`}
                className="block text-xs font-bold text-slate-300 mb-1.5"
              >
                Remarques (optionnel)
              </label>
              <input
                id={`${formId}-notes`}
                type="text"
                placeholder="Ex: Température four stable, lot conforme..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-slate-950 text-slate-100 placeholder:text-slate-500"
              />
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setLotWelding('');
                  setSelectedOperateurs(['']);
                  setLongueurInput('');
                  setIsAddingNewLength(false);
                  setNewLengthValue('');
                  setNewLengthError('');
                  setQuantiteInput('');
                  setTempsTravail(String(MAX_WORK_HOURS));
                  setDefectInput('0');
                  setNotes('');
                  setErrors({});
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Effacer saisie
              </button>
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-sky-600 via-cyan-600 to-sky-600 hover:from-sky-500 hover:to-cyan-500 rounded-lg transition-all shadow-lg shadow-sky-950/50 active:scale-98"
              >
                <CheckCircle2 className="w-4 h-4 text-sky-100" />
                Enregistrer &amp; Calculer Shrinking
              </button>
            </div>
          </form>
        </div>

        {/* Real-time Calculation Panel Right */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Algorithm Preview Card */}
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-[#090D16] text-white rounded-2xl p-6 shadow-xl shadow-black/30 border border-slate-800 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-44 h-44 bg-sky-500/15 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-44 h-44 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-md bg-sky-500/20 border border-sky-500/30 text-sky-300">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                    Calculateur Temps Réel Shrinking
                  </span>
                </div>
                <SizeBadge size={selectedSize} sizeStyle="sm" />
              </div>

              {/* Formula Breakdown */}
              <div className="py-4 space-y-3 text-xs text-slate-300 font-mono">
                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-slate-400 font-semibold">
                    {validSelectedOperateurs.length > 1
                      ? `Équipe (${validSelectedOperateurs.length}) :`
                      : 'Opérateur :'}
                  </span>
                  <span className="text-sky-200 font-bold text-right">
                    {formattedOperateurs || '--'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-slate-400 font-semibold">Lot :</span>
                    <span className="text-sky-300 font-bold truncate">
                      {lotWelding.trim() || '--'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-slate-400 font-semibold">Longueur :</span>
                    <span className="text-sky-300 font-bold tabular-nums">
                      {validLongueur ? `${sanitizeLongueurMetre(parsedLongueur)} m` : '-- m'}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800">
                  <span className="text-slate-400 font-semibold">
                    1. Quantité / Réf ({selectedSize}) =
                  </span>
                  <div className="text-white font-bold mt-1 text-sm flex items-center justify-between gap-2">
                    <span className="text-sky-300 tabular-nums">
                      {validQuantite ? `${Math.round(parsedQuantite).toLocaleString('fr-FR')} pcs` : '-- pcs'}
                    </span>
                    <span className="text-slate-400 text-xs font-normal tabular-nums">
                      Réf: {productionRefShrinking.toLocaleString('fr-FR')} pcs
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800">
                  <span className="text-slate-400 font-semibold">
                    2. Productivité =
                  </span>{' '}
                  (Quantité × 7.25 / (Quantité_Réf × Heure travail)) × 100
                  {currentProductivite !== null && (
                    <div className="font-bold mt-1 text-xs text-slate-300">
                      = ({Math.round(parsedQuantite).toLocaleString('fr-FR')} × 7.25 / ({productionRefShrinking} × {parsedTemps})) × 100
                    </div>
                  )}
                  {isTempsTooHigh && (
                    <div className="text-rose-400 font-bold mt-1 text-xs">
                      Heure de travail invalide (&gt; {MAX_WORK_HOURS} h)
                    </div>
                  )}
                </div>
              </div>

              {/* Calculated Productivite Hero Stat */}
              <div className="pt-3 pb-2 border-t border-slate-800 text-center">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1 font-semibold">
                  Productivité Shrinking Calculée
                </span>
                <div className="text-5xl font-black font-mono tracking-tight tabular-nums my-2">
                  {currentProductivite !== null ? (
                    <span
                      className={
                        currentProductivite >= 100
                          ? 'text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : currentProductivite >= 85
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }
                    >
                      {currentProductivite.toFixed(2)} %
                    </span>
                  ) : (
                    <span className="text-slate-700">-- %</span>
                  )}
                </div>

                <div className="mt-3 text-xs">
                  {currentProductivite !== null ? (
                    currentProductivite >= 100 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Cadence cible atteinte (+{(currentProductivite - 100).toFixed(1)}%)
                      </span>
                    ) : currentProductivite >= 85 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Cadence modérée (écart: {(100 - currentProductivite).toFixed(1)}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Sous objectif (écart: {(100 - currentProductivite).toFixed(1)}%)
                      </span>
                    )
                  ) : (
                    <span className="text-slate-500">
                      Saisissez la Quantité pour afficher la productivité
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Last Submitted Banner */}
          {lastSubmitted && (
            <div className="bg-sky-950/35 border border-sky-500/35 rounded-xl p-5 shadow-md shadow-black/20">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-sky-200">
                    Enregistrement réussi dans {targetSheetName}
                  </h4>
                  <div className="mt-2 text-xs text-sky-100/90 space-y-1 font-mono">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sky-300">
                        {parseShrinkingOperateurs(lastSubmitted.nomOperateur).length > 1
                          ? 'Opérateurs :'
                          : 'Opérateur :'}
                      </span>{' '}
                      {lastSubmitted.nomOperateur} ·
                      <SizeBadge size={lastSubmitted.size} sizeStyle="sm" />
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Lot welding :</span>{' '}
                      <span className="font-bold text-slate-100">{lastSubmitted.lotWelding}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Longueur :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {sanitizeLongueurMetre(lastSubmitted.longueurMetre)} m
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Quantité :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {lastSubmitted.quantiteShrinking.toLocaleString('fr-FR')} pièces
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Heure travail :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {lastSubmitted.tempsTravail} h
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Defect :</span>{' '}
                      <span className="font-bold text-rose-300 tabular-nums">
                        {sanitizeShrinkingDefect(lastSubmitted.defect)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-sky-300">Productivité :</span>{' '}
                      <span className="font-bold text-emerald-300 tabular-nums">
                        {lastSubmitted.productiviteShrinking}%
                      </span>
                    </div>
                    {linkedSheetConfig?.isConnected && (
                      <div className="mt-2 pt-2 border-t border-sky-500/25 text-[11px] font-sans font-medium space-y-2">
                        {submitSyncState?.status === 'sending' ? (
                          <div className="text-sky-300 flex items-center gap-1.5">
                            <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse shrink-0" />
                            <span>Envoi en cours vers Google Sheets ({targetSheetName})...</span>
                          </div>
                        ) : submitSyncState?.status === 'missing_webhook' || !linkedSheetConfig.webhookUrl ? (
                          <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 space-y-2">
                            <div className="flex items-start gap-1.5 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>
                                Enregistré localement uniquement (non écrit dans Google Sheets) : l&apos;URL Apps Script (/exec) n&apos;est pas configurée dans Liaison &gt; Onglet 2.
                              </span>
                            </div>
                            {onOpenLinkSheetModal && (
                              <button
                                type="button"
                                onClick={onOpenLinkSheetModal}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md transition-colors cursor-pointer"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>Coller l&apos;URL Apps Script (Onglet 2)</span>
                              </button>
                            )}
                          </div>
                        ) : submitSyncState?.status === 'queued' ? (
                          <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 flex items-start gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>
                              Non transmis immédiatement — placé en file d&apos;attente locale ({submitSyncState.message || 'réessai automatique'}).
                            </span>
                          </div>
                        ) : (
                          <div className="text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>Transmis et enregistré dans Google Sheets ({targetSheetName})</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Info Card */}
          <div className="bg-sky-950/25 border border-sky-500/25 rounded-xl p-4 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-100">
              <Flame className="w-4 h-4 text-sky-400" />
              <span>Feuille dédiée « {targetSheetName} »</span>
            </div>
            <p className="text-slate-400">
              Toutes les données saisies (Date, Lot welding, Opérateur, Size, Shift, Longueur, Quantité, Defect, Heure travail, Remarques) et la Productivité calculée sont enregistrées directement dans la feuille <code className="text-slate-200">{targetSheetName}</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Shrinking Records Table */}
      <div className="w-full border border-slate-800/90 rounded-xl bg-slate-900/90 overflow-hidden shadow-md shadow-black/20">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Flame className="w-4 h-4 text-sky-400" />
              <span>Dernières Saisies Shrinking</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Historique des lots Shrinking enregistrés dans la feuille « {targetSheetName} »
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-sky-300 bg-sky-500/15 border border-sky-500/30 px-2.5 py-1 rounded-md">
            {recentRecords.length} saisies
          </span>
        </div>

        {recentRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Aucun enregistrement Shrinking pour l&apos;instant. Utilisez le formulaire ci-dessus pour enregistrer votre premier lot.
          </div>
        ) : (
          <div className="w-full max-h-[380px] overflow-auto table-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-950">
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 text-xs leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2.5 px-2 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Lot welding</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Shift</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Opérateur</th>
                  <th className="py-2.5 px-2">Size<br /><span className="text-[10px] text-slate-500">(Pouces)</span></th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">Longueur<br /><span className="text-[10px] text-slate-500">(m)</span></th>
                  <th className="py-2.5 px-2 text-right">Quantité<br /><span className="text-[10px] text-slate-500">(pcs)</span></th>
                  <th className="py-2.5 px-2.5 text-right min-w-[68px]">Heure<br /><span className="text-[10px] text-slate-500">(h)</span></th>
                  <th className="py-2.5 px-2.5 text-right min-w-[64px]">Defect</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Remarques</th>
                  <th className="py-2.5 px-2 text-center whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {[...recentRecords]
                  .sort((a, b) => {
                    const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
                    if (dateCmp !== 0) return dateCmp;
                    const idB = parseInt(String(b.id || '').replace(/[^0-9]/g, ''), 10) || 0;
                    const idA = parseInt(String(a.id || '').replace(/[^0-9]/g, ''), 10) || 0;
                    return idB - idA;
                  })
                  .map((record) => (
                  <tr key={record.id} className="hover:bg-sky-500/10 transition-colors">
                    <td className="py-2.5 px-2 font-mono whitespace-nowrap text-slate-300">
                      {record.date}
                    </td>
                    <td className="py-2.5 px-2 font-mono whitespace-nowrap font-bold text-sky-300">
                      {record.lotWelding || '-'}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-400">
                      {record.shift || '-'}
                    </td>
                    <td className="py-2.5 px-2 font-medium text-slate-100 max-w-[210px]" title={record.nomOperateur}>
                      {(() => {
                        const ops = parseShrinkingOperateurs(record.nomOperateur);
                        if (ops.length <= 1) {
                          return <span className="block truncate">{record.nomOperateur}</span>;
                        }
                        return (
                          <div className="flex flex-wrap gap-1">
                            {ops.map((op) => (
                              <span
                                key={op}
                                className="inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200 text-[11px] font-semibold whitespace-nowrap"
                              >
                                {op}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <SizeBadge size={record.size} sizeStyle="sm" />
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap font-semibold text-sky-200 tabular-nums">
                      {sanitizeLongueurMetre(record.longueurMetre)} m
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap font-bold text-slate-50 tabular-nums">
                      {record.quantiteShrinking.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap text-sky-300 font-semibold tabular-nums min-w-[68px]">
                      {Number(record.tempsTravail ?? MAX_WORK_HOURS).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap text-rose-400 font-semibold tabular-nums min-w-[64px]">
                      {sanitizeShrinkingDefect(record.defect)}
                    </td>
                    <td className="py-2.5 px-2 text-slate-400 max-w-[160px] truncate" title={record.notes || '-'}>
                      {record.notes || '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(record.id)}
                        title="Supprimer la saisie"
                        className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

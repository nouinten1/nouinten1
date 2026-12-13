import { useState, useId, useEffect } from 'react';
import {
  Scissors,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Plus,
  Scale,
  Calendar,
  User,
  ArrowRight,
  TrendingUp,
  Trash2,
  Layers,
  Sparkles,
  Link2,
  Radio,
  Clock,
} from 'lucide-react';
import {
  SizeParameter,
  ProductionCuttingRecord,
  LinkedSheetConfig,
  SaveRecordSyncResult,
} from '../types/production';
import { ProductivityBadge } from './ProductivityBadge';
import { SizeBadge } from './SizeBadge';
import {
  getSizeColorTheme,
  ensureStandardParametres,
  MAX_WORK_HOURS,
  calculateProductivityWithTime,
  roundWeightKg,
  formatWeightKg,
  sanitizeDefectKg,
} from '../utils/storage';

interface CuttingFormProps {
  parametres: SizeParameter[];
  operateurs: string[];
  cuttTypes?: string[];
  recentRecords: ProductionCuttingRecord[];
  onSaveRecord: (
    record: Omit<ProductionCuttingRecord, 'id' | 'createdAt'>
  ) => Promise<SaveRecordSyncResult | void> | void;
  onDeleteRecord: (id: string) => void;
  onAddOperateur: (name: string) => void;
  onAddTypeCutt?: (name: string) => void;
  onNavigateToKPI: () => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
  onOpenLinkSheetModal?: () => void;
}

export function CuttingForm({
  parametres,
  operateurs,
  cuttTypes = ['Coupe tube', 'Cutting Saw'],
  recentRecords,
  onSaveRecord,
  onDeleteRecord,
  onAddOperateur,
  onAddTypeCutt,
  onNavigateToKPI,
  linkedSheetConfig,
  onOpenLinkSheetModal,
}: CuttingFormProps) {
  const formId = useId();
  const todayStr = new Date().toISOString().split('T')[0];

  // Toujours garantir la présence des 4 calibres standard dédupliqués
  const effectiveParams = ensureStandardParametres(parametres);

  // Calibre par défaut (1/4" standard fin)
  const defaultParam =
    effectiveParams.find((p) => p.size === '1/4"') || effectiveParams[0];

  // Form states
  const [date, setDate] = useState<string>(todayStr);
  const [shift, setShift] = useState<'Matin' | 'Après-midi' | 'Nuit'>('Matin');
  const [nomOperateur, setNomOperateur] = useState<string>('');
  const [isAddingNewOp, setIsAddingNewOp] = useState<boolean>(false);
  const [newOpName, setNewOpName] = useState<string>('');

  const [selectedSize, setSelectedSize] = useState<string>(
    defaultParam?.size || '1/4"'
  );
  const [typeCutt, setTypeCutt] = useState<string>(cuttTypes[0] || 'Coupe tube');
  const [isAddingNewType, setIsAddingNewType] = useState<boolean>(false);
  const [newTypeName, setNewTypeName] = useState<string>('');

  // Poids_Un est FIXÉ par calibre selon les spécifications d'usine
  const currentParam =
    effectiveParams.find((p) => p.size === selectedSize) || defaultParam;
  const [poidsUn, setPoidsUn] = useState<number>(roundWeightKg(currentParam?.poidsUnitaire || 0.00045));
  const [productionRefCutt, setProductionRefCutt] = useState<number>(
    currentParam?.productionRefCutting || 18000
  );

  // Synchronisation automatique des constantes si les paramètres Google Sheets changent ou calibre change
  useEffect(() => {
    const matched = effectiveParams.find((p) => p.size === selectedSize) || effectiveParams[0];
    if (matched) {
      if (matched.size !== selectedSize && !effectiveParams.some((p) => p.size === selectedSize)) {
        setSelectedSize(matched.size);
      }
      setPoidsUn(roundWeightKg(matched.poidsUnitaire));
      setProductionRefCutt(matched.productionRefCutting);
    }
  }, [parametres, selectedSize]);

  // Synchronisation stricte de typeCutt pour éviter l'affichage d'anciens types obsolètes
  useEffect(() => {
    const isLegacy = (t: string) =>
      ['droit standard', 'biseaute', 'biseauté', 'arrondi / conique', 'arrondi', 'double coupe'].includes(
        String(t || '').trim().toLowerCase()
      );

    const validTypes = (cuttTypes || ['Coupe tube', 'Cutting Saw']).filter((t) => !isLegacy(t));
    if (validTypes.length > 0 && (!typeCutt || isLegacy(typeCutt) || !validTypes.includes(typeCutt))) {
      setTypeCutt(validTypes[0]);
    }
  }, [cuttTypes, typeCutt]);

  // Réinitialiser l'opérateur sélectionné uniquement s'il est supprimé de la liste
  useEffect(() => {
    if (nomOperateur && !operateurs.includes(nomOperateur)) {
      setNomOperateur('');
    }
  }, [operateurs]);

  const [poidsShCutt, setPoidsShCutt] = useState<string>('');
  const [tareKg, setTareKg] = useState<string>('');
  const [tempsTravail, setTempsTravail] = useState<string>(String(MAX_WORK_HOURS));
  const [defectKg, setDefectKg] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  // UI Feedback
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [lastSubmitted, setLastSubmitted] = useState<ProductionCuttingRecord | null>(null);
  const [submitSyncState, setSubmitSyncState] = useState<{
    status: 'sending' | 'synced' | 'queued' | 'missing_webhook' | 'local_only';
    message?: string;
  } | null>(null);

  // Mise à jour instantanée des valeurs fixes lors du clic sur un calibre
  const handleSelectSize = (newSize: string) => {
    setSelectedSize(newSize);
    const param = effectiveParams.find((p) => p.size === newSize);
    if (param) {
      setPoidsUn(roundWeightKg(param.poidsUnitaire));
      setProductionRefCutt(param.productionRefCutting);
    }
  };

  // Real-time calculations (Poids Net = Poids Sortie / Shift - Tare)
  const parsedPoidsBrut = parseFloat(poidsShCutt.replace(',', '.'));
  const tareRawInput = tareKg.trim().replace(',', '.');
  const parsedTare = tareRawInput === '' ? 0 : parseFloat(tareRawInput);
  const validTare = !isNaN(parsedTare) && parsedTare >= 0;
  const parsedPoidsNet =
    !isNaN(parsedPoidsBrut) && validTare
      ? roundWeightKg(parsedPoidsBrut - parsedTare)
      : NaN;
  const isNetNegative = !isNaN(parsedPoidsNet) && parsedPoidsNet < 0;
  const parsedTemps = parseFloat(tempsTravail.replace(',', '.'));
  const validPoidsSH = !isNaN(parsedPoidsNet) && parsedPoidsNet >= 0;
  const validPoidsUn = poidsUn > 0;
  const validRef = productionRefCutt > 0;
  const isTempsTooHigh = !isNaN(parsedTemps) && parsedTemps > MAX_WORK_HOURS;
  const isTempsValid = !isNaN(parsedTemps) && parsedTemps > 0 && parsedTemps <= MAX_WORK_HOURS;

  const currentQuantite =
    validPoidsSH && validPoidsUn ? parsedPoidsNet / poidsUn : null;
  const currentProductivite =
    currentQuantite !== null && validRef && isTempsValid
      ? calculateProductivityWithTime(currentQuantite, productionRefCutt, parsedTemps)
      : null;

  // Selected size theme
  const selectedTheme = getSizeColorTheme(selectedSize);

  // Form submission handler matching the exact algorithm
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    // 1. Vérifier que les champs obligatoires sont remplis
    if (!date) newErrors.date = 'La date est obligatoire.';
    if (!nomOperateur.trim()) newErrors.nomOperateur = "Le nom de l'opérateur est obligatoire.";
    if (!selectedSize) newErrors.size = 'Veuillez sélectionner un diamètre en pouce (1/4", 3/8", 1/2", 5/8").';
    if (!typeCutt.trim()) newErrors.typeCutt = 'Le type de coupe est obligatoire.';

    // 2. Vérifier Poids_Un > 0
    if (isNaN(poidsUn) || poidsUn <= 0) {
      newErrors.poidsUn = 'Le poids unitaire doit être strictement supérieur à 0 (Poids_Un > 0).';
    }

    // 3. Vérifier Production_Ref_Cutt > 0
    if (isNaN(productionRefCutt) || productionRefCutt <= 0) {
      newErrors.productionRefCutt =
        'La production de référence doit être strictement positive (Production_Ref_Cutt > 0).';
    }

    // 4. Vérifier Poids Sortie / Shift, Tare et Poids Net >= 0
    const brutVal = parseFloat(poidsShCutt.replace(',', '.'));
    if (isNaN(brutVal)) {
      newErrors.poidsShCutt = 'Veuillez saisir le poids sortie / shift.';
    } else if (brutVal < 0) {
      newErrors.poidsShCutt = 'Le poids sortie / shift doit être supérieur ou égal à 0 Kg.';
    }

    const tareRaw = tareKg.trim().replace(',', '.');
    const tareVal = tareRaw === '' ? 0 : parseFloat(tareRaw);
    if (tareRaw !== '' && (isNaN(tareVal) || tareVal < 0)) {
      newErrors.tareKg = 'La tare doit être supérieure ou égale à 0 Kg.';
    }

    const shVal =
      !isNaN(brutVal) && !isNaN(tareVal) ? roundWeightKg(brutVal - tareVal) : NaN;
    if (!newErrors.poidsShCutt && !newErrors.tareKg && (isNaN(shVal) || shVal < 0)) {
      newErrors.tareKg = 'La tare ne peut pas dépasser le poids sortie / shift.';
    }

    // 5. Vérifier Temps de travail (0 < Temps <= 7.25)
    const tempsVal = parseFloat(tempsTravail.replace(',', '.'));
    if (isNaN(tempsVal) || tempsVal <= 0) {
      newErrors.tempsTravail = 'Veuillez saisir un temps de travail strictement supérieur à 0 h.';
    } else if (tempsVal > MAX_WORK_HOURS) {
      newErrors.tempsTravail = `Le temps de travail ne doit pas dépasser ${MAX_WORK_HOURS} heures.`;
    }

    // 6. Vérifier Defect généré (>= 0 Kg)
    const defectRaw = defectKg.trim().replace(',', '.');
    const defectVal = defectRaw === '' ? 0 : parseFloat(defectRaw);
    if (defectRaw !== '' && (isNaN(defectVal) || defectVal < 0)) {
      newErrors.defectKg = 'Le defect généré doit être supérieur ou égal à 0 Kg.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    // 7. Calculs : productivite_Cutt = ((Quantité × 7.25) / (Réf × Temps_Travail)) × 100
    const quantiteCutt = Math.round(shVal / poidsUn);
    const cleanTemps = parseFloat(tempsVal.toFixed(2));
    const cleanDefect = roundWeightKg(Math.max(0, isNaN(defectVal) ? 0 : defectVal));
    const productiviteCutt = calculateProductivityWithTime(quantiteCutt, productionRefCutt, cleanTemps);

    // 8. Enregistrer les données et le résultat
    const recordToSave: Omit<ProductionCuttingRecord, 'id' | 'createdAt'> = {
      date,
      shift,
      nomOperateur: nomOperateur.trim(),
      size: selectedSize,
      typeCutt,
      poidsUn,
      productionRefCutt,
      poidsShCutt: shVal,
      quantiteCutt,
      tempsTravail: cleanTemps,
      defectKg: cleanDefect,
      productiviteCutt: parseFloat(productiviteCutt.toFixed(2)),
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

    // Reset input for next batch, keeping date & operator
    setPoidsShCutt('');
    setTareKg('');
    setTempsTravail(String(MAX_WORK_HOURS));
    setDefectKg('0');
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
    if (!newOpName.trim()) return;
    onAddOperateur(newOpName.trim());
    setNomOperateur(newOpName.trim());
    setErrors((prev) => {
      if (!prev.nomOperateur) return prev;
      const copy = { ...prev };
      delete copy.nomOperateur;
      return copy;
    });
    setNewOpName('');
    setIsAddingNewOp(false);
  };

  const handleAddNewType = () => {
    if (!newTypeName.trim()) return;
    if (onAddTypeCutt) onAddTypeCutt(newTypeName.trim());
    setTypeCutt(newTypeName.trim());
    setNewTypeName('');
    setIsAddingNewType(false);
  };


  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-indigo-500/25 bg-gradient-to-r from-indigo-950/50 via-slate-900/90 to-slate-900/90 p-6 rounded-xl shadow-md shadow-black/20">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
            <span className="p-1 rounded bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
              <Scissors className="w-3.5 h-3.5" />
            </span>
            <span>Opération 1</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Table: Production_Cutting</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-50">
            Formulaire Cutting_12cm
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Saisie de coupe 12 cm par diamètre en pouces : <strong className="text-rose-400">1/4"</strong>, <strong className="text-emerald-400">3/8"</strong>, <strong className="text-amber-300">1/2"</strong>, <strong className="text-purple-400">5/8"</strong>. Poids unitaire fixe par size et calcul temps réel.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenLinkSheetModal && (
            <button
              type="button"
              onClick={onOpenLinkSheetModal}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-all whitespace-nowrap ${
                linkedSheetConfig?.isConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
              title="Gérer la liaison avec Google Sheets"
            >
              <Link2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{linkedSheetConfig?.isConnected ? 'Google Sheet Lié' : 'Lier Google Sheet'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNavigateToKPI}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-indigo-300 bg-slate-950 border border-indigo-500/35 rounded-lg hover:bg-indigo-500/15 hover:text-indigo-200 transition-all whitespace-nowrap"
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
            {/* Shift & Date Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    className="w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 bg-slate-950 text-slate-100"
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
                  htmlFor={`${formId}-shift`}
                  className="block text-xs font-bold text-slate-300 mb-1.5"
                >
                  Shift / Équipe
                </label>
                <select
                  id={`${formId}-shift`}
                  value={shift}
                  onChange={(e) => setShift(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 bg-slate-950 text-slate-100"
                >
                  <option value="Matin">Shift 1 - Matin (06h - 14h)</option>
                  <option value="Après-midi">Shift 2 - Après-midi (14h - 22h)</option>
                  <option value="Nuit">Shift 3 - Nuit (22h - 06h)</option>
                </select>
              </div>
            </div>

            {/* Operator Selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={`${formId}-op`}
                  className="block text-xs font-bold text-slate-300"
                >
                  Nom Opérateur <span className="text-rose-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsAddingNewOp(!isAddingNewOp)}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  {isAddingNewOp ? 'Annuler' : 'Ajouter opérateur'}
                </button>
              </div>

              {isAddingNewOp ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Prénom Nom de l'opérateur"
                    value={newOpName}
                    onChange={(e) => setNewOpName(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewOperator}
                    className="px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
                  >
                    Valider
                  </button>
                </div>
              ) : (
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
                    className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 bg-slate-950 ${
                      errors.nomOperateur
                        ? 'border-rose-500 text-rose-200 focus:ring-rose-500/30'
                        : !nomOperateur
                        ? 'border-slate-700/80 text-slate-400 focus:ring-indigo-500/40'
                        : 'border-slate-700/80 text-slate-100 focus:ring-indigo-500/40'
                    }`}
                  >
                    <option value="">
                      {operateurs.length === 0
                        ? '-- Aucun opérateur dans la feuille --'
                        : '-- Sélectionner un opérateur --'}
                    </option>
                    {operateurs.map((op) => (
                      <option key={op} value={op} className="text-slate-100">
                        {op}
                      </option>
                    ))}
                  </select>
                  <User className="w-4 h-4 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              )}
              {errors.nomOperateur && (
                <p className="text-xs text-rose-400 mt-1.5 font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.nomOperateur}</span>
                </p>
              )}
            </div>

            {/* COLORFUL SIZE SELECTOR (1/4", 3/8", 1/2", 5/8") */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-200">
                  Size en Pouces (Diamètre) <span className="text-rose-400">*</span>
                </label>
                <span className="text-xs text-slate-400 font-medium">
                  Cliquez sur le diamètre requis
                </span>
              </div>

              {/* Visual Interactive Cards for 1/4", 3/8", 1/2", 5/8" */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {effectiveParams.map((p) => {
                  const isSelected = selectedSize === p.size;
                  const theme = getSizeColorTheme(p.size);

                  return (
                    <button
                      key={p.size}
                      type="button"
                      onClick={() => handleSelectSize(p.size)}
                      className={`relative flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all cursor-pointer text-center ${
                        isSelected
                          ? `${theme.bgLight} ${theme.border} ring-2 ring-indigo-500/35 shadow-md shadow-black/25 scale-102`
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600 hover:bg-slate-900'
                      }`}
                    >
                      {/* Top colored indicator dot */}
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
                        <span className="font-mono font-bold text-slate-200">
                          {formatWeightKg(p.poidsUnitaire)} Kg/u
                        </span>
                        <span className="text-slate-400 font-mono">
                          Réf: {p.productionRefCutting.toLocaleString('fr-FR')}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-indigo-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.size && (
                <p className="text-xs text-rose-400 mt-1">{errors.size}</p>
              )}
            </div>

            {/* Type_Cutt Row */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={`${formId}-typecutt`}
                  className="block text-xs font-bold text-slate-300"
                >
                  Type_Cutt <span className="text-rose-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsAddingNewType(!isAddingNewType)}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  {isAddingNewType ? 'Annuler' : 'Ajouter type de coupe'}
                </button>
              </div>

              {isAddingNewType ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nom du type de coupe (ex: Ébavuré Fin)"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewType}
                    className="px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
                  >
                    Valider
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <select
                    id={`${formId}-typecutt`}
                    value={typeCutt}
                    onChange={(e) => setTypeCutt(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100"
                    required
                  >
                    {/* Uniquement Coupe tube et Cutting Saw (plus types personnalisés non obsolètes) */}
                    {(() => {
                      const isLegacy = (t: string) =>
                        ['droit standard', 'biseaute', 'biseauté', 'arrondi / conique', 'arrondi', 'double coupe'].includes(
                          String(t || '').trim().toLowerCase()
                        );
                      const allCandidates = [
                        ...(cuttTypes || ['Coupe tube', 'Cutting Saw']),
                        ...(currentParam?.typesCuttAllow || []),
                        typeCutt,
                      ]
                        .filter(Boolean)
                        .filter((t) => !isLegacy(t));

                      const uniqueList = Array.from(new Set(allCandidates));
                      const finalTypes = uniqueList.length > 0 ? uniqueList : ['Coupe tube', 'Cutting Saw'];

                      return finalTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ));
                    })()}
                  </select>
                </div>
              )}
              {errors.typeCutt && (
                <p className="text-xs text-rose-400 mt-1">{errors.typeCutt}</p>
              )}
            </div>

            {/* Poids_Un & Production_Ref_Cutt Row */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border ${selectedTheme.bgLight} ${selectedTheme.border}`}>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-poidsun`}
                    className="block text-xs font-bold text-slate-200"
                  >
                    Poids_Un (Kg / unité) <span className="text-rose-400">*</span>
                  </label>
                  <span className="text-[10px] uppercase font-extrabold tracking-wider text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/35">
                    Fixe pour {selectedSize}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-poidsun`}
                    type="number"
                    step="any"
                    min="0"
                    value={typeof poidsUn === 'number' ? roundWeightKg(poidsUn) : poidsUn}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setPoidsUn(!isNaN(v) ? roundWeightKg(v) : 0);
                    }}
                    className="w-full px-3 py-2 pr-10 text-sm font-mono font-bold border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100 tabular-nums"
                    required
                  />
                  <span className="absolute right-3 top-2 text-xs font-semibold text-slate-400">Kg</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Paramètre fixe défini dans Google Sheets <code className="text-slate-300">Parametres_Production</code>.
                </p>
                {errors.poidsUn && (
                  <p className="text-xs text-rose-400 mt-1">{errors.poidsUn}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${formId}-ref`}
                  className="block text-xs font-bold text-slate-200 mb-1.5"
                >
                  Production_Ref_Cutt (pièces) <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id={`${formId}-ref`}
                    type="number"
                    min="0"
                    step="any"
                    value={productionRefCutt}
                    onChange={(e) =>
                      setProductionRefCutt(parseInt(e.target.value, 10) || 0)
                    }
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100 tabular-nums"
                    required
                  />
                  <span className="absolute right-3 top-2 text-xs font-semibold text-slate-400">pcs</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Objectif de coupe 12cm pour {selectedSize}.
                </p>
                {errors.productionRefCutt && (
                  <p className="text-xs text-rose-400 mt-1">{errors.productionRefCutt}</p>
                )}
              </div>
            </div>

            {/* Poids Sortie / Shift, Tare & Temps de travail */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className={`sm:col-span-7 p-4 border-2 rounded-xl transition-colors ${
                isNetNegative || errors.poidsShCutt || errors.tareKg
                  ? 'bg-rose-950/25 border-rose-500/50'
                  : 'bg-indigo-950/25 border-indigo-500/40'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-slate-100">
                    Pesée Sortie / Shift & Tare
                  </span>
                  <span className="text-[11px] text-indigo-300 font-semibold">
                    Poids Net = Sortie − Tare
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor={`${formId}-poidssh`}
                      className="block text-[11px] font-bold text-slate-300 mb-1"
                    >
                      Poids Sortie / Shift <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id={`${formId}-poidssh`}
                        type="text"
                        inputMode="decimal"
                        placeholder="Ex: 8.325"
                        value={poidsShCutt}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw !== '' && !/^\d*([.,]\d*)?$/.test(raw)) return;
                          setPoidsShCutt(raw);
                          setErrors((prev) => {
                            if (!prev.poidsShCutt && !prev.tareKg) return prev;
                            const copy = { ...prev };
                            delete copy.poidsShCutt;
                            delete copy.tareKg;
                            return copy;
                          });
                        }}
                        className={`w-full px-3 py-2.5 pr-10 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 text-slate-50 placeholder:text-slate-600 ${
                          errors.poidsShCutt
                            ? 'border-rose-500 focus:ring-rose-500/25'
                            : 'border-indigo-500/50 focus:border-indigo-400 focus:ring-indigo-500/25'
                        }`}
                        required
                      />
                      <span className="absolute right-3 top-3 text-xs font-bold text-indigo-400">
                        Kg
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`${formId}-tare`}
                      className="block text-[11px] font-bold text-slate-300 mb-1"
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
                        className={`w-full px-3 py-2.5 pr-10 text-base font-mono font-extrabold border-2 rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 text-slate-50 placeholder:text-slate-600 ${
                          errors.tareKg || isNetNegative
                            ? 'border-rose-500 text-rose-300 focus:ring-rose-500/25'
                            : 'border-slate-700 focus:border-indigo-400 focus:ring-indigo-500/25'
                        }`}
                      />
                      <span className="absolute right-3 top-3 text-xs font-bold text-slate-400">
                        Kg
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Net Weight Readout */}
                <div className="mt-2.5 pt-2 border-t border-indigo-500/20 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-400">Poids net (Poids_SH_Cutt) :</span>
                  {validPoidsSH ? (
                    <span className="font-extrabold text-emerald-300 tabular-nums">
                      {formatWeightKg(parsedPoidsNet)} Kg
                    </span>
                  ) : isNetNegative ? (
                    <span className="font-bold text-rose-400 tabular-nums">
                      {formatWeightKg(parsedPoidsNet)} Kg (invalide)
                    </span>
                  ) : (
                    <span className="text-slate-500">-- Kg</span>
                  )}
                </div>

                {errors.poidsShCutt && (
                  <p className="text-xs text-rose-400 mt-1.5 font-medium">{errors.poidsShCutt}</p>
                )}
                {errors.tareKg && (
                  <p className="text-xs text-rose-400 mt-1.5 font-medium">{errors.tareKg}</p>
                )}
              </div>

              <div className={`sm:col-span-5 p-4 border-2 rounded-xl transition-colors ${
                isTempsTooHigh || errors.tempsTravail
                  ? 'bg-rose-950/35 border-rose-500/60'
                  : 'bg-slate-950/80 border-blue-500/35'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-temps`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100"
                  >
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Temps de travail <span className="text-rose-400">*</span></span>
                  </label>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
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
                          tempsTravail: `Le temps de travail ne doit pas dépasser ${MAX_WORK_HOURS} heures.`,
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
                    className={`w-full px-3.5 py-3 pr-14 text-lg font-mono font-extrabold border-2 rounded-lg focus:outline-none tabular-nums bg-slate-950 ${
                      isTempsTooHigh || errors.tempsTravail
                        ? 'border-rose-500 text-rose-300 focus:ring-2 focus:ring-rose-500/25'
                        : 'border-indigo-500/50 text-slate-50 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25'
                    }`}
                    required
                  />
                  <span className="absolute right-3.5 top-3.5 text-sm font-bold text-indigo-400">
                    h
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Durée effective travaillée (≤ {MAX_WORK_HOURS} h).
                </p>
                {errors.tempsTravail && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.tempsTravail}</p>
                )}
              </div>
            </div>

            {/* Defect généré & Notes optionnelles */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-5 p-3.5 bg-rose-950/20 border border-rose-500/35 rounded-xl">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${formId}-defect`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    <span>Defect généré (Kg)</span>
                  </label>
                  <span className="text-[10px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded">
                    Rebut / Chute
                  </span>
                </div>
                <div className="relative">
                  <input
                    id={`${formId}-defect`}
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0.00"
                    value={defectKg}
                    onChange={(e) => setDefectKg(e.target.value)}
                    className={`w-full px-3 py-2 pr-10 text-sm font-mono font-bold border rounded-lg focus:outline-none focus:ring-2 tabular-nums bg-slate-950 ${
                      errors.defectKg
                        ? 'border-rose-500 text-rose-300 focus:ring-rose-500/25'
                        : 'border-rose-500/40 text-rose-200 focus:border-rose-400 focus:ring-rose-500/25'
                    }`}
                  />
                  <span className="absolute right-3 top-2 text-xs font-bold text-rose-400">Kg</span>
                </div>
                {errors.defectKg && (
                  <p className="text-xs text-rose-400 mt-1 font-semibold">{errors.defectKg}</p>
                )}
              </div>

              <div className="sm:col-span-7">
                <label
                  htmlFor={`${formId}-notes`}
                  className="block text-xs font-bold text-slate-300 mb-1.5"
                >
                  Observations de coupe (optionnel)
                </label>
                <input
                  id={`${formId}-notes`}
                  type="text"
                  placeholder="Ex: Lot régulier, changement de couteau..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 bg-slate-950 text-slate-100 placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setNomOperateur('');
                  setPoidsShCutt('');
                  setTareKg('');
                  setTempsTravail(String(MAX_WORK_HOURS));
                  setDefectKg('0');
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
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-600 hover:from-indigo-500 hover:to-blue-500 rounded-lg transition-all shadow-lg shadow-indigo-950/50 active:scale-98"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                Enregistrer & Calculer
              </button>
            </div>
          </form>
        </div>

        {/* Real-time Calculation Panel Right */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Algorithm Preview Card */}
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-[#090D16] text-white rounded-2xl p-6 shadow-xl shadow-black/30 border border-slate-800 relative overflow-hidden">
            {/* Soft decorative glow background */}
            <div className="absolute -top-12 -right-12 w-44 h-44 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-44 h-44 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-md bg-indigo-500/20 border border-indigo-500/30 text-indigo-300">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                    Calculateur Temps Réel
                  </span>
                </div>
                <SizeBadge size={selectedSize} sizeStyle="sm" />
              </div>

              {/* Formulas Breakdown */}
              <div className="py-4 space-y-3 text-xs text-slate-300 font-mono">
                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800">
                  <span className="text-slate-400 font-semibold">1. Poids_SH (Net) =</span> Poids Sortie − Tare
                  {validPoidsSH && (
                    <div className="text-white font-bold mt-1 text-sm flex items-center justify-between gap-2">
                      <span className="text-slate-400 font-normal truncate">
                        = {parsedPoidsBrut} − {parsedTare}
                      </span>
                      <span className="text-emerald-300 font-mono font-extrabold text-base tabular-nums shrink-0">
                        {formatWeightKg(parsedPoidsNet)} Kg
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800">
                  <span className="text-slate-400 font-semibold">2. Quantite_Cutt =</span> Poids_SH / Poids_Un
                  {currentQuantite !== null && (
                    <div className="text-white font-bold mt-1 text-sm flex items-center justify-between gap-2">
                      <span className="text-slate-400 font-normal truncate">
                        = {formatWeightKg(parsedPoidsNet)} / {poidsUn}
                      </span>
                      <span className="text-amber-300 font-mono font-extrabold text-base tabular-nums shrink-0">
                        {Math.round(currentQuantite).toLocaleString('fr-FR')} pcs
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-slate-950/85 rounded-lg border border-slate-800">
                  <span className="text-slate-400 font-semibold">3. Productivite_Cutt =</span> ((Quantité × 7.25) / (Réf × Temps)) × 100
                  {currentProductivite !== null && (
                    <div className="font-bold mt-1 text-xs text-slate-300">
                      = (({Math.round(currentQuantite || 0).toLocaleString('fr-FR')} × 7.25) / ({productionRefCutt} × {parsedTemps})) × 100
                    </div>
                  )}
                  {isTempsTooHigh && (
                    <div className="text-rose-400 font-bold mt-1 text-xs">
                      Temps de travail invalide (&gt; {MAX_WORK_HOURS} h)
                    </div>
                  )}
                </div>
              </div>

              {/* Calculated Productivite Hero Stat */}
              <div className="pt-3 pb-2 border-t border-slate-800 text-center">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1 font-semibold">
                  Productivité Cutting Calculée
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
                        Objectif atteint (+{(currentProductivite - 100).toFixed(1)}%)
                      </span>
                    ) : currentProductivite >= 85 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold">
                        <TrendingUp className="w-3.5 h-3.5" />
                        En progression (écart: {(100 - currentProductivite).toFixed(1)}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Sous objectif (écart: {(100 - currentProductivite).toFixed(1)}%)
                      </span>
                    )
                  ) : (
                    <span className="text-slate-500">
                      Saisissez le Poids Sortie / Shift pour calculer instantanément
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Last Submitted Banner */}
          {lastSubmitted && (
            <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl p-5 shadow-md shadow-black/20">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-emerald-200">
                    Enregistrement réussi dans Production_Cutting
                  </h4>
                  <div className="mt-2 text-xs text-emerald-100/90 space-y-1 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-emerald-300">Opérateur :</span> {lastSubmitted.nomOperateur} ·
                      <SizeBadge size={lastSubmitted.size} sizeStyle="sm" />
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">Poids_SH (Net) :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {formatWeightKg(lastSubmitted.poidsShCutt)} Kg
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">Quantité calculée :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {lastSubmitted.quantiteCutt.toLocaleString('fr-FR')} pièces
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">Temps de travail :</span>{' '}
                      <span className="font-bold text-slate-100 tabular-nums">
                        {lastSubmitted.tempsTravail} h
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">Defect généré :</span>{' '}
                      <span className="font-bold text-rose-300 tabular-nums">
                        {formatWeightKg(sanitizeDefectKg(lastSubmitted.defectKg))} Kg
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">Productivité :</span>{' '}
                      <span className="font-bold text-emerald-300 tabular-nums">
                        {lastSubmitted.productiviteCutt}%
                      </span>
                    </div>
                    {linkedSheetConfig?.isConnected && (
                      <div className="mt-2 pt-2 border-t border-emerald-500/25 text-[11px] font-sans font-medium space-y-2">
                        {submitSyncState?.status === 'sending' ? (
                          <div className="text-sky-300 flex items-center gap-1.5">
                            <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse shrink-0" />
                            <span>Envoi en cours vers Google Sheets ({linkedSheetConfig.sheetNameCutting})...</span>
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
                            <span>Transmis et enregistré dans Google Sheets ({linkedSheetConfig.sheetNameCutting})</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Information Card on Fixed Poids_Un with Inch sizes */}
          <div className="bg-indigo-950/25 border border-indigo-500/25 rounded-xl p-4 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-100">
              <Scale className="w-4 h-4 text-indigo-400" />
              <span>Diamètres en pouces configurés</span>
            </div>
            <p className="text-slate-400">
              Chaque diamètre possède un <strong className="text-slate-200">Poids_Un fixe</strong> pré-calibré :
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono text-[11px]">
              {effectiveParams.slice(0, 4).map((p) => {
                const theme = getSizeColorTheme(p.size);
                return (
                  <span key={p.size} className={`p-1.5 rounded-lg bg-slate-950/80 border ${theme.border} text-slate-200`}>
                    {p.size} : <strong className="text-slate-50">{formatWeightKg(p.poidsUnitaire)} Kg</strong>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Cutting Records Table */}
      <div className="w-full border border-slate-800/90 rounded-xl bg-slate-900/90 overflow-hidden shadow-md shadow-black/20">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-indigo-400" />
              <span>Dernières Saisies Cutting_12cm</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Historique des enregistrements avec calibres 1/4", 3/8", 1/2", 5/8"
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-1 rounded-md">
            {recentRecords.length} saisies
          </span>
        </div>

        {recentRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Aucun enregistrement de coupe pour l'instant. Utilisez le formulaire ci-dessus pour saisir votre premier lot.
          </div>
        ) : (
          <div className="w-full max-h-[380px] overflow-auto table-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-950">
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 text-xs leading-tight font-semibold uppercase tracking-wide">
                  <th className="py-2.5 px-2 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Shift</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Opérateur</th>
                  <th className="py-2.5 px-2">Size<br /><span className="text-[10px] text-slate-500">(Pouces)</span></th>
                  <th className="py-2.5 px-2">Type<br />Coupe</th>
                  <th className="py-2.5 px-2 text-right">Poids_Un<br /><span className="text-[10px] text-slate-500">(Kg)</span></th>
                  <th className="py-2.5 px-2 text-right">Poids_SH<br /><span className="text-[10px] text-slate-500">(Kg)</span></th>
                  <th className="py-2.5 px-2 text-right">Quantité<br /><span className="text-[10px] text-slate-500">(pcs)</span></th>
                  <th className="py-2.5 px-2.5 text-right min-w-[64px]">Temps<br /><span className="text-[10px] text-slate-500">(h)</span></th>
                  <th className="py-2.5 px-2.5 text-right min-w-[72px]">Defect<br /><span className="text-[10px] text-slate-500">(Kg)</span></th>
                  <th className="py-2.5 px-2.5 text-right min-w-[68px]">Réf<br /><span className="text-[10px] text-slate-500">(pcs)</span></th>
                  <th className="py-2.5 px-2 text-center whitespace-nowrap">Productivité</th>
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
                  <tr key={record.id} className="hover:bg-indigo-500/10 transition-colors">
                    <td className="py-2.5 px-2 font-mono whitespace-nowrap text-slate-300">
                      {record.date}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-400">
                      {record.shift || '-'}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-medium text-slate-100 max-w-[140px] truncate" title={record.nomOperateur}>
                      {record.nomOperateur}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <SizeBadge size={record.size} sizeStyle="sm" />
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-400">
                      {record.typeCutt}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums">
                      {formatWeightKg(record.poidsUn)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap font-medium text-slate-200 tabular-nums">
                      {formatWeightKg(record.poidsShCutt)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap font-bold text-slate-50 tabular-nums">
                      {record.quantiteCutt.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap text-indigo-300 font-semibold tabular-nums min-w-[64px]">
                      {Number(record.tempsTravail ?? MAX_WORK_HOURS).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap text-rose-400 font-semibold tabular-nums min-w-[72px]">
                      {formatWeightKg(sanitizeDefectKg(record.defectKg))}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap text-slate-400 tabular-nums min-w-[68px]">
                      {record.productionRefCutt.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <ProductivityBadge value={record.productiviteCutt} size="sm" showLabel={false} />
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

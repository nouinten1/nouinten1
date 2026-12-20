import { useState } from 'react';
import {
  ShieldCheck,
  Download,
  ExternalLink,
  Copy,
  Check,
  FileSpreadsheet,
  ArrowRight,
  FolderPlus,
  Sparkles,
  Lock,
  X,
} from 'lucide-react';
import {
  SizeParameter,
  ProductionCuttingRecord,
  ProductionTapringRecord,
  ProductionShrinkingRecord,
} from '../types/production';
import {
  generateMultiSheetWorkbookXML,
  downloadGoogleDriveWorkbook,
  generateCSV,
  downloadCSV,
  copyTableTSVToClipboard,
  getOperateursDetailed,
  getCuttTypesDetailed,
  sanitizeWorkTime,
  sanitizeDefectKg,
  sanitizeShrinkingDefect,
  sanitizeLongueurMetre,
  countOperateursInRecord,
} from '../utils/storage';


interface GoogleDriveExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  parametres: SizeParameter[];
  cuttingRecords: ProductionCuttingRecord[];
  tapringRecords: ProductionTapringRecord[];
  shrinkingRecords: ProductionShrinkingRecord[];
}

export function GoogleDriveExportModal({
  isOpen,
  onClose,
  parametres,
  cuttingRecords,
  tapringRecords,
  shrinkingRecords,
}: GoogleDriveExportModalProps) {
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);
  const [copiedSheet, setCopiedSheet] = useState<string | null>(null);

  if (!isOpen) return null;

  // 1-Click download of complete workbook for Google Drive
  const handleDownloadWorkbook = () => {
    const xml = generateMultiSheetWorkbookXML(
      parametres,
      cuttingRecords,
      tapringRecords,
      shrinkingRecords
    );
    const dateStr = new Date().toISOString().split('T')[0];
    downloadGoogleDriveWorkbook(
      `Suivi_Production_Atelier_GoogleSheets_${dateStr}.xls`,
      xml
    );
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 4000);
  };

  const copySheet = async (
    type: 'parametres' | 'cutting' | 'tapring' | 'shrinking' | 'operateurs' | 'types_coupe'
  ) => {

    if (type === 'parametres') {
      const headers = [
        'Size (Pouces)',
        'Équivalent Métrique',
        'Poids_Unitaire_Fixe (Kg)',
        'Production_Ref_Cutting (pcs)',
        'Production_Ref_Tapring (pcs)',
        'Production_Ref_Shrinking (pcs)',
        'Types_Coupe_Autorises',
        'Description',
      ];
      const rows = parametres.map((p) => [
        p.size,
        p.equivalentMm || '',
        p.poidsUnitaire,
        p.productionRefCutting,
        p.productionRefTapring,
        p.productionRefShrinking ?? p.productionRefTapring,
        p.typesCuttAllow?.join(', ') || 'Standard',
        p.description || '',
      ]);
      await copyTableTSVToClipboard(headers, rows);
    } else if (type === 'cutting') {
      const headers = [
        'ID',
        'Date',
        'Shift',
        'Nom_Operateur',
        'Nb_Operateurs',
        'Size (Pouces)',
        'Type_Cutt',
        'Poids_Un (Kg)',
        'Production_Ref_Cutt',
        'Poids_SH_Cutt (Kg)',
        'Quantite_Cutt',
        'Temps_Travail (h)',
        'Defect (Kg)',
        'Productivite_Cutt (%)',
        'Notes',
      ];
      const rows = cuttingRecords.map((r) => [
        r.id,
        r.date,
        r.shift || '',
        r.nomOperateur,
        countOperateursInRecord(r.nomOperateur),
        r.size,
        r.typeCutt,
        r.poidsUn,
        r.productionRefCutt,
        r.poidsShCutt,
        r.quantiteCutt,
        sanitizeWorkTime(r.tempsTravail),
        sanitizeDefectKg(r.defectKg),
        `${r.productiviteCutt}%`,
        r.notes || '',
      ]);
      await copyTableTSVToClipboard(headers, rows);
    } else if (type === 'tapring') {
      const headers = [
        'ID',
        'Date',
        'Shift',
        'Nom_Operateur',
        'Nb_Operateurs',
        'Size (Pouces)',
        'Poids_Un (Kg)',
        'Production_Ref_Tap',
        'Poids_SH_Tap (Kg)',
        'Quantite_Tap',
        'Temps_Travail (h)',
        'Defect (Kg)',
        'Productivite_Tap (%)',
        'Notes',
      ];
      const rows = tapringRecords.map((r) => [
        r.id,
        r.date,
        r.shift || '',
        r.nomOperateur,
        countOperateursInRecord(r.nomOperateur),
        r.size,
        r.poidsUn,
        r.productionRefTap,
        r.poidsShTap,
        r.quantiteTap,
        sanitizeWorkTime(r.tempsTravail),
        sanitizeDefectKg(r.defectKg),
        `${r.productiviteTap}%`,
        r.notes || '',
      ]);
      await copyTableTSVToClipboard(headers, rows);
    } else if (type === 'shrinking') {
      const headers = [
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
        'Heure_Travail (h)',
        'Defect',
        'Productivite (%)',
        'Remarques',
      ];
      const rows = shrinkingRecords.map((r) => [
        r.id,
        r.date,
        r.lotWelding,
        r.shift || '',
        r.nomOperateur,
        countOperateursInRecord(r.nomOperateur),
        r.size,
        sanitizeLongueurMetre(r.longueurMetre),
        r.productionRefShrinking,
        r.quantiteShrinking,
        sanitizeWorkTime(r.tempsTravail),
        sanitizeShrinkingDefect(r.defect),
        `${r.productiviteShrinking}%`,
        r.notes || '',
      ]);
      await copyTableTSVToClipboard(headers, rows);
    } else if (type === 'operateurs') {
      const headers = ['ID', 'Nom_Operateur', 'Matricule', 'Poste_Role', 'Statut'];
      const detailedOps = getOperateursDetailed();
      const rows = detailedOps.map((o) => [o.id, o.nom, o.matricule || '', o.poste || '', o.statut || 'Actif']);
      await copyTableTSVToClipboard(headers, rows);
    } else if (type === 'types_coupe') {
      const headers = ['ID', 'Type_Cutt', 'Description', 'Calibres_Compatibles', 'Statut'];
      const detailedTypes = getCuttTypesDetailed();
      const rows = detailedTypes.map((t) => [t.id, t.nom, t.description || '', t.calibresCompatibles || '', t.statut || 'Actif']);
      await copyTableTSVToClipboard(headers, rows);
    }
    setCopiedSheet(type);
    setTimeout(() => setCopiedSheet(null), 2500);
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl max-w-2xl w-full shadow-2xl shadow-black/60 border border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-6 bg-gradient-to-r from-emerald-950/90 via-teal-950/80 to-slate-900 border-b border-emerald-500/25 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 transition-colors"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300 mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sécurité & Confidentialité Totale</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-50">
            Ajouter les Tables dans Google Drive
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-lg">
            Sans autoriser d'accès à votre compte : l'application n'a <strong className="text-white">aucun accès</strong> à votre Google Drive. Vos données restent 100% vôtres.
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-200">
          {/* Privacy Security Box */}
          <div className="flex items-start gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-200">
            <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-emerald-100">
                Principe Zéro Accès / Zéro Permission
              </h4>
              <p className="mt-0.5 text-emerald-200/85">
                L'application ne demande aucun mot de passe ni droit OAuth sur votre compte Google. Elle génère un fichier classeur officiel prêt à l'emploi que vous glissez directement dans votre espace Google Drive en toute sérénité.
              </p>
            </div>
          </div>

          {/* METHOD 1: Recommandée */}
          <div className="p-5 bg-indigo-950/25 border-2 border-indigo-500/35 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                  1
                </span>
                <h3 className="font-extrabold text-slate-100 text-sm">
                  Méthode Simple : Télécharger le Classeur Complet
                </h3>
              </div>
              <span className="text-[11px] font-bold text-indigo-300 bg-indigo-500/20 border border-indigo-500/35 px-2.5 py-0.5 rounded-full">
                Recommandé
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Un seul fichier contenant automatiquement les <strong className="text-slate-100">6 onglets séparés</strong> : <code className="text-indigo-300">Production_Cutting</code>, <code className="text-emerald-300">Production_Tapring</code>, <code className="text-sky-300">Shrinking</code>, <code className="text-slate-200">Parametres_Production</code>, <code className="text-amber-300">Operateurs</code>, et <code className="text-purple-300">Types_Coupe</code> avec vos calibres en pouces et calculs de productivité.
            </p>

            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadWorkbook}
                className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 rounded-xl shadow-lg shadow-indigo-950/50 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le Classeur (.xls)</span>
              </button>

              <a
                href="https://drive.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-slate-200 bg-slate-950 border border-slate-700 hover:bg-slate-800 rounded-xl transition-colors"
              >
                <span>Ouvrir Google Drive</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {downloadSuccess && (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/15 p-2.5 rounded-lg border border-emerald-500/35">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Fichier téléchargé ! Glissez-le maintenant dans drive.google.com</span>
              </div>
            )}

            {/* Step-by-step visual instructions */}
            <div className="mt-3 p-3.5 bg-slate-950/85 rounded-lg border border-slate-800 text-xs text-slate-300 space-y-2">
              <div className="font-bold text-slate-100">Comment faire en 2 étapes :</div>
              <ol className="list-decimal pl-5 space-y-1 text-slate-400">
                <li>Cliquez sur le bouton bleu ci-dessus pour télécharger le fichier.</li>
                <li>Ouvrez votre <strong className="text-slate-200">Google Drive</strong> (<a href="https://drive.google.com" target="_blank" rel="noopener noreferrer" className="text-indigo-400 underline font-semibold">drive.google.com</a>) et <strong className="text-slate-200">glissez-déposez</strong> le fichier téléchargé.</li>
                <li>Faites un double-clic dessus dans Google Drive : Google Sheets l'ouvre directement avec les onglets créés et stylisés !</li>
              </ol>
            </div>
          </div>

          {/* METHOD 2: Copier-Coller dans Google Sheets */}
          <div className="p-5 bg-slate-950/75 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center font-bold text-xs">
                2
              </span>
              <h3 className="font-extrabold text-slate-100 text-sm">
                Méthode Copier / Coller (Ctrl + V)
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Copiez directement n'importe quelle table dans votre presse-papiers et collez-la dans une feuille Google Sheets existante ou neuve :
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => copySheet('parametres')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-slate-700/80 rounded-lg hover:border-blue-500/50 hover:bg-blue-500/10 transition-all text-slate-200"
              >
                <span>Parametres_Production</span>
                {copiedSheet === 'parametres' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copySheet('cutting')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-slate-700/80 rounded-lg hover:border-indigo-500/50 hover:bg-indigo-500/10 transition-all text-slate-200"
              >
                <span>Production_Cutting</span>
                {copiedSheet === 'cutting' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copySheet('tapring')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-slate-700/80 rounded-lg hover:border-emerald-500/50 hover:bg-emerald-500/10 transition-all text-slate-200"
              >
                <span>Production_Tapring</span>
                {copiedSheet === 'tapring' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copySheet('shrinking')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-sky-500/35 rounded-lg hover:border-sky-400/60 hover:bg-sky-500/10 transition-all text-sky-200"
              >
                <span>Shrinking</span>
                {copiedSheet === 'shrinking' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copySheet('operateurs')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-amber-500/35 rounded-lg hover:border-amber-400/60 hover:bg-amber-500/10 transition-all text-amber-200"
              >
                <span>5. Operateurs</span>
                {copiedSheet === 'operateurs' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copySheet('types_coupe')}
                className="flex items-center justify-between p-2.5 text-xs font-semibold bg-slate-900 border border-purple-500/35 rounded-lg hover:border-purple-400/60 hover:bg-purple-500/10 transition-all text-purple-200"
              >
                <span>6. Types_Coupe</span>
                {copiedSheet === 'types_coupe' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-purple-400" />
                )}
              </button>
            </div>

            <div className="pt-1">
              <a
                href="https://sheets.new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 hover:underline"
              >
                <span>→ Créer une feuille Google Sheets vierge en 1 clic (sheets.new)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Garantie de non-intrusion : aucun token ni cookie stocké</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 font-bold text-slate-200 hover:text-white bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Smartphone,
  Tablet,
  Download,
  Copy,
  Check,
  Scissors,
  Gauge,
  Flame,
  Layers,
  ShieldCheck,
  Sheet,
  AlertTriangle,
  Globe,
  RotateCcw,
} from 'lucide-react';
import { LinkedSheetConfig } from '../types/production';
import { BenroProdBrand } from './BenroProdBrand';
import {
  QrOperationTarget,
  buildMobileSaisieUrl,
  getDefaultAppBaseUrl,
} from '../utils/qrLink';

interface QrCodeSaisieModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkedSheetConfig?: LinkedSheetConfig | null;
}

const TARGET_META: Record<
  QrOperationTarget,
  {
    title: string;
    shortLabel: string;
    subtitle: string;
    accentHex: string;
    pillClass: string;
    activeBtnClass: string;
  }
> = {
  all: {
    title: "Saisie Chef d'Équipe & Opérateurs",
    shortLabel: 'Toutes opérations',
    subtitle: 'Accès complet Cutting_12cm, Tappring & Shrinking',
    accentHex: '#4f46e5',
    pillClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
    activeBtnClass: 'bg-indigo-600 text-white border-indigo-500 shadow-sm',
  },
  Cutting_12cm: {
    title: 'Poste 1 · Cutting_12cm',
    shortLabel: 'Cutting_12cm',
    subtitle: 'Ouverture directe sur la saisie Cutting_12cm',
    accentHex: '#4f46e5',
    pillClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
    activeBtnClass: 'bg-indigo-600 text-white border-indigo-500 shadow-sm',
  },
  Tapring: {
    title: 'Poste 2 · Tappring',
    shortLabel: 'Tappring',
    subtitle: 'Ouverture directe sur la saisie Tappring',
    accentHex: '#059669',
    pillClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-500 shadow-sm',
  },
  Shrinking: {
    title: 'Poste 3 · Shrinking',
    shortLabel: 'Shrinking',
    subtitle: 'Ouverture directe sur la saisie Shrinking (1 à 4 op.)',
    accentHex: '#0284c7',
    pillClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    activeBtnClass: 'bg-sky-600 text-white border-sky-500 shadow-sm',
  },
};

export function QrCodeSaisieModal({
  isOpen,
  onClose,
  linkedSheetConfig,
}: QrCodeSaisieModalProps) {
  const defaultUrl = useMemo(() => getDefaultAppBaseUrl(), []);
  const isDevOrigin = useMemo(() => {
    try {
      return new URL(defaultUrl).hostname.startsWith('ais-dev-');
    } catch {
      return false;
    }
  }, [defaultUrl]);

  const sharedUrlSuggestion = useMemo(() => {
    if (!isDevOrigin) return '';
    try {
      const u = new URL(defaultUrl);
      u.hostname = u.hostname.replace(/^ais-dev-/, 'ais-pre-');
      return u.toString();
    } catch {
      return '';
    }
  }, [defaultUrl, isDevOrigin]);

  const [selectedTarget, setSelectedTarget] = useState<QrOperationTarget>('all');
  const [kioskMode, setKioskMode] = useState<boolean>(true);
  const [includeSheetLink, setIncludeSheetLink] = useState<boolean>(true);
  const [customBaseUrl, setCustomBaseUrl] = useState<string>(() => defaultUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setCustomBaseUrl((prev) => prev || defaultUrl);
      setCopied(false);
    }
  }, [isOpen, defaultUrl]);

  const finalQrUrl = useMemo(() => {
    return buildMobileSaisieUrl({
      baseUrl: customBaseUrl,
      operation: selectedTarget,
      kioskMode,
      linkedSheetConfig: includeSheetLink ? linkedSheetConfig : null,
    });
  }, [customBaseUrl, selectedTarget, kioskMode, includeSheetLink, linkedSheetConfig]);

  useEffect(() => {
    if (!isOpen) return;
    if (!finalQrUrl) {
      setQrDataUrl('');
      setQrError("Veuillez saisir une URL valide commençant par https:// ou http://.");
      return;
    }
    let cancelled = false;
    setQrError('');
    QRCode.toDataURL(finalQrUrl, {
      width: 440,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('Impossible de générer le code QR pour cette adresse.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, finalQrUrl]);

  if (!isOpen) return null;

  const meta = TARGET_META[selectedTarget];
  const hasConnectedSheet = Boolean(linkedSheetConfig?.isConnected && linkedSheetConfig.spreadsheetId);

  const handleCopyUrl = async () => {
    if (!finalQrUrl) return;
    try {
      await navigator.clipboard.writeText(finalQrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const handleDownloadPoster = async () => {
    if (!finalQrUrl) return;
    setIsDownloading(true);
    try {
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, finalQrUrl, {
        width: 540,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });

      const poster = document.createElement('canvas');
      poster.width = 800;
      poster.height = 1040;
      const ctx = poster.getContext('2d');
      if (!ctx) return;

      // White printable card background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, poster.width, poster.height);

      // Top accent header bar
      ctx.fillStyle = meta.accentHex;
      ctx.fillRect(0, 0, poster.width, 160);

      // Brand label
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BENROPROD · TABLETTE & MOBILE', poster.width / 2, 58);

      // Operation title
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText(meta.title, poster.width / 2, 118);

      // Outer subtle border around QR box
      const qrBoxX = 110;
      const qrBoxY = 205;
      const qrBoxSize = 580;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

      // Draw crisp QR code centered
      ctx.drawImage(qrCanvas, qrBoxX + 20, qrBoxY + 20, 540, 540);

      // Subtitle & scan instruction
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('Scannez pour saisir la production', poster.width / 2, 850);

      ctx.fillStyle = '#475569';
      ctx.font = '21px sans-serif';
      ctx.fillText(meta.subtitle, poster.width / 2, 895);

      // Status line
      ctx.fillStyle = meta.accentHex;
      ctx.font = 'bold 20px sans-serif';
      const syncLabel =
        hasConnectedSheet && includeSheetLink
          ? 'Synchronisation Google Sheets automatique activée'
          : 'Accès direct Masque de Saisie Atelier';
      ctx.fillText(syncLabel, poster.width / 2, 955);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText(
        kioskMode ? 'Mode poste atelier (accès admin masqué)' : 'Mode saisie Chef d’Équipe',
        poster.width / 2,
        995
      );

      const link = document.createElement('a');
      const fileSlug = selectedTarget === 'all' ? 'Complet' : selectedTarget;
      link.download = `QR_Saisie_${fileSlug}.png`;
      link.href = poster.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl shadow-black/70 overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/35 text-indigo-300 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                Code QR · Saisie Tablette &amp; Mobile
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Permet aux chefs d&apos;équipe et opérateurs d&apos;ouvrir le masque de saisie en un scan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Operation Target Tabs */}
          <div>
            <span className="block text-xs font-bold text-slate-300 mb-2">
              1. Choisir l&apos;écran ouvert au scan :
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setSelectedTarget('all')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedTarget === 'all'
                    ? TARGET_META.all.activeBtnClass
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Toutes op.</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedTarget('Cutting_12cm')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedTarget === 'Cutting_12cm'
                    ? TARGET_META.Cutting_12cm.activeBtnClass
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Cutting_12cm</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedTarget('Tapring')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedTarget === 'Tapring'
                    ? TARGET_META.Tapring.activeBtnClass
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Gauge className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Tappring</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedTarget('Shrinking')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedTarget === 'Shrinking'
                    ? TARGET_META.Shrinking.activeBtnClass
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Shrinking</span>
              </button>
            </div>
          </div>

          {/* Main Grid: QR Preview + Options */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* High-Contrast QR Card */}
            <div className="md:col-span-5 flex flex-col items-center p-4 rounded-2xl bg-white border-2 border-slate-200 shadow-lg">
              <div className="mb-2">
                <BenroProdBrand tone="light" size="md" />
              </div>
              <span className="text-sm font-extrabold text-slate-900 text-center mb-3">
                {meta.title}
              </span>

              {qrDataUrl ? (
                <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-inner">
                  <img
                    src={qrDataUrl}
                    alt={`Code QR ${meta.title}`}
                    className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                  />
                </div>
              ) : (
                <div className="w-52 h-52 flex items-center justify-center rounded-xl bg-slate-100 border border-dashed border-slate-300 p-4 text-center text-xs text-rose-600 font-semibold">
                  {qrError || 'Génération du code QR...'}
                </div>
              )}

              <div className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-700">
                <Tablet className="w-3.5 h-3.5 text-indigo-600" />
                <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                <span>Scanner avec caméra tablette / mobile</span>
              </div>
            </div>

            {/* Settings & Actions Column */}
            <div className="md:col-span-7 space-y-4">
              {/* Target Summary */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-200">
                    Configuration du poste scanné
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${meta.pillClass}`}
                  >
                    {meta.shortLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{meta.subtitle}</p>
              </div>

              {/* Sync & Kiosk Options */}
              <div className="space-y-2.5">
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={kioskMode}
                    onChange={(e) => setKioskMode(e.target.checked)}
                    className="mt-0.5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Mode poste atelier (masquer l&apos;accès Admin)</span>
                    </span>
                    <span className="block text-slate-400 mt-0.5">
                      L&apos;appareil scanné reste dédié uniquement à la saisie de production.
                    </span>
                  </div>
                </label>

                {hasConnectedSheet ? (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSheetLink}
                      onChange={(e) => setIncludeSheetLink(e.target.checked)}
                      className="mt-0.5 rounded border-slate-600 bg-slate-900 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-200 flex items-center gap-1.5">
                        <Sheet className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Inclure la liaison Google Sheets dans le QR</span>
                      </span>
                      <span className="block text-slate-400 mt-0.5">
                        La tablette/mobile récupère automatiquement les opérateurs, calibres et synchronise les saisies vers votre feuille.
                      </span>
                    </div>
                  </label>
                ) : (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Aucune feuille Google Sheets n&apos;est encore liée sur cet appareil. Liez votre feuille d&apos;abord pour que les tablettes synchronisent leurs saisies automatiquement.
                    </span>
                  </div>
                )}
              </div>

              {/* Base URL Field (useful for Shared vs Dev URL) */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-sky-400" />
                    <span>Adresse de l&apos;application (URL)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {sharedUrlSuggestion && customBaseUrl !== sharedUrlSuggestion && (
                      <button
                        type="button"
                        onClick={() => setCustomBaseUrl(sharedUrlSuggestion)}
                        className="text-[11px] font-bold text-sky-400 hover:text-sky-300 underline cursor-pointer"
                        title="Utiliser uniquement après avoir publié ou partagé l'application"
                      >
                        URL partagée (si publiée)
                      </button>
                    )}
                    {customBaseUrl !== defaultUrl && (
                      <button
                        type="button"
                        onClick={() => setCustomBaseUrl(defaultUrl)}
                        className="text-[11px] font-semibold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>URL active</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="url"
                  value={customBaseUrl}
                  onChange={(e) => setCustomBaseUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-900 border border-slate-700/80 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                {isDevOrigin && (
                  <p className="text-[11px] text-slate-400">
                    L&apos;URL active fonctionne immédiatement sur les appareils connectés. Si vous publiez/partagez l&apos;application, vous pourrez basculer vers l&apos;URL partagée.
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  disabled={!qrDataUrl || isDownloading}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-extrabold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl shadow-md shadow-indigo-950/50 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isDownloading
                      ? 'Préparation PNG...'
                      : 'Télécharger Affiche QR (PNG)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  disabled={!finalQrUrl}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all disabled:opacity-50 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300">Lien copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-400" />
                      <span>Copier le lien</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

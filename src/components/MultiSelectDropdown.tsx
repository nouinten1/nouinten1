import { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface MultiSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  dotColor?: string;
}

interface MultiSelectDropdownProps {
  label: string;
  allLabel: string;
  options: MultiSelectOption[];
  selectedValues: string[];
  onChange: (nextValues: string[]) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  boldTrigger?: boolean;
  dropdownAlign?: 'left' | 'right';
}

export function MultiSelectDropdown({
  label,
  allLabel,
  options,
  selectedValues,
  onChange,
  searchable = false,
  searchPlaceholder = 'Rechercher...',
  boldTrigger = false,
  dropdownAlign = 'left',
}: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen && query) {
      setQuery('');
    }
  }, [isOpen, query]);

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((v) => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  const filteredOptions =
    searchable && query.trim()
      ? options.filter(
          (opt) =>
            opt.label.toLowerCase().includes(query.toLowerCase()) ||
            (opt.subLabel && opt.subLabel.toLowerCase().includes(query.toLowerCase()))
        )
      : options;

  const selectedLabels = options
    .filter((o) => selectedValues.includes(o.value))
    .map((o) => o.label);

  const triggerText =
    selectedLabels.length === 0
      ? allLabel
      : selectedLabels.length === 1
      ? selectedLabels[0]
      : selectedLabels.join(', ');

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
        {label}
      </label>

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={selectedLabels.length > 0 ? selectedLabels.join(', ') : allLabel}
        className={`w-full px-2.5 py-2 text-xs border rounded-lg bg-slate-950 flex items-center justify-between gap-2 text-left transition-all ${
          isOpen
            ? 'border-violet-500 ring-2 ring-violet-500/40 text-white'
            : selectedValues.length > 0
            ? 'border-violet-500/60 text-violet-200 hover:border-violet-400'
            : 'border-slate-700/80 text-slate-100 hover:border-slate-600'
        } ${boldTrigger || selectedValues.length > 0 ? 'font-bold' : 'font-medium'}`}
      >
        <span className="truncate flex-1">{triggerText}</span>

        <span className="flex items-center gap-1 shrink-0">
          {selectedValues.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-violet-500/25 text-violet-200 border border-violet-500/40">
              {selectedValues.length}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              isOpen ? 'rotate-180 text-violet-300' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          className={`absolute mt-1.5 z-50 bg-slate-900 border border-slate-700/90 rounded-xl shadow-2xl shadow-black/70 overflow-hidden ${
            dropdownAlign === 'right'
              ? 'left-0 lg:left-auto lg:right-0 min-w-full lg:w-[340px] lg:max-w-[420px]'
              : 'left-0 right-0 min-w-[210px]'
          }`}
        >
          {/* Header actions */}
          <div className="px-2.5 py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onChange([])}
              className={`flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
                selectedValues.length === 0
                  ? 'text-violet-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                  selectedValues.length === 0
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'border-slate-600 bg-slate-900'
                }`}
              >
                {selectedValues.length === 0 && <Check className="w-2.5 h-2.5" />}
              </span>
              <span>{allLabel}</span>
            </button>

            {selectedValues.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-semibold text-slate-400 hover:text-rose-300 flex items-center gap-0.5 transition-colors"
                title="Effacer la sélection"
              >
                <X className="w-3 h-3" />
                <span>Effacer</span>
              </button>
            )}
          </div>

          {searchable && options.length > 5 && (
            <div className="p-2 border-b border-slate-800 bg-slate-950/50">
              <div className="relative">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-2 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Checkbox options list */}
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5 table-scrollbar">
            {filteredOptions.length === 0 ? (
              <div className="py-3 px-2 text-center text-xs text-slate-500">
                Aucun résultat
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    title={opt.label}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-violet-600/20 text-white font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-violet-600 border-violet-400 text-white'
                            : 'border-slate-600 bg-slate-950'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                      {opt.dotColor && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}
                      <span className={dropdownAlign === 'right' ? 'leading-snug break-words' : 'truncate'}>
                        {opt.label}
                      </span>
                    </span>
                    {opt.subLabel && (
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {opt.subLabel}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

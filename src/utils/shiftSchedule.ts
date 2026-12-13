export type ShiftType = 'Matin' | 'Après-midi' | 'Nuit';

export interface ShiftWindowConfig {
  shift: ShiftType;
  label: string;
  shortLabel: string;
  shiftHoursLabel: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  windowLabel: string;
}

export const SHIFT_SAISIE_WINDOWS: Record<ShiftType, ShiftWindowConfig> = {
  Matin: {
    shift: 'Matin',
    label: '1er Shift - Matin',
    shortLabel: '1er shift',
    shiftHoursLabel: '06h - 14h',
    startHour: 13,
    startMinute: 0,
    endHour: 14,
    endMinute: 0,
    windowLabel: '13h00 - 14h00',
  },
  'Après-midi': {
    shift: 'Après-midi',
    label: '2ème Shift - Après-midi',
    shortLabel: '2ème shift',
    shiftHoursLabel: '14h - 22h',
    startHour: 21,
    startMinute: 0,
    endHour: 22,
    endMinute: 0,
    windowLabel: '21h00 - 22h00',
  },
  Nuit: {
    shift: 'Nuit',
    label: '3ème Shift - Nuit',
    shortLabel: '3ème shift',
    shiftHoursLabel: '22h - 06h',
    startHour: 5,
    startMinute: 0,
    endHour: 6,
    endMinute: 0,
    windowLabel: '05h00 - 06h00',
  },
};

export const ORDERED_SHIFTS: ShiftType[] = ['Matin', 'Après-midi', 'Nuit'];

export function isShiftSaisieAuthorized(
  _shift: ShiftType,
  _now: Date = new Date()
): boolean {
  return true;
}

export function getCurrentlyOpenShift(now: Date = new Date()): ShiftType | null {
  return getDefaultShiftForTime(now);
}

export function getDefaultShiftForTime(now: Date = new Date()): ShiftType {
  const hour = now.getHours();
  if (hour >= 6 && hour < 14) return 'Matin';
  if (hour >= 14 && hour < 22) return 'Après-midi';
  return 'Nuit';
}

export function formatClockHHhMM(now: Date = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}h${mm}`;
}

import {
  LinkedSheetConfig,
  ProductionCuttingRecord,
  ProductionShrinkingRecord,
  ProductionTapringRecord,
} from '../types/production';
import {
  deleteOperateurFromGoogleSheetWebhook,
  deleteRecordFromGoogleSheetWebhook,
  getStorageItem,
  isCombinedOperatorTeam,
  setStorageItem,
  syncRecordToGoogleSheetWebhook,
} from './storage';

export type OfflineQueueOperation = 'Cutting_12cm' | 'Tapring' | 'Shrinking';
export type OfflineQueueAction = 'save' | 'delete';

export type AnyProductionRecord =
  | ProductionCuttingRecord
  | ProductionTapringRecord
  | ProductionShrinkingRecord;

export interface OfflineQueueItem {
  queueId: string;
  action: OfflineQueueAction;
  operation: OfflineQueueOperation;
  record: AnyProductionRecord;
  sheetName?: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

const OFFLINE_QUEUE_STORAGE_KEY = 'prod_app_offline_queue_v1';

let activeFlushPromise: Promise<{
  flushedCount: number;
  remainingCount: number;
  lastError?: string;
}> | null = null;

export function getOfflineQueue(): OfflineQueueItem[] {
  const stored = getStorageItem<OfflineQueueItem[]>(OFFLINE_QUEUE_STORAGE_KEY, []);
  return Array.isArray(stored) ? stored.filter((item) => item && item.record && item.operation) : [];
}

function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  setStorageItem(OFFLINE_QUEUE_STORAGE_KEY, queue);
}

function recordsMatch(a: Partial<AnyProductionRecord>, b: Partial<AnyProductionRecord>): boolean {
  if (!a || !b) return false;
  if (a.createdAt && b.createdAt && a.createdAt === b.createdAt) {
    return true;
  }
  return (
    String(a.id || '') === String(b.id || '') &&
    String(a.date || '') === String(b.date || '') &&
    String(a.nomOperateur || '') === String(b.nomOperateur || '')
  );
}

export function enqueueOfflineSave(
  operation: OfflineQueueOperation,
  record: AnyProductionRecord,
  sheetName?: string,
  lastError?: string
): OfflineQueueItem[] {
  const current = getOfflineQueue();
  const alreadyQueued = current.some(
    (q) => q.action === 'save' && q.operation === operation && recordsMatch(q.record, record)
  );
  if (alreadyQueued) {
    return current;
  }

  const nextItem: OfflineQueueItem = {
    queueId: `oq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action: 'save',
    operation,
    record,
    sheetName,
    createdAt: new Date().toISOString(),
    attempts: lastError ? 1 : 0,
    lastError,
  };
  const updated = [...current, nextItem];
  saveOfflineQueue(updated);
  return updated;
}

export function cancelPendingSaveIfQueued(
  operation: OfflineQueueOperation,
  record: AnyProductionRecord
): boolean {
  const current = getOfflineQueue();
  const idx = current.findIndex(
    (q) => q.action === 'save' && q.operation === operation && recordsMatch(q.record, record)
  );
  if (idx === -1) return false;
  const updated = current.filter((_, i) => i !== idx);
  saveOfflineQueue(updated);
  return true;
}

export function enqueueOfflineDelete(
  operation: OfflineQueueOperation,
  record: AnyProductionRecord,
  sheetName?: string,
  lastError?: string
): { cancelledPendingSave: boolean; queue: OfflineQueueItem[] } {
  const cancelled = cancelPendingSaveIfQueued(operation, record);
  if (cancelled) {
    return { cancelledPendingSave: true, queue: getOfflineQueue() };
  }

  const current = getOfflineQueue();
  const alreadyQueued = current.some(
    (q) => q.action === 'delete' && q.operation === operation && recordsMatch(q.record, record)
  );
  if (alreadyQueued) {
    return { cancelledPendingSave: false, queue: current };
  }

  const nextItem: OfflineQueueItem = {
    queueId: `oq-del-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action: 'delete',
    operation,
    record,
    sheetName,
    createdAt: new Date().toISOString(),
    attempts: lastError ? 1 : 0,
    lastError,
  };
  const updated = [...current, nextItem];
  saveOfflineQueue(updated);
  return { cancelledPendingSave: false, queue: updated };
}

export function getPendingOfflineRecordKeys(queue: OfflineQueueItem[] = getOfflineQueue()): Set<string> {
  const keys = new Set<string>();
  queue.forEach((item) => {
    if (item.action === 'save' && item.record) {
      if (item.record.id) {
        keys.add(`${item.operation}:${item.record.id}`);
      }
      if (item.record.createdAt) {
        keys.add(`${item.operation}:ts:${item.record.createdAt}`);
      }
    }
  });
  return keys;
}

export function mergeRecordsWithOfflineQueue<T extends AnyProductionRecord>(
  remoteRecords: T[],
  operation: OfflineQueueOperation,
  queue: OfflineQueueItem[] = getOfflineQueue()
): T[] {
  const opItems = queue.filter((q) => q.operation === operation);
  if (opItems.length === 0) return remoteRecords;

  const pendingDeletes = opItems.filter((q) => q.action === 'delete');
  const pendingSaves = opItems.filter((q) => q.action === 'save');

  const filteredRemote =
    pendingDeletes.length > 0
      ? remoteRecords.filter((rec) => !pendingDeletes.some((del) => recordsMatch(rec, del.record)))
      : [...remoteRecords];

  const missingPendingSaves = pendingSaves
    .map((q) => q.record as T)
    .filter((localRec) => !filteredRemote.some((remoteRec) => recordsMatch(remoteRec, localRec)));

  if (missingPendingSaves.length === 0) {
    return filteredRemote;
  }

  // Remettre les saisies offline en tête sans collision d'id avec de nouvelles lignes distantes
  const usedIds = new Set(filteredRemote.map((r) => String(r.id)));
  let maxNumId = 0;
  filteredRemote.forEach((r) => {
    const n = parseInt(String(r.id || '').replace(/[^0-9]/g, ''), 10);
    if (!isNaN(n) && n > maxNumId) maxNumId = n;
  });

  const safePending = missingPendingSaves.map((rec) => {
    if (!usedIds.has(String(rec.id))) {
      usedIds.add(String(rec.id));
      return rec;
    }
    maxNumId += 1;
    const reassignedId = String(maxNumId);
    usedIds.add(reassignedId);
    return { ...rec, id: reassignedId };
  });

  return [...safePending.reverse(), ...filteredRemote];
}

export async function flushOfflineQueue(
  config: LinkedSheetConfig | null
): Promise<{ flushedCount: number; remainingCount: number; lastError?: string }> {
  if (activeFlushPromise) {
    return activeFlushPromise;
  }

  activeFlushPromise = (async () => {
    const initialQueue = getOfflineQueue();
    if (initialQueue.length === 0) {
      return { flushedCount: 0, remainingCount: 0 };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        flushedCount: 0,
        remainingCount: initialQueue.length,
        lastError: 'Appareil hors-ligne',
      };
    }

    if (!config?.isConnected || !config.webhookUrl) {
      return {
        flushedCount: 0,
        remainingCount: initialQueue.length,
        lastError: 'URL Apps Script manquante',
      };
    }

    let flushedCount = 0;
    let lastError: string | undefined;

    for (const item of initialQueue) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        lastError = 'Connexion perdue pendant la synchronisation';
        break;
      }

      const targetSheet =
        item.sheetName ||
        (item.operation === 'Cutting_12cm'
          ? config.sheetNameCutting || 'Production_Cutting'
          : item.operation === 'Tapring'
          ? config.sheetNameTapring || 'Production_Tapring'
          : config.sheetNameShrinking || 'Shrinking');

      try {
        if (item.action === 'save') {
          const res = await syncRecordToGoogleSheetWebhook(
            item.record,
            item.operation,
            config.webhookUrl,
            targetSheet
          );
          if (!res.success) {
            lastError = res.message || 'Échec de transmission vers Google Sheets';
            const updated = getOfflineQueue().map((q) =>
              q.queueId === item.queueId
                ? { ...q, attempts: q.attempts + 1, lastError }
                : q
            );
            saveOfflineQueue(updated);
            break;
          }
          if (item.operation === 'Shrinking' && isCombinedOperatorTeam(item.record.nomOperateur)) {
            await deleteOperateurFromGoogleSheetWebhook(
              { nom: item.record.nomOperateur },
              config.webhookUrl,
              config.sheetNameOperateurs
            ).catch(() => {});
          }
        } else {
          const res = await deleteRecordFromGoogleSheetWebhook(
            item.record,
            item.operation,
            config.webhookUrl,
            {
              sheetName: targetSheet,
              sheetNames: {
                cutting: config.sheetNameCutting,
                tapring: config.sheetNameTapring,
                shrinking: config.sheetNameShrinking,
                params: config.sheetNameParams,
                operateurs: config.sheetNameOperateurs,
                typesCutt: config.sheetNameTypesCutt,
              },
            }
          );
          if (!res.success) {
            lastError = res.message || 'Échec de suppression dans Google Sheets';
            const updated = getOfflineQueue().map((q) =>
              q.queueId === item.queueId
                ? { ...q, attempts: q.attempts + 1, lastError }
                : q
            );
            saveOfflineQueue(updated);
            break;
          }
        }

        // Succès : retirer immédiatement cet élément de la file persistée
        const remainingNow = getOfflineQueue().filter((q) => q.queueId !== item.queueId);
        saveOfflineQueue(remainingNow);
        flushedCount += 1;
      } catch (err: any) {
        lastError = err?.message || 'Erreur réseau lors de l’envoi';
        const updated = getOfflineQueue().map((q) =>
          q.queueId === item.queueId
            ? { ...q, attempts: q.attempts + 1, lastError }
            : q
        );
        saveOfflineQueue(updated);
        break;
      }
    }

    return {
      flushedCount,
      remainingCount: getOfflineQueue().length,
      lastError,
    };
  })();

  try {
    return await activeFlushPromise;
  } finally {
    activeFlushPromise = null;
  }
}

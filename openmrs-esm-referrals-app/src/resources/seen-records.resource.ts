import { useEffect, useState } from 'react';

const STORAGE_PREFIX = 'openmrs:referrals:seen:';
const SEEN_UPDATED_EVENT = 'openmrs:referrals:seen-updated';

function getStorageKey(userUuid?: string | null): string {
  return `${STORAGE_PREFIX}${userUuid || 'anonymous'}`;
}

export function buildSeenSnapshotKey(recordUuid: string, status?: string | null): string {
  return `${recordUuid}:${status || 'UNKNOWN'}`;
}

export function readSeenKeys(userUuid?: string | null): Set<string> {
  if (typeof window === 'undefined') {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userUuid));
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    return new Set();
  }
  return new Set();
}

export function markRecordAsSeen(
  userUuid: string | null | undefined,
  recordUuid: string,
  status?: string | null,
): void {
  if (recordUuid) {
    markRecordsAsSeen(userUuid, [{ uuid: recordUuid, status }]);
  }
}

export function markRecordsAsSeen(
  userUuid: string | null | undefined,
  records: Array<{ uuid: string; status?: string | null }>,
): void {
  if (typeof window === 'undefined' || !records.length) {
    return;
  }
  const current = readSeenKeys(userUuid);
  const previousSize = current.size;
  records.forEach(({ uuid, status }) => current.add(buildSeenSnapshotKey(uuid, status)));
  if (current.size === previousSize) {
    return;
  }
  try {
    window.localStorage.setItem(getStorageKey(userUuid), JSON.stringify(Array.from(current)));
    window.dispatchEvent(new CustomEvent(SEEN_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function isRecordUnread(
  seenKeys: Set<string>,
  recordUuid: string,
  status?: string | null,
): boolean {
  return !seenKeys.has(buildSeenSnapshotKey(recordUuid, status));
}

export function countUnreadRecords<T extends { uuid: string; status?: string | null }>(
  records: Array<T>,
  seenKeys: Set<string>,
): number {
  let count = 0;
  for (const record of records) {
    if (isRecordUnread(seenKeys, record.uuid, record.status)) {
      count += 1;
    }
  }
  return count;
}

export function useSeenRecordKeys(userUuid?: string | null): Set<string> {
  const [seenKeys, setSeenKeys] = useState<Set<string>>(() => readSeenKeys(userUuid));

  useEffect(() => {
    setSeenKeys(readSeenKeys(userUuid));

    const handleUpdate = () => {
      setSeenKeys(readSeenKeys(userUuid));
    };

    window.addEventListener(SEEN_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(SEEN_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [userUuid]);

  return seenKeys;
}

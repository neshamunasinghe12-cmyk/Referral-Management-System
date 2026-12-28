import { describe, expect, it } from 'vitest';
import {
  buildSeenSnapshotKey,
  countUnreadRecords,
  isRecordUnread,
  markRecordAsSeen,
  readSeenKeys,
} from './seen-records.resource';

describe('seen-records.resource', () => {
  it('tracks seen snapshots per user and decreases unread count when viewed', () => {
    window.localStorage.clear();

    const records = [
      { uuid: 'cr-1', status: 'SUBMITTED' },
      { uuid: 'cr-2', status: 'SUBMITTED' },
    ];

    expect(countUnreadRecords(records, readSeenKeys('user-a'))).toBe(2);

    markRecordAsSeen('user-a', 'cr-1', 'SUBMITTED');
    const seenAfterFirst = readSeenKeys('user-a');
    expect(isRecordUnread(seenAfterFirst, 'cr-1', 'SUBMITTED')).toBe(false);
    expect(isRecordUnread(seenAfterFirst, 'cr-2', 'SUBMITTED')).toBe(true);
    expect(countUnreadRecords(records, seenAfterFirst)).toBe(1);

    // Other user still sees both as unread
    expect(countUnreadRecords(records, readSeenKeys('user-b'))).toBe(2);

    // Status change (e.g., acknowledged -> REVIEWED) marks it unread again until opened
    expect(isRecordUnread(seenAfterFirst, 'cr-1', 'REVIEWED')).toBe(true);
    expect(buildSeenSnapshotKey('cr-1', 'REVIEWED')).toBe('cr-1:REVIEWED');
  });
});

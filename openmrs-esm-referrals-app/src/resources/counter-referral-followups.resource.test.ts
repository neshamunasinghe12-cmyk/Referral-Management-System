import { describe, expect, it, vi } from 'vitest';

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
}));

import {
  type CounterReferralFollowUpRecord,
  filterFollowUps,
  getFollowUpCode,
  getFollowUpCounterReferralCode,
  getFollowUpDepartment,
  getFollowUpPriorityLabel,
  getFollowUpPriorityTagProps,
  getFollowUpStatusDisplay,
  partitionFollowUps,
} from './counter-referral-followups.resource';

const sampleSentFollowUp: CounterReferralFollowUpRecord = {
  uuid: 'fu-1',
  followUpNumber: 'FU-2026-0001',
  counterReferral: { uuid: 'cr-1' },
  counterReferralSummary: {
    uuid: 'cr-1',
    counterReferralNumber: 'CR-2026-0002',
    sendingLocationName: 'Cardiology',
    receivingLocationName: 'Outpatient Clinic',
  },
  patientSummary: {
    uuid: 'pat-1',
    name: 'Nimal Perera',
    identifier: '10001X',
  },
  sendingLocation: { uuid: 'loc-opd', display: 'Outpatient Clinic' },
  receivingLocation: { uuid: 'loc-cardio', display: 'Cardiology' },
  followUpNotes: 'Please arrange repeat ECG in 2 weeks',
  status: 'REQUESTED',
  dateSent: '2026-12-17T09:00:00.000Z',
  creator: { uuid: 'user-opd', display: 'doctor' },
};

const sampleReceivedFollowUp: CounterReferralFollowUpRecord = {
  uuid: 'fu-2',
  followUpNumber: 'FU-2026-0002',
  counterReferral: { uuid: 'cr-2' },
  counterReferralSummary: {
    uuid: 'cr-2',
    counterReferralNumber: 'CR-2026-0003',
    sendingLocationName: 'Outpatient Clinic',
    receivingLocationName: 'Dermatology',
  },
  patientSummary: {
    uuid: 'pat-2',
    name: 'Kamala Silva',
    identifier: '10002Y',
  },
  sendingLocation: { uuid: 'loc-derm', display: 'Dermatology' },
  receivingLocation: { uuid: 'loc-opd', display: 'Outpatient Clinic' },
  followUpNotes: 'Review biopsy result',
  status: 'COMPLETED',
  dateSent: '2026-12-17T10:00:00.000Z',
  creator: { uuid: 'user-derm', display: 'specialist' },
};

describe('counter-referral-followups.resource', () => {
  it('partitions sent (outgoing) and received (incoming) follow-up records', () => {
    const { sent, received } = partitionFollowUps([sampleSentFollowUp, sampleReceivedFollowUp], {
      currentUserUuid: 'user-opd',
      sessionLocationUuid: 'loc-opd',
    });

    expect(sent).toHaveLength(1);
    expect(sent[0].uuid).toBe('fu-1');
    expect(received).toHaveLength(1);
    expect(received[0].uuid).toBe('fu-2');
  });

  it('filters follow-up records and derives codes, departments, and status labels', () => {
    const noopT = (_k: string, fallback: string) => fallback;
    expect(getFollowUpCode(sampleSentFollowUp)).toBe('FU-2026-0001');
    expect(getFollowUpCounterReferralCode(sampleSentFollowUp)).toBe('CR-2026-0002');
    expect(getFollowUpDepartment(sampleSentFollowUp, false)).toBe('Cardiology');
    expect(getFollowUpDepartment(sampleReceivedFollowUp, true)).toBe('Dermatology');
    expect(getFollowUpStatusDisplay('REQUESTED', false, noopT).label).toBe('Pending Response');
    expect(getFollowUpStatusDisplay('REQUESTED', true, noopT).label).toBe('Awaiting response');
    expect(getFollowUpStatusDisplay('COMPLETED', true, noopT).label).toBe('Completed');

    expect(filterFollowUps([sampleSentFollowUp, sampleReceivedFollowUp], { searchQuery: 'FU-2026-0001' }, false)).toHaveLength(1);
    expect(filterFollowUps([sampleSentFollowUp, sampleReceivedFollowUp], { status: 'COMPLETED' }, true)).toHaveLength(1);
    expect(filterFollowUps([sampleSentFollowUp], { department: 'Cardiology' }, false)).toHaveLength(1);
    expect(filterFollowUps([sampleSentFollowUp, { ...sampleReceivedFollowUp, priority: 'STAT' }], { priority: 'STAT' }, true)).toHaveLength(1);
    expect(filterFollowUps([sampleSentFollowUp, { ...sampleReceivedFollowUp, priority: 'URGENT' }], { priority: 'ROUTINE' }, false)).toHaveLength(1);

    expect(getFollowUpPriorityLabel('ROUTINE', noopT)).toBe('Routine');
    expect(getFollowUpPriorityLabel('URGENT', noopT)).toBe('Urgent');
    expect(getFollowUpPriorityLabel('STAT', noopT)).toBe('Urgent (STAT)');
    expect(getFollowUpPriorityTagProps('STAT', noopT).type).toBe('red');
    expect(getFollowUpPriorityTagProps('URGENT', noopT).type).toBe('magenta');
  });
});

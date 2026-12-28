import { describe, expect, it, vi } from 'vitest';

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
}));

import {
  computeCounterReferralMetrics,
  type CounterReferralRecord,
  extractPatientDisplayName,
  extractPatientIdentifier,
  filterCounterReferrals,
  formatCounterReferralCount,
  formatCounterReferralDateTime,
  formatPatientGender,
  getAcknowledgementNextStepLabel,
  getCounterReferralCode,
  getCounterReferralStatusDisplay,
  getPersonInitials,
  getReferralOutcomeLabel,
  getSendingClinicianName,
  hasAcknowledgementData,
  indexCounterReferralsByOrderUuid,
  isCounterReferralFollowUpNeeded,
  partitionCounterReferrals,
} from './counter-referrals.resource';

const sampleSent: CounterReferralRecord = {
  uuid: 'cr-1',
  referralOrder: { uuid: 'ord-1' },
  referralOrderSummary: {
    uuid: 'ord-1',
    orderNumber: 'REF-2026-032',
    referredToLocationName: 'Cardiology',
  },
  patientSummary: {
    uuid: 'pat-1',
    name: 'Nimal Perera',
    identifier: '10001X',
  },
  sendingLocation: { uuid: 'loc-cardio', display: 'Cardiology' },
  receivingLocation: { uuid: 'loc-opd', display: 'Outpatient Clinic' },
  direction: 'SENT',
  clinicalFindings: 'ECG normal sinus rhythm',
  followUpRecommendations: 'Continue current therapy and review in 3 months',
  status: 'SUBMITTED',
  dateSent: '2026-10-22T09:00:00.000Z',
  creator: { uuid: 'user-1', display: 'admin' },
};

const sampleReceived: CounterReferralRecord = {
  uuid: 'cr-2',
  referralOrder: { uuid: 'ord-2' },
  referralOrderSummary: {
    uuid: 'ord-2',
    orderNumber: 'ORD-45',
    referredToLocationName: 'Dermatology',
  },
  patientSummary: {
    uuid: 'pat-2',
    name: 'Kamala Silva',
  },
  sendingLocation: { uuid: 'loc-derm', display: 'Dermatology' },
  receivingLocation: { uuid: 'loc-opd', display: 'Outpatient Clinic' },
  direction: 'RECEIVED',
  clinicalFindings: 'Resolved contact dermatitis',
  followUpRecommendations: 'Apply emollient twice daily',
  status: 'NEEDS_REVIEW',
  dateSent: '2026-10-23T10:00:00.000Z',
  creator: { uuid: 'user-2', display: 'specialist' },
};

describe('counter-referrals.resource', () => {
  it('partitions sent and received records and computes KPI metrics', () => {
    const { sent, received } = partitionCounterReferrals([sampleSent, sampleReceived], {
      currentUserUuid: 'user-1',
      sessionLocationUuid: 'loc-opd',
    });

    expect(sent).toHaveLength(1);
    expect(sent[0].uuid).toBe('cr-1');
    expect(received).toHaveLength(1);
    expect(received[0].uuid).toBe('cr-2');

    const metrics = computeCounterReferralMetrics([sampleSent, sampleReceived], {
      currentUserUuid: 'user-1',
      sessionLocationUuid: 'loc-opd',
    });
    expect(metrics).toEqual({
      total: 2,
      sent: 1,
      received: 1,
      needsReview: 1,
    });
  });

  it('filters records by search query, status, and department', () => {
    const records = [sampleSent, sampleReceived];

    expect(filterCounterReferrals(records, { searchQuery: 'nimal' })).toHaveLength(1);
    expect(filterCounterReferrals(records, { searchQuery: 'REF-2026-032' })).toHaveLength(1);
    expect(filterCounterReferrals(records, { status: 'NEEDS_REVIEW' })).toHaveLength(1);
    expect(filterCounterReferrals(records, { department: 'Cardiology' })).toHaveLength(1);
    expect(filterCounterReferrals(records, { department: 'Cardiology', status: 'REVIEWED' })).toHaveLength(0);
  });

  it('formats single-digit positive counts with a leading zero', () => {
    expect(formatCounterReferralCount(0)).toBe('0');
    expect(formatCounterReferralCount(1)).toBe('01');
    expect(formatCounterReferralCount(2)).toBe('02');
    expect(formatCounterReferralCount(12)).toBe('12');
  });

  it('extracts patient name, identifier, and referral outcome labels', () => {
    expect(extractPatientIdentifier('PT-10245 - Nimal Perera')).toBe('PT-10245');
    expect(extractPatientDisplayName('PT-10245 - Nimal Perera')).toBe('Nimal Perera');
    expect(getReferralOutcomeLabel('TREATMENT_COMPLETED')).toBe('Treatment completed, discharged');
    expect(getReferralOutcomeLabel('FOLLOW_UP_REQUIRED')).toBe('Treatment completed, review needed');
    expect(getReferralOutcomeLabel('ONGOING_CARE_REQUIRED')).toBe('Ongoing treatment at receiving service');
    expect(getReferralOutcomeLabel('REFERRED_TO_ANOTHER_SERVICE')).toBe('Referred to another service');
  });

  it('derives counter-referral code and formats patient gender', () => {
    expect(
      getCounterReferralCode({
        ...sampleSent,
        counterReferralNumber: 'CR-2026-0184',
      }),
    ).toBe('CR-2026-0184');
    expect(getCounterReferralCode(sampleSent)).toBe('CR-CR-1');
    expect(formatPatientGender('M')).toBe('Male');
    expect(formatPatientGender('F')).toBe('Female');
    expect(formatPatientGender('O')).toBe('Other');
    expect(formatPatientGender('U')).toBe('U');
    expect(formatPatientGender(null)).toBe('Not provided');
  });

  it('derives clinician initials, sending clinician name, next step labels, and formatted date-times', () => {
    expect(getPersonInitials('Dr. K. Fernando')).toBe('KF');
    expect(getPersonInitials('Saman')).toBe('SA');
    expect(getSendingClinicianName({ ...sampleReceived, sendingProviderName: 'Dr. K. Fernando' })).toBe(
      'Dr. K. Fernando',
    );
    expect(getAcknowledgementNextStepLabel('SCHEDULE_FOLLOW_UP')).toBe('Schedule patient follow-up');
    expect(formatCounterReferralDateTime('2026-10-22T10:30:00.000Z')).toMatch(/Oct 2026 · /);
  });

  it('distinguishes Pending Acknowledgement, Reviewed (without ack), and Acknowledged statuses', () => {
    const noopT = (_k: string, fallback: string) => fallback;
    expect(getCounterReferralStatusDisplay(sampleSent, false, noopT).label).toBe('Pending Acknowledgement');
    expect(getCounterReferralStatusDisplay(sampleSent, true, noopT).label).toBe('Awaiting acknowledgement');

    const reviewedWithoutAck: CounterReferralRecord = { ...sampleSent, status: 'REVIEWED', followUpRequired: true };
    expect(hasAcknowledgementData(reviewedWithoutAck)).toBe(false);
    expect(getCounterReferralStatusDisplay(reviewedWithoutAck, false, noopT).label).toBe('Reviewed');

    const acknowledgedViaFlag: CounterReferralRecord = {
      ...sampleSent,
      status: 'REVIEWED',
      acknowledged: true,
    };
    expect(hasAcknowledgementData(acknowledgedViaFlag)).toBe(true);
    expect(getCounterReferralStatusDisplay(acknowledgedViaFlag, false, noopT).label).toBe('Acknowledged');

    const acknowledgedRecord: CounterReferralRecord = {
      ...sampleSent,
      status: 'REVIEWED',
      followUpRequired: false,
      reviewNotes: 'Reviewed and scheduled',
    };
    expect(hasAcknowledgementData(acknowledgedRecord)).toBe(true);
    expect(getCounterReferralStatusDisplay(acknowledgedRecord, false, noopT).label).toBe('Acknowledged');

    expect(isCounterReferralFollowUpNeeded({ ...sampleSent, followUpRequired: true })).toBe(true);
    expect(isCounterReferralFollowUpNeeded({ ...sampleSent, followUpRequired: false })).toBe(false);
    expect(
      isCounterReferralFollowUpNeeded({ ...sampleSent, followUpRequired: null, referralOutcome: 'FOLLOW_UP_REQUIRED' }),
    ).toBe(true);
    expect(
      isCounterReferralFollowUpNeeded({ ...sampleSent, followUpRequired: null, referralOutcome: 'TREATMENT_COMPLETED' }),
    ).toBe(false);

    const indexed = indexCounterReferralsByOrderUuid([
      sampleSent,
      { ...sampleReceived, voided: true },
      { ...sampleSent, uuid: 'cr-dup', referralOrder: { uuid: 'ord-1' } },
    ]);
    expect(indexed.size).toBe(1);
    expect(indexed.get('ord-1')?.uuid).toBe(sampleSent.uuid);
  });
});

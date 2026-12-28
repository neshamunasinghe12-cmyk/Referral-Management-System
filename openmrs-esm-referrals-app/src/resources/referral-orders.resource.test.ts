import { describe, expect, it, vi } from 'vitest';

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
  toOmrsIsoString: (date: Date) => date.toISOString(),
}));

vi.mock('@openmrs/esm-patient-common-lib', () => ({
  careSettingUuid: '6f0c9a92-6f24-11e3-af88-005056821db0',
}));

import { REFERRAL_ORDER_TYPE_UUID } from './referral-order-post-data';
import {
  buildReferralOrdersUrl,
  buildReferralOrderUrl,
  buildReviewerComment,
  computeIncomingReferralMetrics,
  computeReferralMetrics,
  getIncomingReferralStatusKey,
  getReferralInitials,
  getReferralPatientIdentifier,
  getReferralPatientName,
  getReferralStatusKey,
  parseReviewerComment,
  type ReferralOrderSummary,
} from './referral-orders.resource';

describe('referral-orders.resource', () => {
  it('builds the referral orders REST URL with referral order type UUID', () => {
    const url = buildReferralOrdersUrl(50);
    expect(url).toContain('/ws/rest/v1/order?');
    expect(url).toContain(`orderTypes=${REFERRAL_ORDER_TYPE_UUID}`);
    expect(url).toContain('excludeDiscontinueOrders=true');
    expect(url).toContain('limit=50');
    expect(buildReferralOrdersUrl(200)).toContain('limit=100');
    expect(buildReferralOrderUrl('order-123')).toContain('/ws/rest/v1/order/order-123?');
  });

  it('computes dashboard summary metrics accurately', () => {
    const orders: Array<ReferralOrderSummary> = [
      { uuid: '1', urgency: 'STAT', fulfillerStatus: null },
      { uuid: '2', urgency: 'ROUTINE', fulfillerStatus: 'RECEIVED' },
      { uuid: '3', urgency: 'ROUTINE', fulfillerStatus: 'IN_PROGRESS' },
      { uuid: '4', urgency: 'STAT', fulfillerStatus: 'COMPLETED' },
      { uuid: '5', urgency: 'ROUTINE', fulfillerStatus: 'DECLINED' },
    ];

    expect(computeReferralMetrics(orders)).toEqual({
      total: 5,
      pending: 2,
      inProgress: 1,
      completed: 1,
      urgent: 2,
    });

    expect(computeIncomingReferralMetrics(orders)).toEqual({
      awaitingReview: 1,
      accepted: 1,
      inProgress: 1,
      completed: 1,
      rejected: 1,
    });
  });

  it('formats patient name, identifier, initials, and status keys safely', () => {
    const order: ReferralOrderSummary = {
      uuid: '12345678-abcd',
      patient: { uuid: 'p1', display: 'PT-10341 - Kasun Fernando', person: { display: 'Kasun Fernando' } },
    };
    expect(getReferralPatientName(order)).toBe('Kasun Fernando');
    expect(getReferralPatientIdentifier(order)).toBe('PT-10341');
    expect(getReferralInitials('Kasun Fernando')).toBe('KF');
    expect(getReferralStatusKey(null)).toBe('pending');
    expect(getReferralStatusKey('IN_PROGRESS')).toBe('inProgress');
    expect(getReferralStatusKey('COMPLETED')).toBe('completed');
    expect(getIncomingReferralStatusKey(null)).toBe('pendingReview');
    expect(getIncomingReferralStatusKey('RECEIVED')).toBe('accepted');
    expect(getIncomingReferralStatusKey('DECLINED')).toBe('rejected');
  });

  it('serializes and parses assigned clinician with reviewer notes', () => {
    const raw = buildReviewerComment('Ready for cardiology clinic.', 'Dr. Silva');
    expect(raw).toBe('[Assigned Clinician: Dr. Silva]\nReady for cardiology clinic.');
    expect(parseReviewerComment(raw)).toEqual({
      assignedClinicianName: 'Dr. Silva',
      notes: 'Ready for cardiology clinic.',
    });
    expect(parseReviewerComment('Plain rejection note')).toEqual({
      assignedClinicianName: null,
      notes: 'Plain rejection note',
    });
  });
});

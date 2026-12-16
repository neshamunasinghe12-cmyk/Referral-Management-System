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
  computeReferralMetrics,
  getReferralPatientName,
  getReferralStatusKey,
  type ReferralOrderSummary,
} from './referral-orders.resource';

describe('referral-orders.resource', () => {
  it('builds the referral orders REST URL with referral order type UUID', () => {
    const url = buildReferralOrdersUrl(50);
    expect(url).toContain('/ws/rest/v1/order?');
    expect(url).toContain(`orderTypes=${REFERRAL_ORDER_TYPE_UUID}`);
    expect(url).toContain('excludeDiscontinueOrders=true');
    expect(url).toContain('limit=50');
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
  });

  it('formats patient name and status key safely', () => {
    expect(getReferralPatientName({ uuid: '1', patient: { uuid: 'p1', person: { display: 'Joshua Johnson' } } })).toBe(
      'Joshua Johnson',
    );
    expect(getReferralStatusKey(null)).toBe('pending');
    expect(getReferralStatusKey('IN_PROGRESS')).toBe('inProgress');
    expect(getReferralStatusKey('COMPLETED')).toBe('completed');
  });
});

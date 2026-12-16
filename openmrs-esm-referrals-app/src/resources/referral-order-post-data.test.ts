import { describe, expect, it, vi } from 'vitest';

vi.mock('@openmrs/esm-framework', () => ({
  toOmrsIsoString: (date: Date) => date.toISOString(),
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
}));

vi.mock('@openmrs/esm-patient-common-lib', () => ({
  careSettingUuid: '6f0c9a92-6f24-11e3-af88-005056821db0',
}));

import {
  buildReferralBasketItemFromOrder,
  prepReferralOrderPostData,
  REFERRAL_CONCEPT_UUID,
  REFERRAL_ORDER_TYPE,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
  type ReferralOrderWithTarget,
} from './referral-order-post-data';
import { filterDepartmentLocations, type ReferralLocation } from './referral-providers.resource';

describe('prepReferralOrderPostData', () => {
  it('builds a NEW referralorder payload with referredToProvider and referredToLocation', () => {
    const item: ReferralOrderBasketItem = {
      action: 'NEW',
      type: REFERRAL_ORDER_TYPE,
      display: 'Cardiology Referral',
      concept: { uuid: REFERRAL_ORDER_TYPE_UUID, display: 'Cardiology Referral' },
      urgency: 'ROUTINE',
      instructions: 'Evaluate chest pain',
      orderReasonNonCoded: 'Suspected angina',
      destinationDepartmentUuid: 'loc-cardio-1',
      destinationDepartmentName: 'Cardiology',
      destinationProviderUuid: 'prov-doc-1',
      destinationProviderName: 'Dr. Silva',
      visit: null,
    };

    const payload = prepReferralOrderPostData(item, 'pat-1', 'enc-1', 'ord-prov-1') as Record<string, unknown>;

    expect(payload.action).toBe('NEW');
    expect(payload.type).toBe(REFERRAL_ORDER_TYPE);
    expect(payload.orderType).toBe(REFERRAL_ORDER_TYPE_UUID);
    expect(payload.concept).toBe(REFERRAL_CONCEPT_UUID);
    expect(payload.patient).toBe('pat-1');
    expect(payload.encounter).toBe('enc-1');
    expect(payload.orderer).toBe('ord-prov-1');
    expect(payload.referredToLocation).toBe('loc-cardio-1');
    expect(payload.referredToProvider).toBe('prov-doc-1');
    expect(payload.orderReasonNonCoded).toBe('Suspected angina');
    expect(payload.instructions).toBe('Evaluate chest pain');
    expect(payload.commentToFulfiller).toBeUndefined();
  });

  it('builds a REVISE payload preserving previousOrder and target fields', () => {
    const item: ReferralOrderBasketItem = {
      action: 'REVISE',
      previousOrder: 'prev-order-1',
      display: 'OPD Referral',
      concept: { uuid: REFERRAL_CONCEPT_UUID, display: 'OPD Referral' },
      urgency: 'STAT',
      orderReasonNonCoded: 'Urgent follow-up',
      destinationDepartmentUuid: 'loc-opd-1',
      destinationProviderUuid: null,
      visit: null,
    };

    const payload = prepReferralOrderPostData(item, 'pat-1', 'enc-1', 'ord-prov-1') as Record<string, unknown>;

    expect(payload.action).toBe('REVISE');
    expect(payload.previousOrder).toBe('prev-order-1');
    expect(payload.referredToLocation).toBe('loc-opd-1');
    expect(payload.referredToProvider).toBeUndefined();
  });

  it('maps referredToProvider and referredToLocation back into a basket item', () => {
    const order = {
      uuid: 'ord-1',
      display: 'Referral: Cardiology',
      action: 'NEW',
      urgency: 'ROUTINE',
      instructions: 'Check ECG',
      orderReasonNonCoded: 'Palpitations',
      concept: { uuid: REFERRAL_CONCEPT_UUID, display: 'Referrals ordered' },
      referredToLocation: { uuid: 'loc-1', display: 'Cardiology' },
      referredToProvider: { uuid: 'prov-1', display: 'Dr. Perera' },
    } as unknown as ReferralOrderWithTarget;

    const basketItem = buildReferralBasketItemFromOrder(order, 'REVISE');

    expect(basketItem.action).toBe('REVISE');
    expect(basketItem.previousOrder).toBe('ord-1');
    expect(basketItem.destinationDepartmentUuid).toBe('loc-1');
    expect(basketItem.destinationDepartmentName).toBe('Cardiology');
    expect(basketItem.destinationProviderUuid).toBe('prov-1');
    expect(basketItem.destinationProviderName).toBe('Dr. Perera');
  });
});

describe('filterDepartmentLocations', () => {
  it('excludes parent facility containers and non-clinical stores', () => {
    const raw: Array<ReferralLocation> = [
      { uuid: 'root-1', name: 'General Hospital', display: 'General Hospital' },
      { uuid: 'loc-1', name: 'Outpatient Clinic', display: 'Outpatient Clinic', parentLocation: { uuid: 'root-1' } },
      { uuid: 'loc-2', name: 'Main Pharmacy', display: 'Main Pharmacy', parentLocation: { uuid: 'root-1' } },
      { uuid: 'loc-3', name: 'Cardiology', display: 'Cardiology', parentLocation: { uuid: 'root-1' } },
    ];

    const filtered = filterDepartmentLocations(raw);
    expect(filtered.map((l) => l.name)).toEqual(['Cardiology', 'Outpatient Clinic']);
  });
});

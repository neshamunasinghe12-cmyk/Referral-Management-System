import { describe, expect, it, vi } from 'vitest';

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
}));

vi.mock('@openmrs/esm-patient-common-lib', () => ({
  careSettingUuid: '6f0c9a92-6f24-11e3-af88-005056821db0',
}));

import {
  createReferralOrderFromTemplate,
  getAvailableReferralTemplates,
  getStandardReferralTemplates,
  type ReferralTemplate,
} from './referral-templates.resource';

describe('getStandardReferralTemplates', () => {
  it('aligns standard templates to actual hospital locations', () => {
    const locations = [
      { uuid: 'loc-opd', name: 'Outpatient Clinic', display: 'Outpatient Clinic' },
      { uuid: 'loc-card', name: 'Cardiology Clinic', display: 'Cardiology Clinic' },
      { uuid: 'loc-dental', name: 'Dental Clinic', display: 'Dental Clinic' },
    ];

    const result = getStandardReferralTemplates(locations);

    expect(result.map((t) => t.id)).toEqual(['blank-referral', 'cardiology-consult', 'location-loc-dental']);
    expect(result[0].defaultDepartmentUuid).toBe('loc-opd');
    expect(result[1].defaultDepartmentUuid).toBe('loc-card');
    expect(result[2].name).toBe('Dental Clinic Referral');
  });
});

describe('getAvailableReferralTemplates', () => {
  const custom: Array<ReferralTemplate> = [
    {
      id: 'cust-1',
      name: 'Rapid OPD Follow-Up',
      description: 'Quick follow-up',
      specialty: 'Outpatient',
      isCustom: true,
      defaultUrgency: 'STAT',
      defaultDepartmentName: 'Outpatient Clinic',
    },
  ];

  it('filters by category and search query', () => {
    const locations = [{ uuid: 'loc-opd', name: 'Outpatient Clinic', display: 'Outpatient Clinic' }];
    expect(getAvailableReferralTemplates('', 'custom', locations, custom)).toHaveLength(1);
    expect(getAvailableReferralTemplates('', 'standard', locations, custom)).toHaveLength(1);
    expect(getAvailableReferralTemplates('rapid', 'all', locations, custom)).toHaveLength(1);
  });
});

describe('createReferralOrderFromTemplate', () => {
  it('marks quick-added template items as incomplete', () => {
    const item = createReferralOrderFromTemplate({
      id: 't1',
      name: 'Dental Clinic Referral',
      description: '',
      specialty: 'Dental',
      isCustom: false,
      defaultUrgency: 'STAT',
      defaultDepartmentName: 'Dental Clinic',
      defaultDepartmentUuid: 'loc-dental',
    });

    expect(item.isOrderIncomplete).toBe(true);
    expect(item.destinationDepartmentUuid).toBe('loc-dental');
    expect(item.urgency).toBe('STAT');
  });
});

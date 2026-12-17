import { useMemo } from 'react';
import useSWR, { mutate } from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import { type OrderBasketItem, type OrderUrgency } from '@openmrs/esm-patient-common-lib';
import { getLocationLabel, type ReferralLocation } from './referral-providers.resource';
import {
  REFERRAL_ORDER_TYPE,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
} from './referral-order-post-data';

export interface ReferralTemplate {
  id: string;
  name: string;
  description: string;
  specialty: string;
  isCustom: boolean;
  defaultUrgency: OrderUrgency;
  defaultDepartmentName?: string;
  defaultDepartmentUuid?: string;
  defaultProviderUuid?: string;
  defaultProviderName?: string;
  defaultClinicalReason?: string;
  clinicalNotesTemplate?: string;
  conceptUuid?: string;
}

export const HOSPITAL_STANDARD_TEMPLATES: Array<ReferralTemplate> = [
  {
    id: 'blank-referral',
    name: 'Blank Referral',
    description: 'Start with a completely empty referral form',
    specialty: 'General',
    isCustom: false,
    defaultUrgency: 'ROUTINE',
    defaultDepartmentName: 'General Outpatient Department (OPD)',
    clinicalNotesTemplate: '',
  },
  {
    id: 'cardiology-consult',
    name: 'Cardiology Specialist Consultation',
    description: 'Adult heart and vascular evaluation, murmur and ECG assessment',
    specialty: 'Cardiology',
    isCustom: false,
    defaultUrgency: 'ROUTINE',
    defaultDepartmentName: 'Cardiology Clinic',
    clinicalNotesTemplate: '',
  },
  {
    id: 'neurology-assess',
    name: 'Neurology & Stroke Assessment',
    description: 'Neurological deficit, persistent headache, or seizure evaluation',
    specialty: 'Neurology',
    isCustom: false,
    defaultUrgency: 'ROUTINE',
    defaultDepartmentName: 'Neurology OPD',
    clinicalNotesTemplate: '',
  },
  {
    id: 'surgery-consult',
    name: 'General Surgery Consultation',
    description: 'Surgical evaluation for abdominal pain, hernia, or soft tissue masses',
    specialty: 'General Surgery',
    isCustom: false,
    defaultUrgency: 'ROUTINE',
    defaultDepartmentName: 'General Surgery Clinic',
    clinicalNotesTemplate: '',
  },
  {
    id: 'physio-rehab',
    name: 'Physiotherapy & Rehabilitation',
    description: 'Physical therapy for mobility deficits, post-injury recovery',
    specialty: 'Physiotherapy',
    isCustom: false,
    defaultUrgency: 'ROUTINE',
    defaultDepartmentName: 'Physiotherapy & Rehab',
    clinicalNotesTemplate: '',
  },
];

const REFERRAL_TEMPLATES_BASE_URL = `${restBaseUrl}/referraltemplate`;
export const REFERRAL_TEMPLATES_ENDPOINT = `${REFERRAL_TEMPLATES_BASE_URL}?v=default`;

interface RestReferralTemplate {
  uuid: string;
  name: string;
  description?: string;
  specialty: string;
  defaultUrgency?: string;
  defaultDepartmentName?: string;
  defaultDepartmentUuid?: string;
  defaultProviderUuid?: string;
  defaultProviderName?: string;
  defaultClinicalReason?: string;
  clinicalNotesTemplate?: string;
  retired?: boolean;
}

interface ReferralTemplateResponse {
  results: Array<RestReferralTemplate>;
}

function mapRestReferralTemplate(item: RestReferralTemplate): ReferralTemplate {
  return {
    id: item.uuid,
    name: item.name,
    description: item.description || '',
    specialty: item.specialty,
    isCustom: true,
    defaultUrgency: (item.defaultUrgency as OrderUrgency) || 'ROUTINE',
    defaultDepartmentName: item.defaultDepartmentName,
    defaultDepartmentUuid: item.defaultDepartmentUuid,
    defaultProviderUuid: item.defaultProviderUuid,
    defaultProviderName: item.defaultProviderName,
    defaultClinicalReason: item.defaultClinicalReason || '',
    clinicalNotesTemplate: item.clinicalNotesTemplate || '',
  };
}

/**
 * Loads personal referral templates saved by the current authenticated clinician from the OpenMRS backend.
 */
export function useCustomReferralTemplates() {
  const { data, error, isLoading, mutate: mutateTemplates } = useSWR<{ data: ReferralTemplateResponse }>(
    REFERRAL_TEMPLATES_ENDPOINT,
    openmrsFetch,
  );

  const customTemplates = useMemo(
    () => (data?.data?.results ?? []).filter((t) => !t.retired).map(mapRestReferralTemplate),
    [data],
  );

  return {
    customTemplates,
    isLoading,
    error,
    mutate: mutateTemplates,
  };
}

/**
 * Persists a personal custom referral template to the OpenMRS database for the current clinician.
 */
export async function saveCustomReferralTemplate(
  template: Omit<ReferralTemplate, 'id' | 'isCustom'>,
): Promise<ReferralTemplate> {
  const response = await openmrsFetch<RestReferralTemplate>(REFERRAL_TEMPLATES_BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: template.name,
      description: template.description || '',
      specialty: template.specialty,
      defaultUrgency: template.defaultUrgency || 'ROUTINE',
      defaultDepartmentName: template.defaultDepartmentName || null,
      defaultDepartmentUuid: template.defaultDepartmentUuid || null,
      defaultProviderUuid: template.defaultProviderUuid || null,
      defaultProviderName: template.defaultProviderName || null,
      defaultClinicalReason: template.defaultClinicalReason || '',
      clinicalNotesTemplate: template.clinicalNotesTemplate || '',
    }),
  });

  await mutate(REFERRAL_TEMPLATES_ENDPOINT);
  return mapRestReferralTemplate(response.data);
}

/**
 * Retires/deletes a personal custom referral template from the OpenMRS database.
 */
export async function deleteCustomReferralTemplate(templateId: string): Promise<void> {
  await openmrsFetch(
    `${REFERRAL_TEMPLATES_BASE_URL}/${encodeURIComponent(templateId)}?reason=${encodeURIComponent('Deleted by clinician')}`,
    {
      method: 'DELETE',
    },
  );
  await mutate(REFERRAL_TEMPLATES_ENDPOINT);
}

/**
 * Returns standard referral templates aligned to actual hospital clinic locations.
 * Curated templates whose department does not exist in OpenMRS Locations are omitted,
 * and any additional clinic locations automatically receive a standard template card.
 */
export function getStandardReferralTemplates(locations?: Array<ReferralLocation>): Array<ReferralTemplate> {
  if (!locations || locations.length === 0) {
    return HOSPITAL_STANDARD_TEMPLATES;
  }

  const locationByNormalizedName = new Map<string, ReferralLocation>();
  for (const loc of locations) {
    const label = getLocationLabel(loc)?.trim();
    if (label) {
      locationByNormalizedName.set(label.toLowerCase(), loc);
    }
  }

  const defaultBlankLocation =
    locationByNormalizedName.get('outpatient clinic') ||
    locationByNormalizedName.get('general outpatient department (opd)') ||
    locations[0];

  const matchedLocationUuids = new Set<string>();
  const resolvedTemplates: Array<ReferralTemplate> = [];

  for (const template of HOSPITAL_STANDARD_TEMPLATES) {
    if (template.id === 'blank-referral') {
      if (defaultBlankLocation) {
        matchedLocationUuids.add(defaultBlankLocation.uuid);
      }
      resolvedTemplates.push({
        ...template,
        defaultDepartmentName: defaultBlankLocation ? getLocationLabel(defaultBlankLocation) : template.defaultDepartmentName,
        defaultDepartmentUuid: defaultBlankLocation?.uuid,
      });
      continue;
    }

    const desiredName = template.defaultDepartmentName?.trim().toLowerCase();
    const matchedLocation = desiredName ? locationByNormalizedName.get(desiredName) : undefined;
    if (matchedLocation) {
      matchedLocationUuids.add(matchedLocation.uuid);
      resolvedTemplates.push({
        ...template,
        defaultDepartmentName: getLocationLabel(matchedLocation),
        defaultDepartmentUuid: matchedLocation.uuid,
      });
    }
  }

  for (const loc of locations) {
    if (matchedLocationUuids.has(loc.uuid)) {
      continue;
    }
    const label = getLocationLabel(loc);
    resolvedTemplates.push({
      id: `location-${loc.uuid}`,
      name: `${label} Referral`,
      description: `Refer patient to ${label} for specialist consultation`,
      specialty: label,
      isCustom: false,
      defaultUrgency: 'ROUTINE',
      defaultDepartmentName: label,
      defaultDepartmentUuid: loc.uuid,
      clinicalNotesTemplate: '',
    });
  }

  return resolvedTemplates;
}

/**
 * Fetch all available templates (Hospital Standard + Doctor's Custom Templates),
 * with optional text search, category filtering, and live hospital location matching.
 */
export function getAvailableReferralTemplates(
  searchQuery: string = '',
  categoryFilter: 'all' | 'custom' | 'standard' = 'all',
  locations?: Array<ReferralLocation>,
  customTemplates: Array<ReferralTemplate> = [],
): Array<ReferralTemplate> {
  const standard = getStandardReferralTemplates(locations);
  let all: Array<ReferralTemplate> = [];

  if (categoryFilter === 'all') {
    all = [...customTemplates, ...standard];
  } else if (categoryFilter === 'custom') {
    all = [...customTemplates];
  } else if (categoryFilter === 'standard') {
    all = [...standard];
  }

  if (!searchQuery.trim()) {
    return all;
  }

  const query = searchQuery.trim().toLowerCase();
  return all.filter(
    (t) =>
      t.name.toLowerCase().includes(query) ||
      t.description.toLowerCase().includes(query) ||
      t.specialty.toLowerCase().includes(query) ||
      (t.defaultDepartmentName && t.defaultDepartmentName.toLowerCase().includes(query)),
  );
}

/**
 * Factory to create an incomplete OrderBasketItem from a template for 1-click "Add to basket"
 * (matching Drug/Test orders: pre-fills department/priority and requires clinical reason in form).
 */
export function createReferralOrderFromTemplate(
  template: ReferralTemplate,
  visit: OrderBasketItem['visit'] = null,
): ReferralOrderBasketItem {
  const display = template.defaultDepartmentName
    ? `${template.specialty} Referral - ${template.defaultDepartmentName}`
    : template.name;

  return {
    _basketId: `referral-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action: 'NEW',
    type: REFERRAL_ORDER_TYPE,
    urgency: template.defaultUrgency || 'ROUTINE',
    display,
    concept: {
      uuid: template.conceptUuid || REFERRAL_ORDER_TYPE_UUID,
      display,
    },
    instructions: template.isCustom ? template.clinicalNotesTemplate || '' : '',
    orderReasonNonCoded: template.isCustom ? template.defaultClinicalReason || '' : '',
    destinationDepartmentName: template.defaultDepartmentName,
    destinationDepartmentUuid: template.defaultDepartmentUuid,
    destinationProviderUuid: template.isCustom ? template.defaultProviderUuid || null : null,
    destinationProviderName: template.isCustom ? template.defaultProviderName || null : null,
    visit,
    isOrderIncomplete: true,
  };
}

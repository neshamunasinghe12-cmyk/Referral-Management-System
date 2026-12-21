import { useMemo } from 'react';
import useSWR from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';

export type CounterReferralStatus = 'SUBMITTED' | 'NEEDS_REVIEW' | 'REVIEWED';
export type CounterReferralDirection = 'SENT' | 'RECEIVED';
export type ReferralOutcomeOption =
  | 'TREATMENT_COMPLETED'
  | 'ONGOING_CARE_REQUIRED'
  | 'FOLLOW_UP_REQUIRED'
  | 'REFERRED_TO_ANOTHER_SERVICE';

export const FEEDBACK_REVIEW_CHECKLIST_ITEMS = [
  {
    id: 'clinicalFindings',
    labelKey: 'checklistClinicalFindings',
    defaultLabel: 'Clinical findings and assessment',
  },
  {
    id: 'treatmentRecommendations',
    labelKey: 'checklistTreatmentRecommendations',
    defaultLabel: 'Treatment and clinical recommendations',
  },
  {
    id: 'followUpPlan',
    labelKey: 'checklistFollowUpPlan',
    defaultLabel: 'Follow-up plan and next steps',
  },
] as const;

export const ACKNOWLEDGEMENT_NEXT_STEPS = [
  {
    value: 'SCHEDULE_FOLLOW_UP',
    labelKey: 'nextStepScheduleFollowUp',
    defaultLabel: 'Schedule patient follow-up',
  },
  {
    value: 'CONTINUE_CURRENT_PLAN',
    labelKey: 'nextStepContinuePlan',
    defaultLabel: 'Continue current management plan',
  },
  {
    value: 'ARRANGE_INVESTIGATIONS',
    labelKey: 'nextStepArrangeInvestigations',
    defaultLabel: 'Arrange recommended investigations',
  },
  {
    value: 'DISCUSS_WITH_PATIENT',
    labelKey: 'nextStepDiscussWithPatient',
    defaultLabel: 'Discuss specialist advice with patient',
  },
  {
    value: 'NO_FURTHER_ACTION',
    labelKey: 'nextStepNoFurtherAction',
    defaultLabel: 'No further follow-up required',
  },
] as const;

export const REFERRAL_OUTCOME_OPTIONS: Array<{
  value: ReferralOutcomeOption;
  labelKey: string;
  defaultLabel: string;
  descriptionKey: string;
  defaultDescription: string;
}> = [
  {
    value: 'TREATMENT_COMPLETED',
    labelKey: 'outcomeTreatmentCompleted',
    defaultLabel: 'Treatment completed, discharged',
    descriptionKey: 'outcomeTreatmentCompletedDesc',
    defaultDescription: 'Specialist treatment finished; patient discharged with no further visits needed.',
  },
  {
    value: 'FOLLOW_UP_REQUIRED',
    labelKey: 'outcomeFollowUpRequired',
    defaultLabel: 'Treatment completed, review needed',
    descriptionKey: 'outcomeFollowUpRequiredDesc',
    defaultDescription: 'Treatment finished, but a review is needed — enter Recommended Follow-up.',
  },
  {
    value: 'ONGOING_CARE_REQUIRED',
    labelKey: 'outcomeOngoingCareRequired',
    defaultLabel: 'Ongoing treatment at receiving service',
    descriptionKey: 'outcomeOngoingCareRequiredDesc',
    defaultDescription: 'Patient will continue receiving treatment at our specialist service.',
  },
  {
    value: 'REFERRED_TO_ANOTHER_SERVICE',
    labelKey: 'outcomeReferredToAnotherService',
    defaultLabel: 'Referred to another service',
    descriptionKey: 'outcomeReferredToAnotherServiceDesc',
    defaultDescription: 'Patient referred onward to another service — select Suggested Follow-up Service.',
  },
];

export interface CounterReferralOrderSummary {
  uuid: string;
  orderNumber?: string;
  urgency?: string;
  orderReasonNonCoded?: string | null;
  instructions?: string | null;
  dateActivated?: string | null;
  ordererName?: string | null;
  encounterLocationUuid?: string | null;
  encounterLocationName?: string | null;
  referredToLocationUuid?: string | null;
  referredToLocationName?: string | null;
  referredToProviderName?: string | null;
}

export interface CounterReferralPatientSummary {
  uuid: string;
  name?: string;
  identifier?: string | null;
  gender?: string | null;
  birthdate?: string | null;
}

export interface CounterReferralRecord {
  uuid: string;
  display?: string;
  counterReferralNumber?: string | null;
  referralOrder?: { uuid: string; display?: string } | null;
  referralOrderSummary?: CounterReferralOrderSummary | null;
  patient?: { uuid: string; display?: string } | null;
  patientSummary?: CounterReferralPatientSummary | null;
  sendingProvider?: { uuid: string; display?: string } | null;
  sendingProviderName?: string | null;
  receivingProvider?: { uuid: string; display?: string } | null;
  sendingLocation?: { uuid: string; display?: string } | null;
  receivingLocation?: { uuid: string; display?: string } | null;
  direction?: CounterReferralDirection;
  clinicalFindings: string;
  investigationsResults?: string | null;
  finalDiagnosis?: string | null;
  treatmentProvided?: string | null;
  followUpRecommendations: string;
  medicationsSummary?: string | null;
  suggestedFollowUpService?: string | null;
  recommendedFollowUpPeriod?: string | null;
  referralOutcome?: ReferralOutcomeOption | string | null;
  status: CounterReferralStatus;
  acknowledged?: boolean | null;
  reviewNotes?: string | null;
  reviewedChecklist?: string | null;
  acknowledgementNextStep?: string | null;
  followUpRequired?: boolean | null;
  reviewedBy?: { uuid: string; display?: string } | null;
  reviewedByName?: string | null;
  dateReviewed?: string | null;
  dateSent: string;
  creator?: { uuid: string; display?: string } | null;
  voided?: boolean;
}

export interface CreateCounterReferralPayload {
  referralOrder?: string;
  patient?: string;
  sendingLocation?: string;
  receivingLocation?: string;
  direction: CounterReferralDirection;
  clinicalFindings: string;
  investigationsResults?: string;
  finalDiagnosis?: string;
  treatmentProvided?: string;
  followUpRecommendations: string;
  medicationsSummary?: string;
  suggestedFollowUpService?: string;
  recommendedFollowUpPeriod?: string;
  referralOutcome?: ReferralOutcomeOption;
  followUpRequired?: boolean;
  status: CounterReferralStatus;
}

export interface SearchablePatient {
  uuid: string;
  display: string;
  name: string;
  identifier: string;
}

interface PatientSearchResponse {
  results: Array<{
    uuid: string;
    display?: string;
    identifiers?: Array<{ identifier?: string; preferred?: boolean }>;
    person?: { display?: string };
  }>;
}

export interface UpdateCounterReferralPayload {
  status?: CounterReferralStatus;
  acknowledged?: boolean;
  reviewNotes?: string;
  reviewedChecklist?: string;
  acknowledgementNextStep?: string;
  followUpRequired?: boolean;
  clinicalFindings?: string;
  investigationsResults?: string;
  finalDiagnosis?: string;
  treatmentProvided?: string;
  followUpRecommendations?: string;
  medicationsSummary?: string;
  suggestedFollowUpService?: string;
  recommendedFollowUpPeriod?: string;
  referralOutcome?: ReferralOutcomeOption;
}

interface CounterReferralsResponse {
  results: Array<CounterReferralRecord>;
}

export interface CounterReferralSessionContext {
  currentUserUuid?: string | null;
  currentProviderUuid?: string | null;
  sessionLocationUuid?: string | null;
}

export interface CounterReferralFilterCriteria {
  searchQuery?: string;
  status?: string;
  department?: string;
}

export function buildCounterReferralsUrl(limit = 100): string {
  const params = new URLSearchParams({
    v: 'default',
    limit: String(limit),
  });
  return `${restBaseUrl}/counterreferral?${params.toString()}`;
}

export function useCounterReferrals(limit = 100) {
  const url = buildCounterReferralsUrl(limit);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: CounterReferralsResponse }>(url, openmrsFetch);

  const counterReferrals = useMemo(
    () => (data?.data?.results ?? []).filter((item) => !item.voided),
    [data],
  );

  return {
    counterReferrals,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export function useCounterReferral(uuid?: string) {
  const url = uuid ? `${restBaseUrl}/counterreferral/${encodeURIComponent(uuid)}?v=default` : null;
  const { data, error, isLoading, mutate } = useSWR<{ data: CounterReferralRecord }>(url, openmrsFetch);
  return {
    record: data?.data ?? null,
    error,
    isLoading,
    mutate,
  };
}

export function usePatientSearch(query: string) {
  const trimmed = query.trim();
  const url =
    trimmed.length >= 2
      ? `${restBaseUrl}/patient?q=${encodeURIComponent(trimmed)}&v=custom:(uuid,display,identifiers:(identifier,preferred),person:(display))&limit=20`
      : null;
  const { data, error, isLoading } = useSWR<{ data: PatientSearchResponse }>(url, openmrsFetch);

  const patients = useMemo<Array<SearchablePatient>>(() => {
    return (data?.data?.results ?? []).map((item) => {
      const preferredIdentifier =
        item.identifiers?.find((ident) => ident.preferred)?.identifier ||
        item.identifiers?.[0]?.identifier ||
        extractPatientIdentifier(item.display, item.uuid);
      const name = item.person?.display || extractPatientDisplayName(item.display);
      return {
        uuid: item.uuid,
        display: item.display || name,
        name,
        identifier: preferredIdentifier,
      };
    });
  }, [data]);

  return { patients, error, isLoading };
}

export async function createCounterReferral(payload: CreateCounterReferralPayload) {
  const response = await openmrsFetch<CounterReferralRecord>(`${restBaseUrl}/counterreferral`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });
  return response.data;
}

export async function updateCounterReferral(uuid: string, payload: UpdateCounterReferralPayload) {
  const response = await openmrsFetch<CounterReferralRecord>(
    `${restBaseUrl}/counterreferral/${encodeURIComponent(uuid)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    },
  );
  return response.data;
}

export function isReceivedCounterReferral(
  record: CounterReferralRecord,
  sessionContext?: CounterReferralSessionContext,
): boolean {
  if (record.direction === 'RECEIVED') {
    return true;
  }

  const currentUserUuid = sessionContext?.currentUserUuid;
  const currentProviderUuid = sessionContext?.currentProviderUuid;
  const sessionLocationUuid = sessionContext?.sessionLocationUuid;
  const createdByCurrentUser = Boolean(currentUserUuid && record.creator?.uuid === currentUserUuid);

  if (!createdByCurrentUser) {
    if (
      currentProviderUuid &&
      record.receivingProvider?.uuid === currentProviderUuid &&
      record.sendingProvider?.uuid !== currentProviderUuid
    ) {
      return true;
    }
    if (
      sessionLocationUuid &&
      record.receivingLocation?.uuid === sessionLocationUuid &&
      record.sendingLocation?.uuid !== sessionLocationUuid
    ) {
      return true;
    }
  }

  return false;
}

export function partitionCounterReferrals(
  records: Array<CounterReferralRecord>,
  sessionContext?: CounterReferralSessionContext,
): {
  sent: Array<CounterReferralRecord>;
  received: Array<CounterReferralRecord>;
} {
  const sent: Array<CounterReferralRecord> = [];
  const received: Array<CounterReferralRecord> = [];

  for (const record of records) {
    if (isReceivedCounterReferral(record, sessionContext)) {
      received.push(record);
    } else {
      sent.push(record);
    }
  }

  return { sent, received };
}

export interface CounterReferralMetrics {
  total: number;
  sent: number;
  received: number;
  needsReview: number;
}

export function computeCounterReferralMetrics(
  records: Array<CounterReferralRecord>,
  sessionContext?: CounterReferralSessionContext,
): CounterReferralMetrics {
  const { sent, received } = partitionCounterReferrals(records, sessionContext);
  const needsReview = records.filter((item) => item.status === 'NEEDS_REVIEW').length;

  return {
    total: records.length,
    sent: sent.length,
    received: received.length,
    needsReview,
  };
}

export function getCounterReferralDisplayId(record: CounterReferralRecord): string {
  return (
    record.referralOrderSummary?.orderNumber ||
    record.referralOrder?.uuid?.slice(0, 8).toUpperCase() ||
    record.counterReferralNumber ||
    record.uuid.slice(0, 8).toUpperCase()
  );
}

export function isCounterReferralFollowUpNeeded(record: CounterReferralRecord): boolean {
  if (record.followUpRequired !== null && record.followUpRequired !== undefined) {
    return Boolean(record.followUpRequired);
  }
  return record.referralOutcome === 'FOLLOW_UP_REQUIRED';
}

export function hasAcknowledgementData(record: CounterReferralRecord): boolean {
  return Boolean(
    record.acknowledged ||
      record.reviewedChecklist?.trim() ||
      record.reviewNotes?.trim() ||
      record.acknowledgementNextStep?.trim(),
  );
}

export function getCounterReferralStatusDisplay(
  record: CounterReferralRecord,
  isReceivedView: boolean,
  t: (key: string, fallback: string) => string,
): {
  label: string;
  tagType: 'blue' | 'magenta' | 'green' | 'teal' | 'warm-gray';
  variant: 'pending' | 'needsReview' | 'acknowledged' | 'reviewed';
} {
  if (record.status === 'NEEDS_REVIEW') {
    return {
      label: t('statusNeedsReview', 'Needs Review'),
      tagType: 'magenta',
      variant: 'needsReview',
    };
  }
  if (record.status === 'REVIEWED') {
    if (hasAcknowledgementData(record)) {
      return {
        label: t('statusAcknowledged', 'Acknowledged'),
        tagType: 'teal',
        variant: 'acknowledged',
      };
    }
    return {
      label: t('statusReviewed', 'Reviewed'),
      tagType: 'green',
      variant: 'reviewed',
    };
  }
  return {
    label: isReceivedView
      ? t('statusAwaitingAcknowledgement', 'Awaiting acknowledgement')
      : t('statusPendingAcknowledgement', 'Pending Acknowledgement'),
    tagType: 'warm-gray',
    variant: 'pending',
  };
}

export function getCounterReferralPatientName(record: CounterReferralRecord): string {
  return record.patientSummary?.name || record.patient?.display || '—';
}

export function getCounterReferralDepartment(record: CounterReferralRecord): string {
  return (
    record.sendingLocation?.display ||
    record.referralOrderSummary?.referredToLocationName ||
    record.receivingLocation?.display ||
    '—'
  );
}

export function filterCounterReferrals(
  records: Array<CounterReferralRecord>,
  criteria: CounterReferralFilterCriteria,
): Array<CounterReferralRecord> {
  const query = criteria.searchQuery?.trim().toLowerCase() || '';
  const statusFilter = criteria.status?.trim() || '';
  const departmentFilter = criteria.department?.trim().toLowerCase() || '';

  return records.filter((record) => {
    if (statusFilter && record.status !== statusFilter) {
      return false;
    }

    if (departmentFilter) {
      const department = getCounterReferralDepartment(record).toLowerCase();
      if (department !== departmentFilter) {
        return false;
      }
    }

    if (query) {
      const referralId = getCounterReferralDisplayId(record).toLowerCase();
      const patientName = getCounterReferralPatientName(record).toLowerCase();
      const patientId = (record.patientSummary?.identifier || '').toLowerCase();
      const orderUuid = (record.referralOrder?.uuid || '').toLowerCase();
      if (
        !referralId.includes(query) &&
        !patientName.includes(query) &&
        !patientId.includes(query) &&
        !orderUuid.includes(query)
      ) {
        return false;
      }
    }

    return true;
  });
}

export function formatCounterReferralCount(value: number): string {
  if (value > 0 && value < 10) {
    return `0${value}`;
  }
  return String(value);
}

export function formatCounterReferralDate(dateString?: string | null): string {
  if (!dateString) {
    return '—';
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatCounterReferralDateTime(dateString?: string | null): string {
  if (!dateString) {
    return '—';
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${datePart} · ${timePart}`;
}

export function getPersonInitials(name?: string | null): string {
  if (!name) {
    return 'CR';
  }
  const tokens = name
    .replace(/^(Dr\.?|Mr\.?|Mrs\.?|Ms\.?|Prof\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) {
    return 'CR';
  }
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  return `${tokens[0][0]}${tokens[tokens.length - 1][0]}`.toUpperCase();
}

export function getSendingClinicianName(record: CounterReferralRecord): string {
  return (
    record.sendingProviderName ||
    record.sendingProvider?.display ||
    record.referralOrderSummary?.referredToProviderName ||
    record.creator?.display ||
    'Receiving team'
  );
}

export function getAcknowledgedByName(record: CounterReferralRecord, fallbackUser?: string | null): string {
  return record.reviewedByName || record.reviewedBy?.display || fallbackUser || 'Clinician';
}

export function getAcknowledgementNextStepLabel(
  nextStep?: string | null,
  t?: (key: string, fallback: string) => string,
): string {
  const match = ACKNOWLEDGEMENT_NEXT_STEPS.find((opt) => opt.value === nextStep);
  if (!match) {
    return nextStep || '';
  }
  return t ? t(match.labelKey, match.defaultLabel) : match.defaultLabel;
}

export function extractPatientIdentifier(display?: string | null, fallbackUuid?: string | null): string {
  if (display && display.includes(' - ')) {
    return display.split(' - ')[0].trim();
  }
  if (fallbackUuid) {
    return fallbackUuid.slice(0, 8).toUpperCase();
  }
  return '—';
}

export function extractPatientDisplayName(display?: string | null): string {
  if (display && display.includes(' - ')) {
    return display.split(' - ').slice(1).join(' - ').trim();
  }
  return display || '—';
}

export function getReferralOutcomeLabel(
  outcome?: string | null,
  t?: (key: string, fallback: string) => string,
): string {
  const match = REFERRAL_OUTCOME_OPTIONS.find((opt) => opt.value === outcome);
  if (!match) {
    return outcome || '—';
  }
  return t ? t(match.labelKey, match.defaultLabel) : match.defaultLabel;
}

export function getCounterReferralCode(record: CounterReferralRecord): string {
  return record.counterReferralNumber || `CR-${record.uuid.slice(0, 8).toUpperCase()}`;
}

export function indexCounterReferralsByOrderUuid(
  records: Array<CounterReferralRecord>,
): Map<string, CounterReferralRecord> {
  const map = new Map<string, CounterReferralRecord>();
  for (const record of records) {
    if (record.voided) {
      continue;
    }
    const orderUuid = record.referralOrder?.uuid || record.referralOrderSummary?.uuid;
    if (orderUuid && !map.has(orderUuid)) {
      map.set(orderUuid, record);
    }
  }
  return map;
}

export function formatPatientGender(
  gender?: string | null,
  t?: (key: string, fallback: string) => string,
): string {
  if (!gender) {
    return t ? t('notProvided', 'Not provided') : 'Not provided';
  }
  const upper = gender.trim().toUpperCase();
  if (upper === 'M' || upper === 'MALE') {
    return t ? t('genderMale', 'Male') : 'Male';
  }
  if (upper === 'F' || upper === 'FEMALE') {
    return t ? t('genderFemale', 'Female') : 'Female';
  }
  if (upper === 'O' || upper === 'OTHER') {
    return t ? t('genderOther', 'Other') : 'Other';
  }
  return gender;
}

import { useMemo } from 'react';
import useSWR from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import {
  type CounterReferralPatientSummary,
  type CounterReferralSessionContext,
} from './counter-referrals.resource';

export type FollowUpStatus = 'REQUESTED' | 'ACKNOWLEDGED' | 'COMPLETED';

export interface FollowUpCounterReferralSummary {
  uuid: string;
  counterReferralNumber?: string | null;
  clinicalFindings?: string | null;
  followUpRecommendations?: string | null;
  status?: string | null;
  dateSent?: string | null;
  sendingLocationUuid?: string | null;
  sendingLocationName?: string | null;
  receivingLocationUuid?: string | null;
  receivingLocationName?: string | null;
}

export interface FollowUpOrderSummary {
  uuid: string;
  orderNumber?: string | null;
  orderReasonNonCoded?: string | null;
  dateActivated?: string | null;
}

export interface CounterReferralFollowUpRecord {
  uuid: string;
  display?: string;
  followUpNumber?: string | null;
  counterReferral?: { uuid: string; display?: string } | null;
  counterReferralSummary?: FollowUpCounterReferralSummary | null;
  referralOrder?: { uuid: string; display?: string } | null;
  referralOrderSummary?: FollowUpOrderSummary | null;
  patient?: { uuid: string; display?: string } | null;
  patientSummary?: CounterReferralPatientSummary | null;
  sendingProvider?: { uuid: string; display?: string } | null;
  sendingProviderName?: string | null;
  receivingProvider?: { uuid: string; display?: string } | null;
  receivingProviderName?: string | null;
  sendingLocation?: { uuid: string; display?: string } | null;
  receivingLocation?: { uuid: string; display?: string } | null;
  reviewedChecklist?: string | null;
  followUpNotes?: string | null;
  nextStep?: string | null;
  followUpRequired?: boolean | null;
  recommendedPeriod?: string | null;
  status: FollowUpStatus;
  responseNotes?: string | null;
  respondedBy?: { uuid: string; display?: string } | null;
  respondedByName?: string | null;
  dateResponded?: string | null;
  dateSent: string;
  creator?: { uuid: string; display?: string } | null;
  voided?: boolean;
}

export interface CreateFollowUpPayload {
  counterReferral?: string;
  referralOrder?: string;
  patient: string;
  sendingLocation?: string;
  receivingLocation?: string;
  receivingProvider?: string;
  reviewedChecklist?: string;
  followUpNotes?: string;
  nextStep?: string;
  followUpRequired?: boolean;
  recommendedPeriod?: string;
  status?: FollowUpStatus;
}

export interface UpdateFollowUpPayload {
  status?: FollowUpStatus;
  responseNotes?: string;
  followUpNotes?: string;
  nextStep?: string;
  followUpRequired?: boolean;
  recommendedPeriod?: string;
}

export interface FollowUpFilterCriteria {
  searchQuery?: string;
  status?: string;
  department?: string;
}

interface FollowUpsResponse {
  results: Array<CounterReferralFollowUpRecord>;
}

export function buildFollowUpsUrl(limit = 100): string {
  const params = new URLSearchParams({
    v: 'default',
    limit: String(limit),
  });
  return `${restBaseUrl}/referralfollowup?${params.toString()}`;
}

export function useCounterReferralFollowUps(limit = 100) {
  const url = buildFollowUpsUrl(limit);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: FollowUpsResponse }>(url, openmrsFetch);

  const followUps = useMemo(
    () => (data?.data?.results ?? []).filter((item) => !item.voided),
    [data],
  );

  return {
    followUps,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export function useCounterReferralFollowUp(uuid?: string) {
  const url = uuid ? `${restBaseUrl}/referralfollowup/${encodeURIComponent(uuid)}?v=default` : null;
  const { data, error, isLoading, mutate } = useSWR<{ data: CounterReferralFollowUpRecord }>(url, openmrsFetch);
  return {
    followUp: data?.data ?? null,
    error,
    isLoading,
    mutate,
  };
}

export async function createCounterReferralFollowUp(payload: CreateFollowUpPayload) {
  const response = await openmrsFetch<CounterReferralFollowUpRecord>(`${restBaseUrl}/referralfollowup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });
  return response.data;
}

export async function updateCounterReferralFollowUp(uuid: string, payload: UpdateFollowUpPayload) {
  const response = await openmrsFetch<CounterReferralFollowUpRecord>(
    `${restBaseUrl}/referralfollowup/${encodeURIComponent(uuid)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    },
  );
  return response.data;
}

export function isReceivedFollowUp(
  record: CounterReferralFollowUpRecord,
  sessionContext?: CounterReferralSessionContext,
): boolean {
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
    if (currentUserUuid && record.creator?.uuid && record.creator.uuid !== currentUserUuid) {
      return true;
    }
  }

  return false;
}

export function partitionFollowUps(
  records: Array<CounterReferralFollowUpRecord>,
  sessionContext?: CounterReferralSessionContext,
): {
  sent: Array<CounterReferralFollowUpRecord>;
  received: Array<CounterReferralFollowUpRecord>;
} {
  const sent: Array<CounterReferralFollowUpRecord> = [];
  const received: Array<CounterReferralFollowUpRecord> = [];

  for (const record of records) {
    if (isReceivedFollowUp(record, sessionContext)) {
      received.push(record);
    } else {
      sent.push(record);
    }
  }

  return { sent, received };
}

export function getFollowUpCode(record: CounterReferralFollowUpRecord): string {
  return record.followUpNumber || `FU-${record.uuid.slice(0, 8).toUpperCase()}`;
}

export function getFollowUpCounterReferralCode(record: CounterReferralFollowUpRecord): string {
  return (
    record.counterReferralSummary?.counterReferralNumber ||
    record.referralOrderSummary?.orderNumber ||
    record.counterReferral?.uuid?.slice(0, 8).toUpperCase() ||
    '—'
  );
}

export function getFollowUpPatientName(record: CounterReferralFollowUpRecord): string {
  return record.patientSummary?.name || record.patient?.display || '—';
}

export function getFollowUpDepartment(record: CounterReferralFollowUpRecord, isReceivedView: boolean): string {
  if (isReceivedView) {
    return (
      record.sendingLocation?.display ||
      record.counterReferralSummary?.receivingLocationName ||
      record.receivingLocation?.display ||
      '—'
    );
  }
  return (
    record.receivingLocation?.display ||
    record.counterReferralSummary?.sendingLocationName ||
    record.sendingLocation?.display ||
    '—'
  );
}

export function getFollowUpSenderName(record: CounterReferralFollowUpRecord): string {
  return record.sendingProviderName || record.sendingProvider?.display || record.creator?.display || 'Referring team';
}

export function getFollowUpResponderName(
  record: CounterReferralFollowUpRecord,
  fallbackUser?: string | null,
): string {
  return record.respondedByName || record.respondedBy?.display || fallbackUser || 'Clinician';
}

export function filterFollowUps(
  records: Array<CounterReferralFollowUpRecord>,
  criteria: FollowUpFilterCriteria,
  isReceivedView: boolean,
): Array<CounterReferralFollowUpRecord> {
  const query = criteria.searchQuery?.trim().toLowerCase() || '';
  const statusFilter = criteria.status?.trim() || '';
  const departmentFilter = criteria.department?.trim().toLowerCase() || '';

  return records.filter((record) => {
    if (statusFilter && record.status !== statusFilter) {
      return false;
    }

    if (departmentFilter) {
      const dept = getFollowUpDepartment(record, isReceivedView).toLowerCase();
      if (dept !== departmentFilter) {
        return false;
      }
    }

    if (query) {
      const code = getFollowUpCode(record).toLowerCase();
      const crCode = getFollowUpCounterReferralCode(record).toLowerCase();
      const patientName = getFollowUpPatientName(record).toLowerCase();
      const patientId = (record.patientSummary?.identifier || '').toLowerCase();
      if (
        !code.includes(query) &&
        !crCode.includes(query) &&
        !patientName.includes(query) &&
        !patientId.includes(query)
      ) {
        return false;
      }
    }

    return true;
  });
}

export function getFollowUpStatusDisplay(
  status: FollowUpStatus,
  isReceivedView: boolean,
  t: (key: string, fallback: string) => string,
): {
  label: string;
  tagType: 'warm-gray' | 'teal' | 'green';
  variant: 'requested' | 'acknowledged' | 'completed';
} {
  switch (status) {
    case 'COMPLETED':
      return {
        label: t('followUpStatusCompleted', 'Completed'),
        tagType: 'green',
        variant: 'completed',
      };
    case 'ACKNOWLEDGED':
      return {
        label: t('statusAcknowledged', 'Acknowledged'),
        tagType: 'teal',
        variant: 'acknowledged',
      };
    default:
      return {
        label: isReceivedView
          ? t('followUpStatusAwaitingAction', 'Awaiting response')
          : t('followUpStatusPendingResponse', 'Pending Response'),
        tagType: 'warm-gray',
        variant: 'requested',
      };
  }
}

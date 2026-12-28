import { useMemo } from 'react';
import useSWR from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import { REFERRAL_ORDER_TYPE_UUID } from './referral-order-post-data';

export type ReferralFulfillerStatus =
  | 'RECEIVED'
  | 'IN_PROGRESS'
  | 'EXCEPTION'
  | 'ON_HOLD'
  | 'DECLINED'
  | 'COMPLETED'
  | null;

export interface ReferralOrderSummary {
  uuid: string;
  orderNumber?: string;
  action?: string;
  urgency?: string;
  dateActivated?: string;
  scheduledDate?: string | null;
  dateStopped?: string | null;
  orderReasonNonCoded?: string | null;
  instructions?: string | null;
  clinicalHistory?: string | null;
  fulfillerStatus?: ReferralFulfillerStatus;
  fulfillerComment?: string | null;
  auditInfo?: {
    dateCreated?: string | null;
    dateChanged?: string | null;
  } | null;
  patient?: {
    uuid: string;
    display?: string;
    person?: {
      display?: string;
      gender?: string | null;
      birthdate?: string | null;
    };
  };
  orderer?: {
    uuid: string;
    display?: string;
    person?: { display?: string };
  };
  referredToProvider?: {
    uuid: string;
    display?: string;
    person?: { display?: string };
  } | null;
  referredToLocation?: {
    uuid: string;
    display?: string;
  } | null;
  encounter?: {
    uuid: string;
    display?: string;
    visit?: {
      uuid: string;
      visitType?: { uuid: string; display?: string };
      startDatetime?: string;
      stopDatetime?: string | null;
    } | null;
    location?: {
      uuid: string;
      display?: string;
    } | null;
  } | null;
}

interface ReferralOrdersResponse {
  results: Array<ReferralOrderSummary>;
}

const REFERRAL_ORDER_CUSTOM_REP =
  'custom:(uuid,orderNumber,action,urgency,dateActivated,scheduledDate,dateStopped,orderReasonNonCoded,instructions,clinicalHistory,fulfillerStatus,fulfillerComment,auditInfo:(dateCreated,dateChanged),patient:(uuid,display,person:(display,gender,birthdate)),orderer:(uuid,display,person:(display)),referredToProvider:(uuid,display,person:(display)),referredToLocation:(uuid,display),encounter:(uuid,display,visit:(uuid,visitType:(uuid,display),startDatetime,stopDatetime),location:(uuid,display)))';

export function buildReferralOrdersUrl(limit = 100): string {
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const params = new URLSearchParams({
    orderTypes: REFERRAL_ORDER_TYPE_UUID,
    excludeDiscontinueOrders: 'true',
    v: REFERRAL_ORDER_CUSTOM_REP,
    limit: String(safeLimit),
  });
  return `${restBaseUrl}/order?${params.toString()}`;
}

export function useReferralOrders(limit = 100) {
  const url = buildReferralOrdersUrl(limit);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: ReferralOrdersResponse }>(url, openmrsFetch);

  const referrals = useMemo(
    () => (data?.data?.results ?? []).filter((order) => !order.dateStopped),
    [data],
  );

  return {
    referrals,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export function buildPatientReferralOrdersUrl(patientUuid: string, limit = 100): string {
  const params = new URLSearchParams({
    patient: patientUuid,
    orderTypes: REFERRAL_ORDER_TYPE_UUID,
    excludeDiscontinueOrders: 'true',
    v: REFERRAL_ORDER_CUSTOM_REP,
    limit: String(limit),
  });
  return `${restBaseUrl}/order?${params.toString()}`;
}

export function usePatientReferralOrders(patientUuid?: string, limit = 100) {
  const url = patientUuid ? buildPatientReferralOrdersUrl(patientUuid, limit) : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: ReferralOrdersResponse }>(url, openmrsFetch);

  const referrals = useMemo(
    () => (data?.data?.results ?? []).filter((order) => !order.dateStopped),
    [data],
  );

  return {
    referrals,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export function getReferralPatientName(order: ReferralOrderSummary): string {
  return order.patient?.person?.display || order.patient?.display || '—';
}

export function getReferralProviderName(
  provider?: { display?: string; person?: { display?: string } } | null,
): string {
  return provider?.person?.display || provider?.display || '—';
}

export function getReferralStatusKey(status?: ReferralFulfillerStatus): string {
  switch (status) {
    case 'RECEIVED':
      return 'received';
    case 'IN_PROGRESS':
      return 'inProgress';
    case 'ON_HOLD':
      return 'onHold';
    case 'COMPLETED':
      return 'completed';
    case 'DECLINED':
      return 'declined';
    case 'EXCEPTION':
      return 'exception';
    default:
      return 'pending';
  }
}

export interface ReferralDashboardMetrics {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  urgent: number;
}

export function buildReferralOrderUrl(uuid: string): string {
  const params = new URLSearchParams({
    v: REFERRAL_ORDER_CUSTOM_REP,
  });
  return `${restBaseUrl}/order/${encodeURIComponent(uuid)}?${params.toString()}`;
}

export function useReferralOrder(uuid?: string) {
  const url = uuid ? buildReferralOrderUrl(uuid) : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: ReferralOrderSummary }>(url, openmrsFetch);

  return {
    order: data?.data ?? null,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export async function updateReferralOrderFulfillerDetails(
  orderUuid: string,
  fulfillerStatus: Exclude<ReferralFulfillerStatus, null>,
  fulfillerComment?: string,
) {
  const response = await openmrsFetch(`${restBaseUrl}/order/${encodeURIComponent(orderUuid)}/fulfillerdetails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      fulfillerStatus,
      ...(fulfillerComment !== undefined ? { fulfillerComment } : {}),
    },
  });
  return response.data;
}

export interface IncomingReferralMetrics {
  awaitingReview: number;
  accepted: number;
  inProgress: number;
  completed: number;
  rejected: number;
}

export function computeIncomingReferralMetrics(orders: Array<ReferralOrderSummary>): IncomingReferralMetrics {
  return orders.reduce<IncomingReferralMetrics>(
    (acc, order) => {
      switch (order.fulfillerStatus) {
        case 'RECEIVED':
          acc.accepted += 1;
          break;
        case 'IN_PROGRESS':
        case 'ON_HOLD':
          acc.inProgress += 1;
          break;
        case 'COMPLETED':
          acc.completed += 1;
          break;
        case 'DECLINED':
          acc.rejected += 1;
          break;
        default:
          acc.awaitingReview += 1;
          break;
      }
      return acc;
    },
    { awaitingReview: 0, accepted: 0, inProgress: 0, completed: 0, rejected: 0 },
  );
}

export function getIncomingReferralStatusKey(status?: ReferralFulfillerStatus): string {
  switch (status) {
    case 'RECEIVED':
      return 'accepted';
    case 'IN_PROGRESS':
    case 'ON_HOLD':
      return 'inProgress';
    case 'COMPLETED':
      return 'completed';
    case 'DECLINED':
      return 'rejected';
    case 'EXCEPTION':
      return 'exception';
    default:
      return 'pendingReview';
  }
}

export function getReferralPatientIdentifier(order: ReferralOrderSummary): string {
  const rawDisplay = order.patient?.display || '';
  const separatorIndex = rawDisplay.indexOf(' - ');
  if (separatorIndex > 0) {
    return rawDisplay.slice(0, separatorIndex).trim();
  }
  return order.patient?.uuid?.slice(0, 8).toUpperCase() || '—';
}

export function getReferralInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0 || name === '—') {
    return 'PT';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const ASSIGNED_CLINICIAN_PREFIX = '[Assigned Clinician: ';

export function buildReviewerComment(notes: string, assignedClinicianName?: string | null): string {
  const trimmedNotes = notes.trim();
  const cleanClinician = assignedClinicianName?.trim();
  if (!cleanClinician) {
    return trimmedNotes;
  }
  const tag = `${ASSIGNED_CLINICIAN_PREFIX}${cleanClinician}]`;
  return trimmedNotes ? `${tag}\n${trimmedNotes}` : tag;
}

export function parseReviewerComment(rawComment?: string | null): {
  assignedClinicianName: string | null;
  notes: string;
} {
  if (!rawComment) {
    return { assignedClinicianName: null, notes: '' };
  }
  if (rawComment.startsWith(ASSIGNED_CLINICIAN_PREFIX)) {
    const endIdx = rawComment.indexOf(']');
    if (endIdx > ASSIGNED_CLINICIAN_PREFIX.length) {
      const assignedClinicianName = rawComment.slice(ASSIGNED_CLINICIAN_PREFIX.length, endIdx).trim();
      const notes = rawComment.slice(endIdx + 1).replace(/^\r?\n/, '').trim();
      return { assignedClinicianName: assignedClinicianName || null, notes };
    }
  }
  return { assignedClinicianName: null, notes: rawComment };
}

export function computeReferralMetrics(orders: Array<ReferralOrderSummary>): ReferralDashboardMetrics {
  return orders.reduce<ReferralDashboardMetrics>(
    (acc, order) => {
      acc.total += 1;
      if (order.urgency === 'STAT') {
        acc.urgent += 1;
      }
      if (!order.fulfillerStatus || order.fulfillerStatus === 'RECEIVED') {
        acc.pending += 1;
      } else if (order.fulfillerStatus === 'IN_PROGRESS' || order.fulfillerStatus === 'ON_HOLD') {
        acc.inProgress += 1;
      } else if (order.fulfillerStatus === 'COMPLETED') {
        acc.completed += 1;
      }
      return acc;
    },
    { total: 0, pending: 0, inProgress: 0, completed: 0, urgent: 0 },
  );
}

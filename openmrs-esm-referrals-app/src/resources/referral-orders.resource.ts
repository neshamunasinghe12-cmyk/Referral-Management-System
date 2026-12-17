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
  patient?: {
    uuid: string;
    display?: string;
    person?: { display?: string };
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
  'custom:(uuid,orderNumber,action,urgency,dateActivated,scheduledDate,dateStopped,orderReasonNonCoded,instructions,clinicalHistory,fulfillerStatus,fulfillerComment,patient:(uuid,display,person:(display)),orderer:(uuid,display,person:(display)),referredToProvider:(uuid,display,person:(display)),referredToLocation:(uuid,display),encounter:(uuid,display,visit:(uuid,visitType:(uuid,display),startDatetime,stopDatetime),location:(uuid,display)))';

export function buildReferralOrdersUrl(limit = 100): string {
  const params = new URLSearchParams({
    orderTypes: REFERRAL_ORDER_TYPE_UUID,
    excludeDiscontinueOrders: 'true',
    v: REFERRAL_ORDER_CUSTOM_REP,
    limit: String(limit),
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

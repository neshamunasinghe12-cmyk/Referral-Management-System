import { useMemo } from 'react';
import { openmrsFetch, restBaseUrl, useSession } from '@openmrs/esm-framework';
import useSWR, { useSWRConfig } from 'swr';
import type { ReferralFulfillerStatus } from './referral-orders.resource';
import { isRecordUnread, useSeenRecordKeys } from './seen-records.resource';

export interface Conversation {
  uuid: string;
  number: string;
  patient: string;
  provider: string;
  providerUuid: string;
  incoming: boolean;
  activated: number;
  status: ReferralFulfillerStatus;
  lastSent?: number;
  lastReceived?: number;
  lastReceivedUuid?: string;
  counter?: { uuid: string; status: string; date: number };
}

export interface Message {
  uuid: string;
  mine: boolean;
  sentAt: number;
  body: string;
}

export interface ReferralAlert {
  uuid: string;
  status: string;
  kind: 'message' | 'incoming' | 'update' | 'counter';
  thread: Conversation;
  date: number;
  path: string;
  unread: boolean;
}

const endpoint = `${restBaseUrl}/referralconversation`;
export const maxMessageLength = 2000;

export function lastActivity(thread: Conversation) {
  return Math.max(thread.lastReceived || 0, thread.lastSent || 0) || thread.activated;
}

export function buildAlerts(threads: Conversation[], seen: Set<string>): ReferralAlert[] {
  const alerts: ReferralAlert[] = [];
  for (const thread of threads) {
    const { uuid, incoming, status, lastReceived, lastReceivedUuid, counter } = thread;
    const add = (kind: ReferralAlert['kind'], id: string, state: string, date: number, path: string) => {
      alerts.push({ kind, uuid: id, status: state, date, thread, path, unread: isRecordUnread(seen, id, state) });
    };
    const conversation = `/messages/${encodeURIComponent(uuid)}`;
    if (lastReceivedUuid && lastReceived) {
      add('message', lastReceivedUuid, 'MESSAGE', lastReceived, conversation);
    }
    if (incoming && !status) {
      add('incoming', uuid, 'PENDING', thread.activated, `/incoming-referrals/${encodeURIComponent(uuid)}`);
    } else if (!incoming && status) {
      // OpenMRS exposes the activation time, not when the fulfiller last changed the status.
      add('update', uuid, status, thread.activated, conversation);
    }
    if (counter && (counter.status === 'REVIEWED') === incoming) {
      add('counter', counter.uuid, counter.status, counter.date, `/counter-referrals/${encodeURIComponent(counter.uuid)}`);
    }
  }
  return alerts.sort((a, b) => b.date - a.date);
}

async function fetchResults<T>(url: string): Promise<T[]> {
  const response = await openmrsFetch<{ results: T[] }>(url);
  return response.data.results;
}

export function useReferralInbox() {
  const userUuid = useSession()?.user?.uuid;
  const seen = useSeenRecordKeys(userUuid);
  const { mutate: revalidate } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    userUuid ? [endpoint, userUuid] : null,
    () => fetchResults<Conversation>(endpoint),
    { refreshInterval: 30000 },
  );
  const threads = useMemo(() => [...(data ?? [])].sort((a, b) => lastActivity(b) - lastActivity(a)), [data]);
  const alerts = useMemo(() => buildAlerts(threads, seen), [threads, seen]);
  const unread = alerts.filter((alert) => alert.unread);
  const unreadThreads = new Set(unread.filter((alert) => alert.kind === 'message').map((alert) => alert.thread.uuid));
  const refresh = (selected?: Conversation) => {
    void mutate();
    if (selected) {
      void revalidate(historyKey(userUuid, selected));
    }
  };
  return { refresh, userUuid, threads, alerts, unread, unreadThreads, error, isLoading: !userUuid || isLoading, mutate };
}

function historyKey(userUuid: string, thread: Conversation) {
  return [`${endpoint}/${encodeURIComponent(thread.uuid)}`, userUuid, thread.providerUuid] as const;
}

export function useConversation(userUuid: string, thread: Conversation) {
  return useSWR(historyKey(userUuid, thread), ([url]) => fetchResults<Message>(url), { refreshInterval: 15000 });
}

export async function sendMessage(thread: Conversation, body: string): Promise<Message> {
  const response = await openmrsFetch<Message>(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { referralOrder: thread.uuid, expectedProvider: thread.providerUuid, body: body.trim() },
  });
  return response.data;
}

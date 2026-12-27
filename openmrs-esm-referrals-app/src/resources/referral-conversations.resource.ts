import { useMemo, useSyncExternalStore } from 'react';
import { openmrsFetch, restBaseUrl, useSession } from '@openmrs/esm-framework';
import useSWR from 'swr';
import type { ReferralFulfillerStatus } from './referral-orders.resource';
import { isRecordUnread, useSeenRecordKeys } from './seen-records.resource';

export interface Conversation {
  uuid: string;
  number: string;
  patient: string;
  provider: string;
  providerUuid: string;
  department?: string;
  destination?: string;
  preview?: string;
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
  fileName?: string;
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

export const categories = ['incoming', 'accepted', 'attention', 'completed', 'message', 'counter', 'progress'] as const;
export type Category = (typeof categories)[number];

export function categoryOf(alert: ReferralAlert): Category {
  if (alert.kind !== 'update') return alert.kind;
  switch (alert.status) {
    case 'RECEIVED': return 'accepted';
    case 'IN_PROGRESS': return 'progress';
    case 'COMPLETED': return 'completed';
    default: return 'attention';
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener('referral-preferences', onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener('referral-preferences', onChange);
  };
}

function usePreferences(userUuid: string) {
  const key = 'openmrs:referrals:muted:' + userUuid;
  const raw = useSyncExternalStore(subscribe, () => {
    try {
      return window.localStorage.getItem(key) || '';
    } catch {
      return '';
    }
  });
  const muted = useMemo(() => categories.filter((category) => raw.split(',').includes(category)), [raw]);
  const savePreferences = (next: Category[]) => {
    try {
      window.localStorage.setItem(key, next.join(','));
      window.dispatchEvent(new Event('referral-preferences'));
      return true;
    } catch {
      return false;
    }
  };
  return { muted, savePreferences };
}

export function useReferralInbox(previews = false) {
  const userUuid = useSession()?.user?.uuid;
  const seen = useSeenRecordKeys(userUuid);
  const { muted, savePreferences } = usePreferences(userUuid);
  const url = previews ? endpoint + '?v=full' : endpoint;
  const { data, error, isLoading, mutate } = useSWR(
    userUuid ? [url, userUuid] : null,
    () => fetchResults<Conversation>(url),
    { refreshInterval: 30000 },
  );
  const threads = useMemo(() => [...(data ?? [])].sort((a, b) => lastActivity(b) - lastActivity(a)), [data]);
  const activity = useMemo(() => buildAlerts(threads, seen), [threads, seen]);
  const alerts = activity.filter((item) => !muted.includes(categoryOf(item)));
  const unread = alerts.filter((alert) => alert.unread);
  const unreadThreads = new Set(activity.filter((alert) => alert.unread && alert.kind === 'message').map((alert) => alert.thread.uuid));
  return {
    userUuid, threads, alerts, unread, unreadThreads, error, muted, savePreferences,
    isLoading: !userUuid || isLoading, mutate,
  };
}

function historyKey(userUuid: string, thread: Conversation) {
  return [`${endpoint}/${encodeURIComponent(thread.uuid)}`, userUuid, thread.providerUuid] as const;
}

export function useConversation(userUuid: string, thread: Conversation) {
  return useSWR(historyKey(userUuid, thread), ([url]) => fetchResults<Message>(url), { refreshInterval: 15000 });
}

export function isAllowedFile(file: File) {
  return file.size > 0 && file.size <= 1024 * 1024 && /^[\p{L}\p{N}_ -]{1,115}\.(pdf|png|jpe?g)$/iu.test(file.name);
}

function encodeFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function sendMessage(thread: Conversation, body: string, file?: File): Promise<Message> {
  if (file && !isAllowedFile(file)) throw new Error('Invalid attachment');
  const response = await openmrsFetch<Message>(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      referralOrder: thread.uuid, expectedProvider: thread.providerUuid, body: body.trim(),
      ...(file && { fileName: file.name, fileData: await encodeFile(file) }),
    },
  });
  return response.data;
}

export async function downloadFile(thread: Conversation, message: Message) {
  const url = `${endpoint}/${encodeURIComponent(thread.uuid)}?attachment=${encodeURIComponent(message.uuid)}`;
  const response = await openmrsFetch<{ data: string }>(url, { cache: 'no-store' });
  const bytes = Uint8Array.from(atob(response.data.data), (character) => character.charCodeAt(0));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  link.download = message.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

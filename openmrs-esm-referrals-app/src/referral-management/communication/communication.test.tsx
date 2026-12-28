import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { openmrsFetch } from '@openmrs/esm-framework';
import { type Conversation, buildAlerts, categoryOf, isAllowedFile } from '../../resources/referral-conversations.resource';
import { readSeenKeys } from '../../resources/seen-records.resource';
import MessagesPage from './messages-page.component';
import NotificationsPage from './notifications-page.component';

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
  useSession: () => ({ user: { uuid: 'user' } }),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_key, fallback) => fallback }) }));

const thread: Conversation = {
  uuid: 'order1',
  number: 'REF-1',
  provider: 'Dr Lee',
  providerUuid: 'provider1',
  patient: 'Test Patient',
  incoming: true,
  activated: 1000,
  status: null,
  lastReceived: 2000,
  lastReceivedUuid: 'msg1',
};

const fetchMock = vi.mocked(openmrsFetch);
function reply(data: unknown) {
  return { data } as Awaited<ReturnType<typeof openmrsFetch>>;
}

function openPage(path: string) {
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/messages/:uuid?" element={<MessagesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Routes>
      </MemoryRouter>
    </SWRConfig>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  fetchMock.mockReset();
});

describe('referral communication', () => {
  it('keeps received messages unread after sending and resurfaces changes to a read status', () => {
    const sent = { ...thread, incoming: false, status: 'RECEIVED' as const, lastSent: 4000 };
    const seen = new Set(['order1:RECEIVED']);
    const alerts = buildAlerts([sent], seen);
    expect(alerts.map((a) => [a.kind, a.unread])).toEqual([['message', true], ['update', false]]);
    expect(buildAlerts([{ ...sent, status: 'COMPLETED' }], seen)[1].unread).toBe(true);
    expect(buildAlerts([{ ...sent, lastReceivedUuid: null, status: null }], seen)).toEqual([]);
  });

  it('routes submitted counter-referrals to the orderer and acknowledgments to the receiving provider', () => {
    const counter = { uuid: 'counter1', status: 'SUBMITTED', date: 5000 };
    const sent = { ...thread, incoming: false, counter };
    expect(buildAlerts([sent], new Set())[0].path).toBe('/counter-referrals/counter1');
    counter.status = 'REVIEWED';
    expect(buildAlerts([sent], new Set()).some((a) => a.kind === 'counter')).toBe(false);
    expect(buildAlerts([{ ...thread, counter }], new Set())[0].kind).toBe('counter');
  });

  it('marks one or all alerts read without saving patient information or affecting another user', async () => {
    fetchMock.mockResolvedValue(reply({ results: [thread] }));
    openPage('/notifications');
    const buttons = await screen.findAllByRole('button', { name: 'Mark as read' });
    fireEvent.click(buttons[0]);
    expect(readSeenKeys('user')).toEqual(new Set(['msg1:MESSAGE']));
    fireEvent.click(screen.getByText('Mark all as read'));
    expect(readSeenKeys('user')).toEqual(new Set(['msg1:MESSAGE', 'order1:PENDING']));
    expect(readSeenKeys('other').size).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    expect(await screen.findByText('No unread notifications.')).toBeTruthy();
  });

  it('opens the selected referral, reads its history and preserves the draft after a failed send', async () => {
    fetchMock.mockResolvedValueOnce(reply({ results: [thread] }))
      .mockResolvedValueOnce(reply({ results: [{ uuid: 'msg1', mine: false, sentAt: 2000, body: 'Hello' }] }))
      .mockRejectedValueOnce(new Error('offline'));
    openPage('/messages');
    fireEvent.click(await screen.findByText('Dr Lee'));
    expect(await screen.findByText('Hello')).toBeTruthy();
    await waitFor(() => expect(readSeenKeys('user').has('msg1:MESSAGE')).toBe(true));
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    const send = screen.getByRole('button', { name: 'Send Message' }) as HTMLButtonElement;
    fireEvent.change(textarea, { target: { value: '   ' } });
    expect(send.disabled).toBe(true);
    fireEvent.change(textarea, { target: { value: ' Reply ' } });
    fireEvent.click(send);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(textarea.value).toBe(' Reply ');
    expect(fetchMock).toHaveBeenLastCalledWith('/ws/rest/v1/referralconversation', expect.objectContaining({
      method: 'POST', body: { referralOrder: 'order1', expectedProvider: 'provider1', body: 'Reply' },
    }));
    const sent = { uuid: 'msg2', mine: true, sentAt: 3000, body: 'Reply' };
    fetchMock.mockResolvedValueOnce(reply(sent)).mockImplementation(async (url) =>
      reply({ results: String(url).endsWith('order1') ? [sent] : [thread] }));
    fireEvent.click(send);
    expect(await screen.findByText('Reply')).toBeTruthy();
    expect(textarea.value).toBe('');
  });

  it('separates referral decisions, urgent attention and completion in the summary', () => {
    const alerts = buildAlerts(
      (['RECEIVED', 'DECLINED', 'ON_HOLD', 'EXCEPTION', 'COMPLETED', 'IN_PROGRESS'] as const).map((status) => ({
        ...thread, incoming: false, lastReceivedUuid: null, status,
      })),
      new Set(),
    );
    expect(alerts.map(categoryOf)).toEqual(['accepted', 'attention', 'attention', 'attention', 'completed', 'progress']);
  });

  it('filters the inbox and starts a conversation only for an available referral', async () => {
    const unsent = { ...thread, uuid: 'order2', provider: 'Dr Green', lastReceived: null, lastReceivedUuid: null };
    fetchMock.mockResolvedValueOnce(reply({ results: [thread, unsent] })).mockResolvedValue(reply({ results: [] }));
    openPage('/messages');
    await screen.findByText('Dr Lee');
    fireEvent.click(screen.getByRole('button', { name: 'Sent' }));
    expect(screen.queryByText('Dr Lee')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    expect(screen.getByText('Dr Lee')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New Message' }));
    fireEvent.click(screen.getByRole('button', { name: /Dr Green/ }));
    await screen.findByText(/No messages yet/);
    expect(fetchMock).toHaveBeenLastCalledWith('/ws/rest/v1/referralconversation/order2');
  });

  it('saves notification choices per user without marking muted messages read', async () => {
    fetchMock.mockResolvedValue(reply({ results: [thread] }));
    openPage('/notifications');
    fireEvent.click(await screen.findByText('Manage preferences'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Messages' }));
    fireEvent.click(screen.getByText('Save preferences'));
    expect(screen.queryByText(/New message from/)).toBeNull();
    expect(window.localStorage.getItem('openmrs:referrals:muted:user')).toBe('message');
    expect(readSeenKeys('user').size).toBe(0);
    expect(screen.getAllByText('Mark all as read')).toHaveLength(1);
  });

  it('limits attachments to a single supported file up to 1 MB', () => {
    expect(isAllowedFile(new File(['data'], 'image.png'))).toBe(true);
    expect(isAllowedFile(new File(['data'], 'report.html'))).toBe(false);
    expect(isAllowedFile(new File(['data'], '../report.pdf'))).toBe(false);
    expect(isAllowedFile(new File([new Uint8Array(1024 * 1024 + 1)], 'big.jpg'))).toBe(false);
  });
});

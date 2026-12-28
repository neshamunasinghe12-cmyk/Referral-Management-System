import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { openmrsFetch } from '@openmrs/esm-framework';
import { type ReferralOrderSummary } from '../../resources/referral-orders.resource';
import IncomingReferralsPage from './incoming-referrals-page.component';
import ReviewIncomingReferralPage from './review-incoming-referral-page.component';

vi.mock('@openmrs/esm-patient-common-lib', () => ({
  careSettingUuid: '6f0c9a92-6f24-11e3-af88-005056821db0',
}));
vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
  toOmrsIsoString: (date: Date) => date.toISOString(),
  AddIcon: () => <span />,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
  parseDate: (s: string) => new Date(s),
  navigate: vi.fn(),
  showSnackbar: vi.fn(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback || _key }),
}));
vi.mock('../../resources/referral-providers.resource', () => ({
  getLocationLabel: (loc: { display?: string }) => loc.display || '',
  useReferralLocations: () => ({ locations: [] }),
  getProviderLabel: (p: { display?: string }) => p.display || '',
  useReferralProviders: () => ({ providers: [] }),
}));
vi.mock('../../resources/counter-referrals.resource', () => ({
  usePatientSearch: () => ({ patients: [] }),
  useCounterReferrals: () => ({ counterReferrals: [] }),
  indexCounterReferralsByOrderUuid: () => new Map(),
}));

const fetchMock = vi.mocked(openmrsFetch);

function reply(data: unknown) {
  return { data } as Awaited<ReturnType<typeof openmrsFetch>>;
}

function makeOrder(overrides: Partial<ReferralOrderSummary> = {}): ReferralOrderSummary {
  return {
    uuid: 'order-1',
    orderNumber: 'ORD-186',
    urgency: 'ROUTINE',
    dateActivated: '2026-12-27T10:00:00.000Z',
    orderReasonNonCoded: 'Cardiology consultation',
    fulfillerStatus: null,
    fulfillerComment: null,
    patient: {
      uuid: 'patient-1',
      display: '100008E - Joshua Johnson',
      person: { display: 'Joshua Johnson' },
    },
    orderer: {
      uuid: 'prov-1',
      display: 'Dr. Saman',
      person: { display: 'Dr. Saman' },
    },
    referredToLocation: {
      uuid: 'loc-1',
      display: 'Cardiology',
    },
    ...overrides,
  };
}

function renderWithRouter(initialPath: string) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <MemoryRouter initialEntries={[initialPath]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/incoming-referrals" element={<IncomingReferralsPage />} />
          <Route path="/incoming-referrals/:uuid" element={<ReviewIncomingReferralPage />} />
        </Routes>
      </MemoryRouter>
    </SWRConfig>,
  );
}

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
});

describe('Incoming referrals completion flow', () => {
  it('shows Mark as completed only for accepted referrals in the queue and updates status to COMPLETED when ticked', async () => {
    let orders: Array<ReferralOrderSummary> = [
      makeOrder({ uuid: 'pending-1', orderNumber: 'ORD-1', fulfillerStatus: null }),
      makeOrder({ uuid: 'accepted-1', orderNumber: 'ORD-2', fulfillerStatus: 'RECEIVED', fulfillerComment: 'Approved' }),
    ];

    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'POST' && String(url).includes('/order/accepted-1/fulfillerdetails')) {
        orders = [
          orders[0],
          makeOrder({ uuid: 'accepted-1', orderNumber: 'ORD-2', fulfillerStatus: 'COMPLETED', fulfillerComment: 'Approved' }),
        ];
        return reply({ fulfillerStatus: 'COMPLETED' });
      }
      return reply({ results: orders });
    });

    renderWithRouter('/incoming-referrals');

    const checkboxes = await screen.findAllByRole('checkbox', { name: 'Mark as completed' });
    expect(checkboxes).toHaveLength(1);
    expect((checkboxes[0] as HTMLInputElement).checked).toBe(false);

    fireEvent.click(checkboxes[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/ws/rest/v1/order/accepted-1/fulfillerdetails',
        expect.objectContaining({
          method: 'POST',
          body: { fulfillerStatus: 'COMPLETED', fulfillerComment: 'Approved' },
        }),
      );
    });

    await waitFor(() => {
      expect((screen.getByRole('checkbox', { name: 'Completed' }) as HTMLInputElement).checked).toBe(true);
    });
  });

  it('reveals Mark as completed on the review page after accepting and transitions to Completed when ticked', async () => {
    let currentOrder = makeOrder({ uuid: 'order-review-1', orderNumber: 'ORD-186', fulfillerStatus: null });

    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'POST' && String(url).includes('/order/order-review-1/fulfillerdetails')) {
        const body = init.body as { fulfillerStatus: ReferralOrderSummary['fulfillerStatus']; fulfillerComment?: string };
        currentOrder = makeOrder({
          uuid: 'order-review-1',
          orderNumber: 'ORD-186',
          fulfillerStatus: body.fulfillerStatus,
          fulfillerComment: body.fulfillerComment ?? null,
        });
        return reply(currentOrder);
      }
      if (String(url).includes('/order/order-review-1?')) {
        return reply(currentOrder);
      }
      return reply({ results: [currentOrder] });
    });

    renderWithRouter('/incoming-referrals/order-review-1');

    await screen.findByText('✓ Accept Referral');
    expect(screen.queryByRole('checkbox', { name: 'Mark as completed' })).toBeNull();

    fireEvent.click(screen.getByText('✓ Accept Referral'));

    const completeCheckbox = await screen.findByRole('checkbox', { name: 'Mark as completed' });
    expect((completeCheckbox as HTMLInputElement).checked).toBe(false);

    fireEvent.click(completeCheckbox);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenLastCalledWith(
        '/ws/rest/v1/order/order-review-1/fulfillerdetails',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({ fulfillerStatus: 'COMPLETED' }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Referral Completed')).toBeTruthy();
      expect((screen.getByRole('checkbox', { name: 'Mark as completed' }) as HTMLInputElement).checked).toBe(true);
    });
  });
});

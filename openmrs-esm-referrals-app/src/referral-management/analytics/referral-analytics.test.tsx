import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { openmrsFetch } from '@openmrs/esm-framework';
import {
  buildAnalyticsCsv,
  computeReferralAnalytics,
} from '../../resources/referral-analytics.resource';
import { type ReferralOrderSummary } from '../../resources/referral-orders.resource';
import ReferralAnalyticsPage from './referral-analytics-page.component';

vi.mock('@openmrs/esm-patient-common-lib', () => ({
  careSettingUuid: '6f0c9a92-6f24-11e3-af88-005056821db0',
}));
vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
  toOmrsIsoString: (date: Date) => date.toISOString(),
  showSnackbar: vi.fn(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string, options?: Record<string, unknown>) => {
      if (!fallback) {
        return _key;
      }
      if (!options) {
        return fallback;
      }
      return Object.entries(options).reduce(
        (acc, [k, v]) => acc.replace(`{{${k}}}`, String(v)),
        fallback,
      );
    },
  }),
}));
vi.mock('../../resources/referral-providers.resource', () => ({
  getLocationLabel: (loc: { display?: string }) => loc.display || '',
  useReferralLocations: () => ({
    locations: [{ uuid: 'loc-1', display: 'Cardiology' }, { uuid: 'loc-2', display: 'Neurology' }],
  }),
}));

const fetchMock = vi.mocked(openmrsFetch);

function reply(data: unknown) {
  return { data } as Awaited<ReturnType<typeof openmrsFetch>>;
}

function makeOrder(overrides: Partial<ReferralOrderSummary> = {}): ReferralOrderSummary {
  return {
    uuid: 'order-1',
    orderNumber: 'ORD-101',
    urgency: 'ROUTINE',
    dateActivated: new Date().toISOString(),
    orderReasonNonCoded: 'Specialist opinion',
    fulfillerStatus: null,
    patient: { uuid: 'p1', display: '10001 - Kasun Fernando', person: { display: 'Kasun Fernando' } },
    orderer: { uuid: 'prov1', display: 'Dr. Silva', person: { display: 'Dr. Silva' } },
    referredToLocation: { uuid: 'loc-1', display: 'Cardiology' },
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
});

describe('Referral Analytics', () => {
  it('computes KPI totals, status breakdown, department counts, and processing time accurately', () => {
    const now = new Date('2026-12-28T12:00:00.000Z');
    const orders: Array<ReferralOrderSummary> = [
      makeOrder({
        uuid: 'o1',
        orderNumber: 'ORD-1',
        dateActivated: '2026-12-20T12:00:00.000Z',
        fulfillerStatus: 'COMPLETED',
        auditInfo: { dateCreated: '2026-12-20T12:00:00.000Z', dateChanged: '2026-12-22T12:00:00.000Z' },
        referredToLocation: { uuid: 'loc-1', display: 'Cardiology' },
      }),
      makeOrder({
        uuid: 'o2',
        orderNumber: 'ORD-2',
        dateActivated: '2026-12-25T12:00:00.000Z',
        fulfillerStatus: null,
        referredToLocation: { uuid: 'loc-1', display: 'Cardiology' },
      }),
      makeOrder({
        uuid: 'o3',
        orderNumber: 'ORD-3',
        dateActivated: '2026-12-27T12:00:00.000Z',
        fulfillerStatus: 'RECEIVED',
        referredToLocation: { uuid: 'loc-2', display: 'Neurology' },
      }),
      makeOrder({
        uuid: 'o4',
        orderNumber: 'ORD-4',
        dateActivated: '2026-12-27T15:00:00.000Z',
        fulfillerStatus: 'DECLINED',
        referredToLocation: { uuid: 'loc-2', display: 'Neurology' },
      }),
    ];

    const summary = computeReferralAnalytics(orders, '30d', '', new Map(), 'Unassigned', now);

    expect(summary.totalReferrals).toBe(4);
    expect(summary.awaitingReview).toBe(1);
    expect(summary.completed).toBe(1);
    expect(summary.inProgress).toBe(1);
    expect(summary.rejected).toBe(1);
    expect(summary.completionRate).toBe(25);
    expect(summary.avgProcessingDays).toBeCloseTo(2, 5);
    expect(summary.departmentPerformance).toEqual([
      { department: 'Cardiology', count: 2, percentageOfMax: 100 },
      { department: 'Neurology', count: 2, percentageOfMax: 100 },
    ]);
    expect(summary.recentActivity[0].code).toBe('ORD-4');

    const csv = buildAnalyticsCsv(orders);
    expect(csv).toContain('Referral ID,Patient Name,Patient ID');
    expect(csv).toContain('ORD-1,Kasun Fernando,10001,Cardiology');
  });

  it('updates counts dynamically when new referrals are created and filters are changed', async () => {
    const initialOrders: Array<ReferralOrderSummary> = [
      makeOrder({
        uuid: 'o1',
        orderNumber: 'ORD-186',
        fulfillerStatus: 'COMPLETED',
        referredToLocation: { uuid: 'loc-1', display: 'Cardiology' },
      }),
    ];

    let currentOrders = initialOrders;

    fetchMock.mockImplementation(async (url) => {
      if (String(url).includes('/counterreferral')) {
        return reply({ results: [] });
      }
      return reply({ results: currentOrders });
    });

    const renderPage = () =>
      render(
        <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
          <MemoryRouter initialEntries={['/analytics']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/analytics" element={<ReferralAnalyticsPage />} />
              <Route path="/incoming-referrals/:uuid" element={<div>Review Target</div>} />
            </Routes>
          </MemoryRouter>
        </SWRConfig>,
      );

    renderPage();
    expect(await screen.findByText('ORD-186')).toBeTruthy();
    expect(screen.getByText('100.0% completion rate')).toBeTruthy();

    cleanup();
    currentOrders = [
      ...initialOrders,
      makeOrder({
        uuid: 'o2',
        orderNumber: 'ORD-187',
        fulfillerStatus: null,
        referredToLocation: { uuid: 'loc-2', display: 'Neurology' },
      }),
    ];

    renderPage();
    expect(await screen.findByText('ORD-187')).toBeTruthy();
    expect(screen.getByText('50.0% completion rate')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('', { selector: '#analytics-department-filter' }), {
      target: { value: 'Neurology' },
    });

    await waitFor(() => {
      expect(screen.queryByText('ORD-186')).toBeNull();
      expect(screen.getByText('ORD-187')).toBeTruthy();
      expect(screen.getByText('0.0% completion rate')).toBeTruthy();
    });
  });
});

import { type CounterReferralRecord } from './counter-referrals.resource';
import {
  getIncomingReferralStatusKey,
  getReferralPatientIdentifier,
  getReferralPatientName,
  getReferralProviderName,
  type ReferralOrderSummary,
} from './referral-orders.resource';

export type AnalyticsRangeKey = '7d' | '30d' | '90d' | '7m' | 'all';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface AnalyticsStatusBreakdownItem {
  key: 'completed' | 'awaiting' | 'inProgress' | 'rejected';
  count: number;
  percentage: number;
}

export interface MonthlyVolumePoint {
  monthKey: string;
  label: string;
  received: number;
  completed: number;
}

export interface DepartmentPerformanceItem {
  department: string;
  count: number;
  percentageOfMax: number;
}

export interface RecentReferralActivityItem {
  uuid: string;
  code: string;
  department: string;
  statusKey: string;
  updatedAt: number;
}

export interface ReferralAnalyticsSummary {
  totalReferrals: number;
  awaitingReview: number;
  completed: number;
  inProgress: number;
  rejected: number;
  completionRate: number;
  previousPeriodTotal: number | null;
  periodDeltaPercent: number | null;
  avgProcessingDays: number | null;
  statusBreakdown: Array<AnalyticsStatusBreakdownItem>;
  monthlyTrend: Array<MonthlyVolumePoint>;
  departmentPerformance: Array<DepartmentPerformanceItem>;
  recentActivity: Array<RecentReferralActivityItem>;
}

function parseTimestamp(value?: string | null): number | null {
  if (!value) {
    return null;
  }
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function getOrderActivatedMs(order: ReferralOrderSummary): number | null {
  return parseTimestamp(order.dateActivated) ?? parseTimestamp(order.auditInfo?.dateCreated);
}

export function getOrderCompletionMs(
  order: ReferralOrderSummary,
  counterByOrderUuid?: Map<string, CounterReferralRecord>,
): number | null {
  const counter = counterByOrderUuid?.get(order.uuid);
  const changedMs = parseTimestamp(order.auditInfo?.dateChanged);
  const counterMs = parseTimestamp(counter?.dateReviewed) ?? parseTimestamp(counter?.dateSent);
  const stoppedMs = parseTimestamp(order.dateStopped);
  return changedMs ?? counterMs ?? stoppedMs;
}

function getRangeWindow(range: AnalyticsRangeKey, now: Date): { startMs: number | null; prevStartMs: number | null } {
  const nowMs = now.getTime();
  switch (range) {
    case '7d':
      return { startMs: nowMs - 7 * DAY_MS, prevStartMs: nowMs - 14 * DAY_MS };
    case '30d':
      return { startMs: nowMs - 30 * DAY_MS, prevStartMs: nowMs - 60 * DAY_MS };
    case '90d':
      return { startMs: nowMs - 90 * DAY_MS, prevStartMs: nowMs - 180 * DAY_MS };
    case '7m': {
      const start = new Date(now.getFullYear(), now.getMonth() - 6, 1).getTime();
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 13, 1).getTime();
      return { startMs: start, prevStartMs: prevStart };
    }
    default:
      return { startMs: null, prevStartMs: null };
  }
}

export function filterOrdersByDepartment(
  orders: Array<ReferralOrderSummary>,
  department: string,
): Array<ReferralOrderSummary> {
  if (!department) {
    return orders;
  }
  return orders.filter((order) => (order.referredToLocation?.display || '').trim() === department);
}

export function filterOrdersForAnalytics(
  orders: Array<ReferralOrderSummary>,
  range: AnalyticsRangeKey,
  department: string,
  now: Date = new Date(),
): Array<ReferralOrderSummary> {
  const deptOrders = filterOrdersByDepartment(orders, department);
  const { startMs } = getRangeWindow(range, now);
  if (startMs === null) {
    return deptOrders;
  }
  return deptOrders.filter((order) => {
    const activated = getOrderActivatedMs(order);
    return activated !== null && activated >= startMs;
  });
}

export function computeMonthlyVolumeTrend(
  orders: Array<ReferralOrderSummary>,
  counterByOrderUuid: Map<string, CounterReferralRecord>,
  now: Date = new Date(),
  monthsCount = 7,
): Array<MonthlyVolumePoint> {
  const buckets: Array<MonthlyVolumePoint> = [];
  const indexByKey = new Map<string, MonthlyVolumePoint>();

  for (let offset = monthsCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat(undefined, { month: 'short' }).format(d);
    const point: MonthlyVolumePoint = { monthKey, label, received: 0, completed: 0 };
    buckets.push(point);
    indexByKey.set(monthKey, point);
  }

  orders.forEach((order) => {
    const activatedMs = getOrderActivatedMs(order);
    if (activatedMs !== null) {
      const ad = new Date(activatedMs);
      const key = `${ad.getFullYear()}-${String(ad.getMonth() + 1).padStart(2, '0')}`;
      const bucket = indexByKey.get(key);
      if (bucket) {
        bucket.received += 1;
      }
    }

    if (order.fulfillerStatus === 'COMPLETED') {
      const completedMs = getOrderCompletionMs(order, counterByOrderUuid) ?? activatedMs;
      if (completedMs !== null) {
        const cd = new Date(completedMs);
        const key = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
        const bucket = indexByKey.get(key);
        if (bucket) {
          bucket.completed += 1;
        }
      }
    }
  });

  return buckets;
}

export function computeDepartmentPerformance(
  orders: Array<ReferralOrderSummary>,
  unassignedLabel = 'Unassigned',
  limit = 6,
): Array<DepartmentPerformanceItem> {
  const counts = new Map<string, number>();
  orders.forEach((order) => {
    const dept = order.referredToLocation?.display?.trim() || unassignedLabel;
    counts.set(dept, (counts.get(dept) ?? 0) + 1);
  });

  const sorted = Array.from(counts.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department))
    .slice(0, limit);

  const maxCount = sorted[0]?.count ?? 0;
  return sorted.map((item) => ({
    ...item,
    percentageOfMax: maxCount > 0 ? Math.round((item.count / maxCount) * 100) : 0,
  }));
}

export function buildRecentActivity(
  orders: Array<ReferralOrderSummary>,
  counterByOrderUuid: Map<string, CounterReferralRecord>,
  unassignedLabel = 'Unassigned',
  limit = 6,
): Array<RecentReferralActivityItem> {
  return orders
    .map((order) => {
      const activated = getOrderActivatedMs(order) ?? 0;
      const changed = parseTimestamp(order.auditInfo?.dateChanged) ?? 0;
      const counter = counterByOrderUuid.get(order.uuid);
      const counterTime = parseTimestamp(counter?.dateReviewed) ?? parseTimestamp(counter?.dateSent) ?? 0;
      const updatedAt = Math.max(activated, changed, counterTime);
      return {
        uuid: order.uuid,
        code: order.orderNumber || order.uuid.slice(0, 8).toUpperCase(),
        department: order.referredToLocation?.display?.trim() || unassignedLabel,
        statusKey: getIncomingReferralStatusKey(order.fulfillerStatus),
        updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

export function computeReferralAnalytics(
  allOrders: Array<ReferralOrderSummary>,
  range: AnalyticsRangeKey,
  department: string,
  counterByOrderUuid: Map<string, CounterReferralRecord>,
  unassignedLabel = 'Unassigned',
  now: Date = new Date(),
): ReferralAnalyticsSummary {
  const deptOrders = filterOrdersByDepartment(allOrders, department);
  const filtered = filterOrdersForAnalytics(allOrders, range, department, now);
  const { startMs, prevStartMs } = getRangeWindow(range, now);

  let previousPeriodTotal: number | null = null;
  let periodDeltaPercent: number | null = null;
  if (startMs !== null && prevStartMs !== null) {
    previousPeriodTotal = deptOrders.filter((order) => {
      const activated = getOrderActivatedMs(order);
      return activated !== null && activated >= prevStartMs && activated < startMs;
    }).length;
    if (previousPeriodTotal > 0) {
      periodDeltaPercent = ((filtered.length - previousPeriodTotal) / previousPeriodTotal) * 100;
    }
  }

  let awaitingReview = 0;
  let completed = 0;
  let inProgress = 0;
  let rejected = 0;
  const durationsDays: Array<number> = [];

  filtered.forEach((order) => {
    switch (order.fulfillerStatus) {
      case 'COMPLETED': {
        completed += 1;
        const activated = getOrderActivatedMs(order);
        const completion = getOrderCompletionMs(order, counterByOrderUuid);
        if (activated !== null && completion !== null && completion >= activated) {
          durationsDays.push((completion - activated) / DAY_MS);
        }
        break;
      }
      case 'RECEIVED':
      case 'IN_PROGRESS':
      case 'ON_HOLD':
        inProgress += 1;
        break;
      case 'DECLINED':
      case 'EXCEPTION':
        rejected += 1;
        break;
      default:
        awaitingReview += 1;
        break;
    }
  });

  const totalReferrals = filtered.length;
  const completionRate = totalReferrals > 0 ? (completed / totalReferrals) * 100 : 0;
  const avgProcessingDays =
    durationsDays.length > 0 ? durationsDays.reduce((sum, val) => sum + val, 0) / durationsDays.length : null;

  const pct = (count: number) => (totalReferrals > 0 ? Math.round((count / totalReferrals) * 100) : 0);

  const statusBreakdown: Array<AnalyticsStatusBreakdownItem> = [
    { key: 'completed', count: completed, percentage: pct(completed) },
    { key: 'awaiting', count: awaitingReview, percentage: pct(awaitingReview) },
    { key: 'inProgress', count: inProgress, percentage: pct(inProgress) },
    { key: 'rejected', count: rejected, percentage: pct(rejected) },
  ];

  // For the monthly trend, use all orders in the selected department so the 7-month bar chart
  // always displays the full 7-month timeline even when a narrower KPI range (e.g. 7d/30d) is chosen.
  const monthlyTrend = computeMonthlyVolumeTrend(deptOrders, counterByOrderUuid, now, 7);
  const departmentPerformance = computeDepartmentPerformance(filtered, unassignedLabel);
  const recentActivity = buildRecentActivity(filtered, counterByOrderUuid, unassignedLabel);

  return {
    totalReferrals,
    awaitingReview,
    completed,
    inProgress,
    rejected,
    completionRate,
    previousPeriodTotal,
    periodDeltaPercent,
    avgProcessingDays,
    statusBreakdown,
    monthlyTrend,
    departmentPerformance,
    recentActivity,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildAnalyticsCsv(orders: Array<ReferralOrderSummary>): string {
  const headers = [
    'Referral ID',
    'Patient Name',
    'Patient ID',
    'Receiving Department',
    'Referring Clinician',
    'Priority',
    'Status',
    'Received Date',
    'Reason',
  ];
  const rows = orders.map((order) => [
    order.orderNumber || order.uuid,
    getReferralPatientName(order),
    getReferralPatientIdentifier(order),
    order.referredToLocation?.display || '',
    getReferralProviderName(order.orderer),
    order.urgency || 'ROUTINE',
    getIncomingReferralStatusKey(order.fulfillerStatus),
    order.dateActivated || '',
    order.orderReasonNonCoded || '',
  ]);
  return [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(',')).join('\r\n');
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames';
import { Button, DataTableSkeleton, InlineNotification, Select, SelectItem } from '@carbon/react';
import { Analytics, Checkmark, Download, Time } from '@carbon/react/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { showSnackbar } from '@openmrs/esm-framework';
import { indexCounterReferralsByOrderUuid, useCounterReferrals } from '../../resources/counter-referrals.resource';
import {
  type AnalyticsRangeKey,
  buildAnalyticsCsv,
  computeReferralAnalytics,
  filterOrdersForAnalytics,
} from '../../resources/referral-analytics.resource';
import { useReferralOrders } from '../../resources/referral-orders.resource';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import styles from './referral-analytics-page.scss';

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

function formatProcessingTime(
  avgDays: number | null,
  t: (key: string, fallback: string, options?: Record<string, unknown>) => string,
): string {
  if (avgDays === null) {
    return '—';
  }
  if (avgDays < 1) {
    const hours = Math.max(0.1, avgDays * 24);
    return t('avgHoursValue', '{{hours}} hrs', { hours: hours.toFixed(1) });
  }
  return t('avgDaysValue', '{{days}} days', { days: avgDays.toFixed(1) });
}

function formatRelativeTime(
  timestampMs: number,
  t: (key: string, fallback: string) => string,
): string {
  if (!timestampMs) {
    return '—';
  }
  const diffMinutes = Math.trunc((timestampMs - Date.now()) / 60000);
  if (Math.abs(diffMinutes) < 1) {
    return t('justNow', 'Just now');
  }
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, 'minute');
  }
  if (Math.abs(diffMinutes) < 1440) {
    return rtf.format(Math.trunc(diffMinutes / 60), 'hour');
  }
  return rtf.format(Math.trunc(diffMinutes / 1440), 'day');
}

function getStatusBadge(
  statusKey: string,
  t: (key: string, fallback: string) => string,
): { label: string; className: string } {
  switch (statusKey) {
    case 'accepted':
      return { label: t('statusAcceptedLabel', 'Accepted'), className: styles.statusAccepted };
    case 'inProgress':
      return { label: t('statusInProgress', 'In progress'), className: styles.statusInProgress };
    case 'completed':
      return { label: t('statusCompleted', 'Completed'), className: styles.statusCompleted };
    case 'rejected':
      return { label: t('statusRejectedLabel', 'Rejected'), className: styles.statusRejected };
    case 'exception':
      return { label: t('statusException', 'Exception'), className: styles.statusRejected };
    default:
      return { label: t('statusAwaitingShort', 'Awaiting'), className: styles.statusAwaiting };
  }
}

function computeChartTicks(maxValue: number): { maxTick: number; ticks: Array<number> } {
  if (maxValue <= 4) {
    return { maxTick: 4, ticks: [4, 2, 0] };
  }
  const step = Math.ceil(maxValue / 3);
  const roundedStep = step <= 5 ? step : Math.ceil(step / 5) * 5;
  const maxTick = roundedStep * 3;
  return {
    maxTick,
    ticks: [maxTick, roundedStep * 2, roundedStep, 0],
  };
}

export const ReferralAnalyticsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { referrals, error, isLoading, mutate } = useReferralOrders(100);
  const { counterReferrals } = useCounterReferrals(100);
  const { locations } = useReferralLocations();

  const [selectedRange, setSelectedRange] = useState<AnalyticsRangeKey>('30d');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');

  useEffect(() => {
    void mutate();
  }, [mutate]);

  const counterByOrderUuid = useMemo(
    () => indexCounterReferralsByOrderUuid(counterReferrals),
    [counterReferrals],
  );

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    locations.forEach((loc) => {
      const label = getLocationLabel(loc);
      if (label) {
        names.add(label);
      }
    });
    referrals.forEach((order) => {
      const dept = order.referredToLocation?.display?.trim();
      if (dept) {
        names.add(dept);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [locations, referrals]);

  const analytics = useMemo(
    () =>
      computeReferralAnalytics(
        referrals,
        selectedRange,
        selectedDepartment,
        counterByOrderUuid,
        t('unassignedDepartment', 'Unassigned'),
      ),
    [referrals, selectedRange, selectedDepartment, counterByOrderUuid, t],
  );

  const maxTrendValue = useMemo(
    () =>
      analytics.monthlyTrend.reduce(
        (acc, point) => Math.max(acc, point.received, point.completed),
        0,
      ),
    [analytics.monthlyTrend],
  );
  const { maxTick, ticks } = useMemo(() => computeChartTicks(maxTrendValue), [maxTrendValue]);

  const handleExportReport = useCallback(() => {
    const filteredOrders = filterOrdersForAnalytics(referrals, selectedRange, selectedDepartment);
    const csv = buildAnalyticsCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `referral-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showSnackbar({
      title: t('analyticsExportSuccess', 'Referral analytics report downloaded'),
      kind: 'success',
    });
  }, [referrals, selectedRange, selectedDepartment, t]);

  const totalPeriodHint = useMemo(() => {
    if (selectedRange === 'all') {
      return t('allActiveReferralsHint', 'Across all recorded periods');
    }
    if (analytics.periodDeltaPercent !== null) {
      const sign = analytics.periodDeltaPercent >= 0 ? '+' : '';
      return t('vsLastPeriod', '{{delta}}% vs. last period', {
        delta: `${sign}${analytics.periodDeltaPercent.toFixed(1)}`,
      });
    }
    if (analytics.totalReferrals > 0) {
      return t('activeInSelectedPeriod', 'Active in selected period');
    }
    return t('noReferralsInPeriod', 'No referrals in selected period');
  }, [selectedRange, analytics.periodDeltaPercent, analytics.totalReferrals, t]);

  const breakdownConfig: Record<
    'completed' | 'awaiting' | 'inProgress' | 'rejected',
    { label: string; dotClass: string; barClass: string }
  > = {
    completed: {
      label: t('statusCompleted', 'Completed'),
      dotClass: styles.dotCompleted,
      barClass: styles.barCompleted,
    },
    awaiting: {
      label: t('awaitingReview', 'Awaiting review'),
      dotClass: styles.dotAwaiting,
      barClass: styles.barAwaiting,
    },
    inProgress: {
      label: t('statusInProgress', 'In progress'),
      dotClass: styles.dotInProgress,
      barClass: styles.barInProgress,
    },
    rejected: {
      label: t('statusRejectedCancelled', 'Rejected / Cancelled'),
      dotClass: styles.dotRejected,
      barClass: styles.barRejected,
    },
  };

  return (
    <div className={styles.pageContainer}>
      <p className={styles.breadcrumb}>
        {t('analyticsBreadcrumb', 'Workspace / Communication & Reports / Referral Analytics')}
      </p>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('referralAnalytics', 'Referral Analytics')}</h1>
          <p className={styles.pageSubtitle}>
            {t('referralAnalyticsSubtitle', 'Monitor referral activity, outcomes, and department performance.')}
          </p>
        </div>

        <div className={styles.headerControls}>
          <Select
            id="analytics-range-filter"
            size="md"
            labelText=""
            value={selectedRange}
            onChange={(e) => setSelectedRange(e.target.value as AnalyticsRangeKey)}
          >
            <SelectItem value="7d" text={t('rangeLast7Days', 'Last 7 days')} />
            <SelectItem value="30d" text={t('rangeLast30Days', 'Last 30 days')} />
            <SelectItem value="90d" text={t('rangeLast90Days', 'Last 90 days')} />
            <SelectItem value="7m" text={t('rangeLast7Months', 'Last 7 months')} />
            <SelectItem value="all" text={t('rangeAllTime', 'All time')} />
          </Select>

          <Select
            id="analytics-department-filter"
            size="md"
            labelText=""
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
          >
            <SelectItem value="" text={t('allDepartments', 'All departments')} />
            {departmentOptions.map((dept) => (
              <SelectItem key={dept} value={dept} text={dept} />
            ))}
          </Select>

          <Button
            kind="primary"
            size="md"
            renderIcon={(props) => <Download size={16} {...props} />}
            onClick={handleExportReport}
          >
            {t('exportReport', 'Export report')}
          </Button>
        </div>
      </div>

      {error && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={t('errorLoadingReferrals', 'Error loading referrals')}
          subtitle={error?.message || t('tryAgainLater', 'Please try refreshing the page.')}
        />
      )}

      {isLoading ? (
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={6} columnCount={4} />
      ) : (
        <>
          <div className={styles.kpiGrid}>
            <section className={styles.kpiCard}>
              <div className={styles.kpiTopRow}>
                <span className={classNames(styles.kpiIconCircle, styles.kpiIconTotal)}>
                  <Analytics size={18} />
                </span>
                <span className={styles.kpiLabelUpper}>{t('totalReferralsUpper', 'TOTAL REFERRALS')}</span>
              </div>
              <p className={styles.kpiValue}>{formatNumber(analytics.totalReferrals)}</p>
              <p
                className={classNames(styles.kpiHint, {
                  [styles.kpiDeltaPositive]:
                    analytics.periodDeltaPercent !== null && analytics.periodDeltaPercent >= 0,
                  [styles.kpiDeltaNegative]:
                    analytics.periodDeltaPercent !== null && analytics.periodDeltaPercent < 0,
                })}
              >
                {totalPeriodHint}
              </p>
            </section>

            <section className={styles.kpiCard}>
              <div className={styles.kpiTopRow}>
                <span className={classNames(styles.kpiIconCircle, styles.kpiIconAwaiting)}>
                  <Time size={18} />
                </span>
                <span className={styles.kpiLabelUpper}>{t('awaitingReviewUpper', 'AWAITING REVIEW')}</span>
              </div>
              <p className={styles.kpiValue}>{formatNumber(analytics.awaitingReview)}</p>
              <p className={styles.kpiHint}>{t('needsReceivingActionHint', 'Needs receiving action')}</p>
            </section>

            <section className={styles.kpiCard}>
              <div className={styles.kpiTopRow}>
                <span className={classNames(styles.kpiIconCircle, styles.kpiIconCompleted)}>
                  <Checkmark size={18} />
                </span>
                <span className={styles.kpiLabelUpper}>{t('completedUpper', 'COMPLETED')}</span>
              </div>
              <p className={styles.kpiValue}>{formatNumber(analytics.completed)}</p>
              <p className={styles.kpiHint}>
                {t('completionRateHint', '{{rate}}% completion rate', {
                  rate: analytics.completionRate.toFixed(1),
                })}
              </p>
            </section>

            <section className={styles.kpiCard}>
              <div className={styles.kpiTopRow}>
                <span className={classNames(styles.kpiIconCircle, styles.kpiIconAvg)}>
                  <Time size={18} />
                </span>
                <span className={styles.kpiLabelUpper}>{t('avgProcessingTimeUpper', 'AVG. PROCESSING TIME')}</span>
              </div>
              <p className={styles.kpiValue}>{formatProcessingTime(analytics.avgProcessingDays, t)}</p>
              <p className={styles.kpiHint}>{t('fromReceiptToCompletionHint', 'From receipt to completion')}</p>
            </section>
          </div>

          <div className={styles.middleGrid}>
            <section className={styles.sectionCard}>
              <div className={styles.cardHeaderRow}>
                <div>
                  <h2 className={styles.cardTitle}>{t('referralVolumeTrendTitle', 'Referral Volume Trend')}</h2>
                  <p className={styles.cardSubtitle}>
                    {t('referralVolumeTrendSubtitle', 'Referrals received over the last 7 months')}
                  </p>
                </div>

                <div className={styles.chartLegend}>
                  <span className={styles.legendItem}>
                    <span className={classNames(styles.legendDot, styles.legendReceived)} />
                    {t('receivedLabel', 'Received')}
                  </span>
                  <span className={styles.legendItem}>
                    <span className={classNames(styles.legendDot, styles.legendCompleted)} />
                    {t('completedReferrals', 'Completed')}
                  </span>
                </div>
              </div>

              <div className={styles.chartShell}>
                <div className={styles.yAxis}>
                  {ticks.map((tick) => (
                    <span key={tick} className={styles.yAxisTick}>
                      {tick}
                    </span>
                  ))}
                </div>

                <div className={styles.plotArea}>
                  <div className={styles.gridLines} aria-hidden="true">
                    {ticks.map((tick) => (
                      <div key={tick} className={styles.gridLine} />
                    ))}
                  </div>

                  <div className={styles.barsRow}>
                    {analytics.monthlyTrend.map((point) => {
                      const receivedPct = maxTick > 0 ? (point.received / maxTick) * 100 : 0;
                      const completedPct = maxTick > 0 ? (point.completed / maxTick) * 100 : 0;
                      return (
                        <div
                          key={point.monthKey}
                          className={styles.monthGroup}
                          title={`${point.label}: ${point.received} ${t('receivedLabel', 'Received')}, ${point.completed} ${t('completedReferrals', 'Completed')}`}
                        >
                          <div className={styles.barPair}>
                            <div className={styles.barTrack}>
                              <div
                                className={classNames(styles.barFill, styles.barReceived)}
                                style={{ height: `${receivedPct}%` }}
                              />
                            </div>
                            <div className={styles.barTrack}>
                              <div
                                className={classNames(styles.barFill, styles.barCompletedTrend)}
                                style={{ height: `${completedPct}%` }}
                              />
                            </div>
                          </div>
                          <span className={styles.monthLabel}>{point.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className={styles.sectionCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('referralStatusBreakdownTitle', 'Referral Status Breakdown')}</h2>
                <p className={styles.cardSubtitle}>
                  {t('currentReferralDistribution', 'Current referral distribution')}
                </p>
              </div>

              <div className={styles.breakdownList}>
                {analytics.statusBreakdown.map((item) => {
                  const cfg = breakdownConfig[item.key];
                  return (
                    <div key={item.key} className={styles.breakdownItem}>
                      <div className={styles.breakdownRow}>
                        <span className={styles.breakdownLabel}>
                          <span className={classNames(styles.statusSquare, cfg.dotClass)} />
                          {cfg.label}
                        </span>
                        <span className={styles.breakdownValues}>
                          <strong>{formatNumber(item.count)}</strong>
                          <span className={styles.breakdownPct}>{` · ${item.percentage}%`}</span>
                        </span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={classNames(styles.progressFill, cfg.barClass)}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <div className={styles.bottomGrid}>
            <section className={styles.sectionCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('departmentPerformanceTitle', 'Department Performance')}</h2>
                <p className={styles.cardSubtitle}>
                  {t('departmentPerformanceSubtitle', 'Referral volume by receiving department')}
                </p>
              </div>

              {analytics.departmentPerformance.length === 0 ? (
                <p className={styles.emptyMessage}>
                  {t('noDepartmentData', 'No referrals found for the selected filters.')}
                </p>
              ) : (
                <div className={styles.departmentList}>
                  {analytics.departmentPerformance.map((dept) => (
                    <div key={dept.department} className={styles.departmentRow}>
                      <span className={styles.departmentName}>{dept.department}</span>
                      <div className={styles.progressTrack}>
                        <div
                          className={classNames(styles.progressFill, styles.barDepartment)}
                          style={{ width: `${dept.percentageOfMax}%` }}
                        />
                      </div>
                      <span className={styles.departmentCount}>{formatNumber(dept.count)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.sectionCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('recentReferralActivityTitle', 'Recent Referral Activity')}</h2>
                <p className={styles.cardSubtitle}>
                  {t('recentReferralActivitySubtitle', 'Latest updates across referral workflows')}
                </p>
              </div>

              {analytics.recentActivity.length === 0 ? (
                <p className={styles.emptyMessage}>
                  {t('noRecentReferralActivity', 'No recent referral activity in this period.')}
                </p>
              ) : (
                <div className={styles.activityTableWrap}>
                  <table className={styles.activityTable}>
                    <thead>
                      <tr>
                        <th>{t('referralHeaderUpper', 'REFERRAL')}</th>
                        <th>{t('departmentHeader', 'DEPARTMENT')}</th>
                        <th>{t('statusHeader', 'STATUS')}</th>
                        <th className={styles.rightCol}>{t('updatedHeaderUpper', 'UPDATED')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.recentActivity.map((item) => {
                        const badge = getStatusBadge(item.statusKey, t);
                        return (
                          <tr key={item.uuid}>
                            <td>
                              <button
                                type="button"
                                className={styles.referralLinkButton}
                                onClick={() =>
                                  navigate(`/incoming-referrals/${encodeURIComponent(item.uuid)}`)
                                }
                              >
                                {item.code}
                              </button>
                            </td>
                            <td>{item.department}</td>
                            <td>
                              <span className={classNames(styles.statusPill, badge.className)}>{badge.label}</span>
                            </td>
                            <td className={styles.rightCol}>{formatRelativeTime(item.updatedAt, t)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default ReferralAnalyticsPage;

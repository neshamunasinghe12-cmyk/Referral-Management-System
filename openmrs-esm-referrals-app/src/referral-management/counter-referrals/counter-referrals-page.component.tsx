import React, { useCallback, useMemo, useState } from 'react';
import classNames from 'classnames';
import {
  Button,
  DataTable,
  DataTableSkeleton,
  InlineNotification,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AddIcon, useSession } from '@openmrs/esm-framework';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import {
  computeCounterReferralMetrics,
  type CounterReferralRecord,
  filterCounterReferrals,
  formatCounterReferralCount,
  formatCounterReferralDate,
  getCounterReferralDepartment,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getCounterReferralStatusDisplay,
  isCounterReferralFollowUpNeeded,
  partitionCounterReferrals,
  useCounterReferrals,
} from '../../resources/counter-referrals.resource';
import { countUnreadRecords, isRecordUnread, useSeenRecordKeys } from '../../resources/seen-records.resource';
import FollowUpRecordsSection from './follow-up-records-section.component';
import styles from './counter-referrals-page.scss';

type ActiveTab = 'sent' | 'received';

const PAGE_SIZE = 10;

export const CounterReferralsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { counterReferrals, error, isLoading } = useCounterReferrals(100);
  const { locations } = useReferralLocations();

  const [activeTab, setActiveTab] = useState<ActiveTab>('sent');
  const [draftSearch, setDraftSearch] = useState<string>('');
  const [draftStatus, setDraftStatus] = useState<string>('');
  const [draftDepartment, setDraftDepartment] = useState<string>('');

  const [appliedFilters, setAppliedFilters] = useState<{
    searchQuery: string;
    status: string;
    department: string;
  }>({
    searchQuery: '',
    status: '',
    department: '',
  });

  const [currentPage, setCurrentPage] = useState<number>(1);

  const openDetailsPage = useCallback(
    (uuid: string) => {
      const query = activeTab === 'received' ? '?tab=received' : '';
      navigate(`/counter-referrals/${encodeURIComponent(uuid)}${query}`);
    },
    [activeTab, navigate],
  );

  const sessionContext = useMemo(
    () => ({
      currentUserUuid: session?.user?.uuid ?? null,
      currentProviderUuid: session?.currentProvider?.uuid ?? null,
      sessionLocationUuid: session?.sessionLocation?.uuid ?? null,
    }),
    [session?.user?.uuid, session?.currentProvider?.uuid, session?.sessionLocation?.uuid],
  );

  const metrics = useMemo(
    () => computeCounterReferralMetrics(counterReferrals, sessionContext),
    [counterReferrals, sessionContext],
  );

  const { sent: sentRecords, received: receivedRecords } = useMemo(
    () => partitionCounterReferrals(counterReferrals, sessionContext),
    [counterReferrals, sessionContext],
  );

  const seenKeys = useSeenRecordKeys(session?.user?.uuid ?? null);
  const unreadSentCount = useMemo(() => countUnreadRecords(sentRecords, seenKeys), [sentRecords, seenKeys]);
  const unreadReceivedCount = useMemo(
    () => countUnreadRecords(receivedRecords, seenKeys),
    [receivedRecords, seenKeys],
  );

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    locations.forEach((loc) => {
      const label = getLocationLabel(loc);
      if (label) {
        names.add(label);
      }
    });
    counterReferrals.forEach((record) => {
      const dept = getCounterReferralDepartment(record);
      if (dept && dept !== '—') {
        names.add(dept);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [locations, counterReferrals]);

  const tabRecords = activeTab === 'sent' ? sentRecords : receivedRecords;

  const filteredRecords = useMemo(
    () => filterCounterReferrals(tabRecords, appliedFilters),
    [tabRecords, appliedFilters],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRecords = useMemo(
    () => filteredRecords.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredRecords, startIndex],
  );

  const handleTabChange = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  }, []);

  const handleApplyFilters = useCallback(
    (e?: React.FormEvent) => {
      if (e) {
        e.preventDefault();
      }
      setAppliedFilters({
        searchQuery: draftSearch,
        status: draftStatus,
        department: draftDepartment,
      });
      setCurrentPage(1);
    },
    [draftSearch, draftStatus, draftDepartment],
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setDraftSearch(value);
      setAppliedFilters((prev) => ({ ...prev, searchQuery: value }));
      setCurrentPage(1);
    },
    [],
  );

  const handleStatusChange = useCallback((value: string) => {
    setDraftStatus(value);
    setAppliedFilters((prev) => ({ ...prev, status: value }));
    setCurrentPage(1);
  }, []);

  const handleDepartmentChange = useCallback((value: string) => {
    setDraftDepartment(value);
    setAppliedFilters((prev) => ({ ...prev, department: value }));
    setCurrentPage(1);
  }, []);

  const headers = useMemo(
    () => [
      { key: 'referralId', header: t('referralIdColumn', 'Referral ID') },
      { key: 'patient', header: t('patientColumn', 'Patient') },
      { key: 'department', header: t('departmentColumn', 'Department') },
      { key: 'dateSent', header: t('dateSentColumn', 'Date Sent') },
      { key: 'followUp', header: t('followUpColumn', 'Follow-up') },
      { key: 'status', header: t('statusColumn', 'Status') },
      { key: 'actions', header: t('actionsColumn', 'Actions') },
    ],
    [t],
  );

  const tableRows = useMemo(
    () =>
      paginatedRecords.map((record) => ({
        id: record.uuid,
        referralId: getCounterReferralDisplayId(record),
        patient: getCounterReferralPatientName(record),
        department: getCounterReferralDepartment(record),
        dateSent: formatCounterReferralDate(record.dateSent),
        followUp: isCounterReferralFollowUpNeeded(record) ? 'Yes' : 'No',
        status: record.status,
      })),
    [paginatedRecords],
  );

  const recordMap = useMemo(() => {
    const map = new Map<string, CounterReferralRecord>();
    paginatedRecords.forEach((record) => map.set(record.uuid, record));
    return map;
  }, [paginatedRecords]);

  const rangeStart = filteredRecords.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + paginatedRecords.length;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('counterReferrals', 'Counter-Referrals')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'counterReferralsSubtitle',
              'Track counter-referral feedback sent to and received from other clinical teams.',
            )}
          </p>
        </div>
        <Button
          kind="primary"
          size="md"
          renderIcon={(props) => <AddIcon size={16} {...props} />}
          onClick={() => navigate('/counter-referrals/create')}
        >
          {t('createCounterReferral', 'Create Counter-Referral')}
        </Button>
      </div>

      {error && (
        <InlineNotification
          kind="error"
          title={t('counterReferralsLoadError', 'Failed to load counter-referrals')}
          subtitle={error.message || t('pleaseTryAgain', 'Please try again.')}
          lowContrast
        />
      )}

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>{t('totalCounterReferrals', 'Total Counter-Referrals')}</p>
          <p className={styles.kpiValue}>{formatCounterReferralCount(metrics.total)}</p>
          <p className={styles.kpiHint}>{t('allRecords', 'All records')}</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>{t('sentLabel', 'Sent')}</p>
          <p className={styles.kpiValue}>{formatCounterReferralCount(unreadSentCount)}</p>
          <p className={styles.kpiHint}>{t('unreadSentRecords', 'Unread sent')}</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>{t('receivedLabel', 'Received')}</p>
          <p className={styles.kpiValue}>{formatCounterReferralCount(unreadReceivedCount)}</p>
          <p className={styles.kpiHint}>{t('unreadReceivedRecords', 'Unread received')}</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>{t('needsReviewLabel', 'Needs Review')}</p>
          <p className={styles.kpiValue}>{formatCounterReferralCount(metrics.needsReview)}</p>
          <p className={styles.kpiHint}>{t('awaitingReview', 'Awaiting review')}</p>
        </div>
      </div>

      <section className={styles.recordsCard}>
        <div className={styles.recordsHeader}>
          <h2 className={styles.recordsTitle}>{t('counterReferralRecordsTitle', 'Counter-Referral Records')}</h2>
          <p className={styles.recordsSubtitle}>
            {t(
              'counterReferralRecordsSubtitle',
              'Switch between feedback you sent and feedback received by your team.',
            )}
          </p>
        </div>

        <div className={styles.tabBar} role="tablist" aria-label={t('counterReferralTabsLabel', 'Counter-referral tabs')}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sent'}
            className={classNames(styles.tabButton, { [styles.tabButtonActive]: activeTab === 'sent' })}
            onClick={() => handleTabChange('sent')}
          >
            {t('sentTabCount', 'Sent ({{count}})', { count: unreadSentCount })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'received'}
            className={classNames(styles.tabButton, { [styles.tabButtonActive]: activeTab === 'received' })}
            onClick={() => handleTabChange('received')}
          >
            {t('receivedTabCount', 'Received ({{count}})', { count: unreadReceivedCount })}
          </button>
        </div>

        <form className={styles.filterRow} onSubmit={handleApplyFilters}>
          <Search
            id="counter-referral-search"
            labelText={t('searchCounterReferrals', 'Search by patient or referral ID')}
            placeholder={t('searchCounterReferralsPlaceholder', 'Search by patient or referral ID')}
            value={draftSearch}
            size="md"
            onChange={(e) => handleSearchChange(e.target.value)}
            onClear={() => handleSearchChange('')}
          />

          <Select
            id="counter-referral-status-filter"
            labelText=""
            hideLabel
            size="md"
            value={draftStatus}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <SelectItem value="" text={t('allStatuses', 'All statuses')} />
            <SelectItem value="SUBMITTED" text={t('statusPendingAcknowledgement', 'Pending Acknowledgement')} />
            <SelectItem value="NEEDS_REVIEW" text={t('statusNeedsReview', 'Needs Review')} />
            <SelectItem value="REVIEWED" text={t('statusReviewedOrAcknowledged', 'Reviewed / Acknowledged')} />
          </Select>

          <Select
            id="counter-referral-department-filter"
            labelText=""
            hideLabel
            size="md"
            value={draftDepartment}
            onChange={(e) => handleDepartmentChange(e.target.value)}
          >
            <SelectItem value="" text={t('allDepartments', 'All departments')} />
            {departmentOptions.map((dept) => (
              <SelectItem key={dept} value={dept} text={dept} />
            ))}
          </Select>

          <Button kind="tertiary" size="md" type="submit">
            {t('filterButton', 'Filter')}
          </Button>
        </form>

        {isLoading ? (
          <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={3} columnCount={7} />
        ) : (
          <div className={styles.tableWrapper}>
            <DataTable rows={tableRows} headers={headers} isSortable>
              {({ rows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps }) => (
                <TableContainer>
                  <Table {...getTableProps()} size="md">
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map((header) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={tableHeaders.length} className={styles.emptyRow}>
                            {activeTab === 'sent'
                              ? t('noSentCounterReferrals', 'No sent counter-referrals match your filters.')
                              : t('noReceivedCounterReferrals', 'No received counter-referrals match your filters.')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        rows.map((row) => {
                          const record = recordMap.get(row.id);
                          const unread = record ? isRecordUnread(seenKeys, record.uuid, record.status) : false;
                          const statusMeta = record
                            ? getCounterReferralStatusDisplay(record, activeTab === 'received', t)
                            : {
                                tagType: 'warm-gray' as const,
                                label: t('statusPendingAcknowledgement', 'Pending Acknowledgement'),
                              };
                          return (
                            <TableRow
                              {...getRowProps({ row })}
                              key={row.id}
                              className={unread ? styles.unreadRow : undefined}
                            >
                              <TableCell>
                                <div className={styles.idCellContent}>
                                  {unread && (
                                    <span
                                      className={styles.unreadDot}
                                      title={t('unreadRecord', 'Unread')}
                                      aria-label={t('unreadRecord', 'Unread')}
                                    />
                                  )}
                                  <button
                                    type="button"
                                    className={styles.referralIdButton}
                                    onClick={() => record && openDetailsPage(record.uuid)}
                                  >
                                    {record ? getCounterReferralDisplayId(record) : row.id}
                                  </button>
                                </div>
                              </TableCell>
                              <TableCell>{record ? getCounterReferralPatientName(record) : '—'}</TableCell>
                              <TableCell>{record ? getCounterReferralDepartment(record) : '—'}</TableCell>
                              <TableCell>{record ? formatCounterReferralDate(record.dateSent) : '—'}</TableCell>
                              <TableCell>
                                {record ? (
                                  <Tag type={isCounterReferralFollowUpNeeded(record) ? 'teal' : 'gray'}>
                                    {isCounterReferralFollowUpNeeded(record) ? t('yes', 'Yes') : t('no', 'No')}
                                  </Tag>
                                ) : (
                                  '—'
                                )}
                              </TableCell>
                              <TableCell>
                                <Tag type={statusMeta.tagType}>{statusMeta.label}</Tag>
                              </TableCell>
                              <TableCell>
                                <Button
                                  kind="tertiary"
                                  size="sm"
                                  onClick={() => record && openDetailsPage(record.uuid)}
                                >
                                  {t('viewDetails', 'View details')}
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          </div>
        )}

        <div className={styles.paginationFooter}>
          <span className={styles.paginationSummary}>
            {activeTab === 'sent'
              ? t('showingSentCounterReferrals', 'Showing {{start}}–{{end}} of {{total}} sent counter-referrals', {
                  start: rangeStart,
                  end: rangeEnd,
                  total: filteredRecords.length,
                })
              : t(
                  'showingReceivedCounterReferrals',
                  'Showing {{start}}–{{end}} of {{total}} received counter-referrals',
                  {
                    start: rangeStart,
                    end: rangeEnd,
                    total: filteredRecords.length,
                  },
                )}
          </span>
          <div className={styles.paginationButtons}>
            <Button
              kind="tertiary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            >
              {t('previous', 'Previous')}
            </Button>
            <Button
              kind="tertiary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            >
              {t('next', 'Next')}
            </Button>
          </div>
        </div>
      </section>

      <FollowUpRecordsSection />

      <p className={styles.continuityNote}>
        {t(
          'counterReferralContinuityNote',
          'Counter-referrals are linked to their original referrals to support continuity of care.',
        )}
      </p>
    </div>
  );
};

export default CounterReferralsPage;

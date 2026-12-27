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
import { useSession } from '@openmrs/esm-framework';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import { formatCounterReferralDate } from '../../resources/counter-referrals.resource';
import {
  type CounterReferralFollowUpRecord,
  FOLLOW_UP_PRIORITY_OPTIONS,
  filterFollowUps,
  getFollowUpCode,
  getFollowUpCounterReferralCode,
  getFollowUpDepartment,
  getFollowUpPatientName,
  getFollowUpPriorityLabel,
  getFollowUpPriorityTagProps,
  getFollowUpStatusDisplay,
  partitionFollowUps,
  useCounterReferralFollowUps,
} from '../../resources/counter-referral-followups.resource';
import { countUnreadRecords, isRecordUnread, useSeenRecordKeys } from '../../resources/seen-records.resource';
import styles from './counter-referrals-page.scss';

type ActiveTab = 'sent' | 'received';

const PAGE_SIZE = 10;

export const FollowUpRecordsSection: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { followUps, error, isLoading } = useCounterReferralFollowUps(100);
  const { locations } = useReferralLocations();

  const [activeTab, setActiveTab] = useState<ActiveTab>('sent');
  const [draftSearch, setDraftSearch] = useState<string>('');
  const [draftStatus, setDraftStatus] = useState<string>('');
  const [draftDepartment, setDraftDepartment] = useState<string>('');
  const [draftPriority, setDraftPriority] = useState<string>('');

  const [appliedFilters, setAppliedFilters] = useState<{
    searchQuery: string;
    status: string;
    department: string;
    priority: string;
  }>({
    searchQuery: '',
    status: '',
    department: '',
    priority: '',
  });

  const [currentPage, setCurrentPage] = useState<number>(1);

  const sessionContext = useMemo(
    () => ({
      currentUserUuid: session?.user?.uuid ?? null,
      currentProviderUuid: session?.currentProvider?.uuid ?? null,
      sessionLocationUuid: session?.sessionLocation?.uuid ?? null,
    }),
    [session?.user?.uuid, session?.currentProvider?.uuid, session?.sessionLocation?.uuid],
  );

  const { sent: sentRecords, received: receivedRecords } = useMemo(
    () => partitionFollowUps(followUps, sessionContext),
    [followUps, sessionContext],
  );

  const seenKeys = useSeenRecordKeys(session?.user?.uuid ?? null);
  const unreadSentCount = useMemo(() => countUnreadRecords(sentRecords, seenKeys), [sentRecords, seenKeys]);
  const unreadReceivedCount = useMemo(
    () => countUnreadRecords(receivedRecords, seenKeys),
    [receivedRecords, seenKeys],
  );

  const isReceivedTab = activeTab === 'received';

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    locations.forEach((loc) => {
      const label = getLocationLabel(loc);
      if (label) {
        names.add(label);
      }
    });
    followUps.forEach((record) => {
      const dept = getFollowUpDepartment(record, isReceivedTab);
      if (dept && dept !== '—') {
        names.add(dept);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [locations, followUps, isReceivedTab]);

  const tabRecords = isReceivedTab ? receivedRecords : sentRecords;

  const filteredRecords = useMemo(
    () => filterFollowUps(tabRecords, appliedFilters, isReceivedTab),
    [tabRecords, appliedFilters, isReceivedTab],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRecords = useMemo(
    () => filteredRecords.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredRecords, startIndex],
  );

  const openDetailsPage = useCallback(
    (uuid: string) => {
      const query = isReceivedTab ? '?tab=received' : '?tab=sent';
      navigate(`/counter-referrals/follow-ups/${encodeURIComponent(uuid)}${query}`);
    },
    [isReceivedTab, navigate],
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
        priority: draftPriority,
      });
      setCurrentPage(1);
    },
    [draftSearch, draftStatus, draftDepartment, draftPriority],
  );

  const handleSearchChange = useCallback((value: string) => {
    setDraftSearch(value);
    setAppliedFilters((prev) => ({ ...prev, searchQuery: value }));
    setCurrentPage(1);
  }, []);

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

  const handlePriorityChange = useCallback((value: string) => {
    setDraftPriority(value);
    setAppliedFilters((prev) => ({ ...prev, priority: value }));
    setCurrentPage(1);
  }, []);

  const headers = useMemo(
    () => [
      { key: 'followUpId', header: t('followUpIdColumn', 'Follow-up ID') },
      { key: 'counterReferral', header: t('counterReferralColumn', 'Counter-Referral') },
      { key: 'patient', header: t('patientColumn', 'Patient') },
      { key: 'department', header: t('departmentColumn', 'Department') },
      { key: 'priority', header: t('priority', 'Priority') },
      {
        key: 'dateSent',
        header: isReceivedTab ? t('dateReceivedColumn', 'Date Received') : t('dateSentColumn', 'Date Sent'),
      },
      { key: 'status', header: t('statusColumn', 'Status') },
      { key: 'actions', header: t('actionsColumn', 'Actions') },
    ],
    [isReceivedTab, t],
  );

  const tableRows = useMemo(
    () =>
      paginatedRecords.map((record) => ({
        id: record.uuid,
        followUpId: getFollowUpCode(record),
        counterReferral: getFollowUpCounterReferralCode(record),
        patient: getFollowUpPatientName(record),
        department: getFollowUpDepartment(record, isReceivedTab),
        priority: getFollowUpPriorityLabel(record.priority, t),
        dateSent: formatCounterReferralDate(record.dateSent),
        status: record.status,
      })),
    [paginatedRecords, isReceivedTab, t],
  );

  const recordMap = useMemo(() => {
    const map = new Map<string, CounterReferralFollowUpRecord>();
    paginatedRecords.forEach((record) => map.set(record.uuid, record));
    return map;
  }, [paginatedRecords]);

  const rangeStart = filteredRecords.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + paginatedRecords.length;

  return (
    <section className={styles.recordsCard}>
      <div className={styles.recordsHeader}>
        <h2 className={styles.recordsTitle}>{t('followUpRecordsTitle', 'Follow-up Records')}</h2>
        <p className={styles.recordsSubtitle}>
          {t(
            'followUpRecordsSubtitle',
            'Track outgoing follow-up requests sent by your team and incoming follow-up requests from other teams.',
          )}
        </p>
      </div>

      {error && (
        <InlineNotification
          kind="error"
          title={t('followUpsLoadError', 'Failed to load follow-up records')}
          subtitle={error.message || t('pleaseTryAgain', 'Please try again.')}
          lowContrast
        />
      )}

      <div className={styles.tabBar} role="tablist" aria-label={t('followUpTabsLabel', 'Follow-up record tabs')}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sent'}
          className={classNames(styles.tabButton, { [styles.tabButtonActive]: activeTab === 'sent' })}
          onClick={() => handleTabChange('sent')}
        >
          {t('sentFollowUpsTabCount', 'Sent Follow-ups ({{count}})', { count: unreadSentCount })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'received'}
          className={classNames(styles.tabButton, { [styles.tabButtonActive]: activeTab === 'received' })}
          onClick={() => handleTabChange('received')}
        >
          {t('receivedFollowUpsTabCount', 'Received Follow-ups ({{count}})', { count: unreadReceivedCount })}
        </button>
      </div>

      <form className={styles.filterRowFollowUp} onSubmit={handleApplyFilters}>
        <Search
          id="follow-up-search"
          labelText={t('searchFollowUps', 'Search by follow-up ID, counter-referral, or patient')}
          placeholder={t('searchFollowUpsPlaceholder', 'Search by follow-up ID, counter-referral, or patient')}
          value={draftSearch}
          size="md"
          onChange={(e) => handleSearchChange(e.target.value)}
          onClear={() => handleSearchChange('')}
        />

        <Select
          id="follow-up-status-filter"
          labelText=""
          hideLabel
          size="md"
          value={draftStatus}
          onChange={(e) => handleStatusChange(e.target.value)}
        >
          <SelectItem value="" text={t('allStatuses', 'All statuses')} />
          <SelectItem value="REQUESTED" text={t('followUpStatusPendingResponse', 'Pending Response')} />
          <SelectItem value="ACKNOWLEDGED" text={t('statusAcknowledged', 'Acknowledged')} />
          <SelectItem value="COMPLETED" text={t('followUpStatusCompleted', 'Completed')} />
        </Select>

        <Select
          id="follow-up-department-filter"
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

        <Select
          id="follow-up-priority-filter"
          labelText=""
          hideLabel
          size="md"
          value={draftPriority}
          onChange={(e) => handlePriorityChange(e.target.value)}
        >
          <SelectItem value="" text={t('allPriorities', 'All priorities')} />
          {FOLLOW_UP_PRIORITY_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value} text={t(option.labelKey, option.defaultLabel)} />
          ))}
        </Select>

        <Button kind="tertiary" size="md" type="submit">
          {t('filterButton', 'Filter')}
        </Button>
      </form>

      {isLoading ? (
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={3} columnCount={8} />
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
                            ? t('noSentFollowUps', 'No outgoing follow-up requests match your filters.')
                            : t('noReceivedFollowUps', 'No incoming follow-up requests match your filters.')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      rows.map((row) => {
                        const record = recordMap.get(row.id);
                        const unread = record ? isRecordUnread(seenKeys, record.uuid, record.status) : false;
                        const priorityProps = record
                          ? getFollowUpPriorityTagProps(record.priority, t)
                          : { type: 'gray' as const, label: t('urgencyRoutine', 'Routine') };
                        const statusMeta = record
                          ? getFollowUpStatusDisplay(record.status, isReceivedTab, t)
                          : {
                              tagType: 'warm-gray' as const,
                              label: t('followUpStatusPendingResponse', 'Pending Response'),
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
                                  {record ? getFollowUpCode(record) : row.id}
                                </button>
                              </div>
                            </TableCell>
                            <TableCell>{record ? getFollowUpCounterReferralCode(record) : '—'}</TableCell>
                            <TableCell>{record ? getFollowUpPatientName(record) : '—'}</TableCell>
                            <TableCell>{record ? getFollowUpDepartment(record, isReceivedTab) : '—'}</TableCell>
                            <TableCell>
                              <Tag type={priorityProps.type}>{priorityProps.label}</Tag>
                            </TableCell>
                            <TableCell>{record ? formatCounterReferralDate(record.dateSent) : '—'}</TableCell>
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
            ? t('showingSentFollowUps', 'Showing {{start}}–{{end}} of {{total}} sent follow-ups', {
                start: rangeStart,
                end: rangeEnd,
                total: filteredRecords.length,
              })
            : t('showingReceivedFollowUps', 'Showing {{start}}–{{end}} of {{total}} received follow-ups', {
                start: rangeStart,
                end: rangeEnd,
                total: filteredRecords.length,
              })}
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
  );
};

export default FollowUpRecordsSection;

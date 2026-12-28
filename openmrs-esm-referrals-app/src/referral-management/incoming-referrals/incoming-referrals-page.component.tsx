import React, { useCallback, useMemo, useState } from 'react';
import classNames from 'classnames';
import {
  Button,
  Checkbox,
  ComboBox,
  DataTable,
  DataTableSkeleton,
  InlineNotification,
  Modal,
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
} from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSWRConfig } from 'swr';
import { AddIcon, formatDate, navigate as spaNavigate, parseDate, showSnackbar } from '@openmrs/esm-framework';
import {
  buildReferralOrderUrl,
  computeIncomingReferralMetrics,
  getIncomingReferralStatusKey,
  getReferralPatientIdentifier,
  getReferralPatientName,
  getReferralProviderName,
  type ReferralOrderSummary,
  updateReferralOrderFulfillerDetails,
  useReferralOrders,
} from '../../resources/referral-orders.resource';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import { type SearchablePatient, usePatientSearch } from '../../resources/counter-referrals.resource';
import styles from './incoming-referrals-page.scss';

function formatCount(value: number): string {
  return value > 0 && value < 10 ? `0${value}` : String(value);
}

function getStatusPillClass(statusKey: string): string {
  switch (statusKey) {
    case 'accepted':
      return styles.statusAccepted;
    case 'rejected':
      return styles.statusRejected;
    case 'inProgress':
      return styles.statusInProgress;
    case 'completed':
      return styles.statusCompleted;
    default:
      return styles.statusPendingReview;
  }
}

function getStatusText(statusKey: string, t: (key: string, fallback: string) => string): string {
  switch (statusKey) {
    case 'accepted':
      return t('statusAccepted', 'Accepted');
    case 'rejected':
      return t('statusRejected', 'Rejected');
    case 'inProgress':
      return t('statusInProgress', 'In progress');
    case 'completed':
      return t('statusCompleted', 'Completed');
    case 'exception':
      return t('statusException', 'Exception');
    default:
      return t('statusPendingReview', 'Pending review');
  }
}

function getPriorityLabel(urgency: string | undefined, t: (key: string, fallback: string) => string): {
  label: string;
  className: string;
} {
  if (urgency === 'STAT') {
    return { label: t('priorityHigh', 'High'), className: styles.priorityHigh };
  }
  if (urgency === 'ON_SCHEDULED_DATE') {
    return { label: t('priorityScheduled', 'Scheduled'), className: styles.priorityScheduled };
  }
  return { label: t('priorityNormal', 'Normal'), className: styles.priorityNormal };
}

export const IncomingReferralsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutate: globalMutate } = useSWRConfig();

  const { referrals, error, isLoading, mutate } = useReferralOrders(100);
  const { locations } = useReferralLocations();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [completingUuid, setCompletingUuid] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>('');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [patientQuery, setPatientQuery] = useState<string>('');
  const [selectedPatient, setSelectedPatient] = useState<SearchablePatient | null>(null);
  const { patients: searchedPatients } = usePatientSearch(patientQuery);

  const metrics = useMemo(() => computeIncomingReferralMetrics(referrals), [referrals]);

  const departmentOptions = useMemo(() => {
    const map = new Map<string, string>();
    locations.forEach((loc) => {
      const label = getLocationLabel(loc);
      if (label) {
        map.set(label, label);
      }
    });
    referrals.forEach((order) => {
      const dept = order.referredToLocation?.display;
      if (dept) {
        map.set(dept, dept);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [locations, referrals]);

  const filteredReferrals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return referrals.filter((order) => {
      const statusKey = getIncomingReferralStatusKey(order.fulfillerStatus);
      if (statusFilter && statusKey !== statusFilter) {
        return false;
      }
      if (departmentFilter && order.referredToLocation?.display !== departmentFilter) {
        return false;
      }
      if (priorityFilter) {
        const urgency = order.urgency || 'ROUTINE';
        if (urgency !== priorityFilter) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          order.orderNumber,
          getReferralPatientName(order),
          getReferralPatientIdentifier(order),
          order.referredToLocation?.display,
          getReferralProviderName(order.orderer),
          getReferralProviderName(order.referredToProvider),
          order.orderReasonNonCoded,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [referrals, searchQuery, statusFilter, departmentFilter, priorityFilter]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('');
    setDepartmentFilter('');
    setPriorityFilter('');
  }, []);

  const handleOpenReview = useCallback(
    (orderUuid: string) => {
      navigate(`/incoming-referrals/${encodeURIComponent(orderUuid)}`);
    },
    [navigate],
  );

  const handleGoToPatientOrders = useCallback(() => {
    if (!selectedPatient?.uuid) {
      return;
    }
    setIsCreateModalOpen(false);
    spaNavigate({ to: `${window.getOpenmrsSpaBase()}patient/${selectedPatient.uuid}/chart/orders` });
  }, [selectedPatient]);

  const handleMarkCompleted = useCallback(
    async (order: ReferralOrderSummary) => {
      if (!order.uuid) {
        return;
      }
      setCompletingUuid(order.uuid);
      setActionError('');
      try {
        await updateReferralOrderFulfillerDetails(order.uuid, 'COMPLETED', order.fulfillerComment ?? undefined);
        await Promise.all([mutate(), globalMutate(buildReferralOrderUrl(order.uuid))]);
        showSnackbar({
          title: t('referralCompletedSuccess', 'Referral marked as completed'),
          kind: 'success',
        });
      } catch (err: any) {
        const message =
          err?.responseBody?.error?.message ||
          err?.message ||
          t('referralDecisionUpdateFailed', 'Unable to update referral status. Please try again.');
        setActionError(message);
      } finally {
        setCompletingUuid(null);
      }
    },
    [mutate, globalMutate, t],
  );

  const headers = useMemo(
    () => [
      { key: 'patientReferral', header: t('patientReferralHeader', 'PATIENT / REFERRAL') },
      { key: 'department', header: t('departmentHeader', 'DEPARTMENT') },
      { key: 'referringClinician', header: t('referringClinicianHeader', 'REFERRING CLINICIAN') },
      { key: 'priority', header: t('priorityHeader', 'PRIORITY') },
      { key: 'received', header: t('receivedHeader', 'RECEIVED') },
      { key: 'status', header: t('statusHeader', 'STATUS') },
      { key: 'actions', header: t('actionsHeader', 'ACTIONS') },
    ],
    [t],
  );

  const orderByUuid = useMemo(() => {
    const map = new Map<string, ReferralOrderSummary>();
    filteredReferrals.forEach((order) => map.set(order.uuid, order));
    return map;
  }, [filteredReferrals]);

  const rows = useMemo(
    () =>
      filteredReferrals.map((order) => ({
        id: order.uuid,
        patientReferral: `${order.orderNumber || ''} ${getReferralPatientName(order)}`,
        department: order.referredToLocation?.display || '—',
        referringClinician: getReferralProviderName(order.orderer),
        priority: order.urgency || 'ROUTINE',
        received: order.dateActivated || '',
        status: getIncomingReferralStatusKey(order.fulfillerStatus),
        actions: order.uuid,
      })),
    [filteredReferrals],
  );

  return (
    <div className={styles.pageContainer}>
      <p className={styles.breadcrumb}>
        {t('incomingReferralsBreadcrumb', 'Workspace / Referrals / Incoming Referrals')}
      </p>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('incomingReferralsNav', 'Incoming Referrals')}</h1>
          <p className={styles.pageSubtitle}>
            {t('incomingReferralsSubtitle', 'Review, accept and manage referrals received by your department')}
          </p>
        </div>

        <Button
          kind="primary"
          size="md"
          renderIcon={(props) => <AddIcon size={16} {...props} />}
          onClick={() => setIsCreateModalOpen(true)}
        >
          {t('createReferralButton', 'Create Referral')}
        </Button>
      </div>

      <div className={styles.kpiGrid}>
        <div className={classNames(styles.kpiCard, styles.kpiAwaiting)}>
          <p className={styles.kpiLabel}>{t('awaitingReviewKpi', 'Awaiting Review')}</p>
          <p className={styles.kpiValue}>{formatCount(metrics.awaitingReview)}</p>
          <p className={styles.kpiHint}>{t('awaitingReviewHint', 'Require your attention')}</p>
        </div>

        <div className={classNames(styles.kpiCard, styles.kpiAccepted)}>
          <p className={styles.kpiLabel}>{t('acceptedKpi', 'Accepted')}</p>
          <p className={styles.kpiValue}>{formatCount(metrics.accepted)}</p>
          <p className={styles.kpiHint}>{t('acceptedHint', 'Ready for processing')}</p>
        </div>

        <div className={classNames(styles.kpiCard, styles.kpiInProgress)}>
          <p className={styles.kpiLabel}>{t('inProgressKpi', 'In Progress')}</p>
          <p className={styles.kpiValue}>{formatCount(metrics.inProgress)}</p>
          <p className={styles.kpiHint}>{t('inProgressHint', 'Currently being handled')}</p>
        </div>

        <div className={classNames(styles.kpiCard, styles.kpiCompleted)}>
          <p className={styles.kpiLabel}>{t('completedKpi', 'Completed')}</p>
          <p className={styles.kpiValue}>{formatCount(metrics.completed)}</p>
          <p className={styles.kpiHint}>{t('completedHint', 'Successfully processed')}</p>
        </div>
      </div>

      <div className={styles.filterCard}>
        <div className={styles.filterRow}>
          <Search
            id="incoming-referrals-search"
            size="md"
            labelText={t('searchIncomingReferrals', 'Search incoming referrals')}
            placeholder={t('searchIncomingReferralsPlaceholder', 'Search patient, referral ID or clinician...')}
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
          />

          <Select
            id="incoming-status-filter"
            size="md"
            labelText=""
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <SelectItem value="" text={t('allStatuses', 'All statuses')} />
            <SelectItem value="pendingReview" text={t('statusPendingReview', 'Pending review')} />
            <SelectItem value="accepted" text={t('statusAccepted', 'Accepted')} />
            <SelectItem value="rejected" text={t('statusRejected', 'Rejected')} />
            <SelectItem value="inProgress" text={t('statusInProgress', 'In progress')} />
            <SelectItem value="completed" text={t('statusCompleted', 'Completed')} />
          </Select>

          <Select
            id="incoming-department-filter"
            size="md"
            labelText=""
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            <SelectItem value="" text={t('allDepartments', 'All departments')} />
            {departmentOptions.map((dept) => (
              <SelectItem key={dept} value={dept} text={dept} />
            ))}
          </Select>

          <Select
            id="incoming-priority-filter"
            size="md"
            labelText=""
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <SelectItem value="" text={t('allPriorities', 'All priorities')} />
            <SelectItem value="STAT" text={t('priorityHigh', 'High')} />
            <SelectItem value="ROUTINE" text={t('priorityNormal', 'Normal')} />
            <SelectItem value="ON_SCHEDULED_DATE" text={t('priorityScheduled', 'Scheduled')} />
          </Select>

          <Button kind="ghost" size="md" onClick={handleResetFilters}>
            {t('resetFilters', 'Reset filters')}
          </Button>
        </div>
      </div>

      <section className={styles.recordsCard}>
        <div className={styles.recordsHeader}>
          <h2 className={styles.recordsTitle}>{t('referralQueueTitle', 'Referral Queue')}</h2>
          <p className={styles.recordsSubtitle}>
            {t('referralQueueSubtitle', 'Review incoming requests and take the appropriate action')}
          </p>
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

        {actionError && (
          <InlineNotification
            kind="error"
            lowContrast
            title={t('error', 'Error')}
            subtitle={actionError}
            onCloseButtonClick={() => setActionError('')}
          />
        )}

        {isLoading ? (
          <DataTableSkeleton columnCount={headers.length} rowCount={5} showHeader={false} showToolbar={false} />
        ) : (
          <div className={styles.tableWrapper}>
            <DataTable rows={rows} headers={headers} isSortable size="lg">
              {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps }) => (
                <TableContainer>
                  <Table {...getTableProps()}>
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
                      {tableRows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={headers.length} className={styles.emptyRow}>
                            {t('noIncomingReferralsFound', 'No incoming referral orders match the selected filters.')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        tableRows.map((row) => {
                          const order = orderByUuid.get(row.id);
                          if (!order) {
                            return null;
                          }
                          const statusKey = getIncomingReferralStatusKey(order.fulfillerStatus);
                          const priority = getPriorityLabel(order.urgency, t);
                          const receivedDate = order.dateActivated
                            ? formatDate(parseDate(order.dateActivated), { mode: 'standard', time: false })
                            : '—';

                          return (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              <TableCell>
                                <div className={styles.patientCell}>
                                  <span className={styles.referralCode}>
                                    {order.orderNumber || order.uuid.slice(0, 8).toUpperCase()}
                                  </span>
                                  <span className={styles.patientName}>{getReferralPatientName(order)}</span>
                                  <span className={styles.patientId}>{getReferralPatientIdentifier(order)}</span>
                                </div>
                              </TableCell>
                              <TableCell>{order.referredToLocation?.display || '—'}</TableCell>
                              <TableCell>{getReferralProviderName(order.orderer)}</TableCell>
                              <TableCell>
                                <span className={priority.className}>{priority.label}</span>
                              </TableCell>
                              <TableCell>{receivedDate}</TableCell>
                              <TableCell>
                                <span className={classNames(styles.statusPill, getStatusPillClass(statusKey))}>
                                  {getStatusText(statusKey, t)}
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className={styles.actionsCell}>
                                  <Button kind="tertiary" size="sm" onClick={() => handleOpenReview(order.uuid)}>
                                    {t('reviewAction', 'Review')}
                                  </Button>
                                  {(statusKey === 'accepted' ||
                                    statusKey === 'inProgress' ||
                                    statusKey === 'completed') && (
                                    <div className={styles.completeCheckboxWrap}>
                                      <Checkbox
                                        id={`mark-completed-${order.uuid}`}
                                        labelText={
                                          statusKey === 'completed'
                                            ? t('statusCompleted', 'Completed')
                                            : t('markAsCompleted', 'Mark as completed')
                                        }
                                        checked={statusKey === 'completed'}
                                        disabled={statusKey === 'completed' || completingUuid === order.uuid}
                                        onChange={(_event, { checked }) => {
                                          if (checked && statusKey !== 'completed') {
                                            void handleMarkCompleted(order);
                                          }
                                        }}
                                      />
                                    </div>
                                  )}
                                </div>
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
      </section>

      <Modal
        open={isCreateModalOpen}
        modalHeading={t('selectPatientForReferralTitle', 'Select Patient for Referral')}
        primaryButtonText={t('openPatientOrders', 'Open Patient Orders')}
        secondaryButtonText={t('cancel', 'Cancel')}
        primaryButtonDisabled={!selectedPatient}
        onRequestClose={() => setIsCreateModalOpen(false)}
        onRequestSubmit={handleGoToPatientOrders}
      >
        <p className={styles.modalHint}>
          {t(
            'selectPatientForReferralHint',
            'Search for a patient to open their Order Basket and create a new referral order.',
          )}
        </p>
        <ComboBox
          id="create-referral-patient-picker"
          titleText={t('patientSearchLabel', 'Patient Name *')}
          placeholder={t('searchPatientPlaceholder', 'Search patient by name or ID...')}
          items={searchedPatients}
          itemToString={(item: SearchablePatient | null) =>
            item ? `${item.name} (${item.identifier})` : ''
          }
          selectedItem={selectedPatient}
          onInputChange={(text: string) => setPatientQuery(text || '')}
          onChange={({ selectedItem }: { selectedItem: SearchablePatient | null }) =>
            setSelectedPatient(selectedItem ?? null)
          }
        />
      </Modal>
    </div>
  );
};

export default IncomingReferralsPage;

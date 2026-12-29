import React, { useCallback, useMemo, useState } from 'react';
import {
  Button,
  DataTableSkeleton,
  InlineNotification,
  Layer,
  Modal,
  OverflowMenu,
  OverflowMenuItem,
  ProgressIndicator,
  ProgressStep,
  Search,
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
import { AddIcon, formatDate, launchWorkspace2, usePagination, usePatient, useVisit } from '@openmrs/esm-framework';
import { CardHeader, PatientChartPagination, useOrderBasket } from '@openmrs/esm-patient-common-lib';
import {
  buildReferralBasketItemFromOrder,
  prepReferralOrderPostData,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
  type ReferralOrderWithTarget,
} from '../resources/referral-order-post-data';
import {
  getReferralProviderName,
  getReferralStatusKey,
  type ReferralFulfillerStatus,
  type ReferralOrderSummary,
  usePatientReferralOrders,
} from '../resources/referral-orders.resource';
import styles from './patient-referrals-dashboard.scss';

export interface PatientReferralsDashboardProps {
  patientUuid: string;
}

function isPastReferral(status?: ReferralFulfillerStatus): boolean {
  return status === 'COMPLETED' || status === 'DECLINED' || status === 'EXCEPTION';
}

function getProgressIndex(status?: ReferralFulfillerStatus): number {
  switch (status) {
    case 'COMPLETED':
      return 3;
    case 'IN_PROGRESS':
    case 'ON_HOLD':
    case 'DECLINED':
    case 'EXCEPTION':
      return 2;
    default:
      return 1;
  }
}

export const PatientReferralsDashboard: React.FC<PatientReferralsDashboardProps> = ({ patientUuid }) => {
  const { t } = useTranslation();
  const { patient } = usePatient(patientUuid);
  const { activeVisit } = useVisit(patientUuid);
  const { referrals, error, isLoading } = usePatientReferralOrders(patientUuid, 100);
  const { orders: basketOrders, setOrders: setBasketOrders } = useOrderBasket<ReferralOrderBasketItem>(
    patient,
    REFERRAL_ORDER_TYPE_UUID,
    prepReferralOrderPostData,
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReferral, setSelectedReferral] = useState<ReferralOrderSummary | null>(null);
  const [activePageSize, setActivePageSize] = useState(5);
  const [pastPageSize, setPastPageSize] = useState(5);

  const filteredReferrals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return referrals;
    }
    return referrals.filter((order) => {
      const orderNum = (order.orderNumber || '').toLowerCase();
      const dept = (order.referredToLocation?.display || '').toLowerCase();
      const doctor = getReferralProviderName(order.referredToProvider).toLowerCase();
      const reason = (order.orderReasonNonCoded || '').toLowerCase();
      return orderNum.includes(q) || dept.includes(q) || doctor.includes(q) || reason.includes(q);
    });
  }, [referrals, searchQuery]);

  const activeReferrals = useMemo(
    () => filteredReferrals.filter((order) => !isPastReferral(order.fulfillerStatus)),
    [filteredReferrals],
  );
  const pastReferrals = useMemo(
    () => filteredReferrals.filter((order) => isPastReferral(order.fulfillerStatus)),
    [filteredReferrals],
  );

  const {
    results: paginatedActiveReferrals,
    goTo: goToActivePage,
    currentPage: activeCurrentPage,
  } = usePagination(activeReferrals, activePageSize);

  const {
    results: paginatedPastReferrals,
    goTo: goToPastPage,
    currentPage: pastCurrentPage,
  } = usePagination(pastReferrals, pastPageSize);

  const handleLaunchAddReferral = useCallback(() => {
    const visitContext = activeVisit ?? null;
    const windowProps = { patient, patientUuid, visitContext };
    const groupProps = { showPatientBanner: 'tabletOnly' as const, patient, patientUuid, activeVisit: visitContext };
    void launchWorkspace2('referrals-app-add-order-workspace', {}, windowProps, groupProps);
  }, [patient, patientUuid, activeVisit]);

  const handleModifyReferral = useCallback(
    (order: ReferralOrderSummary) => {
      const targetOrder = order as unknown as ReferralOrderWithTarget;
      const basketItem = buildReferralBasketItemFromOrder(targetOrder, 'REVISE');
      const visitContext = targetOrder.encounter?.visit ?? activeVisit ?? null;
      const windowProps = { patient, patientUuid, visitContext };
      const groupProps = { showPatientBanner: 'tabletOnly' as const, patient, patientUuid, activeVisit: visitContext };
      void launchWorkspace2('referrals-app-add-order-workspace', { order: basketItem }, windowProps, groupProps);
    },
    [patient, patientUuid, activeVisit],
  );

  const handleCancelReferral = useCallback(
    (order: ReferralOrderSummary) => {
      const targetOrder = order as unknown as ReferralOrderWithTarget;
      const discontinueItem = buildReferralBasketItemFromOrder(targetOrder, 'DISCONTINUE');
      const visitContext = targetOrder.encounter?.visit ?? activeVisit ?? null;
      const filteredBasket = basketOrders.filter(
        (item) => item.previousOrder !== order.uuid && item.uuid !== order.uuid,
      );
      setBasketOrders([...filteredBasket, discontinueItem]);
      launchWorkspace2(
        'order-basket',
        {},
        { patient, patientUuid, visitContext },
        { showPatientBanner: 'tabletOnly', patient, patientUuid, activeVisit: visitContext },
      );
    },
    [basketOrders, setBasketOrders, patient, patientUuid, activeVisit],
  );

  const getStatusTag = useCallback(
    (order: ReferralOrderSummary) => {
      const key = getReferralStatusKey(order.fulfillerStatus);
      switch (key) {
        case 'completed':
          return (
            <Tag type="green" size="sm">
              {t('statusCompleted', 'Completed')}
            </Tag>
          );
        case 'inProgress':
          return (
            <Tag type="blue" size="sm">
              {t('statusInProgress', 'In progress')}
            </Tag>
          );
        case 'onHold':
          return (
            <Tag type="purple" size="sm">
              {t('statusOnHold', 'On hold')}
            </Tag>
          );
        case 'declined':
          return (
            <Tag type="red" size="sm">
              {t('statusDeclined', 'Declined')}
            </Tag>
          );
        case 'exception':
          return (
            <Tag type="red" size="sm">
              {t('statusException', 'Exception')}
            </Tag>
          );
        default:
          return (
            <Tag type="warm-gray" size="sm" className={styles.pendingTag}>
              {t('statusPending', 'Pending')}
            </Tag>
          );
      }
    },
    [t],
  );

  const getPriorityTag = useCallback(
    (urgency?: string) => {
      if (urgency === 'STAT') {
        return (
          <Tag type="red" size="sm">
            {t('urgencyStat', 'Urgent (STAT)')}
          </Tag>
        );
      }
      if (urgency === 'ON_SCHEDULED_DATE') {
        return (
          <Tag type="blue" size="sm">
            {t('urgencyScheduled', 'Scheduled')}
          </Tag>
        );
      }
      return (
        <Tag type="green" size="sm">
          {t('urgencyRoutine', 'Routine')}
        </Tag>
      );
    },
    [t],
  );

  const formatDateValue = useCallback((isoDate?: string | null) => {
    if (!isoDate) {
      return '—';
    }
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }
    return formatDate(parsed, { mode: 'standard', time: false });
  }, []);

  const renderReferralsTable = (
    rows: Array<ReferralOrderSummary>,
    totalItems: number,
    currentPage: number,
    pageSize: number,
    onPageChange: (page: number, nextSize: number) => void,
    isActiveSection: boolean,
  ) => {
    if (totalItems === 0) {
      return (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>
            {isActiveSection
              ? t('noActiveReferrals', 'There are no active referrals to display for this patient')
              : t('noPastReferrals', 'There are no past referrals to display for this patient')}
          </p>
        </div>
      );
    }

    return (
      <TableContainer>
        <Table size="md" useZebraStyles>
          <TableHead>
            <TableRow>
              <TableHeader>{t('startDateHeader', 'Start date')}</TableHeader>
              <TableHeader>{t('referralDetailsHeader', 'Details')}</TableHeader>
              <TableHeader>{t('clinicalReason', 'Clinical reason')}</TableHeader>
              <TableHeader>{t('referringDoctor', 'Referring doctor')}</TableHeader>
              <TableHeader>{t('priority', 'Priority')}</TableHeader>
              <TableHeader>{t('status', 'Status')}</TableHeader>
              <TableHeader className={styles.actionsHeader} aria-label={t('actionsMenu', 'Actions menu')} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((order) => {
              const alreadyInBasket = basketOrders.some(
                (item) => item.previousOrder === order.uuid || item.uuid === order.uuid,
              );
              return (
              <TableRow key={order.uuid}>
                <TableCell>{formatDateValue(order.dateActivated)}</TableCell>
                <TableCell>
                  <div className={styles.detailsCell}>
                    <span className={styles.departmentName}>
                      {order.referredToLocation?.display || t('referralsHeading', 'Referrals')}
                    </span>
                    <span className={styles.detailsSub}>{getReferralProviderName(order.referredToProvider)}</span>
                  </div>
                </TableCell>
                <TableCell className={styles.reasonCell}>{order.orderReasonNonCoded || '—'}</TableCell>
                <TableCell>{getReferralProviderName(order.orderer)}</TableCell>
                <TableCell>{getPriorityTag(order.urgency)}</TableCell>
                <TableCell>{getStatusTag(order)}</TableCell>
                <TableCell className={styles.actionsCell}>
                  <Layer>
                    <OverflowMenu
                      aria-label={t('actionsMenu', 'Actions menu')}
                      iconDescription={t('actionsMenu', 'Actions menu')}
                      menuOptionsClass={styles.overflowMenuList}
                      align="left"
                      flipped
                      size="sm"
                    >
                      <OverflowMenuItem
                        itemText={t('viewDetails', 'View details')}
                        onClick={() => setSelectedReferral(order)}
                      />
                      {isActiveSection && (
                        <OverflowMenuItem
                          itemText={t('modifyOrder', 'Modify order')}
                          disabled={alreadyInBasket}
                          onClick={() => handleModifyReferral(order)}
                        />
                      )}
                      {isActiveSection && (
                        <OverflowMenuItem
                          hasDivider
                          isDelete
                          itemText={t('cancelOrder', 'Cancel order')}
                          disabled={alreadyInBasket}
                          onClick={() => handleCancelReferral(order)}
                        />
                      )}
                    </OverflowMenu>
                  </Layer>
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <PatientChartPagination
          currentItems={rows.length}
          totalItems={totalItems}
          pageNumber={currentPage}
          pageSize={pageSize}
          onPageNumberChange={({ page, pageSize: nextSize }: { page: number; pageSize?: number }) =>
            onPageChange(page, nextSize ?? pageSize)
          }
        />
      </TableContainer>
    );
  };

  return (
    <div className={styles.dashboardStack}>
      {error && (
        <InlineNotification
          kind="error"
          title={t('errorLoadingReferrals', 'Error loading referrals')}
          subtitle={t('tryAgainLater', 'Please try refreshing the page.')}
          lowContrast
        />
      )}

      <div className={styles.widgetCard}>
        <CardHeader title={t('activeReferralsHeading', 'Active Referrals')}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={(props) => <AddIcon size={16} {...props} />}
            onClick={handleLaunchAddReferral}
          >
            {t('add', 'Add')}
          </Button>
        </CardHeader>

        <div className={styles.searchBar}>
          <Search
            id="patient-referrals-search"
            labelText={t('searchPatientReferrals', 'Search patient referrals')}
            placeholder={t('searchPatientReferralsPlaceholder', 'Search by order #, department, doctor, or reason...')}
            value={searchQuery}
            size="md"
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
          />
        </div>

        {isLoading ? (
          <DataTableSkeleton columnCount={5} rowCount={3} showHeader={false} showToolbar={false} />
        ) : (
          renderReferralsTable(
            paginatedActiveReferrals,
            activeReferrals.length,
            activeCurrentPage,
            activePageSize,
            (page, nextSize) => {
              if (nextSize !== activePageSize) {
                setActivePageSize(nextSize);
              }
              goToActivePage(page);
            },
            true,
          )
        )}
      </div>

      <div className={styles.widgetCard}>
        <CardHeader title={t('pastReferralsHeading', 'Past Referrals')}>{null}</CardHeader>

        {isLoading ? (
          <DataTableSkeleton columnCount={5} rowCount={2} showHeader={false} showToolbar={false} />
        ) : (
          renderReferralsTable(
            paginatedPastReferrals,
            pastReferrals.length,
            pastCurrentPage,
            pastPageSize,
            (page, nextSize) => {
              if (nextSize !== pastPageSize) {
                setPastPageSize(nextSize);
              }
              goToPastPage(page);
            },
            false,
          )
        )}
      </div>

      <Modal
        open={Boolean(selectedReferral)}
        modalHeading={
          selectedReferral
            ? `${selectedReferral.orderNumber || ''} — ${selectedReferral.referredToLocation?.display || t('referralsHeading', 'Referrals')}`
            : ''
        }
        passiveModal
        onRequestClose={() => setSelectedReferral(null)}
      >
        {selectedReferral && (
          <div className={styles.modalBody}>
            <div className={styles.progressSection}>
              <span className={styles.detailLabel}>{t('referralProgress', 'Referral progress')}</span>
              <ProgressIndicator currentIndex={getProgressIndex(selectedReferral.fulfillerStatus)} spaceEqually>
                <ProgressStep label={t('stepOrdered', 'Ordered')} />
                <ProgressStep label={t('statusPending', 'Pending')} />
                <ProgressStep
                  label={
                    selectedReferral.fulfillerStatus === 'DECLINED'
                      ? t('statusDeclined', 'Declined')
                      : t('statusInProgress', 'In progress')
                  }
                  invalid={selectedReferral.fulfillerStatus === 'DECLINED'}
                />
                <ProgressStep label={t('statusCompleted', 'Completed')} />
              </ProgressIndicator>
            </div>

            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{t('departmentHeader', 'Department')}</span>
                <span className={styles.detailValue}>{selectedReferral.referredToLocation?.display || '—'}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{t('referredTo', 'Referred to')}</span>
                <span className={styles.detailValue}>
                  {getReferralProviderName(selectedReferral.referredToProvider)}
                </span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{t('referringDoctor', 'Referring doctor')}</span>
                <span className={styles.detailValue}>{getReferralProviderName(selectedReferral.orderer)}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{t('date', 'Date')}</span>
                <span className={styles.detailValue}>{formatDateValue(selectedReferral.dateActivated)}</span>
              </div>
            </div>

            <div className={styles.detailBlock}>
              <span className={styles.detailLabel}>{t('reasonForReferral', 'Clinical reason')}</span>
              <p className={styles.detailText}>{selectedReferral.orderReasonNonCoded || '—'}</p>
            </div>

            {selectedReferral.instructions && (
              <div className={styles.detailBlock}>
                <span className={styles.detailLabel}>{t('clinicalNotes', 'Clinical Notes & Patient History')}</span>
                <p className={styles.detailText}>{selectedReferral.instructions}</p>
              </div>
            )}

            {selectedReferral.fulfillerComment && (
              <div className={styles.detailBlock}>
                <span className={styles.detailLabel}>{t('fulfillerResponse', 'Receiving Team Response')}</span>
                <p className={styles.detailText}>{selectedReferral.fulfillerComment}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PatientReferralsDashboard;

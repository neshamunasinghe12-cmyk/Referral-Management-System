import React, { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames';
import {
  Button,
  Checkbox,
  DataTableSkeleton,
  Dropdown,
  InlineNotification,
  TextArea,
} from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useSWRConfig } from 'swr';
import { formatDate, parseDate, showSnackbar } from '@openmrs/esm-framework';
import {
  buildReferralOrdersUrl,
  buildReviewerComment,
  getIncomingReferralStatusKey,
  getReferralInitials,
  getReferralPatientIdentifier,
  getReferralPatientName,
  getReferralProviderName,
  parseReviewerComment,
  type ReferralFulfillerStatus,
  updateReferralOrderFulfillerDetails,
  useReferralOrder,
} from '../../resources/referral-orders.resource';
import { getProviderLabel, type ReferralProvider, useReferralProviders } from '../../resources/referral-providers.resource';
import { useCounterReferrals, indexCounterReferralsByOrderUuid } from '../../resources/counter-referrals.resource';
import styles from './review-incoming-referral-page.scss';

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
      return t('statusAcceptedLabel', 'Accepted');
    case 'rejected':
      return t('statusRejectedLabel', 'Rejected');
    case 'inProgress':
      return t('statusInProgress', 'In progress');
    case 'completed':
      return t('statusCompleted', 'Completed');
    case 'exception':
      return t('statusException', 'Exception');
    default:
      return t('statusPendingReviewTitle', 'Pending Review');
  }
}

function getPriorityMeta(urgency: string | undefined, t: (key: string, fallback: string) => string): {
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

export const ReviewIncomingReferralPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { uuid } = useParams<{ uuid: string }>();
  const { mutate: globalMutate } = useSWRConfig();

  const { order, error, isLoading, mutate } = useReferralOrder(uuid);
  const { providers } = useReferralProviders(order?.referredToLocation?.uuid || undefined);
  const { counterReferrals } = useCounterReferrals(100);

  const parsedComment = useMemo(() => parseReviewerComment(order?.fulfillerComment), [order?.fulfillerComment]);

  const [reviewerNotes, setReviewerNotes] = useState<string>('');
  const [selectedClinicianUuid, setSelectedClinicianUuid] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string>('');

  useEffect(() => {
    if (!order) {
      return;
    }
    setReviewerNotes(parsedComment.notes);
    setSelectedClinicianUuid(order.referredToProvider?.uuid || '');
  }, [order, parsedComment.notes]);

  const clinicianItems = useMemo(
    () => [
      { uuid: '', label: t('selectReceivingClinician', 'Select receiving clinician') },
      ...providers.map((provider: ReferralProvider) => ({
        uuid: provider.uuid,
        label: getProviderLabel(provider),
      })),
    ],
    [providers, t],
  );

  const selectedClinicianItem = useMemo(() => {
    const found = clinicianItems.find((item) => item.uuid === selectedClinicianUuid);
    if (found) {
      return found;
    }
    if (order?.referredToProvider?.uuid) {
      return {
        uuid: order.referredToProvider.uuid,
        label: getReferralProviderName(order.referredToProvider),
      };
    }
    return clinicianItems[0];
  }, [clinicianItems, selectedClinicianUuid, order?.referredToProvider]);

  const existingCounterReferral = useMemo(() => {
    if (!order?.uuid) {
      return null;
    }
    return indexCounterReferralsByOrderUuid(counterReferrals).get(order.uuid) ?? null;
  }, [counterReferrals, order?.uuid]);

  const handleDecision = useCallback(
    async (targetStatus: Exclude<ReferralFulfillerStatus, null>) => {
      if (!order?.uuid) {
        return;
      }
      setIsSubmitting(true);
      setActionError('');
      try {
        const assignedName =
          selectedClinicianItem?.uuid && selectedClinicianItem.uuid !== order.referredToProvider?.uuid
            ? selectedClinicianItem.label
            : selectedClinicianItem?.uuid
              ? selectedClinicianItem.label
              : parsedComment.assignedClinicianName;
        const commentPayload = buildReviewerComment(reviewerNotes, assignedName);

        await updateReferralOrderFulfillerDetails(order.uuid, targetStatus, commentPayload);
        await Promise.all([mutate(), globalMutate(buildReferralOrdersUrl(100))]);

        showSnackbar({
          title:
            targetStatus === 'RECEIVED'
              ? t('referralAcceptedSuccess', 'Referral accepted')
              : targetStatus === 'COMPLETED'
                ? t('referralCompletedSuccess', 'Referral marked as completed')
                : t('referralRejectedSuccess', 'Referral rejected'),
          kind: 'success',
        });
      } catch (err: any) {
        const message =
          err?.responseBody?.error?.message ||
          err?.message ||
          t('referralDecisionUpdateFailed', 'Unable to update referral status. Please try again.');
        setActionError(message);
      } finally {
        setIsSubmitting(false);
      }
    },
    [order, selectedClinicianItem, parsedComment.assignedClinicianName, reviewerNotes, mutate, globalMutate, t],
  );

  const handleCreateCounterReferral = useCallback(() => {
    if (!order?.uuid) {
      return;
    }
    navigate(`/counter-referrals/create?referralId=${encodeURIComponent(order.uuid)}`);
  }, [navigate, order?.uuid]);

  if (isLoading) {
    return (
      <div className={styles.pageContainer}>
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={5} columnCount={4} />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.pageHeader}>
          <div>
            <h1 className={styles.pageTitle}>{t('reviewIncomingReferralTitle', 'Review Incoming Referral')}</h1>
          </div>
          <Button kind="tertiary" size="md" onClick={() => navigate('/incoming-referrals')}>
            {`← ${t('incomingReferralsNav', 'Incoming Referrals')}`}
          </Button>
        </div>
        <InlineNotification
          kind="error"
          lowContrast
          title={t('error', 'Error')}
          subtitle={error?.message || t('incomingReferralNotFound', 'Referral order could not be loaded.')}
        />
      </div>
    );
  }

  const patientName = getReferralPatientName(order);
  const patientId = getReferralPatientIdentifier(order);
  const referralCode = order.orderNumber || order.uuid.slice(0, 8).toUpperCase();
  const receivedDate = order.dateActivated
    ? formatDate(parseDate(order.dateActivated), { mode: 'standard', time: false })
    : '—';
  const receivingDept = order.referredToLocation?.display || t('notProvided', 'Not provided');
  const referringDept = order.encounter?.location?.display || t('notProvided', 'Not provided');
  const referringClinician = getReferralProviderName(order.orderer);
  const assignedClinicianDisplay =
    parsedComment.assignedClinicianName ||
    (order.referredToProvider ? getReferralProviderName(order.referredToProvider) : t('notProvided', 'Not provided'));
  const priority = getPriorityMeta(order.urgency, t);
  const statusKey = getIncomingReferralStatusKey(order.fulfillerStatus);
  const reasonText =
    order.orderReasonNonCoded?.trim() || t('referralReasonNotProvided', 'Not provided in the available referral summary.');
  const extraClinicalNotes =
    order.instructions?.trim() && order.instructions.trim() !== order.orderReasonNonCoded?.trim()
      ? order.instructions.trim()
      : '';

  return (
    <div className={styles.pageContainer}>
      <p className={styles.breadcrumb}>
        {t('reviewIncomingReferralBreadcrumb', 'Workspace / Referrals / Incoming Referrals / Review')}
      </p>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('reviewIncomingReferralTitle', 'Review Incoming Referral')}</h1>
          <p className={styles.pageSubtitle}>
            {t('reviewIncomingReferralSubtitle', 'Review the referral details and record a decision')}
          </p>
        </div>

        <Button kind="tertiary" size="md" onClick={() => navigate('/incoming-referrals')}>
          {`← ${t('incomingReferralsNav', 'Incoming Referrals')}`}
        </Button>
      </div>

      {actionError && (
        <InlineNotification
          kind="error"
          lowContrast
          title={t('error', 'Error')}
          subtitle={actionError}
          onCloseButtonClick={() => setActionError('')}
        />
      )}

      <section className={styles.summaryStrip}>
        <div className={styles.patientIdentity}>
          <div className={styles.avatarCircle}>{getReferralInitials(patientName)}</div>
          <div>
            <h2 className={styles.patientNameHeading}>{patientName}</h2>
            <p className={styles.patientMetaLine}>
              {t('patientIdPrefix', 'Patient ID: {{id}}', { id: patientId })}
            </p>
            <p className={styles.referralIdLine}>
              {t('referralIdPrefix', 'Referral ID: {{id}}', { id: referralCode })}
            </p>
          </div>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('receivedDateUpper', 'RECEIVED DATE')}</span>
          <span className={styles.metaValue}>{receivedDate}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('departmentUpper', 'DEPARTMENT')}</span>
          <span className={styles.metaValue}>{receivingDept}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('priorityUpper', 'PRIORITY')}</span>
          <span className={classNames(styles.metaValue, priority.className)}>{priority.label}</span>
        </div>

        <div className={styles.statusCell}>
          <span className={classNames(styles.statusPill, getStatusPillClass(statusKey))}>
            {getStatusText(statusKey, t)}
          </span>
        </div>
      </section>

      <div className={styles.mainGrid}>
        <div className={styles.columnStack}>
          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('referralInformationTitle', 'Referral Information')}</h2>
              <p className={styles.cardSubtitle}>
                {t('referralInformationSubtitle', 'Details submitted by the referring clinician')}
              </p>
            </div>

            <div className={styles.infoGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralIdUpper', 'REFERRAL ID')}</span>
                <span className={classNames(styles.metaValue, styles.referralIdValue)}>{referralCode}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('dateReceivedUpper', 'DATE RECEIVED')}</span>
                <span className={styles.metaValue}>{receivedDate}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('priorityUpper', 'PRIORITY')}</span>
                <span className={classNames(styles.metaValue, priority.className)}>{priority.label}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referringClinicianUpper', 'REFERRING CLINICIAN')}</span>
                <span className={styles.metaValue}>{referringClinician}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referringDepartmentUpper', 'REFERRING DEPARTMENT')}</span>
                <span className={styles.metaValue}>{referringDept}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('receivingDepartmentUpper', 'RECEIVING DEPARTMENT')}</span>
                <span className={styles.metaValue}>{receivingDept}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralTypeUpper', 'REFERRAL TYPE')}</span>
                <span className={styles.metaValue}>{t('referralOrderTypeLabel', 'Referral Order')}</span>
              </div>

              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('receivingClinicianUpper', 'RECEIVING CLINICIAN')}</span>
                <span className={styles.metaValue}>{assignedClinicianDisplay}</span>
              </div>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('clinicalInformationTitle', 'Clinical Information')}</h2>
              <p className={styles.cardSubtitle}>
                {t('clinicalInformationSubtitle', 'Clinical details provided with the incoming referral')}
              </p>
            </div>

            <div className={styles.clinicalDivider}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralReasonUpper', 'REFERRAL REASON')}</span>
                <p className={styles.clinicalText}>{reasonText}</p>
              </div>

              {extraClinicalNotes && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{t('clinicalNotesUpper', 'CLINICAL NOTES')}</span>
                  <p className={styles.clinicalText}>{extraClinicalNotes}</p>
                </div>
              )}

              <p className={styles.clinicalHint}>
                {t('clinicalInformationHint', 'Review the original referral record for any additional clinical notes.')}
              </p>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('reviewerNotesTitle', 'Reviewer Notes')}</h2>
              <p className={styles.cardSubtitle}>
                {t('reviewerNotesSubtitle', 'Record comments or the reason for your decision')}
              </p>
            </div>

            <TextArea
              id="reviewer-notes"
              labelText=""
              placeholder={t('reviewerNotesPlaceholder', 'Enter reviewer notes...')}
              rows={3}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
            />
          </section>
        </div>

        <div className={styles.columnStack}>
          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('reviewDecisionTitle', 'Review & Decision')}</h2>
              <p className={styles.cardSubtitle}>
                {t('reviewDecisionSubtitle', 'Choose the appropriate action for this referral')}
              </p>
            </div>

            <div className={styles.decisionActions}>
              <Button
                kind="primary"
                size="md"
                className={styles.fullWidthBtn}
                disabled={isSubmitting || statusKey === 'accepted' || statusKey === 'completed'}
                onClick={() => void handleDecision('RECEIVED')}
              >
                {`✓ ${t('acceptReferralButton', 'Accept Referral')}`}
              </Button>

              <Button
                kind="tertiary"
                size="md"
                className={styles.rejectButton}
                disabled={isSubmitting || statusKey === 'rejected' || statusKey === 'completed'}
                onClick={() => void handleDecision('DECLINED')}
              >
                {`× ${t('rejectReferralButton', 'Reject Referral')}`}
              </Button>
            </div>

            {(statusKey === 'accepted' || statusKey === 'inProgress' || statusKey === 'completed') && (
              <div
                className={classNames(styles.completionBox, {
                  [styles.completionBoxDone]: statusKey === 'completed',
                })}
              >
                <Checkbox
                  id="mark-referral-completed"
                  labelText={t('markAsCompleted', 'Mark as completed')}
                  checked={statusKey === 'completed'}
                  disabled={isSubmitting || statusKey === 'completed'}
                  onChange={(_event, { checked }) => {
                    if (checked && statusKey !== 'completed') {
                      void handleDecision('COMPLETED');
                    }
                  }}
                />
                <p className={styles.completionHint}>
                  {statusKey === 'completed'
                    ? t('referralCompletedHint', 'This referral has been marked as completed.')
                    : t('markAsCompletedHint', 'Tick once the consultation or referral service has been completed.')}
                </p>
              </div>
            )}

            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('assignClinicianUpper', 'ASSIGN CLINICIAN')}</span>
              <Dropdown
                id="assign-clinician-dropdown"
                titleText=""
                label={t('selectReceivingClinician', 'Select receiving clinician')}
                items={clinicianItems}
                itemToString={(item: { uuid: string; label: string } | null) => item?.label || ''}
                selectedItem={selectedClinicianItem}
                onChange={({ selectedItem }: { selectedItem: { uuid: string; label: string } | null }) =>
                  setSelectedClinicianUuid(selectedItem?.uuid || '')
                }
              />
            </div>

            <div className={styles.counterReferralDivider}>
              <Button
                kind="secondary"
                size="md"
                className={styles.fullWidthBtn}
                onClick={handleCreateCounterReferral}
              >
                {t('createCounterReferralButton', 'Create Counter Referral')}
              </Button>
              {existingCounterReferral && (
                <Button
                  kind="ghost"
                  size="sm"
                  className={styles.fullWidthBtn}
                  onClick={() =>
                    navigate(`/counter-referrals/${encodeURIComponent(existingCounterReferral.uuid)}`)
                  }
                >
                  {t('viewExistingCounterReferral', 'View existing counter-referral')}
                </Button>
              )}
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('referralHistoryTitle', 'Referral History')}</h2>
              <p className={styles.cardSubtitle}>
                {t('referralHistorySubtitle', 'Recorded activity for this referral')}
              </p>
            </div>

            <div className={styles.timelineList}>
              <div className={styles.timelineItem}>
                <span className={styles.timelineDot} />
                <div>
                  <p className={styles.timelineTitle}>{t('historyReferralReceivedTitle', 'Referral Received')}</p>
                  <p className={styles.timelineDate}>{receivedDate}</p>
                  <p className={styles.timelineDesc}>
                    {t('historyReferralReceivedDesc', 'Received by the {{department}} department.', {
                      department: receivingDept,
                    })}
                  </p>
                </div>
              </div>

              <div className={styles.timelineItem}>
                <span
                  className={classNames(styles.timelineDot, {
                    [styles.timelineDotRejected]: statusKey === 'rejected',
                  })}
                />
                <div>
                  <p className={styles.timelineTitle}>
                    {statusKey === 'accepted'
                      ? t('historyReferralAcceptedTitle', 'Referral Accepted')
                      : statusKey === 'rejected'
                        ? t('historyReferralRejectedTitle', 'Referral Rejected')
                        : statusKey === 'inProgress'
                          ? t('statusInProgress', 'In progress')
                          : statusKey === 'completed'
                            ? t('historyReferralCompletedTitle', 'Referral Completed')
                            : t('historyAwaitingReviewTitle', 'Awaiting Review')}
                  </p>
                  <p className={styles.timelineDate}>{receivedDate}</p>
                  <p className={styles.timelineDesc}>
                    {statusKey === 'accepted'
                      ? t('historyReferralAcceptedDesc', 'Accepted by the receiving team.')
                      : statusKey === 'rejected'
                        ? t('historyReferralRejectedDesc', 'Rejected by the receiving team.')
                        : statusKey === 'inProgress'
                          ? t('historyReferralInProgressDesc', 'Currently being handled by the receiving team.')
                          : statusKey === 'completed'
                            ? t('historyReferralCompletedDesc', 'Completed by the receiving team.')
                            : t('historyAwaitingReviewDesc', 'Pending review by the receiving team.')}
                  </p>
                  {parsedComment.notes && <p className={styles.timelineDesc}>{parsedComment.notes}</p>}
                </div>
              </div>
            </div>

            <p className={styles.timelineFooterHint}>
              {t('referralHistoryFooterHint', 'Further activity will appear here when recorded.')}
            </p>
          </section>
        </div>
      </div>

      <div className={styles.guidanceBanner}>
        <p className={styles.guidanceTitle}>{t('beforeMakingDecisionTitle', 'Before making a decision')}</p>
        <p className={styles.guidanceText}>
          {t(
            'beforeMakingDecisionText',
            'Check the patient details, clinical information and receiving clinician before accepting or rejecting.',
          )}
        </p>
      </div>
    </div>
  );
};

export default ReviewIncomingReferralPage;

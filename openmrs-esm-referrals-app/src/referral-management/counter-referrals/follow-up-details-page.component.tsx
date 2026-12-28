import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { Button, DataTableSkeleton, InlineNotification, Tag, TextArea } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { showSnackbar, useSession } from '@openmrs/esm-framework';
import { markRecordAsSeen } from '../../resources/seen-records.resource';
import {
  FEEDBACK_REVIEW_CHECKLIST_ITEMS,
  formatCounterReferralDate,
  formatCounterReferralDateTime,
  formatPatientGender,
} from '../../resources/counter-referrals.resource';
import {
  getFollowUpCode,
  getFollowUpCounterReferralCode,
  getFollowUpDepartment,
  getFollowUpPatientName,
  getFollowUpPriorityTagProps,
  getFollowUpResponderName,
  getFollowUpSenderName,
  getFollowUpStatusDisplay,
  isReceivedFollowUp,
  updateCounterReferralFollowUp,
  useCounterReferralFollowUp,
} from '../../resources/counter-referral-followups.resource';
import styles from './counter-referral-details-page.scss';

export const FollowUpDetailsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const session = useSession();
  const { followUpUuid } = useParams<{ followUpUuid: string }>();
  const { followUp, error, isLoading, mutate } = useCounterReferralFollowUp(followUpUuid);
  const [responseNotes, setResponseNotes] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  useEffect(() => {
    if (followUp) {
      markRecordAsSeen(session?.user?.uuid, followUp.uuid, followUp.status);
    }
  }, [followUp, session?.user?.uuid]);

  const handleUpdateStatus = useCallback(
    async (nextStatus: 'ACKNOWLEDGED' | 'COMPLETED') => {
      if (!followUp) {
        return;
      }
      setIsUpdating(true);
      try {
        await updateCounterReferralFollowUp(followUp.uuid, {
          status: nextStatus,
          responseNotes: nextStatus === 'COMPLETED' ? responseNotes.trim() || undefined : undefined,
        });
        await mutate();
        showSnackbar({
          title:
            nextStatus === 'COMPLETED'
              ? t('followUpCompletedSuccess', 'Follow-up completed')
              : t('followUpAcknowledgedSuccess', 'Follow-up acknowledged'),
          kind: 'success',
        });
      } catch (err: any) {
        showSnackbar({
          title: t('followUpUpdateFailed', 'Unable to update follow-up record.'),
          subtitle: err?.responseBody?.error?.message || err?.message,
          kind: 'error',
        });
      } finally {
        setIsUpdating(false);
      }
    },
    [followUp, responseNotes, mutate, t],
  );

  if (isLoading) {
    return (
      <div className={styles.pageContainer}>
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={4} columnCount={4} />
      </div>
    );
  }

  if (error || !followUp) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>{t('followUpDetailsTitle', 'Follow-up Details')}</h1>
          <Button kind="tertiary" size="md" onClick={() => navigate('/counter-referrals')}>
            {`← ${t('backToCounterReferrals', 'Back to Counter-Referrals')}`}
          </Button>
        </div>
        <InlineNotification
          kind="error"
          title={t('error', 'Error')}
          subtitle={error?.message || t('followUpNotFound', 'Follow-up record could not be loaded.')}
          lowContrast
        />
      </div>
    );
  }

  const tabParam = searchParams.get('tab');
  const isReceivedView =
    tabParam === 'received'
      ? true
      : tabParam === 'sent'
        ? false
        : isReceivedFollowUp(followUp, {
            currentUserUuid: session?.user?.uuid ?? null,
            currentProviderUuid: session?.currentProvider?.uuid ?? null,
            sessionLocationUuid: session?.sessionLocation?.uuid ?? null,
          });

  const statusMeta = getFollowUpStatusDisplay(followUp.status, isReceivedView, t);
  const priorityProps = getFollowUpPriorityTagProps(followUp.priority, t);
  const statusClass =
    statusMeta.variant === 'completed' || statusMeta.variant === 'acknowledged'
      ? styles.statusReviewed
      : styles.statusNeedsReview;

  const followUpCode = getFollowUpCode(followUp);
  const counterReferralCode = getFollowUpCounterReferralCode(followUp);
  const patientName = getFollowUpPatientName(followUp);
  const patientId = followUp.patientSummary?.identifier || followUp.patient?.uuid?.slice(0, 8).toUpperCase() || '—';
  const dateOfBirth = followUp.patientSummary?.birthdate
    ? formatCounterReferralDate(followUp.patientSummary.birthdate)
    : t('notProvided', 'Not provided');
  const gender = formatPatientGender(followUp.patientSummary?.gender, t);

  const sendingDepartment = followUp.sendingLocation?.display || '—';
  const receivingDepartment = getFollowUpDepartment(followUp, false);
  const senderName = getFollowUpSenderName(followUp);
  const receivingClinician =
    followUp.receivingProviderName || followUp.receivingProvider?.display || t('receivingTeam', 'Receiving team');
  const responderName = getFollowUpResponderName(followUp, session?.user?.person?.display || session?.user?.display);

  const reviewedChecklistLabels = (followUp.reviewedChecklist || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => {
      const item = FEEDBACK_REVIEW_CHECKLIST_ITEMS.find((entry) => entry.id === id);
      return item ? t(item.labelKey, item.defaultLabel) : id;
    });

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('followUpDetailsTitle', 'Follow-up Details')}</h1>
          <p className={styles.pageSubtitle}>
            {isReceivedView
              ? t('followUpDetailsReceivedSubtitle', 'Review and respond to the incoming follow-up request.')
              : t('followUpDetailsSentSubtitle', 'Track the status and response for your follow-up request.')}
          </p>
        </div>
        <Button kind="tertiary" size="md" onClick={() => navigate('/counter-referrals')}>
          {`← ${t('backToCounterReferrals', 'Back to Counter-Referrals')}`}
        </Button>
      </div>

      <section className={styles.summaryStrip}>
        <div className={styles.idBlock}>
          <span className={styles.metaLabel}>{t('followUpIdUpper', 'FOLLOW-UP ID')}</span>
          <p className={styles.counterReferralCode}>{followUpCode}</p>
          <div className={styles.idBadges}>
            <span className={classNames(styles.statusPill, statusClass)}>{statusMeta.label}</span>
            <Tag type={priorityProps.type}>{priorityProps.label}</Tag>
          </div>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('patientUpper', 'PATIENT')}</span>
          <span className={styles.metaValue}>{patientName}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('patientIdUpper', 'PATIENT ID')}</span>
          <span className={styles.metaValue}>{patientId}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
          <span className={styles.metaValue}>{counterReferralCode}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>
            {isReceivedView ? t('dateReceivedUpper', 'DATE RECEIVED') : t('dateSentUpper', 'DATE SENT')}
          </span>
          <span className={styles.metaValue}>{formatCounterReferralDate(followUp.dateSent)}</span>
        </div>
      </section>

      <div className={styles.twoColGrid}>
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('patientInformationTitle', 'Patient Information')}</h2>
            <p className={styles.cardSubtitle}>
              {t('followUpPatientSubtitle', 'Patient details associated with this follow-up record.')}
            </p>
          </div>
          <div className={styles.cardSubGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('fullNameUpper', 'FULL NAME')}</span>
              <span className={styles.metaValue}>{patientName}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('patientIdentifierUpper', 'PATIENT IDENTIFIER')}</span>
              <span className={styles.metaValue}>{patientId}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('dateOfBirthUpper', 'DATE OF BIRTH')}</span>
              <span className={styles.metaValue}>{dateOfBirth}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('genderUpper', 'GENDER')}</span>
              <span className={styles.metaValue}>{gender}</span>
            </div>
          </div>
        </section>

        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('linkedCounterReferralTitle', 'Linked Counter-Referral')}</h2>
            <p className={styles.cardSubtitle}>
              {t('linkedCounterReferralSubtitle', 'Clinical teams and original counter-referral linked to this follow-up.')}
            </p>
          </div>
          <div className={styles.cardSubGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
              <span className={styles.metaValue}>{counterReferralCode}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('requestedByUpper', 'REQUESTED BY')}</span>
              <span className={styles.metaValue}>{senderName}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('sendingDepartmentUpper', 'SENDING DEPARTMENT')}</span>
              <span className={styles.metaValue}>{sendingDepartment}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('receivingDepartmentUpper', 'RECEIVING DEPARTMENT')}</span>
              <span className={styles.metaValue}>{receivingDepartment}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('receivingClinicianUpper', 'RECEIVING CLINICIAN')}</span>
              <span className={styles.metaValue}>{receivingClinician}</span>
            </div>
          </div>
          {followUp.counterReferralSummary?.clinicalFindings && (
            <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
              <span className={styles.metaLabel}>
                {t('counterReferralClinicalSummaryUpper', 'COUNTER-REFERRAL CLINICAL FINDINGS')}
              </span>
              <p className={styles.findingText}>{followUp.counterReferralSummary.clinicalFindings}</p>
            </div>
          )}
        </section>
      </div>

      <section className={styles.sectionCard}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('followUpRequestDetailsTitle', 'Follow-up Request Details')}</h2>
          <p className={styles.cardSubtitle}>
            {t('followUpRequestDetailsUpdatedSubtitle', 'Follow-up note, priority, and reviewed feedback items.')}
          </p>
        </div>

        <div className={styles.findingBlock}>
          <span className={styles.metaLabel}>{t('followUpNoteUpper', 'FOLLOW-UP NOTE')}</span>
          <p className={styles.findingText}>{followUp.followUpNotes || t('notProvided', 'Not provided')}</p>

          <div className={styles.clinicalMetaRow}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('priorityUpper', 'PRIORITY')}</span>
              <div>
                <Tag type={priorityProps.type}>{priorityProps.label}</Tag>
              </div>
            </div>
          </div>
        </div>

        {reviewedChecklistLabels.length > 0 && (
          <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
            <span className={styles.metaLabel}>{t('feedbackItemsReviewedUpper', 'FEEDBACK ITEMS REVIEWED')}</span>
            <div className={styles.checklistTags}>
              {reviewedChecklistLabels.map((label) => (
                <span key={label} className={styles.checklistBadge}>
                  {`✓ ${label}`}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {isReceivedView && followUp.status !== 'COMPLETED' && (
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('respondToFollowUpTitle', 'Respond to Follow-up')}</h2>
            <p className={styles.cardSubtitle}>
              {t('respondToFollowUpSubtitle', 'Acknowledge receipt or record the completed follow-up outcome.')}
            </p>
          </div>
          <TextArea
            id="follow-up-response-notes"
            labelText={t('followUpResponseNotesLabel', 'Follow-up Response / Outcome Notes')}
            placeholder={t(
              'followUpResponseNotesPlaceholder',
              'Enter clinical follow-up outcome, appointment scheduled, or advice for the referring team...',
            )}
            rows={3}
            value={responseNotes}
            onChange={(event) => setResponseNotes(event.target.value)}
          />
          <div className={styles.footerActions}>
            {followUp.status === 'REQUESTED' && (
              <Button
                kind="secondary"
                size="md"
                disabled={isUpdating}
                onClick={() => void handleUpdateStatus('ACKNOWLEDGED')}
              >
                {isUpdating ? t('updating', 'Updating...') : t('acknowledgeFollowUp', 'Acknowledge')}
              </Button>
            )}
            <Button
              kind="primary"
              size="md"
              disabled={isUpdating}
              onClick={() => void handleUpdateStatus('COMPLETED')}
            >
              {isUpdating ? t('updating', 'Updating...') : t('completeFollowUp', 'Complete follow-up')}
            </Button>
          </div>
        </section>
      )}

      {(followUp.status === 'COMPLETED' || followUp.responseNotes) && (
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('followUpResponseTitle', 'Follow-up Response')}</h2>
            <p className={styles.cardSubtitle}>
              {t('followUpResponseSubtitle', 'Outcome recorded by the receiving clinical team.')}
            </p>
          </div>
          <div className={styles.clinicalMetaRow}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('respondedByUpper', 'RESPONDED BY')}</span>
              <span className={styles.metaValue}>{responderName}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('respondedOnUpper', 'RESPONDED ON')}</span>
              <span className={styles.metaValue}>{formatCounterReferralDateTime(followUp.dateResponded)}</span>
            </div>
          </div>
          {followUp.responseNotes && (
            <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
              <span className={styles.metaLabel}>{t('responseNotesUpper', 'RESPONSE NOTES')}</span>
              <p className={styles.findingText}>{followUp.responseNotes}</p>
            </div>
          )}
        </section>
      )}

      <section className={styles.sectionCard}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('activityHistoryTitle', 'Activity History')}</h2>
          <p className={styles.cardSubtitle}>
            {t('followUpActivitySubtitle', 'Recorded events for this follow-up record.')}
          </p>
        </div>
        <div className={styles.activityList}>
          <div className={styles.activityItem}>
            <span className={styles.activityDot} aria-hidden="true" />
            <div>
              <p className={styles.activityTitle}>{t('followUpRequestedEvent', 'Follow-up requested')}</p>
              <p className={styles.activityMeta}>
                {`${formatCounterReferralDateTime(followUp.dateSent)} • ${senderName}`}
              </p>
            </div>
          </div>
          {followUp.status !== 'REQUESTED' && (
            <div className={styles.activityItem}>
              <span className={styles.activityDot} aria-hidden="true" />
              <div>
                <p className={styles.activityTitle}>
                  {followUp.status === 'COMPLETED'
                    ? t('followUpCompletedEvent', 'Follow-up completed')
                    : t('followUpAcknowledgedEvent', 'Follow-up acknowledged')}
                </p>
                <p className={styles.activityMeta}>
                  {`${formatCounterReferralDateTime(followUp.dateResponded)} • ${responderName}`}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className={styles.footerBar}>
        <p className={styles.footerHint}>
          {t('followUpFooterHint', 'Linked to counter-referral and OpenMRS clinical follow-up records.')}
        </p>
        {followUp.counterReferral?.uuid && (
          <Button
            kind="tertiary"
            size="md"
            onClick={() => navigate(`/counter-referrals/${encodeURIComponent(followUp.counterReferral!.uuid)}`)}
          >
            {t('viewCounterReferralDetails', 'View counter-referral details')}
          </Button>
        )}
      </div>
    </div>
  );
};

export default FollowUpDetailsPage;

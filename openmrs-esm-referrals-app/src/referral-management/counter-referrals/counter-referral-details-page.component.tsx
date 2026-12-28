import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { Button, DataTableSkeleton, InlineNotification } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { showSnackbar, useSession } from '@openmrs/esm-framework';
import { markRecordAsSeen } from '../../resources/seen-records.resource';
import {
  FEEDBACK_REVIEW_CHECKLIST_ITEMS,
  formatCounterReferralDate,
  formatCounterReferralDateTime,
  formatPatientGender,
  getAcknowledgedByName,
  getAcknowledgementNextStepLabel,
  getCounterReferralCode,
  getCounterReferralDepartment,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getCounterReferralStatusDisplay,
  getReferralOutcomeLabel,
  getSendingClinicianName,
  hasAcknowledgementData,
  isCounterReferralFollowUpNeeded,
  isReceivedCounterReferral,
  updateCounterReferral,
  useCounterReferral,
} from '../../resources/counter-referrals.resource';
import {
  getFollowUpCode,
  getFollowUpPriorityLabel,
  getFollowUpStatusDisplay,
  useCounterReferralFollowUps,
} from '../../resources/counter-referral-followups.resource';
import styles from './counter-referral-details-page.scss';

export const CounterReferralDetailsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const session = useSession();
  const { uuid } = useParams<{ uuid: string }>();
  const { record, error, isLoading, mutate } = useCounterReferral(uuid);
  const { followUps } = useCounterReferralFollowUps(100);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  useEffect(() => {
    if (record) {
      markRecordAsSeen(session?.user?.uuid, record.uuid, record.status);
    }
  }, [record, session?.user?.uuid]);

  const handleAcknowledgeFeedback = useCallback(async () => {
    if (!record) {
      return;
    }
    setIsUpdating(true);
    try {
      await updateCounterReferral(record.uuid, { status: 'REVIEWED', acknowledged: true });
      await mutate();
      showSnackbar({
        title: t('feedbackAcknowledgedSuccess', 'Feedback acknowledged successfully'),
        kind: 'success',
      });
    } catch (err: any) {
      showSnackbar({
        title: t('counterReferralUpdateFailed', 'Unable to update counter-referral status.'),
        subtitle: err?.responseBody?.error?.message || err?.message,
        kind: 'error',
      });
    } finally {
      setIsUpdating(false);
    }
  }, [record, mutate, t]);

  if (isLoading) {
    return (
      <div className={styles.pageContainer}>
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={4} columnCount={4} />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>{t('counterReferralDetailsTitle', 'Counter-Referral Details')}</h1>
          <Button kind="tertiary" size="md" onClick={() => navigate('/counter-referrals')}>
            {`← ${t('backToCounterReferrals', 'Back to Counter-Referrals')}`}
          </Button>
        </div>
        <InlineNotification
          kind="error"
          title={t('error', 'Error')}
          subtitle={error?.message || t('counterReferralNotFound', 'Counter-referral record could not be loaded.')}
          lowContrast
        />
      </div>
    );
  }

  const isReceivedView =
    searchParams.get('tab') === 'received' ||
    isReceivedCounterReferral(record, {
      currentUserUuid: session?.user?.uuid ?? null,
      currentProviderUuid: session?.currentProvider?.uuid ?? null,
      sessionLocationUuid: session?.sessionLocation?.uuid ?? null,
    });

  const isAcknowledged = record.status === 'REVIEWED' && hasAcknowledgementData(record);
  const hasDetailedAcknowledgementFields = Boolean(
    record.reviewedChecklist?.trim() ||
      record.reviewNotes?.trim() ||
      record.acknowledgementNextStep?.trim() ||
      (record.followUpRequired !== null && record.followUpRequired !== undefined),
  );
  const statusDisplay = getCounterReferralStatusDisplay(record, isReceivedView, t);
  const statusLabel = statusDisplay.label;
  const statusClass =
    statusDisplay.variant === 'acknowledged' || statusDisplay.variant === 'reviewed'
      ? styles.statusReviewed
      : styles.statusNeedsReview;

  const reviewedChecklistLabels = (record.reviewedChecklist || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => {
      const item = FEEDBACK_REVIEW_CHECKLIST_ITEMS.find((entry) => entry.id === id);
      return item ? t(item.labelKey, item.defaultLabel) : id;
    });

  const patientName = getCounterReferralPatientName(record);
  const patientId = record.patientSummary?.identifier || record.patient?.uuid?.slice(0, 8).toUpperCase() || '—';
  const dateOfBirth = record.patientSummary?.birthdate
    ? formatCounterReferralDate(record.patientSummary.birthdate)
    : t('notProvided', 'Not provided');
  const gender = formatPatientGender(record.patientSummary?.gender, t);

  const originalReferralId = getCounterReferralDisplayId(record);
  const referringDepartment =
    record.receivingLocation?.display || record.referralOrderSummary?.encounterLocationName || '—';
  const receivingDepartment = getCounterReferralDepartment(record);
  const referringClinician =
    record.receivingProvider?.display || record.referralOrderSummary?.ordererName || '—';
  const feedbackProvidedBy = getSendingClinicianName(record);
  const reviewedByDisplay = getAcknowledgedByName(record, session?.user?.person?.display || session?.user?.display);
  const followUpNeeded = isCounterReferralFollowUpNeeded(record);
  const linkedFollowUps = followUps.filter((item) => item.counterReferral?.uuid === record.uuid);
  const suggestedReview =
    [record.recommendedFollowUpPeriod, record.suggestedFollowUpService].filter(Boolean).join(' • ') ||
    t('asRecommended', 'As recommended');

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('counterReferralDetailsTitle', 'Counter-Referral Details')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'counterReferralDetailsSubtitle',
              'Review the feedback received from the specialist clinical team.',
            )}
          </p>
        </div>
        <Button kind="tertiary" size="md" onClick={() => navigate('/counter-referrals')}>
          {`← ${t('backToCounterReferrals', 'Back to Counter-Referrals')}`}
        </Button>
      </div>

      <section className={styles.summaryStrip}>
        <div className={styles.idBlock}>
          <span className={styles.metaLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
          <p className={styles.counterReferralCode}>{getCounterReferralCode(record)}</p>
          <span className={classNames(styles.statusPill, statusClass)}>{statusLabel}</span>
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
          <span className={styles.metaLabel}>{t('originalReferralUpper', 'ORIGINAL REFERRAL')}</span>
          <span className={styles.metaValue}>{originalReferralId}</span>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>
            {record.direction === 'RECEIVED'
              ? t('dateReceivedUpper', 'DATE RECEIVED')
              : t('dateSentUpper', 'DATE SENT')}
          </span>
          <span className={styles.metaValue}>{formatCounterReferralDate(record.dateSent)}</span>
        </div>
      </section>

      <div className={styles.twoColGrid}>
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('patientInformationTitle', 'Patient Information')}</h2>
            <p className={styles.cardSubtitle}>
              {t('patientInformationSubtitle', 'Patient details associated with this counter-referral.')}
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
            <h2 className={styles.cardTitle}>{t('originalReferralCardTitle', 'Original Referral')}</h2>
            <p className={styles.cardSubtitle}>
              {t('originalReferralCardSubtitle', 'The referral linked to this counter-referral feedback.')}
            </p>
          </div>
          <div className={styles.cardSubGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('originalReferralIdUpper', 'ORIGINAL REFERRAL ID')}</span>
              <span className={styles.metaValue}>{originalReferralId}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('referringDepartmentUpper', 'REFERRING DEPARTMENT')}</span>
              <span className={styles.metaValue}>{referringDepartment}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('receivingDepartmentUpper', 'RECEIVING DEPARTMENT')}</span>
              <span className={styles.metaValue}>{receivingDepartment}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('referringClinicianUpper', 'REFERRING CLINICIAN')}</span>
              <span className={styles.metaValue}>{referringClinician}</span>
            </div>
          </div>
        </section>
      </div>

      <section className={styles.sectionCard}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            {t('clinicalFindingsRecommendationsTitle', 'Clinical Findings and Recommendations')}
          </h2>
          <p className={styles.cardSubtitle}>
            {t(
              'clinicalFindingsRecommendationsSubtitle',
              'Review the assessment and advice returned by the receiving team.',
            )}
          </p>
        </div>

        <div className={styles.findingBlock}>
          <span className={styles.metaLabel}>{t('clinicalFindingsUpper', 'CLINICAL FINDINGS')}</span>
          <p className={styles.findingText}>{record.clinicalFindings}</p>

          {(record.investigationsResults || record.finalDiagnosis || record.treatmentProvided || record.medicationsSummary) && (
            <div className={styles.clinicalMetaRow}>
              {record.finalDiagnosis && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{t('finalWorkingDiagnosisUpper', 'FINAL / WORKING DIAGNOSIS')}</span>
                  <span className={styles.metaValue}>{record.finalDiagnosis}</span>
                </div>
              )}
              {record.investigationsResults && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{t('investigationsResultsUpper', 'INVESTIGATIONS / RESULTS')}</span>
                  <span className={styles.metaValue}>{record.investigationsResults}</span>
                </div>
              )}
              {record.treatmentProvided && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{t('treatmentInterventionUpper', 'TREATMENT / INTERVENTION')}</span>
                  <span className={styles.metaValue}>{record.treatmentProvided}</span>
                </div>
              )}
              {record.medicationsSummary && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{t('medicationChangesUpper', 'MEDICATION CHANGES')}</span>
                  <span className={styles.metaValue}>{record.medicationsSummary}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
          <span className={styles.metaLabel}>{t('recommendationsPlanUpper', 'RECOMMENDATIONS / PLAN')}</span>
          <p className={styles.findingText}>{record.followUpRecommendations}</p>
          {record.referralOutcome && (
            <div className={styles.clinicalMetaRow}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralOutcomeUpper', 'REFERRAL OUTCOME')}</span>
                <span className={styles.metaValue}>{getReferralOutcomeLabel(record.referralOutcome, t)}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className={styles.twoColGrid}>
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('followUpStatusTitle', 'Follow-up Status')}</h2>
            <p className={styles.cardSubtitle}>
              {t('followUpStatusSubtitle', 'Follow-up requirement recorded when this counter-referral was created.')}
            </p>
          </div>
          <div className={styles.followUpRow}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('followUpRequiredUpper', 'FOLLOW-UP REQUIRED')}</span>
              <span
                className={classNames(
                  styles.statusPill,
                  followUpNeeded ? styles.statusReviewed : styles.statusFollowUpNo,
                )}
              >
                {followUpNeeded
                  ? t('followUpStatusYesBadge', 'Yes — Follow-up requested')
                  : t('followUpStatusNoBadge', 'No — No follow-up needed')}
              </span>
            </div>

            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('suggestedReviewUpper', 'SUGGESTED REVIEW')}</span>
              <span className={styles.metaValue}>{suggestedReview}</span>
            </div>

            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('feedbackProvidedByUpper', 'FEEDBACK PROVIDED BY')}</span>
              <span className={styles.metaValue}>{feedbackProvidedBy}</span>
            </div>
          </div>

          {linkedFollowUps.length > 0 && (
            <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
              <span className={styles.metaLabel}>{t('linkedFollowUpRequestsUpper', 'FOLLOW-UP REQUESTS')}</span>
              <div className={styles.linkedFollowUpList}>
                {linkedFollowUps.map((fu) => {
                  const followUpIsReceivedView = !isReceivedView;
                  const fuStatus = getFollowUpStatusDisplay(fu.status, followUpIsReceivedView, t);
                  const fuPriority = getFollowUpPriorityLabel(fu.priority, t);
                  return (
                    <button
                      key={fu.uuid}
                      type="button"
                      className={styles.linkedFollowUpChip}
                      onClick={() =>
                        navigate(
                          `/counter-referrals/follow-ups/${encodeURIComponent(fu.uuid)}${
                            followUpIsReceivedView ? '?tab=received' : '?tab=sent'
                          }`,
                        )
                      }
                    >
                      <span>{getFollowUpCode(fu)}</span>
                      <span>{`• ${fuPriority} • ${fuStatus.label}`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('activityHistoryTitle', 'Activity History')}</h2>
            <p className={styles.cardSubtitle}>
              {t('activityHistorySubtitle', 'Recorded events for this counter-referral.')}
            </p>
          </div>

          <div className={styles.activityList}>
            <div className={styles.activityItem}>
              <span className={styles.activityDot} aria-hidden="true" />
              <div>
                <p className={styles.activityTitle}>
                  {t('counterReferralFeedbackSubmittedEvent', 'Counter-referral feedback submitted')}
                </p>
                <p className={styles.activityMeta}>
                  {`${formatCounterReferralDate(record.dateSent)} • ${t('sentByTeam', 'Sent by {{sender}}', {
                    sender: feedbackProvidedBy,
                  })}`}
                </p>
              </div>
            </div>

            {record.status === 'REVIEWED' && (
              <div className={styles.activityItem}>
                <span className={styles.activityDot} aria-hidden="true" />
                <div>
                  <p className={styles.activityTitle}>
                    {isAcknowledged
                      ? t('counterReferralAcknowledgedEvent', 'Feedback acknowledged')
                      : t('counterReferralReviewedEvent', 'Counter-referral feedback reviewed')}
                  </p>
                  <p className={styles.activityMeta}>
                    {`${formatCounterReferralDateTime(record.dateReviewed)} • ${
                      isAcknowledged
                        ? t('acknowledgedByUserLabel', 'Acknowledged by {{user}}', {
                            user: reviewedByDisplay,
                          })
                        : t('reviewedByLabel', 'Reviewed by {{user}}', {
                            user: reviewedByDisplay,
                          })
                    }`}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {isAcknowledged && hasDetailedAcknowledgementFields && (
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              {t('referringTeamAcknowledgementTitle', 'Referring Team Acknowledgement')}
            </h2>
            <p className={styles.cardSubtitle}>
              {t(
                'referringTeamAcknowledgementSubtitle',
                'Confirmation and follow-up plan recorded after reviewing the counter-referral feedback.',
              )}
            </p>
          </div>

          <div className={styles.clinicalMetaRow}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('acknowledgedByUpper', 'ACKNOWLEDGED BY')}</span>
              <span className={styles.metaValue}>{reviewedByDisplay}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('acknowledgedOnUpper', 'ACKNOWLEDGED ON')}</span>
              <span className={styles.metaValue}>{formatCounterReferralDateTime(record.dateReviewed)}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('followUpRequiredUpper', 'FOLLOW-UP REQUIRED')}</span>
              <span className={styles.metaValue}>
                {record.followUpRequired === null || record.followUpRequired === undefined
                  ? t('notProvided', 'Not provided')
                  : record.followUpRequired
                    ? t('yes', 'Yes')
                    : t('no', 'No')}
              </span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('nextStepUpper', 'NEXT STEP')}</span>
              <span className={styles.metaValue}>
                {getAcknowledgementNextStepLabel(record.acknowledgementNextStep, t) ||
                  t('notProvided', 'Not provided')}
              </span>
            </div>
          </div>

          {reviewedChecklistLabels.length > 0 && (
            <div className={styles.findingBlock}>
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

          {record.reviewNotes && (
            <div className={classNames(styles.findingBlock, styles.findingBlockWithDivider)}>
              <span className={styles.metaLabel}>{t('acknowledgementNoteUpper', 'ACKNOWLEDGEMENT NOTE')}</span>
              <p className={styles.findingText}>{record.reviewNotes}</p>
            </div>
          )}
        </section>
      )}

      <div className={styles.footerBar}>
        <p className={styles.footerHint}>
          {t(
            'detailsPageFooterHint',
            'Counter-referral record linked to confirmed patient and clinical data from the OpenMRS backend.',
          )}
        </p>
        <div className={styles.footerActions}>
          <Button
            kind="tertiary"
            size="md"
            onClick={() => navigate(`/counter-referrals/${encodeURIComponent(record.uuid)}/print`)}
          >
            {t('printDetails', 'Print details')}
          </Button>
          {isReceivedView && (
            <>
              <Button
                kind="secondary"
                size="md"
                disabled={isUpdating || record.status === 'REVIEWED'}
                onClick={() => void handleAcknowledgeFeedback()}
              >
                {record.status === 'REVIEWED'
                  ? t('statusAcknowledged', 'Acknowledged')
                  : isUpdating
                    ? t('updating', 'Updating...')
                    : t('acknowledgeFeedback', 'Acknowledge feedback')}
              </Button>
              <Button
                kind={followUpNeeded ? 'primary' : 'tertiary'}
                size="md"
                onClick={() => navigate(`/counter-referrals/${encodeURIComponent(record.uuid)}/follow-up`)}
              >
                {t('followUpButton', 'Follow-up')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CounterReferralDetailsPage;

import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { Button, Checkbox, DataTableSkeleton, InlineNotification, Select, SelectItem, TextArea, TextInput } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { showSnackbar, useSession } from '@openmrs/esm-framework';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import {
  ACKNOWLEDGEMENT_NEXT_STEPS,
  FEEDBACK_REVIEW_CHECKLIST_ITEMS,
  formatCounterReferralDate,
  formatCounterReferralDateTime,
  getCounterReferralCode,
  getCounterReferralDepartment,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getPersonInitials,
  getSendingClinicianName,
  useCounterReferral,
} from '../../resources/counter-referrals.resource';
import { createCounterReferralFollowUp } from '../../resources/counter-referral-followups.resource';
import styles from './acknowledge-counter-referral-page.scss';

export const RequestFollowUpPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { uuid } = useParams<{ uuid: string }>();
  const { record, error, isLoading } = useCounterReferral(uuid);
  const { locations } = useReferralLocations();

  const [checkedItems, setCheckedItems] = useState<Array<string>>([
    'clinicalFindings',
    'treatmentRecommendations',
    'followUpPlan',
  ]);
  const [followUpNotes, setFollowUpNotes] = useState<string>('');
  const [nextStep, setNextStep] = useState<string>('SCHEDULE_FOLLOW_UP');
  const [followUpRequired, setFollowUpRequired] = useState<boolean>(true);
  const [targetLocationUuid, setTargetLocationUuid] = useState<string>('');
  const [recommendedPeriod, setRecommendedPeriod] = useState<string>('');
  const [initializedForUuid, setInitializedForUuid] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (record && initializedForUuid !== record.uuid) {
      setTargetLocationUuid(record.sendingLocation?.uuid || record.referralOrderSummary?.referredToLocationUuid || '');
      setRecommendedPeriod(record.recommendedFollowUpPeriod || '');
      if (record.reviewNotes) {
        setFollowUpNotes(record.reviewNotes);
      }
      setInitializedForUuid(record.uuid);
    }
  }, [record, initializedForUuid]);

  const toggleChecklistItem = useCallback((itemId: string, checked: boolean) => {
    setCheckedItems((prev) => {
      if (checked) {
        return prev.includes(itemId) ? prev : [...prev, itemId];
      }
      return prev.filter((id) => id !== itemId);
    });
  }, []);

  const handleSubmitFollowUp = useCallback(async () => {
    if (!record) {
      return;
    }
    const patientUuid = record.patient?.uuid || record.patientSummary?.uuid;
    if (!patientUuid) {
      setErrorMessage(t('followUpPatientMissing', 'Patient information is missing for this counter-referral.'));
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const created = await createCounterReferralFollowUp({
        counterReferral: record.uuid,
        referralOrder: record.referralOrder?.uuid,
        patient: patientUuid,
        sendingLocation: session?.sessionLocation?.uuid || record.receivingLocation?.uuid || undefined,
        receivingLocation: targetLocationUuid || record.sendingLocation?.uuid || undefined,
        receivingProvider: record.sendingProvider?.uuid || undefined,
        reviewedChecklist: checkedItems.join(','),
        followUpNotes: followUpNotes.trim() || undefined,
        nextStep: nextStep || undefined,
        followUpRequired,
        recommendedPeriod: recommendedPeriod.trim() || undefined,
        status: 'REQUESTED',
      });

      showSnackbar({
        title: t('followUpCreatedSuccess', 'Follow-up request created'),
        kind: 'success',
      });

      navigate(`/counter-referrals/follow-ups/${encodeURIComponent(created.uuid)}/submitted`);
    } catch (err: any) {
      setErrorMessage(
        err?.responseBody?.error?.message ||
          err?.message ||
          t('followUpCreateFailed', 'Unable to submit follow-up request. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [
    record,
    session?.sessionLocation?.uuid,
    targetLocationUuid,
    checkedItems,
    followUpNotes,
    nextStep,
    followUpRequired,
    recommendedPeriod,
    navigate,
    t,
  ]);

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
          <h1 className={styles.pageTitle}>{t('requestFollowUpTitle', 'Request Follow-up')}</h1>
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

  const counterReferralCode = getCounterReferralCode(record);
  const originalReferralId = getCounterReferralDisplayId(record);
  const patientName = getCounterReferralPatientName(record);
  const patientId = record.patientSummary?.identifier || record.patient?.uuid?.slice(0, 8).toUpperCase() || '—';
  const sendingClinician = getSendingClinicianName(record);
  const department = getCounterReferralDepartment(record);
  const facilityName =
    record.receivingLocation?.display ||
    record.referralOrderSummary?.encounterLocationName ||
    session?.sessionLocation?.display ||
    t('mainFacilityFallback', 'Clinical Facility');
  const referralReason =
    record.referralOrderSummary?.orderReasonNonCoded ||
    record.referralOrderSummary?.instructions ||
    record.finalDiagnosis ||
    '—';
  const detailsUrl = `/counter-referrals/${encodeURIComponent(record.uuid)}?tab=received`;

  return (
    <div className={styles.pageContainer}>
      <nav className={styles.breadcrumbBar} aria-label="Breadcrumb">
        <span>{t('workspaceBreadcrumb', 'Workspace')}</span>
        <span aria-hidden="true">/</span>
        <button type="button" className={styles.breadcrumbLink} onClick={() => navigate('/counter-referrals')}>
          {t('counterReferrals', 'Counter-Referrals')}
        </button>
        <span aria-hidden="true">/</span>
        <button type="button" className={styles.breadcrumbLink} onClick={() => navigate(detailsUrl)}>
          {t('receivedBreadcrumb', 'Received')}
        </button>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent}>{t('followUpButton', 'Follow-up')}</span>
      </nav>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('requestFollowUpTitle', 'Request Follow-up')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'requestFollowUpSubtitle',
              'Create a follow-up request linked to the clinical feedback received from the specialist team.',
            )}
          </p>
        </div>
        <Button kind="tertiary" size="md" onClick={() => navigate(detailsUrl)}>
          {`← ${t('backToDetailsLower', 'Back to details')}`}
        </Button>
      </div>

      <section className={styles.topStripCard}>
        <div className={styles.topStripLeft}>
          <p className={styles.counterReferralCode}>{counterReferralCode}</p>
          <span className={styles.originalRefSubtext}>
            {t('originalReferralColonLabel', 'Original referral: {{id}}', { id: originalReferralId })}
          </span>
        </div>

        <div className={styles.topStripRight}>
          <span className={classNames(styles.statusPill, styles.statusAwaiting)}>
            {t('followUpStatusDrafting', 'New follow-up request')}
          </span>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>{t('patientUpper', 'PATIENT')}</span>
            <span className={styles.metaValue}>{`${patientName} · ${patientId}`}</span>
          </div>
        </div>
      </section>

      {errorMessage && (
        <InlineNotification
          kind="error"
          title={t('error', 'Error')}
          subtitle={errorMessage}
          onClose={() => setErrorMessage('')}
        />
      )}

      <div className={styles.mainGrid}>
        <div className={styles.leftColumn}>
          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('receivedClinicalFeedbackTitle', 'Received Clinical Feedback')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpFeedbackReviewSubtitle', 'Review the counter-referral feedback before creating the follow-up request.')}
              </p>
            </div>

            <div className={styles.feedbackMetaGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('patientUpper', 'PATIENT')}</span>
                <span className={styles.metaValue}>{patientName}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('sendingClinicianUpper', 'SENDING CLINICIAN')}</span>
                <span className={styles.metaValue}>{sendingClinician}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('departmentUpper', 'DEPARTMENT')}</span>
                <span className={styles.metaValue}>{department}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('receivedDateUpper', 'RECEIVED DATE')}</span>
                <span className={styles.metaValue}>{formatCounterReferralDate(record.dateSent)}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('originalReferralUpper', 'ORIGINAL REFERRAL')}</span>
                <span className={styles.metaValue}>{originalReferralId}</span>
              </div>
            </div>

            <div className={styles.summaryBlock}>
              <span className={styles.metaLabel}>{t('clinicalFeedbackSummaryUpper', 'CLINICAL FEEDBACK SUMMARY')}</span>
              <p className={styles.summaryText}>{record.clinicalFindings}</p>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('feedbackItemsReviewedTitle', 'Feedback Items Reviewed')}</h2>
              <p className={styles.cardSubtitle}>
                {t('feedbackItemsReviewedSubtitle', 'Use this checklist to confirm the main information reviewed.')}
              </p>
            </div>

            <div className={styles.checklistGroup}>
              {FEEDBACK_REVIEW_CHECKLIST_ITEMS.map((item) => (
                <Checkbox
                  key={item.id}
                  id={`fu-check-${item.id}`}
                  labelText={t(item.labelKey, item.defaultLabel)}
                  checked={checkedItems.includes(item.id)}
                  onChange={(_, { checked }) => toggleChecklistItem(item.id, checked)}
                />
              ))}
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('followUpDetailsTitle', 'Follow-up Details')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpDetailsSubtitle', 'Specify the follow-up request details, receiving team, and next steps.')}
              </p>
            </div>

            <div className={styles.noteFieldWrapper}>
              <div className={styles.fieldLabelRow}>
                <label htmlFor="follow-up-note-input" className={styles.fieldLabel}>
                  {t('followUpNoteLabel', 'Follow-up note')}
                </label>
                <span className={styles.optionalTag}>{t('optionalLabel', 'Optional')}</span>
              </div>
              <TextArea
                id="follow-up-note-input"
                labelText=""
                hideLabel
                rows={4}
                placeholder={t(
                  'followUpNotePlaceholder',
                  'Enter follow-up instructions, clinical questions, or required actions for the receiving team...',
                )}
                value={followUpNotes}
                onChange={(event) => setFollowUpNotes(event.target.value)}
              />
            </div>

            <div className={styles.nextStepRow}>
              <Select
                id="follow-up-next-step"
                labelText={t('nextStepLabel', 'Next step')}
                value={nextStep}
                onChange={(event) => setNextStep(event.target.value)}
              >
                <SelectItem value="" text={t('selectNextStepPlaceholder', 'Select a next step')} />
                {ACKNOWLEDGEMENT_NEXT_STEPS.map((option) => (
                  <SelectItem key={option.value} value={option.value} text={t(option.labelKey, option.defaultLabel)} />
                ))}
              </Select>

              <div className={styles.toggleGroup}>
                <span className={styles.fieldLabel}>{t('followUpRequiredLabel', 'Follow-up required?')}</span>
                <div className={styles.toggleButtons}>
                  <button
                    type="button"
                    className={classNames(styles.toggleOption, followUpRequired && styles.toggleOptionActive)}
                    onClick={() => setFollowUpRequired(true)}
                  >
                    {t('yes', 'Yes')}
                  </button>
                  <button
                    type="button"
                    className={classNames(styles.toggleOption, !followUpRequired && styles.toggleOptionActive)}
                    onClick={() => setFollowUpRequired(false)}
                  >
                    {t('no', 'No')}
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.nextStepRow}>
              <Select
                id="follow-up-target-department"
                labelText={t('receivingDepartmentLabel', 'Receiving Department')}
                value={targetLocationUuid}
                onChange={(event) => setTargetLocationUuid(event.target.value)}
              >
                <SelectItem value="" text={t('selectDepartmentOptional', 'Select department...')} />
                {locations.map((loc) => (
                  <SelectItem key={loc.uuid} value={loc.uuid} text={getLocationLabel(loc)} />
                ))}
              </Select>

              <TextInput
                id="follow-up-recommended-period"
                labelText={t('recommendedFollowUpLabel', 'Recommended Follow-up')}
                placeholder={t('recommendedFollowUpPlaceholder', 'e.g. 2 weeks')}
                value={recommendedPeriod}
                onChange={(event) => setRecommendedPeriod(event.target.value)}
              />
            </div>
          </section>
        </div>

        <aside className={styles.rightColumn}>
          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('receivingTeamCardTitle', 'Receiving Clinical Team')}</h2>
              <p className={styles.cardSubtitle}>
                {t('receivingTeamCardSubtitle', 'Team that will receive this follow-up request.')}
              </p>
            </div>
            <div className={styles.clinicianRow}>
              <span className={styles.avatarCircle} aria-hidden="true">
                {getPersonInitials(sendingClinician)}
              </span>
              <div className={styles.clinicianMeta}>
                <span className={styles.clinicianName}>{sendingClinician}</span>
                <span className={styles.clinicianDetail}>{department}</span>
                <span className={styles.clinicianDetail}>{facilityName}</span>
              </div>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('originalReferralCardTitle', 'Original Referral')}</h2>
              <p className={styles.cardSubtitle}>{t('originalReferralLinkedSubtitle', 'Linked referral details.')}</p>
            </div>
            <div className={styles.twoColSubGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralIdUpper', 'REFERRAL ID')}</span>
                <span className={styles.metaValue}>{originalReferralId}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralDateUpper', 'REFERRAL DATE')}</span>
                <span className={styles.metaValue}>
                  {formatCounterReferralDate(record.referralOrderSummary?.dateActivated)}
                </span>
              </div>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('reasonUpper', 'REASON')}</span>
              <span className={styles.metaValue}>{referralReason}</span>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('beforeYouSubmitTitle', 'Before You Submit')}</h2>
              <p className={styles.cardSubtitle}>
                {t('beforeYouConfirmSubtitle', 'Please ensure the following before submitting.')}
              </p>
            </div>
            <ul className={styles.bulletList}>
              <li>{t('beforeConfirmBullet1', 'Feedback has been read and understood.')}</li>
              <li>{t('beforeConfirmBullet2', 'Any recommended follow-up is identified.')}</li>
              <li>{t('beforeFollowUpBullet3', 'Receiving department and follow-up instructions are accurate.')}</li>
            </ul>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('followUpHistoryTitle', 'Follow-up History')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpHistorySubtitle', 'Current status of this follow-up request.')}
              </p>
            </div>
            <span className={classNames(styles.statusPill, styles.statusAwaiting)}>
              {t('pendingReferrals', 'Pending')}
            </span>
            <div className={styles.historyEntry}>
              <p className={styles.historyTitle}>{t('feedbackReceivedEvent', 'Feedback received')}</p>
              <p className={styles.historyMeta}>{formatCounterReferralDateTime(record.dateSent)}</p>
              <p className={styles.historyMeta}>
                {t('followUpNotYetSent', 'Follow-up request has not yet been submitted.')}
              </p>
            </div>
          </section>
        </aside>
      </div>

      <section className={styles.footerCard}>
        <span className={styles.footerNote}>
          {t('submitFollowUpFooterHint', 'Submitting creates a new Follow-up Record in your Sent Follow-ups list.')}
        </span>
        <div className={styles.footerButtons}>
          <Button kind="tertiary" size="md" disabled={isSubmitting} onClick={() => navigate(detailsUrl)}>
            {t('cancel', 'Cancel')}
          </Button>
          <Button kind="primary" size="md" disabled={isSubmitting} onClick={() => void handleSubmitFollowUp()}>
            {isSubmitting ? t('submittingFeedback', 'Submitting...') : t('submitFollowUp', 'Submit follow-up')}
          </Button>
        </div>
      </section>
    </div>
  );
};

export default RequestFollowUpPage;

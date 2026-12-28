import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { Button, Checkbox, DataTableSkeleton, InlineNotification, Select, SelectItem, TextArea } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { showSnackbar, useSession } from '@openmrs/esm-framework';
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
  updateCounterReferral,
  useCounterReferral,
} from '../../resources/counter-referrals.resource';
import styles from './acknowledge-counter-referral-page.scss';

export const AcknowledgeCounterReferralPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { uuid } = useParams<{ uuid: string }>();
  const { record, error, isLoading, mutate } = useCounterReferral(uuid);

  const [checkedItems, setCheckedItems] = useState<Array<string>>([]);
  const [acknowledgementNote, setAcknowledgementNote] = useState<string>('');
  const [nextStep, setNextStep] = useState<string>('');
  const [followUpRequired, setFollowUpRequired] = useState<boolean>(true);
  const [initializedForUuid, setInitializedForUuid] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (record && initializedForUuid !== record.uuid) {
      setCheckedItems(
        record.reviewedChecklist
          ? record.reviewedChecklist
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
          : [],
      );
      setAcknowledgementNote(record.reviewNotes || '');
      setNextStep(record.acknowledgementNextStep || '');
      setFollowUpRequired(record.followUpRequired ?? true);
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

  const persistAcknowledgement = useCallback(
    async (mode: 'draft' | 'confirm') => {
      if (!record) {
        return;
      }
      setErrorMessage('');
      if (mode === 'draft') {
        setIsSavingDraft(true);
      } else {
        setIsSubmitting(true);
      }

      try {
        await updateCounterReferral(record.uuid, {
          status: mode === 'confirm' ? 'REVIEWED' : record.status,
          reviewNotes: acknowledgementNote.trim() || undefined,
          reviewedChecklist: checkedItems.join(','),
          acknowledgementNextStep: nextStep || undefined,
          followUpRequired,
        });
        await mutate();

        if (mode === 'draft') {
          showSnackbar({
            title: t('acknowledgementDraftSaved', 'Acknowledgement draft saved'),
            kind: 'success',
          });
        } else {
          showSnackbar({
            title: t('feedbackAcknowledgedSuccess', 'Feedback acknowledged successfully'),
            kind: 'success',
          });
          navigate(`/counter-referrals/${encodeURIComponent(record.uuid)}/acknowledged`);
        }
      } catch (err: any) {
        setErrorMessage(
          err?.responseBody?.error?.message ||
            err?.message ||
            t('counterReferralUpdateFailed', 'Unable to update counter-referral status.'),
        );
      } finally {
        setIsSavingDraft(false);
        setIsSubmitting(false);
      }
    },
    [record, acknowledgementNote, checkedItems, nextStep, followUpRequired, mutate, navigate, t],
  );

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
          <h1 className={styles.pageTitle}>{t('acknowledgeFeedbackTitle', 'Acknowledge Feedback')}</h1>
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
  const isAlreadyAcknowledged = record.status === 'REVIEWED';
  const isBusy = isSavingDraft || isSubmitting;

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
        <span className={styles.breadcrumbCurrent}>{t('acknowledgeFeedbackTitle', 'Acknowledge Feedback')}</span>
      </nav>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('acknowledgeFeedbackTitle', 'Acknowledge Feedback')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'acknowledgeFeedbackSubtitle',
              'Confirm that you have reviewed the clinical feedback received from the specialist team.',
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
          <span
            className={classNames(
              styles.statusPill,
              isAlreadyAcknowledged ? styles.statusAcknowledged : styles.statusAwaiting,
            )}
          >
            {isAlreadyAcknowledged
              ? t('statusAcknowledged', 'Acknowledged')
              : t('statusAwaitingAcknowledgement', 'Awaiting acknowledgement')}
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
                {t('receivedClinicalFeedbackSubtitle', 'Review the feedback before recording your acknowledgement.')}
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
                  id={`ack-check-${item.id}`}
                  labelText={t(item.labelKey, item.defaultLabel)}
                  checked={checkedItems.includes(item.id)}
                  onChange={(_, { checked }) => toggleChecklistItem(item.id, checked)}
                />
              ))}
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('acknowledgementDetailsTitle', 'Acknowledgement Details')}</h2>
              <p className={styles.cardSubtitle}>
                {t('acknowledgementDetailsSubtitle', 'Record who reviewed the feedback and any next steps.')}
              </p>
            </div>

            <div className={styles.noteFieldWrapper}>
              <div className={styles.fieldLabelRow}>
                <label htmlFor="acknowledgement-note-input" className={styles.fieldLabel}>
                  {t('acknowledgementNoteLabel', 'Acknowledgement note')}
                </label>
                <span className={styles.optionalTag}>{t('optionalLabel', 'Optional')}</span>
              </div>
              <TextArea
                id="acknowledgement-note-input"
                labelText=""
                hideLabel
                rows={4}
                placeholder={t(
                  'acknowledgementNotePlaceholder',
                  'Enter a note about the feedback reviewed, required actions, or planned follow-up...',
                )}
                value={acknowledgementNote}
                onChange={(event) => setAcknowledgementNote(event.target.value)}
              />
            </div>

            <div className={styles.nextStepRow}>
              <Select
                id="acknowledgement-next-step"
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
          </section>
        </div>

        <aside className={styles.rightColumn}>
          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('sendingClinicalTeamTitle', 'Sending Clinical Team')}</h2>
              <p className={styles.cardSubtitle}>
                {t('sendingClinicalTeamSubtitle', 'Clinician responsible for the feedback.')}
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
              <h2 className={styles.cardTitle}>{t('beforeYouConfirmTitle', 'Before You Confirm')}</h2>
              <p className={styles.cardSubtitle}>
                {t('beforeYouConfirmSubtitle', 'Please ensure the following before submitting.')}
              </p>
            </div>
            <ul className={styles.bulletList}>
              <li>{t('beforeConfirmBullet1', 'Feedback has been read and understood.')}</li>
              <li>{t('beforeConfirmBullet2', 'Any recommended follow-up is identified.')}</li>
              <li>{t('beforeConfirmBullet3', 'The acknowledgement note is appropriate.')}</li>
            </ul>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('acknowledgementHistoryTitle', 'Acknowledgement History')}</h2>
              <p className={styles.cardSubtitle}>
                {t('acknowledgementHistorySubtitle', 'Current status of this feedback.')}
              </p>
            </div>
            <span
              className={classNames(
                styles.statusPill,
                isAlreadyAcknowledged ? styles.statusAcknowledged : styles.statusAwaiting,
              )}
            >
              {isAlreadyAcknowledged ? t('statusAcknowledged', 'Acknowledged') : t('pendingReferrals', 'Pending')}
            </span>
            <div className={styles.historyEntry}>
              <p className={styles.historyTitle}>{t('feedbackReceivedEvent', 'Feedback received')}</p>
              <p className={styles.historyMeta}>{formatCounterReferralDateTime(record.dateSent)}</p>
              {!isAlreadyAcknowledged && (
                <p className={styles.historyMeta}>
                  {t('acknowledgementNotYetRecorded', 'Acknowledgement has not yet been recorded.')}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>

      <section className={styles.footerCard}>
        <span className={styles.footerNote}>
          {t('confirmOnlyAfterReviewHint', 'Confirm only after reviewing the clinical feedback.')}
        </span>
        <div className={styles.footerButtons}>
          <Button kind="tertiary" size="md" disabled={isBusy} onClick={() => navigate(detailsUrl)}>
            {t('cancel', 'Cancel')}
          </Button>
          <Button
            kind="tertiary"
            size="md"
            disabled={isBusy}
            onClick={() => void persistAcknowledgement('draft')}
          >
            {isSavingDraft ? t('saving', 'Saving...') : t('saveAsDraft', 'Save as draft')}
          </Button>
          <Button
            kind="primary"
            size="md"
            disabled={isBusy}
            onClick={() => void persistAcknowledgement('confirm')}
          >
            {isSubmitting ? t('saving', 'Saving...') : t('acknowledgeFeedback', 'Acknowledge feedback')}
          </Button>
        </div>
      </section>

      <p className={styles.pageBottomDisclaimer}>
        {t(
          'acknowledgePageDisclaimer',
          'Linked to OpenMRS counter-referral records. Acknowledgement status, notes, and timestamps are stored in the backend.',
        )}
      </p>
    </div>
  );
};

export default AcknowledgeCounterReferralPage;

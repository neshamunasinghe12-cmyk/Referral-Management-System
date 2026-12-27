import React from 'react';
import { Button, DataTableSkeleton, InlineNotification, Tag } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useSession } from '@openmrs/esm-framework';
import {
  formatCounterReferralDate,
  formatCounterReferralDateTime,
  getPersonInitials,
} from '../../resources/counter-referrals.resource';
import {
  getFollowUpCode,
  getFollowUpCounterReferralCode,
  getFollowUpDepartment,
  getFollowUpPatientName,
  getFollowUpPriorityTagProps,
  getFollowUpSenderName,
  useCounterReferralFollowUp,
} from '../../resources/counter-referral-followups.resource';
import styles from './counter-referral-acknowledged-page.scss';

export const FollowUpSubmittedPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { followUpUuid } = useParams<{ followUpUuid: string }>();
  const { followUp, error, isLoading } = useCounterReferralFollowUp(followUpUuid);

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
          <h1 className={styles.pageTitle}>{t('followUpConfirmationTitle', 'Follow-up Confirmation')}</h1>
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

  const followUpCode = getFollowUpCode(followUp);
  const counterReferralCode = getFollowUpCounterReferralCode(followUp);
  const patientName = getFollowUpPatientName(followUp);
  const patientId = followUp.patientSummary?.identifier || followUp.patient?.uuid?.slice(0, 8).toUpperCase() || '—';
  const receivingClinician = followUp.receivingProviderName || followUp.receivingProvider?.display || t('receivingTeam', 'Receiving team');
  const receivingDepartment = getFollowUpDepartment(followUp, false);
  const facilityName = session?.sessionLocation?.display || t('mainFacilityFallback', 'Clinical Facility');
  const requestedBy = getFollowUpSenderName(followUp);
  const requestedOn = formatCounterReferralDateTime(followUp.dateSent);
  const priorityProps = getFollowUpPriorityTagProps(followUp.priority, t);

  const followUpDetailsUrl = `/counter-referrals/follow-ups/${encodeURIComponent(followUp.uuid)}?tab=sent`;
  const counterReferralDetailsUrl = followUp.counterReferral?.uuid
    ? `/counter-referrals/${encodeURIComponent(followUp.counterReferral.uuid)}?tab=received`
    : '/counter-referrals';

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('followUpConfirmationTitle', 'Follow-up Confirmation')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'followUpConfirmationSubtitle',
              'The follow-up request has been recorded and sent to the receiving clinical team.',
            )}
          </p>
        </div>
        <Button kind="tertiary" size="md" onClick={() => navigate(counterReferralDetailsUrl)}>
          {`← ${t('backToDetailsLower', 'Back to details')}`}
        </Button>
      </div>

      <section className={styles.topStripCard}>
        <div className={styles.topStripLeft}>
          <p className={styles.counterReferralCode}>{followUpCode}</p>
          <span className={styles.originalRefSubtext}>
            {t('linkedCounterReferralColon', 'Counter-referral: {{id}}', { id: counterReferralCode })}
          </span>
        </div>

        <div className={styles.topStripRight}>
          <span className={styles.statusAcknowledged}>{t('followUpStatusPendingResponse', 'Pending Response')}</span>
          <Tag type={priorityProps.type}>{priorityProps.label}</Tag>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>{t('patientUpper', 'PATIENT')}</span>
            <span className={styles.metaValue}>{`${patientName} · ${patientId}`}</span>
          </div>
        </div>
      </section>

      <div className={styles.mainGrid}>
        <div className={styles.leftColumn}>
          <section className={styles.successCard}>
            <div className={styles.successIconCircle} aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20 6L9 17L4 12"
                  stroke="#005d5d"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className={styles.successCopy}>
              <h2 className={styles.successHeading}>
                {t('followUpSentSuccessfullyHeading', 'Follow-up Request Submitted Successfully')}
              </h2>
              <p className={styles.successText}>
                {t('followUpSentSuccessfullyLine1', 'A new follow-up record has been created and added to Sent Follow-ups.')}
              </p>
              <p className={styles.successSubtext}>
                {t(
                  'followUpSentSuccessfullyLine2',
                  'The receiving clinical team can now view and respond to this request in their Received Follow-ups list.',
                )}
              </p>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('confirmationDetailsTitle', 'Confirmation Details')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpConfirmationDetailsSubtitle', 'Reference information for the follow-up record.')}
              </p>
            </div>

            <div className={styles.confirmationGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('followUpIdUpper', 'FOLLOW-UP ID')}</span>
                <span className={styles.metaValue}>{followUpCode}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
                <span className={styles.metaValue}>{counterReferralCode}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('patientNameUpper', 'PATIENT NAME')}</span>
                <span className={styles.metaValue}>{patientName}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('patientIdUpper', 'PATIENT ID')}</span>
                <span className={styles.metaValue}>{patientId}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('requestedByUpper', 'REQUESTED BY')}</span>
                <span className={styles.metaValue}>{requestedBy}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('requestedOnUpper', 'REQUESTED ON')}</span>
                <span className={styles.metaValue}>{requestedOn}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('priorityUpper', 'PRIORITY')}</span>
                <Tag type={priorityProps.type}>{priorityProps.label}</Tag>
              </div>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('recommendedNextStepsTitle', 'Recommended Next Steps')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpNextStepsSubtitle', 'Track and coordinate ongoing care with the receiving team.')}
              </p>
            </div>

            <div className={styles.stepsList}>
              <div className={styles.stepRow}>
                <span className={styles.stepBadge}>1</span>
                <div className={styles.stepContent}>
                  <p className={styles.stepTitle}>
                    {t('followUpNextStep1Title', 'Monitor response in Follow-up Records')}
                  </p>
                  <p className={styles.stepDescription}>
                    {t('followUpNextStep1Desc', 'Track acknowledgement and clinical response from the receiving team.')}
                  </p>
                </div>
              </div>

              <div className={styles.stepRow}>
                <span className={styles.stepBadge}>2</span>
                <div className={styles.stepContent}>
                  <p className={styles.stepTitle}>
                    {t('nextStepItem2Title', 'Arrange follow-up when clinically required')}
                  </p>
                  <p className={styles.stepDescription}>
                    {followUp.followUpNotes ||
                      t(
                        'nextStepItem2Desc',
                        'Document any further review, monitoring, or patient follow-up in the clinical record.',
                      )}
                  </p>
                </div>
              </div>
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
                {getPersonInitials(receivingClinician)}
              </span>
              <div className={styles.clinicianMeta}>
                <span className={styles.clinicianName}>{receivingClinician}</span>
                <span className={styles.clinicianDetail}>{receivingDepartment}</span>
                {facilityName &&
                  facilityName !== '—' &&
                  facilityName.trim().toLowerCase() !== receivingDepartment.trim().toLowerCase() && (
                    <span className={styles.clinicianDetail}>{facilityName}</span>
                  )}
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
                <span className={styles.metaValue}>{followUp.referralOrderSummary?.orderNumber || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('referralDateUpper', 'REFERRAL DATE')}</span>
                <span className={styles.metaValue}>
                  {formatCounterReferralDate(followUp.referralOrderSummary?.dateActivated)}
                </span>
              </div>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>{t('reasonUpper', 'REASON')}</span>
              <span className={styles.metaValue}>{followUp.referralOrderSummary?.orderReasonNonCoded || '—'}</span>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('followUpHistoryTitle', 'Follow-up History')}</h2>
              <p className={styles.cardSubtitle}>
                {t('followUpHistorySubtitle', 'Current status of this follow-up request.')}
              </p>
            </div>
            <span className={styles.statusAcknowledged}>{t('followUpStatusPendingResponse', 'Pending Response')}</span>
            <div className={styles.historyEntry}>
              <p className={styles.historyTitle}>{t('followUpRequestedEvent', 'Follow-up requested')}</p>
              <p className={styles.historyMeta}>{`${requestedOn} · ${requestedBy}`}</p>
            </div>
          </section>
        </aside>
      </div>

      <section className={styles.footerCard}>
        <div>
          <h3 className={styles.whatsNextTitle}>{t('whatsNextTitle', "What's next?")}</h3>
          <p className={styles.footerNote}>
            {t('followUpWhatsNextSubtitle', 'You can view the follow-up record details or return to Counter-Referrals.')}
          </p>
        </div>
        <div className={styles.footerButtons}>
          <Button kind="tertiary" size="md" onClick={() => navigate(followUpDetailsUrl)}>
            {t('viewFollowUpDetails', 'View follow-up details')}
          </Button>
          <Button kind="primary" size="md" onClick={() => navigate('/counter-referrals')}>
            {t('backToCounterReferrals', 'Back to Counter-Referrals')}
          </Button>
        </div>
      </section>
    </div>
  );
};

export default FollowUpSubmittedPage;

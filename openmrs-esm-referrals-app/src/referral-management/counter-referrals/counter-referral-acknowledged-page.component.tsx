import React from 'react';
import { Button, DataTableSkeleton, InlineNotification } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useSession } from '@openmrs/esm-framework';
import {
  formatCounterReferralDate,
  formatCounterReferralDateTime,
  getAcknowledgedByName,
  getAcknowledgementNextStepLabel,
  getCounterReferralCode,
  getCounterReferralDepartment,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getPersonInitials,
  getSendingClinicianName,
  useCounterReferral,
} from '../../resources/counter-referrals.resource';
import styles from './counter-referral-acknowledged-page.scss';

export const CounterReferralAcknowledgedPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const { uuid } = useParams<{ uuid: string }>();
  const { record, error, isLoading } = useCounterReferral(uuid);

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
          <h1 className={styles.pageTitle}>{t('acknowledgementConfirmationTitle', 'Acknowledgement Confirmation')}</h1>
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
  const sessionUserName = session?.user?.person?.display || session?.user?.display || null;
  const acknowledgedBy = getAcknowledgedByName(record, sessionUserName);
  const acknowledgedOn = formatCounterReferralDateTime(record.dateReviewed || record.dateSent);
  const selectedNextStepText = getAcknowledgementNextStepLabel(record.acknowledgementNextStep, t);

  const detailsUrl = `/counter-referrals/${encodeURIComponent(record.uuid)}?tab=received`;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('acknowledgementConfirmationTitle', 'Acknowledgement Confirmation')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'acknowledgementConfirmationSubtitle',
              'Confirm that the received counter-referral feedback has been acknowledged.',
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
          <span className={styles.statusAcknowledged}>{t('statusAcknowledged', 'Acknowledged')}</span>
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
                {t('feedbackAcknowledgedHeading', 'Feedback Acknowledged Successfully')}
              </h2>
              <p className={styles.successText}>
                {t('feedbackAcknowledgedLine1', 'The counter-referral feedback has been recorded as acknowledged.')}
              </p>
              <p className={styles.successSubtext}>
                {t(
                  'feedbackAcknowledgedLine2',
                  'The referring clinician can now proceed with the recommended follow-up actions.',
                )}
              </p>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('confirmationDetailsTitle', 'Confirmation Details')}</h2>
              <p className={styles.cardSubtitle}>
                {t('confirmationDetailsSubtitle', 'Reference information for the acknowledgement record.')}
              </p>
            </div>

            <div className={styles.confirmationGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
                <span className={styles.metaValue}>{counterReferralCode}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('originalReferralIdUpper', 'ORIGINAL REFERRAL ID')}</span>
                <span className={styles.metaValue}>{originalReferralId}</span>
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
                <span className={styles.metaLabel}>{t('acknowledgedByUpper', 'ACKNOWLEDGED BY')}</span>
                <span className={styles.metaValue}>{acknowledgedBy}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{t('acknowledgedOnUpper', 'ACKNOWLEDGED ON')}</span>
                <span className={styles.metaValue}>{acknowledgedOn}</span>
              </div>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('recommendedNextStepsTitle', 'Recommended Next Steps')}</h2>
              <p className={styles.cardSubtitle}>
                {t('recommendedNextStepsSubtitle', "Continue care based on the specialist's recommendations.")}
              </p>
            </div>

            <div className={styles.stepsList}>
              <div className={styles.stepRow}>
                <span className={styles.stepBadge}>1</span>
                <div className={styles.stepContent}>
                  <p className={styles.stepTitle}>
                    {t('nextStepItem1Title', 'Review the specialist recommendations')}
                  </p>
                  <p className={styles.stepDescription}>
                    {selectedNextStepText
                      ? `${selectedNextStepText}. ${record.followUpRecommendations || ''}`.trim()
                      : t(
                          'nextStepItem1Desc',
                          'Follow the treatment and monitoring advice recorded in the counter-referral.',
                        )}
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
                    {record.reviewNotes
                      ? record.reviewNotes
                      : t(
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
              <h2 className={styles.cardTitle}>{t('acknowledgementHistoryTitle', 'Acknowledgement History')}</h2>
              <p className={styles.cardSubtitle}>
                {t('acknowledgementHistorySubtitle', 'Current status of this feedback.')}
              </p>
            </div>
            <span className={styles.statusAcknowledged}>{t('statusAcknowledged', 'Acknowledged')}</span>

            <div className={styles.historyEntry}>
              <p className={styles.historyTitle}>{t('counterReferralAcknowledgedEvent', 'Feedback acknowledged')}</p>
              <p className={styles.historyMeta}>{`${acknowledgedOn} · ${acknowledgedBy}`}</p>
            </div>

            <div className={styles.historyEntry}>
              <p className={styles.historyTitle}>{t('feedbackReceivedEvent', 'Feedback received')}</p>
              <p className={styles.historyMeta}>{formatCounterReferralDateTime(record.dateSent)}</p>
            </div>
          </section>
        </aside>
      </div>

      <section className={styles.footerCard}>
        <div>
          <h3 className={styles.whatsNextTitle}>{t('whatsNextTitle', "What's next?")}</h3>
          <p className={styles.footerNote}>
            {t(
              'whatsNextSubtitle',
              'You can return to the counter-referral record or review the received feedback.',
            )}
          </p>
        </div>
        <div className={styles.footerButtons}>
          <Button kind="tertiary" size="md" onClick={() => navigate(detailsUrl)}>
            {t('viewCounterReferralDetails', 'View counter-referral details')}
          </Button>
          <Button kind="primary" size="md" onClick={() => navigate('/counter-referrals')}>
            {t('backToCounterReferrals', 'Back to Counter-Referrals')}
          </Button>
        </div>
      </section>

      <p className={styles.pageBottomDisclaimer}>
        {t(
          'acknowledgementConfirmationDisclaimer',
          'The acknowledgement status and timestamp have been saved in the OpenMRS backend.',
        )}
      </p>
    </div>
  );
};

export default CounterReferralAcknowledgedPage;

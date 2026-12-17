import React from 'react';
import classNames from 'classnames';
import { Button, DataTableSkeleton, InlineNotification } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import {
  formatCounterReferralDate,
  formatPatientGender,
  getCounterReferralCode,
  getCounterReferralDepartment,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getReferralOutcomeLabel,
  useCounterReferral,
} from '../../resources/counter-referrals.resource';
import styles from './counter-referral-print-page.scss';

export const CounterReferralPrintPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { uuid } = useParams<{ uuid: string }>();
  const { record, error, isLoading } = useCounterReferral(uuid);

  if (isLoading) {
    return (
      <div className={styles.pageContainer}>
        <DataTableSkeleton showHeader={false} showToolbar={false} rowCount={4} columnCount={3} />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className={styles.pageContainer}>
        <div className={classNames(styles.pageHeader, styles.noPrint)}>
          <h1 className={styles.pageTitle}>{t('printPreviewTitle', 'Print Preview')}</h1>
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

  const statusLabel =
    record.status === 'REVIEWED'
      ? t('statusReviewed', 'Reviewed')
      : record.status === 'NEEDS_REVIEW'
        ? t('statusNeedsReview', 'Needs Review')
        : t('statusSubmitted', 'Submitted');

  const statusClass =
    record.status === 'REVIEWED'
      ? styles.statusReviewed
      : record.status === 'NEEDS_REVIEW'
        ? styles.statusNeedsReview
        : styles.statusSubmitted;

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
  const feedbackProvidedBy =
    record.sendingProvider?.display || record.referralOrderSummary?.referredToProviderName || t('receivingTeam', 'Receiving team');
  const suggestedReview =
    [record.recommendedFollowUpPeriod, record.suggestedFollowUpService].filter(Boolean).join(' • ') ||
    t('asRecommended', 'As recommended');

  return (
    <div className={styles.pageContainer}>
      <div className={classNames(styles.pageHeader, styles.noPrint)}>
        <div>
          <h1 className={styles.pageTitle}>{t('printPreviewTitle', 'Print Preview')}</h1>
          <p className={styles.pageSubtitle}>
            {t('printPreviewSubtitle', 'Review the document before printing or saving as PDF.')}
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            kind="tertiary"
            size="md"
            onClick={() => navigate(`/counter-referrals/${encodeURIComponent(record.uuid)}`)}
          >
            {`← ${t('backToDetails', 'Back to Details')}`}
          </Button>
          <Button kind="primary" size="md" onClick={() => window.print()}>
            {t('printDetails', 'Print details')}
          </Button>
        </div>
      </div>

      <div className={styles.documentWrapper}>
        <article className={styles.documentSheet}>
          <div className={styles.docBrandHeader}>
            <div>
              <p className={styles.brandName}>OpenMRS</p>
              <p className={styles.brandTagline}>{t('o3ReferralsTagline', 'O3 REFERRALS')}</p>
              <h2 className={styles.docTitle}>{t('counterReferralSummaryUpper', 'COUNTER-REFERRAL SUMMARY')}</h2>
              <p className={styles.docSubtitle}>
                {t('clinicalFeedbackSummarySubtitle', 'Clinical feedback received from the specialist team')}
              </p>
            </div>
            <span className={classNames(styles.statusPill, statusClass)}>{statusLabel}</span>
          </div>

          <div className={styles.sectionBlock}>
            <p className={styles.tealSectionLabel}>{t('referralSummaryUpper', 'REFERRAL SUMMARY')}</p>
            <div className={styles.threeColGrid}>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('counterReferralIdUpper', 'COUNTER-REFERRAL ID')}</span>
                <span className={styles.fieldValue}>{getCounterReferralCode(record)}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('originalReferralIdUpper', 'ORIGINAL REFERRAL ID')}</span>
                <span className={styles.fieldValue}>{originalReferralId}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>
                  {record.direction === 'RECEIVED'
                    ? t('dateReceivedUpper', 'DATE RECEIVED')
                    : t('dateSentUpper', 'DATE SENT')}
                </span>
                <span className={styles.fieldValue}>{formatCounterReferralDate(record.dateSent)}</span>
              </div>
            </div>
          </div>

          <div className={styles.sectionBlock}>
            <h3 className={styles.sectionTitle}>{t('patientInformationTitle', 'Patient Information')}</h3>
            <p className={styles.sectionSubtitle}>
              {t('patientInformationSubtitle', 'Patient details associated with this counter-referral.')}
            </p>
            <div className={styles.fourColGrid}>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('fullNameUpper', 'FULL NAME')}</span>
                <span className={styles.fieldValue}>{patientName}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('patientIdentifierUpper', 'PATIENT IDENTIFIER')}</span>
                <span className={styles.fieldValue}>{patientId}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('dateOfBirthUpper', 'DATE OF BIRTH')}</span>
                <span className={styles.fieldValue}>{dateOfBirth}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('genderUpper', 'GENDER')}</span>
                <span className={styles.fieldValue}>{gender}</span>
              </div>
            </div>
          </div>

          <div className={styles.sectionBlock}>
            <h3 className={styles.sectionTitle}>{t('originalReferralCardTitle', 'Original Referral')}</h3>
            <p className={styles.sectionSubtitle}>
              {t('originalReferralPrintSubtitle', 'Referral linked to this counter-referral feedback.')}
            </p>
            <div className={styles.threeColGrid}>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('receivingDepartmentUpper', 'RECEIVING DEPARTMENT')}</span>
                <span className={styles.fieldValue}>{receivingDepartment}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('referringDepartmentUpper', 'REFERRING DEPARTMENT')}</span>
                <span className={styles.fieldValue}>{referringDepartment}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('referringClinicianUpper', 'REFERRING CLINICIAN')}</span>
                <span className={styles.fieldValue}>{referringClinician}</span>
              </div>
            </div>
          </div>

          <div className={styles.sectionBlock}>
            <h3 className={styles.sectionTitle}>{t('clinicalFindingsPrintTitle', 'Clinical Findings')}</h3>
            <p className={styles.bodyText}>{record.clinicalFindings}</p>
            {(record.investigationsResults || record.finalDiagnosis || record.treatmentProvided || record.medicationsSummary) && (
              <div className={styles.twoColGrid}>
                {record.finalDiagnosis && (
                  <div className={styles.fieldItem}>
                    <span className={styles.fieldLabel}>{t('finalWorkingDiagnosisUpper', 'FINAL / WORKING DIAGNOSIS')}</span>
                    <span className={styles.fieldValue}>{record.finalDiagnosis}</span>
                  </div>
                )}
                {record.investigationsResults && (
                  <div className={styles.fieldItem}>
                    <span className={styles.fieldLabel}>{t('investigationsResultsUpper', 'INVESTIGATIONS / RESULTS')}</span>
                    <span className={styles.fieldValue}>{record.investigationsResults}</span>
                  </div>
                )}
                {record.treatmentProvided && (
                  <div className={styles.fieldItem}>
                    <span className={styles.fieldLabel}>{t('treatmentInterventionUpper', 'TREATMENT / INTERVENTION')}</span>
                    <span className={styles.fieldValue}>{record.treatmentProvided}</span>
                  </div>
                )}
                {record.medicationsSummary && (
                  <div className={styles.fieldItem}>
                    <span className={styles.fieldLabel}>{t('medicationChangesUpper', 'MEDICATION CHANGES')}</span>
                    <span className={styles.fieldValue}>{record.medicationsSummary}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.sectionBlock}>
            <h3 className={styles.sectionTitle}>{t('recommendationsPlanTitle', 'Recommendations / Plan')}</h3>
            <p className={styles.bodyText}>{record.followUpRecommendations}</p>
            {record.referralOutcome && (
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('referralOutcomeUpper', 'REFERRAL OUTCOME')}</span>
                <span className={styles.fieldValue}>{getReferralOutcomeLabel(record.referralOutcome, t)}</span>
              </div>
            )}
          </div>

          <div className={styles.sectionBlock}>
            <h3 className={styles.sectionTitle}>{t('followUpPlanTitle', 'Follow-up Plan')}</h3>
            <div className={styles.twoColGrid}>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('suggestedReviewUpper', 'SUGGESTED REVIEW')}</span>
                <span className={styles.fieldValue}>{suggestedReview}</span>
              </div>
              <div className={styles.fieldItem}>
                <span className={styles.fieldLabel}>{t('feedbackProvidedByUpper', 'FEEDBACK PROVIDED BY')}</span>
                <span className={styles.fieldValue}>{feedbackProvidedBy}</span>
              </div>
            </div>
          </div>

          <p className={styles.docFooter}>
            {t(
              'printFooterDisclaimer',
              'OpenMRS O3 Referrals • Linked patient and clinical data from the OpenMRS backend.',
            )}
          </p>
        </article>
      </div>
    </div>
  );
};

export default CounterReferralPrintPage;

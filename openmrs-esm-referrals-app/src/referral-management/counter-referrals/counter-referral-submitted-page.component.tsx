import React from 'react';
import { Button } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import useSWR from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import {
  type CounterReferralRecord,
  getCounterReferralDisplayId,
  getCounterReferralPatientName,
  getReferralOutcomeLabel,
} from '../../resources/counter-referrals.resource';
import styles from './counter-referral-submitted-page.scss';

interface SubmittedRouteState {
  record?: CounterReferralRecord;
  fallbackSummary?: {
    referralId?: string;
    patientName?: string;
    patientId?: string;
    referringDepartment?: string;
    receivingDepartment?: string;
    finalDiagnosis?: string;
    referralOutcome?: string;
    followUpPlan?: string;
  };
}

export const CounterReferralSubmittedPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const state = (location.state as SubmittedRouteState | null) ?? null;
  const uuidParam = searchParams.get('id');

  const { data } = useSWR<{ data: CounterReferralRecord }>(
    !state?.record && uuidParam ? `${restBaseUrl}/counterreferral/${encodeURIComponent(uuidParam)}?v=default` : null,
    openmrsFetch,
  );

  const record = state?.record ?? data?.data ?? null;
  const fallback = state?.fallbackSummary;

  const referralId = record ? getCounterReferralDisplayId(record) : fallback?.referralId || '—';
  const patientName = record ? getCounterReferralPatientName(record) : fallback?.patientName || '—';
  const patientId = record?.patientSummary?.identifier || fallback?.patientId || '—';
  const referringDepartment =
    record?.receivingLocation?.display ||
    record?.referralOrderSummary?.encounterLocationName ||
    fallback?.referringDepartment ||
    '—';
  const receivingDepartment =
    record?.sendingLocation?.display ||
    record?.referralOrderSummary?.referredToLocationName ||
    fallback?.receivingDepartment ||
    '—';

  const diagnosisSummary =
    record?.finalDiagnosis ||
    fallback?.finalDiagnosis ||
    t('clinicalAssessmentRecorded', 'Clinical assessment recorded');

  const outcomeSummary = getReferralOutcomeLabel(record?.referralOutcome || fallback?.referralOutcome, t);
  const resolvedOutcome =
    outcomeSummary && outcomeSummary !== '—'
      ? outcomeSummary
      : t('outcomeTreatmentCompleted', 'Treatment completed');

  const followUpPlan =
    record?.recommendedFollowUpPeriod ||
    record?.suggestedFollowUpService ||
    fallback?.followUpPlan ||
    t('asDocumentedInFeedback', 'As documented in feedback');

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('counterReferralSubmittedTitle', 'Counter-Referral Submitted')}</h1>
        <p className={styles.pageSubtitle}>
          {t(
            'counterReferralSubmittedSubtitle',
            'The clinical feedback has been successfully recorded and linked to the original referral.',
          )}
        </p>
      </div>

      <section className={styles.confirmationCard}>
        <div className={styles.heroBlock}>
          <div className={styles.checkCircle} aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
                fill="currentColor"
              />
            </svg>
          </div>
          <h2 className={styles.heroTitle}>{t('feedbackSubmittedSuccessfully', 'Feedback submitted successfully')}</h2>
          <p className={styles.heroSubtitle}>
            {t('feedbackSubmittedSavedHint', 'Your counter-referral feedback has been saved.')}
          </p>
          <span className={styles.submittedPill}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
                fill="currentColor"
              />
            </svg>
            {t('statusSubmitted', 'Submitted')}
          </span>
        </div>

        <div className={styles.summarySection}>
          <h3 className={styles.sectionTitle}>{t('originalReferralDetailsTitle', 'Original Referral Details')}</h3>
          <div className={styles.fiveColGrid}>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('referralIdLabel', 'Referral ID')}</span>
              <span className={styles.fieldValue}>{referralId}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('patientNameLabel', 'Patient Name')}</span>
              <span className={styles.fieldValue}>{patientName}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('patientIdLabel', 'Patient ID')}</span>
              <span className={styles.fieldValue}>{patientId}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('referringDepartmentLabel', 'Referring Department')}</span>
              <span className={styles.fieldValue}>{referringDepartment}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('receivingDepartmentLabel', 'Receiving Department')}</span>
              <span className={styles.fieldValue}>{receivingDepartment}</span>
            </div>
          </div>
        </div>

        <div className={styles.summarySection}>
          <h3 className={styles.sectionTitle}>{t('submittedFeedbackSummaryTitle', 'Submitted Feedback Summary')}</h3>
          <div className={styles.threeColGrid}>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('finalWorkingDiagnosisLabel', 'Final / Working Diagnosis')}</span>
              <span className={styles.fieldValue}>{diagnosisSummary}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('referralOutcomeLabel', 'Referral Outcome')}</span>
              <span className={styles.fieldValue}>{resolvedOutcome}</span>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>{t('followUpPlanLabel', 'Follow-up Plan')}</span>
              <span className={styles.fieldValue}>{followUpPlan}</span>
            </div>
          </div>
        </div>

        <div className={styles.infoBanner}>
          <span className={styles.infoIconCircle} aria-hidden="true">
            i
          </span>
          <div>
            <p className={styles.infoTitle}>
              {t(
                'referringTeamReviewInfoTitle',
                'The referring team can review the findings, recommendations, and follow-up plan.',
              )}
            </p>
            <p className={styles.infoSubtitle}>
              {t(
                'referringTeamReviewInfoSubtitle',
                'This record remains linked to the original referral for continuity of care.',
              )}
            </p>
          </div>
        </div>

        <div className={styles.actionsRow}>
          <Button
            kind="primary"
            size="md"
            className={styles.backButton}
            onClick={() => navigate('/counter-referrals')}
          >
            {t('backToCounterReferrals', 'Back to Counter-Referrals')}
          </Button>
        </div>
      </section>

      <div className={styles.footerNote}>
        <p>
          {t(
            'counterReferralFooterLine1',
            'Counter-referral feedback supports continuity of care between referring and receiving teams.',
          )}
        </p>
        <p>{t('counterReferralFooterLine2', 'OpenMRS O3 Referrals • Clinical Workspace')}</p>
      </div>
    </div>
  );
};

export default CounterReferralSubmittedPage;

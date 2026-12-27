import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { isDesktop, useLayoutType, useLeftNav } from '@openmrs/esm-framework';
import IncomingReferralsPage from './incoming-referrals/incoming-referrals-page.component';
import ReviewIncomingReferralPage from './incoming-referrals/review-incoming-referral-page.component';
import CounterReferralsPage from './counter-referrals/counter-referrals-page.component';
import CreateCounterReferralPage from './counter-referrals/create-counter-referral-page.component';
import CounterReferralSubmittedPage from './counter-referrals/counter-referral-submitted-page.component';
import CounterReferralDetailsPage from './counter-referrals/counter-referral-details-page.component';
import CounterReferralPrintPage from './counter-referrals/counter-referral-print-page.component';
import AcknowledgeCounterReferralPage from './counter-referrals/acknowledge-counter-referral-page.component';
import CounterReferralAcknowledgedPage from './counter-referrals/counter-referral-acknowledged-page.component';
import RequestFollowUpPage from './counter-referrals/request-follow-up-page.component';
import FollowUpSubmittedPage from './counter-referrals/follow-up-submitted-page.component';
import FollowUpDetailsPage from './counter-referrals/follow-up-details-page.component';
import styles from './referrals-root.scss';

interface SectionPlaceholderProps {
  title: string;
  description: string;
}

const SectionPlaceholder: React.FC<SectionPlaceholderProps> = ({ title, description }) => (
  <section className={styles.placeholderSection}>
    <h2 className={styles.placeholderTitle}>{title}</h2>
    <p className={styles.placeholderDescription}>{description}</p>
  </section>
);

export const ReferralsRoot: React.FC = () => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const basePath = `${window.getOpenmrsSpaBase()}referrals`;

  useLeftNav({ name: 'referrals-left-panel-slot', basePath });

  return (
    <BrowserRouter basename={basePath}>
      <div className={styles.pageWrapper}>
        <main className={classNames(styles.pageContent, { [styles.hasLeftNav]: isDesktop(layout) })}>
          <Routes>
            <Route
              path="/"
              element={
                <SectionPlaceholder
                  title={t('myReferrals', 'My Referrals')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
            <Route
              path="/my-referrals"
              element={
                <SectionPlaceholder
                  title={t('myReferrals', 'My Referrals')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
            <Route path="/incoming-referrals" element={<IncomingReferralsPage />} />
            <Route path="/incoming-referrals/:uuid" element={<ReviewIncomingReferralPage />} />
            <Route path="/counter-referrals" element={<CounterReferralsPage />} />
            <Route path="/counter-referrals/create" element={<CreateCounterReferralPage />} />
            <Route path="/counter-referrals/submitted" element={<CounterReferralSubmittedPage />} />
            <Route path="/counter-referrals/:uuid" element={<CounterReferralDetailsPage />} />
            <Route path="/counter-referrals/:uuid/print" element={<CounterReferralPrintPage />} />
            <Route path="/counter-referrals/:uuid/acknowledge" element={<AcknowledgeCounterReferralPage />} />
            <Route path="/counter-referrals/:uuid/acknowledged" element={<CounterReferralAcknowledgedPage />} />
            <Route path="/counter-referrals/:uuid/follow-up" element={<RequestFollowUpPage />} />
            <Route path="/counter-referrals/follow-ups/:followUpUuid/submitted" element={<FollowUpSubmittedPage />} />
            <Route path="/counter-referrals/follow-ups/:followUpUuid" element={<FollowUpDetailsPage />} />
            <Route
              path="/messages"
              element={
                <SectionPlaceholder
                  title={t('referralMessages', 'Messages')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
            <Route
              path="/notifications"
              element={
                <SectionPlaceholder
                  title={t('referralNotifications', 'Notifications')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
            <Route
              path="/analytics"
              element={
                <SectionPlaceholder
                  title={t('referralAnalytics', 'Referral Analytics')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
};

export default ReferralsRoot;

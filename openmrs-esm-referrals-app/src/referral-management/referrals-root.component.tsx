import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { isDesktop, useLayoutType, useLeftNav } from '@openmrs/esm-framework';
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
            <Route
              path="/incoming-referrals"
              element={
                <SectionPlaceholder
                  title={t('incomingReferralsNav', 'Incoming Referrals')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
            <Route
              path="/counter-referrals"
              element={
                <SectionPlaceholder
                  title={t('counterReferrals', 'Counter-Referrals')}
                  description={t('sectionReadyHint', 'This referral section will be implemented next.')}
                />
              }
            />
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

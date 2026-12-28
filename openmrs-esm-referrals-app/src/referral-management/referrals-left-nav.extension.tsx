import React, { useMemo } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { useReferralInbox } from '../resources/referral-conversations.resource';
import { ConfigurableLink } from '@openmrs/esm-framework';

interface NavItem {
  key: string;
  path: string;
  matchPaths: Array<string>;
  labelKey: string;
  labelDefault: string;
}

const ReferralsLeftNavContent: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { unread, unreadThreads } = useReferralInbox();
  const counts = { messages: unreadThreads.size, notifications: unread.length };

  const basePath = `${window.getOpenmrsSpaBase()}referrals`;
  const relativePath = location.pathname.startsWith(basePath)
    ? location.pathname.slice(basePath.length) || '/'
    : '/';

  const items: Array<NavItem> = useMemo(
    () => [
      {
        key: 'my-referrals',
        path: '/my-referrals',
        matchPaths: ['/', '/my-referrals'],
        labelKey: 'myReferrals',
        labelDefault: 'My Referrals',
      },
      {
        key: 'incoming-referrals',
        path: '/incoming-referrals',
        matchPaths: ['/incoming-referrals'],
        labelKey: 'incomingReferralsNav',
        labelDefault: 'Incoming Referrals',
      },
      {
        key: 'counter-referrals',
        path: '/counter-referrals',
        matchPaths: ['/counter-referrals'],
        labelKey: 'counterReferrals',
        labelDefault: 'Counter-Referrals',
      },
      {
        key: 'messages',
        path: '/messages',
        matchPaths: ['/messages'],
        labelKey: 'referralMessages',
        labelDefault: 'Messages',
      },
      {
        key: 'notifications',
        path: '/notifications',
        matchPaths: ['/notifications'],
        labelKey: 'referralNotifications',
        labelDefault: 'Notifications',
      },
      {
        key: 'analytics',
        path: '/analytics',
        matchPaths: ['/analytics'],
        labelKey: 'referralAnalytics',
        labelDefault: 'Referral Analytics',
      },
    ],
    [],
  );

  return (
    <>
      {items.map((item) => {
        const count = counts[item.key];
        const isActive = item.matchPaths.some((p) =>
          p === '/' ? relativePath === '/' || relativePath === '' : relativePath.startsWith(p),
        );
        return (
          <ConfigurableLink
            key={item.key}
            to={`${basePath}${item.path}`}
            className={classNames('cds--side-nav__link', {
              'active-left-nav-link': isActive,
            })}
          >
            {t(item.labelKey, item.labelDefault)}{count ? ` (${count})` : ''}
          </ConfigurableLink>
        );
      })}
    </>
  );
};

export const ReferralsLeftNav: React.FC = () => (
  <BrowserRouter>
    <ReferralsLeftNavContent />
  </BrowserRouter>
);

export default ReferralsLeftNav;

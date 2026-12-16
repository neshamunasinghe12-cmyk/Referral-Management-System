import React, { useMemo } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { ConfigurableLink } from '@openmrs/esm-framework';

export interface ReferralsDashboardLinkConfig {
  title?: string;
}

const DashboardLinkContent: React.FC<ReferralsDashboardLinkConfig> = ({ title = 'Referral' }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const referralsPath = `${window.getOpenmrsSpaBase()}referrals`;

  const isActive = useMemo(() => location.pathname.startsWith(referralsPath), [location.pathname, referralsPath]);

  return (
    <ConfigurableLink
      to={referralsPath}
      className={classNames('cds--side-nav__link', { 'active-left-nav-link': isActive })}
    >
      {t('referralDashboardNavTitle', title)}
    </ConfigurableLink>
  );
};

export const ReferralsDashboardLink: React.FC<ReferralsDashboardLinkConfig> = (props) => (
  <BrowserRouter>
    <DashboardLinkContent {...props} />
  </BrowserRouter>
);

export default ReferralsDashboardLink;

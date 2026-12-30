import { defineConfigSchema, getAsyncLifecycle, getSyncLifecycle } from '@openmrs/esm-framework';
import { createDashboardLink } from '@openmrs/esm-patient-common-lib';
import ReferralsDashboardLink from './home-dashboard/referrals-dashboard-link.extension';

export const importTranslation = require.context('../translations', false, /.json$/, 'lazy');

const moduleName = '@openmrs/esm-referrals-app';

const options = {
  featureName: 'patient-referrals',
  moduleName,
};

export function startupApp() {
  defineConfigSchema(moduleName, {});
}

export const referralOrderBasketPanel = getAsyncLifecycle(
  () => import('./order-basket/referral-order-basket-panel.extension'),
  options,
);

export const addReferralOrderWorkspace = getAsyncLifecycle(
  () => import('./order-basket/add-referral-order.workspace'),
  options,
);

export const referralOrderActions = getAsyncLifecycle(
  () => import('./order-basket/referral-order-actions.extension'),
  options,
);

export const referralsDashboardLink = getSyncLifecycle(ReferralsDashboardLink, options);

export const referralsRoot = getAsyncLifecycle(
  () => import('./referral-management/referrals-root.component'),
  options,
);

export const referralsLeftNav = getAsyncLifecycle(
  () => import('./referral-management/referrals-left-nav.extension'),
  options,
);

export const patientReferralsDashboardLink = getSyncLifecycle(
  createDashboardLink({
    path: 'Referrals',
    title: 'Referrals',
    icon: 'omrs-icon-movement',
  }),
  options,
);

export const patientReferralsDashboard = getAsyncLifecycle(
  () => import('./patient-chart/patient-referrals-dashboard.component'),
  options,
);

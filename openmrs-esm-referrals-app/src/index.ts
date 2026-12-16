import { defineConfigSchema, getAsyncLifecycle } from '@openmrs/esm-framework';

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

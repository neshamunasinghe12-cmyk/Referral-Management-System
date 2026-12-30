import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Layer, OverflowMenu, OverflowMenuItem } from '@carbon/react';
import { launchWorkspace2, openmrsFetch, restBaseUrl, usePatient } from '@openmrs/esm-framework';
import {
  type PatientWorkspaceGroupProps,
  useOrderBasket,
} from '@openmrs/esm-patient-common-lib';
import {
  buildReferralBasketItemFromOrder,
  prepReferralOrderPostData,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
  type ReferralOrderWithTarget,
} from '../resources/referral-order-post-data';

interface ReferralOrderActionsProps {
  orderItem: ReferralOrderWithTarget;
  className?: string;
  responsiveSize?: 'sm' | 'md' | 'lg';
}

/**
 * Plugs into the Orders table "...-action-menu-items-slot" for `referralorder` rows.
 */
const ReferralOrderActions: React.FC<ReferralOrderActionsProps> = ({ orderItem, className, responsiveSize }) => {
  const { t } = useTranslation();
  const { patient } = usePatient();

  const { orders, setOrders } = useOrderBasket<ReferralOrderBasketItem>(
    patient,
    REFERRAL_ORDER_TYPE_UUID,
    prepReferralOrderPostData,
  );
  const alreadyInBasket = orders.some((x) => x.uuid === orderItem.uuid);

  const groupProps: PatientWorkspaceGroupProps = useMemo(
    () => ({
      showPatientBanner: 'tabletOnly',
      patient,
      patientUuid: patient?.id,
      activeVisit: orderItem.encounter?.visit,
    }),
    [patient, orderItem.encounter?.visit],
  );

  const windowProps = useMemo(
    () => ({ encounterUuid: orderItem.encounter?.uuid ?? '' }),
    [orderItem.encounter?.uuid],
  );

  const handleModifyOrder = useCallback(async () => {
    let hydratedOrder = orderItem;
    if ((!orderItem.referredToLocation || !orderItem.referredToProvider) && orderItem.uuid) {
      try {
        const res = await openmrsFetch<ReferralOrderWithTarget>(
          `${restBaseUrl}/order/${encodeURIComponent(orderItem.uuid)}?v=custom:(uuid,referredToProvider:ref,referredToLocation:ref)`,
        );
        if (res?.data) {
          hydratedOrder = {
            ...orderItem,
            referredToLocation: res.data.referredToLocation ?? orderItem.referredToLocation,
            referredToProvider: res.data.referredToProvider ?? orderItem.referredToProvider,
          };
        }
      } catch {
        // Proceed with the base order item if extra referral fields cannot be loaded.
      }
    }
    const referralItem = buildReferralBasketItemFromOrder(hydratedOrder, 'REVISE');
    launchWorkspace2('referrals-app-add-order-workspace', { order: referralItem }, windowProps, groupProps);
  }, [orderItem, windowProps, groupProps]);

  const handleCancelOrder = useCallback(() => {
    const discontinueItem = buildReferralBasketItemFromOrder(orderItem, 'DISCONTINUE');
    setOrders([...orders, discontinueItem]);
    launchWorkspace2('order-basket', {}, windowProps, groupProps);
  }, [orderItem, orders, setOrders, windowProps, groupProps]);

  if (!patient || orderItem.fulfillerStatus === 'DECLINED' || orderItem.fulfillerStatus === 'COMPLETED') {
    return null;
  }

  return (
    <Layer>
      <OverflowMenu
        aria-label={t('actionsMenu', 'Actions menu')}
        iconDescription={t('actionsMenu', 'Actions menu')}
        align="left"
        flipped
        size={responsiveSize}
        selectorPrimaryFocus="#modify"
      >
        <OverflowMenuItem
          className={className}
          disabled={alreadyInBasket}
          id="modify"
          itemText={t('modifyOrder', 'Modify order')}
          onClick={handleModifyOrder}
        />
        <OverflowMenuItem
          className={className}
          disabled={alreadyInBasket || orderItem?.action === 'DISCONTINUE'}
          hasDivider
          id="discontinue"
          isDelete
          itemText={t('cancelOrder', 'Cancel order')}
          onClick={handleCancelOrder}
        />
      </OverflowMenu>
    </Layer>
  );
};

export default ReferralOrderActions;

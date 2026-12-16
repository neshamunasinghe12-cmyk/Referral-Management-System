import React, { useCallback } from 'react';
import { Button } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, showSnackbar, Workspace2, type Workspace2DefinitionProps } from '@openmrs/esm-framework';
import {
  type OrderBasketWindowProps,
  type SharedWorkspaceGroupProps,
  useOrderBasket,
} from '@openmrs/esm-patient-common-lib';
import {
  prepReferralOrderPostData,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
} from '../resources/referral-order-post-data';
import ReferralOrderForm from './referral-order-form.component';
import styles from './add-referral-order.workspace.scss';

export interface AddReferralOrderWorkspaceParams {
  order?: ReferralOrderBasketItem;
}

export interface AddReferralOrderWorkspaceProps
  extends Workspace2DefinitionProps<
    AddReferralOrderWorkspaceParams,
    OrderBasketWindowProps,
    SharedWorkspaceGroupProps
  > {
  patient?: fhir.Patient;
  order?: ReferralOrderBasketItem;
}

export const AddReferralOrderWorkspace: React.FC<AddReferralOrderWorkspaceProps> = ({
  workspaceProps,
  windowProps,
  groupProps,
  patient: directPatient,
  order: directOrder,
  closeWorkspace,
}) => {
  const { t } = useTranslation();
  const patient = windowProps?.patient ?? groupProps?.patient ?? directPatient;
  const visitContext =
    windowProps?.visitContext !== undefined ? windowProps.visitContext : (groupProps?.activeVisit ?? null);
  const order = workspaceProps?.order ?? directOrder;

  const { orders, setOrders } = useOrderBasket<ReferralOrderBasketItem>(
    patient,
    REFERRAL_ORDER_TYPE_UUID,
    prepReferralOrderPostData,
  );

  const handleSaveFormOrder = useCallback(
    (orderItem: ReferralOrderBasketItem) => {
      const existingBasketId = order?._basketId;
      const existingIndex = order
        ? orders.findIndex(
            (item) =>
              item === order ||
              (existingBasketId && item._basketId === existingBasketId) ||
              (order.uuid && item.uuid === order.uuid),
          )
        : -1;
      if (existingIndex >= 0) {
        const updated = [...orders];
        updated[existingIndex] = orderItem;
        setOrders(updated);
      } else {
        setOrders([...orders, orderItem]);
      }
      showSnackbar({
        title: t('referralAddedToBasket', 'Referral order added to basket'),
        kind: 'success',
      });
      closeWorkspace({ discardUnsavedChanges: true });
    },
    [order, orders, setOrders, closeWorkspace, t],
  );

  const handleCancelForm = useCallback(() => {
    closeWorkspace({ discardUnsavedChanges: true });
  }, [closeWorkspace]);

  return (
    <Workspace2 title={t('addReferralOrder', 'Add referral order')}>
      <div className={styles.workspaceContainer}>
        <div className={styles.backHeader}>
          <Button
            kind="ghost"
            size="sm"
            className={styles.backButton}
            onClick={handleCancelForm}
            renderIcon={(props) => <ArrowLeftIcon size={16} {...props} />}
          >
            {t('backToOrderBasket', 'Back to order basket')}
          </Button>
        </div>

        <ReferralOrderForm
          patient={patient}
          initialOrder={order}
          initialVisit={visitContext}
          onSaveOrderToBasket={handleSaveFormOrder}
          onCancel={handleCancelForm}
        />
      </div>
    </Workspace2>
  );
};

export default AddReferralOrderWorkspace;

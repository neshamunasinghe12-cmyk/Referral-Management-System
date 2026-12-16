import React, { type ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';
import { Button, ClickableTile, Tile } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import * as esmFramework from '@openmrs/esm-framework';
import {
  AddIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  launchWorkspace2,
  showSnackbar,
  TrashCanIcon,
  useLayoutType,
  WarningIcon,
  type Workspace2DefinitionProps,
} from '@openmrs/esm-framework';
import { type OrderBasketExtensionProps, type OrderBasketItem, useOrderBasket } from '@openmrs/esm-patient-common-lib';
import {
  prepReferralOrderPostData,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
} from '../resources/referral-order-post-data';
import ReferralIcon from './referral-icon.component';
import styles from './referral-order-basket-panel.scss';

export interface ReferralOrderBasketPanelProps extends OrderBasketExtensionProps {
  launchReferralOrderForm?: (order?: OrderBasketItem) => void;
  launchChildWorkspace?: Workspace2DefinitionProps['launchChildWorkspace'];
}

interface ReferralBasketTileProps {
  orderBasketItem: ReferralOrderBasketItem;
  isTablet: boolean;
  onItemClick: () => void;
  onRemoveClick: () => void;
}

function getActionBadge(orderBasketItem: ReferralOrderBasketItem, t: (key: string, fallback: string) => string) {
  if (orderBasketItem.isOrderIncomplete) {
    return { label: t('orderActionIncomplete', 'Incomplete'), className: styles.orderActionIncompleteLabel };
  }
  switch (orderBasketItem.action) {
    case 'RENEW':
      return { label: t('orderActionRenew', 'Renew'), className: styles.orderActionRenewLabel };
    case 'REVISE':
      return { label: t('orderActionModify', 'Modify'), className: styles.orderActionModifyLabel };
    case 'DISCONTINUE':
      return { label: t('orderActionDiscontinue', 'Discontinue'), className: styles.orderActionDiscontinueLabel };
    default:
      return { label: t('orderActionNew', 'New'), className: styles.orderActionNewLabel };
  }
}

const ReferralBasketItemTile: React.FC<ReferralBasketTileProps> = ({
  orderBasketItem,
  isTablet,
  onItemClick,
  onRemoveClick,
}) => {
  const { t } = useTranslation();
  const shouldOnClickBeCalled = useRef(true);
  const badge = getActionBadge(orderBasketItem, t);

  const content = (
    <div className={styles.orderBasketItemTile}>
      <div>
        <span className={badge.className} role="status">
          {badge.label}
        </span>
        <br />
        <span className={styles.tileName}>{orderBasketItem.concept?.display || orderBasketItem.display}</span>
        {!!orderBasketItem.orderError && (
          <div className={styles.orderErrorText}>
            <WarningIcon size={16} />
            <span>
              {orderBasketItem.orderError.responseBody?.error?.message ?? orderBasketItem.orderError.message}
            </span>
          </div>
        )}
      </div>
      <Button
        className={styles.removeButton}
        kind="ghost"
        hasIconOnly
        renderIcon={(props: ComponentProps<typeof TrashCanIcon>) => <TrashCanIcon size={16} {...props} />}
        iconDescription={t('removeFromBasket', 'Remove from basket')}
        onClick={() => {
          shouldOnClickBeCalled.current = false;
          onRemoveClick();
        }}
        tooltipPosition="left"
      />
    </div>
  );

  return orderBasketItem.action === 'DISCONTINUE' ? (
    <Tile>{content}</Tile>
  ) : (
    <ClickableTile
      role="listitem"
      className={classNames({
        [styles.clickableTileTablet]: isTablet,
        [styles.clickableTileDesktop]: !isTablet,
      })}
      onClick={() => {
        if (shouldOnClickBeCalled.current) {
          onItemClick();
        }
        shouldOnClickBeCalled.current = true;
      }}
    >
      {content}
    </ClickableTile>
  );
};

const useWorkspace2StoreSafe: () => {
  openChildWorkspace?: (parentWorkspaceName: string, childWorkspaceName: string, props?: Record<string, unknown>) => void;
} = (esmFramework as Record<string, any>).useWorkspace2Store ?? (() => ({}));

export const ReferralOrderBasketPanelExtension: React.FC<ReferralOrderBasketPanelProps> = ({
  patient,
  launchChildWorkspace,
  visibleOrderPanels,
}) => {
  const { t } = useTranslation();
  const isTablet = useLayoutType() === 'tablet';
  const responsiveSize = isTablet ? 'md' : 'sm';
  const workspace2Store = useWorkspace2StoreSafe();

  const { orders, setOrders } = useOrderBasket<ReferralOrderBasketItem>(
    patient,
    REFERRAL_ORDER_TYPE_UUID,
    prepReferralOrderPostData,
  );

  const [isExpanded, setIsExpanded] = useState(orders.length > 0);

  const {
    incompleteOrderBasketItems,
    newOrderBasketItems,
    renewedOrderBasketItems,
    revisedOrderBasketItems,
    discontinuedOrderBasketItems,
  } = useMemo(() => {
    const incompleteOrderBasketItems: Array<ReferralOrderBasketItem> = [];
    const newOrderBasketItems: Array<ReferralOrderBasketItem> = [];
    const renewedOrderBasketItems: Array<ReferralOrderBasketItem> = [];
    const revisedOrderBasketItems: Array<ReferralOrderBasketItem> = [];
    const discontinuedOrderBasketItems: Array<ReferralOrderBasketItem> = [];

    orders.forEach((order) => {
      if (order?.isOrderIncomplete) {
        incompleteOrderBasketItems.push(order);
      } else if (order.action === 'NEW') {
        newOrderBasketItems.push(order);
      } else if (order.action === 'RENEW') {
        renewedOrderBasketItems.push(order);
      } else if (order.action === 'REVISE') {
        revisedOrderBasketItems.push(order);
      } else if (order.action === 'DISCONTINUE') {
        discontinuedOrderBasketItems.push(order);
      }
    });

    return {
      incompleteOrderBasketItems,
      newOrderBasketItems,
      renewedOrderBasketItems,
      revisedOrderBasketItems,
      discontinuedOrderBasketItems,
    };
  }, [orders]);

  const orderedBasketItems = useMemo(
    () => [
      ...incompleteOrderBasketItems,
      ...newOrderBasketItems,
      ...renewedOrderBasketItems,
      ...revisedOrderBasketItems,
      ...discontinuedOrderBasketItems,
    ],
    [
      incompleteOrderBasketItems,
      newOrderBasketItems,
      renewedOrderBasketItems,
      revisedOrderBasketItems,
      discontinuedOrderBasketItems,
    ],
  );

  const removeOrder = useCallback(
    (order: ReferralOrderBasketItem) => {
      const newOrders = [...orders];
      const idx = orders.indexOf(order);
      if (idx >= 0) {
        newOrders.splice(idx, 1);
      }
      setOrders(newOrders);
    },
    [orders, setOrders],
  );

  useEffect(() => {
    setIsExpanded(orders.length > 0);
  }, [orders]);

  const handleLaunchForm = useCallback(
    (order?: ReferralOrderBasketItem) => {
      const workspaceParams = order ? { order } : {};
      const handleLaunchError = (error: unknown) => {
        console.error('Failed to launch referral order workspace:', error);
        showSnackbar({
          title: t('referralWorkspaceLaunchFailed', 'Failed to open referral order form'),
          kind: 'error',
        });
      };

      if (launchChildWorkspace) {
        void launchChildWorkspace('referrals-app-add-order-workspace', workspaceParams).catch(handleLaunchError);
      } else if (workspace2Store?.openChildWorkspace) {
        workspace2Store.openChildWorkspace('order-basket', 'referrals-app-add-order-workspace', workspaceParams);
      } else {
        void launchWorkspace2(
          'referrals-app-add-order-workspace',
          workspaceParams,
          { patient, patientUuid: patient.id },
          { patient, patientUuid: patient.id },
        ).catch(handleLaunchError);
      }
    },
    [launchChildWorkspace, workspace2Store, patient, t],
  );

  if (visibleOrderPanels && !visibleOrderPanels.includes(REFERRAL_ORDER_TYPE_UUID)) {
    return null;
  }

  return (
    <Tile
      className={classNames(isTablet ? styles.tabletTile : styles.desktopTile, {
        [styles.collapsedTile]: !isExpanded,
      })}
    >
      <div className={classNames(isTablet ? styles.tabletContainer : styles.desktopContainer)}>
        <div className={styles.iconAndLabel}>
          <ReferralIcon isTablet={isTablet} />
          <h4 className={styles.heading}>{`${t('referralOrders', 'Referral orders')} (${orders.length})`}</h4>
        </div>

        <div className={styles.buttonContainer}>
          <Button
            className={styles.addButton}
            kind="ghost"
            renderIcon={(props: ComponentProps<typeof AddIcon>) => <AddIcon size={16} {...props} />}
            iconDescription={t('addReferral', 'Add referral')}
            onClick={() => handleLaunchForm()}
            size={responsiveSize}
          >
            {t('add', 'Add')}
          </Button>

          <Button
            className={styles.chevron}
            hasIconOnly
            kind="ghost"
            renderIcon={(props: ComponentProps<typeof ChevronUpIcon>) =>
              isExpanded ? <ChevronUpIcon size={16} {...props} /> : <ChevronDownIcon size={16} {...props} />
            }
            iconDescription={t('toggleReferralOrders', 'Toggle referral orders')}
            disabled={orders.length === 0}
            onClick={() => setIsExpanded(!isExpanded)}
            size={responsiveSize}
          />
        </div>
      </div>

      {isExpanded &&
        orderedBasketItems.map((order, index) => (
          <ReferralBasketItemTile
            key={order._basketId || order.uuid || `referral-item-${index}`}
            orderBasketItem={order}
            isTablet={isTablet}
            onItemClick={() => handleLaunchForm(order)}
            onRemoveClick={() => removeOrder(order)}
          />
        ))}
    </Tile>
  );
};

export default ReferralOrderBasketPanelExtension;

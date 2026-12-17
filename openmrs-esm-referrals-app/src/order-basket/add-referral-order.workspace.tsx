import React, { useCallback, useMemo, useState } from 'react';
import { Button, ContentSwitcher, Search, Switch } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, launchWorkspace2, showSnackbar, Workspace2, type Workspace2DefinitionProps } from '@openmrs/esm-framework';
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
import { usePatientReferralOrders } from '../resources/referral-orders.resource';
import { useReferralLocations } from '../resources/referral-providers.resource';
import {
  createReferralOrderFromTemplate,
  deleteCustomReferralTemplate,
  getAvailableReferralTemplates,
  type ReferralTemplate,
  useCustomReferralTemplates,
} from '../resources/referral-templates.resource';
import ReferralOrderForm from './referral-order-form.component';
import ReferralTemplateCard from './referral-template-card.component';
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

  // View state: 'templates' or 'form'
  const [activeView, setActiveView] = useState<'templates' | 'form'>(order ? 'form' : 'templates');
  const [selectedTemplate, setSelectedTemplate] = useState<ReferralTemplate | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'custom' | 'standard'>('all');

  const { locations } = useReferralLocations();
  const { customTemplates: savedCustomTemplates, mutate: mutateCustomTemplates } = useCustomReferralTemplates();
  const { referrals: patientReferrals } = usePatientReferralOrders(patient?.id, 100);

  const activeReferredDepartments = useMemo(() => {
    const uuids = new Set<string>();
    const names = new Set<string>();

    patientReferrals.forEach((ref) => {
      if (ref.fulfillerStatus === 'COMPLETED' || ref.fulfillerStatus === 'DECLINED') {
        return;
      }
      if (ref.referredToLocation?.uuid) {
        uuids.add(ref.referredToLocation.uuid);
      }
      if (ref.referredToLocation?.display) {
        names.add(ref.referredToLocation.display.trim().toLowerCase());
      }
    });

    orders.forEach((item) => {
      if (item.action === 'DISCONTINUE') {
        return;
      }
      const locUuid = item.destinationDepartmentUuid || item.destinationLocationUuid;
      if (locUuid) {
        uuids.add(locUuid);
      }
      if (item.destinationDepartmentName) {
        names.add(item.destinationDepartmentName.trim().toLowerCase());
      }
    });

    return { uuids, names };
  }, [patientReferrals, orders]);

  const isTemplateAlreadyReferred = useCallback(
    (template: ReferralTemplate) => {
      if (template.id === 'blank-referral') {
        return false;
      }
      if (template.defaultDepartmentUuid && activeReferredDepartments.uuids.has(template.defaultDepartmentUuid)) {
        return true;
      }
      if (
        template.defaultDepartmentName &&
        activeReferredDepartments.names.has(template.defaultDepartmentName.trim().toLowerCase())
      ) {
        return true;
      }
      return false;
    },
    [activeReferredDepartments],
  );

  const templates = useMemo(() => {
    return getAvailableReferralTemplates(searchQuery, categoryFilter, locations, savedCustomTemplates);
  }, [searchQuery, categoryFilter, locations, savedCustomTemplates]);

  const customTemplates = useMemo(() => templates.filter((t) => t.isCustom), [templates]);
  const standardTemplates = useMemo(() => templates.filter((t) => !t.isCustom), [templates]);

  const returnToOrderBasket = useCallback(
    async (discardUnsavedChanges = true) => {
      await closeWorkspace({ discardUnsavedChanges });
      void launchWorkspace2('order-basket', {}, windowProps, groupProps);
    },
    [closeWorkspace, windowProps, groupProps],
  );

  // 1-Click "Add to basket" from template card
  const handleDirectAddToBasket = useCallback(
    (template: ReferralTemplate) => {
      const orderItem = createReferralOrderFromTemplate(template, visitContext ?? null);
      setOrders([...orders, orderItem]);
      showSnackbar({
        title: t('referralAddedToBasket', 'Referral added to order basket'),
        kind: 'success',
      });
      void returnToOrderBasket(true);
    },
    [orders, setOrders, visitContext, returnToOrderBasket, t],
  );

  // "Order form ->" clicked
  const handleOpenOrderForm = useCallback((template: ReferralTemplate) => {
    setSelectedTemplate(template);
    setActiveView('form');
  }, []);

  // Form submitted -> save to basket (replace existing item if editing/completing an incomplete item)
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
      void returnToOrderBasket(true);
    },
    [order, orders, setOrders, returnToOrderBasket, t],
  );

  // Delete custom template
  const handleDeleteCustomTemplate = useCallback(
    async (templateId: string) => {
      try {
        await deleteCustomReferralTemplate(templateId);
        await mutateCustomTemplates();
        showSnackbar({
          title: t('templateDeleted', 'Custom template deleted'),
          kind: 'success',
        });
      } catch {
        showSnackbar({
          title: t('templateDeleteError', 'Failed to delete custom template'),
          kind: 'error',
        });
      }
    },
    [mutateCustomTemplates, t],
  );

  return (
    <Workspace2
      title={activeView === 'templates' ? t('addReferralOrder', 'Add referral order') : t('referralDetails', 'Referral details')}
    >
      <div className={styles.workspaceContainer}>
        {/* Top Back Header */}
        <div className={styles.backHeader}>
          {activeView === 'form' && !order ? (
            <Button
              kind="ghost"
              size="sm"
              className={styles.backButton}
              renderIcon={(props) => <ArrowLeftIcon size={16} {...props} />}
              onClick={() => setActiveView('templates')}
            >
              {t('backToTemplates', 'Back to referral templates')}
            </Button>
          ) : (
            <Button
              kind="ghost"
              size="sm"
              className={styles.backButton}
              renderIcon={(props) => <ArrowLeftIcon size={16} {...props} />}
              onClick={() => void returnToOrderBasket(false)}
            >
              {t('backToOrderBasket', 'Back to order basket')}
            </Button>
          )}
        </div>

        {/* View 1: Template Selection View */}
        {activeView === 'templates' && (
          <>
            <div className={styles.searchAndFilterSection}>
              <Search
                id="search-referral-templates"
                labelText={t('searchTemplates', 'Search referral templates')}
                placeholder={t('searchTemplatesPlaceholder', 'Search specialty, department, or template name...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
                size="md"
              />

              <div className={styles.filterBar}>
                <ContentSwitcher
                  size="sm"
                  selectedIndex={categoryFilter === 'all' ? 0 : categoryFilter === 'custom' ? 1 : 2}
                  onChange={(item) => {
                    if (item.name === 'all') setCategoryFilter('all');
                    else if (item.name === 'custom') setCategoryFilter('custom');
                    else if (item.name === 'standard') setCategoryFilter('standard');
                  }}
                >
                  <Switch name="all" text={t('allTemplates', 'All')} />
                  <Switch name="custom" text={t('myTemplates', 'My Templates')} />
                  <Switch name="standard" text={t('standardProtocols', 'Standard')} />
                </ContentSwitcher>
              </div>
            </div>

            <div className={styles.templatesList}>
              {/* My Custom Templates Section */}
              {customTemplates.length > 0 && (
                <>
                  <h5 className={styles.sectionHeading}>{`${t('mySavedTemplates', 'My Saved Templates')} (${customTemplates.length})`}</h5>
                  {customTemplates.map((template) => (
                    <ReferralTemplateCard
                      key={template.id}
                      template={template}
                      isAlreadyReferred={isTemplateAlreadyReferred(template)}
                      onDirectAddToBasket={handleDirectAddToBasket}
                      onOpenOrderForm={handleOpenOrderForm}
                      onDeleteCustomTemplate={handleDeleteCustomTemplate}
                    />
                  ))}
                </>
              )}

              {/* Hospital Standard Protocols */}
              {standardTemplates.length > 0 && (
                <>
                  <h5 className={styles.sectionHeading}>{`${t('hospitalProtocols', 'Hospital Protocols')} (${standardTemplates.length})`}</h5>
                  {standardTemplates.map((template) => (
                    <ReferralTemplateCard
                      key={template.id}
                      template={template}
                      isAlreadyReferred={isTemplateAlreadyReferred(template)}
                      onDirectAddToBasket={handleDirectAddToBasket}
                      onOpenOrderForm={handleOpenOrderForm}
                    />
                  ))}
                </>
              )}

              {templates.length === 0 && (
                <div className={styles.emptyState}>
                  <p>{t('noTemplatesFound', 'No referral templates found matching your search.')}</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* View 2: Detailed Referral Order Form */}
        {activeView === 'form' && patient && (
          <ReferralOrderForm
            patient={patient}
            initialTemplate={selectedTemplate}
            initialOrder={order}
            initialVisit={visitContext ?? null}
            onSaveOrderToBasket={handleSaveFormOrder}
            onCancel={() => (order ? closeWorkspace() : setActiveView('templates'))}
          />
        )}
      </div>
    </Workspace2>
  );
};

export default AddReferralOrderWorkspace;

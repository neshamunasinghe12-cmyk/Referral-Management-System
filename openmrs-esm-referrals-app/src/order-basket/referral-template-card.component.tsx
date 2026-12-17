import React, { type ComponentProps } from 'react';
import { Button, Tag, Tile } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { ArrowRightIcon, ShoppingCartIcon, TrashCanIcon, useLayoutType } from '@openmrs/esm-framework';
import { type ReferralTemplate } from '../resources/referral-templates.resource';
import styles from './referral-template-card.scss';

export interface ReferralTemplateCardProps {
  template: ReferralTemplate;
  isAlreadyReferred?: boolean;
  onDirectAddToBasket: (template: ReferralTemplate) => void;
  onOpenOrderForm: (template: ReferralTemplate) => void;
  onDeleteCustomTemplate?: (templateId: string) => void;
}

export const ReferralTemplateCard: React.FC<ReferralTemplateCardProps> = ({
  template,
  isAlreadyReferred = false,
  onDirectAddToBasket,
  onOpenOrderForm,
  onDeleteCustomTemplate,
}) => {
  const { t } = useTranslation();
  const isTablet = useLayoutType() === 'tablet';
  const buttonSize = isTablet ? 'md' : 'sm';
  const isBlank = template.id === 'blank-referral';

  return (
    <Tile className={styles.templateCard}>
      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <h4 className={styles.templateTitle}>{template.name}</h4>
          {!isBlank && isAlreadyReferred && (
            <Tag type="green" size="sm">
              {t('alreadyReferred', 'Already referred')}
            </Tag>
          )}
        </div>
        {template.isCustom && onDeleteCustomTemplate && (
          <Button
            hasIconOnly
            kind="ghost"
            size="sm"
            className={styles.deleteButton}
            renderIcon={(props: ComponentProps<typeof TrashCanIcon>) => <TrashCanIcon size={16} {...props} />}
            iconDescription={t('deleteTemplate', 'Delete custom template')}
            onClick={(e) => {
              e.stopPropagation();
              onDeleteCustomTemplate(template.id);
            }}
          />
        )}
      </div>

      <div className={styles.actionsRow}>
        {!isBlank && (
          <Button
            className={styles.actionBtn}
            kind="ghost"
            size={buttonSize}
            disabled={isAlreadyReferred}
            renderIcon={(props: ComponentProps<typeof ShoppingCartIcon>) => <ShoppingCartIcon size={16} {...props} />}
            onClick={() => onDirectAddToBasket(template)}
          >
            {t('addToBasket', 'Add to basket')}
          </Button>
        )}

        <Button
          className={styles.actionBtn}
          kind="ghost"
          size={buttonSize}
          disabled={!isBlank && isAlreadyReferred}
          renderIcon={(props: ComponentProps<typeof ArrowRightIcon>) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => onOpenOrderForm(template)}
        >
          {isBlank ? t('startNewReferral', 'New referral form') : t('orderForm', 'Order form')}
        </Button>
      </div>
    </Tile>
  );
};

export default ReferralTemplateCard;

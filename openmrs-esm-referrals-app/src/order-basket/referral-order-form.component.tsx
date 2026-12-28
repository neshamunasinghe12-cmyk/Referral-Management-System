import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  ButtonSet,
  Checkbox,
  ComboBox,
  Form,
  InlineNotification,
  Select,
  SelectItem,
  Stack,
  TextArea,
  TextInput,
} from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { getPatientName, OpenmrsDatePicker, showSnackbar, useLayoutType, useSession } from '@openmrs/esm-framework';
import { priorityOptions, useOrderBasket, type OrderBasketItem, type OrderUrgency } from '@openmrs/esm-patient-common-lib';
import {
  prepReferralOrderPostData,
  REFERRAL_ORDER_TYPE,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
} from '../resources/referral-order-post-data';
import { usePatientReferralOrders } from '../resources/referral-orders.resource';
import {
  getLocationLabel,
  getProviderLabel,
  type ReferralProvider,
  useReferralLocations,
  useReferralProviders,
} from '../resources/referral-providers.resource';
import { type ReferralTemplate, saveCustomReferralTemplate } from '../resources/referral-templates.resource';
import styles from './referral-order-form.scss';

export interface ReferralOrderFormProps {
  patient: fhir.Patient;
  initialTemplate?: ReferralTemplate | null;
  initialOrder?: OrderBasketItem | null;
  initialVisit?: OrderBasketItem['visit'];
  onSaveOrderToBasket: (order: ReferralOrderBasketItem) => void;
  onCancel: () => void;
}

export const ReferralOrderForm: React.FC<ReferralOrderFormProps> = ({
  patient,
  initialTemplate,
  initialOrder,
  initialVisit = null,
  onSaveOrderToBasket,
  onCancel,
}) => {
  const { t } = useTranslation();
  const isTablet = useLayoutType() === 'tablet';
  const existing = initialOrder as ReferralOrderBasketItem | null | undefined;
  const session = useSession();

  const { locations, isLoading: isLoadingLocations } = useReferralLocations();
  const { referrals: patientReferrals } = usePatientReferralOrders(patient?.id, 100);
  const { orders: basketOrders } = useOrderBasket<ReferralOrderBasketItem>(
    patient,
    REFERRAL_ORDER_TYPE_UUID,
    prepReferralOrderPostData,
  );

  const [selectedLocationUuid, setSelectedLocationUuid] = useState<string>(
    initialTemplate?.defaultDepartmentUuid ||
      existing?.destinationLocationUuid ||
      existing?.destinationDepartmentUuid ||
      '',
  );
  const [urgency, setUrgency] = useState<OrderUrgency>(
    initialTemplate?.defaultUrgency || (initialOrder?.urgency as OrderUrgency) || 'ROUTINE',
  );
  const [scheduledDate, setScheduledDate] = useState<Date | null>(
    initialOrder?.scheduledDate ? new Date(initialOrder.scheduledDate) : null,
  );
  const [clinicalReason, setClinicalReason] = useState<string>(
    existing?.orderReasonNonCoded || initialTemplate?.defaultClinicalReason || '',
  );
  const [clinicalNotes, setClinicalNotes] = useState<string>(
    initialOrder?.instructions || initialTemplate?.clinicalNotesTemplate || '',
  );

  const [saveAsTemplate, setSaveAsTemplate] = useState<boolean>(false);
  const [templateName, setTemplateName] = useState<string>(
    initialTemplate && initialTemplate.id !== 'blank-referral' ? `${initialTemplate.name} (Custom)` : '',
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [saveTemplateError, setSaveTemplateError] = useState<string>('');
  const [departmentWarning, setDepartmentWarning] = useState<string>('');

  useEffect(() => {
    if (locations.length === 0) {
      return;
    }

    if (selectedLocationUuid) {
      if (locations.some((loc) => loc.uuid === selectedLocationUuid)) {
        setDepartmentWarning('');
        return;
      }
      setSelectedLocationUuid('');
    }

    const preferredDepartment = initialTemplate?.defaultDepartmentName || existing?.destinationDepartmentName;
    if (preferredDepartment) {
      const matched = locations.find((loc) => getLocationLabel(loc).toLowerCase() === preferredDepartment.toLowerCase());
      if (matched) {
        setDepartmentWarning('');
        setSelectedLocationUuid(matched.uuid);
        return;
      }
      setDepartmentWarning(
        t(
          'missingDepartmentWarning',
          'Department "{{department}}" is not configured in this hospital. Please choose a receiving department.',
          { department: preferredDepartment },
        ),
      );
    } else if (selectedLocationUuid) {
      setDepartmentWarning(
        t(
          'staleDepartmentWarning',
          'The saved department for this template is no longer available. Please select a receiving department.',
        ),
      );
    }
  }, [
    locations,
    selectedLocationUuid,
    initialTemplate?.defaultDepartmentName,
    existing?.destinationDepartmentName,
    t,
  ]);

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.uuid === selectedLocationUuid) ?? null,
    [locations, selectedLocationUuid],
  );
  const departmentName = selectedLocation
    ? getLocationLabel(selectedLocation)
    : existing?.destinationDepartmentName || '';

  const { providers, isLoading: isLoadingProviders } = useReferralProviders(selectedLocationUuid || undefined);
  const [selectedProvider, setSelectedProvider] = useState<ReferralProvider | null>(null);
  const hasRestoredProviderRef = useRef(false);

  useEffect(() => {
    hasRestoredProviderRef.current = false;
  }, [initialOrder, initialTemplate]);

  useEffect(() => {
    if (!hasRestoredProviderRef.current && providers.length > 0) {
      const targetProviderUuid = existing?.destinationProviderUuid || initialTemplate?.defaultProviderUuid;
      const targetProviderName = existing?.destinationProviderName || initialTemplate?.defaultProviderName;
      const matched = targetProviderUuid
        ? providers.find((p) => p.uuid === targetProviderUuid)
        : targetProviderName
          ? providers.find((p) => getProviderLabel(p).toLowerCase() === targetProviderName.toLowerCase())
          : undefined;
      if (matched) {
        hasRestoredProviderRef.current = true;
        setSelectedProvider(matched);
        return;
      }
    }
    if (selectedProvider && !providers.some((p) => p.uuid === selectedProvider.uuid)) {
      setSelectedProvider(null);
    }
  }, [
    providers,
    existing?.destinationProviderUuid,
    existing?.destinationProviderName,
    initialTemplate?.defaultProviderUuid,
    initialTemplate?.defaultProviderName,
    selectedProvider,
  ]);

  const referringDoctorName = session?.user?.person?.display || session?.user?.display || '';
  const [submitted, setSubmitted] = useState<boolean>(false);
  const patientDisplayName = useMemo(() => (patient ? getPatientName(patient) : ''), [patient]);

  const departmentError =
    submitted && !selectedLocationUuid
      ? t('receivingDepartmentRequired', 'Please select a receiving department or clinic location.')
      : '';
  const doctorError =
    submitted && !selectedProvider ? t('referredToDoctorRequired', 'Please select a receiving doctor.') : '';
  const reasonError =
    submitted && !clinicalReason.trim()
      ? t('clinicalReasonRequired', 'Please enter a clinical reason for the referral.')
      : '';
  const scheduledDateError =
    submitted && urgency === 'ON_SCHEDULED_DATE' && !scheduledDate
      ? t('scheduledDateRequired', 'Scheduled date is required')
      : '';
  const templateNameError =
    submitted && saveAsTemplate && !templateName.trim()
      ? t('templateNameRequired', 'Please enter a name for your custom template.')
      : '';

  const handleUrgencyChange = useCallback((value: OrderUrgency) => {
    setUrgency(value);
    if (value !== 'ON_SCHEDULED_DATE') {
      setScheduledDate(null);
    }
  }, []);

  const handleDepartmentChange = useCallback((locationUuid: string) => {
    setSelectedLocationUuid(locationUuid);
    setSelectedProvider(null);
  }, []);

  const isDuplicateDepartment = useMemo(() => {
    if (initialOrder || !selectedLocationUuid) {
      return false;
    }
    const hasActiveReferral = patientReferrals.some(
      (ref) =>
        ref.fulfillerStatus !== 'COMPLETED' &&
        ref.fulfillerStatus !== 'DECLINED' &&
        ref.referredToLocation?.uuid === selectedLocationUuid,
    );
    const hasBasketReferral = basketOrders.some(
      (item) =>
        item.action !== 'DISCONTINUE' &&
        (item.destinationDepartmentUuid === selectedLocationUuid ||
          item.destinationLocationUuid === selectedLocationUuid),
    );
    return hasActiveReferral || hasBasketReferral;
  }, [initialOrder, selectedLocationUuid, patientReferrals, basketOrders]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitted(true);
      setSaveTemplateError('');

      if (isLoadingLocations || isLoadingProviders || isDuplicateDepartment) {
        return;
      }

      if (!selectedLocationUuid || !selectedProvider || !clinicalReason.trim()) {
        return;
      }

      if (urgency === 'ON_SCHEDULED_DATE' && !scheduledDate) {
        return;
      }

      if (saveAsTemplate && !templateName.trim()) {
        return;
      }

      if (saveAsTemplate && templateName.trim()) {
        try {
          setIsSubmitting(true);
          await saveCustomReferralTemplate({
            name: templateName.trim(),
            description: `Custom protocol for ${departmentName}`,
            specialty: departmentName,
            defaultUrgency: urgency,
            defaultDepartmentName: departmentName,
            defaultDepartmentUuid: selectedLocationUuid,
            defaultProviderUuid: selectedProvider.uuid,
            defaultProviderName: getProviderLabel(selectedProvider),
            defaultClinicalReason: clinicalReason.trim(),
            clinicalNotesTemplate: clinicalNotes,
          });
        } catch {
          showSnackbar({
            title: t('saveTemplateErrorTitle', 'Template error'),
            subtitle: t(
              'saveTemplatePartialWarning',
              'Failed to save custom template, but your referral order was added to the basket.',
            ),
            kind: 'error',
          });
        }
        setIsSubmitting(false);
      }

      const providerLabel = getProviderLabel(selectedProvider);
      const summaryDisplay = `${departmentName} Referral (${providerLabel})`;

      const finalizedOrder: ReferralOrderBasketItem = {
        ...(existing?._basketId ? { _basketId: existing._basketId } : {}),
        action: initialOrder?.action || 'NEW',
        previousOrder: initialOrder?.previousOrder,
        type: REFERRAL_ORDER_TYPE,
        display: summaryDisplay,
        concept: {
          uuid: initialTemplate?.conceptUuid || initialOrder?.concept?.uuid || REFERRAL_ORDER_TYPE_UUID,
          display: summaryDisplay,
        },
        urgency,
        instructions: clinicalNotes,
        orderReasonNonCoded: clinicalReason,
        scheduledDate: urgency === 'ON_SCHEDULED_DATE' ? scheduledDate : null,
        destinationLocationUuid: selectedLocationUuid,
        destinationDepartmentUuid: selectedLocationUuid,
        destinationDepartmentName: departmentName,
        destinationProviderUuid: selectedProvider.uuid,
        destinationProviderName: providerLabel,
        referringDoctorName,
        visit: existing?.visit ?? initialVisit ?? null,
        isOrderIncomplete: false,
      };

      onSaveOrderToBasket(finalizedOrder);
    },
    [
      selectedLocationUuid,
      clinicalReason,
      clinicalNotes,
      departmentName,
      urgency,
      scheduledDate,
      selectedProvider,
      referringDoctorName,
      saveAsTemplate,
      templateName,
      existing?._basketId,
      existing?.visit,
      initialVisit,
      initialTemplate,
      initialOrder,
      isLoadingLocations,
      isLoadingProviders,
      isDuplicateDepartment,
      onSaveOrderToBasket,
      t,
    ],
  );

  return (
    <Form onSubmit={handleSubmit} noValidate className={styles.orderForm}>
      <div className={styles.formContent}>
        <div className={styles.patientBanner}>
          <h4 className={styles.patientName}>{patientDisplayName}</h4>
          <p className={styles.patientMeta}>
            {patient?.gender ? `${patient.gender.toUpperCase()} • ` : ''}
            {patient?.birthDate ? `DOB: ${patient.birthDate}` : ''}
          </p>
        </div>

        {saveTemplateError && (
          <InlineNotification
            kind="error"
            title={t('saveTemplateErrorTitle', 'Template error')}
            subtitle={saveTemplateError}
            lowContrast
            className={styles.fieldGroup}
          />
        )}

        {departmentWarning && (
          <InlineNotification
            kind="warning"
            title={t('departmentUnavailable', 'Department unavailable')}
            subtitle={departmentWarning}
            lowContrast
            className={styles.fieldGroup}
          />
        )}

        <Stack gap={5}>
          <Select
            id="receiving-department"
            labelText={t('receivingDepartment', 'Receiving Department / Clinic Location *')}
            value={selectedLocationUuid}
            disabled={isLoadingLocations}
            invalid={Boolean(departmentError)}
            invalidText={departmentError}
            onChange={(e) => handleDepartmentChange(e.target.value)}
          >
            {isLoadingLocations ? (
              <SelectItem value="" text={t('loadingLocations', 'Loading departments...')} />
            ) : (
              <>
                {!selectedLocationUuid && (
                  <SelectItem value="" text={t('selectReceivingDepartment', 'Select a receiving department...')} />
                )}
                {locations.map((loc) => (
                  <SelectItem key={loc.uuid} value={loc.uuid} text={getLocationLabel(loc)} />
                ))}
              </>
            )}
          </Select>

          {isDuplicateDepartment && (
              <InlineNotification
                kind="error"
                title={t('alreadyReferredTitle', 'Active referral exists')}
                subtitle={t(
                  'duplicateReferralBlockedError',
                  'This patient already has an active or queued referral to this department. Modify or cancel the existing referral instead.',
                )}
                lowContrast
                hideCloseButton
              />
            )}

          <ComboBox
            id="referred-to-doctor"
            titleText={t('referredToDoctor', 'Refer to Doctor / Specialist *')}
            helperText={t('referredToDoctorHelper', 'Select a doctor in this department')}
            placeholder={
              isLoadingProviders ? t('loadingDoctors', 'Loading doctors...') : t('searchDoctor', 'Search doctor by name')
            }
            items={providers}
            itemToString={(item: ReferralProvider | null) => (item ? getProviderLabel(item) : '')}
            selectedItem={selectedProvider}
            invalid={Boolean(doctorError)}
            invalidText={doctorError}
            onChange={({ selectedItem }: { selectedItem: ReferralProvider | null }) =>
              setSelectedProvider(selectedItem ?? null)
            }
            shouldFilterItem={({ item, inputValue }: { item: ReferralProvider; inputValue: string }) =>
              !inputValue || getProviderLabel(item).toLowerCase().includes(inputValue.toLowerCase())
            }
          />

          <TextInput
            id="referring-doctor"
            labelText={t('referringDoctor', 'Referring Doctor')}
            value={referringDoctorName}
            readOnly
          />

          <Select
            id="referral-priority"
            labelText={t('priority', 'Priority')}
            value={urgency}
            onChange={(e) => handleUrgencyChange(e.target.value as OrderUrgency)}
          >
            {priorityOptions.map((option) => (
              <SelectItem key={option.value} value={option.value} text={option.label} />
            ))}
          </Select>

          {urgency === 'ON_SCHEDULED_DATE' && (
            <OpenmrsDatePicker
              id="scheduledDate"
              labelText={t('scheduledDate', 'Scheduled date')}
              minDate={new Date()}
              value={scheduledDate}
              invalid={Boolean(scheduledDateError)}
              invalidText={scheduledDateError}
              onChange={(date: Date) => setScheduledDate(date)}
              size={isTablet ? 'lg' : 'sm'}
            />
          )}

          <TextInput
            id="clinical-reason"
            labelText={t('clinicalReason', 'Clinical Reason for Referral *')}
            placeholder={t('clinicalReasonPlaceholder', 'Primary symptom, provisional diagnosis or question')}
            value={clinicalReason}
            invalid={Boolean(reasonError)}
            invalidText={reasonError}
            onChange={(e) => setClinicalReason(e.target.value)}
          />

          <TextArea
            id="clinical-notes"
            labelText={t('clinicalNotes', 'Clinical Notes & Patient History')}
            placeholder={t(
              'clinicalNotesPlaceholder',
              'Optional: relevant findings, attached lab/imaging results, or specific questions for specialist',
            )}
            rows={5}
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            helperText={t('notesHelper', 'Specific findings, attached reports, and questions for specialist.')}
          />

          <div className={styles.customTemplateSection}>
            <Checkbox
              id="save-as-template-checkbox"
              labelText={t('saveAsTemplate', 'Save as template')}
              checked={saveAsTemplate}
              onChange={(_, { checked }) => setSaveAsTemplate(checked)}
            />

            {saveAsTemplate && (
              <TextInput
                id="custom-template-name"
                className={styles.templateNameInput}
                labelText={t('customTemplateName', 'Template Name *')}
                placeholder="e.g. Rapid Outpatient Follow-Up"
                value={templateName}
                invalid={Boolean(templateNameError)}
                invalidText={templateNameError}
                onChange={(e) => setTemplateName(e.target.value)}
              />
            )}
          </div>
        </Stack>
      </div>

      <ButtonSet className={styles.buttonSet}>
        <Button className={styles.button} kind="secondary" size="xl" onClick={onCancel}>
          {t('discard', 'Discard')}
        </Button>

        <Button
          className={styles.button}
          kind="primary"
          size="xl"
          type="submit"
          disabled={isSubmitting || isLoadingLocations || isLoadingProviders}
        >
          {isSubmitting ? t('saving', 'Saving...') : t('saveOrder', 'Save order')}
        </Button>
      </ButtonSet>
    </Form>
  );
};

export default ReferralOrderForm;

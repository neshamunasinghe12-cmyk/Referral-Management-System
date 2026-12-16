import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  ButtonSet,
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
import { getPatientName, OpenmrsDatePicker, useLayoutType, useSession } from '@openmrs/esm-framework';
import { priorityOptions, type OrderBasketItem, type OrderUrgency } from '@openmrs/esm-patient-common-lib';
import {
  REFERRAL_ORDER_TYPE,
  REFERRAL_ORDER_TYPE_UUID,
  type ReferralOrderBasketItem,
} from '../resources/referral-order-post-data';
import {
  getLocationLabel,
  getProviderLabel,
  type ReferralProvider,
  useReferralLocations,
  useReferralProviders,
} from '../resources/referral-providers.resource';
import styles from './referral-order-form.scss';

const ANY_DOCTOR: ReferralProvider = {
  uuid: 'any-available-doctor',
  display: 'Any available doctor in department',
};

export interface ReferralOrderFormProps {
  patient: fhir.Patient;
  initialOrder?: OrderBasketItem | null;
  initialVisit?: OrderBasketItem['visit'];
  onSaveOrderToBasket: (order: ReferralOrderBasketItem) => void;
  onCancel: () => void;
}

export const ReferralOrderForm: React.FC<ReferralOrderFormProps> = ({
  patient,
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

  const [selectedLocationUuid, setSelectedLocationUuid] = useState<string>(
    existing?.destinationLocationUuid || existing?.destinationDepartmentUuid || '',
  );
  const [urgency, setUrgency] = useState<OrderUrgency>((initialOrder?.urgency as OrderUrgency) || 'ROUTINE');
  const [scheduledDate, setScheduledDate] = useState<Date | null>(
    initialOrder?.scheduledDate ? new Date(initialOrder.scheduledDate) : null,
  );
  const [clinicalReason, setClinicalReason] = useState<string>(existing?.orderReasonNonCoded || '');
  const [clinicalNotes, setClinicalNotes] = useState<string>(initialOrder?.instructions || '');

  useEffect(() => {
    if (locations.length === 0 || selectedLocationUuid) {
      return;
    }

    if (existing?.destinationDepartmentName) {
      const matched = locations.find(
        (loc) => getLocationLabel(loc).toLowerCase() === existing.destinationDepartmentName!.toLowerCase(),
      );
      if (matched) {
        setSelectedLocationUuid(matched.uuid);
        return;
      }
    }

    const fallback = locations.find((loc) => getLocationLabel(loc) === 'Outpatient Clinic') || locations[0];
    if (fallback) {
      setSelectedLocationUuid(fallback.uuid);
    }
  }, [locations, selectedLocationUuid, existing?.destinationDepartmentName]);

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.uuid === selectedLocationUuid) ?? null,
    [locations, selectedLocationUuid],
  );
  const departmentName = selectedLocation
    ? getLocationLabel(selectedLocation)
    : existing?.destinationDepartmentName || '';

  const { providers, isLoading: isLoadingProviders } = useReferralProviders(selectedLocationUuid || undefined);
  const providerOptions = useMemo(() => [ANY_DOCTOR, ...providers], [providers]);
  const [selectedProvider, setSelectedProvider] = useState<ReferralProvider>(ANY_DOCTOR);
  const hasRestoredProviderRef = useRef(false);

  useEffect(() => {
    hasRestoredProviderRef.current = false;
  }, [initialOrder]);

  useEffect(() => {
    if (!hasRestoredProviderRef.current && providers.length > 0) {
      const matched = existing?.destinationProviderUuid
        ? providers.find((p) => p.uuid === existing.destinationProviderUuid)
        : existing?.destinationProviderName
          ? providers.find((p) => getProviderLabel(p).toLowerCase() === existing.destinationProviderName!.toLowerCase())
          : undefined;
      if (matched) {
        hasRestoredProviderRef.current = true;
        setSelectedProvider(matched);
        return;
      }
    }
    if (selectedProvider.uuid !== ANY_DOCTOR.uuid && !providers.some((p) => p.uuid === selectedProvider.uuid)) {
      setSelectedProvider(ANY_DOCTOR);
    }
  }, [providers, existing?.destinationProviderUuid, existing?.destinationProviderName, selectedProvider.uuid]);

  const referringDoctorName = session?.user?.person?.display || session?.user?.display || '';
  const [errorMessage, setErrorMessage] = useState<string>('');
  const patientDisplayName = useMemo(() => (patient ? getPatientName(patient) : ''), [patient]);

  const handleUrgencyChange = useCallback((value: OrderUrgency) => {
    setUrgency(value);
    if (value !== 'ON_SCHEDULED_DATE') {
      setScheduledDate(null);
    }
  }, []);

  const handleDepartmentChange = useCallback((locationUuid: string) => {
    setSelectedLocationUuid(locationUuid);
    setSelectedProvider(ANY_DOCTOR);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMessage('');

      if (!selectedLocationUuid) {
        setErrorMessage(t('receivingDepartmentRequired', 'Please select a receiving department or clinic location.'));
        return;
      }

      if (!clinicalReason.trim()) {
        setErrorMessage(t('clinicalReasonRequired', 'Please enter a clinical reason for the referral.'));
        return;
      }

      if (urgency === 'ON_SCHEDULED_DATE' && !scheduledDate) {
        setErrorMessage(t('scheduledDateRequired', 'Scheduled date is required'));
        return;
      }

      const summaryDisplay =
        selectedProvider.uuid === ANY_DOCTOR.uuid
          ? `${departmentName} Referral`
          : `${departmentName} Referral (${getProviderLabel(selectedProvider)})`;

      const finalizedOrder: ReferralOrderBasketItem = {
        ...(existing?._basketId ? { _basketId: existing._basketId } : {}),
        action: initialOrder?.action || 'NEW',
        previousOrder: initialOrder?.previousOrder,
        type: REFERRAL_ORDER_TYPE,
        display: summaryDisplay,
        concept: {
          uuid: initialOrder?.concept?.uuid || REFERRAL_ORDER_TYPE_UUID,
          display: summaryDisplay,
        },
        urgency,
        instructions: clinicalNotes,
        orderReasonNonCoded: clinicalReason,
        scheduledDate: urgency === 'ON_SCHEDULED_DATE' ? scheduledDate : null,
        destinationLocationUuid: selectedLocationUuid,
        destinationDepartmentUuid: selectedLocationUuid,
        destinationDepartmentName: departmentName,
        destinationProviderUuid: selectedProvider.uuid === ANY_DOCTOR.uuid ? null : selectedProvider.uuid,
        destinationProviderName: selectedProvider.uuid === ANY_DOCTOR.uuid ? null : getProviderLabel(selectedProvider),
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
      existing?._basketId,
      existing?.visit,
      initialVisit,
      initialOrder,
      onSaveOrderToBasket,
      t,
    ],
  );

  return (
    <Form onSubmit={handleSubmit} className={styles.orderForm}>
      <div className={styles.formContent}>
        <div className={styles.patientBanner}>
          <h4 className={styles.patientName}>{patientDisplayName}</h4>
          <p className={styles.patientMeta}>
            {patient?.gender ? `${patient.gender.toUpperCase()} • ` : ''}
            {patient?.birthDate ? `DOB: ${patient.birthDate}` : ''}
          </p>
        </div>

        {errorMessage && (
          <InlineNotification
            kind="error"
            title={t('validationError', 'Validation error')}
            subtitle={errorMessage}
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
            onChange={(e) => handleDepartmentChange(e.target.value)}
            required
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

          <ComboBox
            id="referred-to-doctor"
            titleText={t('referredToDoctor', 'Refer to Doctor / Specialist')}
            helperText={t('referredToDoctorHelper', 'Choose a doctor in this department, or leave as any available doctor')}
            placeholder={
              isLoadingProviders ? t('loadingDoctors', 'Loading doctors...') : t('searchDoctor', 'Search doctor by name')
            }
            items={providerOptions}
            itemToString={(item: ReferralProvider | null) => (item ? getProviderLabel(item) : '')}
            selectedItem={selectedProvider}
            onChange={({ selectedItem }: { selectedItem: ReferralProvider | null }) =>
              setSelectedProvider(selectedItem ?? ANY_DOCTOR)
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
              onChange={(date: Date) => setScheduledDate(date)}
              size={isTablet ? 'lg' : 'sm'}
            />
          )}

          <TextInput
            id="clinical-reason"
            labelText={t('clinicalReason', 'Clinical Reason for Referral *')}
            placeholder={t('clinicalReasonPlaceholder', 'Primary symptom, provisional diagnosis or question')}
            value={clinicalReason}
            onChange={(e) => setClinicalReason(e.target.value)}
            required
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
        </Stack>
      </div>

      <ButtonSet className={styles.buttonSet}>
        <Button className={styles.button} kind="secondary" size="xl" onClick={onCancel}>
          {t('discard', 'Discard')}
        </Button>

        <Button className={styles.button} kind="primary" size="xl" type="submit">
          {t('saveOrder', 'Save order')}
        </Button>
      </ButtonSet>
    </Form>
  );
};

export default ReferralOrderForm;

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames';
import {
  Button,
  ComboBox,
  Form,
  InlineNotification,
  RadioButton,
  RadioButtonGroup,
  Select,
  SelectItem,
  Stack,
  TextArea,
  TextInput,
} from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { showSnackbar, useSession } from '@openmrs/esm-framework';
import {
  getReferralProviderName,
  type ReferralOrderSummary,
  useReferralOrder,
  useReferralOrders,
} from '../../resources/referral-orders.resource';
import { getLocationLabel, useReferralLocations } from '../../resources/referral-providers.resource';
import {
  createCounterReferral,
  extractPatientDisplayName,
  extractPatientIdentifier,
  getCounterReferralCode,
  indexCounterReferralsByOrderUuid,
  REFERRAL_OUTCOME_OPTIONS,
  type ReferralOutcomeOption,
  type SearchablePatient,
  useCounterReferrals,
  usePatientSearch,
} from '../../resources/counter-referrals.resource';
import styles from './create-counter-referral-page.scss';

const COMMON_DIAGNOSES = [
  'Essential hypertension',
  'Type 2 diabetes mellitus',
  'Stable angina / Coronary artery disease',
  'Bronchial asthma',
  'Chronic kidney disease',
  'Acute appendicitis (post-op)',
  'Major depressive disorder',
  'Dermatitis / Eczema',
  'Osteoarthritis',
  'Clinical assessment completed - no acute pathology',
];

function getOrderDropdownLabel(order: ReferralOrderSummary): string {
  const orderNumber = order.orderNumber || order.uuid.slice(0, 8).toUpperCase();
  const patientName = extractPatientDisplayName(order.patient?.person?.display || order.patient?.display);
  return `${orderNumber} — ${patientName}`;
}

function orderToSearchablePatient(order: ReferralOrderSummary): SearchablePatient | null {
  if (!order.patient?.uuid) {
    return null;
  }
  const name = extractPatientDisplayName(order.patient.person?.display || order.patient.display);
  const identifier = extractPatientIdentifier(order.patient.display, order.patient.uuid);
  return {
    uuid: order.patient.uuid,
    display: order.patient.display || name,
    name,
    identifier,
  };
}

export const CreateCounterReferralPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const [searchParams] = useSearchParams();
  const initialReferralUuid = searchParams.get('referralId') || '';

  const { referrals: fetchedReferrals, isLoading: isLoadingReferrals } = useReferralOrders(100);
  const { order: initialReferralOrder } = useReferralOrder(initialReferralUuid || undefined);
  const referrals = useMemo(() => {
    if (!initialReferralOrder || fetchedReferrals.some((item) => item.uuid === initialReferralOrder.uuid)) {
      return fetchedReferrals;
    }
    return [initialReferralOrder, ...fetchedReferrals];
  }, [fetchedReferrals, initialReferralOrder]);
  const { counterReferrals, mutate: mutateCounterReferrals } = useCounterReferrals(100);
  const { locations } = useReferralLocations();

  const [selectedOrderUuid, setSelectedOrderUuid] = useState<string>(initialReferralUuid);
  const [selectedPatient, setSelectedPatient] = useState<SearchablePatient | null>(null);
  const [patientSearchQuery, setPatientSearchQuery] = useState<string>('');
  const [customReferringLocationUuid, setCustomReferringLocationUuid] = useState<string>('');
  const [customReferringClinician, setCustomReferringClinician] = useState<string>('');
  const [clinicalFindings, setClinicalFindings] = useState<string>('');
  const [investigationsResults, setInvestigationsResults] = useState<string>('');
  const [finalDiagnosis, setFinalDiagnosis] = useState<string>('');
  const [treatmentProvided, setTreatmentProvided] = useState<string>('');
  const [medicationsSummary, setMedicationsSummary] = useState<string>('');
  const [clinicalRecommendations, setClinicalRecommendations] = useState<string>('');
  const [suggestedFollowUpService, setSuggestedFollowUpService] = useState<string>('');
  const [recommendedFollowUpPeriod, setRecommendedFollowUpPeriod] = useState<string>('');
  const [referralOutcome, setReferralOutcome] = useState<ReferralOutcomeOption | ''>('');
  const [followUpRequired, setFollowUpRequired] = useState<boolean>(false);

  const [submitted, setSubmitted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');

  const { patients: searchedPatients } = usePatientSearch(patientSearchQuery);

  useEffect(() => {
    if (!initialReferralUuid || referrals.length === 0) {
      return;
    }
    const matched = referrals.find((item) => item.uuid === initialReferralUuid);
    if (matched) {
      setSelectedOrderUuid(matched.uuid);
      const patient = orderToSearchablePatient(matched);
      if (patient) {
        setSelectedPatient(patient);
      }
    }
  }, [referrals, initialReferralUuid]);

  const patientOptions = useMemo<Array<SearchablePatient>>(() => {
    const byUuid = new Map<string, SearchablePatient>();
    if (selectedPatient) {
      byUuid.set(selectedPatient.uuid, selectedPatient);
    }
    for (const pat of searchedPatients) {
      if (!byUuid.has(pat.uuid)) {
        byUuid.set(pat.uuid, pat);
      }
    }
    for (const order of referrals) {
      const pat = orderToSearchablePatient(order);
      if (pat && !byUuid.has(pat.uuid)) {
        byUuid.set(pat.uuid, pat);
      }
    }
    return Array.from(byUuid.values());
  }, [selectedPatient, searchedPatients, referrals]);

  const existingCounterReferralByOrderUuid = useMemo(
    () => indexCounterReferralsByOrderUuid(counterReferrals),
    [counterReferrals],
  );

  const visibleReferrals = useMemo(() => {
    if (!selectedPatient) {
      return referrals;
    }
    return referrals.filter((order) => order.patient?.uuid === selectedPatient.uuid);
  }, [referrals, selectedPatient]);

  const availableVisibleReferrals = useMemo(
    () => visibleReferrals.filter((order) => !existingCounterReferralByOrderUuid.has(order.uuid)),
    [visibleReferrals, existingCounterReferralByOrderUuid],
  );

  const selectedOrder = useMemo(
    () => referrals.find((item) => item.uuid === selectedOrderUuid) ?? null,
    [referrals, selectedOrderUuid],
  );

  const existingCounterReferralForOrder = useMemo(
    () => (selectedOrderUuid ? existingCounterReferralByOrderUuid.get(selectedOrderUuid) ?? null : null),
    [existingCounterReferralByOrderUuid, selectedOrderUuid],
  );

  const handlePatientSelect = useCallback(
    (patient: SearchablePatient | null) => {
      setSelectedPatient(patient);
      if (!patient) {
        setSelectedOrderUuid('');
        return;
      }
      const matchingAvailableOrders = referrals.filter(
        (order) => order.patient?.uuid === patient.uuid && !existingCounterReferralByOrderUuid.has(order.uuid),
      );
      setSelectedOrderUuid(matchingAvailableOrders[0]?.uuid || '');
    },
    [referrals, existingCounterReferralByOrderUuid],
  );

  const handleOrderSelect = useCallback(
    (orderUuid: string) => {
      setSelectedOrderUuid(orderUuid);
      if (!orderUuid) {
        return;
      }
      const order = referrals.find((item) => item.uuid === orderUuid);
      if (order) {
        const pat = orderToSearchablePatient(order);
        if (pat) {
          setSelectedPatient(pat);
        }
      }
    },
    [referrals],
  );

  const patientName = useMemo(() => {
    if (selectedPatient) {
      return selectedPatient.name;
    }
    if (!selectedOrder) {
      return '';
    }
    return extractPatientDisplayName(selectedOrder.patient?.person?.display || selectedOrder.patient?.display);
  }, [selectedPatient, selectedOrder]);

  const patientId = useMemo(() => {
    if (selectedPatient) {
      return selectedPatient.identifier;
    }
    if (!selectedOrder) {
      return '';
    }
    return extractPatientIdentifier(selectedOrder.patient?.display, selectedOrder.patient?.uuid);
  }, [selectedPatient, selectedOrder]);

  const selectedCustomLocation = useMemo(
    () => locations.find((loc) => loc.uuid === customReferringLocationUuid) ?? null,
    [locations, customReferringLocationUuid],
  );

  const referringDepartment =
    selectedOrder?.encounter?.location?.display ||
    (selectedCustomLocation ? getLocationLabel(selectedCustomLocation) : '—');
  const receivingDepartment =
    selectedOrder?.referredToLocation?.display || session?.sessionLocation?.display || '—';
  const referringClinician = selectedOrder
    ? getReferralProviderName(selectedOrder.orderer)
    : customReferringClinician;

  const handleOutcomeChange = useCallback((value: ReferralOutcomeOption) => {
    setReferralOutcome(value);
    if (value === 'TREATMENT_COMPLETED') {
      setFollowUpRequired(false);
    } else if (value === 'FOLLOW_UP_REQUIRED') {
      setFollowUpRequired(true);
    }
  }, []);

  const isDischargedOutcome = referralOutcome === 'TREATMENT_COMPLETED';
  const effectiveFollowUpRequired = isDischargedOutcome ? false : followUpRequired;
  const requiresFollowUpPeriod = referralOutcome === 'FOLLOW_UP_REQUIRED' || effectiveFollowUpRequired;
  const requiresFollowUpService = referralOutcome === 'REFERRED_TO_ANOTHER_SERVICE';

  const duplicateOrderError = existingCounterReferralForOrder
    ? t(
        'counterReferralAlreadyExistsForOrder',
        'A counter-referral ({{code}}) already exists for this original referral. Only one counter-referral can be created per referral order.',
        { code: getCounterReferralCode(existingCounterReferralForOrder) },
      )
    : '';
  const patientRequiredError =
    submitted && !selectedOrderUuid && !selectedPatient?.uuid
      ? t('counterReferralPatientOrOrderRequired', 'Please search and select a patient or referral order.')
      : '';
  const findingsError =
    submitted && !clinicalFindings.trim()
      ? t('counterReferralFindingsRequired', 'Please enter clinical findings or assessment.')
      : '';
  const recommendationsError =
    submitted && !clinicalRecommendations.trim()
      ? t('counterReferralFollowUpRequired', 'Please enter clinical recommendations.')
      : '';
  const outcomeError =
    submitted && !referralOutcome ? t('referralOutcomeRequired', 'Please select a referral outcome.') : '';
  const followUpPeriodError =
    submitted && requiresFollowUpPeriod && !recommendedFollowUpPeriod.trim()
      ? t('recommendedFollowUpRequired', 'Please enter a recommended follow-up period.')
      : '';
  const followUpServiceError =
    submitted && requiresFollowUpService && !suggestedFollowUpService.trim()
      ? t('suggestedFollowUpServiceRequired', 'Please select a suggested follow-up service.')
      : '';

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitted(true);
      setSubmitError('');

      const targetPatientUuid = selectedPatient?.uuid || selectedOrder?.patient?.uuid;
      const missingConditionalField =
        (requiresFollowUpPeriod && !recommendedFollowUpPeriod.trim()) ||
        (requiresFollowUpService && !suggestedFollowUpService.trim());

      if (
        existingCounterReferralForOrder ||
        (!selectedOrderUuid && !targetPatientUuid) ||
        !clinicalFindings.trim() ||
        !clinicalRecommendations.trim() ||
        !referralOutcome ||
        missingConditionalField
      ) {
        if (existingCounterReferralForOrder) {
          setSubmitError(duplicateOrderError);
        }
        return;
      }

      setIsSubmitting(true);
      try {
        const created = await createCounterReferral({
          referralOrder: selectedOrderUuid || undefined,
          patient: targetPatientUuid,
          sendingLocation: selectedOrder?.referredToLocation?.uuid || session?.sessionLocation?.uuid,
          receivingLocation:
            selectedOrder?.encounter?.location?.uuid || customReferringLocationUuid || undefined,
          direction: 'SENT',
          clinicalFindings: clinicalFindings.trim(),
          investigationsResults: investigationsResults.trim() || undefined,
          finalDiagnosis: finalDiagnosis.trim() || undefined,
          treatmentProvided: treatmentProvided.trim() || undefined,
          medicationsSummary: medicationsSummary.trim() || undefined,
          followUpRecommendations: clinicalRecommendations.trim(),
          suggestedFollowUpService: suggestedFollowUpService.trim() || undefined,
          recommendedFollowUpPeriod: recommendedFollowUpPeriod.trim() || undefined,
          referralOutcome,
          followUpRequired: effectiveFollowUpRequired,
          status: 'SUBMITTED',
        });

        await mutateCounterReferrals();

        showSnackbar({
          title: t('counterReferralCreated', 'Counter-referral saved'),
          kind: 'success',
        });

        navigate(`/counter-referrals/submitted?id=${encodeURIComponent(created.uuid)}`, {
          state: {
            record: created,
            fallbackSummary: {
              referralId:
                selectedOrder?.orderNumber ||
                created.counterReferralNumber ||
                (selectedOrderUuid ? selectedOrderUuid.slice(0, 8).toUpperCase() : 'Direct'),
              patientName,
              patientId,
              referringDepartment,
              receivingDepartment,
              finalDiagnosis: finalDiagnosis.trim(),
              referralOutcome,
              followUpPlan: recommendedFollowUpPeriod.trim() || suggestedFollowUpService.trim(),
            },
          },
        });
      } catch (err: any) {
        const message =
          err?.responseBody?.error?.message ||
          err?.message ||
          t('counterReferralSaveFailed', 'Unable to save counter-referral. Please try again.');
        setSubmitError(message);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      existingCounterReferralForOrder,
      duplicateOrderError,
      mutateCounterReferrals,
      selectedOrderUuid,
      selectedPatient,
      selectedOrder,
      session?.sessionLocation?.uuid,
      customReferringLocationUuid,
      clinicalFindings,
      investigationsResults,
      finalDiagnosis,
      treatmentProvided,
      medicationsSummary,
      clinicalRecommendations,
      suggestedFollowUpService,
      recommendedFollowUpPeriod,
      referralOutcome,
      effectiveFollowUpRequired,
      requiresFollowUpPeriod,
      requiresFollowUpService,
      patientName,
      patientId,
      referringDepartment,
      receivingDepartment,
      navigate,
      t,
    ],
  );

  return (
    <Form onSubmit={(e) => void handleSubmit(e)} noValidate className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('createCounterReferral', 'Create Counter-Referral')}</h1>
          <p className={styles.pageSubtitle}>
            {t(
              'createCounterReferralSubtitle',
              'Send clinical findings, outcomes, and follow-up recommendations to the referring team',
            )}
          </p>
        </div>
      </div>

      {submitError && (
        <InlineNotification
          kind="error"
          title={t('errorSavingCounterReferral', 'Error')}
          subtitle={submitError}
          lowContrast
        />
      )}

      <section className={styles.sectionCard}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('originalReferralDetailsTitle', 'Original Referral Details')}</h2>
          <p className={styles.cardSubtitle}>
            {t(
              'originalReferralDetailsSubtitle',
              'Confirm the referral being answered before recording the counter-referral',
            )}
          </p>
        </div>

        <div className={styles.originalDetailsGrid}>
          <ComboBox
            id="patient-search-select"
            titleText={t('patientSearchLabel', 'Patient Name *')}
            placeholder={t('searchPatientPlaceholder', 'Search patient by name or ID...')}
            items={patientOptions}
            itemToString={(item: SearchablePatient | null) =>
              item ? `${item.name} (${item.identifier})` : ''
            }
            selectedItem={selectedPatient}
            invalid={Boolean(patientRequiredError)}
            invalidText={patientRequiredError}
            shouldFilterItem={({ item, inputValue }) => {
              if (!inputValue) {
                return true;
              }
              const q = inputValue.toLowerCase();
              return (
                item.name.toLowerCase().includes(q) ||
                item.identifier.toLowerCase().includes(q) ||
                item.display.toLowerCase().includes(q)
              );
            }}
            onInputChange={(text: string) => setPatientSearchQuery(text || '')}
            onChange={({ selectedItem }: { selectedItem: SearchablePatient | null }) =>
              handlePatientSelect(selectedItem ?? null)
            }
          />

          <TextInput
            id="original-patient-id"
            labelText={t('patientIdLabel', 'Patient ID')}
            value={patientId}
            placeholder="—"
            readOnly
          />

          <Select
            id="original-referral-id"
            labelText={t('referralIdLabel', 'Referral ID')}
            value={selectedOrderUuid}
            disabled={isLoadingReferrals}
            invalid={Boolean(duplicateOrderError)}
            invalidText={duplicateOrderError}
            onChange={(e) => handleOrderSelect(e.target.value)}
          >
            <SelectItem
              value=""
              text={
                isLoadingReferrals
                  ? t('loadingReferrals', 'Loading referrals...')
                  : visibleReferrals.length === 0
                    ? t('directNoReferralOrderOption', 'Direct (No linked referral order)')
                    : availableVisibleReferrals.length === 0
                      ? t('allOrdersHaveCounterReferralsOption', 'All referral orders answered (Direct optional)')
                      : t('selectReferralOrderOptional', 'Select referral order (optional)...')
              }
            />
            {visibleReferrals.map((order) => {
              const alreadyCreated = existingCounterReferralByOrderUuid.has(order.uuid);
              const label = alreadyCreated
                ? `${getOrderDropdownLabel(order)} (${t('counterReferralAlreadyCreatedLabel', 'Counter-referral created')})`
                : getOrderDropdownLabel(order);
              return <SelectItem key={order.uuid} value={order.uuid} text={label} disabled={alreadyCreated} />;
            })}
          </Select>

          {selectedOrder ? (
            <TextInput
              id="original-referring-department"
              labelText={t('referringDepartmentLabel', 'Referring Department')}
              value={referringDepartment}
              readOnly
            />
          ) : (
            <Select
              id="original-referring-department-select"
              labelText={t('referringDepartmentLabel', 'Referring Department')}
              value={customReferringLocationUuid}
              onChange={(e) => setCustomReferringLocationUuid(e.target.value)}
            >
              <SelectItem value="" text={t('selectDepartmentOptional', 'Select department...')} />
              {locations.map((loc) => (
                <SelectItem key={loc.uuid} value={loc.uuid} text={getLocationLabel(loc)} />
              ))}
            </Select>
          )}

          {selectedOrder ? (
            <TextInput
              id="original-referring-clinician"
              labelText={t('referringClinicianLabel', 'Referring Clinician')}
              value={referringClinician}
              readOnly
            />
          ) : (
            <TextInput
              id="original-referring-clinician-input"
              labelText={t('referringClinicianLabel', 'Referring Clinician')}
              placeholder={t('referringClinicianPlaceholder', 'Optional clinician name...')}
              value={customReferringClinician}
              onChange={(e) => setCustomReferringClinician(e.target.value)}
            />
          )}
        </div>

        {existingCounterReferralForOrder && (
          <div>
            <InlineNotification
              kind="warning"
              lowContrast
              hideCloseButton
              title={t('duplicateCounterReferralTitle', 'Counter-referral already exists')}
              subtitle={duplicateOrderError}
            />
            <Button
              kind="tertiary"
              size="sm"
              onClick={() => navigate(`/counter-referrals/${encodeURIComponent(existingCounterReferralForOrder.uuid)}`)}
            >
              {t('viewExistingCounterReferral', 'View existing counter-referral')}
            </Button>
          </div>
        )}
      </section>

      <div className={styles.verticalFlow}>
        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('clinicalFindingsSectionTitle', '1. Clinical Findings')}</h2>
              <p className={styles.cardSubtitle}>
                {t(
                  'clinicalFindingsSectionSubtitle',
                  'Summarise the assessment and relevant findings from the receiving service',
                )}
              </p>
            </div>

            <Stack gap={4}>
              <TextArea
                id="clinical-assessment-findings"
                labelText={t('clinicalAssessmentFindingsLabel', 'Clinical Assessment / Findings')}
                placeholder={t(
                  'clinicalAssessmentPlaceholder',
                  'Enter examination findings and clinical assessment...',
                )}
                rows={3}
                value={clinicalFindings}
                invalid={Boolean(findingsError)}
                invalidText={findingsError}
                onChange={(e) => setClinicalFindings(e.target.value)}
              />

              <TextInput
                id="investigations-results"
                labelText={t('investigationsResultsLabel', 'Investigations / Results')}
                placeholder={t(
                  'investigationsResultsPlaceholder',
                  'Enter relevant tests, results, or procedures...',
                )}
                value={investigationsResults}
                onChange={(e) => setInvestigationsResults(e.target.value)}
              />
            </Stack>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('diagnosisTreatmentSectionTitle', '2. Diagnosis & Treatment')}</h2>
              <p className={styles.cardSubtitle}>
                {t(
                  'diagnosisTreatmentSectionSubtitle',
                  "Record the outcome of the receiving team's clinical assessment",
                )}
              </p>
            </div>

            <Stack gap={4}>
              <div className={styles.twoColRow}>
                <ComboBox
                  id="final-working-diagnosis"
                  titleText={t('finalWorkingDiagnosisLabel', 'Final / Working Diagnosis')}
                  placeholder={t('finalDiagnosisPlaceholder', 'Select or enter diagnosis...')}
                  items={COMMON_DIAGNOSES}
                  allowCustomValue
                  selectedItem={finalDiagnosis || null}
                  onInputChange={(value: string) => setFinalDiagnosis(value)}
                  onChange={({ selectedItem }: { selectedItem: string | null }) => {
                    if (selectedItem !== null && selectedItem !== undefined) {
                      setFinalDiagnosis(selectedItem);
                    }
                  }}
                />

                <TextInput
                  id="treatment-intervention"
                  labelText={t('treatmentInterventionLabel', 'Treatment / Intervention')}
                  placeholder={t('treatmentInterventionPlaceholder', 'Describe treatment or intervention...')}
                  value={treatmentProvided}
                  onChange={(e) => setTreatmentProvided(e.target.value)}
                />
              </div>

              <TextInput
                id="medication-changes"
                labelText={t('medicationChangesLabel', 'Medication Changes (if applicable)')}
                placeholder={t('medicationChangesPlaceholder', 'Enter medication updates...')}
                value={medicationsSummary}
                onChange={(e) => setMedicationsSummary(e.target.value)}
              />
            </Stack>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>
                {t('recommendationsSectionTitle', '3. Recommendations to Referring Team')}
              </h2>
              <p className={styles.cardSubtitle}>
                {t(
                  'recommendationsSectionSubtitle',
                  'Provide actionable recommendations for ongoing patient care',
                )}
              </p>
            </div>

            <Stack gap={4}>
              <TextArea
                id="clinical-recommendations"
                labelText={t('clinicalRecommendationsLabel', 'Clinical Recommendations')}
                placeholder={t(
                  'clinicalRecommendationsPlaceholder',
                  'Enter recommended care, advice, and next steps...',
                )}
                rows={3}
                value={clinicalRecommendations}
                invalid={Boolean(recommendationsError)}
                invalidText={recommendationsError}
                onChange={(e) => setClinicalRecommendations(e.target.value)}
              />

              <div className={styles.twoColRow}>
                <Select
                  id="suggested-follow-up-service"
                  labelText={`${t('suggestedFollowUpServiceLabel', 'Suggested Follow-up Service')}${
                    requiresFollowUpService ? ' *' : ''
                  }`}
                  value={suggestedFollowUpService}
                  invalid={Boolean(followUpServiceError)}
                  invalidText={followUpServiceError}
                  onChange={(e) => setSuggestedFollowUpService(e.target.value)}
                >
                  <SelectItem value="" text={t('selectDepartmentOrService', 'Select department or service...')} />
                  {locations.map((loc) => {
                    const label = getLocationLabel(loc);
                    return <SelectItem key={loc.uuid} value={label} text={label} />;
                  })}
                </Select>

                <TextInput
                  id="recommended-follow-up"
                  labelText={`${t('recommendedFollowUpLabel', 'Recommended Follow-up')}${
                    requiresFollowUpPeriod ? ' *' : ''
                  }`}
                  placeholder={t('recommendedFollowUpPlaceholder', 'e.g. 2 weeks')}
                  value={recommendedFollowUpPeriod}
                  invalid={Boolean(followUpPeriodError)}
                  invalidText={followUpPeriodError}
                  onChange={(e) => setRecommendedFollowUpPeriod(e.target.value)}
                />
              </div>
            </Stack>
          </section>

        <section className={styles.sectionCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('referralOutcomeSectionTitle', '4. Referral Outcome *')}</h2>
            <p className={styles.cardSubtitle}>
              {t('referralOutcomeSectionSubtitle', 'Choose the most appropriate outcome')}
            </p>
          </div>

          <RadioButtonGroup
            name="referral-outcome-group"
            orientation="vertical"
            className={styles.outcomeRadioGroup}
            valueSelected={referralOutcome || undefined}
            invalid={Boolean(outcomeError)}
            invalidText={outcomeError}
            onChange={(value) => handleOutcomeChange(value as ReferralOutcomeOption)}
          >
            {REFERRAL_OUTCOME_OPTIONS.map((option) => (
              <RadioButton
                key={option.value}
                id={`outcome-${option.value}`}
                labelText={t(option.labelKey, option.defaultLabel)}
                value={option.value}
              />
            ))}
          </RadioButtonGroup>

          <div className={styles.followUpNeededBlock}>
            <div className={styles.followUpNeededHeader}>
              <span className={styles.followUpNeededLabel}>
                {t('followUpRequiredLabel', 'Follow-up required?')}
              </span>
              <span className={styles.followUpNeededHint}>
                {isDischargedOutcome
                  ? t('followUpNotNeededDischargedHint', 'Patient discharged — no follow-up needed.')
                  : t('followUpOptionalSelectionHint', 'Select whether follow-up care is required.')}
              </span>
            </div>
            <div className={styles.toggleButtons}>
              <button
                type="button"
                disabled={isDischargedOutcome}
                className={classNames(
                  styles.toggleOption,
                  effectiveFollowUpRequired && styles.toggleOptionActive,
                  isDischargedOutcome && styles.toggleOptionDisabled,
                )}
                onClick={() => setFollowUpRequired(true)}
              >
                {t('yes', 'Yes')}
              </button>
              <button
                type="button"
                disabled={isDischargedOutcome}
                className={classNames(
                  styles.toggleOption,
                  !effectiveFollowUpRequired && styles.toggleOptionActive,
                )}
                onClick={() => setFollowUpRequired(false)}
              >
                {t('no', 'No')}
              </button>
            </div>
          </div>
        </section>

        <div className={styles.formFooterBar}>
          <Button
            kind="tertiary"
            size="md"
            className={styles.cancelButton}
            onClick={() => navigate('/counter-referrals')}
          >
            {t('backToCounterReferrals', 'Back to Counter-Referrals')}
          </Button>
          <Button
            kind="primary"
            size="lg"
            type="submit"
            disabled={isSubmitting || Boolean(existingCounterReferralForOrder)}
            className={styles.submitButton}
          >
            {isSubmitting ? t('submittingFeedback', 'Submitting...') : t('submitFeedback', 'Submit Feedback')}
          </Button>
        </div>
      </div>
    </Form>
  );
};

export default CreateCounterReferralPage;

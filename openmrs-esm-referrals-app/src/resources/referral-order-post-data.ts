import { toOmrsIsoString } from '@openmrs/esm-framework';
import {
  careSettingUuid,
  type Order,
  type OrderAction,
  type OrderBasketItem,
  type OrderPost,
  type OrderUrgency,
  type PostDataPrepFunction,
} from '@openmrs/esm-patient-common-lib';

export const REFERRAL_ORDER_TYPE = 'referralorder';
export const REFERRAL_ORDER_TYPE_UUID = 'f1b63696-2b6c-11ec-8d3d-0242ac130003';

/**
 * Orders require a real concept UUID. Basket items use the order type UUID as a placeholder,
 * so POST payloads resolve to the CIEL concept "Referrals ordered" (1272).
 */
export const REFERRAL_CONCEPT_UUID = '1272AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export interface ReferralOrderBasketItem extends OrderBasketItem {
  _basketId?: string;
  type?: string;
  destinationLocationUuid?: string;
  destinationDepartmentName?: string;
  destinationDepartmentUuid?: string;
  destinationProviderUuid?: string | null;
  destinationProviderName?: string | null;
  referringDoctorName?: string;
  orderReasonNonCoded?: string;
  commentToFulfiller?: string;
}

export interface ReferralOrderWithTarget extends Order {
  referredToProvider?: { uuid: string; display?: string; person?: { display?: string } } | null;
  referredToLocation?: { uuid: string; display?: string } | null;
}

function resolveReferralConcept(conceptUuid?: string): string {
  return !conceptUuid || conceptUuid === REFERRAL_ORDER_TYPE_UUID ? REFERRAL_CONCEPT_UUID : conceptUuid;
}

export function buildReferralBasketItemFromOrder(
  order: ReferralOrderWithTarget,
  action: OrderAction,
): ReferralOrderBasketItem {
  const departmentName = order.referredToLocation?.display || '';
  const providerName = order.referredToProvider?.person?.display || order.referredToProvider?.display || '';
  const fallbackDisplay = departmentName
    ? `${departmentName} Referral${providerName ? ` (${providerName})` : ''}`
    : order.orderNumber || 'Referral order';

  return {
    uuid: order.uuid,
    action,
    previousOrder: action !== 'NEW' ? order.uuid : undefined,
    display: order.display || fallbackDisplay,
    concept: {
      uuid: order.concept?.uuid || REFERRAL_CONCEPT_UUID,
      display: order.concept?.display || order.display || fallbackDisplay,
    },
    urgency: (order.urgency as OrderUrgency) || 'ROUTINE',
    scheduledDate: order.scheduledDate ? new Date(order.scheduledDate) : null,
    instructions: order.instructions || '',
    orderReasonNonCoded: order.orderReasonNonCoded || '',
    commentToFulfiller: order.commentToFulfiller || '',
    destinationDepartmentUuid: order.referredToLocation?.uuid || undefined,
    destinationDepartmentName: departmentName,
    destinationProviderUuid: order.referredToProvider?.uuid || null,
    destinationProviderName: providerName || null,
    visit: order.encounter?.visit,
  };
}

/**
 * Converts a referral order basket item to the REST payload understood by
 * `POST /ws/rest/v1/order` (`type=referralorder`, exposed by openmrs-module-referrals).
 */
export const prepReferralOrderPostData: PostDataPrepFunction = (
  order,
  patientUuid,
  encounterUuid,
  orderingProviderUuid,
): OrderPost => {
  const referral = order as ReferralOrderBasketItem;
  const scheduledDate =
    order.urgency === 'ON_SCHEDULED_DATE' && order.scheduledDate ? toOmrsIsoString(order.scheduledDate) : null;
  const referredToLocation = referral.destinationDepartmentUuid || referral.destinationLocationUuid || undefined;
  const referredToProvider = referral.destinationProviderUuid || undefined;

  if (order.action === 'NEW' || order.action === 'RENEW') {
    return {
      action: 'NEW',
      type: REFERRAL_ORDER_TYPE,
      orderType: REFERRAL_ORDER_TYPE_UUID,
      patient: patientUuid,
      careSetting: careSettingUuid,
      orderer: orderingProviderUuid,
      encounter: encounterUuid,
      concept: resolveReferralConcept(order.concept?.uuid),
      instructions: order.instructions,
      orderReasonNonCoded: referral.orderReasonNonCoded,
      urgency: order.urgency,
      scheduledDate,
      referredToProvider,
      referredToLocation,
      commentToFulfiller: referral.commentToFulfiller || undefined,
      clinicalHistory: referral.orderReasonNonCoded || undefined,
    } as OrderPost;
  }

  if (order.action === 'REVISE') {
    return {
      action: 'REVISE',
      type: REFERRAL_ORDER_TYPE,
      orderType: REFERRAL_ORDER_TYPE_UUID,
      patient: patientUuid,
      careSetting: careSettingUuid,
      orderer: orderingProviderUuid,
      encounter: encounterUuid,
      concept: resolveReferralConcept(order.concept?.uuid),
      previousOrder: order.previousOrder,
      instructions: order.instructions,
      orderReasonNonCoded: referral.orderReasonNonCoded,
      urgency: order.urgency,
      scheduledDate,
      referredToProvider,
      referredToLocation,
      commentToFulfiller: referral.commentToFulfiller || undefined,
      clinicalHistory: referral.orderReasonNonCoded || undefined,
    } as OrderPost;
  }

  if (order.action === 'DISCONTINUE') {
    return {
      action: 'DISCONTINUE',
      type: REFERRAL_ORDER_TYPE,
      orderType: REFERRAL_ORDER_TYPE_UUID,
      patient: patientUuid,
      careSetting: careSettingUuid,
      orderer: orderingProviderUuid,
      encounter: encounterUuid,
      concept: resolveReferralConcept(order.concept?.uuid),
      previousOrder: order.previousOrder,
    } as OrderPost;
  }

  throw new Error(`Unsupported referral order action: ${order.action}.`);
};

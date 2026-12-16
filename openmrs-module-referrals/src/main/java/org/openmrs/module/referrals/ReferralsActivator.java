package org.openmrs.module.referrals;

import org.openmrs.OrderType;
import org.openmrs.api.OrderService;
import org.openmrs.api.context.Context;
import org.openmrs.module.BaseModuleActivator;

/**
 * Module activator for the Referrals module.
 */
public class ReferralsActivator extends BaseModuleActivator {

	private static final String REFERRAL_ORDER_TYPE_NAME = "Referral order";

	private static final String REFERRAL_ORDER_CLASS = "org.openmrs.ReferralOrder";

	@Override
	public void started() {
		OrderService orderService = Context.getOrderService();
		if (orderService.getOrderTypeByUuid(OrderType.REFERRAL_ORDER_TYPE_UUID) == null
		        && orderService.getOrderTypeByName(REFERRAL_ORDER_TYPE_NAME) == null) {
			OrderType referralOrderType = new OrderType();
			referralOrderType.setUuid(OrderType.REFERRAL_ORDER_TYPE_UUID);
			referralOrderType.setName(REFERRAL_ORDER_TYPE_NAME);
			referralOrderType.setDescription("Order type for patient referrals");
			referralOrderType.setJavaClassName(REFERRAL_ORDER_CLASS);
			orderService.saveOrderType(referralOrderType);
		}
	}
}

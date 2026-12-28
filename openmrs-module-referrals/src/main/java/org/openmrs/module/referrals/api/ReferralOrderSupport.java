package org.openmrs.module.referrals.api;

import java.lang.reflect.Method;

import org.openmrs.Location;
import org.openmrs.Order;
import org.openmrs.Provider;

/**
 * Reflection-safe accessor for custom {@code ReferralOrder} target fields added in the core fork,
 * allowing {@code openmrs-module-referrals} to compile cleanly against upstream {@code openmrs-api}.
 */
public final class ReferralOrderSupport {

	private ReferralOrderSupport() {
	}

	public static Location getReferredToLocation(Order order) {
		return invokeGetter(order, "getReferredToLocation", Location.class);
	}

	public static Provider getReferredToProvider(Order order) {
		return invokeGetter(order, "getReferredToProvider", Provider.class);
	}

	private static <T> T invokeGetter(Order order, String methodName, Class<T> expectedType) {
		if (order == null) {
			return null;
		}
		try {
			Method method = order.getClass().getMethod(methodName);
			Object result = method.invoke(order);
			return expectedType.isInstance(result) ? expectedType.cast(result) : null;
		} catch (ReflectiveOperationException e) {
			return null;
		}
	}
}

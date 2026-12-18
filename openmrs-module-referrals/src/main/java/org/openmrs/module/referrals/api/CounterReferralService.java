package org.openmrs.module.referrals.api;

import java.util.List;

import org.openmrs.module.referrals.api.model.CounterReferral;

/**
 * Service contract for managing {@link CounterReferral} feedback records.
 */
public interface CounterReferralService {

	List<CounterReferral> getAllCounterReferrals(boolean includeVoided);

	CounterReferral getCounterReferralByUuid(String uuid);

	CounterReferral saveCounterReferral(CounterReferral counterReferral);

	void voidCounterReferral(CounterReferral counterReferral, String reason);
}

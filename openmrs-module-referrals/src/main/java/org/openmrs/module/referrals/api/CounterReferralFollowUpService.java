package org.openmrs.module.referrals.api;

import java.util.List;

import org.openmrs.module.referrals.api.model.CounterReferralFollowUp;

/**
 * Service contract for managing {@link CounterReferralFollowUp} follow-up request records.
 */
public interface CounterReferralFollowUpService {

	List<CounterReferralFollowUp> getAllFollowUps(boolean includeVoided);

	CounterReferralFollowUp getFollowUpByUuid(String uuid);

	CounterReferralFollowUp saveFollowUp(CounterReferralFollowUp followUp);

	void voidFollowUp(CounterReferralFollowUp followUp, String reason);
}

package org.openmrs.module.referrals.api;

import java.util.List;

import org.openmrs.module.referrals.api.model.ReferralTemplate;

/**
 * Service interface for personal referral templates scoped to the authenticated clinician.
 */
public interface ReferralTemplateService {

	List<ReferralTemplate> getMyTemplates(boolean includeRetired);

	ReferralTemplate getTemplateByUuid(String uuid);

	ReferralTemplate saveMyTemplate(ReferralTemplate template);

	void retireMyTemplate(ReferralTemplate template, String reason);
}

package org.openmrs.module.referrals.api.impl;

import java.util.Date;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.apache.commons.lang3.StringUtils;
import org.openmrs.User;
import org.openmrs.api.APIAuthenticationException;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.ReferralTemplateService;
import org.openmrs.module.referrals.api.dao.ReferralTemplateDAO;
import org.openmrs.module.referrals.api.model.ReferralTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Default implementation of {@link ReferralTemplateService} enforcing per-user template isolation.
 */
@Service("referralTemplateService")
@Transactional
public class ReferralTemplateServiceImpl implements ReferralTemplateService {

	@Autowired
	private ReferralTemplateDAO dao;

	private User requireAuthenticatedUser() {
		User user = Context.getAuthenticatedUser();
		if (user == null) {
			throw new APIAuthenticationException("Authentication is required to access personal referral templates.");
		}
		return user;
	}

	private void assertOwner(ReferralTemplate template, User currentUser) {
		if (template.getCreator() != null && !Objects.equals(template.getCreator().getUserId(), currentUser.getUserId())) {
			throw new APIAuthenticationException("You can only access or modify your own referral templates.");
		}
	}

	@Override
	@Transactional(readOnly = true)
	public List<ReferralTemplate> getMyTemplates(boolean includeRetired) {
		User currentUser = requireAuthenticatedUser();
		return dao.getTemplatesByCreator(currentUser, includeRetired);
	}

	@Override
	@Transactional(readOnly = true)
	public ReferralTemplate getTemplateByUuid(String uuid) {
		User currentUser = requireAuthenticatedUser();
		ReferralTemplate template = dao.getByUuid(uuid);
		if (template != null) {
			assertOwner(template, currentUser);
		}
		return template;
	}

	@Override
	public ReferralTemplate saveMyTemplate(ReferralTemplate template) {
		User currentUser = requireAuthenticatedUser();
		assertOwner(template, currentUser);

		Date now = new Date();
		if (template.getTemplateId() == null) {
			if (StringUtils.isBlank(template.getUuid())) {
				template.setUuid(UUID.randomUUID().toString());
			}
			template.setCreator(currentUser);
			template.setDateCreated(now);
			if (template.getRetired() == null) {
				template.setRetired(false);
			}
		} else {
			template.setChangedBy(currentUser);
			template.setDateChanged(now);
		}

		if (StringUtils.isBlank(template.getDefaultUrgency())) {
			template.setDefaultUrgency("ROUTINE");
		}
		if (StringUtils.isBlank(template.getSpecialty())) {
			template.setSpecialty(StringUtils.defaultIfBlank(template.getDefaultDepartmentName(), "General"));
		}

		return dao.save(template);
	}

	@Override
	public void retireMyTemplate(ReferralTemplate template, String reason) {
		User currentUser = requireAuthenticatedUser();
		assertOwner(template, currentUser);

		if (Boolean.TRUE.equals(template.getRetired())) {
			return;
		}
		template.setRetired(true);
		template.setRetiredBy(currentUser);
		template.setDateRetired(new Date());
		template.setRetireReason(StringUtils.defaultIfBlank(reason, "Deleted by clinician"));
		dao.save(template);
	}
}

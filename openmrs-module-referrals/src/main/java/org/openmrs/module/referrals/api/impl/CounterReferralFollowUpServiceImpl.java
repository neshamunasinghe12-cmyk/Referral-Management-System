package org.openmrs.module.referrals.api.impl;

import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.apache.commons.lang3.StringUtils;
import org.hibernate.Hibernate;
import org.openmrs.Order;
import org.openmrs.Provider;
import org.openmrs.User;
import org.openmrs.api.APIAuthenticationException;
import org.openmrs.api.APIException;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.CounterReferralFollowUpService;
import org.openmrs.module.referrals.api.dao.CounterReferralFollowUpDAO;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.openmrs.module.referrals.api.model.CounterReferralFollowUp;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Default implementation of {@link CounterReferralFollowUpService}.
 */
@Service("counterReferralFollowUpService")
@Transactional
public class CounterReferralFollowUpServiceImpl implements CounterReferralFollowUpService {

	@Autowired
	private CounterReferralFollowUpDAO dao;

	private User requireAuthenticatedUser() {
		User user = Context.getAuthenticatedUser();
		if (user == null) {
			throw new APIAuthenticationException("Authentication is required to access referral follow-ups.");
		}
		return user;
	}

	private String normalizeStatus(String status) {
		if (StringUtils.isBlank(status)) {
			return "REQUESTED";
		}
		String upper = status.trim().toUpperCase(Locale.ROOT);
		if ("REQUESTED".equals(upper) || "ACKNOWLEDGED".equals(upper) || "COMPLETED".equals(upper)) {
			return upper;
		}
		throw new APIException("Invalid follow-up status: " + status);
	}

	private Provider resolveProviderForUser(User user) {
		if (user == null || user.getPerson() == null) {
			return null;
		}
		Collection<Provider> providers = Context.getProviderService().getProvidersByPerson(user.getPerson(), false);
		if (providers != null && !providers.isEmpty()) {
			return providers.iterator().next();
		}
		return null;
	}

	@Override
	@Transactional(readOnly = true)
	public List<CounterReferralFollowUp> getAllFollowUps(boolean includeVoided) {
		requireAuthenticatedUser();
		return dao.getAll(includeVoided);
	}

	@Override
	@Transactional(readOnly = true)
	public CounterReferralFollowUp getFollowUpByUuid(String uuid) {
		requireAuthenticatedUser();
		return dao.getByUuid(uuid);
	}

	@Override
	public CounterReferralFollowUp saveFollowUp(CounterReferralFollowUp followUp) {
		User currentUser = requireAuthenticatedUser();
		if (followUp == null) {
			throw new APIException("Follow-up payload is required.");
		}

		CounterReferral rawCr = followUp.getCounterReferral();
		CounterReferral cr = rawCr != null ? (CounterReferral) Hibernate.unproxy(rawCr) : null;
		Order rawOrder = followUp.getReferralOrder();
		Order order = rawOrder != null ? (Order) Hibernate.unproxy(rawOrder) : null;

		if (order == null && cr != null && cr.getReferralOrder() != null) {
			order = (Order) Hibernate.unproxy(cr.getReferralOrder());
			followUp.setReferralOrder(order);
		}
		if (followUp.getPatient() == null && cr != null) {
			followUp.setPatient(cr.getPatient());
		}
		if (followUp.getPatient() == null && order != null) {
			followUp.setPatient(order.getPatient());
		}
		if (followUp.getPatient() == null) {
			throw new APIException("A patient is required to create a follow-up record.");
		}

		// Follow-up direction reverses the counter-referral: requesting team sends to the original counter-referral sender.
		if (followUp.getSendingLocation() == null && cr != null) {
			followUp.setSendingLocation(cr.getReceivingLocation());
		}
		if (followUp.getSendingLocation() == null) {
			followUp.setSendingLocation(Context.getUserContext().getLocation());
		}
		if (followUp.getSendingProvider() == null) {
			followUp.setSendingProvider(resolveProviderForUser(currentUser));
		}
		if (followUp.getSendingProvider() == null && cr != null) {
			followUp.setSendingProvider(cr.getReceivingProvider());
		}
		if (followUp.getReceivingLocation() == null && cr != null) {
			followUp.setReceivingLocation(cr.getSendingLocation());
		}
		if (followUp.getReceivingProvider() == null && cr != null) {
			followUp.setReceivingProvider(cr.getSendingProvider());
		}

		String normalizedStatus = normalizeStatus(followUp.getStatus());
		followUp.setStatus(normalizedStatus);

		Date now = new Date();
		if (followUp.getDateSent() == null) {
			followUp.setDateSent(now);
		}
		if ("ACKNOWLEDGED".equals(normalizedStatus) || "COMPLETED".equals(normalizedStatus)) {
			if (followUp.getRespondedBy() == null) {
				followUp.setRespondedBy(currentUser);
			}
			if (followUp.getDateResponded() == null) {
				followUp.setDateResponded(now);
			}
		} else {
			followUp.setRespondedBy(null);
			followUp.setDateResponded(null);
		}

		if (followUp.getFollowUpId() == null) {
			if (StringUtils.isBlank(followUp.getUuid())) {
				followUp.setUuid(UUID.randomUUID().toString());
			}
			followUp.setCreator(currentUser);
			followUp.setDateCreated(now);
			if (followUp.getVoided() == null) {
				followUp.setVoided(false);
			}
		} else {
			followUp.setChangedBy(currentUser);
			followUp.setDateChanged(now);
		}

		return dao.save(followUp);
	}

	@Override
	public void voidFollowUp(CounterReferralFollowUp followUp, String reason) {
		User currentUser = requireAuthenticatedUser();
		if (followUp == null || Boolean.TRUE.equals(followUp.getVoided())) {
			return;
		}
		followUp.setVoided(true);
		followUp.setVoidedBy(currentUser);
		followUp.setDateVoided(new Date());
		followUp.setVoidReason(StringUtils.defaultIfBlank(reason, "Voided by clinician"));
		dao.save(followUp);
	}
}

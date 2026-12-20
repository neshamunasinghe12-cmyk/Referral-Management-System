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
import org.openmrs.module.referrals.api.CounterReferralService;
import org.openmrs.module.referrals.api.ReferralOrderSupport;
import org.openmrs.module.referrals.api.dao.CounterReferralDAO;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Default implementation of {@link CounterReferralService}.
 */
@Service("counterReferralService")
@Transactional
public class CounterReferralServiceImpl implements CounterReferralService {

	@Autowired
	private CounterReferralDAO dao;

	private User requireAuthenticatedUser() {
		User user = Context.getAuthenticatedUser();
		if (user == null) {
			throw new APIAuthenticationException("Authentication is required to access counter-referrals.");
		}
		return user;
	}

	private String normalizeStatus(String status) {
		if (StringUtils.isBlank(status)) {
			return "SUBMITTED";
		}
		String upper = status.trim().toUpperCase(Locale.ROOT);
		if ("NEEDS_REVIEW".equals(upper) || "REVIEWED".equals(upper) || "SUBMITTED".equals(upper)) {
			return upper;
		}
		throw new APIException("Invalid counter-referral status: " + status);
	}

	private String normalizeDirection(String direction) {
		if (StringUtils.isBlank(direction)) {
			return "SENT";
		}
		String upper = direction.trim().toUpperCase(Locale.ROOT);
		if ("SENT".equals(upper) || "RECEIVED".equals(upper)) {
			return upper;
		}
		throw new APIException("Invalid counter-referral direction: " + direction);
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
	public List<CounterReferral> getAllCounterReferrals(boolean includeVoided) {
		requireAuthenticatedUser();
		return dao.getAll(includeVoided);
	}

	@Override
	@Transactional(readOnly = true)
	public CounterReferral getCounterReferralByUuid(String uuid) {
		requireAuthenticatedUser();
		return dao.getByUuid(uuid);
	}

	@Override
	public CounterReferral saveCounterReferral(CounterReferral counterReferral) {
		User currentUser = requireAuthenticatedUser();
		if (counterReferral == null) {
			throw new APIException("Counter-referral payload is required.");
		}

		Order rawOrder = counterReferral.getReferralOrder();
		Order order = rawOrder != null ? (Order) Hibernate.unproxy(rawOrder) : null;
		if (order == null && counterReferral.getPatient() == null) {
			throw new APIException("A patient or linked referral order is required for a counter-referral.");
		}
		if (order != null) {
			CounterReferral existing = dao.getActiveByReferralOrder(order);
			if (existing != null && !existing.getUuid().equals(counterReferral.getUuid())) {
				throw new APIException("A counter-referral has already been created for this referral order.");
			}
		}
		if (StringUtils.isBlank(counterReferral.getClinicalFindings())) {
			throw new APIException("Clinical findings are required for a counter-referral.");
		}
		if (StringUtils.isBlank(counterReferral.getFollowUpRecommendations())) {
			throw new APIException("Follow-up recommendations are required for a counter-referral.");
		}

		if (counterReferral.getPatient() == null && order != null) {
			counterReferral.setPatient(order.getPatient());
		}
		if (counterReferral.getSendingLocation() == null && order != null) {
			counterReferral.setSendingLocation(ReferralOrderSupport.getReferredToLocation(order));
		}
		if (counterReferral.getSendingProvider() == null && order != null) {
			counterReferral.setSendingProvider(ReferralOrderSupport.getReferredToProvider(order));
		}
		if (counterReferral.getSendingProvider() == null) {
			counterReferral.setSendingProvider(resolveProviderForUser(currentUser));
		}
		if (counterReferral.getReceivingProvider() == null && order != null) {
			counterReferral.setReceivingProvider(order.getOrderer());
		}
		if (counterReferral.getReceivingLocation() == null && order != null && order.getEncounter() != null) {
			counterReferral.setReceivingLocation(order.getEncounter().getLocation());
		}

		String normalizedStatus = normalizeStatus(counterReferral.getStatus());
		counterReferral.setStatus(normalizedStatus);
		counterReferral.setDirection(normalizeDirection(counterReferral.getDirection()));

		Date now = new Date();
		if (counterReferral.getDateSent() == null) {
			counterReferral.setDateSent(now);
		}
		if ("REVIEWED".equals(normalizedStatus)) {
			if (counterReferral.getReviewedBy() == null) {
				counterReferral.setReviewedBy(currentUser);
			}
			if (counterReferral.getDateReviewed() == null) {
				counterReferral.setDateReviewed(now);
			}
		} else {
			counterReferral.setReviewedBy(null);
			counterReferral.setDateReviewed(null);
		}

		if (counterReferral.getCounterReferralId() == null) {
			if (StringUtils.isBlank(counterReferral.getUuid())) {
				counterReferral.setUuid(UUID.randomUUID().toString());
			}
			counterReferral.setCreator(currentUser);
			counterReferral.setDateCreated(now);
			if (counterReferral.getVoided() == null) {
				counterReferral.setVoided(false);
			}
		} else {
			counterReferral.setChangedBy(currentUser);
			counterReferral.setDateChanged(now);
		}

		return dao.save(counterReferral);
	}

	@Override
	public void voidCounterReferral(CounterReferral counterReferral, String reason) {
		User currentUser = requireAuthenticatedUser();
		if (counterReferral == null || Boolean.TRUE.equals(counterReferral.getVoided())) {
			return;
		}
		counterReferral.setVoided(true);
		counterReferral.setVoidedBy(currentUser);
		counterReferral.setDateVoided(new Date());
		counterReferral.setVoidReason(StringUtils.defaultIfBlank(reason, "Voided by clinician"));
		dao.save(counterReferral);
	}
}

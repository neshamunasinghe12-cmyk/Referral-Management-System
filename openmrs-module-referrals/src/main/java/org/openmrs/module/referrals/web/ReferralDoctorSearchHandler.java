package org.openmrs.module.referrals.web;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.apache.commons.lang3.StringUtils;
import org.openmrs.Location;
import org.openmrs.Person;
import org.openmrs.Provider;
import org.openmrs.ProviderAttribute;
import org.openmrs.ProviderRole;
import org.openmrs.Role;
import org.openmrs.User;
import org.openmrs.api.context.Context;
import org.openmrs.module.webservices.rest.web.RequestContext;
import org.openmrs.module.webservices.rest.web.RestConstants;
import org.openmrs.module.webservices.rest.web.resource.api.PageableResult;
import org.openmrs.module.webservices.rest.web.resource.api.SearchConfig;
import org.openmrs.module.webservices.rest.web.resource.api.SearchHandler;
import org.openmrs.module.webservices.rest.web.resource.api.SearchQuery;
import org.openmrs.module.webservices.rest.web.resource.impl.NeedsPaging;
import org.openmrs.module.webservices.rest.web.response.ResponseException;
import org.openmrs.util.PrivilegeConstants;
import org.springframework.stereotype.Component;

/**
 * Search handler on {@code /ws/rest/v1/provider} that filters active doctors, optionally scoped
 * by assigned department/location attribute ({@code location}) and search text ({@code q}).
 */
@Component
public class ReferralDoctorSearchHandler implements SearchHandler {

	private static final String DOCTORS_ONLY_PARAM = "doctorsOnly";

	private static final String LOCATION_PARAM = "location";

	private static final String QUERY_PARAM = "q";

	private final SearchConfig searchConfig = new SearchConfig("referralDoctors", RestConstants.VERSION_1 + "/provider",
	        Collections.singletonList("2.5.* - 9.*"),
	        new SearchQuery.Builder("Find providers filtered to doctors and optionally department location")
	                .withRequiredParameters(DOCTORS_ONLY_PARAM).withOptionalParameters(LOCATION_PARAM, QUERY_PARAM)
	                .build());

	@Override
	public SearchConfig getSearchConfig() {
		return searchConfig;
	}

	private boolean matchesDoctorKeyword(String value) {
		if (StringUtils.isBlank(value)) {
			return false;
		}
		String lower = value.toLowerCase();
		return lower.contains("doctor") || lower.contains("physician") || lower.contains("specialist")
		        || lower.contains("clinician") || lower.contains("surgeon") || lower.contains("consultant");
	}

	private boolean isDoctorProvider(Provider provider) {
		if (provider == null || Boolean.TRUE.equals(provider.getRetired())) {
			return false;
		}
		if ("UNKNOWN".equalsIgnoreCase(provider.getIdentifier())
		        || "Unknown Provider".equalsIgnoreCase(provider.getName())) {
			return false;
		}
		ProviderRole providerRole = provider.getProviderRole();
		if (providerRole != null && matchesDoctorKeyword(providerRole.getName())) {
			return true;
		}
		Person person = provider.getPerson();
		if (person == null) {
			return false;
		}
		try {
			Context.addProxyPrivilege(PrivilegeConstants.GET_USERS);
			List<User> users = Context.getUserService().getUsersByPerson(person, false);
			for (User user : users) {
				if (Boolean.TRUE.equals(user.getRetired())) {
					continue;
				}
				for (Role role : user.getAllRoles()) {
					if (role != null && matchesDoctorKeyword(role.getRole())) {
						return true;
					}
				}
			}
		} finally {
			Context.removeProxyPrivilege(PrivilegeConstants.GET_USERS);
		}
		return false;
	}

	private boolean hasDepartmentAttribute(Provider provider) {
		for (ProviderAttribute attr : provider.getActiveAttributes()) {
			if (attr.getAttributeType() == null || attr.getValueReference() == null) {
				continue;
			}
			String typeName = StringUtils.defaultString(attr.getAttributeType().getName()).toLowerCase();
			if (typeName.contains("location") || typeName.contains("department") || typeName.contains("clinic")) {
				return true;
			}
		}
		return false;
	}

	private boolean matchesLocation(Provider provider, Location targetLocation) {
		String targetUuid = targetLocation.getUuid();
		String targetName = StringUtils.defaultString(targetLocation.getName());
		for (ProviderAttribute attr : provider.getActiveAttributes()) {
			if (attr.getValueReference() == null || attr.getAttributeType() == null) {
				continue;
			}
			String typeName = StringUtils.defaultString(attr.getAttributeType().getName()).toLowerCase();
			if (!typeName.contains("location") && !typeName.contains("department") && !typeName.contains("clinic")) {
				continue;
			}
			String val = attr.getValueReference().trim();
			if (targetUuid.equalsIgnoreCase(val) || (!targetName.isEmpty() && targetName.equalsIgnoreCase(val))) {
				return true;
			}
		}
		return false;
	}

	private boolean matchesQuery(Provider provider, String lowerQuery) {
		if (lowerQuery == null) {
			return true;
		}
		String providerName = StringUtils.defaultString(provider.getName()).toLowerCase();
		String identifier = StringUtils.defaultString(provider.getIdentifier()).toLowerCase();
		String personName = (provider.getPerson() != null && provider.getPerson().getPersonName() != null)
		        ? StringUtils.defaultString(provider.getPerson().getPersonName().getFullName()).toLowerCase()
		        : "";
		return providerName.contains(lowerQuery) || identifier.contains(lowerQuery) || personName.contains(lowerQuery);
	}

	@Override
	public PageableResult search(RequestContext context) throws ResponseException {
		Context.requirePrivilege(PrivilegeConstants.GET_PROVIDERS);

		boolean doctorsOnly = Boolean.parseBoolean(context.getParameter(DOCTORS_ONLY_PARAM));
		String locationParam = StringUtils.trimToNull(context.getParameter(LOCATION_PARAM));
		String queryParam = StringUtils.trimToNull(context.getParameter(QUERY_PARAM));
		String lowerQuery = queryParam != null ? queryParam.toLowerCase() : null;

		Location targetLocation = null;
		if (locationParam != null) {
			targetLocation = Context.getLocationService().getLocationByUuid(locationParam);
			if (targetLocation == null) {
				targetLocation = Context.getLocationService().getLocation(locationParam);
			}
			if (targetLocation == null) {
				return new NeedsPaging<Provider>(Collections.<Provider> emptyList(), context);
			}
		}

		List<Provider> allProviders = Context.getProviderService().getAllProviders(false);
		List<Provider> candidates = new ArrayList<Provider>();
		boolean anyDoctorHasLocationAttr = false;

		for (Provider provider : allProviders) {
			if (doctorsOnly && !isDoctorProvider(provider)) {
				continue;
			}
			if (hasDepartmentAttribute(provider)) {
				anyDoctorHasLocationAttr = true;
			}
			if (matchesQuery(provider, lowerQuery)) {
				candidates.add(provider);
			}
		}

		if (targetLocation != null && anyDoctorHasLocationAttr) {
			List<Provider> locationFiltered = new ArrayList<Provider>();
			for (Provider provider : candidates) {
				if (matchesLocation(provider, targetLocation)) {
					locationFiltered.add(provider);
				}
			}
			return new NeedsPaging<Provider>(locationFiltered, context);
		}

		return new NeedsPaging<Provider>(candidates, context);
	}
}

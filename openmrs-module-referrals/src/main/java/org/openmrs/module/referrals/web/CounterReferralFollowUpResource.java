package org.openmrs.module.referrals.web;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.apache.commons.lang3.StringUtils;
import org.hibernate.Hibernate;
import org.openmrs.Location;
import org.openmrs.Order;
import org.openmrs.Patient;
import org.openmrs.Provider;
import org.openmrs.User;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.CounterReferralFollowUpService;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.openmrs.module.referrals.api.model.CounterReferralFollowUp;
import org.openmrs.module.webservices.rest.web.RequestContext;
import org.openmrs.module.webservices.rest.web.RestConstants;
import org.openmrs.module.webservices.rest.web.annotation.PropertyGetter;
import org.openmrs.module.webservices.rest.web.annotation.Resource;
import org.openmrs.module.webservices.rest.web.representation.DefaultRepresentation;
import org.openmrs.module.webservices.rest.web.representation.FullRepresentation;
import org.openmrs.module.webservices.rest.web.representation.RefRepresentation;
import org.openmrs.module.webservices.rest.web.representation.Representation;
import org.openmrs.module.webservices.rest.web.resource.impl.DataDelegatingCrudResource;
import org.openmrs.module.webservices.rest.web.resource.impl.DelegatingResourceDescription;
import org.openmrs.module.webservices.rest.web.resource.impl.NeedsPaging;
import org.openmrs.module.webservices.rest.web.response.ResourceDoesNotSupportOperationException;
import org.openmrs.module.webservices.rest.web.response.ResponseException;

/**
 * REST resource at {@code /ws/rest/v1/referralfollowup} for follow-up records linked to counter-referrals.
 */
@Resource(name = RestConstants.VERSION_1
        + "/referralfollowup", supportedClass = CounterReferralFollowUp.class, supportedOpenmrsVersions = { "2.5.* - 9.*" })
public class CounterReferralFollowUpResource extends DataDelegatingCrudResource<CounterReferralFollowUp> {

	private CounterReferralFollowUpService getService() {
		return Context.getRegisteredComponent("counterReferralFollowUpService", CounterReferralFollowUpService.class);
	}

	@Override
	public CounterReferralFollowUp newDelegate() {
		return new CounterReferralFollowUp();
	}

	@Override
	public CounterReferralFollowUp getByUniqueId(String uuid) {
		return getService().getFollowUpByUuid(uuid);
	}

	@Override
	public CounterReferralFollowUp save(CounterReferralFollowUp delegate) {
		return getService().saveFollowUp(delegate);
	}

	@Override
	protected void delete(CounterReferralFollowUp delegate, String reason, RequestContext context)
	        throws ResponseException {
		getService().voidFollowUp(delegate, reason);
	}

	@Override
	public void purge(CounterReferralFollowUp delegate, RequestContext context) throws ResponseException {
		throw new ResourceDoesNotSupportOperationException("Purging follow-up records is not supported.");
	}

	@Override
	protected NeedsPaging<CounterReferralFollowUp> doGetAll(RequestContext context) throws ResponseException {
		return new NeedsPaging<>(getService().getAllFollowUps(context.getIncludeAll()), context);
	}

	@Override
	protected NeedsPaging<CounterReferralFollowUp> doSearch(RequestContext context) {
		String query = StringUtils.trimToNull(context.getParameter("q"));
		String status = StringUtils.trimToNull(context.getParameter("status"));
		String department = StringUtils.trimToNull(context.getParameter("department"));
		String counterReferralUuid = StringUtils.trimToNull(context.getParameter("counterReferral"));

		String lowerQuery = query != null ? query.toLowerCase() : null;
		List<CounterReferralFollowUp> all = getService().getAllFollowUps(context.getIncludeAll());
		List<CounterReferralFollowUp> filtered = new ArrayList<>();

		for (CounterReferralFollowUp record : all) {
			if (status != null && !status.equalsIgnoreCase(record.getStatus())) {
				continue;
			}
			if (counterReferralUuid != null && (record.getCounterReferral() == null
			        || !counterReferralUuid.equals(record.getCounterReferral().getUuid()))) {
				continue;
			}
			if (department != null && !matchesLocation(record.getSendingLocation(), department)
			        && !matchesLocation(record.getReceivingLocation(), department)) {
				continue;
			}
			if (lowerQuery != null && !matchesQuery(record, lowerQuery)) {
				continue;
			}
			filtered.add(record);
		}
		return new NeedsPaging<>(filtered, context);
	}

	private boolean matchesLocation(Location location, String target) {
		if (location == null) {
			return false;
		}
		return target.equalsIgnoreCase(location.getUuid()) || target.equalsIgnoreCase(location.getName());
	}

	private boolean matchesQuery(CounterReferralFollowUp record, String lowerQuery) {
		String num = getFollowUpNumber(record);
		if (num != null && num.toLowerCase().contains(lowerQuery)) {
			return true;
		}
		if (record.getPatient() != null) {
			if (record.getPatient().getPersonName() != null
			        && record.getPatient().getPersonName().getFullName().toLowerCase().contains(lowerQuery)) {
				return true;
			}
			if (record.getPatient().getPatientIdentifier() != null
			        && record.getPatient().getPatientIdentifier().getIdentifier().toLowerCase().contains(lowerQuery)) {
				return true;
			}
		}
		return record.getFollowUpNotes() != null && record.getFollowUpNotes().toLowerCase().contains(lowerQuery);
	}

	@Override
	public DelegatingResourceDescription getRepresentationDescription(Representation rep) {
		if (rep instanceof RefRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("followUpNumber");
			description.addProperty("priority");
			description.addProperty("status");
			description.addProperty("dateSent");
			description.addSelfLink();
			return description;
		} else if (rep instanceof DefaultRepresentation || rep instanceof FullRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("followUpNumber");
			description.addProperty("counterReferral", Representation.REF);
			description.addProperty("counterReferralSummary");
			description.addProperty("referralOrder", Representation.REF);
			description.addProperty("referralOrderSummary");
			description.addProperty("patient", Representation.REF);
			description.addProperty("patientSummary");
			description.addProperty("sendingProvider", Representation.REF);
			description.addProperty("sendingProviderName");
			description.addProperty("receivingProvider", Representation.REF);
			description.addProperty("receivingProviderName");
			description.addProperty("sendingLocation", Representation.REF);
			description.addProperty("receivingLocation", Representation.REF);
			description.addProperty("reviewedChecklist");
			description.addProperty("followUpNotes");
			description.addProperty("nextStep");
			description.addProperty("followUpRequired");
			description.addProperty("recommendedPeriod");
			description.addProperty("priority");
			description.addProperty("status");
			description.addProperty("responseNotes");
			description.addProperty("respondedBy", Representation.REF);
			description.addProperty("respondedByName");
			description.addProperty("dateResponded");
			description.addProperty("dateSent");
			description.addProperty("creator", Representation.REF);
			description.addProperty("voided");
			description.addSelfLink();
			if (rep instanceof FullRepresentation) {
				description.addProperty("auditInfo");
			} else {
				description.addLink("full", ".?v=" + RestConstants.REPRESENTATION_FULL);
			}
			return description;
		}
		return null;
	}

	@Override
	public DelegatingResourceDescription getCreatableProperties() {
		DelegatingResourceDescription description = new DelegatingResourceDescription();
		description.addProperty("counterReferral");
		description.addProperty("referralOrder");
		description.addProperty("patient");
		description.addProperty("sendingProvider");
		description.addProperty("receivingProvider");
		description.addProperty("sendingLocation");
		description.addProperty("receivingLocation");
		description.addProperty("reviewedChecklist");
		description.addProperty("followUpNotes");
		description.addProperty("nextStep");
		description.addProperty("followUpRequired");
		description.addProperty("recommendedPeriod");
		description.addProperty("priority");
		description.addProperty("status");
		description.addProperty("responseNotes");
		description.addProperty("dateSent");
		return description;
	}

	@Override
	public DelegatingResourceDescription getUpdatableProperties() throws ResourceDoesNotSupportOperationException {
		DelegatingResourceDescription description = new DelegatingResourceDescription();
		description.addProperty("reviewedChecklist");
		description.addProperty("followUpNotes");
		description.addProperty("nextStep");
		description.addProperty("followUpRequired");
		description.addProperty("recommendedPeriod");
		description.addProperty("priority");
		description.addProperty("status");
		description.addProperty("responseNotes");
		description.addProperty("receivingLocation");
		description.addProperty("receivingProvider");
		return description;
	}

	@PropertyGetter("followUpNumber")
	public static String getFollowUpNumber(CounterReferralFollowUp delegate) {
		if (delegate.getFollowUpId() == null) {
			return null;
		}
		Calendar cal = Calendar.getInstance();
		if (delegate.getDateSent() != null) {
			cal.setTime(delegate.getDateSent());
		} else if (delegate.getDateCreated() != null) {
			cal.setTime(delegate.getDateCreated());
		}
		int year = cal.get(Calendar.YEAR);
		return String.format("FU-%d-%04d", year, delegate.getFollowUpId());
	}

	@PropertyGetter("display")
	public static String getDisplay(CounterReferralFollowUp delegate) {
		String num = StringUtils.defaultString(getFollowUpNumber(delegate));
		String patientName = delegate.getPatient() != null && delegate.getPatient().getPersonName() != null
		        ? delegate.getPatient().getPersonName().getFullName()
		        : "";
		if (!num.isEmpty() && !patientName.isEmpty()) {
			return num + " - " + patientName;
		}
		return StringUtils.defaultIfBlank(num, StringUtils.defaultIfBlank(patientName, "Follow-Up"));
	}

	@PropertyGetter("counterReferralSummary")
	public static Map<String, Object> getCounterReferralSummary(CounterReferralFollowUp delegate) {
		CounterReferral rawCr = delegate.getCounterReferral();
		if (rawCr == null) {
			return null;
		}
		CounterReferral cr = (CounterReferral) Hibernate.unproxy(rawCr);
		Map<String, Object> summary = new LinkedHashMap<>();
		summary.put("uuid", cr.getUuid());
		summary.put("counterReferralNumber", CounterReferralResource.getCounterReferralNumber(cr));
		summary.put("clinicalFindings", cr.getClinicalFindings());
		summary.put("followUpRecommendations", cr.getFollowUpRecommendations());
		summary.put("status", cr.getStatus());
		summary.put("dateSent", cr.getDateSent());
		if (cr.getSendingLocation() != null) {
			summary.put("sendingLocationUuid", cr.getSendingLocation().getUuid());
			summary.put("sendingLocationName", cr.getSendingLocation().getName());
		}
		if (cr.getReceivingLocation() != null) {
			summary.put("receivingLocationUuid", cr.getReceivingLocation().getUuid());
			summary.put("receivingLocationName", cr.getReceivingLocation().getName());
		}
		return summary;
	}

	@PropertyGetter("referralOrderSummary")
	public static Map<String, Object> getReferralOrderSummary(CounterReferralFollowUp delegate) {
		Order rawOrder = delegate.getReferralOrder();
		if (rawOrder == null) {
			return null;
		}
		Order order = (Order) Hibernate.unproxy(rawOrder);
		Map<String, Object> summary = new LinkedHashMap<>();
		summary.put("uuid", order.getUuid());
		summary.put("orderNumber", order.getOrderNumber());
		summary.put("orderReasonNonCoded", order.getOrderReasonNonCoded());
		summary.put("dateActivated", order.getDateActivated());
		return summary;
	}

	@PropertyGetter("patientSummary")
	public static Map<String, Object> getPatientSummary(CounterReferralFollowUp delegate) {
		Patient patient = delegate.getPatient();
		if (patient == null) {
			return null;
		}
		Map<String, Object> summary = new LinkedHashMap<>();
		summary.put("uuid", patient.getUuid());
		summary.put("name",
		    patient.getPersonName() != null ? patient.getPersonName().getFullName() : patient.getUuid());
		summary.put("identifier",
		    patient.getPatientIdentifier() != null ? patient.getPatientIdentifier().getIdentifier() : null);
		summary.put("gender", patient.getGender());
		summary.put("birthdate",
		    patient.getBirthdate() != null ? new SimpleDateFormat("yyyy-MM-dd").format(patient.getBirthdate()) : null);
		return summary;
	}

	@PropertyGetter("sendingProviderName")
	public static String getSendingProviderName(CounterReferralFollowUp delegate) {
		String providerName = formatProviderName(delegate.getSendingProvider());
		return StringUtils.isNotBlank(providerName) ? providerName : formatUserName(delegate.getCreator());
	}

	@PropertyGetter("receivingProviderName")
	public static String getReceivingProviderName(CounterReferralFollowUp delegate) {
		return formatProviderName(delegate.getReceivingProvider());
	}

	@PropertyGetter("respondedByName")
	public static String getRespondedByName(CounterReferralFollowUp delegate) {
		return formatUserName(delegate.getRespondedBy());
	}

	private static String formatUserName(User user) {
		if (user == null) {
			return null;
		}
		if (user.getPerson() != null && user.getPerson().getPersonName() != null) {
			String fullName = user.getPerson().getPersonName().getFullName();
			if (StringUtils.isNotBlank(fullName)) {
				return fullName;
			}
		}
		return StringUtils.defaultIfBlank(user.getUsername(), user.getDisplayString());
	}

	private static String formatProviderName(Provider provider) {
		if (provider == null) {
			return null;
		}
		if (provider.getPerson() != null && provider.getPerson().getPersonName() != null) {
			return provider.getPerson().getPersonName().getFullName();
		}
		return provider.getName();
	}
}

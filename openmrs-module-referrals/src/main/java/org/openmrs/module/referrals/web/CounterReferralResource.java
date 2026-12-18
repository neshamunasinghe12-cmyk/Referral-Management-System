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
import org.openmrs.module.referrals.api.CounterReferralService;
import org.openmrs.module.referrals.api.ReferralOrderSupport;
import org.openmrs.module.referrals.api.model.CounterReferral;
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
 * REST resource at {@code /ws/rest/v1/counterreferral} for counter-referral feedback records.
 */
@Resource(name = RestConstants.VERSION_1
        + "/counterreferral", supportedClass = CounterReferral.class, supportedOpenmrsVersions = { "2.5.* - 9.*" })
public class CounterReferralResource extends DataDelegatingCrudResource<CounterReferral> {

	private CounterReferralService getService() {
		return Context.getRegisteredComponent("counterReferralService", CounterReferralService.class);
	}

	@Override
	public CounterReferral newDelegate() {
		return new CounterReferral();
	}

	@Override
	public CounterReferral getByUniqueId(String uuid) {
		return getService().getCounterReferralByUuid(uuid);
	}

	@Override
	public CounterReferral save(CounterReferral delegate) {
		return getService().saveCounterReferral(delegate);
	}

	@Override
	protected void delete(CounterReferral delegate, String reason, RequestContext context) throws ResponseException {
		getService().voidCounterReferral(delegate, reason);
	}

	@Override
	public void purge(CounterReferral delegate, RequestContext context) throws ResponseException {
		throw new ResourceDoesNotSupportOperationException("Purging counter-referrals is not supported.");
	}

	@Override
	protected NeedsPaging<CounterReferral> doGetAll(RequestContext context) throws ResponseException {
		return new NeedsPaging<>(getService().getAllCounterReferrals(context.getIncludeAll()), context);
	}

	@Override
	protected NeedsPaging<CounterReferral> doSearch(RequestContext context) {
		String query = StringUtils.trimToNull(context.getParameter("q"));
		String status = StringUtils.trimToNull(context.getParameter("status"));
		String department = StringUtils.trimToNull(context.getParameter("department"));
		String direction = StringUtils.trimToNull(context.getParameter("direction"));
		String referralOrderUuid = StringUtils.trimToNull(context.getParameter("referralOrder"));

		String lowerQuery = query != null ? query.toLowerCase() : null;
		List<CounterReferral> all = getService().getAllCounterReferrals(context.getIncludeAll());
		List<CounterReferral> filtered = new ArrayList<>();

		for (CounterReferral record : all) {
			if (status != null && !status.equalsIgnoreCase(record.getStatus())) {
				continue;
			}
			if (direction != null && !direction.equalsIgnoreCase(record.getDirection())) {
				continue;
			}
			if (referralOrderUuid != null
			        && (record.getReferralOrder() == null || !referralOrderUuid.equals(record.getReferralOrder().getUuid()))) {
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

	private boolean matchesQuery(CounterReferral record, String lowerQuery) {
		if (record.getReferralOrder() != null) {
			String orderNumber = record.getReferralOrder().getOrderNumber();
			if (orderNumber != null && orderNumber.toLowerCase().contains(lowerQuery)) {
				return true;
			}
			if (record.getReferralOrder().getUuid() != null
			        && record.getReferralOrder().getUuid().toLowerCase().contains(lowerQuery)) {
				return true;
			}
		}
		if (record.getPatient() != null) {
			if (record.getPatient().getPersonName() != null
			        && record.getPatient().getPersonName().getFullName().toLowerCase().contains(lowerQuery)) {
				return true;
			}
			if (record.getPatient().getPatientIdentifier() != null && record.getPatient().getPatientIdentifier()
			        .getIdentifier().toLowerCase().contains(lowerQuery)) {
				return true;
			}
		}
		if (record.getSendingLocation() != null && record.getSendingLocation().getName() != null
		        && record.getSendingLocation().getName().toLowerCase().contains(lowerQuery)) {
			return true;
		}
		return record.getClinicalFindings() != null && record.getClinicalFindings().toLowerCase().contains(lowerQuery);
	}

	@Override
	public DelegatingResourceDescription getRepresentationDescription(Representation rep) {
		if (rep instanceof RefRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("status");
			description.addProperty("direction");
			description.addProperty("dateSent");
			description.addSelfLink();
			return description;
		} else if (rep instanceof DefaultRepresentation || rep instanceof FullRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("counterReferralNumber");
			description.addProperty("referralOrder", Representation.REF);
			description.addProperty("referralOrderSummary");
			description.addProperty("patient", Representation.REF);
			description.addProperty("patientSummary");
			description.addProperty("sendingProvider", Representation.REF);
			description.addProperty("receivingProvider", Representation.REF);
			description.addProperty("sendingLocation", Representation.REF);
			description.addProperty("receivingLocation", Representation.REF);
			description.addProperty("direction");
			description.addProperty("clinicalFindings");
			description.addProperty("investigationsResults");
			description.addProperty("finalDiagnosis");
			description.addProperty("treatmentProvided");
			description.addProperty("followUpRecommendations");
			description.addProperty("medicationsSummary");
			description.addProperty("suggestedFollowUpService");
			description.addProperty("recommendedFollowUpPeriod");
			description.addProperty("referralOutcome");
			description.addProperty("status");
			description.addProperty("reviewNotes");
			description.addProperty("reviewedChecklist");
			description.addProperty("acknowledgementNextStep");
			description.addProperty("followUpRequired");
			description.addProperty("acknowledged");
			description.addProperty("reviewedBy", Representation.REF);
			description.addProperty("reviewedByName");
			description.addProperty("sendingProviderName");
			description.addProperty("dateReviewed");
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
		description.addProperty("referralOrder");
		description.addProperty("patient");
		description.addRequiredProperty("clinicalFindings");
		description.addRequiredProperty("followUpRecommendations");
		description.addProperty("sendingProvider");
		description.addProperty("receivingProvider");
		description.addProperty("sendingLocation");
		description.addProperty("receivingLocation");
		description.addProperty("direction");
		description.addProperty("investigationsResults");
		description.addProperty("finalDiagnosis");
		description.addProperty("treatmentProvided");
		description.addProperty("medicationsSummary");
		description.addProperty("suggestedFollowUpService");
		description.addProperty("recommendedFollowUpPeriod");
		description.addProperty("referralOutcome");
		description.addProperty("status");
		description.addProperty("reviewNotes");
		description.addProperty("reviewedChecklist");
		description.addProperty("acknowledgementNextStep");
		description.addProperty("followUpRequired");
		description.addProperty("acknowledged");
		description.addProperty("dateSent");
		return description;
	}

	@Override
	public DelegatingResourceDescription getUpdatableProperties() throws ResourceDoesNotSupportOperationException {
		DelegatingResourceDescription description = new DelegatingResourceDescription();
		description.addProperty("clinicalFindings");
		description.addProperty("investigationsResults");
		description.addProperty("finalDiagnosis");
		description.addProperty("treatmentProvided");
		description.addProperty("followUpRecommendations");
		description.addProperty("medicationsSummary");
		description.addProperty("suggestedFollowUpService");
		description.addProperty("recommendedFollowUpPeriod");
		description.addProperty("referralOutcome");
		description.addProperty("status");
		description.addProperty("reviewNotes");
		description.addProperty("reviewedChecklist");
		description.addProperty("acknowledgementNextStep");
		description.addProperty("followUpRequired");
		description.addProperty("acknowledged");
		description.addProperty("direction");
		return description;
	}

	@PropertyGetter("counterReferralNumber")
	public static String getCounterReferralNumber(CounterReferral delegate) {
		if (delegate.getCounterReferralId() == null) {
			return null;
		}
		Calendar cal = Calendar.getInstance();
		if (delegate.getDateSent() != null) {
			cal.setTime(delegate.getDateSent());
		} else if (delegate.getDateCreated() != null) {
			cal.setTime(delegate.getDateCreated());
		}
		int year = cal.get(Calendar.YEAR);
		return String.format("CR-%d-%04d", year, delegate.getCounterReferralId());
	}

	@PropertyGetter("display")
	public static String getDisplay(CounterReferral delegate) {
		String orderNumber = delegate.getReferralOrder() != null
		        ? StringUtils.defaultString(delegate.getReferralOrder().getOrderNumber())
		        : "";
		String patientName = delegate.getPatient() != null && delegate.getPatient().getPersonName() != null
		        ? delegate.getPatient().getPersonName().getFullName()
		        : "";
		if (!orderNumber.isEmpty() && !patientName.isEmpty()) {
			return orderNumber + " - " + patientName;
		}
		if (!patientName.isEmpty()) {
			return patientName;
		}
		return StringUtils.defaultIfBlank(orderNumber, "Counter-Referral");
	}

	@PropertyGetter("referralOrderSummary")
	public static Map<String, Object> getReferralOrderSummary(CounterReferral delegate) {
		Order rawOrder = delegate.getReferralOrder();
		if (rawOrder == null) {
			return null;
		}
		Order order = (Order) Hibernate.unproxy(rawOrder);
		Map<String, Object> summary = new LinkedHashMap<>();
		summary.put("uuid", order.getUuid());
		summary.put("orderNumber", order.getOrderNumber());
		summary.put("urgency", order.getUrgency() != null ? order.getUrgency().name() : null);
		summary.put("orderReasonNonCoded", order.getOrderReasonNonCoded());
		summary.put("instructions", order.getInstructions());
		summary.put("dateActivated", order.getDateActivated());
		summary.put("ordererName", formatProviderName(order.getOrderer()));
		if (order.getEncounter() != null && order.getEncounter().getLocation() != null) {
			summary.put("encounterLocationUuid", order.getEncounter().getLocation().getUuid());
			summary.put("encounterLocationName", order.getEncounter().getLocation().getName());
		}
		Location referredToLocation = ReferralOrderSupport.getReferredToLocation(order);
		if (referredToLocation != null) {
			summary.put("referredToLocationUuid", referredToLocation.getUuid());
			summary.put("referredToLocationName", referredToLocation.getName());
		}
		summary.put("referredToProviderName", formatProviderName(ReferralOrderSupport.getReferredToProvider(order)));
		return summary;
	}

	@PropertyGetter("patientSummary")
	public static Map<String, Object> getPatientSummary(CounterReferral delegate) {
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

	@PropertyGetter("reviewedByName")
	public static String getReviewedByName(CounterReferral delegate) {
		return formatUserName(delegate.getReviewedBy());
	}

	@PropertyGetter("sendingProviderName")
	public static String getSendingProviderName(CounterReferral delegate) {
		String providerName = formatProviderName(delegate.getSendingProvider());
		if (StringUtils.isNotBlank(providerName)) {
			return providerName;
		}
		if (delegate.getReferralOrder() != null) {
			String referredProviderName = formatProviderName(
			    ReferralOrderSupport.getReferredToProvider(delegate.getReferralOrder()));
			if (StringUtils.isNotBlank(referredProviderName)) {
				return referredProviderName;
			}
		}
		return formatUserName(delegate.getCreator());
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

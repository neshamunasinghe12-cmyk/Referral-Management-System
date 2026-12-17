package org.openmrs.module.referrals.web;

import java.util.ArrayList;
import java.util.List;

import org.apache.commons.lang3.StringUtils;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.ReferralTemplateService;
import org.openmrs.module.referrals.api.model.ReferralTemplate;
import org.openmrs.module.webservices.rest.web.RequestContext;
import org.openmrs.module.webservices.rest.web.RestConstants;
import org.openmrs.module.webservices.rest.web.annotation.Resource;
import org.openmrs.module.webservices.rest.web.representation.DefaultRepresentation;
import org.openmrs.module.webservices.rest.web.representation.FullRepresentation;
import org.openmrs.module.webservices.rest.web.representation.Representation;
import org.openmrs.module.webservices.rest.web.resource.impl.DelegatingResourceDescription;
import org.openmrs.module.webservices.rest.web.resource.impl.MetadataDelegatingCrudResource;
import org.openmrs.module.webservices.rest.web.resource.impl.NeedsPaging;
import org.openmrs.module.webservices.rest.web.response.ResourceDoesNotSupportOperationException;
import org.openmrs.module.webservices.rest.web.response.ResponseException;

/**
 * REST resource at {@code /ws/rest/v1/referraltemplate} for clinician-owned referral templates.
 */
@Resource(name = RestConstants.VERSION_1
        + "/referraltemplate", supportedClass = ReferralTemplate.class, supportedOpenmrsVersions = { "2.5.* - 9.*" })
public class ReferralTemplateResource extends MetadataDelegatingCrudResource<ReferralTemplate> {

	private ReferralTemplateService getTemplateService() {
		return Context.getRegisteredComponent("referralTemplateService", ReferralTemplateService.class);
	}

	@Override
	public ReferralTemplate newDelegate() {
		return new ReferralTemplate();
	}

	@Override
	public ReferralTemplate getByUniqueId(String uuid) {
		return getTemplateService().getTemplateByUuid(uuid);
	}

	@Override
	public ReferralTemplate save(ReferralTemplate delegate) {
		return getTemplateService().saveMyTemplate(delegate);
	}

	@Override
	public void delete(ReferralTemplate delegate, String reason, RequestContext context) throws ResponseException {
		getTemplateService().retireMyTemplate(delegate, reason);
	}

	@Override
	public void purge(ReferralTemplate delegate, RequestContext context) throws ResponseException {
		throw new ResourceDoesNotSupportOperationException("Purging referral templates is not supported.");
	}

	@Override
	protected NeedsPaging<ReferralTemplate> doGetAll(RequestContext context) throws ResponseException {
		return new NeedsPaging<>(getTemplateService().getMyTemplates(context.getIncludeAll()), context);
	}

	@Override
	protected NeedsPaging<ReferralTemplate> doSearch(RequestContext context) {
		String query = StringUtils.trimToNull(context.getParameter("q"));
		List<ReferralTemplate> all = getTemplateService().getMyTemplates(context.getIncludeAll());
		if (query == null) {
			return new NeedsPaging<>(all, context);
		}
		String lower = query.toLowerCase();
		List<ReferralTemplate> filtered = new ArrayList<>();
		for (ReferralTemplate t : all) {
			if (containsIgnoreCase(t.getName(), lower) || containsIgnoreCase(t.getDescription(), lower)
			        || containsIgnoreCase(t.getSpecialty(), lower)
			        || containsIgnoreCase(t.getDefaultDepartmentName(), lower)) {
				filtered.add(t);
			}
		}
		return new NeedsPaging<>(filtered, context);
	}

	private boolean containsIgnoreCase(String value, String lowerQuery) {
		return value != null && value.toLowerCase().contains(lowerQuery);
	}

	@Override
	public DelegatingResourceDescription getRepresentationDescription(Representation rep) {
		if (rep instanceof DefaultRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("name");
			description.addProperty("description");
			description.addProperty("specialty");
			description.addProperty("defaultUrgency");
			description.addProperty("defaultDepartmentName");
			description.addProperty("defaultDepartmentUuid");
			description.addProperty("defaultProviderUuid");
			description.addProperty("defaultProviderName");
			description.addProperty("defaultClinicalReason");
			description.addProperty("clinicalNotesTemplate");
			description.addProperty("retired");
			description.addSelfLink();
			description.addLink("full", ".?v=" + RestConstants.REPRESENTATION_FULL);
			return description;
		} else if (rep instanceof FullRepresentation) {
			DelegatingResourceDescription description = new DelegatingResourceDescription();
			description.addProperty("uuid");
			description.addProperty("display");
			description.addProperty("name");
			description.addProperty("description");
			description.addProperty("specialty");
			description.addProperty("defaultUrgency");
			description.addProperty("defaultDepartmentName");
			description.addProperty("defaultDepartmentUuid");
			description.addProperty("defaultProviderUuid");
			description.addProperty("defaultProviderName");
			description.addProperty("defaultClinicalReason");
			description.addProperty("clinicalNotesTemplate");
			description.addProperty("creator", Representation.REF);
			description.addProperty("retired");
			description.addSelfLink();
			description.addProperty("auditInfo");
			return description;
		}
		return null;
	}

	@Override
	public DelegatingResourceDescription getCreatableProperties() {
		DelegatingResourceDescription description = new DelegatingResourceDescription();
		description.addRequiredProperty("name");
		description.addRequiredProperty("specialty");
		description.addProperty("description");
		description.addProperty("defaultUrgency");
		description.addProperty("defaultDepartmentName");
		description.addProperty("defaultDepartmentUuid");
		description.addProperty("defaultProviderUuid");
		description.addProperty("defaultProviderName");
		description.addProperty("defaultClinicalReason");
		description.addProperty("clinicalNotesTemplate");
		return description;
	}

	@Override
	public DelegatingResourceDescription getUpdatableProperties() throws ResourceDoesNotSupportOperationException {
		return getCreatableProperties();
	}
}

package org.openmrs.module.referrals.web;

import io.swagger.models.Model;
import org.openmrs.Order;
import org.openmrs.ReferralOrder;
import org.openmrs.api.context.Context;
import org.openmrs.module.webservices.rest.web.RequestContext;
import org.openmrs.module.webservices.rest.web.annotation.PropertyGetter;
import org.openmrs.module.webservices.rest.web.annotation.SubClassHandler;
import org.openmrs.module.webservices.rest.web.api.RestService;
import org.openmrs.module.webservices.rest.web.representation.DefaultRepresentation;
import org.openmrs.module.webservices.rest.web.representation.FullRepresentation;
import org.openmrs.module.webservices.rest.web.representation.Representation;
import org.openmrs.module.webservices.rest.web.resource.api.PageableResult;
import org.openmrs.module.webservices.rest.web.resource.impl.BaseDelegatingResource;
import org.openmrs.module.webservices.rest.web.resource.impl.BaseDelegatingSubclassHandler;
import org.openmrs.module.webservices.rest.web.resource.impl.DelegatingResourceDescription;
import org.openmrs.module.webservices.rest.web.resource.impl.DelegatingSubclassHandler;
import org.openmrs.module.webservices.rest.web.response.ResourceDoesNotSupportOperationException;

/**
 * Exposes {@link ReferralOrder} as a subtype of the REST "order" resource, so that
 * POST /ws/rest/v1/order with type=referralorder creates and reads referral orders.
 */
@SubClassHandler(supportedClass = ReferralOrder.class, supportedOpenmrsVersions = { "2.5.* - 9.*" })
public class ReferralOrderSubclassHandler extends BaseDelegatingSubclassHandler<Order, ReferralOrder>
        implements DelegatingSubclassHandler<Order, ReferralOrder> {

	@Override
	public String getTypeName() {
		return "referralorder";
	}

	@Override
	public ReferralOrder newDelegate() {
		return new ReferralOrder();
	}

	@Override
	public PageableResult getAllByType(RequestContext context) throws ResourceDoesNotSupportOperationException {
		throw new ResourceDoesNotSupportOperationException();
	}

	@SuppressWarnings("unchecked")
	private BaseDelegatingResource<Order> orderResource() {
		return (BaseDelegatingResource<Order>) Context.getService(RestService.class)
		        .getResourceBySupportedClass(Order.class);
	}

	@Override
	public DelegatingResourceDescription getRepresentationDescription(Representation rep) {
		if (rep instanceof DefaultRepresentation || rep instanceof FullRepresentation) {
			DelegatingResourceDescription d = orderResource().getRepresentationDescription(rep);
			d.addProperty("referredToProvider", Representation.REF);
			d.addProperty("referredToLocation", Representation.REF);
			d.addProperty("location", Representation.REF);
			d.addProperty("clinicalHistory");
			d.addProperty("frequency", Representation.REF);
			d.addProperty("numberOfRepeats");
			return d;
		}
		return null;
	}

	@Override
	public DelegatingResourceDescription getCreatableProperties() {
		DelegatingResourceDescription d = orderResource().getCreatableProperties();
		d.addProperty("referredToProvider");
		d.addProperty("referredToLocation");
		d.addProperty("location");
		d.addProperty("clinicalHistory");
		d.addProperty("frequency");
		d.addProperty("numberOfRepeats");
		return d;
	}

	@Override
	public DelegatingResourceDescription getUpdatableProperties() throws ResourceDoesNotSupportOperationException {
		return orderResource().getUpdatableProperties();
	}

	@Override
	public Model getCREATEModel(Representation rep) {
		return orderResource().getCREATEModel(rep);
	}

	@Override
	public Model getGETModel(Representation rep) {
		return orderResource().getGETModel(rep);
	}

	@Override
	public Model getUPDATEModel(Representation rep) {
		return orderResource().getUPDATEModel(rep);
	}

	@PropertyGetter("display")
	public static String getDisplay(ReferralOrder delegate) {
		String concept = delegate.getConcept() != null && delegate.getConcept().getName() != null
		        ? delegate.getConcept().getName().getName()
		        : "";
		return "Referral: " + concept;
	}
}

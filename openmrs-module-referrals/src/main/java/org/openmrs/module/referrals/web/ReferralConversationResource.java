package org.openmrs.module.referrals.web;

import java.util.Date;
import java.util.List;

import org.openmrs.ReferralOrder;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.ReferralConversationService;
import org.openmrs.module.referrals.api.ReferralConversationService.Summary;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.openmrs.module.referrals.api.model.ReferralMessage;
import org.openmrs.module.webservices.rest.SimpleObject;
import org.openmrs.module.webservices.rest.web.RequestContext;
import org.openmrs.module.webservices.rest.web.RestConstants;
import org.openmrs.module.webservices.rest.web.annotation.Resource;
import org.openmrs.module.webservices.rest.web.representation.Representation;
import org.openmrs.module.webservices.rest.web.resource.api.Creatable;
import org.openmrs.module.webservices.rest.web.resource.api.Listable;
import org.openmrs.module.webservices.rest.web.resource.api.Retrievable;
import org.openmrs.module.webservices.rest.web.response.IllegalPropertyException;

@Resource(name = RestConstants.VERSION_1 + "/referralconversation", supportedClass = ReferralMessage.class,
        supportedOpenmrsVersions = { "2.5.* - 9.*" })
public class ReferralConversationResource implements Listable, Retrievable, Creatable {

	private ReferralConversationService service() {
		return Context.getRegisteredComponent("referralConversationService", ReferralConversationService.class);
	}

	@Override
	public SimpleObject getAll(RequestContext context) {
		return new SimpleObject().add("results", service().inbox().stream().map(this::summary).toList());
	}

	private SimpleObject summary(Summary summary) {
		ReferralOrder order = summary.participants.order();
		SimpleObject result = new SimpleObject().add("uuid", order.getUuid()).add("number", order.getOrderNumber())
		        .add("patient", order.getPatient().getPersonName().getFullName())
		        .add("provider", summary.participants.other().getName()).add("providerUuid", summary.participants.other().getUuid())
		        .add("incoming", summary.participants.incoming()).add("status", order.getFulfillerStatus())
		        .add("activated", timestamp(order.getDateActivated())).add("lastSent", timestamp(summary.lastSent))
		        .add("lastReceived", timestamp(summary.lastReceived)).add("lastReceivedUuid", summary.lastReceivedUuid);
		CounterReferral counter = summary.counter;
		if (counter != null) {
			result.add("counter", new SimpleObject().add("uuid", counter.getUuid()).add("status", counter.getStatus())
			        .add("date", timestamp(counter.getDateReviewed() != null ? counter.getDateReviewed() : counter.getDateSent())));
		}
		return result;
	}

	private Long timestamp(Date date) {
		return date == null ? null : date.getTime();
	}

	@Override
	public SimpleObject retrieve(String uuid, RequestContext context) {
		return new SimpleObject().add("results", service().history(uuid).stream().map(this::message).toList());
	}

	@Override
	public SimpleObject create(SimpleObject post, RequestContext context) {
		if (post.size() != 3 || !(post.get("referralOrder") instanceof String order) || order.isBlank()
		        || !(post.get("expectedProvider") instanceof String provider) || !(post.get("body") instanceof String body)) {
			throw new IllegalPropertyException("Supply only referralOrder, expectedProvider and body.");
		}
		return message(service().send(order, provider, body));
	}

	private SimpleObject message(ReferralMessage message) {
		boolean mine = message.getSender().getPerson().equals(Context.getAuthenticatedUser().getPerson());
		return new SimpleObject().add("uuid", message.getUuid()).add("mine", mine)
		        .add("sentAt", timestamp(message.getDateCreated())).add("body", message.getBody());
	}

	@Override
	public List<Representation> getAvailableRepresentations() {
		return List.of(Representation.DEFAULT);
	}

	@Override
	public String getUri(Object instance) {
		return RestConstants.VERSION_1 + "/referralconversation"
		        + (instance instanceof ReferralMessage m ? "/" + m.getReferralOrder().getUuid() : "");
	}
}

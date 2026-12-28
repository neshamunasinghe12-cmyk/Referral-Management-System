package org.openmrs.module.referrals.api;

import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.hibernate.Session;
import org.hibernate.SessionFactory;
import org.openmrs.Order;
import org.openmrs.Person;
import org.openmrs.Provider;
import org.openmrs.ReferralOrder;
import org.openmrs.User;
import org.openmrs.api.context.Context;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.openmrs.module.referrals.api.model.ReferralMessage;
import org.openmrs.module.webservices.rest.web.response.IllegalPropertyException;
import org.openmrs.module.webservices.rest.web.response.ObjectNotFoundException;
import org.openmrs.util.PrivilegeConstants;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service("referralConversationService")
@Transactional(readOnly = true)
public class ReferralConversationService {

	private final SessionFactory sessions;

	public ReferralConversationService(SessionFactory sessions) {
		this.sessions = sessions;
	}

	public record Participants(ReferralOrder order, Provider me, Provider other, boolean incoming) {}

	public static class Summary {
		public final Participants participants;
		public String preview;
		public Date lastSent;
		public String lastReceivedUuid;
		public Date lastReceived;
		public CounterReferral counter;

		Summary(Participants participants) {
			this.participants = participants;
		}
	}

	private User currentUser() {
		Context.requirePrivilege(PrivilegeConstants.GET_ORDERS);
		Context.requirePrivilege(PrivilegeConstants.GET_PATIENTS);
		User user = Context.getAuthenticatedUser();
		if (user == null || user.getPerson() == null) {
			throw new ObjectNotFoundException();
		}
		return user;
	}

	static Participants participants(ReferralOrder order, Person person) {
		if (order == null || Boolean.TRUE.equals(order.getVoided()) || order.getDateStopped() != null
		        || order.getAction() == Order.Action.DISCONTINUE) {
			return null;
		}
		Provider from = order.getOrderer();
		Provider to = ReferralOrderSupport.getReferredToProvider(order);
		if (from == null || to == null || from.getRetired() || to.getRetired() || from.getPerson() == null
		        || to.getPerson() == null || from.getPerson().equals(to.getPerson())) {
			return null;
		}
		if (person.equals(from.getPerson())) {
			return new Participants(order, from, to, false);
		}
		if (person.equals(to.getPerson())) {
			return new Participants(order, to, from, true);
		}
		return null;
	}

	private Participants requireParticipants(String uuid, User user) {
		ReferralOrder order = sessions.getCurrentSession()
		        .createQuery("from ReferralOrder r where r.uuid = :uuid", ReferralOrder.class)
		        .setParameter("uuid", uuid).uniqueResult();
		Participants pair = participants(order, user.getPerson());
		if (pair == null) {
			// Do not reveal whether another provider's referral exists.
			throw new ObjectNotFoundException();
		}
		return pair;
	}

	public List<Summary> inbox() {
		Person person = currentUser().getPerson();
		Session session = sessions.getCurrentSession();
		// The provider field is added by the project's OpenMRS core fork.
		boolean hasTarget = sessions.getMetamodel().entity(ReferralOrder.class).getAttributes().stream()
		        .anyMatch(a -> "referredToProvider".equals(a.getName()));
		if (!hasTarget) {
			return List.of();
		}
		List<ReferralOrder> orders = session.createQuery(
		        "from ReferralOrder r where r.voided = false and r.dateStopped is null "
		        + "and (r.orderer.person = :person or r.referredToProvider.person = :person) "
		        + "order by r.dateActivated desc", ReferralOrder.class).setParameter("person", person).list();
		Map<Integer, Summary> summaries = new LinkedHashMap<>();
		for (ReferralOrder order : orders) {
			Participants pair = participants(order, person);
			if (pair != null) {
				summaries.put(order.getId(), new Summary(pair));
			}
		}
		if (summaries.isEmpty()) {
			return List.of();
		}

		// Use only the last message in each direction for the current pair, including after reassignment.
		List<Object[]> activity = session.createQuery(
		        "select m.referralOrder.id, m.sender.id, m.recipient.id, m.uuid, m.dateCreated, substring(m.body, 1, 80) "
		        + "from ReferralMessage m where m.id in (select max(latest.id) from ReferralMessage latest "
		        + "where latest.referralOrder.id in (:ids) group by latest.referralOrder.id, latest.sender.id, latest.recipient.id) "
		        + "order by m.id", Object[].class)
		        .setParameterList("ids", summaries.keySet()).list();
		for (Object[] row : activity) {
			Summary summary = summaries.get(row[0]);
			Participants pair = summary.participants;
			if (pair.me().getId().equals(row[1]) && pair.other().getId().equals(row[2])) {
				summary.lastSent = (Date) row[4];
			} else if (pair.other().getId().equals(row[1]) && pair.me().getId().equals(row[2])) {
				summary.lastReceivedUuid = (String) row[3];
				summary.lastReceived = (Date) row[4];
			} else {
				continue;
			}
			summary.preview = (String) row[5];
		}
		List<CounterReferral> counters = session.createQuery(
		        "from CounterReferral c where c.voided = false and c.referralOrder.id in (:ids)", CounterReferral.class)
		        .setParameterList("ids", summaries.keySet()).list();
		for (CounterReferral counter : counters) {
			summaries.get(counter.getReferralOrder().getId()).counter = counter;
		}
		return List.copyOf(summaries.values());
	}

	private static final String THREAD = " from ReferralMessage m where m.referralOrder = :order and "
	        + "((m.sender = :me and m.recipient = :other) or (m.sender = :other and m.recipient = :me)) ";

	public record MessageView(String uuid, boolean mine, Date sentAt, String body, String fileName) {}

	public List<MessageView> history(String orderUuid) {
		Participants pair = requireParticipants(orderUuid, currentUser());
		// Poll only text and filenames. Load bytes on an explicit, separately authorized download.
		return sessions.getCurrentSession().createQuery(
		        "select m.uuid, m.sender.id, m.dateCreated, m.body, m.fileName" + THREAD + "order by m.id", Object[].class)
		        .setParameter("order", pair.order()).setParameter("me", pair.me()).setParameter("other", pair.other())
		        .list().stream().map(row -> new MessageView((String) row[0], pair.me().getId().equals(row[1]),
		                (Date) row[2], (String) row[3], (String) row[4])).toList();
	}

	public byte[] attachment(String orderUuid, String messageUuid) {
		Participants pair = requireParticipants(orderUuid, currentUser());
		byte[] bytes = sessions.getCurrentSession().createQuery(
		        "select m.fileContent" + THREAD + "and m.uuid = :uuid", byte[].class)
		        .setParameter("order", pair.order()).setParameter("me", pair.me()).setParameter("other", pair.other())
		        .setParameter("uuid", messageUuid).uniqueResult();
		if (bytes == null) {
			throw new ObjectNotFoundException();
		}
		return bytes;
	}

	@Transactional
	public MessageView send(String orderUuid, String expectedProvider, String body, MessageAttachment file) {
		User user = currentUser();
		Participants pair = requireParticipants(orderUuid, user);
		if (!pair.other().getUuid().equals(expectedProvider)) {
			throw new IllegalPropertyException("Referral assignment changed. Refresh the inbox.");
		}
		ReferralMessage message = new ReferralMessage(pair.order(), pair.me(), pair.other(), user, validateBody(body), file);
		sessions.getCurrentSession().persist(message);
		return new MessageView(message.getUuid(), true, message.getDateCreated(), message.getBody(), message.getFileName());
	}

	static String validateBody(String body) {
		if (body == null || body.isBlank() || body.length() > 2000) {
			throw new IllegalPropertyException("Enter a message of 1 to 2000 characters.");
		}
		return body.strip();
	}
}

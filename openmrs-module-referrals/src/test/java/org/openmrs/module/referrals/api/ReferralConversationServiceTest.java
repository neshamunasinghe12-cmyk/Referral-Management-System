package org.openmrs.module.referrals.api;

import static org.junit.Assert.*;

import org.junit.Test;
import org.openmrs.Order;
import org.openmrs.Person;
import org.openmrs.Provider;
import org.openmrs.ReferralOrder;
import org.openmrs.module.referrals.web.ReferralConversationResource;
import org.openmrs.module.webservices.rest.SimpleObject;
import org.openmrs.module.webservices.rest.web.response.IllegalPropertyException;

public class ReferralConversationServiceTest {

	// Upstream OpenMRS lacks the target getter exposed by our core fork.
	public static class AssignedReferral extends ReferralOrder {
		Provider target;

		public Provider getReferredToProvider() {
			return target;
		}
	}

	private Provider provider(int id) {
		Provider provider = new Provider();
		provider.setId(id);
		provider.setPerson(new Person(id));
		return provider;
	}

	@Test
	public void derivesBothDirectionsAndRejectsOutsiders() {
		AssignedReferral order = new AssignedReferral();
		Provider from = provider(1);
		Provider to = provider(2);
		order.setOrderer(from);
		order.target = to;

		var sent = ReferralConversationService.participants(order, from.getPerson());
		assertSame(from, sent.me());
		assertSame(to, sent.other());
		assertFalse(sent.incoming());
		var received = ReferralConversationService.participants(order, to.getPerson());
		assertSame(to, received.me());
		assertSame(from, received.other());
		assertTrue(received.incoming());
		assertNull(ReferralConversationService.participants(order, new Person(3)));
	}

	@Test
	public void skipsUnassignedSelfRetiredAndInactiveReferrals() {
		AssignedReferral order = new AssignedReferral();
		Provider from = provider(1);
		Person user = from.getPerson();
		order.setOrderer(from);
		assertNull(ReferralConversationService.participants(order, user));
		order.target = from;
		assertNull(ReferralConversationService.participants(order, user));
		order.target = provider(2);
		order.target.setRetired(true);
		assertNull(ReferralConversationService.participants(order, user));
		order.target.setRetired(false);
		order.setVoided(true);
		assertNull(ReferralConversationService.participants(order, user));
		order.setVoided(false);
		order.setAction(Order.Action.DISCONTINUE);
		assertNull(ReferralConversationService.participants(order, user));
	}

	@Test
	public void rejectsForgedSenderAndInvalidText() {
		SimpleObject post = new SimpleObject().add("referralOrder", "order").add("body", "Hello").add("expectedProvider", "expected")
		        .add("sender", "other");
		assertThrows(IllegalPropertyException.class, () -> new ReferralConversationResource().create(post, null));
		assertThrows(IllegalPropertyException.class, () -> ReferralConversationService.validateBody("  \n "));
		assertThrows(IllegalPropertyException.class, () -> ReferralConversationService.validateBody("x".repeat(2001)));
		assertEquals("Hello", ReferralConversationService.validateBody(" Hello "));
		assertEquals(2000, ReferralConversationService.validateBody("x".repeat(2000)).length());
	}

	@Test
	public void validatesAttachmentNameSizeAndSignature() {
		String encoded = "JVBERi0xLjQ=";
		assertEquals("scan.pdf", MessageAttachment.parse("scan.pdf", encoded).name());
		assertThrows(IllegalPropertyException.class, () -> MessageAttachment.parse("../scan.pdf", encoded));
		assertThrows(IllegalPropertyException.class, () -> MessageAttachment.parse("scan.png", encoded));
		assertThrows(IllegalPropertyException.class, () -> MessageAttachment.parse("scan.pdf", "invalid!"));
		assertThrows(IllegalPropertyException.class, () -> MessageAttachment.parse("scan.pdf", "A".repeat(1400000)));
	}
}

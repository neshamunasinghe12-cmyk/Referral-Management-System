package org.openmrs.module.referrals.api.model;

import java.util.Date;
import java.util.UUID;

import org.openmrs.BaseOpenmrsObject;
import org.openmrs.Order;
import org.openmrs.Provider;
import org.openmrs.User;
import org.openmrs.module.referrals.api.MessageAttachment;

public class ReferralMessage extends BaseOpenmrsObject {

	private Integer id;
	private Order referralOrder;
	private Provider sender;
	private Provider recipient;
	private User creator;
	private Date dateCreated;
	private String body;
	private String fileName;
	private byte[] fileContent;

	protected ReferralMessage() {
	}

	public ReferralMessage(Order order, Provider sender, Provider recipient, User creator, String body, MessageAttachment file) {
		setUuid(UUID.randomUUID().toString());
		this.referralOrder = order;
		this.sender = sender;
		this.recipient = recipient;
		this.creator = creator;
		this.dateCreated = new Date();
		this.body = body;
		if (file != null) {
			this.fileName = file.name();
			this.fileContent = file.bytes();
		}
	}

	@Override
	public Integer getId() {
		return id;
	}

	@Override
	public void setId(Integer id) {
		this.id = id;
	}

	public Order getReferralOrder() {
		return referralOrder;
	}

	public Provider getSender() {
		return sender;
	}

	public Provider getRecipient() {
		return recipient;
	}

	public User getCreator() {
		return creator;
	}

	public Date getDateCreated() {
		return dateCreated;
	}

	public String getFileName() {
		return fileName;
	}

	public String getBody() {
		return body;
	}
}

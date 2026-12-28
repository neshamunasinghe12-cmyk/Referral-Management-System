package org.openmrs.module.referrals.api.model;

import java.util.Date;

import org.openmrs.BaseOpenmrsData;
import org.openmrs.Location;
import org.openmrs.Order;
import org.openmrs.Patient;
import org.openmrs.Provider;
import org.openmrs.User;

/**
 * Persistent follow-up request linked to a counter-referral feedback record.
 */
public class CounterReferralFollowUp extends BaseOpenmrsData {

	private static final long serialVersionUID = 1L;

	private Integer followUpId;

	private CounterReferral counterReferral;

	private Order referralOrder;

	private Patient patient;

	private Provider sendingProvider;

	private Provider receivingProvider;

	private Location sendingLocation;

	private Location receivingLocation;

	private String reviewedChecklist;

	private String followUpNotes;

	private String nextStep;

	private Boolean followUpRequired = Boolean.TRUE;

	private String recommendedPeriod;

	private String priority = "ROUTINE";

	private String status = "REQUESTED";

	private String responseNotes;

	private User respondedBy;

	private Date dateResponded;

	private Date dateSent;

	@Override
	public Integer getId() {
		return followUpId;
	}

	@Override
	public void setId(Integer id) {
		this.followUpId = id;
	}

	public Integer getFollowUpId() {
		return followUpId;
	}

	public void setFollowUpId(Integer followUpId) {
		this.followUpId = followUpId;
	}

	public CounterReferral getCounterReferral() {
		return counterReferral;
	}

	public void setCounterReferral(CounterReferral counterReferral) {
		this.counterReferral = counterReferral;
	}

	public Order getReferralOrder() {
		return referralOrder;
	}

	public void setReferralOrder(Order referralOrder) {
		this.referralOrder = referralOrder;
	}

	public Patient getPatient() {
		return patient;
	}

	public void setPatient(Patient patient) {
		this.patient = patient;
	}

	public Provider getSendingProvider() {
		return sendingProvider;
	}

	public void setSendingProvider(Provider sendingProvider) {
		this.sendingProvider = sendingProvider;
	}

	public Provider getReceivingProvider() {
		return receivingProvider;
	}

	public void setReceivingProvider(Provider receivingProvider) {
		this.receivingProvider = receivingProvider;
	}

	public Location getSendingLocation() {
		return sendingLocation;
	}

	public void setSendingLocation(Location sendingLocation) {
		this.sendingLocation = sendingLocation;
	}

	public Location getReceivingLocation() {
		return receivingLocation;
	}

	public void setReceivingLocation(Location receivingLocation) {
		this.receivingLocation = receivingLocation;
	}

	public String getReviewedChecklist() {
		return reviewedChecklist;
	}

	public void setReviewedChecklist(String reviewedChecklist) {
		this.reviewedChecklist = reviewedChecklist;
	}

	public String getFollowUpNotes() {
		return followUpNotes;
	}

	public void setFollowUpNotes(String followUpNotes) {
		this.followUpNotes = followUpNotes;
	}

	public String getNextStep() {
		return nextStep;
	}

	public void setNextStep(String nextStep) {
		this.nextStep = nextStep;
	}

	public Boolean getFollowUpRequired() {
		return followUpRequired;
	}

	public void setFollowUpRequired(Boolean followUpRequired) {
		this.followUpRequired = followUpRequired;
	}

	public String getRecommendedPeriod() {
		return recommendedPeriod;
	}

	public void setRecommendedPeriod(String recommendedPeriod) {
		this.recommendedPeriod = recommendedPeriod;
	}

	public String getPriority() {
		return priority;
	}

	public void setPriority(String priority) {
		this.priority = priority;
	}

	public String getStatus() {
		return status;
	}

	public void setStatus(String status) {
		this.status = status;
	}

	public String getResponseNotes() {
		return responseNotes;
	}

	public void setResponseNotes(String responseNotes) {
		this.responseNotes = responseNotes;
	}

	public User getRespondedBy() {
		return respondedBy;
	}

	public void setRespondedBy(User respondedBy) {
		this.respondedBy = respondedBy;
	}

	public Date getDateResponded() {
		return dateResponded;
	}

	public void setDateResponded(Date dateResponded) {
		this.dateResponded = dateResponded;
	}

	public Date getDateSent() {
		return dateSent;
	}

	public void setDateSent(Date dateSent) {
		this.dateSent = dateSent;
	}
}

package org.openmrs.module.referrals.api.model;

import java.util.Date;

import org.openmrs.BaseOpenmrsData;
import org.openmrs.Location;
import org.openmrs.Order;
import org.openmrs.Patient;
import org.openmrs.Provider;
import org.openmrs.User;

/**
 * Persistent counter-referral feedback record linked to an original referral order.
 */
public class CounterReferral extends BaseOpenmrsData {

	private static final long serialVersionUID = 1L;

	private Integer counterReferralId;

	private Order referralOrder;

	private Patient patient;

	private Provider sendingProvider;

	private Provider receivingProvider;

	private Location sendingLocation;

	private Location receivingLocation;

	private String direction = "SENT";

	private String clinicalFindings;

	private String investigationsResults;

	private String finalDiagnosis;

	private String treatmentProvided;

	private String followUpRecommendations;

	private String medicationsSummary;

	private String suggestedFollowUpService;

	private String recommendedFollowUpPeriod;

	private String referralOutcome;

	private String status = "SUBMITTED";

	private String reviewNotes;

	private User reviewedBy;

	private Date dateReviewed;

	private String reviewedChecklist;

	private String acknowledgementNextStep;

	private Boolean followUpRequired;

	private Boolean acknowledged = Boolean.FALSE;

	private Date dateSent;

	@Override
	public Integer getId() {
		return counterReferralId;
	}

	@Override
	public void setId(Integer id) {
		this.counterReferralId = id;
	}

	public Integer getCounterReferralId() {
		return counterReferralId;
	}

	public void setCounterReferralId(Integer counterReferralId) {
		this.counterReferralId = counterReferralId;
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

	public String getDirection() {
		return direction;
	}

	public void setDirection(String direction) {
		this.direction = direction;
	}

	public String getClinicalFindings() {
		return clinicalFindings;
	}

	public void setClinicalFindings(String clinicalFindings) {
		this.clinicalFindings = clinicalFindings;
	}

	public String getInvestigationsResults() {
		return investigationsResults;
	}

	public void setInvestigationsResults(String investigationsResults) {
		this.investigationsResults = investigationsResults;
	}

	public String getFinalDiagnosis() {
		return finalDiagnosis;
	}

	public void setFinalDiagnosis(String finalDiagnosis) {
		this.finalDiagnosis = finalDiagnosis;
	}

	public String getTreatmentProvided() {
		return treatmentProvided;
	}

	public void setTreatmentProvided(String treatmentProvided) {
		this.treatmentProvided = treatmentProvided;
	}

	public String getFollowUpRecommendations() {
		return followUpRecommendations;
	}

	public void setFollowUpRecommendations(String followUpRecommendations) {
		this.followUpRecommendations = followUpRecommendations;
	}

	public String getMedicationsSummary() {
		return medicationsSummary;
	}

	public void setMedicationsSummary(String medicationsSummary) {
		this.medicationsSummary = medicationsSummary;
	}

	public String getSuggestedFollowUpService() {
		return suggestedFollowUpService;
	}

	public void setSuggestedFollowUpService(String suggestedFollowUpService) {
		this.suggestedFollowUpService = suggestedFollowUpService;
	}

	public String getRecommendedFollowUpPeriod() {
		return recommendedFollowUpPeriod;
	}

	public void setRecommendedFollowUpPeriod(String recommendedFollowUpPeriod) {
		this.recommendedFollowUpPeriod = recommendedFollowUpPeriod;
	}

	public String getReferralOutcome() {
		return referralOutcome;
	}

	public void setReferralOutcome(String referralOutcome) {
		this.referralOutcome = referralOutcome;
	}

	public String getStatus() {
		return status;
	}

	public void setStatus(String status) {
		this.status = status;
	}

	public String getReviewNotes() {
		return reviewNotes;
	}

	public void setReviewNotes(String reviewNotes) {
		this.reviewNotes = reviewNotes;
	}

	public User getReviewedBy() {
		return reviewedBy;
	}

	public void setReviewedBy(User reviewedBy) {
		this.reviewedBy = reviewedBy;
	}

	public Date getDateReviewed() {
		return dateReviewed;
	}

	public void setDateReviewed(Date dateReviewed) {
		this.dateReviewed = dateReviewed;
	}

	public String getReviewedChecklist() {
		return reviewedChecklist;
	}

	public void setReviewedChecklist(String reviewedChecklist) {
		this.reviewedChecklist = reviewedChecklist;
	}

	public String getAcknowledgementNextStep() {
		return acknowledgementNextStep;
	}

	public void setAcknowledgementNextStep(String acknowledgementNextStep) {
		this.acknowledgementNextStep = acknowledgementNextStep;
	}

	public Boolean getFollowUpRequired() {
		return followUpRequired;
	}

	public void setFollowUpRequired(Boolean followUpRequired) {
		this.followUpRequired = followUpRequired;
	}

	public Boolean getAcknowledged() {
		return acknowledged;
	}

	public void setAcknowledged(Boolean acknowledged) {
		this.acknowledged = acknowledged;
	}

	public Date getDateSent() {
		return dateSent;
	}

	public void setDateSent(Date dateSent) {
		this.dateSent = dateSent;
	}
}

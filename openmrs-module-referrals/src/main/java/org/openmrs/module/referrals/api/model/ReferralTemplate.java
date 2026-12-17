package org.openmrs.module.referrals.api.model;

import org.openmrs.BaseOpenmrsMetadata;

/**
 * Persistent personal referral template created by a clinician for reuse in the order basket.
 */
public class ReferralTemplate extends BaseOpenmrsMetadata {

	private static final long serialVersionUID = 1L;

	private Integer templateId;

	private String specialty;

	private String defaultUrgency = "ROUTINE";

	private String defaultDepartmentName;

	private String defaultDepartmentUuid;

	private String defaultProviderUuid;

	private String defaultProviderName;

	private String defaultClinicalReason;

	private String clinicalNotesTemplate;

	@Override
	public Integer getId() {
		return templateId;
	}

	@Override
	public void setId(Integer id) {
		this.templateId = id;
	}

	public Integer getTemplateId() {
		return templateId;
	}

	public void setTemplateId(Integer templateId) {
		this.templateId = templateId;
	}

	public String getSpecialty() {
		return specialty;
	}

	public void setSpecialty(String specialty) {
		this.specialty = specialty;
	}

	public String getDefaultUrgency() {
		return defaultUrgency;
	}

	public void setDefaultUrgency(String defaultUrgency) {
		this.defaultUrgency = defaultUrgency;
	}

	public String getDefaultDepartmentName() {
		return defaultDepartmentName;
	}

	public void setDefaultDepartmentName(String defaultDepartmentName) {
		this.defaultDepartmentName = defaultDepartmentName;
	}

	public String getDefaultDepartmentUuid() {
		return defaultDepartmentUuid;
	}

	public void setDefaultDepartmentUuid(String defaultDepartmentUuid) {
		this.defaultDepartmentUuid = defaultDepartmentUuid;
	}

	public String getDefaultProviderUuid() {
		return defaultProviderUuid;
	}

	public void setDefaultProviderUuid(String defaultProviderUuid) {
		this.defaultProviderUuid = defaultProviderUuid;
	}

	public String getDefaultProviderName() {
		return defaultProviderName;
	}

	public void setDefaultProviderName(String defaultProviderName) {
		this.defaultProviderName = defaultProviderName;
	}

	public String getDefaultClinicalReason() {
		return defaultClinicalReason;
	}

	public void setDefaultClinicalReason(String defaultClinicalReason) {
		this.defaultClinicalReason = defaultClinicalReason;
	}

	public String getClinicalNotesTemplate() {
		return clinicalNotesTemplate;
	}

	public void setClinicalNotesTemplate(String clinicalNotesTemplate) {
		this.clinicalNotesTemplate = clinicalNotesTemplate;
	}
}

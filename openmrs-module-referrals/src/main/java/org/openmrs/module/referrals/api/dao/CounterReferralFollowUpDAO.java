package org.openmrs.module.referrals.api.dao;

import java.util.List;

import org.hibernate.Session;
import org.hibernate.SessionFactory;
import org.openmrs.module.referrals.api.model.CounterReferralFollowUp;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

/**
 * Hibernate DAO for {@link CounterReferralFollowUp}.
 */
@Repository
public class CounterReferralFollowUpDAO {

	@Autowired
	private SessionFactory sessionFactory;

	private Session getSession() {
		return sessionFactory.getCurrentSession();
	}

	public List<CounterReferralFollowUp> getAll(boolean includeVoided) {
		String hql = includeVoided
		        ? "FROM CounterReferralFollowUp f ORDER BY f.dateSent DESC, f.dateCreated DESC"
		        : "FROM CounterReferralFollowUp f WHERE f.voided = false ORDER BY f.dateSent DESC, f.dateCreated DESC";
		return getSession().createQuery(hql, CounterReferralFollowUp.class).getResultList();
	}

	public CounterReferralFollowUp getByUuid(String uuid) {
		return getSession().createQuery("FROM CounterReferralFollowUp f WHERE f.uuid = :uuid", CounterReferralFollowUp.class)
		        .setParameter("uuid", uuid).uniqueResult();
	}

	public CounterReferralFollowUp save(CounterReferralFollowUp followUp) {
		getSession().saveOrUpdate(followUp);
		return followUp;
	}
}

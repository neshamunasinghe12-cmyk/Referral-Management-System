package org.openmrs.module.referrals.api.dao;

import java.util.List;

import org.hibernate.Session;
import org.hibernate.SessionFactory;
import org.openmrs.Order;
import org.openmrs.module.referrals.api.model.CounterReferral;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

/**
 * Hibernate DAO for {@link CounterReferral}.
 */
@Repository
public class CounterReferralDAO {

	@Autowired
	private SessionFactory sessionFactory;

	private Session getSession() {
		return sessionFactory.getCurrentSession();
	}

	public List<CounterReferral> getAll(boolean includeVoided) {
		String hql = includeVoided
		        ? "FROM CounterReferral c ORDER BY c.dateSent DESC, c.dateCreated DESC"
		        : "FROM CounterReferral c WHERE c.voided = false ORDER BY c.dateSent DESC, c.dateCreated DESC";
		return getSession().createQuery(hql, CounterReferral.class).getResultList();
	}

	public CounterReferral getByUuid(String uuid) {
		return getSession().createQuery("FROM CounterReferral c WHERE c.uuid = :uuid", CounterReferral.class)
		        .setParameter("uuid", uuid).uniqueResult();
	}

	public CounterReferral getActiveByReferralOrder(Order referralOrder) {
		if (referralOrder == null) {
			return null;
		}
		List<CounterReferral> matches = getSession()
		        .createQuery("FROM CounterReferral c WHERE c.referralOrder = :referralOrder AND c.voided = false",
		            CounterReferral.class)
		        .setParameter("referralOrder", referralOrder).setMaxResults(1).getResultList();
		return matches.isEmpty() ? null : matches.get(0);
	}

	public CounterReferral save(CounterReferral counterReferral) {
		getSession().saveOrUpdate(counterReferral);
		return counterReferral;
	}
}

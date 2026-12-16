package org.openmrs.module.referrals.api.dao;

import java.util.List;

import org.hibernate.Session;
import org.hibernate.SessionFactory;
import org.openmrs.User;
import org.openmrs.module.referrals.api.model.ReferralTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

/**
 * Hibernate DAO for {@link ReferralTemplate}.
 */
@Repository
public class ReferralTemplateDAO {

	@Autowired
	private SessionFactory sessionFactory;

	private Session getSession() {
		return sessionFactory.getCurrentSession();
	}

	public List<ReferralTemplate> getTemplatesByCreator(User creator, boolean includeRetired) {
		String hql = includeRetired
		        ? "FROM ReferralTemplate t WHERE t.creator = :creator ORDER BY t.dateCreated DESC"
		        : "FROM ReferralTemplate t WHERE t.creator = :creator AND t.retired = false ORDER BY t.dateCreated DESC";
		return getSession().createQuery(hql, ReferralTemplate.class).setParameter("creator", creator).getResultList();
	}

	public ReferralTemplate getByUuid(String uuid) {
		return getSession().createQuery("FROM ReferralTemplate t WHERE t.uuid = :uuid", ReferralTemplate.class)
		        .setParameter("uuid", uuid).uniqueResult();
	}

	public ReferralTemplate save(ReferralTemplate template) {
		getSession().saveOrUpdate(template);
		return template;
	}
}

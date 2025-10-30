create or replace view tm_checkbook_api_view_eu as
select ttc.bill_period || '-' || ttc.agent_name || '-' || ttc.bill_type checkbook_no,
         ttc.clearing_company_erpid clearing_company,
         cl.currency currency,
         lo.refer_id code,
         period.checkbook_end_user pur_audit_user,
         ttc.bill_period || ',' || ttc.bill_type cmments,
         period.insert_date create_date,
         period.id period_id,
         cl.erp_type erp_type,
         dbms_lob.substr(regexp_replace(rtrim(xmlagg(xmlparse(content cl.rate_item || '&' wellformed) order by cl.rate_item)
                                              .getclobval(),
                                              '&'),
                                        '([^&]+)(&\1)+',
                                        '\1')) || ',' || ttc.bill_period || ',' ||
         ttc.bill_type accessorial_code_gid,
         1 quantity,
         sum(nvl(cl.cost, 0)) cost,
         ttc.clearing_company_erpid || '-' || ttc.center_cost || '-' ||
         cl.accessorial_code || '-0-0-' || '0-0-0-0-0' charge_account,
         ttc.center_cost center_cost,
         ttc.budget_number budget_number,
         ttc.channel,
         null as tax_rate,
         '' INSERT_user,
         NULL INSERT_DATE,
         '' UPDATE_user,
         NULL update_DATE,
		     cl.accessorial_code as accessorial_code
    from tri_eu_bill_line cl
    left join tri_eu_bill ttc
      on ttc.id = cl.bill_id
    left join tri_md_party lo
      on ttc.agent_id = lo.id
    left join tri_eu_bill_period period
      on period.id = ttc.period_id
   group by ttc.bill_period,
            ttc.agent_name,
            lo.refer_id,
            period.checkbook_end_user,
            ttc.clearing_company,
            ttc.clearing_company_erpid,
            ttc.bill_type,
            cl.currency,
            cl.erp_type,
            period.insert_date,
            period.id,
            ttc.budget_number,
            cl.accessorial_code,
            ttc.center_cost,
            ttc.channel;

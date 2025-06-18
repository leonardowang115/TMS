CREATE VIEW tm_checkbook_api_view AS select       cl.checkbook_no checkbook_no,
                                                      ttc.clearing_company_erpid clearing_company,
                                                      cl.currency currency,
                                                      lo.refer_id code,
                                                      ttc.pur_audit_user pur_audit_user,
                                                      cl.checkbook_no || ','||cl.order_type cmments,
                                                      ttc.insert_date create_date,
                                                      cl.erp_type erp_type,
                                                      cl.rate_item accessorial_code_gid,
                                                      1  quantity,
                                                      sum(nvl(cl.cost,0)) + sum(nvl(cl.alter_cost,0)) cost,
                                                      ttc.clearing_company_erpid||'-'||cl.center_cost||'-'||cl.accessorial_code||'-0-0-'||nvl2(cl.internal_erpid,cl.internal_erpid,'0')||'-0-0-0-0' charge_account,
                                                      cl.center_cost center_cost,
                                                      cl.budget_number budget_number,
                                                      cl.channel,
                                                      cl.tax_rate,
                                                      '' INSERT_user,
                                                      NULL INSERT_DATE ,
                                                      '' UPDATE_user,
                                                      NULL update_DATE
                                         from tri_tm_checkbook_line cl
                                                  left join tri_md_party lo
                                                            on cl.carrier_id = lo.id
                                                  left join tri_tm_checkbook ttc
                                                            on ttc.id = cl.checkbook_id
                                         group by cl.checkbook_no,
                                                  lo.refer_id,
                                                  ttc.pur_audit_user,
                                                  ttc.clearing_company,
                                                  ttc.clearing_company_erpid,
                                                  cl.order_type,
                                                  cl.currency,
                                                  cl.erp_type,
                                                  ttc.insert_date,
                                                  cl.rate_item,
                                                  cl.budget_number,
                                                  cl.accessorial_code,
                                                  cl.center_cost,
                                                  cl.channel,
                                                  cl.tax_rate,
                                                  cl.internal_erpid



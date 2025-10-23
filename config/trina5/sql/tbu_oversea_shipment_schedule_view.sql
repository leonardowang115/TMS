create or replace view tbu_oversea_shipment_schedule_view as
select orr.bl_no, orr.equipment,
max(bs1.insert_user) as bs_insert_user,
to_char(max(bs1.insert_date), 'yymm') as bs_insert_month,
max(orr.sales_area) as sales_area,
max(bs1.clearing_company) as bs_ac_set,
max(orr.project_name) as project_name,
max(orr.project_size) as project_size,
max(orr.pi_no) as pi_no,
max(orr.sub_pi) as sub_pi,
max(orr.inco_term) as inco_term,
max(orr.port_of_dest_location_name) as port_of_dest_location_name,
max(ssa.est_containers) as est_containers,
(case when orr.equipment in ('AIR','LCL') then sum(orr.pallets) else count(1) end) as equipment_count,
(case when (max(orr.inco_term) = 'EXW') then '客户自提' when (max(orr.inco_term) like 'F%') then '自拖自报' else (case when max(bs2.quotation_form) is not null then max(bs2.quotation_form) else '物流招标' end) end) as quotation_form,
max(orr.shipowner) as shipowner,
max(bs1.carrier) as bs1_carrier,
max(bs2.carrier) as bs2_carrier,
max(bs3.carrier) as bs3_carrier,
sum(case when sc2.rate_item in ('海运费单价','操作费') and sc2.currency = 'RMB' then sc2.cost else 0 end) as oversea_cost_sum_rmb,
sum(case when sc2.rate_item in ('海运费单价','操作费') and sc2.currency = 'USD' then sc2.cost else 0 end) as oversea_cost_sum_usd,
sum(case when sc1.currency = 'RMB' then sc1.cost else 0 end) as sc1_cost_sum_rmb,
sum(case when sc1.currency = 'USD' then sc1.cost else 0 end) as sc1_cost_sum_usd,
sum(case when sc2.currency = 'RMB' then sc2.cost else 0 end) as sc2_cost_sum_rmb,
sum(case when sc2.currency = 'USD' then sc2.cost else 0 end) as sc2_cost_sum_usd,
sum(case when sc3.currency = 'RMB' then sc3.cost else 0 end) as sc3_cost_sum_rmb,
sum(case when sc3.currency = 'USD' then sc3.cost else 0 end) as sc3_cost_sum_usd,
max(orr.early_pickup_date) as early_pickup_date,
max(bs2.m_etd)-15 as schedule_update_date,
max(orr.port_of_source_location_name) as port_of_source_location_name,
max(ssa.requires_delivery) as requires_delivery,
(case when max(ob.status) = 'released' then '已放货' when max(ob.status) is null then null else '未放货' end) as release_status,
'-' as order_status,
max(loc.route) as route,
max(bs2.m_vsl_voy) as m_vsl_voy,
(case when max(ob.transit_port_id) is null then 'NO' else 'YES' end) as is_transit,
--max(orr.first_etd) as first_etd,
max(bs2.m_atd) as m_atd,
trunc(max(bs2.first_eta)) - trunc(max(bs2.m_atd)) + 1 as l_t,
max(orr.first_eta) as first_eta,
max(bs2.m_eta) as m_eta,
(case when (max(orr.inco_term) like 'F%' or max(orr.inco_term) like 'E%' or orr.equipment in ('LCL','AIR')) then '-' else max(ob.free_days) end) as free_days,
count(bs1.id) as bs_count,
sum(case when bs3.current_node = 'empty_committed' then 1 else 0 end) as empty_committed_count,
max(pod.sign_time) as pod_sign_time
  from tri_tm_order_release orr
  left join tri_tm_order_base ob
  on ob.order_base_no = orr.order_base_no
  left join tri_md_location loc
  on loc.id = orr.port_of_dest_location_id
  left join tri_tm_shipment bs1
  on bs1.order_release_id = orr.id
  and bs1.shipment_type in ('1','2')
  left join tri_tm_shipment bs2
  on bs2.order_release_id = orr.id
  and bs2.shipment_type in ('3','5','6','7')
  left join tri_tm_shipment bs3
  on bs3.order_release_id = orr.id
  and bs3.shipment_type = '4'
  left join tri_tm_lw_pod pod
  on pod.shipment_no = bs3.shipment_no
  left join tri_tm_srm_shipping_advice ssa
  on ssa.id = ob.shipping_advice_id
  left join tri_tm_shipment_cost sc1 on sc1.shipment_no = bs1.shipment_no
  left join tri_tm_shipment_cost sc2 on sc2.shipment_no = bs2.shipment_no
  left join tri_tm_shipment_cost sc3 on sc3.shipment_no = bs3.shipment_no
 where orr.order_type like '国际%'
   and orr.dispatch_status = 'OR_PLANNED'
   and orr.execute_bu = 'TBU'
 group by orr.bl_no, orr.equipment

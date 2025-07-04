create or replace view cmbu_finance_bs_report as
select bs.shipment_no,
       bs.business_type,
       bs.confirm_status,
       bs.shipment_type,
       bs.current_node,
       bs.pod_upload_time,
       se.audit_status,
       se.settlement_stage,
       bs.execute_bu,
       bs.bl_no,
       bs.pi_no,
       bs.booking_no,
       bs.channel,
       bs.total_sign_qty,
       bs.total_sign_power,
       tor.land_rate_time,
       tor.trailer_rate_time,
       tor.local_charge_rate_time,
       tor.ocean_rate_time,
       tor.ocean_dest_rate_time,
       (select LISTAGG(distinct lw.so, '/') WITHIN GROUP(ORDER BY lw.so)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no
         group by lw.shipment_no) as sos,
       se.erp_return_pos,
       se.checkbook_ids,
       bs.sales_area,
       bs.project_code,
       bs.project_name,
       ob.customer as customer_name,
       ob.terminal_customer,
       (case
         when se.cost_center is null then
          bs.cost_center
         else
          se.cost_center
       end) as cost_center,
       bs.total_mw,
       bs.quotation_form,
       bs.is_outgoing,
       bs.total_outbound_power,
       (case
         when se.total_actual_cost is null then
          bs.total_actual_cost
         else
          se.total_actual_cost
       end) as cost,
       bs.currency,
       bs.early_pickup_date,
       bs.local_atd,
       bs.local_ata,
       bs.customer_sign_time,
       bs.m_etd,
       bs.m_eta,
       bs.port_of_source_location_name,
       bs.port_of_dest_location_name,
       bs.route,
       bs.inco_term,
       bs.order_type,
       bs.shipment_name,
       bs.source_location_name,
       loc1.city as source_location_city,
       loc1.province as source_location_province,
       bs.dest_location_name,
       loc2.city as dest_location_city,
       loc2.province as dest_location_province,
       dest_province.zone as dest_zone,
       bs.equipment,
       (select sum(lw.gw)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no) as gw,
       bs.total_outbound_pallets,
       (select LISTAGG(distinct lw.part_no, '/') WITHIN GROUP(ORDER BY lw.part_no)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no
         group by lw.shipment_no) as part_nos,
       bs.total_outbound_qty,
       bs.clearing_company,
       party.full_name,
       bs.shipowner,
       bs.multimodal_transport,
       bs.insert_date as bs_insert_date,
       user1.user_xid insert_user,
       user1.common_name as insert_user_name,
       se.log_audit_date,
       user2.user_xid as log_audit_user,
       user2.common_name as log_audit_user_name
  from tri_tm_shipment bs
  left join tri_tm_settlement se
    on se.shipment_no = bs.shipment_no
  left join tri_tm_order_release tor
    on tor.id = bs.order_release_id
  left join tri_tm_order_base ob
    on ob.id = bs.order_base_id
  left join tri_md_party party
    on party.id = bs.carrier_id
  left join tri_md_location loc1
    on loc1.id = bs.source_location_id
  left join tri_md_location loc2
    on loc2.id = bs.dest_location_id
  left join tri_user user1
    on user1.user_gid = tor.insert_user
  left join tri_user user2
    on user2.user_gid = se.log_audit_user
  left join tri_md_location dest_province
    on dest_province.name = loc2.province
   and dest_province.type = 'division'
   and dest_province.division_type = 'province'
   and dest_province.country_code = 'CN'
 where bs.execute_bu in ('CMBU','MMBU')
 order by bs.insert_date desc;

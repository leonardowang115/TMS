create or replace view cmbu_finance_bs_report as
select bs.shipment_no,
       bs.confirm_status,
       bs.shipment_type,
       se.audit_status,
       se.settlement_stage,
       bs.execute_bu,
       bs.bl_no,
       bs.pi_no,
       bs.booking_no,
       (select LISTAGG(lw.so, '/') WITHIN GROUP(ORDER BY lw.so)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no
         group by lw.shipment_no) as sos,
       se.checkbook_mark,
       se.checkbook_ids,
       bs.sales_area,
       bs.project_code,
       bs.project_name,
       bs.customer_name,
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
       bs.source_location_city,
       bs.source_location_province,
       bs.dest_location_name,
       bs.dest_location_city,
       bs.dest_location_province,
       bs.equipment,
       (select sum(lw.gw)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no) as gw,
       bs.total_outbound_pallets,
       (select LISTAGG(lw.part_no, '/') WITHIN GROUP(ORDER BY lw.part_no)
          from tri_tm_shipment_loadbox lw
         where lw.shipment_no = bs.shipment_no
         group by lw.shipment_no) as part_nos,
       bs.total_outbound_qty,
       bs.clearing_company,
       party.full_name,
       bs.shipper,
       bs.multimodal_transport,
       bs.insert_date as bs_insert_date,
       tor.insert_user,
       se.log_audit_user,
       se.log_audit_date
  from tri_tm_shipment bs
  left join tri_tm_settlement se
    on se.shipment_no = bs.shipment_no
  left join tri_tm_order_release tor
  on tor.id = bs.order_release_id
  left join tri_tm_order_base ob
  on ob.id = bs.order_base_id
  left join tri_md_party party
    on party.id = bs.carrier_id
where bs.execute_bu = 'CMBU'
order by bs.insert_date desc

create or replace view tbu_schedule_view as
select orr.project_code,
       orr.project_name,
       orr.project_size,
       orr.order_no,
       (select LISTAGG(distinct orl.supplier, '+') WITHIN GROUP (ORDER BY orl.supplier) from tri_tm_order_release_line orl where orl.order_no = orr.order_no) as supplier,
       (select LISTAGG(distinct orl.initial_supplier, '+') WITHIN GROUP (ORDER BY orl.initial_supplier) from tri_tm_order_release_line orl where orl.order_no = orr.order_no) as initial_supplier,
       (select max(orldloc.description) from tri_tm_order_release_line orl left join tri_md_location orldloc on orldloc.id = orl.source_location_id where orl.order_no = orr.order_no) as sour_location,
       (select max(sbs.insert_user) from tri_tm_order_release_line orl left join tri_tm_srm_shipment sbs on sbs.sale_notices_id = orl.shipping_advice_id and sbs.box_code = orl.srm_box_no where orl.order_no = orr.order_no) as srm_inser_user,
       orr.pi_no,
       orr.inco_term,
       orr.port_of_source_location_name,
       orr.port_of_dest_location_name,
       (case
         when orr.inco_term like 'D%' then
          dloc.country
         else
          pdloc.country
       end) as country,
       orr.shipowner,
       ob.carrier,
       bs.actual_arrival_factory_time+1/3 as load_date,
       orr.equipment,
       (case when orr.equipment in ('AIR','LCL') then orr.pallets else 1 end) as equipment_count,
       orr.booking_no,
       orr.m_vsl_voy,
       orr.m_etd,
       orr.m_eta,
       orr.multimodal_transport,
       ob.insert_user as ob_insert_user,
       orr.sales_area,
       orr.insert_date
  from tri_tm_order_release orr
  left join tri_tm_shipment bs
  on bs.order_release_id = orr.id
  and bs.shipment_type = '2'
  left join tri_md_location pdloc
    on pdloc.id = orr.port_of_dest_location_id
  left join tri_md_location dloc
    on dloc.id = orr.dest_location_id
  left join tri_tm_order_base ob
    on orr.order_base_no = ob.order_base_no
 where orr.dispatch_status = 'OR_PLANNED'
   and orr.order_type like '国际%'
   and orr.execute_bu = 'TBU'
 order by orr.insert_date desc;

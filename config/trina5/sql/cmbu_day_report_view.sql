create or replace view cmbu_day_report_view as
select (case
         when bs.customer_name is not null then
          bs.customer_name
         else
          bs.dest_location_name
       end) as customer_name_label,
       bs.id as shipment_id,
       bs.shipment_no,
       bs.bl_no,
       bs.pi_no,
       bs.truck_no,
       bs.driver_name,
       bs.driver_tel,
       bs.carrier,
       bs.source_location_name,
       bs.dest_location_name,
       bs.early_pickup_date + 1 / 3 as early_pickup_date,
       bs.local_eta + 1 / 3 as local_eta,
       bs.pallets,
       bs.qty,
       bs.power as total_power,
       NVL2(bs.item_goods,
            bs.item_goods || '-' || bs.single_power,
            (select MAX(line.product_code || '-' || LINE.POWER)
               from tri_tm_shipment_line line
              where line.product_code <> 'DEFAULT'
                and line.shipment_id in
                    (select t.id
                       from tri_tm_shipment t
                      where t.bl_no = bs.bl_no
                        and t.equipment = bs.equipment))) as product_power,
       bs.equipment,
       rate.is_high_speed,
       bs.customer_sign_time + 1 / 3 as customer_sign_time,
       (case when bs.customer_sign_time is not null then '已签收' when bs.current_node = 'truck_departure' then '仓库已发货' else '仓库未发货' end) as current_node_label,
       event.report_location,
       event.report_remark,
       event.report_explain,
       event.report_time + 1 / 3 as report_time,
       (select LISTAGG(distinct ie.remark, '/') WITHIN GROUP(ORDER BY ie.remark)
          from tri_tm_ie_shipmentstatus ie
         where ie.sign_status = '异常签收'
           and ie.shipment_id = bs.id
         group by ie.shipment_id) as ie_remark,
       dest_loc.description,
       (case when userc.label is not null then userc.label else bs.insert_user end) as insert_user_label,
       bs.insert_date + 1 / 3 as insert_date,
       bs.order_type,
       bs.channel
  from tri_tm_shipment_event event
  left join tri_tm_shipment bs
    on bs.id = event.shipment_id
  left join tri_tm_basic_rate rate
    on rate.id = bs.land_rate_id
  left join tri_md_location dest_loc
    on dest_loc.id = bs.dest_location_id
  left join tri_choice userc
    on userc.value = bs.insert_user
   and userc.category = 'user_id'
 where event.current_code = 'report'
   and bs.execute_bu in ('CMBU', 'MMBU')
   and event.report_time is not null

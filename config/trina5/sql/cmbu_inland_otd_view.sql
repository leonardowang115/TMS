create or replace view cmbu_inland_otd_view as
select bs.id,bs.shipment_no,
       bs.bl_no,
       bs.customer_name,
       bs.dest_location_name,
       bs.truck_no,
       bs.equipment,
       bs.insert_date,
       bs.early_pickup_date,
       max(tsl.leave_time) as leave_time,
       bs.local_eta,
       bs.local_ata,
       max(ie.sign_time) as sign_time,
       bs.order_type,
       bs.channel,
       bs.sales_area,
       bs.area_sub_no,
       bs.carrier,
       bs.insert_user,
       user1.user_xid as insert_user_xid,
       user1.common_name as insert_user_name,
       (case when bs.local_eta is null or bs.early_pickup_date is null then null else TRUNC(to_date(to_char(bs.local_eta+1/3,'YYYY-MM-DD'), 'YYYY-MM-DD')-to_date(to_char(bs.early_pickup_date+1/3, 'YYYY-MM-DD'), 'YYYY-MM-DD')) end) as plan_day,
       (case when max(ie.sign_time) is null or max(tsl.leave_time) is null then null else TRUNC(to_date(to_char(max(ie.sign_time)+1/3,'YYYY-MM-DD'), 'YYYY-MM-DD')-to_date(to_char(max(tsl.leave_time)+1/3, 'YYYY-MM-DD'), 'YYYY-MM-DD')) end) as actual_day,
       (select LISTAGG(distinct ab.one_level_abnormal, '/') WITHIN GROUP(ORDER BY ab.one_level_abnormal)
          from tri_tm_abnormal_event ab
         where ab.shipment_id = bs.id
         group by ab.shipment_id) as one_level_abnormals,
       (select LISTAGG(distinct ab.abnormal_reason, '/') WITHIN GROUP(ORDER BY ab.abnormal_reason)
          from tri_tm_abnormal_event ab
         where ab.shipment_id = bs.id
         group by ab.shipment_id) as abnormal_reasons,
       (select LISTAGG(distinct abc.rate_item, '/') WITHIN GROUP(ORDER BY abc.rate_item)
          from tri_tm_abnormal_event_cost abc
          left join tri_tm_abnormal_event ab
          on ab.id = abc.abnormal_event_id
         where ab.shipment_id = bs.id
         group by ab.shipment_id) as rate_items
  from tri_tm_shipment bs
  left join tri_tm_shipment_loadbox tsl
    on tsl.shipment_no = bs.shipment_no
  left join tri_tm_lw_pod pod
    on pod.shipment_no = bs.shipment_no
  left join tri_tm_ie_shipmentstatus ie
    on ie.pod_no = pod.id
  left join tri_user user1
  on user1.user_gid = bs.insert_user
 where bs.truck_no is not null
   and bs.equipment <> '公水按托'
   and bs.equipment <> '配载'
   and bs.channel <> 'COMMON'
   and bs.execute_bu = 'CMBU'
   and bs.order_type = '国内组件'
 group by bs.id,bs.shipment_no,
          bs.bl_no,
          bs.customer_name,
          bs.dest_location_name,
          bs.truck_no,
          bs.equipment,
          bs.insert_date,
          bs.early_pickup_date,
          bs.local_eta,
          bs.local_ata,
          bs.order_type,
          bs.channel,
          bs.sales_area,
          bs.area_sub_no,
          bs.carrier,
          bs.insert_user,
          user1.user_xid,
          user1.common_name;

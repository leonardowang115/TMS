create or replace view cmbu_inland_otd_view as
select bs.shipment_no,
       bs.bl_no,
       bs.customer_name,
       bs.dest_location_name,
       bs.truck_no,
       bs.equipment,
       bs.insert_date,
       bs.early_pickup_date,
       max(tsl.leave_time) as leave_time,
       bs.local_eta,
       max(ie.sign_time) as sign_time,
       bs.order_type,
       bs.channel,
       bs.sales_area,
       bs.area_sub_no,
       bs.carrier,
       bs.insert_user,
       (case when bs.local_eta is null or bs.early_pickup_date is null then null else TRUNC(to_date(to_char(bs.local_eta,'YYYY-MM-DD'), 'YYYY-MM-DD')-to_date(to_char(bs.early_pickup_date, 'YYYY-MM-DD'), 'YYYY-MM-DD')) end) as plan_day,
       (case when max(ie.sign_time) is null or max(tsl.leave_time) is null then null else TRUNC(to_date(to_char(max(ie.sign_time),'YYYY-MM-DD'), 'YYYY-MM-DD')-to_date(to_char(max(tsl.leave_time), 'YYYY-MM-DD'), 'YYYY-MM-DD')) end) as actual_day
  from tri_tm_shipment bs
  left join tri_tm_shipment_loadbox tsl
    on tsl.shipment_no = bs.shipment_no
  left join tri_tm_lw_pod pod
    on pod.shipment_no = bs.shipment_no
  left join tri_tm_ie_shipmentstatus ie
    on ie.pod_no = pod.id
 where bs.truck_no is not null
   and bs.equipment <> '公水按托'
   and bs.channel <> 'COMMON'
   and bs.execute_bu = 'CMBU'
   and bs.order_type = '国内组件'
 group by bs.shipment_no,
          bs.bl_no,
          bs.customer_name,
          bs.dest_location_name,
          bs.truck_no,
          bs.equipment,
          bs.insert_date,
          bs.early_pickup_date,
          bs.local_eta,
          bs.order_type,
          bs.channel,
          bs.sales_area,
          bs.area_sub_no,
          bs.carrier,
          bs.insert_user;

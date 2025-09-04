create or replace view cmbu_day_load_view as
select to_char(sysdate, 'yy') || '年' || to_char(sysdate, 'mm') || '月' ||
       to_char(sysdate, 'dd') || '日' as today,
       bs.bl_no,
       max(bs.customer_name) as max_customer_name,
       bs.carrier_id,
       bs.carrier,
       max(bs.source_location_name) as max_source_location_name,
       max(bs.dest_location_name) as max_dest_location_name,
       bs.equipment,
       max(bs.shipment_name) as max_shipment_name,
       count(1) as bs_count,
       sum(bs.power) as bs_power,
       (select sum(bs1.power)||'-'||count(1) from tri_tm_shipment bs1 where to_char(bs1.early_pickup_date+1/3, 'yymmdd') = to_char(bs.early_pickup_date+1/3, 'yymmdd') and bs1.truck_no is null and bs1.bl_no = bs.bl_no and bs1.equipment = bs.equipment) as bs_no_truck,
       (select sum(bs1.power)||'-'||count(1) from tri_tm_shipment bs1 where to_char(bs1.early_pickup_date+1/3, 'yymmdd') = to_char(bs.early_pickup_date+1/3, 'yymmdd') and exists(select 1 from tri_tm_shipment_loadbox sl where sl.shipment_no = bs1.shipment_no) and bs1.bl_no = bs.bl_no and bs1.equipment = bs.equipment) as bs_load,
       max(bs.insert_user) as max_insert_user

  from tri_tm_shipment bs
 where to_char(bs.early_pickup_date+1/3, 'yymmdd') = to_char(sysdate, 'yymmdd')
   and bs.order_type = '国内组件'
   and bs.execute_bu = 'CMBU'
group by to_char(bs.early_pickup_date+1/3, 'yymmdd'),
      bs.bl_no,
      bs.equipment,
      bs.carrier_id,
      bs.carrier;

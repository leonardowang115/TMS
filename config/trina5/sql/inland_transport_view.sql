create or replace view inland_transport_view as
select LISTAGG(distinct abe.one_level_abnormal, '/') as one_level_abnormals,
       LISTAGG(distinct abec.rate_item, '/') as ab_rate_items,
       to_date(TO_CHAR(bs.insert_date + 1 / 3, 'YYYY-MM-dd'), 'YYYY-MM-dd') AS day_year,
       bs.bl_no,
       bs.pi_no,
       NVL2(bs.item_goods,
            bs.item_goods || '-' || bs.single_power,
            (select MAX(line.product_code || '-' || LINE.POWER)
               from tri_tm_shipment_line line
              where line.product_code <> 'DEFAULT'
                and line.shipment_no in
                    (select t.shipment_no
                       from tri_tm_shipment t
                      where t.bl_no = bs.bl_no
                        and t.equipment = bs.equipment))) as product_power,
       bs.channel,
       bs.sales_area,
       bs.saler,
       sour_loc.city as sour_city,
       sour_loc.name as sour_name,
       dest_loc.name as dest_name,
       dest_loc.description as dest_description,
       dest_loc.province as dest_province_name,
       dest_loc.city as dest_city,
       dest_province.zone as dest_zone,
       bs.carrier,
       bs.quotation_form,
       max(rate_line.price) as line_price,
       bs.equipment,
       count(1) as countt,
       sum(bs.pallets) as pallets,
       sum(bs.qty) as qty,
       sum(bs.power) as power,
       sum((case
             when se.total_actual_cost is not null then
              se.total_actual_cost
             else
              bs.total_actual_cost
           end)) as total_actual_cost,
       tor.insert_user,
       bs.land_rate_label,
       bs.cost_center,
       bs.customer_name,
       sour_loc.province as sour_province,
       bs.order_type,
       bs.business_type,
       sum(bs.total_outbound_pallets) as total_outbound_pallets,
       sum(bs.total_outbound_qty) as total_outbound_qty,
       sum(bs.total_outbound_power) as total_outbound_power,
       sum(bs.total_sign_qty) as total_sign_qty,
       sum(bs.total_sign_power) as total_sign_power,
       bs.area_sub_no
  from tri_tm_shipment bs
  left join tri_tm_abnormal_event abe
    on abe.shipment_id = bs.id
  left join tri_tm_abnormal_event_cost abec
    on abec.abnormal_event_id = abe.id
  left join tri_tm_settlement se
    on se.id = bs.id
  left join tri_tm_order_release tor
    on tor.id = bs.order_release_id
  left join tri_md_location sour_loc
    on sour_loc.id = bs.source_location_id
  left join tri_md_location dest_loc
    on dest_loc.id = bs.dest_location_id
  left join tri_md_location dest_province
    on dest_province.name = dest_loc.province
   and dest_province.type = 'division'
   and dest_province.division_type = 'province'
   and dest_province.country_code = 'CN'
  left join tri_tm_basic_line_rate rate_line
    on rate_line.basic_rate_id = bs.land_rate_id
   and rate_line.equipment = bs.equipment
   where bs.order_type like '国内%'
   and bs.execute_bu in ('CMBU','MMBU')
 group by TO_CHAR(bs.insert_date + 1 / 3, 'YYYY-MM-dd'),
          bs.bl_no,
          bs.pi_no,
          bs.channel,
          bs.sales_area,
          bs.saler,
          sour_loc.city,
          sour_loc.name,
          dest_loc.name,
          dest_loc.description,
          dest_loc.province,
          dest_loc.city,
          dest_province.zone,
          bs.carrier,
          bs.quotation_form,
          bs.equipment,
          tor.insert_user,
          bs.land_rate_label,
          bs.cost_center,
          bs.customer_name,
          sour_loc.province,
          bs.order_type,
          bs.business_type,
          bs.item_goods,
          bs.single_power,
          bs.area_sub_no;

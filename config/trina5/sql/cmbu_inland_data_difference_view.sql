create or replace view cmbu_inland_data_difference_view as
select bs.insert_date,
       bs.channel,
       bs.shipment_no,
       bs.bl_no,
       bs.is_outgoing,
       bs.insert_user,
       BS.item_goods,
       NVL(max(SHL.PRODUCT_CODE),
           BS.item_goods) AS packaged_item,
       nvl(bs.pallets, 0) as pallets,
       nvl(bs.qty, 0) as qty,
       nvl(bs.power, 0) as power,
       nvl(bs.total_outbound_pallets, 0) as total_outbound_pallets,
       nvl(bs.total_outbound_qty, 0) as total_outbound_qty,
       nvl(bs.total_outbound_power, 0) as total_outbound_power,
       nvl(bs.total_sign_qty, 0) as total_sign_qty,
       nvl(bs.total_sign_power, 0) as total_sign_power
  from tri_tm_shipment bs
  LEFT JOIN TRI_TM_SHIPMENT_LINE SHL
    ON BS.ID = SHL.SHIPMENT_ID
   and SHL.SCP_DELETED <> 'Y'
 where (nvl(bs.pallets, 0) <> nvl(bs.total_outbound_pallets, 0) or
       nvl(bs.qty, 0) <> nvl(bs.total_outbound_qty, 0) or
       nvl(bs.qty, 0) <> nvl(bs.total_sign_qty, 0) or
       nvl(bs.total_outbound_qty, 0) <> nvl(bs.total_sign_qty, 0) or
       nvl(bs.power, 0) <> nvl(bs.total_outbound_power, 0) or
       nvl(bs.power, 0) <> nvl(bs.total_sign_power, 0) or
       nvl(to_number(bs.total_outbound_power), 0) <> nvl(to_number(bs.total_sign_power), 0))
   and bs.order_type like '国内%'
   and bs.business_type <> 'RMA业务'
   and bs.channel <> 'COMMON'
   and bs.execute_bu = 'CMBU'
 group by bs.insert_date,
          bs.channel,
          bs.shipment_no,
          bs.bl_no,
          bs.is_outgoing,
          bs.insert_user,
          BS.item_goods,
          bs.pallets,
          bs.qty,
          bs.power,
          bs.total_outbound_pallets,
          bs.total_outbound_qty,
          bs.total_outbound_power,
          bs.total_sign_qty,
          bs.total_sign_power
 order by bs.insert_date desc;

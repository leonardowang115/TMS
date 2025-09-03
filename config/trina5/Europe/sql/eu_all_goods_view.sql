create or replace view eu_all_goods_view as
select
  ispl.id as ID,
  bs.bl_no as BL,
  bs.booking_no as BookingNO,
  bs.container_no as ContainerNo,
  ispl.lot_no as lotNo,
  ispl.product as productType,
  ispl.power as PowerClass,
  bslb.pkgs as Pallets,
  ispl.qty as Quantity,
  (ispl.qty*ispl.power) as VolumeWatt,
  io.channel as Channel,
  '' as AgentInChargeBL,
  io.original_eta as OriginalETA,
  io.eta as LastestETA,
  '' as UnlaodingDate,
  ibs.expected_delivery_date as WarehouseETA,
  ibs.actual_delivery_date as ActualInboundDate,
  ibs.expected_inbound_wh_code as ExpectedLocation,
  ibs.actual_inbound_wh_code as ActualLocation,
  ibs.agent_name as Agent,
  bs.inco_term as IncoTerm,
  iol.so_no as SO,
  iol.customer_pi_no as CustomerPI,
  io.customer_name as customerName,
  io.owner as TrinaHQoperator,
  '' as HIHoperator,
  ibs.dest_location_country as CountryOfDestination,
  io.agent_sys_date as ReleaseDate,
  (case when ibs.actual_delivery_date is not null then 'Arrival' else 'On the way' end) as GoodsStatus,
  ibs.expected_loading_date as ExpectedLoadingDate,
  ibs.expected_delivery_date as ExpectedDeliveryDate,
  ibs.actual_loading_date as ActualLoadingDate,
  ibs.actual_delivery_date as ActualDeliveryDate,
  ibs.agent_remark as RemarksOfAgent,
  '' as CMRstatus,
  io.lane_type as laneType,
  io.insert_date,
  'Y' AS exist_shipment
  from tri_in_shipment_line ispl
  left join tri_tm_shipment_loadbox bslb
    on ispl.lot_no = bslb.lot_no
    and bslb.bill_type = 'OTM'
  left join tri_tm_shipment bs
    on bs.shipment_no = bslb.shipment_no
  left join tri_in_shipment ibs
    on ispl.shipment_no = ibs.shipment_no
  left join tri_in_order io
    on ispl.order_no = io.order_no
left join tri_in_order_line iol
on ispl.order_line_no = iol.order_line_no

UNION ALL

select
  iol.id as ID,
  bs.bl_no as BL,
  bs.booking_no as BookingNO,
  bs.container_no as ContainerNo,
  iol.lot_no as lotNo,
  iol.product as productType,
  iol.power as PowerClass,
  bslb.pkgs as Pallets,
  iol.qty as Quantity,
  (iol.qty*iol.power) as VolumeWatt,
  io.channel as Channel,
  '' as AgentInChargeBL,
  io.original_eta as OriginalETA,
  io.eta as LastestETA,
  '' as UnlaodingDate,
  null as WarehouseETA,
  null as ActualInboundDate,
  '' as ExpectedLocation,
  '' as ActualLocation,
  io.agent_name as Agent,
  bs.inco_term as IncoTerm,
  iol.so_no as SO,
  iol.customer_pi_no as CustomerPI,
  io.customer_name as customerName,
  io.owner as TrinaHQoperator,
  '' as HIHoperator,
  '' as CountryOfDestination,
  io.agent_sys_date as ReleaseDate,
  (case when io.lane_type = 'Inbound' then 'On the way' else 'Released' end) as GoodsStatus,
  null as ExpectedLoadingDate,
  null as ExpectedDeliveryDate,
  null as ActualLoadingDate,
  null as ActualDeliveryDate,
  '' as RemarksOfAgent,
  '' as CMRstatus,
  io.lane_type as laneType,
  io.insert_date,
  'N' AS exist_shipment
  from tri_in_order_line iol
  left join tri_tm_shipment_loadbox bslb
    on iol.lot_no = bslb.lot_no
    and bslb.bill_type = 'OTM'
  left join tri_tm_shipment bs
    on bs.shipment_no = bslb.shipment_no
  left join tri_in_order io
    on iol.order_no = io.order_no
where io.status in ('New','Released');


-- select
--   iol.id as ID,
--   bs.bl_no as BL,
--   bs.booking_no as BookingNO,
--   bs.container_no as ContainerNo,
--   iol.lot_no as lotNo,
--   iol.product as productType,
--   iol.power as PowerClass,
--   bsl.pallets as Pallets,
--   iol.qty as Quantity,
--   (iol.qty*iol.power) as VolumeWatt,
--   io.channel as Channel,
--   io2.agent_name as AgentInChargeBL,
--   io.original_eta as OriginalETA,
--   io.eta as LastestETA,
--   '' as UnlaodingDate,
--   null as WarehouseETA,
--   null as ActualInboundDate,
--   '' as ExpectedLocation,
--   '' as ActualLocation,
--   io.agent_name as Agent,
--   bs.inco_term as IncoTerm,
--   iol.so_no as SO,
--   bsl.so as innerSo,
--   iol.customer_pi_no as CustomerPI,
--   io.customer_name as customerName,
--   io.owner as TrinaHQoperator,
--   '' as HIHoperator,
--   '' as CountryOfDestination,
--   io.agent_sys_date as ReleaseDate,
--   (case when io.lane_type = 'Inbound' then 'On the way' else 'Released' end) as GoodsStatus,
--   null as ExpectedLoadingDate,
--   null as ExpectedDeliveryDate,
--   null as ActualLoadingDate,
--   null as ActualDeliveryDate,
--   '' as RemarksOfAgent,
--   '' as CMRstatus,
--   io.lane_type as laneType,
--   io.insert_date,
--   'N' AS exist_shipment
--   from tri_in_order_line iol
--   left join tri_tm_shipment_line bsl
--   on bsl.lot_no = iol.lot_no
--   left join tri_tm_shipment bs
--     on bs.shipment_no = bsl.shipment_no
--   left join tri_in_order io
--     on iol.order_no = io.order_no
--   left join tri_in_order_line iol2
--   on iol2.lot_no = iol.lot_no
--   left join tri_in_order io2
--   on iol2.order_id = io2.id
-- where io.lane_type = 'Inbound'
-- and io2.lane_type = 'Outbound'
-- and bs.shipment_type in (3,5,6,7)

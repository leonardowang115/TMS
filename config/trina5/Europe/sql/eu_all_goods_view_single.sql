create or replace view eu_all_goods_view_single as
select iol.id as ID,
       io2.rdd as rdd,
       ob.destination_port_free_date as destination_port_free_date,
       ob.destination_port_free_date2 as destination_port_free_date2,
       '' as destination_port_free_date3,
       bs.dest_location_name as port_of_dest_location_name,
       bs.bl_no as BL,
       bs.booking_no as BookingNO,
       iol.container_no as ContainerNo,
       iol.lot_no as lotNo,
       iol.product as productType,
       iol.power as PowerClass,
       iol.pallets as Pallets,
       iol.qty as Quantity,
       (iol.qty * iol.power) as VolumeWatt,
       iol2.power as OutboundPowerClass,
       iol2.pallets as OutboundPallets,
       iol2.qty as OutboundQuantity,
       (iol2.qty * iol2.power) as OutboundVolumeWatt,
       io.channel as Channel,
       io2.agent_name as AgentInChargeBL,
       io.original_eta as OriginalETA,
       io.eta as LastestETA,
       ibs.actual_discharge_date as UnlaodingDate,
       ibs.expected_delivery_date as WarehouseETA,
       ibs.actual_delivery_date as ActualInboundDate,
       ibs.expected_inbound_wh_code as ExpectedLocation,
       ibs.actual_inbound_wh_code as ActualLocation,
       io.agent_name as Agent,
       io.inco_term as HqIncoTerm,
       io2.inco_term as IncoTerm,
       iol2.so_no as SO,
       iol.inter_company_po as interCompanyPo,
       iol2.customer_pi_no as CustomerPI,
       io2.customer_name as customerName,
       io2.owner as TrinaHQoperator,
       '' as HIHoperator,
       '' as CountryOfDestination,
       io2.agent_sys_date as ReleaseDate,
       (case
         when io.lane_type in ('direct', 'Inbound') and ibs.actual_delivery_date is null then
          'On the way'
         else
          'Arrival'
       end) as inboundGoodsStatus,
       (case
         when io2.lane_type = 'Outbound' and (podl.id is null or podl.pod_status = 'unuploaded') then
          'Released'
          when podl.pod_status not in ('unuploaded','synchronized') then
            'Delivered'
          when podl.pod_status = 'synchronized' then
            'Closed'
         else
          'Unreleased'
       end) as outboundGoodsStatus,
       null as ExpectedLoadingDate,
       null as ExpectedDeliveryDate,
       null as ActualLoadingDate,
       null as ActualDeliveryDate,
       io2.comments as RemarksOfAgent,
       '' as CMRstatus,
       (case when io.lane_type = 'direct' then 'direct delivery' else 'Stock replenishment' end) as laneType,
       iol.insert_date,
       (case when io2.status in ('Loading', 'Loaded') then 'Y' else 'N' end) AS exist_shipment
  from tri_in_order_line iol
  left join tri_in_order io
    on iol.order_no = io.order_no
  left join (select ioll.*
               from tri_in_order_line ioll
              where ioll.order_no in
                    (select order_no
                       from tri_in_order
                      where lane_type = 'Outbound')) iol2
    on iol2.lot_no = iol.lot_no
  left join tri_in_order io2
    on io2.order_no = iol2.order_no
  left join tri_in_shipment_line ispl
    on ispl.order_line_no = iol.order_line_no
  left join tri_in_shipment ibs
    on ispl.shipment_no = ibs.shipment_no
  left join tri_tm_shipment bs
    on bs.shipment_no = io.cn_shipment_no
  left join tri_tm_order_base ob
  on bs.order_base_no = ob.order_base_no
  left join tri_tm_lw_pod_lotline podl
  on podl.lot_no = iol.lot_no
  and podl.zone = 'EU'
  and podl.pod_status <> 'closed'
 where io.lane_type in ('direct', 'Inbound')
 and iol.product <> 'MRH05104'
 and iol.product not like '7A%';

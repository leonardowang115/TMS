create or replace view cmbu_fin_settlement_view as
select bs.id,
       bs.shipment_no,
       bs.bl_no,
       bs.item_goods,
       bs.early_pickup_date+1/3 as early_pickup_date,
       c1.label as shipment_type_label,
       c2.label as audit_status_label,
       c3.label as settlement_stage_label,
       (case
         when secs.clearing_company is not null then
          secs.clearing_company
         else
          se.clearing_company
       end) as clearing_company_label,
       (case
         when secs.cost_center is not null then
          secs.cost_center
         else
          se.cost_center
       end) as cost_center_label,
       se.channel,
       se.sales_area,
       (case
         when secs.budget_number is not null then
          secs.budget_number
         else
          se.budget_number
       end) as budget_number_label,
       se.source_location_name,
       se.dest_location_name,
       se.total_actual_cost,
       se.currency as currency_head,
       sum(secs.cost) as total_cost,
       (case when count(secs.id) > 0 then sum(case
             when secs.cost_classification = 'basic' then
              secs.cost
             else
              0
           end) else sum(case
             when sec.cost_classification = 'basic' then
              sec.cost
             else
              0
           end) end) as total_base_cost1,
       (case when count(secs.id) > 0 then sum(case
             when secs.cost_classification = 'addition' then
              secs.cost
             else
              0
           end) else sum(case
             when sec.cost_classification = 'addition' then
              sec.cost
             else
              0
           end) end) as total_extra_cost1,
       (case when count(secs.id) > 0 then sum(case
             when secs.cost_classification = 'difference' then
              secs.cost
             else
              0
           end) else sum(case
             when sec.cost_classification = 'difference' then
              sec.cost
             else
              0
           end) end) as total_adjustment_cost1,
       (case when count(secs.id) > 0 then sum(case
             when secs.cost_classification = 'exception' then
              secs.cost
             else
              0
           end) else sum(case
             when sec.cost_classification = 'exception' then
              sec.cost
             else
              0
           end) end) as total_abnormal_cost1,
      /* se.total_base_cost,
       sum(case
             when secs.cost_classification = 'basic' then
              secs.cost
             else
              0
           end) as total_base_cost1,
       se.total_extra_cost,
       sum(case
             when secs.cost_classification = 'addition' then
              secs.cost
             else
              0
           end) as total_extra_cost1,
       se.total_adjustment_cost,
       sum(case
             when secs.cost_classification = 'difference' then
              secs.cost
             else
              0
           end) as total_adjustment_cost1,
       se.total_abnormal_cost,
       sum(case
             when secs.cost_classification = 'exception' then
              secs.cost
             else
              0
           end) as total_abnormal_cost1,*/
       (case
         when secs.currency is not null then
          secs.currency
         else
          sec.currency
       end) as currency_label,
       bs.total_outbound_power,
       bs.power,
       se.inco_term,
       se.pi_no,
       se.eflow,
       se.order_type,
       se.business_type,
       c4.label as multimodal_transport_label,
       se.pur_audit_date,
       user1.common_name as insert_user_label,
       user2.common_name as log_audit_user_label,
       se.approval_opinion,
       se.order_no,
       (case
         when party.full_name is not null then
          party.full_name
         else
          party.name
       end) as carrier_full_name,
       se.equipment,
       c5.label as transport_mode_label,
       c6.label as current_node_label,
       bs.customer_sign_time,
       bs.pod_upload_time
  from tri_tm_settlement se
  left join tri_tm_shipment bs
    on bs.shipment_no = se.shipment_no
  left join tri_tm_settlement_cost sec
    on sec.settlement_id = se.id
  left join tri_tm_settlement_cost_share secs
    on secs.settlement_cost_id = sec.id
  left join tri_choice c1
    on c1.value = bs.shipment_type
   and c1.category = 'lane_type'
  left join tri_choice c2
    on c2.value = se.audit_status
   and c2.category = 'audit_status'
  left join tri_choice c3
    on c3.value = se.settlement_stage
   and c3.category = 'settlement_stage'
  left join tri_choice c4
    on c4.value = bs.multimodal_transport
   and c4.category = 'settlement_stage'
  left join tri_user user1
    on user1.user_gid = se.insert_user
  left join tri_user user2
    on user2.user_gid = se.log_audit_user
  left join tri_md_party party
    on party.id = se.carrier_id
  left join tri_choice c5
    on c5.value = bs.multimodal_transport
   and c5.category = 'multimodal_transport'
  left join tri_choice c6
    on c6.value = bs.current_node
   and c6.category = 'ship_event_code'
 group by bs.id,
          bs.shipment_no,
          bs.bl_no,
          bs.item_goods,
          bs.early_pickup_date,
          c1.label,
          c2.label,
          c3.label,
          (case
            when secs.clearing_company is not null then
             secs.clearing_company
            else
             se.clearing_company
          end),
          (case
            when secs.cost_center is not null then
             secs.cost_center
            else
             se.cost_center
          end),
          se.channel,
          se.sales_area,
          (case
            when secs.budget_number is not null then
             secs.budget_number
            else
             se.budget_number
          end),
          se.source_location_name,
          se.dest_location_name,
          se.total_actual_cost,
          se.currency,
          se.total_base_cost,
          se.total_extra_cost,
          se.total_adjustment_cost,
          se.total_abnormal_cost,
          secs.currency,
          sec.currency,
          bs.total_outbound_power,
          bs.power,
          se.inco_term,
          se.pi_no,
          se.eflow,
          se.order_type,
          se.business_type,
          c4.label,
          se.pur_audit_date,
          user1.common_name,
          user2.common_name,
          se.approval_opinion,
          se.order_no,
          (case
            when party.full_name is not null then
             party.full_name
            else
             party.name
          end),
          se.equipment,
          c5.label,
          c6.label,
          bs.customer_sign_time,
          bs.pod_upload_time

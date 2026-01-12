CREATE VIEW TBU_EMPTY_RETURNED_STATUS_VIEW as
SELECT
    t.sales_area sales_area,
    t.customer_name customer_name,
    t.PROJECT_CODE PROJECT_CODE,
    t.project_name project_name,
    t.INCO_TERM INCO_TERM,
    t.sub_pi sub_pi,
    t.PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,
    t.PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,
    t.route route,
    t.EQUIPMENT EQUIPMENT,
    t.qty qty,
    t.bl_no,
    t.carrier carrier,
    t.srm_box_no,
    t.container_no,
    t.SEAL_NO ,
    t.first_etd,
    -- 格式化 ETD
    t.m_atd,
    -- 格式化 ATD
    t.first_eta,
    -- 格式化 First ETA
    t.m_eta,
    -- 格式化 ETA
    t.free_days destination_port_free_date,
    t.destination_pickup_time AS destination_pickup_time,
    --提重箱时间
    t.back_empty_box_time AS empty_container_finish_time,
    --提空箱时间
    t.shipment_no shipment_no,
    -- 计算天数差（忽略时间部分，只算日期差）
    ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS days_port_day_difference,
    -- 根据天数差标记颜色
    CASE
        WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 5 THEN '黄色'
        WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 THEN '红色'
        END AS days_port_color_indicator,
    ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS empty_container_day_difference,
    CASE
        WHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 5 THEN '黄色'
        WHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 THEN '红色'
        END AS empty_container_color_indicator,
    ttob.exception_remark,
    tc.label AS logistics_operator,
    t.INSERT_DATE
FROM
    tri_tm_shipment t
        JOIN TRI_TM_ORDER_BASE ttob
             ON
                 t.ORDER_BASE_NO = ttob.ORDER_BASE_NO
        LEFT JOIN TRI_CHOICE tc ON ttob.INSERT_USER=tc.VALUE AND tc.CATEGORY ='user_id'
WHERE
    t.m_eta IS NOT NULL
  AND t.EXECUTE_BU = 'TBU'
  AND t.SHIPMENT_TYPE IN ('3', '6', '7')
  AND t.CURRENT_NODE IN ('out_gate', 'vessel_arrival','customs_clearance')


UNION all
SELECT
    t.sales_area sales_area,
    t.customer_name customer_name,
    t.PROJECT_CODE PROJECT_CODE,
    t.project_name project_name,
    t.INCO_TERM INCO_TERM,
    t.sub_pi sub_pi,
    t.PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,
    t.PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,
    t.route route,
    t.EQUIPMENT EQUIPMENT,
    t.qty qty,
    t.bl_no,
    t.carrier carrier,
    t.srm_box_no,
    t.container_no,
    t.SEAL_NO ,
    t.first_etd,
    t.m_atd,
    t.first_eta,
    t.m_eta,
    t.free_days destination_port_free_date,
    t.destination_pickup_time AS destination_pickup_time,
    t.back_empty_box_time AS empty_container_finish_time,
    t.shipment_no shipment_no,
    ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS days_port_day_difference,
    -- 根据天数差标记颜色
    CASE
        WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 14 THEN '黄色'
        WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 21 THEN '红色'
        END AS days_port_color_indicator,
    ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS empty_container_day_difference,
    CASE
        WHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 14 THEN '黄色'
        WHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 21 THEN '红色'
        END AS empty_container_color_indicator,
    ttob.exception_remark,
    tc.label AS logistics_operator,
    t.INSERT_DATE
FROM
    tri_tm_shipment t
        JOIN TRI_TM_ORDER_BASE ttob ON t.ORDER_BASE_NO =ttob.ORDER_BASE_NO
        LEFT JOIN TRI_CHOICE tc ON ttob.INSERT_USER=tc.VALUE AND tc.CATEGORY ='user_id'
WHERE
    t.back_empty_box_time IS NOT NULL
  AND t.m_eta IS NOT NULL
  AND t.EXECUTE_BU = 'TBU'
  AND t.SHIPMENT_TYPE IN ('3', '6', '7')
  AND t.CURRENT_NODE IN ('empty_committed', 'out_gate')
  AND ABS(TRUNC(t.back_empty_box_time) - TRUNC(t.m_eta)) > 0

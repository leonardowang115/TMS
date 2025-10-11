CREATE OR REPLACE VIEW CMBU_INLAND_OTD_VIEW AS
SELECT
    bs.id, bs.shipment_no, bs.bl_no,
    bs.customer_name, bs.dest_location_name,
    bs.truck_no, bs.equipment, bs.insert_date,
    bs.early_pickup_date,
    MAX(tsl.leave_time) AS leave_time,
    bs.local_eta, bs.local_ata,
    MAX(ie.sign_time) AS sign_time,
    bs.order_type, bs.channel, bs.sales_area,
    bs.area_sub_no, bs.carrier,
    bs.insert_user,
    user1.user_xid AS insert_user_xid,
    user1.common_name AS insert_user_name,
    -- 日期计算修正
    CASE
        WHEN bs.local_eta IS NULL OR bs.early_pickup_date IS NULL THEN NULL
        ELSE TRUNC(EXTRACT(DAY FROM (bs.local_eta - bs.early_pickup_date)))
        END AS plan_day,
    CASE
        WHEN MAX(ie.sign_time) IS NULL OR MAX(tsl.leave_time) IS NULL THEN NULL
        ELSE TRUNC(EXTRACT(DAY FROM (MAX(ie.sign_time) - MAX(tsl.leave_time))))
        END AS actual_day,
    abn.one_level_abnormals,
    --abn.abnormal_reasons,
    abc.rate_items
FROM
    tri_tm_shipment bs
        LEFT JOIN tri_tm_shipment_loadbox tsl
                  ON tsl.shipment_no = bs.shipment_no
        LEFT JOIN tri_tm_lw_pod pod
                  ON pod.shipment_no = bs.shipment_no
        LEFT JOIN tri_tm_ie_shipmentstatus ie
                  ON ie.pod_no = pod.id
        LEFT JOIN tri_user user1
                  ON user1.user_gid = bs.insert_user
-- 预先聚合异常信息
        LEFT JOIN (
        SELECT
            shipment_id,
            LISTAGG(one_level_abnormal, '/') WITHIN GROUP (ORDER BY one_level_abnormal) AS one_level_abnormals/*,
        LISTAGG(abnormal_reason, '/') WITHIN GROUP (ORDER BY abnormal_reason) AS abnormal_reasons*/
        FROM (
            SELECT DISTINCT
            shipment_id,
            one_level_abnormal/*,
            abnormal_reason*/
            FROM
            tri_tm_abnormal_event
            )
        GROUP BY
            shipment_id
    ) abn ON abn.shipment_id = bs.id
-- 预先聚合费用信息（修正关联逻辑）
        LEFT JOIN (
        SELECT
            ab_shipment_id,  -- 使用别名避免混淆
            LISTAGG(rate_item, '/') WITHIN GROUP (ORDER BY rate_item) AS rate_items
        FROM (
            SELECT DISTINCT
            ab.shipment_id AS ab_shipment_id,  -- 正确关联shipment_id
            abc.rate_item
            FROM
            tri_tm_abnormal_event_cost abc
            INNER JOIN tri_tm_abnormal_event ab  -- 通过event_id关联
            ON ab.id = abc.abnormal_event_id
            )
        GROUP BY
            ab_shipment_id  -- 使用别名
    ) abc ON abc.ab_shipment_id = bs.id  -- 使用别名
WHERE
    bs.truck_no IS NOT NULL
  AND bs.equipment <> '公水按托'
  AND bs.equipment <> '配载'
  AND bs.channel <> 'COMMON'
  AND bs.execute_bu = 'CMBU'
  AND bs.order_type = '国内组件'
GROUP BY
    bs.id, bs.shipment_no, bs.bl_no,
    bs.customer_name, bs.dest_location_name,
    bs.truck_no, bs.equipment, bs.insert_date,
    bs.early_pickup_date, bs.local_eta, bs.local_ata,
    bs.order_type, bs.channel, bs.sales_area,
    bs.area_sub_no, bs.carrier, bs.insert_user,
    user1.user_xid, user1.common_name,
    abn.one_level_abnormals, /*abn.abnormal_reasons,*/ abc.rate_items;

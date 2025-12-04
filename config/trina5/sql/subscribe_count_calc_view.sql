CREATE OR REPLACE VIEW SUBSCRIBE_COUNT_CALC_VIEW (total_count, execute_bu, transport_mode) AS
WITH params AS (
    SELECT
        TO_DATE('2025-01-01', 'YYYY-MM-DD') AS start_date,  -- 默认起始时间
        TO_DATE('2099-12-31', 'YYYY-MM-DD') AS end_date    -- 默认结束时间
    FROM DUAL
)
SELECT count(1), EXECUTE_BU, '公路'
FROM TRI_TM_SHIPMENT tts, params
WHERE query_id IS NOT null
  AND tts.INSERT_DATE BETWEEN params.start_date AND params.end_date  -- 假设时间字段为CREATE_DATE
GROUP BY EXECUTE_BU

UNION ALL

SELECT count(1), EXECUTE_BU, '海运'
FROM TRI_TM_order_base tts, params
WHERE query_id IS NOT null
  AND tts.INSERT_DATE BETWEEN params.start_date AND params.end_date  -- 假设时间字段为CREATE_DATE
GROUP BY EXECUTE_BU;

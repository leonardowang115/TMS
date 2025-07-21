CREATE VIEW DOMESTIC_LARGE_TABLES_SF ("TMS_NAME", "START_CITY", "END_CITY", "SUPPLIER", "TMS_4M2", "TMS_6M8", "TMS_9M6", "TMS_13M", "TMS_17M5", "TMS_13M75", "START_DATE", "END_DATE", "STATUS", "TMS_ID", "INSERT_DATE", "UPDATE_DATE") AS
select rg.rate_mark tms_name,
       rg.source_location_city start_city,
       rg.dest_location_city end_city,
       rg.carrier supplier,
       rg."4M2_FLAT" tms_4m2,
       rg."6M8_FLAT" tms_6m8,
       rg."9M6_FLAT" tms_9m6,
       rg."13M_FLAT" tms_13m,
       rg."17M5_FLAT" tms_17m5,
       rg."13M75_FLAT" tms_13m75,
       TO_CHAR(rg.effective_date + 8 / 24, 'yyyy-MM-dd') start_date,
       TO_CHAR(rg.expiration_date + 8 / 24, 'yyyy-MM-dd') end_date,
       decode(RG.rate_status, '1', '激活', '0', '未激活') status,
       rg.id tms_id,
       rg.insert_date + 8 / 24 insert_date,
       rg.update_date + 8 / 24 update_date
from TRI_TM_BASIC_RATE rg
where 1 = 1
  and rg.rate_name='国内陆运费率'
  and rg.rate_type LIKE '国内大表格城市%'
  and (rg.insert_date >= sysdate - 1 - 1 / 3 or
       rg.update_date >= sysdate - 1 - 1 / 3 or
       to_char(rg.INSERT_DATE,'yyyy-MM-dd')>='2025-04-17')


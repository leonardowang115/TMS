function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}
//角色页面获取所有代办数据
httpHandlers.getAllRoleData = function($, httpRequest, httpResponse){
  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
  var json_map = common.fromJson(bodyJson)
  logmsg("====json_map为"+json_map)
  var userName=json_map.get("userName").toString().replace(/^"/, '').replace(/"$/, '');
  logmsg("====登录用户为"+userName)
  try {
    var is_cmbu_oversea_log=false;
    var is_cmbu_oversea_pur=false;
    var is_cmbu_oversea_customs=false;
    var is_cmbu_inland_log=false;
    var is_cmbu_inland_pur=false;

    var is_tbu_oversea_log=false;
    var is_tbu_oversea_pur=false;
    var is_tbu_oversea_customs=false;
    var is_tbu_oversea_fin=false;
    var is_tbu_inland_log=false;
    var is_tbu_inland_pur=false;
    var is_tbu_inland_fin=false;

    var is_mmbu_inland_log=false;
    var is_mmbu_inland_pur=false;

    //国际组件
    var spCount=0;
    var obCount=0;
    var obCount2=0;
    var obCount3=0;
    var abLogCount=0;
    var stLogCount=0;
    var hbLogCount=0;
    var abPurCount=0
    var stPurCount=0
    var hbPurCount=0
    var abCustomsCount=0
    var stCustomsCount=0
    var hbCustomsCount=0
    //国内组件
    var spNotConfirmCount=0;
    var abnormalLogConfirmCount=0;
    var inlandStLogCount=0;
    var inlandHbLogCount=0;
    var InlandSpNotReleaseCount=0;
    var WtsOver12HourCount=0;
    var Over24HourNoTruckInfoCount=0;
    var Over24HourScpNotReleasedCount=0;
    var abnormalPurConfirmCount=0;
    var inlandStPurCount=0;
    var inlandHbPurCount=0;
    //国际支架
    var tbuOverseaSpCount=0;
    var tbuOverseaObCount=0;
    var tbuOverseaOrCount=0;
    var tbuOverseaAbLogCount=0;
    var tbuOverseaStLogCount=0;
    var tbuOverseaHbLogCount=0;
    var tbuOverseaNoConCount=0;
    var tbuOverseaAbCustomsCount=0;
    var tbuOverseaStCustomsCount=0;
    var tbuOverseaHbCustomsCount=0;
    var tbuOverseaAbPurCount=0;
    var tbuOverseaStPurCount=0;
    var tbuOverseaHbPurCount=0;
    var tbuOverseaStFinCount=0;
    var tbuOverseaHbFinCount=0;
    //国内支架
    var tbuInlandSpCount=0
    var tbuInlandOrCount=0
    var tbuInlandAbLogCount=0
    var tbuInlandStLogCount=0
    var tbuInlandHbLogCount=0
    var tbuInlandNoConCount=0
    var tbuInlandAbPurCount=0
    var tbuInlandStPurCount=0
    var tbuInlandHbPurCount=0
    var tbuInlandStFinCount=0
    var tbuInlandHbFinCount=0
    //国内主材
    var mmbuspNotConfirmCount=0;
    var mmbuAbnormalLogConfirmCount=0;
    var mmbuInlandStLogCount=0;
    var mmbuInlandHbLogCount=0;
    var mmbuWtsOver12HourCount=0;
    var mmbuOver24HourNoTruckInfoCount=0;
    var mmbuAbnormalPurConfirmCount=0;
    var mmbuInlandStPurCount=0;
    var mmbuInlandHbPurCount=0;
    var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
    logmsg("====当前登录用户所有角色"+common.toJson(userDatas))
    userDatas.forEach(function (userData){
      //组件角色
      if(userData.default_role_gid.indexOf("CMBU")>=0 || userData.role__role_gid.indexOf("CMBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
          if(userData.default_role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
            //国际物流角色
            is_cmbu_oversea_log=true
          }
          if(userData.default_role_gid.indexOf("CMBU_OVERSEA_SOURCING")>=0 || userData.role__role_gid.indexOf("CMBU_OVERSEA_SOURCING")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_OVERSEA_SOURCING")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
            //国际采购角色
            is_cmbu_oversea_pur=true
          }
          if(userData.default_role_gid.indexOf("CMBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0 || userData.role__role_gid.indexOf("CMBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
            //国际单证/关务角色
            is_cmbu_oversea_customs=true
          }
          if(userData.default_role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
            //国内物流角色
            is_cmbu_inland_log=true
          }
          if(userData.default_role_gid.indexOf("TBU_INLAND_SOURCING")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_SOURCING")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_SOURCING")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
            //国内采购角色
            is_cmbu_inland_pur=true
          }

      }
      //支架角色
      if(userData.default_role_gid.indexOf("TBU")>=0 || userData.role__role_gid.indexOf("TBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际物流角色
          is_tbu_oversea_log=true
        }
        if(userData.default_role_gid.indexOf("TBU_OVERSEA_SOURCING")>=0 || userData.role__role_gid.indexOf("TBU_OVERSEA_SOURCING")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_OVERSEA_SOURCING")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际采购角色
          is_tbu_oversea_pur=true
        }
        if(userData.default_role_gid.indexOf("TBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0 || userData.role__role_gid.indexOf("TBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_DOCUMENTS_CUSTOMS_AFFAIRS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际单证/关务角色
          is_tbu_oversea_customs=true
        }
        if(userData.default_role_gid.indexOf("TBU_OVERSEA_FINANCE")>=0 || userData.role__role_gid.indexOf("TBU_OVERSEA_FINANCE")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_OVERSEA_FINANCE")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际财务角色
          is_tbu_oversea_fin=true
        }
        if(userData.default_role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_tbu_inland_log=true
        }
        if(userData.default_role_gid.indexOf("TBU_INLAND_SOURCING")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_SOURCING")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_SOURCING")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内采购角色
          is_tbu_inland_pur=true
        }
        if(userData.default_role_gid.indexOf("TBU_INLAND_FINANCE")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_FINANCE")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_FINANCE")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内财务角色
          is_tbu_inland_fin=true
        }
      }

      //主材角色
      if(userData.default_role_gid.indexOf("MMBU")>=0 || userData.role__role_gid.indexOf("MMBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("MMBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_mmbu_inland_log=true
        }
        if(userData.default_role_gid.indexOf("MMBU_INLAND_SOURCING")>=0 || userData.role__role_gid.indexOf("MMBU_INLAND_SOURCING")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("MMBU_INLAND_SOURCING")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内采购角色
          is_mmbu_inland_pur=true
        }

      }
    })
    if(is_cmbu_oversea_log){
       //国际物流角色查询
       var sq_count_sql="SELECT count(1) count FROM TRI_TM_SCP_SHIPPING_ADVICE ttssa WHERE status!='released' and order_type like '国际%'";
       spCount=$.getQueryService().getJdbcTemplate().queryForList(sq_count_sql)[0].count
       var obCount_sql="SELECT count(1) count FROM TRI_TM_order_base  WHERE current_node='booking_commission' and order_type like '国际%' and execute_bu='CMBU'";
       obCount=$.getQueryService().getJdbcTemplate().queryForList(obCount_sql)[0].count
       var obCount2_sql="SELECT count(1) count FROM TRI_TM_order_base  WHERE current_node='booking_confirmed' AND (STATUS='new' OR STATUS='release_cancel') and order_type like '国际%' and execute_bu='CMBU' ";
       obCount2=$.getQueryService().getJdbcTemplate().queryForList(obCount2_sql)[0].count
       var obCount3_sql="SELECT count(1) count FROM TRI_TM_order_base ob LEFT JOIN TRI_TM_SHIPMENT tts ON tts.ORDER_BASE_NO =ob.ORDER_BASE_NO WHERE ob.current_node='booking_confirmed' AND (ob.STATUS='partial_released' OR ob.STATUS='released') AND tts.id IS null and ob.order_type like '国际%' and ob.execute_bu='CMBU'";
       obCount3=$.getQueryService().getJdbcTemplate().queryForList(obCount3_sql)[0].count
       var abLogCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.LOG_AUDIT' and order_type like '国际%' and execute_bu='CMBU'";
       abLogCount=$.getQueryService().getJdbcTemplate().queryForList(abLogCount_sql)[0].count
       var stLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='CMBU'";
       stLogCount=$.getQueryService().getJdbcTemplate().queryForList(stLogCount_Sql)[0].count
       var hbLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND tts2.EXECUTE_BU ='CMBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
       hbLogCount=$.getQueryService().getJdbcTemplate().queryForList(hbLogCount_Sql)[0].count
    }
    if(is_cmbu_oversea_pur){
      //国际采购角色查询
      var abPurCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.PUR_AUDIT' and order_type like '国际%' and execute_bu='CMBU'";
      abPurCount=$.getQueryService().getJdbcTemplate().queryForList(abPurCount_sql)[0].count

      var stPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='CMBU'";
      stPurCount=$.getQueryService().getJdbcTemplate().queryForList(stPurCount_Sql)[0].count

      var hbPurCount_sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND tts2.EXECUTE_BU ='CMBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      hbPurCount=$.getQueryService().getJdbcTemplate().queryForList(hbPurCount_sql)[0].count
    }
    if(is_cmbu_oversea_customs){
      //国际关务角色查询
      var abCustomsCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.CUSTOMOS_AUDIT' and order_type like '国际%' and execute_bu='CMBU'";
      abCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(abCustomsCount_sql)[0].count

      var stCustomsCount_sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.CUSTOMOS_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='CMBU'";
      stCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(stCustomsCount_sql)[0].count

      var hbCustomsCount_sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.CUSTOMOS_AUDIT' AND tts2.EXECUTE_BU ='CMBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      hbCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(hbCustomsCount_sql)[0].count
    }
    if(is_cmbu_inland_log){
      //国内组件物流角色
      var spNotConfirmCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts2 JOIN TRI_TM_LW_POD ttlp ON tts2.id=ttlp.SHIPMENT_ID WHERE tts2.ORDER_TYPE LIKE '国内%' AND tts2.EXECUTE_BU ='CMBU' AND ttlp.POD_STATUS ='uploaded' AND tts2.CONFIRM_STATUS !='CONFIRMED'";
      spNotConfirmCount=$.getQueryService().getJdbcTemplate().queryForList(spNotConfirmCount_sql)[0].count

      var abnormalLogConfirmCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.LOG_AUDIT' and order_type like '国内%' and execute_bu='CMBU'";
      abCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(abnormalLogConfirmCount_sql)[0].count

      var inlandStLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='CMBU'";
      stCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(inlandStLogCount_Sql)[0].count

      var inlandHbLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND tts2.EXECUTE_BU ='CMBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      hbCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(inlandHbLogCount_Sql)[0].count

      var InlandSpNotReleaseCount_sql="SELECT count(1) count FROM TRI_TM_SCP_SHIPPING_ADVICE ttssa WHERE status!='released' and order_type like '国内%'";
      InlandSpNotReleaseCount=$.getQueryService().getJdbcTemplate().queryForList(InlandSpNotReleaseCount_sql)[0].count

      var WtsOver12HourCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='CMBU' AND ORDER_TYPE LIKE '国内%' AND send_email_date IS NOT NULL  AND send_email_date < SYSDATE - (12/24) AND truck_no IS null";
      WtsOver12HourCount=$.getQueryService().getJdbcTemplate().queryForList(WtsOver12HourCount_sql)[0].count

      var Over24HourNoTruckInfoCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='CMBU' AND ORDER_TYPE LIKE '国内%'  AND INSERT_DATE < SYSDATE - 1 AND truck_no IS null";
      Over24HourNoTruckInfoCount=$.getQueryService().getJdbcTemplate().queryForList(Over24HourNoTruckInfoCount_sql)[0].count

      var Over24HourScpNotReleasedCount_sql="SELECT count(1) count FROM TRI_TM_SCP_SHIPPING_ADVICE tts WHERE EXECUTE_BU ='CMBU' AND ORDER_TYPE LIKE '国内%'  AND INSERT_DATE < SYSDATE - 1 AND status in ('release_cancel','new')";
      Over24HourScpNotReleasedCount=$.getQueryService().getJdbcTemplate().queryForList(Over24HourScpNotReleasedCount_sql)[0].count
    }
    if(is_cmbu_inland_pur){
      //国内采购角色
      var abnormalPurConfirmCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.PUR_AUDIT' and order_type like '国内%' and execute_bu='CMBU'";
      abnormalPurConfirmCount=$.getQueryService().getJdbcTemplate().queryForList(abnormalPurConfirmCount_sql)[0].count

      var inlandStPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='CMBU'";
      inlandStPurCount=$.getQueryService().getJdbcTemplate().queryForList(inlandStPurCount_Sql)[0].count

      var inlandHbPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND tts2.EXECUTE_BU ='CMBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      inlandHbPurCount=$.getQueryService().getJdbcTemplate().queryForList(inlandHbPurCount_Sql)[0].count

    }
    
    if(is_tbu_oversea_log){
      //国际支架物流
      var tbuOverseaSpCount_sql="SELECT count(1) count FROM tri_tm_bpm_shipping_advice WHERE execute_bu='TBU' AND order_type LIKE '国际%' AND status!='released'";
      tbuOverseaSpCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaSpCount_sql)[0].count

      var tbuOverseaObCount_sql="SELECT count(1) count FROM TRI_TM_order_base  WHERE current_node='booking_commission' and order_type like '国际%' and execute_bu='TBU'";
      tbuOverseaObCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaObCount_sql)[0].count

      var tbuOverseaOrCount_sql="SELECT count(1) count FROM TRI_TM_ORDER_RELEASE ttor WHERE EXECUTE_BU ='TBU' AND order_type LIKE '国际%' AND (LAND_RATE_ID IS NOT NULL OR TRAILER_RATE_ID IS NOT NULL OR LOCAL_CHARGE_RATE_ID IS NOT NULL OR OCEAN_RATE_ID IS NOT NULL OR OCEAN_DEST_RATE_ID IS NOT NULL) AND (dispatch_status='OR_NOT_PLANNED' OR dispatch_status='OR_PLANNED_CANCEL' )";
      tbuOverseaOrCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaOrCount_sql)[0].count

      var tbuOverseaAbLogCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.LOG_AUDIT' and order_type like '国际%' and execute_bu='TBU'";
      tbuOverseaAbLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaAbLogCount_sql)[0].count

      var tbuOverseaStLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='TBU'";
      tbuOverseaStLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaStLogCount_Sql)[0].count

      var tbuOverseaHbLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      tbuOverseaHbLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaHbLogCount_Sql)[0].count

      var tbuOverseaNoConCount_Sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='TBU' AND order_type LIKE '国际%' AND container_no IS NULL AND (m_etd IS NULL OR m_etd <= SYSDATE)";
      tbuOverseaNoConCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaNoConCount_Sql)[0].count
    }
    //国际支架关务
    if(is_tbu_oversea_customs){
      var tbuOverseaAbCustomsCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.CUSTOMOS_AUDIT' and order_type like '国际%' and execute_bu='TBU'";
      tbuOverseaAbCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaAbCustomsCount_sql)[0].count

      var tbuOverseaStCustomsCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.CUSTOMOS_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='TBU'";
      tbuOverseaStCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaStCustomsCount_Sql)[0].count

      var tbuOverseaHbCustomsCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.CUSTOMOS_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      tbuOverseaHbCustomsCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaHbCustomsCount_Sql)[0].count

    }
    //国际采购
    if(is_tbu_oversea_customs){
      var tbuOverseaAbPurCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.PUR_AUDIT' and order_type like '国际%' and execute_bu='TBU'";
      tbuOverseaAbPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaAbPurCount_sql)[0].count

      var tbuOverseaStPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='TBU'";
      tbuOverseaStPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaStPurCount_Sql)[0].count

      var tbuOverseaHbPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      tbuOverseaHbPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaHbPurCount_Sql)[0].count
    }
    //国际财务角色
    if(is_tbu_oversea_fin){
      var tbuOverseaStFinCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.FIN_AUDIT' AND order_type LIKE '国际%' AND EXECUTE_BU ='TBU'";
      tbuOverseaStFinCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaStFinCount_Sql)[0].count

      var tbuOverseaHbFinCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.FIN_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国际%' AND ttsc.is_hb='1'";
      tbuOverseaHbFinCount=$.getQueryService().getJdbcTemplate().queryForList(tbuOverseaHbFinCount_Sql)[0].count
    }
    if(is_tbu_inland_log){
      //国内支架物流
      var tbuInlandSpCount_sql="SELECT count(1) count FROM tri_tm_bpm_shipping_advice WHERE execute_bu='TBU' AND order_type LIKE '国内%' AND status!='released'";
      tbuInlandSpCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandSpCount_sql)[0].count


      var tbuInlandOrCount_sql="SELECT count(1) count FROM TRI_TM_ORDER_RELEASE ttor WHERE EXECUTE_BU ='TBU' AND order_type LIKE '国内%' AND (LAND_RATE_ID IS NOT NULL OR TRAILER_RATE_ID IS NOT NULL OR LOCAL_CHARGE_RATE_ID IS NOT NULL OR OCEAN_RATE_ID IS NOT NULL OR OCEAN_DEST_RATE_ID IS NOT NULL) AND (dispatch_status='OR_NOT_PLANNED' OR dispatch_status='OR_PLANNED_CANCEL' )";
      tbuInlandOrCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandOrCount_sql)[0].count

      var tbuInlandAbLogCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.LOG_AUDIT' and order_type like '国内%' and execute_bu='TBU'";
      tbuInlandAbLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandAbLogCount_sql)[0].count

      var tbuInlandStLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='TBU'";
      tbuInlandStLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandStLogCount_Sql)[0].count

      var tbuInlandHbLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      tbuInlandHbLogCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandHbLogCount_Sql)[0].count

      var tbuInlandNoConCount_Sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='TBU' AND order_type LIKE '国内%' AND container_no IS NULL AND (m_etd IS NULL OR m_etd <= SYSDATE)";
      tbuInlandNoConCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandNoConCount_Sql)[0].count
    }
    //国内采购
    if(is_tbu_inland_pur){
      var tbuInlandAbPurCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.PUR_AUDIT' and order_type like '国内%' and execute_bu='TBU'";
      tbuInlandAbPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandAbPurCount_sql)[0].count

      var tbuInlandStPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='TBU'";
      tbuInlandStPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandStPurCount_Sql)[0].count

      var tbuInlandHbPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      tbuInlandHbPurCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandHbPurCount_Sql)[0].count
    }
    //国内财务角色
    if(is_tbu_inland_fin){
      var tbuInlandStFinCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.FIN_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='TBU'";
      tbuInlandStFinCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandStFinCount_Sql)[0].count

      var tbuInlandHbFinCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.FIN_AUDIT' AND tts2.EXECUTE_BU ='TBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      tbuInlandHbFinCount=$.getQueryService().getJdbcTemplate().queryForList(tbuInlandHbFinCount_Sql)[0].count
    }
    if(is_mmbu_inland_log){
      //国内主材物流角色
      var mmbuspNotConfirmCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts2 JOIN TRI_TM_LW_POD ttlp ON tts2.id=ttlp.SHIPMENT_ID WHERE tts2.ORDER_TYPE LIKE '国内%' AND tts2.EXECUTE_BU ='MMBU' AND ttlp.POD_STATUS ='uploaded' AND tts2.CONFIRM_STATUS !='CONFIRMED'";
      mmbuspNotConfirmCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuspNotConfirmCount_sql)[0].count

      var mmbuabnormalLogConfirmCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.LOG_AUDIT' and order_type like '国内%' and execute_bu='MMBU'";
      mmbuAbnormalLogConfirmCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuabnormalLogConfirmCount_sql)[0].count

      var mmbuinlandStLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='MMBU'";
      mmbuInlandStLogCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuinlandStLogCount_Sql)[0].count

      var mmbuinlandHbLogCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.LOG_AUDIT' AND tts2.EXECUTE_BU ='MMBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      mmbuInlandHbLogCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuinlandHbLogCount_Sql)[0].count

      var mmbuWtsOver12HourCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='MMBU' AND ORDER_TYPE LIKE '国内%' AND send_email_date IS NOT NULL  AND send_email_date < SYSDATE - (12/24) AND truck_no IS null";
      mmbuWtsOver12HourCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuWtsOver12HourCount_sql)[0].count

      var mmbuOver24HourNoTruckInfoCount_sql="SELECT count(1) count FROM TRI_TM_SHIPMENT tts WHERE EXECUTE_BU ='MMBU' AND ORDER_TYPE LIKE '国内%'  AND INSERT_DATE < SYSDATE - 1 AND truck_no IS null";
      mmbuOver24HourNoTruckInfoCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuOver24HourNoTruckInfoCount_sql)[0].count
    }
    if(is_cmbu_inland_pur){
      //国内采购角色
      var mmbuabnormalPurConfirmCount_sql="SELECT count(1) count FROM TRI_TM_ABNORMAL_EVENT ttae WHERE processing_stage='TRINA.PUR_AUDIT' and order_type like '国内%' and execute_bu='MMBU'";
      mmbuAbnormalPurConfirmCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuabnormalPurConfirmCount_sql)[0].count

      var mmbuinlandStPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT tts WHERE SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND order_type LIKE '国内%' AND EXECUTE_BU ='MMBU'";
      mmbuInlandStPurCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuinlandStPurCount_Sql)[0].count

      var mmbuinlandHbPurCount_Sql="SELECT count(1) count FROM TRI_TM_SETTLEMENT_COST ttsc  JOIN TRI_TM_SETTLEMENT tts2  ON ttsc.SETTLEMENT_ID =tts2.id WHERE ttsc.SETTLEMENT_STAGE ='TRINA.PUR_AUDIT' AND tts2.EXECUTE_BU ='MMBU' AND tts2.order_type LIKE '国内%' AND ttsc.is_hb='1'";
      mmbuInlandHbPurCount=$.getQueryService().getJdbcTemplate().queryForList(mmbuinlandHbPurCount_Sql)[0].count

    }
    var map = common.hashMap();
    map.put("result","1");
    //国际组件
    map.put("spCount",spCount);
    map.put("obCount",obCount);
    map.put("obCount2",obCount2);
    map.put("obCount3",obCount3);
    map.put("abLogCount",abLogCount);
    map.put("stLogCount",stLogCount);
    map.put("hbLogCount",hbLogCount);
    map.put("abPurCount",abPurCount);
    map.put("stPurCount",stPurCount);
    map.put("hbPurCount",hbPurCount);
    map.put("abCustomsCount",abCustomsCount);
    map.put("stCustomsCount",stCustomsCount);
    map.put("hbCustomsCount",hbCustomsCount);
    //国内组件
    map.put("spNotConfirmCount",spNotConfirmCount);
    map.put("abnormalLogConfirmCount",abnormalLogConfirmCount);
    map.put("inlandStLogCount",inlandStLogCount);
    map.put("inlandHbLogCount",inlandHbLogCount);
    map.put("InlandSpNotReleaseCount",InlandSpNotReleaseCount);
    map.put("WtsOver12HourCount",WtsOver12HourCount);
    map.put("Over24HourNoTruckInfoCount",Over24HourNoTruckInfoCount);
    map.put("Over24HourScpNotReleasedCount",Over24HourScpNotReleasedCount);
    map.put("abnormalPurConfirmCount",abnormalPurConfirmCount);
    map.put("inlandStPurCount",inlandStPurCount);
    map.put("inlandHbPurCount",inlandHbPurCount);
    //国际支架
    map.put("tbuOverseaSpCount",tbuOverseaSpCount);
    map.put("tbuOverseaObCount",tbuOverseaObCount);
    map.put("tbuOverseaOrCount",tbuOverseaOrCount);
    map.put("tbuOverseaAbLogCount",tbuOverseaAbLogCount);
    map.put("tbuOverseaStLogCount",tbuOverseaStLogCount);
    map.put("tbuOverseaHbLogCount",tbuOverseaHbLogCount);
    map.put("tbuOverseaNoConCount",tbuOverseaNoConCount);
    map.put("tbuOverseaAbCustomsCount",tbuOverseaAbCustomsCount);
    map.put("tbuOverseaStCustomsCount",tbuOverseaStCustomsCount);
    map.put("tbuOverseaHbCustomsCount",tbuOverseaHbCustomsCount);
    map.put("tbuOverseaAbPurCount",tbuOverseaAbPurCount);
    map.put("tbuOverseaStPurCount",tbuOverseaStPurCount);
    map.put("tbuOverseaHbPurCount",tbuOverseaHbPurCount);
    map.put("tbuOverseaStFinCount",tbuOverseaStFinCount);
    map.put("tbuOverseaHbFinCount",tbuOverseaHbFinCount);
    //国内支架
    map.put("tbuInlandSpCount",tbuInlandSpCount);
    map.put("tbuInlandOrCount",tbuInlandOrCount);
    map.put("tbuInlandAbLogCount",tbuInlandAbLogCount);
    map.put("tbuInlandStLogCount",tbuInlandStLogCount);
    map.put("tbuInlandHbLogCount",tbuInlandHbLogCount);
    map.put("tbuInlandNoConCount",tbuInlandNoConCount);
    map.put("tbuInlandAbPurCount",tbuInlandAbPurCount);
    map.put("tbuInlandStPurCount",tbuInlandStPurCount);
    map.put("tbuInlandHbPurCount",tbuInlandHbPurCount);
    map.put("tbuInlandStFinCount",tbuInlandStFinCount);
    map.put("tbuInlandHbFinCount",tbuInlandHbFinCount);
    //角色信息
    map.put("is_cmbu_oversea_log",is_cmbu_oversea_log);
    map.put("is_cmbu_oversea_customs",is_cmbu_oversea_customs);
    map.put("is_cmbu_oversea_pur",is_cmbu_oversea_pur);
    map.put("is_cmbu_inland_log",is_cmbu_inland_log);
    map.put("is_cmbu_inland_pur",is_cmbu_inland_pur);
    map.put("is_tbu_oversea_log",is_tbu_oversea_log);
    map.put("is_tbu_oversea_pur",is_tbu_oversea_pur);
    map.put("is_tbu_oversea_customs",is_tbu_oversea_customs);
    map.put("is_tbu_oversea_fin",is_tbu_oversea_fin);
    map.put("is_tbu_inland_log",is_tbu_inland_log);
    map.put("is_tbu_inland_pur",is_tbu_inland_pur);
    map.put("is_tbu_inland_fin",is_tbu_inland_fin);
    map.put("is_mmbu_inland_log",is_mmbu_inland_log);
    map.put("is_mmbu_inland_pur",is_mmbu_inland_pur);

    //国内主材
    map.put("mmbuspNotConfirmCount",mmbuspNotConfirmCount);
    map.put("mmbuAbnormalLogConfirmCount",mmbuAbnormalLogConfirmCount);
    map.put("mmbuInlandStLogCount",mmbuInlandStLogCount);
    map.put("mmbuInlandHbLogCount",mmbuInlandHbLogCount);
    map.put("mmbuWtsOver12HourCount",mmbuWtsOver12HourCount);
    map.put("mmbuOver24HourNoTruckInfoCount",mmbuOver24HourNoTruckInfoCount);
    map.put("mmbuAbnormalPurConfirmCount",mmbuAbnormalPurConfirmCount);
    map.put("mmbuInlandStPurCount",mmbuInlandStPurCount);
    map.put("mmbuInlandHbPurCount",mmbuInlandHbPurCount);
    logmsg("=======homeMap=====" + map)
    var res = common.toJson(map);
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.println(res)
  } catch (e) {
    var res = '报错信息:'+e
    logmsg("=======报错信息=====" + e)
    httpResponse.writer.println(res)
  }
}
httpHandlers.getAllRoleData.user = 'DEFAULT.EDI'

//个人页面获取所有代办数据
httpHandlers.getAllPersonData = function($, httpRequest, httpResponse){
  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
  var json_map = common.fromJson(bodyJson)
  logmsg("====json_map为"+json_map)
  var userName=json_map.get("userName").toString().replace(/^"/, '').replace(/"$/, '');
  logmsg("====登录用户为"+userName)
  try {
    var is_cmbu_oversea_log=false;
    var is_cmbu_inland_log=false;
    var is_mmbu_inland_log=false;
    var is_carrier=false;


    var is_tbu_oversea_log=false;

    var is_tbu_inland_log=false;


    //国际组件
    var obCount=0;
    var obCount2=0;
    var obCount3=0;
    var abLogCount=0;
    var stLogCount=0;
    var hbLogCount=0;
    var noTruckCount=0

    //国内组件
    var spNotConfirmCount=0;
    var abnormalLogConfirmCount=0;
    var inlandStLogCount=0;
    var inlandHbLogCount=0;
    var abnormalCarrierConfirmCount=0;
    var inlandStCarrierCount=0;
    var inlandHbCarrierCount=0;
    var WtsOver12HourCount=0;
    var Over24HourNoTruckInfoCount=0;
    var Over24HourScpNotReleasedCount=0;
    var CarrierRejectCount=0;
    var RejectForUpdateCount=0;
    var over72hNoPodCount=0;
    //国际支架
    var tbuOverseaSpCount=0;
    var tbuOverseaObCount=0;
    var tbuOverseaOrCount=0;
    var tbuOverseaAbLogCount=0;
    var tbuOverseaStLogCount=0;
    var tbuOverseaHbLogCount=0;
    var tbuOverseaNoConCount=0;

    //国内支架
    var tbuInlandSpCount=0
    var tbuInlandOrCount=0
    var tbuInlandAbLogCount=0
    var tbuInlandStLogCount=0
    var tbuInlandHbLogCount=0
    var tbuInlandNoConCount=0

    //承运商
    var CarrierObCount=0
    var CarrierNoTruckCount=0
    var abCarrierCount=0
    var stCarrierCount=0
    var hbCarrierCount=0
    var CarrierRejectForCarrierCount=0
    var RejectForUpdateForCarrierCount=0
    var over72hNoPodForCarrierCount=0
    var mmbuCarrierRejectForCarrierCount=0
    var mmbuRejectForUpdateForCarrierCount=0
    var mmbuOver72hNoPodForCarrierCount=0

    var tbuOverseaAbCarrierCount=0
    var tbuOverseaStCarrierCount=0
    var tbuOverseaHbCarrierCount=0
    var tbuOverseaNoConForCaCount=0
    var tbuInlandAbCarrierCount=0
    var tbuInlandStCarrierCount=0
    var tbuInlandHbCarrierCount=0
    var tbuInlandNoConForCaCount=0

    //国内主材
    var mmbuSpNotConfirmCount=0;
    var mmbuAbnormalLogConfirmCount=0;
    var mmbuInlandStLogCount=0;
    var mmbuInlandHbLogCount=0;
    var mmbuAbnormalCarrierConfirmCount=0;
    var mmbuInlandStCarrierCount=0;
    var mmbuInlandHbCarrierCount=0;
    var mmbuWtsOver12HourCount=0;
    var mmbuOver24HourNoTruckInfoCount=0;
    var mmbuCarrierRejectCount=0;
    var mmbuRejectForUpdateCount=0;
    var mmbuOver72hNoPodCount=0;
    var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
    logmsg("====当前登录用户所有角色"+common.toJson(userDatas))
    var roles_list=common.arrayList()
    userDatas.forEach(function (userData){
      //组件角色
      if(userData.default_role_gid.indexOf("CMBU")>=0 || userData.role__role_gid.indexOf("CMBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际物流角色
          is_cmbu_oversea_log=true
          roles_list.add("国际组件物流")
        }
        if(userData.default_role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_cmbu_inland_log=true
          roles_list.add("国内组件物流")
        }
      }
      //支架角色
      if(userData.default_role_gid.indexOf("TBU")>=0 || userData.role__role_gid.indexOf("TBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际物流角色
          is_tbu_oversea_log=true
          roles_list.add("国际支架物流")
        }
        if(userData.default_role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_tbu_inland_log=true
          roles_list.add("国内支架物流")
        }
      }
      if(userData.default_role_gid.indexOf("SERVPROV_PORTAL")>=0 || userData.role__role_gid.indexOf("SERVPROV_PORTAL")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("SERVPROV_PORTAL")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        //承运商角色
        is_carrier=true
        roles_list.add("承运商")
      }
      //主材角色
      if(userData.default_role_gid.indexOf("MMBU")>=0 || userData.role__role_gid.indexOf("MMBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("MMBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("MMBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_mmbu_inland_log=true
          roles_list.add("国内主材物流")
        }
      }
    })
    //组件国际物流
    if(is_cmbu_oversea_log){
      obCount=$.queryService.select("tm_cmbu_oversea_order_base_query").ne("booking_status","booking_completed").count();
      obCount2=$.queryService.select("tm_cmbu_oversea_order_base_query").eq("booking_status","booking_completed").in("status","new,release_cancel").count();
      /*var ob_no_lists=$.queryService.select("tm_cmbu_oversea_order_base_query").eq("booking_status","booking_completed").in("status","partial_released,released").findAll("order_base_no")
      if(ob_no_lists.size()>0){
        var ob_no_list=common.arrayList()
        ob_no_lists.forEach(function (ob){
          ob_no_list.add(ob.order_base_no)
        })
        var sp_counts=$.queryService.select("tm_cmbu_oversea_shipment_query").in("order_base_no",ob_no_list).eq("shipment_type","2").count()
        obCount3=ob_no_lists.size()-sp_counts
      }*/
      abLogCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","CMBU").llike("shipment__order_type","国际").eq("processing_stage","TRINA.LOG_AUDIT").count();
      stLogCount=$.queryService.select("tm_cmbu_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      hbLogCount=$.queryService.select("tm_cmbu_hb_settlement_cost_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      noTruckCount=$.queryService.select("tm_cmbu_oversea_shipment_query").isNull("container_no").isNotNull("early_pickup_date").le("early_pickup_date",common.now()).count();
    }
    //组件国内物流
    if(is_cmbu_inland_log){
      //spNotConfirmCount
      abnormalLogConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","CMBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.LOG_AUDIT").count();
      inlandStLogCount=$.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      inlandHbLogCount=$.queryService.select("tm_cmbu_hb_settlement_cost_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      WtsOver12HourCount=$.queryService.select("tm_cmbu_inland_shipment_query").isNull("container_no").isNotNull("send_email_date").le("send_email_date",common.now().plusHours(-12)).count()
      Over24HourNoTruckInfoCount=$.queryService.select("tm_cmbu_inland_shipment_query").isNull("container_no").le("insert_date",common.now().plusDays(-1)).count()
      Over24HourScpNotReleasedCount=$.queryService.select("tm_in_scp_shipping_advice_query").le("insert_date",common.now().plusDays(-1)).in("status","new,release_cancel").count()
      CarrierRejectCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").count()
      RejectForUpdateCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").isNotNull("update_date").le("update_date",common.now().plusDays(-1)).count()
      over72hNoPodCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").isNotNull("insert_date").le("insert_date",common.now().plusDays(-3)).eq("pod_status","unuploaded").count()
    }
    //承运商
    if(is_carrier){
      //国际组件
      CarrierObCount=$.queryService.select("tm_cmbu_oversea_order_base_query").ne("booking_status","booking_completed").count();
      CarrierNoTruckCount=$.queryService.select("tm_cmbu_oversea_order_base_query").eq("booking_status","booking_completed").in("status","new,release_cancel").count();
      abCarrierCount=$.queryService.select("tm_abnormal_event_query").llike("shipment__order_type","国际").eq("processing_stage","TRINA.SER_AUDIT").count();
      stCarrierCount=$.queryService.select("tm_cmbu_oversea_settlement_query").eq("settlement_stage","TRINA.SER_AUDIT").count();
      hbCarrierCount=$.queryService.select("tm_cmbu_hb_settlement_cost_query").llike("sp__order_type","国际").eq("settlement_stage","TRINA.SER_AUDIT").count();
      //国内组件
      CarrierRejectForCarrierCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").count()
      RejectForUpdateForCarrierCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").isNotNull("update_date").le("update_date",common.now().plusDays(-1)).count()
      over72hNoPodForCarrierCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").isNotNull("insert_date").le("insert_date",common.now().plusDays(-3)).eq("pod_status","unuploaded").count()
      abnormalCarrierConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","CMBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.SER_AUDIT").count();
      inlandStCarrierCount=$.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.SER_AUDIT").count();
      inlandHbCarrierCount=$.queryService.select("tm_cmbu_hb_settlement_cost_query").llike("sp__order_type","国内").eq("settlement_stage","TRINA.SER_AUDIT").count();
      //国际支架
      tbuOverseaAbCarrierCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","TBU").llike("shipment__order_type","国际").eq("processing_stage","TRINA.SER_AUDIT").count();
      tbuOverseaStCarrierCount=$.queryService.select("tm_zj_oversea_settlement_query").eq("settlement_stage","TRINA.SER_AUDIT").count();
      tbuOverseaHbCarrierCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").llike("sp__order_type","国际").eq("settlement_stage","TRINA.SER_AUDIT").count();
      tbuOverseaNoConForCaCount=$.queryService.select("tm_zj_oversea_shipment").isNull("container_no").isNotNull("m_etd").le("m_etd",common.now()).count()
      //国内支架
      tbuOverseaAbCarrierCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","TBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.SER_AUDIT").count();
      tbuOverseaStCarrierCount=$.queryService.select("tm_zj_inland_settlement_query").eq("settlement_stage","TRINA.SER_AUDIT").count();
      tbuOverseaHbCarrierCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").llike("sp__order_type","国内").eq("settlement_stage","TRINA.SER_AUDIT").count();
      tbuOverseaNoConForCaCount=$.queryService.select("tm_zj_inland_shipment").isNull("container_no").isNotNull("m_etd").le("m_etd",common.now()).count()
      //国内主材
      mmbuCarrierRejectForCarrierCount=$.queryService.select("tm_mmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").count()
      mmbuRejectForUpdateForCarrierCount=$.queryService.select("tm_mmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").isNotNull("update_date").le("update_date",common.now().plusDays(-1)).count()
      mmbuOver72hNoPodForCarrierCount=$.queryService.select("tm_mmbu_order_pod_query").llike("order_type","国内").isNotNull("insert_date").le("insert_date",common.now().plusDays(-3)).eq("pod_status","unuploaded").count()
      mmbuAbnormalCarrierConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","MMBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.SER_AUDIT").count();
      mmbuInlandStCarrierCount=$.queryService.select("tm_mmbu_inland_settlement_query").eq("settlement_stage","TRINA.SER_AUDIT").count();
      mmbuInlandHbCarrierCount=$.queryService.select("tm_mmbu_hb_settlement_cost_query").llike("sp__order_type","国内").eq("settlement_stage","TRINA.SER_AUDIT").count();

    }

    if(is_tbu_oversea_log){
      //国际支架物流
      tbuOverseaSpCount=$.queryService.select("tm_tbu_bpm_shipping_advice_query").llike("order_type","国际").ne("status","released").count();
      tbuOverseaObCount=$.queryService.select("tm_tbu_oversea_order_base_query").ne("booking_status","booking_completed").count();
      tbuOverseaOrCount=$.queryService.select("tm_zj_oversea_order_release_not_schedule").count();
      tbuOverseaAbLogCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","TBU").llike("shipment__order_type","国际").eq("processing_stage","TRINA.LOG_AUDIT").count();
      tbuOverseaStLogCount=$.queryService.select("tm_zj_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      tbuOverseaHbLogCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").llike("sp__order_type","国际").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      tbuOverseaNoConCount=$.queryService.select("tm_zj_oversea_shipment").isNull("container_no").isNotNull("m_etd").le("m_etd",common.now()).count()
    }
    if(is_tbu_inland_log){
      //国际支架物流
      tbuInlandSpCount=$.queryService.select("tm_tbu_bpm_shipping_advice_query").llike("order_type","国内").ne("status","released").count();
      tbuInlandOrCount=$.queryService.select("tm_zj_inland_order_release_not_schedule").count();
      tbuInlandAbLogCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","TBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.LOG_AUDIT").count();
      tbuInlandStLogCount=$.queryService.select("tm_zj_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      tbuInlandHbLogCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").llike("sp__order_type","国内").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      tbuInlandNoConCount=$.queryService.select("tm_zj_inland_shipment").isNull("container_no").isNotNull("m_etd").le("m_etd",common.now()).count()
    }
    //主材国内物流
    if(is_mmbu_inland_log){
      mmbuAbnormalLogConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("shipment__execute_bu","MMBU").llike("shipment__order_type","国内").eq("processing_stage","TRINA.LOG_AUDIT").count();
      mmbuInlandStLogCount=$.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      mmbuInlandHbLogCount=$.queryService.select("tm_cmbu_hb_settlement_cost_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      mmbuWtsOver12HourCount=$.queryService.select("tm_cmbu_inland_shipment_query").isNull("container_no").isNotNull("send_email_date").le("send_email_date",common.now().plusHours(-12)).count()
      mmbuOver24HourNoTruckInfoCount=$.queryService.select("tm_cmbu_inland_shipment_query").isNull("container_no").le("insert_date",common.now().plusDays(-1)).count()
      mmbuCarrierRejectCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").count()
      mmbuRejectForUpdateCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").eq("confirm_status","REJECT").isNotNull("update_date").le("update_date",common.now().plusDays(-1)).count()
      mmbuOver72hNoPodCount=$.queryService.select("tm_cmbu_order_pod_query").llike("order_type","国内").isNotNull("insert_date").le("insert_date",common.now().plusDays(-3)).eq("pod_status","unuploaded").count()
    }
    var map = common.hashMap();
    map.put("result","1");
    //国际组件
    map.put("obCount",obCount);
    map.put("obCount2",obCount2);
    map.put("obCount3",obCount3);
    map.put("abLogCount",abLogCount);
    map.put("stLogCount",stLogCount);
    map.put("hbLogCount",hbLogCount);
    map.put("noTruckCount",noTruckCount);
    //承运商
    map.put("CarrierObCount",CarrierObCount);
    map.put("CarrierNoTruckCount",CarrierNoTruckCount);
    map.put("abCarrierCount",abCarrierCount);
    map.put("stCarrierCount",stCarrierCount);
    map.put("hbCarrierCount",hbCarrierCount);
    map.put("CarrierRejectForCarrierCount",CarrierRejectForCarrierCount);
    map.put("RejectForUpdateForCarrierCount",RejectForUpdateForCarrierCount);
    map.put("over72hNoPodForCarrierCount",over72hNoPodForCarrierCount);
    map.put("abnormalCarrierConfirmCount",abnormalCarrierConfirmCount);
    map.put("inlandStCarrierCount",inlandStCarrierCount);
    map.put("inlandHbCarrierCount",inlandHbCarrierCount);

    map.put("mmbuCarrierRejectForCarrierCount",mmbuCarrierRejectForCarrierCount);
    map.put("mmbuRejectForUpdateForCarrierCount",mmbuRejectForUpdateForCarrierCount);
    map.put("mmbuOver72hNoPodForCarrierCount",mmbuOver72hNoPodForCarrierCount);
    map.put("mmbuAbnormalCarrierConfirmCount",mmbuAbnormalCarrierConfirmCount);
    map.put("mmbuInlandStCarrierCount",mmbuInlandStCarrierCount);
    map.put("mmbuInlandHbCarrierCount",mmbuInlandHbCarrierCount);
    map.put("tbuOverseaAbCarrierCount",tbuOverseaAbCarrierCount);
    map.put("tbuOverseaStCarrierCount",tbuOverseaStCarrierCount);
    map.put("tbuOverseaHbCarrierCount",tbuOverseaHbCarrierCount);
    map.put("tbuOverseaNoConForCaCount",tbuOverseaNoConForCaCount);
    map.put("tbuInlandAbCarrierCount",tbuInlandAbCarrierCount);
    map.put("tbuInlandStCarrierCount",tbuInlandStCarrierCount);
    map.put("tbuInlandHbCarrierCount",tbuInlandHbCarrierCount);
    map.put("tbuInlandNoConForCaCount",tbuInlandNoConForCaCount);
    //国内组件
    map.put("spNotConfirmCount",spNotConfirmCount);
    map.put("abnormalLogConfirmCount",abnormalLogConfirmCount);
    map.put("inlandStLogCount",inlandStLogCount);
    map.put("inlandHbLogCount",inlandHbLogCount);
    map.put("WtsOver12HourCount",WtsOver12HourCount);
    map.put("Over24HourNoTruckInfoCount",Over24HourNoTruckInfoCount);
    map.put("Over24HourScpNotReleasedCount",Over24HourScpNotReleasedCount);
    map.put("CarrierRejectCount",CarrierRejectCount);
    map.put("RejectForUpdateCount",RejectForUpdateCount);
    map.put("over72hNoPodCount",over72hNoPodCount);
    //国际支架
    map.put("tbuOverseaSpCount",tbuOverseaSpCount);
    map.put("tbuOverseaObCount",tbuOverseaObCount);
    map.put("tbuOverseaOrCount",tbuOverseaOrCount);
    map.put("tbuOverseaAbLogCount",tbuOverseaAbLogCount);
    map.put("tbuOverseaStLogCount",tbuOverseaStLogCount);
    map.put("tbuOverseaHbLogCount",tbuOverseaHbLogCount);
    map.put("tbuOverseaNoConCount",tbuOverseaNoConCount);

    //国内支架
    map.put("tbuInlandSpCount",tbuInlandSpCount);
    map.put("tbuInlandOrCount",tbuInlandOrCount);
    map.put("tbuInlandAbLogCount",tbuInlandAbLogCount);
    map.put("tbuInlandStLogCount",tbuInlandStLogCount);
    map.put("tbuInlandHbLogCount",tbuInlandHbLogCount);
    map.put("tbuInlandNoConCount",tbuInlandNoConCount);
    //国内主材
    map.put("mmbuSpNotConfirmCount",mmbuSpNotConfirmCount);
    map.put("mmbuAbnormalLogConfirmCount",mmbuAbnormalLogConfirmCount);
    map.put("mmbuInlandStLogCount",mmbuInlandStLogCount);
    map.put("mmbuInlandHbLogCount",mmbuInlandHbLogCount);
    map.put("mmbuWtsOver12HourCount",mmbuWtsOver12HourCount);
    map.put("mmbuOver24HourNoTruckInfoCount",mmbuOver24HourNoTruckInfoCount);
    map.put("mmbuCarrierRejectCount",mmbuCarrierRejectCount);
    map.put("mmbuRejectForUpdateCount",mmbuRejectForUpdateCount);
    map.put("mmbuOver72hNoPodCount",mmbuOver72hNoPodCount);
    //角色信息
    map.put("is_cmbu_oversea_log",is_cmbu_oversea_log);
    map.put("is_carrier",is_carrier);

    map.put("is_cmbu_inland_log",is_cmbu_inland_log);
    map.put("is_mmbu_inland_log",is_mmbu_inland_log);

    map.put("is_tbu_oversea_log",is_tbu_oversea_log);

    map.put("is_tbu_inland_log",is_tbu_inland_log);
    map.put("all_roles",roles_list.toString());

    logmsg("=======homeMap=====" + map)
    var res = common.toJson(map);
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.println(res)
  } catch (e) {
    var res = '报错信息:'+e
    logmsg("=======报错信息=====" + e)
    httpResponse.writer.println(res)
  }
}
httpHandlers.getAllPersonData.user = 'DEFAULT.EDI'
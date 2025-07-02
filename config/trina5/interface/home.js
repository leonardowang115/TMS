function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}
//角色页面获取所有代办数据
httpHandlers.getAllRoleData = function($, httpRequest, httpResponse){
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
    var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", $.userName).findAll();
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
    })
    if(is_cmbu_oversea_log){
       //国际物流角色查询
       spCount=$.queryService.select("tm_scp_shipping_advice_query").ne("status","released").count();
       //errorCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
       //errorCount2=$.queryService.select("tm_cmbu_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
    }
    if(is_cmbu_oversea_pur){
      //国际采购角色查询

    }
    if(is_cmbu_oversea_customs){
      //国际关务角色查询
    }
    if(is_cmbu_inland_log){
      //国内物流角色
      spNotConfirmCount=$.queryService.select("tm_cmbu_inland_shipment_query").ne("confirm_status","CONFIRMED").count();
      abnormalLogConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
      //noPodCountForCarrier=$.queryService.select("tm_cmbu_order_pod_query").isNotNull("image_group").count();
     // PodRejectCountForCarrier=$.queryService.select("tm_cmbu_order_pod_query").eq("pod_status","returned").count();
     // SettlementLogAuditCountForCarrier=$.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
    }
    if(is_cmbu_inland_pur){
      //国内采购角色
    }
    
    if(is_tbu_oversea_log){
      //国际支架物流
      //notScheduledCount=$.queryService.select("tm_zj_oversea_order_release").in("dispatch_status","OR_NOT_PLANNED,OR_PLANNED_CANCEL").count();
//spNotConfirmedCount=$.queryService.select("tm_zj_oversea_shipment").eq("complete_status","COMPLETED").count();
      //abNormalLogCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
      //settlementLogCount=$.queryService.select("tm_zj_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      //hbNormalLogCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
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

//个人页面获取所有代办数据
httpHandlers.getAllPersonData = function($, httpRequest, httpResponse){
  try {
    var is_cmbu_oversea_log=false;
    var is_cmbu_inland_log=false;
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
    var abnormalCarrierConfirmCount=0;
    var inlandStCarrierCount=0;
    var inlandHbCarrierCount=0;
    var WtsOver12HourCount=0;
    var Over24HourNoTruckInfoCount=0;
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
    var abCarrierAuditCount=0
    var stCarrierAuditCount=0
    var hbCarrierAuditCount=0
    var tbuOverseaAbCarrierCount=0
    var tbuOverseaStCarrierCount=0
    var tbuOverseaHbCarrierCount=0
    var tbuOverseaNoConForCaCount=0
    var tbuInlandAbCarrierCount=0
    var tbuInlandStCarrierCount=0
    var tbuInlandHbCarrierCount=0
    var tbuInlandNoConForCaCount=0
    var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", $.userName).findAll();
    logmsg("====当前登录用户所有角色"+common.toJson(userDatas))
    userDatas.forEach(function (userData){
      //组件角色
      if(userData.default_role_gid.indexOf("CMBU")>=0 || userData.role__role_gid.indexOf("CMBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际物流角色
          is_cmbu_oversea_log=true
        }
        if(userData.default_role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("CMBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_cmbu_inland_log=true
        }
      }
      //支架角色
      if(userData.default_role_gid.indexOf("TBU")>=0 || userData.role__role_gid.indexOf("TBU")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        if(userData.default_role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_OVERSEA_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国际物流角色
          is_tbu_oversea_log=true
        }
        if(userData.default_role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || userData.role__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("TBU_INLAND_LOGISTICS")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0 ){
          //国内物流角色
          is_tbu_inland_log=true
        }
      }
      if(userData.default_role_gid.indexOf("SERVPROV_PORTAL")>=0 || userData.role__role_gid.indexOf("SERVPROV_PORTAL")>=0 || (userData.grt__role_gid && userData.grt__role_gid.indexOf("SERVPROV_PORTAL")>=0) || userData.default_role_gid.indexOf("ADMIN")>=0){
        //承运商角色
        is_carrier=true
      }
    })
    if(is_cmbu_oversea_log){
      //国际物流角色查询
      //spCount=$.queryService.select("tm_scp_shipping_advice_query").ne("status","released").count();
      //errorCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
      //errorCount2=$.queryService.select("tm_cmbu_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
    }

    if(is_cmbu_inland_log){
      //国内物流角色
      spNotConfirmCount=$.queryService.select("tm_cmbu_inland_shipment_query").ne("confirm_status","CONFIRMED").count();
      abnormalLogConfirmCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
      //noPodCountForCarrier=$.queryService.select("tm_cmbu_order_pod_query").isNotNull("image_group").count();
      // PodRejectCountForCarrier=$.queryService.select("tm_cmbu_order_pod_query").eq("pod_status","returned").count();
      // SettlementLogAuditCountForCarrier=$.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
    }

    if(is_tbu_oversea_log){
      //国际支架物流
      //notScheduledCount=$.queryService.select("tm_zj_oversea_order_release").in("dispatch_status","OR_NOT_PLANNED,OR_PLANNED_CANCEL").count();
      //spNotConfirmedCount=$.queryService.select("tm_zj_oversea_shipment").eq("complete_status","COMPLETED").count();
      //abNormalLogCount=$.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").count();
      //settlementLogCount=$.queryService.select("tm_zj_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
      //hbNormalLogCount=$.queryService.select("tm_tbu_hb_settlement_cost_query").eq("settlement_stage","TRINA.LOG_AUDIT").count();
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
    map.put("abCarrierAuditCount",abCarrierAuditCount);
    map.put("stCarrierAuditCount",stCarrierAuditCount);
    map.put("hbCarrierAuditCount",hbCarrierAuditCount);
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
    map.put("abnormalCarrierConfirmCount",abnormalCarrierConfirmCount);
    map.put("inlandStCarrierCount",inlandStCarrierCount);
    map.put("inlandHbCarrierCount",inlandHbCarrierCount);
    map.put("WtsOver12HourCount",WtsOver12HourCount);
    map.put("Over24HourNoTruckInfoCount",Over24HourNoTruckInfoCount);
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

    //角色信息
    map.put("is_cmbu_oversea_log",is_cmbu_oversea_log);
    map.put("is_carrier",is_carrier);

    map.put("is_cmbu_inland_log",is_cmbu_inland_log);

    map.put("is_tbu_oversea_log",is_tbu_oversea_log);

    map.put("is_tbu_inland_log",is_tbu_inland_log);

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

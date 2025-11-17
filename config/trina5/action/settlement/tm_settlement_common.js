var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream");
var Document = Java.type("logwire.web.service.document.Document");
var Integer = Java.type("java.lang.Integer");
function logmsg(msg){
    common.getLogger("********tms_settlement_common.js********").info(msg)
}
var Collectors = Java.type("java.util.stream.Collectors");
var Integer = Java.type("java.lang.Integer");
//结算单-承运商审批
actions.tm_ser_audit = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    var nowdate = $.now();
    var user=$.userName

    // 1、按订单类型分类，并记录gid
    var wl_sp_shipment_no_list = common.arrayList();
    var updateCusNoList = common.arrayList();
    var updateFin1NoList = common.arrayList();
    var inlandSpNoList = common.arrayList();
    var overseaSpNoList = common.arrayList();
    var settlement_id_list = common.arrayList();
    var execute_bu=rows[0].execute_bu
    logmsg("==========执行bu为"+execute_bu)
    var settlement_stage=rows[0].settlement_stage
    for(var i=0;i<rows.length;i++) {
        if(rows[i].settlement_stage!=settlement_stage){
            throw rows[i].shipment_no+'不是承运商阶段,请检查'
        }
        if (rows[i].order_type.indexOf("国内")>=0) {
            inlandSpNoList.add(rows[i].shipment_no)
        }else {
            overseaSpNoList.add(rows[i].shipment_no)
        }
        var ts_cost_list=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).findAll("id","cost_classification","is_hb")
        var ts_cost_list2=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).ne("is_hb", "1").findAll()
        if(ts_cost_list.size()<=0){
            throw '运单号为'+rows[i].shipment_no+"的结算单未产生费用明细,不能确认"
        }
        //是否物流审批
        var wl_sp_flga=true
        var is_cms_match_wrong='0'
        //250917 gaoyang 增加CMBU国际业务是否跳过物流的判断、CMBU国内及MMBU业务按最新审批流(直接跳过)处理
        if (execute_bu=='CMBU' || execute_bu=='MMBU') {
          if (rows[i].execute_bu == 'CMBU' && rows[i].order_type.toString().indexOf("国际") >= 0) {
            //CMBU国际业务需要判断是否需要物流审批
            if (ts_cost_list2.length > 0) {
              var checkStageReturnMap = common.check_settlement_stage_for_log($, null, rows[i], null, ts_cost_list2);
              var flag = checkStageReturnMap.flag;
              var isOutbondAcSetFlag = checkStageReturnMap.isOutbondAcSetFlag;
              logmsg("======isOutbondAcSetFlag====="+isOutbondAcSetFlag)
              var isCmbuOverseaFailShipmentCostIdList = checkStageReturnMap.isCmbuOverseaFailShipmentCostIdList;

              if (isOutbondAcSetFlag == 'YES') {
                is_cms_match_wrong = '1'
              }

              if (flag == false && (common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) || isCmbuOverseaFailShipmentCostIdList.length <= 0)) {
                wl_sp_flga = true;
              }else if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) && isCmbuOverseaFailShipmentCostIdList.length > 0) {
                wl_sp_flga = true;
              }else {
                wl_sp_flga = false;
              }
            }else {
              //无非后补费用、跳过
              wl_sp_flga = false;
            }
          }else {
            wl_sp_flga = false;
            //调用费用分摊
            try {
                common.shareTmSettlementCost($, rows);
            } catch (e) {
                logmsg("===1===费用分摊报错"+e)
            }
          }
        }else {
          //调用费用分摊
          try {
              common.shareTmSettlementCost($, rows);
          } catch (e) {
              logmsg("===2===费用分摊报错"+e)
          }
        }
        rows[i].is_cms_match_wrong = is_cms_match_wrong;//是否出口工厂匹配失败
        if(wl_sp_flga){
            //需要物流审批的
            wl_sp_shipment_no_list.add(rows[i].shipment_no);
            rows[i].audit_status = "TRINA.SH_SERV_APPROVED";
            rows[i].settlement_stage = "TRINA.LOG_AUDIT";
            rows[i].serv_audit_user = user
            rows[i].serv_audit_date = nowdate
        }else{
            //判断审批阶段的
            common.cmbu_cus_or_pur_adit($,rows[i],updateCusNoList,updateFin1NoList,execute_bu)
            rows[i].log_audit_user = user
            rows[i].log_audit_date = nowdate
            logmsg("====rows[i]的值为"+common.toJson(rows[i]))
        }
        settlement_id_list.add(rows[i].id)
    }
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=="CMBU" || execute_bu=="MMBU"){
        logmsg("==========组件bu进来了"+execute_bu)

    }else if(execute_bu=="TBU"){
        // 1.1、国内业务，校验POD是否上传
        if (inlandSpNoList.length > 0) {
            var inlandPodCheckList = $.queryService.select("tm_order_pod_query").in("shipment_no",inlandSpNoList).isNull("image_group").findAll("shipment_no");
            if (inlandPodCheckList.length > 0) {
                var inlandErrorXidList = common.arrayList();
                for (var i = 0; i < inlandPodCheckList.length; i++) {
                    inlandErrorXidList.add(inlandPodCheckList[i].shipment_no);
                }
                //throw '国内支架业务的运单'+ inlandErrorXidList +'未上传POD，无法发起结算审批'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_inland_ship_no_pod", [inlandErrorXidList], "默认内容");
            }
        }
        // 1.2、国际业务、D条款，校验POD是否上传
        /*if (overseaSpNoList.length > 0) {
            var overseaPodCheckList = $.queryService.select("tm_order_pod_query").in("shipment_no",overseaSpNoList).isNull("image_group").llike("sp__inco_term","D").findAll("shipment_no");
            if (overseaPodCheckList.length > 0) {
                var overseaErrorXidList = common.arrayList();
                for (var i = 0; i < overseaPodCheckList.length; i++) {
                    overseaErrorXidList.add(overseaPodCheckList[i].shipment_no);
                }
                //throw '国际支架业务的运单'+ overseaErrorXidList +'未上传POD，无法发起结算审批'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_oversea_ship_no_pod", [overseaErrorXidList], "默认内容");

            }
        }*/

    }else if(execute_bu=="ESBU"){

    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }

    // 2、更新数据
    logmsg("====要物流审批的单号为"+common.toJson(wl_sp_shipment_no_list))
    logmsg("-----要更新的rowsWei"+common.toJson(rows))
    $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","log_audit_user","log_audit_date","serv_audit_user","serv_audit_date","cus_doc_audit_date","cus_doc_audit_user","is_cms_match_wrong")
    if(wl_sp_shipment_no_list.size()>0){
        $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",wl_sp_shipment_no_list)
            .set("audit_status", "TRINA.SH_SERV_APPROVED")
            .set("settlement_stage", "TRINA.LOG_AUDIT")
            .set("serv_audit_user",user)
            .set("serv_audit_time",nowdate)
            .ne("is_hb","1")
            .update()
    }
    if (updateCusNoList.length > 0) {
        $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",updateCusNoList)
            .set("audit_status", "TRINA.SH_SERV_APPROVED")
            .set("settlement_stage", "TRINA.CUSTOMOS_AUDIT")
            // .set("log_audit_user",user)
            // .set("log_audit_time",nowdate)
            .set("serv_audit_user",user)
            .set("serv_audit_time",nowdate)
            .ne("is_hb","1")
            .update()
    }
    if (updateFin1NoList.length > 0) {
        $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",updateFin1NoList)
            .set("audit_status", "TRINA.SH_SERV_APPROVED")
            .set("settlement_stage", "TRINA.PUR_AUDIT")
            // .set("log_audit_user",user)
            // .set("log_audit_time",nowdate)
            .set("serv_audit_user",user)
            .set("serv_audit_time",nowdate)
            .ne("is_hb","1")
            .update()
    }
    logmsg("========tms_ser_audit=============end==========")
    tm_settlement_record($,wl_sp_shipment_no_list,"TRINA.SH_SERV_APPROVED","TRINA.SER_AUDIT","TRINA.LOG_AUDIT",user,null,execute_bu);
    tm_settlement_record($,updateCusNoList,"TRINA.SH_SERV_APPROVED","TRINA.SER_AUDIT","TRINA.CUSTOMOS_AUDIT",user,null,execute_bu);
    tm_settlement_record($,updateFin1NoList,"TRINA.SH_SERV_APPROVED","TRINA.SER_AUDIT","TRINA.PUR_AUDIT",user,null,execute_bu);
    response.code = 'none'
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");

}
//结算单审批记录添加
function tm_settlement_record($,shipment_no_list,settlement_status,stage1,stage2,user_name,remark,execute_bu){
    var settlementRecordList = common.arrayList();
    for (var i = 0; i < shipment_no_list.length; i++) {
        var settlementRecordMap = common.hashMap();
        settlementRecordMap.put("shipment_no",shipment_no_list[i]);
        settlementRecordMap.put("status",settlement_status);
        settlementRecordMap.put("stage1",stage1);
        settlementRecordMap.put("stage2",stage2);
        settlementRecordMap.put("remark",remark);
        settlementRecordMap.put("audit_user",user_name);
        settlementRecordMap.put("audit_date",common.now());
        settlementRecordMap.put("execute_bu",execute_bu);
        settlementRecordList.add(settlementRecordMap);
    }
    if (settlementRecordList.length > 0) {
        $.queryService.batchInsert("tm_settlement_log",settlementRecordList);
    }
}
//结算单-物流审批
actions.tm_log_audit = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user=$.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status
    var remark= aux.remark;
    remark = common.isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    var updateFin1NoList = common.arrayList();
    var updateCusNoList = common.arrayList();
    var reject_no_list = common.arrayList();
    var execute_bu=rows[0].execute_bu
    var shipment_no_ist = common.arrayList();
    var settlement_id_list = common.arrayList();
    var overseaIdList = common.arrayList();
    var deleteSettlementIdList = common.arrayList();//删单回调数据
    var deleteSettlementNoList = common.arrayList();//删单回调数据
    var rebackAbCodeSet = new java.util.HashSet();//删单回调数据
    for (var i = 0; i < rows.length; i++) {
        logmsg('========rows[i]=======1======' + rows[i])
        rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
        logmsg('========rows[i]=======2======' + rows[i])
        shipment_no_ist.add(rows[i].shipment_no);
        if (rows[i].order_type.indexOf("国内")>=0) {
        }else {
            overseaIdList.add(rows[i].id)
        }
        settlement_id_list.add(rows[i].id)
        if (status==1){
            //审核通过
            rows[i].audit_status = "TRINA.SH_LOG_APPROVED";
            rows[i].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_date = nowdate;
            updateCusNoList.add(rows[i].shipment_no);
            var cost_share_list=$.queryService.select("tm_settlement_cost_share").eq("settlement_id",rows[i].id).findAll()
            if(cost_share_list.size()<=0){
                throw rows[i].shipment_no+'还没有生成分摊结果,请检查'
            }else{
               /* cost_share_list.forEach(function (cost_share){
                    if(common.isNullOrEmpty(cost_share.clearing_company)){
                        throw rows[i].shipment_no+'存在没有结算公司的分摊结果,请检查'
                    }else if(common.isNullOrEmpty(cost_share.cost_center)){
                        throw rows[i].shipment_no+'存在没有成本中心的分摊结果,请检查'
                    }
                })*/
                if(common.isNullOrEmpty(rows[i].clearing_company)){
                    throw rows[i].shipment_no+'结算公司为空'
                }else if(common.isNullOrEmpty(rows[i].cost_center)){
                    throw rows[i].shipment_no+'成本中心为空'
                }
            }
        }else{
            // 3、审批驳回
            if (remark == null || remark == '' || remark == undefined) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.rehect_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_LOG_REJECT";
            rows[i].settlement_stage = "TRINA.SER_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_time = nowdate;
            reject_no_list.add(rows[i].shipment_no);

            var ts_cost_list=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).eq("cost_classification", "basic").findAll()
            var ts_cost_list2=$.queryService.select("tm_settlement_cost_head_query").eq("settlement_id",rows[i].id).ne("cost_classification", "basic").findAll()
            logmsg('========ts_cost_list.length=======1======' + ts_cost_list.length)
            logmsg('========ts_cost_list2.length=======1======' + ts_cost_list2.length)
            if (ts_cost_list.length <= 0 && ts_cost_list2.length > 0) {
              //只有异常来的费用、驳回时删单回调异常状态
              deleteSettlementIdList.add(rows[i].id);
              deleteSettlementNoList.add(rows[i].shipment_no);
              shipment_no_ist.remove(rows[i].shipment_no);
              if (rows[i].order_type.indexOf("国内")<0) {
                overseaIdList.remove(overseaIdList.length-1)
              }
              settlement_id_list.remove(settlement_id_list.length-1)
              rows.remove(i);
              i--
              for (var abi = 0; abi < ts_cost_list2.length; abi++) {
                rebackAbCodeSet.add(ts_cost_list2[abi].ae__code)
              }
            }
        }
    }
    var rebackAbCodeList = common.arrayList();
    if (status != 1 || status == 0) {
      //物流驳回承运商时-检查是否存在需要删单回调的单子
      logmsg('========deleteSettlementIdList.length=======1======' + deleteSettlementIdList.length)
      logmsg('========rows.length=======1======' + rows.length)
      if (deleteSettlementIdList.length > 0) {
        //有需要删单回调的单子
        $.queryService.delete("tm_settlement_cost_share").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement_cost").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement").in("id", deleteSettlementIdList).execute();
        rebackAbCodeSet.forEach(function (rebackAbCode) {
          rebackAbCodeList.add(rebackAbCode)
        });
        if (rebackAbCodeList.length <= 0) {
          throw '出错，请刷新后重试';
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", rebackAbCodeList)
            .set("status", "LogisticsReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("logistics_approver_time", $.now())
            .set("logistics_approver_user_name", $.userName)
            .set("logistics_approver_name",user1)
            .set("logistics_approver_opinion", aux.remark)
            .update();
        }
      }
    }
    if (deleteSettlementNoList.length > 0) {
      tm_settlement_record($,deleteSettlementNoList,"TRINA.SH_LOG_REJECT","TRINA.LOG_AUDIT","TRINA.SER_AUDIT",user,aux.remark,execute_bu);
      //增加异常审批记录
      if (rebackAbCodeList.length > 0) {
        var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", rebackAbCodeList).findAll("id", "code", "execute_bu");
        var abnormal_record_list = common.arrayList();
        for (var abi = 0; abi < rebackAbDataList.length; abi++) {
          var abnormal_record_map=common.hashMap()
          abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
          abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
          abnormal_record_map.put("remark",aux.remark)
          abnormal_record_map.put("status","TRINA.SH_LOG_REJECT")
          abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
          abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
          abnormal_record_map.put("audit_user",$.userName)
          abnormal_record_map.put("audit_date",common.now())
          abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
          abnormal_record_map.put("is_hb_reject","1")
          abnormal_record_list.add(abnormal_record_map)
        }
        if(abnormal_record_list.size()>0){
          $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
        }
      }
    }
    if (rows.length <= 0) {
      response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }else {
       //审核通过时
       if(status==1){
           common.check_all_settlement_shared($,settlement_id_list,false)
       }
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
      if(settlement_cost_share_list.size()>0){
        //匹配费用明细税率 会计科目等
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
          if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
            match_list.add(se)
          }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
          common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
      }
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      var match_list=common.arrayList()
      settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
          match_list.add(se)
        }
      })
      //匹配预算号
      if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
      }
      if (execute_bu=='CMBU' || execute_bu=='MMBU'){
        if(status==1){
          for (var j = 0; j < rows.length; j++) {
            common.cmbu_cus_or_pur_adit($,rows[j],updateCusNoList,updateFin1NoList,execute_bu)
          }
        }

      }else if(execute_bu=='TBU' || execute_bu=='ESBU'){
        //支架
        // 1、数据状态校验--是否为物流处理阶段
        if (status==1) {
          // 2、审批通过
          // 2.1、物流审批，国际支架业务，判断是否进入单证关务审批--基础数据校验
          var tmsBasemodelList=$.queryService.select("md_expense_details_query").eq("execute_bu",execute_bu).findAll();
          var checkList = common.arrayList();
          for (var mm = 0; mm < tmsBasemodelList.length; mm++) {
            checkList.add(tmsBasemodelList[mm].des)
          }
          var customsUpdateIdList = common.arrayList();
          if (overseaIdList.length > 0) {
            customsUpdateIdList = $.queryService.select("tm_settlement_cost").in("settlement_id",overseaIdList).in("rate_item",checkList).ne("is_hb","1").findAll("shipment_no");
          }
          // 2.2、根据查询到的需要关务单证审批的shipment_gid，分别处理勾选数据
          for (var k = 0; k < rows.length; k++) {
            var flag = false;
            for (var nn = 0; nn < customsUpdateIdList.length; nn++) {
              if (rows[k].shipment_no == customsUpdateIdList[nn].shipment_no) {
                flag = true;
                break;
              }
            }
            if (flag) {
              rows[k].audit_status = "TRINA.SH_LOG_APPROVED";
              rows[k].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
              rows[k].log_audit_user = user;
              rows[k].log_audit_date = nowdate;
              updateCusNoList.add(rows[k].shipment_no);
            }else {
              rows[k].audit_status = "TRINA.SH_LOG_APPROVED";
              rows[k].settlement_stage = "TRINA.PUR_AUDIT";
              rows[k].log_audit_user = user;
              rows[k].log_audit_date = nowdate;
              updateFin1NoList.add(rows[k].shipment_no);
            }
          }
        }
      }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
      }

      //更新
      var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_ist).eq("settlement_stage","TRINA.LOG_AUDIT").findAll();
      if (checkList.length == shipment_no_ist.length){
        logmsg('========更新的数据为=============' +common.toJson(rows))
        $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","log_audit_user","log_audit_date","cus_doc_audit_date","cus_doc_audit_user")
        if (updateCusNoList.length > 0) {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",updateCusNoList)
              .set("audit_status", "TRINA.SH_LOG_APPROVED")
              .set("settlement_stage", "TRINA.CUSTOMOS_AUDIT")
              .set("log_audit_user",user)
              .set("log_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }
        if (updateFin1NoList.length > 0) {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",updateFin1NoList)
              .set("audit_status", "TRINA.SH_LOG_APPROVED")
              .set("settlement_stage", "TRINA.PUR_AUDIT")
              .set("log_audit_user",user)
              .set("log_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }
        if(reject_no_list.length >0){
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",reject_no_list)
              .set("audit_status", "TRINA.SH_LOG_REJECT")
              .set("settlement_stage", "TRINA.SER_AUDIT")
              .set("log_audit_user",user)
              .set("log_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }
      }else {
        throw '勾选的数据中,存在非物流审批阶段或已被他人更新,请刷新后重试'
      }

      var msg = ''
      if (execute_bu == 'CMBU' || execute_bu == 'MMBU') {
        if (status != 1 || status == 0) {
          //物流驳回时发送邮件通知承运商
          msg = rejectSendEmail($,rows,"TRINA.SER_AUDIT","物流");
        }
      }

      if (status == '1') {
        tm_settlement_record($,updateCusNoList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.CUSTOMOS_AUDIT",user,aux.remark,execute_bu);
        tm_settlement_record($,updateFin1NoList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.PUR_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
      }else {
        tm_settlement_record($,reject_no_list,"TRINA.SH_LOG_REJECT","TRINA.LOG_AUDIT","TRINA.SER_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        if (msg != '') {
          response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
        }else {
          response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
        }
      }
    }
}
// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}

//结算单-单证/关务审核
actions.tm_cus_audit = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user = $.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status
    var remark= aux.remark;
    remark = common.isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    var reject=aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var shipment_no_ist = common.arrayList();
    var settlement_id_list = common.arrayList();
    var deleteSettlementIdList = common.arrayList();//删单回调数据
    var deleteSettlementNoList = common.arrayList();//删单回调数据
    var rebackAbCodeSet = new java.util.HashSet();//删单回调数据
    for (var i = 0; i < rows.length; i++) {
        shipment_no_ist.add(rows[i].shipment_no);
        settlement_id_list.add(rows[i].id);
        rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
        // 1.1、审批通过时构造通过数据
        if (status==1) {
            rows[i].audit_status = "TRINA.SH_CUSTOMOS_APPROVED";
            rows[i].settlement_stage = "TRINA.PUR_AUDIT";
            rows[i].cus_doc_audit_user = user;
            rows[i].cus_doc_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_object");
            }
            if (remark == null || remark == '' || remark == undefined) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_CUSTOMOS_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].cus_doc_audit_user = user;
            rows[i].cus_doc_audit_date = nowdate;

            if (reject == 'TRINA.SER_AUDIT') {
              var ts_cost_list=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).eq("cost_classification", "basic").findAll()
              var ts_cost_list2=$.queryService.select("tm_settlement_cost_head_query").eq("settlement_id",rows[i].id).ne("cost_classification", "basic").findAll()
              if (ts_cost_list.length <= 0 && ts_cost_list2.length > 0) {
                //只有异常来的费用、驳回时删单回调异常状态
                deleteSettlementIdList.add(rows[i].id);
                deleteSettlementNoList.add(rows[i].shipment_no);
                shipment_no_ist.remove(rows[i].shipment_no);
                settlement_id_list.remove(settlement_id_list.length-1)
                rows.remove(i);
                i--
                for (var abi = 0; abi < ts_cost_list2.length; abi++) {
                  rebackAbCodeSet.add(ts_cost_list2[abi].ae__code)
                }
              }
            }
        }
    }

    var rebackAbCodeList = common.arrayList();
    if (status != 1 || status == 0) {
      //物流驳回承运商时-检查是否存在需要删单回调的单子
      if (deleteSettlementIdList.length > 0) {
        //有需要删单回调的单子
        $.queryService.delete("tm_settlement_cost_share").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement_cost").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement").in("id", deleteSettlementIdList).execute();
        rebackAbCodeSet.forEach(function (rebackAbCode) {
          rebackAbCodeList.add(rebackAbCode)
        });
        if (rebackAbCodeList.length <= 0) {
          throw '出错，请刷新后重试';
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", rebackAbCodeList)
            .set("status", "CustomsReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("customs_approver_time", $.now())
            .set("customs_approver_user_name", $.userName)
            .set("customs_approver_name",user1)
            .set("customs_approver_opinion", aux.remark)
            .update();
        }
      }
    }
    if (deleteSettlementNoList.length > 0) {
      tm_settlement_record($,deleteSettlementNoList,"TRINA.SH_CUSTOMOS_REJECT","TRINA.CUSTOMOS_AUDIT",reject,user,aux.remark,execute_bu);
      //增加异常审批记录
      if (rebackAbCodeList.length > 0) {
        var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", rebackAbCodeList).findAll("id", "code", "execute_bu");
        var abnormal_record_list = common.arrayList();
        for (var abi = 0; abi < rebackAbDataList.length; abi++) {
          var abnormal_record_map=common.hashMap()
          abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
          abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
          abnormal_record_map.put("remark",aux.remark)
          abnormal_record_map.put("status","TRINA.SH_CUSTOMOS_REJECT")
          abnormal_record_map.put("stage1","TRINA.CUSTOMOS_AUDIT")
          abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
          abnormal_record_map.put("audit_user",$.userName)
          abnormal_record_map.put("audit_date",common.now())
          abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
          abnormal_record_map.put("is_hb_reject","1")
          abnormal_record_list.add(abnormal_record_map)
        }
        if(abnormal_record_list.size()>0){
          $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
        }
      }
    }
    if (rows.length <= 0) {
      response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }else {
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
      if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
          if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
            match_list.add(se)
          }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
          common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
      }
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      var match_list=common.arrayList()
      settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
          match_list.add(se)
        }
      })
      //匹配预算号
      if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
      }
      if (execute_bu=="CMBU" || execute_bu=="MMBU"){
        //组件

      }else if(execute_bu=='TBU'){
        //支架
      }else if(execute_bu=='ESBU'){
        //储能
      }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
      }
      // 1.3、校验勾选数据是否全部为单证关务处理阶段
      var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_ist).eq("settlement_stage","TRINA.CUSTOMOS_AUDIT").findAll();
      if (checkList.length == shipment_no_ist.length) {
        // 2、批量更新
        $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","cus_doc_audit_user","cus_doc_audit_date");
        if (status==1) {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_ist)
          .set("audit_status", "TRINA.SH_CUSTOMOS_APPROVED")
          .set("settlement_stage", "TRINA.PUR_AUDIT")
          .set("customs_audit_user",user)
          .set("customs_audit_time",nowdate)
          .ne("is_hb","1")
          .update()
        }else {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_ist)
          .set("audit_status", "TRINA.SH_CUSTOMOS_REJECT")
          .set("settlement_stage", reject)
          .set("customs_audit_user",user)
          .set("customs_audit_time",nowdate)
          .ne("is_hb","1")
          .update()
        }
      }else {
        throw '勾选的数据中,存在非单证/关务审批阶段或已被他人更新,请刷新后重试'
      }

      var msg = ''
      if (execute_bu == 'CMBU' || execute_bu == 'MMBU') {
        if (status != 1 || status == 0) {
          //驳回时发送邮件通知
          msg = rejectSendEmail($,rows,aux.reject,"单证/关务");
        }
      }

      if (status == '1') {
        tm_settlement_record($,shipment_no_ist,"TRINA.SH_CUSTOMOS_APPROVED","TRINA.CUSTOMOS_AUDIT","TRINA.PUR_AUDIT",user,aux.remark,execute_bu)
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
      }else {
        tm_settlement_record($,shipment_no_ist,"TRINA.SH_CUSTOMOS_REJECT","TRINA.CUSTOMOS_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        if (msg != '') {
          response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
        }else {
          response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
        }
      }
    }
}

//结算单-一级财务审核
actions.tm_fin1_audit = function($,namespace,request,response){
    logmsg("========tms_fin1_audit============start=========")
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user=$.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1 = user_num[0].label
    }
    var status = aux.status
    var remark = aux.remark;
    remark = common.isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    var reject = aux.reject;
    var execute_bu=rows[0].execute_bu
    var shipment_no_list = common.arrayList();
    var pur_audit_no_list = common.arrayList();
    var reject_no_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        if (status==1){
            rows[i].audit_status = "TRINA.SH_FIN1_APPROVED";
            rows[i].settlement_stage = "TRINA.PUR_AUDIT";
            rows[i].fin1_audit_user = user;
            rows[i].fin1_audit_date = nowdate;
            rows[i].clearing_company_erpid = rows[i].clearing_company_erpid
            pur_audit_no_list.add(rows[i].shipment_no)
        }else{
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_object");
            }
            if (remark == null || remark == '' || remark == undefined) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].fin1_audit_user = user;
            rows[i].fin1_audit_date = nowdate;
            reject_no_list.add(rows[i].shipment_no)
        }
        rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
        shipment_no_list.add(rows[i].shipment_no);
    }
    if (execute_bu=="CMBU"){
        logmsg("==========组件bu进来了"+execute_bu)
    }else if(execute_bu=="TBU"){
        //支架
        // 1、数据状态校验
        // 查询结算公司ID，用于更新结算单数据
        var erpIdDatas = $.queryService.select("md_clearing_company_query").findAll();
        var erpIdCheckMap = common.hashMap();
        if (erpIdDatas.length <= 0) {
            //throw '结算公司基础数据丢失，请联系管理员处理'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.clearing_company_data_lost");
        }else {
            for (var i = 0; i < erpIdDatas.length; i++) {
                erpIdCheckMap.put(erpIdDatas[i].code,erpIdDatas[i].id);
            }
        }
        for (var i = 0; i < rows.length; i++) {
            if (status==1) {
                // 1.1、审批通过时构造通过数据
                rows[i].audit_status = "TRINA.SH_FIN1_APPROVED";
                rows[i].settlement_stage = "TRINA.PUR_AUDIT";
                rows[i].fin1_audit_user = user;
                rows[i].fin1_audit_date = nowdate;
                if (common.isNullOrEmpty(rows[i].budget_number)) {
                    //throw '运单['+ rows[i].shipment_xid +']的预算号为空，请先更新后再审批'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.budget_number_empty", [rows[i].shipment_no], "默认内容");
                }
                if (common.isNullOrEmpty(rows[i].cost_center)) {
                    //throw '运单['+ rows[i].shipment_xid +']的成本中心为空，请先更新后再审批'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.cost_center_empty", [rows[i].shipment_no], "默认内容");
                }
                // 获取结算公司Id
                if (common.isNullOrEmpty(rows[i].clearing_company)) {
                    //throw '运单['+ rows[i].shipment_xid +']的结算公司为空，请先更新后再审批'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.cost_center_empty", [rows[i].shipment_no], "默认内容");

                }else {
                    if (rows[i].clearing_company == 'TCZ[N]') {
                        rows[i].clearing_company_erpid = erpIdCheckMap.get('TCZ');
                    }else if (rows[i].clearing_company == 'TST[N]') {
                        rows[i].clearing_company_erpid = erpIdCheckMap.get('TST');
                    }else {
                        rows[i].clearing_company_erpid = erpIdCheckMap.get(rows[i].clearing_company);
                    }
                }
                if (common.isNullOrEmpty(rows[i].clearing_company_erpid)) {
                    //throw '根据运单['+ rows[i].shipment_xid +']的结算公司['+ rows[i].clearing_company +']，查询不到结算公司ERPID，请联系系统管理员处理'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.clearing_company_no_erpid", [rows[i].shipment_no,rows[i].clearing_company], "默认内容");
                }
            }
        }
        // 1.3、校验勾选数据是否全部为一级财务处理阶段
        var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).eq("settlement_stage","TRINA.FIN1_AUDIT").findAll();
        if (checkList.length == shipment_no_list.length) {
            if (status==1) {
                // 3、校验费用明细的会计科目、ERP费用类型是否全部不为空
                var checkCostList = $.queryService.select("tm_settlement_cost").in("shipment_no",shipment_no_list).and("accounting_subject is null or erp_cost_type is null or tax_rate is null").findAll();
                if (checkCostList.length > 0) {
                    // 有为空的情况，则循环按结算单分组，分别查询会计科目和ERP费用类型，查询不到则报错
                    var cost_attribute_basemodel_map = common.tm_get_cost_attribute($)
                    var checkCostMap = common.hashMap();
                    for (var i = 0; i < checkCostList.length; i++) {
                        if (!checkCostMap.get(checkCostList[i].shipment_no)) {
                            // 循环取成本中心
                            for (var j = 0; j < checkList.length; j++) {
                                if (checkList[j].shipment_no == checkCostList[i].shipment_no) {
                                    checkCostMap.put(checkCostList[i].shipment_no,checkList[j].cost_center);
                                    break;
                                }
                            }
                        }
                        var cost_center = checkCostMap.get(checkCostList[i].shipment_no);
                        // 取成本中心属性
                        var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(cost_center);
                        logmsg(checkCostList[i].shipment_no+"====成本中心属性为====="+cost_attribute);
                        // 获取税率、会计科目、ERP费用类型
                        var map=common.tm_get_cost_erp_type(checkCostList[i].rate_item,cost_attribute,cost_attribute_basemodel_map,checkCostList[i].currency)
                        logmsg("====map为"+common.toJson(map))
                        if (common.isNullOrEmpty(map.accounting_subject)) {
                            //throw '根据运单['+ checkCostList[i].shipment_gid +']的成本中心['+ cost_center +']，查询不到费用类型['+ checkCostList[i].rate_item +']的会计科目，请维护参数配置或更换费用类型或更换成本中心'
                            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.cost_center_not_find_accounting_subject", [checkCostList[i].shipment_no,cost_center,checkCostList[i].rate_item], "默认内容");
                        }
                        if (common.isNullOrEmpty(map.erp_cost_type)) {
                            //throw '根据运单['+ checkCostList[i].shipment_gid +']的成本中心['+ cost_center +']，查询不到费用类型['+ checkCostList[i].rate_item +']的erp费用类型，请维护参数配置或更换费用类型或更换成本中心'
                            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.cost_center_not_find_erp_cost_type", [checkCostList[i].shipment_no,cost_center,checkCostList[i].rate_item], "默认内容");
                        }
                        if (common.isNullOrEmpty(map.tax_rate)) {
                            //throw '根据运单['+ checkCostList[i].shipment_gid +']的费用类型['+ checkCostList[i].rate_item +']的查询不到税率，请维护参数配置'
                            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fin1_audit.cost_center_not_find_tax_rate", [checkCostList[i].shipment_no,cost_center,checkCostList[i].rate_item], "默认内容");
                        }
                        checkCostList[i].put("accounting_subject",map.accounting_subject)
                        checkCostList[i].put("erp_cost_type",map.erp_cost_type)
                        checkCostList[i].put("tax_rate",map.tax_rate)
                    }
                    $.queryService.batchUpdate("tm_settlement_cost",checkCostList);
                }
            }
        }else {
            //throw '勾选的数据中，已被他人更新，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_been_updated");
        }
    }else if(execute_bu=="MMBU"){

    }else if(execute_bu=="ESBU"){

    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    //进行更新
    var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).eq("settlement_stage","TRINA.FIN1_AUDIT").findAll();
    if (checkList.length == shipment_no_list.length) {
        $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","fin1_audit_user","fin1_audit_date","clearing_company_erpid")
        if(pur_audit_no_list.length>0){
            $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",pur_audit_no_list)
                .set("audit_status", "TRINA.SH_FIN1_APPROVED")
                .set("settlement_stage", "TRINA.PUR_AUDIT")
                .set("fin1_audit_user",user)
                .set("fin1_audit_time",nowdate)
                .update()
        }
        if (reject_no_list.length>0){
            $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",reject_no_list)
                .set("audit_status", "TRINA.SH_REJECT")
                .set("settlement_stage", reject)
                .set("fin1_audit_user",user)
                .set("fin1_audit_time",nowdate)
                .update()
        }
    }else {
        //throw '勾选的数据中，已被他人更新，请刷新后重试'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_been_updated");
    }
    logmsg("========tms_fin1_audit=============end==========")

    var msg = ''
    if (execute_bu == 'CMBU' || execute_bu == 'MMBU') {
      if (status != 1 || status == 0) {
        //一级财务驳回时发送邮件通知给被驳回人
        msg = rejectSendEmail($,rows,aux.reject,"财务");
      }
    }
    if (status == '1') {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_FIN1_APPROVED","TRINA.FIN1_AUDIT","TRINA.PUR_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = '审核通过'
    }else {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_REJECT","TRINA.LOG_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        if (msg != '') {
          response.message = "驳回成功；账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
        }else {
          response.message = '驳回成功'
        }
    }
}

//结算单-采购审核
actions.tm_pur_audit = function($,namespace,request,response){
    logmsg("========tms_pur_audit============start=========")
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user=$.userName;
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status;
    var remark = aux.remark;
    remark = common.isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    var reject = aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var shipment_no_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var deleteSettlementIdList = common.arrayList();//删单回调数据
    var deleteSettlementNoList = common.arrayList();//删单回调数据
    var rebackAbCodeSet = new java.util.HashSet();//删单回调数据
    for (var i = 0; i < rows.length; i++) {
        rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
        shipment_no_list.add(rows[i].shipment_no);
        settlement_id_list.add(rows[i].id);
        if (status==1) {
            // 1.1、审批通过时构造通过数据
            rows[i].audit_status = "TRINA.SH_PUR_APPROVED";
            rows[i].settlement_stage = "TRINA.FIN_AUDIT";
            rows[i].pur_audit_user = user;
            rows[i].pur_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_objec");
            }
            if (remark == null || remark == '' || remark == undefined) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_PUR_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].pur_audit_user = user;
            rows[i].pur_audit_date = nowdate;

            if (reject == 'TRINA.SER_AUDIT') {
              var ts_cost_list=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).eq("cost_classification", "basic").findAll()
              var ts_cost_list2=$.queryService.select("tm_settlement_cost_head_query").eq("settlement_id",rows[i].id).ne("cost_classification", "basic").findAll()
              if (ts_cost_list.length <= 0 && ts_cost_list2.length > 0) {
                //只有异常来的费用、驳回时删单回调异常状态
                deleteSettlementIdList.add(rows[i].id);
                deleteSettlementNoList.add(rows[i].shipment_no);
                shipment_no_list.remove(rows[i].shipment_no);
                settlement_id_list.remove(settlement_id_list.length-1)
                rows.remove(i);
                i--
                for (var abi = 0; abi < ts_cost_list2.length; abi++) {
                  rebackAbCodeSet.add(ts_cost_list2[abi].ae__code)
                }
              }
            }
        }
    }

    var rebackAbCodeList = common.arrayList();
    if (status != 1 || status == 0) {
      //物流驳回承运商时-检查是否存在需要删单回调的单子
      if (deleteSettlementIdList.length > 0) {
        //有需要删单回调的单子
        $.queryService.delete("tm_settlement_cost_share").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement_cost").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement").in("id", deleteSettlementIdList).execute();
        rebackAbCodeSet.forEach(function (rebackAbCode) {
          rebackAbCodeList.add(rebackAbCode)
        });
        if (rebackAbCodeList.length <= 0) {
          throw '出错，请刷新后重试';
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", rebackAbCodeList)
            .set("status", "PurchaseReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("purchase_approver_time", $.now())
            .set("purchase_approver_user_name", $.userName)
            .set("purchase_approver_name",user1)
            .set("purchase_approver_opinion", aux.remark)
            .update();
        }
      }
    }
    if (deleteSettlementNoList.length > 0) {
      tm_settlement_record($,deleteSettlementNoList,"TRINA.SH_PUR_REJECT","TRINA.PUR_AUDIT",reject,user,aux.remark,execute_bu);
      //增加异常审批记录
      if (rebackAbCodeList.length > 0) {
        var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", rebackAbCodeList).findAll("id", "code", "execute_bu");
        var abnormal_record_list = common.arrayList();
        for (var abi = 0; abi < rebackAbDataList.length; abi++) {
          var abnormal_record_map=common.hashMap()
          abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
          abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
          abnormal_record_map.put("remark",aux.remark)
          abnormal_record_map.put("status","TRINA.SH_PUR_REJECT")
          abnormal_record_map.put("stage1","TRINA.PUR_AUDIT")
          abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
          abnormal_record_map.put("audit_user",$.userName)
          abnormal_record_map.put("audit_date",common.now())
          abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
          abnormal_record_map.put("is_hb_reject","1")
          abnormal_record_list.add(abnormal_record_map)
        }
        if(abnormal_record_list.size()>0){
          $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
        }
      }
    }
    if (rows.length <= 0) {
      response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }else {
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
      if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
          if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
            match_list.add(se)
          }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
          common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
      }
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      var match_list=common.arrayList()
      settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
          match_list.add(se)
        }
      })
      //匹配预算号
      if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
      }
      if (execute_bu=="CMBU" || execute_bu=="MMBU"){
        //组件

      }else if(execute_bu=='TBU'){
        //支架
      }else if(execute_bu=='ESBU'){
        //储能
      }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
      }
      // 1.3、校验勾选数据是否全部为采购处理阶段
      var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).eq("settlement_stage","TRINA.PUR_AUDIT").findAll();
      if (checkList.length == shipment_no_list.length) {
        // 2、批量更新
        $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","pur_audit_user","pur_audit_date");
        if (status==1) {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_list)
              .set("audit_status", "TRINA.SH_PUR_APPROVED")
              .set("settlement_stage", "TRINA.FIN_AUDIT")
              .set("pur_audit_user",user)
              .set("pur_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }else {
          $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_list)
              .set("audit_status", "TRINA.SH_PUR_REJECT")
              .set("settlement_stage", reject)
              .set("pur_audit_user",user)
              .set("pur_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }
      }else {
        throw '勾选的数据中,存在非采购审批阶段或已被他人更新,请刷新后重试'
      }
      logmsg("========tms_pur_audit=============end==========")

      var msg = ''
      if (execute_bu == 'CMBU' || execute_bu == 'MMBU') {
        if (status != 1 || status == 0) {
          //采购驳回时发送邮件通知给被驳回人
          msg = rejectSendEmail($,rows,aux.reject,"采购");
        }
      }

      if (status == '1') {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_PUR_APPROVED","TRINA.PUR_AUDIT","TRINA.FIN_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");
      }else {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_PUR_REJECT","TRINA.PUR_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        if (msg != '') {
          response.message = "驳回成功；账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
        }else {
          response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success");
        }
      }
  	}
}

//结算单-二级财务审核
actions.tm_fin_audit = function($,namespace,request,response){
    logmsg("========tms_fin_audit============start=========")
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user = $.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1 = user_num[0].label
    }
    var status = aux.status;
    var remark = aux.remark;
    remark = common.isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    var reject = aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var shipment_no_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var deleteSettlementIdList = common.arrayList();//删单回调数据
    var deleteSettlementNoList = common.arrayList();//删单回调数据
    var rebackAbCodeSet = new java.util.HashSet();//删单回调数据
    for (var i = 0; i < rows.length; i++) {
        rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
        shipment_no_list.add(rows[i].shipment_no);
        settlement_id_list.add(rows[i].id);
        if (status==1) {
            // 1.1、审批通过时构造通过数据
            rows[i].audit_status = "TRINA.SH_FIN_APPROVED";
            rows[i].settlement_stage = "TRINA.SH_FIN_APPROVED";
            rows[i].fin_audit_user = user;
            rows[i].fin_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_objec");
            }
            if (remark == null || remark == '' || remark == undefined) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].fin_audit_user = user;
            rows[i].fin_audit_date = nowdate;

            if (reject == 'TRINA.SER_AUDIT') {
              var ts_cost_list=$.queryService.select("tm_settlement_cost").eq("settlement_id",rows[i].id).eq("cost_classification", "basic").findAll()
              var ts_cost_list2=$.queryService.select("tm_settlement_cost_head_query").eq("settlement_id",rows[i].id).ne("cost_classification", "basic").findAll()
              if (ts_cost_list.length <= 0 && ts_cost_list2.length > 0) {
                //只有异常来的费用、驳回时删单回调异常状态
                deleteSettlementIdList.add(rows[i].id);
                deleteSettlementNoList.add(rows[i].shipment_no);
                shipment_no_list.remove(rows[i].shipment_no);
                settlement_id_list.remove(settlement_id_list.length-1)
                rows.remove(i);
                i--
                for (var abi = 0; abi < ts_cost_list2.length; abi++) {
                  rebackAbCodeSet.add(ts_cost_list2[abi].ae__code)
                }
              }
            }
        }
    }

    var rebackAbCodeList = common.arrayList();
    if (status != 1 || status == 0) {
      //物流驳回承运商时-检查是否存在需要删单回调的单子
      if (deleteSettlementIdList.length > 0) {
        //有需要删单回调的单子
        $.queryService.delete("tm_settlement_cost_share").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement_cost").in("settlement_id", deleteSettlementIdList).execute();
        $.queryService.delete("tm_settlement").in("id", deleteSettlementIdList).execute();
        rebackAbCodeSet.forEach(function (rebackAbCode) {
          rebackAbCodeList.add(rebackAbCode)
        });
        if (rebackAbCodeList.length <= 0) {
          throw '出错，请刷新后重试';
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", rebackAbCodeList)
            .set("status", "FINReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("fin_approver_time", $.now())
            .set("fin_approver_user_name", $.userName)
            .set("fin_approver_name",user1)
            .set("fin_approver_opinion", aux.remark)
            .update();
        }
      }
    }
    if (deleteSettlementNoList.length > 0) {
      tm_settlement_record($,deleteSettlementNoList,"TRINA.SH_REJECT","TRINA.FIN_AUDIT",reject,user,aux.remark,execute_bu);
      //增加异常审批记录
      if (rebackAbCodeList.length > 0) {
        var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", rebackAbCodeList).findAll("id", "code", "execute_bu");
        var abnormal_record_list = common.arrayList();
        for (var abi = 0; abi < rebackAbDataList.length; abi++) {
          var abnormal_record_map=common.hashMap()
          abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
          abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
          abnormal_record_map.put("remark",aux.remark)
          abnormal_record_map.put("status","TRINA.SH_REJECT")
          abnormal_record_map.put("stage1","TRINA.FIN_AUDIT")
          abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
          abnormal_record_map.put("audit_user",$.userName)
          abnormal_record_map.put("audit_date",common.now())
          abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
          abnormal_record_map.put("is_hb_reject","1")
          abnormal_record_list.add(abnormal_record_map)
        }
        if(abnormal_record_list.size()>0){
          $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
        }
      }
    }
    if (rows.length <= 0) {
      response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }else {
      if(status==1){
          common.check_all_settlement_shared($,settlement_id_list,false)
      }
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
      if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
          if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject) || common.isNullOrEmpty(se.clearing_company_erpid) ){
            match_list.add(se)
          }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
          common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
      }
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      var match_list=common.arrayList()
      settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
          match_list.add(se)
        }
      })
      //匹配预算号
      if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
      }
      if (execute_bu=="CMBU" || execute_bu=='MMBU'){
        //组件

      }else if(execute_bu=='TBU'){
        //支架
      }else if(execute_bu=='ESBU'){
        //储能
      }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
      }
      if(status==1){
        //匹配之后重新校验
        settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").ne("is_hb","1").in("settlement_id",settlement_id_list).findAll()
        settlement_cost_share_list.forEach(function (se){
          if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
            throw  se.shipment_no+'存在税率/erp费用类型/会计科目为空的费用明细,请检查'
          }
          if(common.isNullOrEmpty(se.budget_number) || common.isNullOrEmpty(se.clearing_company_erpid) || common.isNullOrEmpty(se.cost_center)){
            throw  se.shipment_no+'存在预算号/结算公司ERPID/成本中心为空的费用明细,请检查'
          }
          if(common.isNullOrEmpty(se.clearing_company)){
            throw  se.shipment_no+'存在结算公司为空的费用明细,请检查'
          }
        })
      }
      // 1.3、校验勾选数据是否全部为二级财务处理阶段
      var checkList = $.queryService.select("tm_settlement").in("id",settlement_id_list).eq("settlement_stage","TRINA.FIN_AUDIT").findAll();
      if (checkList.length == settlement_id_list.length) {
        // 2、批量更新
        $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","fin_audit_user","fin_audit_date");
        if (status==1) {
          $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",settlement_id_list)
              .set("audit_status", "TRINA.SH_FIN_APPROVED")
              .set("settlement_stage", "TRINA.SH_FIN_APPROVED")
              .set("fin2_audit_user",user)
              .set("fin2_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }else {
          $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",settlement_id_list)
              .set("audit_status", "TRINA.SH_REJECT")
              .set("settlement_stage", reject)
              .set("fin2_audit_user",user)
              .set("fin2_audit_time",nowdate)
              .ne("is_hb","1")
              .update()
        }
      }else {
        throw '勾选的数据中,存在非二级财务审批阶段或已被他人更新,请刷新后重试'
      }
      logmsg("========tms_fin_audit=============end==========")

      var msg = ''
      if (execute_bu == 'CMBU' || execute_bu == 'MMBU') {
        if (status != 1 || status == 0) {
          //2021-05-08 gaoyang 二级财务驳回时发送邮件通知给被驳回人
          msg = rejectSendEmail($,rows,aux.reject,"财务");
        }
      }

      if (status == '1') {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_FIN_APPROVED","TRINA.FIN_AUDIT","TRINA.SH_FIN_APPROVED",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");
      }else {
        tm_settlement_record($,shipment_no_list,"TRINA.SH_REJECT","TRINA.FIN_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        if (msg != '') {
          response.message = "驳回成功；账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
        }else {
          response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success");
        }
      }
    }
}


//结算单-费用录入
actions.tm_expense_entry = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    if (aux.cost_classification=='basic'){
        //throw '不能录入基础费用'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.no_basic_fees");
    }else if (aux.cost_classification=='difference' && rows[0].settlement_stage != 'TRINA.SH_FIN_APPROVED') {
        //throw '未审批完成，不能录入补差费用'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.audit_not_finish_no_difference_fees");
    }
    if(isNaN(aux.cost)){
        //throw '金额必须为数字';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.cost_must_be_number");
    }else if (aux.cost == 0) {
        //throw '金额不能为0';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.cost_can_not_be_zero");
    }
    var execute_bu=rows[0].execute_bu
    var settlement_cost_list=common.arrayList()
    var shipment_no_list=common.arrayList()
    var cost_attribute_basemodel_map = common.tm_get_cost_attribute($)
    logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
    rows.forEach(function (row) {
        var shipment_cost_map=common.hashMap()
        shipment_cost_map.put("shipment_no",row.shipment_no)
        shipment_cost_map.put("settlement_id",row.id)
        shipment_cost_map.put("cost_classification",aux.cost_classification)
        shipment_cost_map.put("rate_item",aux.rate_item)
        shipment_cost_map.put("currency",aux.currency)
        shipment_cost_map.put("cost",aux.cost)
        shipment_cost_map.put("cost_remark",aux.remark)
        shipment_cost_map.put("person_responsible",aux.person_responsible)
        var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(row.cost_center)
        //成本中心属性
        logmsg("=====成本中心属性为"+cost_attribute)
        var map=common.tm_get_cost_erp_type(aux.rate_item,cost_attribute,cost_attribute_basemodel_map,aux.currency)
        logmsg("=========会计科目和erp类型的map为"+common.toJson(map))
        shipment_cost_map.put("accounting_subject",map.accounting_subject)
        shipment_cost_map.put("erp_cost_type",map.erp_cost_type)
        shipment_cost_map.put("cost_center",aux.cost_center)
        if (common.isNullOrEmpty(aux.tax_rate)){
            shipment_cost_map.put("tax_rate",map.tax_rate)  //税率
        }else{
            shipment_cost_map.put("tax_rate",aux.tax_rate)  //税率
        }
        logmsg("====费用明细为"+common.toJson(shipment_cost_map))
        settlement_cost_list.add(shipment_cost_map)
        shipment_no_list.add(row.shipment_no)

    })
    if (settlement_cost_list.length){
        //批量插入费用明细
        $.queryService.batchInsert("tm_settlement_cost", settlement_cost_list);
    }
    if (execute_bu=='CMBU'){
        //组件
    }else if(execute_bu=='TBU'){
        //支架
        var map = common.tm_calculate_settlement_total_cost($,shipment_no_list);
        for (var key1 in map) {
            logmsg("=========key1=======" + key1);
            var exchange_rate_map = map.get(key1).exchange_rate_map
            var total_amount = map.get(key1).total_amount
            var total_basic_expenses = map.get(key1).total_basic_expenses
            $.queryService.createUpdate("tm_settlement")
                .eq("shipment_no",key1)
                .set("total_actual_cost",total_amount)
                .set("total_base_cost",total_basic_expenses)
                .update();
            $.queryService.createUpdate("tm_shipment")
                .eq("shipment_no",key1)
                .set("total_actual_cost",total_amount)
                .set("total_base_cost",total_basic_expenses)
                .update();
            for (var key2 in exchange_rate_map) {
                logmsg("=========key2=======" + key2);
                $.queryService.createUpdate("tm_settlement_cost")
                    .eq("shipment_no",key1)
                    .eq("currency",key2)
                    .set("exchange_rate",exchange_rate_map.get(key2))
                    .update();
            }
        }
    }else if(execute_bu=='MMBU'){
        //主材
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    logmsg("=====aux为"+common.toJson(aux))
    response.message='新增成功'
}


//结算单-打开批量更新
actions.tm_sp_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        //throw '该功能不支持全选操作'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_sp_BatchUpdateOpenPanel.not_select_all");
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("budget_number",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'SpBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'SpBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//结算单-批量更新-确认
actions.tmSettlementUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.SpBatchUpdatePanel
    logmsg("====panel为"+common.toJson(panel))
    logmsg("====rows为"+common.toJson(rows))

    var update_map=common.hashMap()
    update_map.put("cost_center",panel.cost_center)
    if(rows[0].execute_bu=='TBU'){
        var cost_attribute_basemodel_map = common.tm_get_cost_attribute($)
        logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
        var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(panel.cost_center)
        logmsg("====要改的成本中心属性为"+cost_attribute)
        update_map.put("cost_center_attribute",cost_attribute)
    }
/*
    update_map.put("budget_number",panel.budget_number)
*/
    update_map.put("clearing_company",panel.clearing_company)
    if(!common.isNullOrEmpty(panel.clearing_company)){
        //结算公司基础数据校验
        var clearing_company_code_list=$.queryService.select("md_clearing_company_query").eq("code",panel.clearing_company).findAll("code");
        if(clearing_company_code_list.size()<=0){
            throw '填写的结算公司'+panel.clearing_company+'不正确,请重新填写'
        }
    }
    update_map.put("clearing_company_name",panel.clearing_company_name)
    update_map.put("clearing_company_erpid",panel.clearing_company_erp_id)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    update_map.put("project_code",panel.project_code)
    var shipment_no_list=common.arrayList()
    var settlement_id_list=common.arrayList()
    var re_share_settlement_id_list=common.arrayList()
    var blNoByLaneTypeForSettlementIdMap = common.hashMap();//按提单号、运输段类型分组
    logmsg("=====rows的长度"+rows.length)
    rows.forEach(function (row){
      //250928 gaoyang 增加CMBU料件业务相关校验
      var isNoTumCFlag = false;
      var isCIncoTerm = false;
      var clearing_company_check = common.isNullOrEmpty(panel.clearing_company) ? row.clearing_company : panel.clearing_company;
      if (row.inco_term.toString().toUpperCase().indexOf('C') == 0) {
       isCIncoTerm = true;
      }
      if (row.order_type=="国际料件" && clearing_company_check != 'TUM' && clearing_company_check != 'TUS' && isCIncoTerm) {
        //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
        isNoTumCFlag=true;
      }
      if (panel.cost_center == '0' && row.execute_bu=='CMBU') {
        if (row.shipment_type != '2') {
          throw '非拖车段结算单的成本中心不能更新为0'
        }else {
          if (!isNoTumCFlag) {
            throw '仅[非TUM/TUS的C条款料件业务]的成本中心可以为0，其他料件业务的成本中心不可填0'
          }
        }
      }
        if(row.cost_center!=panel.cost_center || !common.isNullOrEmpty(panel.clearing_company_name)){
            //成本中心或者结算公司被更新 需要重新分摊
            re_share_settlement_id_list.add(row.id)
        }
        shipment_no_list.add(row.shipment_no)
        settlement_id_list.add(row.id)

        //获取按提单号、运输段类型分组情况
        if (!blNoByLaneTypeForSettlementIdMap[row.shipment_type]) {
          var groupMap = common.hashMap();
          var blNoList = common.arrayList();
          var settlementIdList = common.arrayList();
          blNoList.add(row.bl_no);
          settlementIdList.add(row.id);
          groupMap.put("blNoList", blNoList);
          groupMap.put("settlementIdList", settlementIdList);
          blNoByLaneTypeForSettlementIdMap.put(row.shipment_type, groupMap);
        }else {
          blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("blNoList").add(row.bl_no);
          blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("settlementIdList").add(row.id);
        }
    })
    //250918 gaoyang 修改账套时判断是否存在未勾选结算单有按票费用，是则判断其状态是否为二级财务通过，是则报错，否则自动分摊
    var noHbAuditSeNoList = common.arrayList();//非后补费用对应二级财务审批通过的结算单运单号
    var isHbAuditSeNoList = common.arrayList();//后补费用被二级财务通过对应的结算单运单号
    var noProblemScList = common.arrayList();//可以被自动分摊的按票计费的费用明细数据
    var noProblemScIdList = common.arrayList();//可以被自动分摊的按票计费的费用明细ID数据
    for (var key in blNoByLaneTypeForSettlementIdMap) {
      if (!common.isNullOrEmpty(key)) {
        var groupMap = blNoByLaneTypeForSettlementIdMap.get(key)
        if (!common.isNullOrEmpty(groupMap)) {
          var blNoList = groupMap.get("blNoList")
          var settlementIdList = groupMap.get("settlementIdList")
          if (!common.isNullOrEmpty(blNoList) && blNoList.length > 0 && !common.isNullOrEmpty(settlementIdList) && settlementIdList.length > 0) {
            var isRateBsCostFromOtherSettlementList = $.queryService.select("tm_settlement_cost_head_query").eq("sp__shipment_type", key).in("sp__bl_no", blNoList).notIn("sp__id", settlementIdList).eq("pricing_method", "按票").findAll();
            if (isRateBsCostFromOtherSettlementList.length > 0) {
              for (var i = 0; i < isRateBsCostFromOtherSettlementList.length; i++) {
                if (isRateBsCostFromOtherSettlementList[i].is_hb == '1') {
                  //后补费用看自己的状态
                  if (isRateBsCostFromOtherSettlementList[i].settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].audit_status == 'TRINA.SH_FIN_APPROVED') {
                    isHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                  }else {
                    noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                    noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                  }
                }else {
                  //非后补看对应结算单的状态
                  if (isRateBsCostFromOtherSettlementList[i].sp__settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].sp__audit_status == 'TRINA.SH_FIN_APPROVED') {
                    noHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                  }else {
                    noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                    noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                  }
                }
              }
            }
          }
        }
      }
    }

    var anPiaoErrorMessage = '';
    if (noHbAuditSeNoList.length > 0) {
      anPiaoErrorMessage = '存在无法自动分摊的按票费用，请先将结算单'+noHbAuditSeNoList+'反审核；'
    }
    if (isHbAuditSeNoList.length > 0) {
      anPiaoErrorMessage = (anPiaoErrorMessage == '') ? ('存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核') : (anPiaoErrorMessage+'存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核')
    }
    if (anPiaoErrorMessage != '') {
      throw anPiaoErrorMessage;
    }

    var update = $.queryService.createUpdate("tm_settlement").in("shipment_no",shipment_no_list)
    var update2 = $.queryService.createUpdate("tm_shipment").in("shipment_no",shipment_no_list)
    for (var key in update_map) {
        if (shipment_no_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
                update2.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
            update2.set(key,update_map[key]);

        }
    }
    update.update()
    update2.update()
    if(!common.isNullOrEmpty(panel.clearing_company)){
        //结算公司不为空 运单明细账套也要更新
        $.queryService.createUpdate("tm_shipment_line").in("shipment_no",shipment_no_list).set("ac_set",panel.clearing_company).set("ac_set_source","手动").update()
    }
    //重新进行分摊
    if(re_share_settlement_id_list.size()>0){
        try {
            var re_share_list=$.queryService.select("tm_settlement").in("id",re_share_settlement_id_list).findAll()
            common.shareTmSettlementCost($, re_share_list)
        } catch (e) {
            logmsg("====重新分摊报错:"+e)
        }
        //重新匹配明细税率 会计科目
        var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",re_share_settlement_id_list).findAll()
        if(settlement_cost_share_list.size()>0){
            //匹配费用明细税率 会计科目等
            common.match_tax_rate_erp_type($,settlement_cost_share_list,rows[0].execute_bu)
            var check_map=common.hashMap()
            var check_map2=common.hashMap()
            common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,rows[0].execute_bu)
        }

    }
    if(!common.isNullOrEmpty(panel.cost_center) && settlement_id_list.size()>0){
        //更新成本中心时同步到明细上
        $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",settlement_id_list)
            .set("cost_center",panel.cost_center).update()
        $.queryService.createUpdate("tm_settlement_cost_share").in("settlement_id",settlement_id_list)
            .set("cost_center",panel.cost_center).update()
    }

    //将未勾选的按票费用进行分摊和匹配预算号处理
    if (noProblemScList.length > 0) {
      var noProblemScExecuteBu = noProblemScList[0].execute_bu;
      common.shareTmSettlementCostForLine($, noProblemScList, null)
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_cost_id",noProblemScIdList).findAll()
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      if (settlement_cost_share_list.length > 0) {
        common.match_tax_rate_erp_type($,settlement_cost_share_list,noProblemScExecuteBu)
        common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,noProblemScExecuteBu)
      }
    }

    //CMBU国际业务-拖车段重新匹配出口工厂是否正确
    common.updateSeOrLineAcSetToCheckCmsMatch($, rows)
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_sp_BatchUpdateOpenPanel.update_success");
}

common.updateSeOrLineAcSetToCheckCmsMatch = function($, settlementList){
  //CMBU国际业务-拖车段重新匹配出口工厂是否正确
  var cmsTmsAcSetMatchList = $.queryService.select("md_base_data").isNull("is_active").isNotNull("sou1").isNotNull("des").eq("query_type", "CMS_TMS_AC_SET_MATCH").eq("execute_bu",settlementList[0].execute_bu).findAll();
  var cmsTmsAcSetMatchMap = common.hashMap();
  if (cmsTmsAcSetMatchList.length > 0) {
    for (var i = 0; i < cmsTmsAcSetMatchList.length; i++) {
      var matchKey = cmsTmsAcSetMatchList[i].sou1 + '_' + cmsTmsAcSetMatchList[i].des;
      cmsTmsAcSetMatchMap.put(matchKey, 1);
    }
  }
  var updateNotWrongSeIdList = common.arrayList();
  var updateWrongSeIdList = common.arrayList();
  for (var i = 0; i < settlementList.length; i++) {
    if (settlementList[i].execute_bu = 'CMBU' && settlementList[i].order_type.toString().indexOf('国际') >= 0 && settlementList[i].shipment_type == '2') {
      //cmbu国际业务拖车段进行出口工厂匹配
      var bsLineList = $.queryService.select("tm_shipment_line").eq("shipment_no", settlementList[i].shipment_no).ne("scp_deleted", "Y").findAll();
      var isOutbondAcSetUpdate = '0'
      for (var j = 0; j < bsLineList.length; j++) {
        var matchKey1 = bsLineList[j].out_bond_ac_set + '_' + bsLineList[j].ac_set;
        if (common.isNullOrEmpty(cmsTmsAcSetMatchMap.get(matchKey1))) {
          isOutbondAcSetUpdate = '1';
          break;
        }
      }
      if (isOutbondAcSetUpdate == '0') {
        updateNotWrongSeIdList.add(settlementList[i].id);
      }else {
        updateWrongSeIdList.add(settlementList[i].id);
      }
    }else {
      updateNotWrongSeIdList.add(settlementList[i].id);
    }
  }
  if (updateNotWrongSeIdList.length > 0) {
    $.queryService.createUpdate("tm_settlement").in("id", updateNotWrongSeIdList).set("is_cms_match_wrong", "0").update();
    $.queryService.createUpdate("tm_settlement_cost").in("settlement_id", updateNotWrongSeIdList).set("is_cms_match_wrong", "0").update();
  }
  if (updateWrongSeIdList.length > 0) {
    $.queryService.createUpdate("tm_settlement").in("id", updateWrongSeIdList).set("is_cms_match_wrong", "1").update();
    $.queryService.createUpdate("tm_settlement_cost").in("settlement_id", updateWrongSeIdList).set("is_cms_match_wrong", "1").update();
  }
}


/*生成对账单字段校验*/
function check_generate_checkbook_param($,settlement){
    if(settlement.execute_bu=='TBU'){
        var check_map=common.hashMap(
            "carrier",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.carrier"),
            "clearing_company",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.clearing_company"),
            "business_type",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.business_type"),
            "currency",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.currency"),
            "pur_audit_user",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.pur_audit_user"),
            "budget_number",$.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.budget_number")
        )
        for (var k in check_map) {
            if (common.isNullOrEmptyNew(settlement[k])){
               throw $.getProject().getMessageSourceAccessor().getMessage("response.check_generate_checkbook_param.filed_empty_no_checkbook", [settlement.shipment_no,check_map[k]], "默认内容");
            }
        }
    }

}


function getFieldStr(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}


//结算单-费用分摊
actions.tm_settlement_cost_share = function($,namespace,request,response){
  logmsg("========tm_settlement_cost_share============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选结算单操作'
  }else {
    common.shareTmSettlementCost($,rows);
  }
  response.code = 'none';
  response.message = '操作成功';
  logmsg("========tm_settlement_cost_share=============end==========")
}

//结算单分摊公共方法
common.shareTmSettlementCost = function($,settlementList,queryServiceA){
  if (!common.isNullOrEmpty($)) {
    queryServiceA = $.queryService
  }
  // 1、数据校验
  if (common.isNullOrEmpty(settlementList)) {
    throw '请选择结算单进行分摊'
  }
  if (settlementList.length <= 0) {
      throw '请选择结算单进行分摊'
  }

  // 2、声明变量并处理数据
  var settlementIdList = common.arrayList();//所有结算单ID
  var shipmentNoList = common.arrayList();//所有运单号
  var shipmentNoStr = '';
  var shipmentLineMapByBs = common.hashMap();//按运单号为纬度的运单明细数据
  var settlementCostMapByBs = common.hashMap();//按运单号为纬度的费用明细数据

  var errorBsNoList = common.arrayList();
  for (var i = 0; i < settlementList.length; i++) {
    if (!common.isNullOrEmpty(settlementList[i].checkbook_ids)) {
      errorBsNoList.add(settlementList[i].shipment_no)
    }else {
      settlementIdList.add(settlementList[i].id);
      shipmentNoList.add(settlementList[i].shipment_no);
      shipmentNoStr = getFieldStr(shipmentNoStr, settlementList[i].shipment_no)
    }
  }
  if (errorBsNoList.length > 0) {
    throw '结算单'+ errorBsNoList + '已生成对账单，无法重新分摊'
  }
  var shipmentLineSql = "select ac_set,shipment_no,sum(net_weight) as sum_weight from tri_tm_shipment_line where shipment_no IN ("+ shipmentNoStr +") and scp_deleted <> 'Y' group by ac_set,shipment_no"
  logmsg("=========shipmentLineSql=========" + shipmentLineSql)
  var shipmentLineList = queryServiceA.jdbcTemplate.queryForList(shipmentLineSql);
  var settlementCostList = queryServiceA.select("tm_settlement_cost").in("settlement_id",settlementIdList).findAll();

  for (var i = 0; i < shipmentLineList.length; i++) {
    if (!shipmentLineMapByBs.get(shipmentLineList[i].shipment_no)) {
      var list = common.arrayList();
      list.add(shipmentLineList[i]);
      shipmentLineMapByBs.put(shipmentLineList[i].shipment_no,list)
    }else {
      shipmentLineMapByBs.get(shipmentLineList[i].shipment_no).add(shipmentLineList[i]);
    }
  }

  for (var i = 0; i < settlementCostList.length; i++) {
    if (!settlementCostMapByBs.get(settlementCostList[i].shipment_no)) {
      var list = common.arrayList();
      list.add(settlementCostList[i]);
      settlementCostMapByBs.put(settlementCostList[i].shipment_no,list)
    }else {
      settlementCostMapByBs.get(settlementCostList[i].shipment_no).add(settlementCostList[i]);
    }
  }

  //3、循环结算单，分别处理分摊
  var shipmentLineMapByBlNo = common.hashMap();
  var checkMap4BlNo = common.hashMap();
  var isCmbuOverseaFailShipmentNoList = common.arrayList();
  for (var i = 0; i < settlementList.length; i++) {
    var tm_settlement_cost_share_insert_data_list = common.arrayList();
    var settlementData = settlementList[i];
    var checkMap4BlNoKey = settlementData.bl_no+'-'+settlementData.shipment_type;
    var order_type = settlementList[i].order_type;
    var execute_bu = settlementList[i].execute_bu;
    var isCmbuOversea = false;
    if (execute_bu == 'CMBU' && order_type.toString().indexOf('国际') >= 0) {
      isCmbuOversea = true;
    }
    var shipment_no = settlementList[i].shipment_no;
    var bl_no = settlementList[i].bl_no;
    var shipmentLineDataList = shipmentLineMapByBs.get(settlementData.shipment_no)
    var settlementCostDataList = settlementCostMapByBs.get(settlementData.shipment_no)

    // 3.1、判断本结算单是否具备分摊条件
    var shareFlagMap = common.checkShareTmSettlementCost($, settlementData, shipmentLineDataList);
    var shareFlag = shareFlagMap.shareFlag;//是否可分摊
    var totalWeight = shareFlagMap.totalWeight;//运单明细的总净重
    var failReason = shareFlagMap.failReason;//失败原因
    var shareProportionDataList = shareFlagMap.shareProportionDataList;//有加成比例的运单行数据
    if (!shareFlag) {
      checkMap4BlNo.put(checkMap4BlNoKey, failReason);
    }

    for (var j = 0; j < settlementCostDataList.length; j++) {
      var settlementCostData = settlementCostDataList[j];
      //3.2、执行分摊
      if (!shareFlag) {
        //3.2.1、本结算单不具备分摊条件，则不区分费用类型，全部使用头上的账套信息
        //不具备分摊条件分两种情况：无运单明细、运单明细缺失数据
        if (failReason == 'noBsLineData' || !isCmbuOversea) {
          //无运单明细 或 非CMBU国际业务，直接使用头账套生成分摊结果
          var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
          tm_settlement_cost_share_insert_data_list.add(insertMap);
        }else {
          //CMBU国际业务 且 有运单明细但缺失数据的结算单 不生成分摊结果并记录
          isCmbuOverseaFailShipmentNoList.add(shipment_no);
        }
      }else {
        //3.2.2、本结算单具备分摊条件，则区分费用类型(是否按票费用)，进行分摊
        if (settlementCostData.pricing_method == '按票') {
          //按票计价费用
          if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noBsLineData') {
            //无运单明细 不可分摊 则:不区分业务类型 直接使用头账套生成分摊结果
            var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
            tm_settlement_cost_share_insert_data_list.add(insertMap);
          }else if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noShareData') {
            //运单明细确实数据 不可分摊
            if (!isCmbuOversea) {
              //非CMBU国际业务 直接使用头账套生成分摊结果
              var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
              tm_settlement_cost_share_insert_data_list.add(insertMap);
            }else {
              //CMBU国际业务 不生成分摊结果并记录
              isCmbuOverseaFailShipmentNoList.add(shipment_no);
            }
          }else {
            //本单具备分摊条件，则需要检查整单情况
            if (!shipmentLineMapByBlNo.get(checkMap4BlNoKey)) {
              //无分摊数据，则查询
              var shipmentLineByBlNoSql = "select line.ac_set,bs.bl_no,sum(line.net_weight) as sum_weight from tri_tm_shipment_line line left join tri_tm_shipment bs on bs.id = line.shipment_id where bs.shipment_type = '"+ settlementData.shipment_type +"' and bs.bl_no = '"+ settlementData.bl_no +"' and scp_deleted <> 'Y' group by line.ac_set,bs.bl_no"
              logmsg("=========shipmentLineByBlNoSql=========" + shipmentLineByBlNoSql)
              var shipmentLineByBlNoList = queryServiceA.jdbcTemplate.queryForList(shipmentLineByBlNoSql);
              if (shipmentLineByBlNoList.length <= 0) {
                //无分摊数据，则直接处理
                checkMap4BlNo.put(checkMap4BlNoKey, 'noBsLineData');
              }else {
                //有分摊数据，则检查是否可分摊
                var shareFlagMap1 = common.checkShareTmSettlementCost($, settlementData, shipmentLineByBlNoList);
                if (!shareFlagMap1.shareFlag) {
                  //不可分摊，则直接处理
                  checkMap4BlNo.put(checkMap4BlNoKey, 'noShareData');
                }else {
                  //可分摊，则记录明细数据
                  var shareProportionDataList1 = shareFlagMap1.shareProportionDataList;//有加成比例的运单行数据
                  shipmentLineMapByBlNo.put(checkMap4BlNoKey, shareProportionDataList1);
                }
              }
            }

            if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noBsLineData') {
              //无运单明细 不可分摊 则:不区分业务类型 直接使用头账套生成分摊结果
              var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
              tm_settlement_cost_share_insert_data_list.add(insertMap);
            }else if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noShareData') {
              //运单明细确实数据 不可分摊
              if (!isCmbuOversea) {
                //非CMBU国际业务 直接使用头账套生成分摊结果
                var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
                tm_settlement_cost_share_insert_data_list.add(insertMap);
              }else {
                //CMBU国际业务 不生成分摊结果并记录
                isCmbuOverseaFailShipmentNoList.add(shipment_no);
              }
            }else {
              //处理分摊
              var shareProportionDataList1 = shipmentLineMapByBlNo.get(checkMap4BlNoKey);
              for (var k = 0; k < shareProportionDataList1.length; k++) {
                var ac_set = shareProportionDataList1[k].ac_set;
                var sum_weight = shareProportionDataList1[k].sum_weight;
                var share_proportion = shareProportionDataList1[k].share_proportion;
                var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, share_proportion, ac_set);
                tm_settlement_cost_share_insert_data_list.add(insertMap);
              }
            }
          }
        }else {
          //非按票费用的分摊处理
          for (var k = 0; k < shareProportionDataList.length; k++) {
            var ac_set = shareProportionDataList[k].ac_set;
            var sum_weight = shareProportionDataList[k].sum_weight;
            var share_proportion = shareProportionDataList[k].share_proportion;
            var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, share_proportion, ac_set);
            tm_settlement_cost_share_insert_data_list.add(insertMap);
          }
        }
      }
    }
    //无论分摊失败，均删除本单分摊结果
    queryServiceA.delete("tm_settlement_cost_share").eq("shipment_no", settlementData.shipment_no).execute();
    if (tm_settlement_cost_share_insert_data_list.length > 0) {
      queryServiceA.batchInsert("tm_settlement_cost_share", tm_settlement_cost_share_insert_data_list);
    }
  }
  return isCmbuOverseaFailShipmentNoList;
}

//检查结算单是否具备分摊条件
common.checkShareTmSettlementCost = function($,settlement, shipmentLineDataList){
  var shareFlag = true;
  var totalWeight = 0;
  var failReason = '';
  if (common.isNullOrEmpty(shipmentLineDataList) || shipmentLineDataList.length <= 0) {
    //无明细数据，则无法分摊
    shareFlag = false;
    failReason = 'noBsLineData';
  }else {
    for (var j = 0; j < shipmentLineDataList.length; j++) {
      var weight = shipmentLineDataList[j].sum_weight;//各账套总净重
      var ac_set = shipmentLineDataList[j].ac_set;//账套
      totalWeight = totalWeight + weight;

      if (common.isNullOrEmpty(ac_set) || common.isNullOrEmpty(weight) || weight <= 0) {
        shareFlag = false;
        failReason = 'noShareData';
        break;
      }
    }
    if (totalWeight <= 0) {
      shareFlag = false;
      failReason = 'noShareData';
    }
  }
  //计算分摊比例
  if (shareFlag) {
    for (var i = 0; i < shipmentLineDataList.length; i++) {
      var share_proportion = shipmentLineDataList[i].sum_weight/totalWeight;
      shipmentLineDataList[i].put("share_proportion", share_proportion);
    }
  }
  var shareFlagMap = common.hashMap();
  shareFlagMap.put("shareFlag",shareFlag);
  shareFlagMap.put("totalWeight",totalWeight);
  shareFlagMap.put("failReason",failReason);
  shareFlagMap.put("shareProportionDataList",shipmentLineDataList);
  return shareFlagMap;
}

//创建分摊表数据
common.createTmSettlementCostShareMap = function($, settlementData, settlementCostData, share_proportion, ac_set){
  var insertMap = common.hashMap();
  if (!share_proportion) {
    if (common.isNullOrEmpty(settlementData.clearing_company)) {
      throw '结算单['+ settlementData.shipment_no +']的账套为空'
    }
    insertMap.put("clearing_company_erpid",settlementData.clearing_company_erpid);//结算公司ERPID
    insertMap.put("clearing_company",settlementData.clearing_company);//结算公司
    insertMap.put("clearing_company_name",settlementData.clearing_company_name);//结算公司名称
    share_proportion = 1;
  }else {
    // insertMap.put("clearing_company_erpid",settlementData.clearing_company_erpid);//结算公司ERPID
    insertMap.put("clearing_company",ac_set);//结算公司
    // insertMap.put("clearing_company_name",settlementData.clearing_company_name);//结算公司名称
  }
  var clearing_company_list = $.queryService.select("md_clearing_company").eq("code",insertMap.clearing_company).findAll();
  if(clearing_company_list.size()>0){
      insertMap.put("clearing_company_erpid",clearing_company_list[0].erp_id);//结算公司ERPID
      insertMap.put("clearing_company",clearing_company_list[0].code);//结算公司
      insertMap.put("clearing_company_name",clearing_company_list[0].name);//结算公司名称
  }
  insertMap.put("share_proportion",share_proportion);//分摊比例
  insertMap.put("settlement_id",settlementData.id);//结算单ID
  insertMap.put("shipment_no",settlementData.shipment_no);//运单号
  insertMap.put("bl_no",settlementData.bl_no);//提单号
  insertMap.put("booking_no",settlementData.booking_no);//订舱号

  insertMap.put("execute_bu",settlementCostData.execute_bu);//执行BU
  insertMap.put("cost_classification",settlementCostData.cost_classification);//费用分类
  insertMap.put("rate_item",settlementCostData.rate_item);//费用类型
  insertMap.put("cost",settlementCostData.cost*share_proportion);//金额
  insertMap.put("currency",settlementCostData.currency);//币种
  insertMap.put("original_cost",settlementCostData.cost);//原始金额
  insertMap.put("exchange_rate",settlementCostData.exchange_rate);//汇率
  insertMap.put("pricing_method",settlementCostData.pricing_method);//计价方式
  insertMap.put("is_hb",settlementCostData.is_hb);//是否后补标识
  insertMap.put("settlement_cost_id",settlementCostData.id);//费用明细的id
  return insertMap;
}
/*生成对账单的公共方法*/
common.tm_checkbook_create=function ($,order_type,execute_bu){
    var checkbook_add_type=order_type.indexOf("国内")>=0?"2":"3"
    logmsg("---checkbook_add_type"+checkbook_add_type)
    var settle_id_list=common.arrayList()
    if(checkbook_add_type=="2"){
        //更新所有没生成过对账单且没标记的 审批通过的 费用不为0的 不是优惠价格的 国内费用数据的CHECKBOOK标记2
        var settlement_list=$.queryService.select("tm_settlement").isNull("checkbook_mark").eq("audit_status", "TRINA.SH_FIN_APPROVED").llike("order_type","国内").eq("execute_bu",execute_bu).findAll("id","shipment_no","bl_no","inco_term","version")
        var settlement_list2=$.queryService.select("tm_settlement_cost_with_settlement").isNull("checkbook").isNotNull("sp__checkbook_mark").eq("st__audit_status", "TRINA.SH_FIN_APPROVED").llike("sp__order_type","国内").eq("sp__execute_bu",execute_bu).findAll("sp__id","sp__shipment_no","sp__bl_no","sp__inco_term","sp__version")
        if(settlement_list2.size()>0){
            settlement_list2.forEach(function (st){
                var map=common.hashMap()
                map.put("id",st.sp__id)
                map.put("shipment_no",st.sp__shipment_no)
                map.put("bl_no",st.sp__bl_no)
                map.put("inco_term",st.sp__inco_term)
                map.put("version",st.sp__version)
                settlement_list.add(map)
            })
        }
        if(settlement_list.size()>0){
            //校验是否满足生成对账单条件
            settle_id_list=common.checkSettlementApproveAll($,settlement_list,execute_bu)
        }
        if(settle_id_list.size()>0){
            common.updateSettlementCostCheckbook($,settle_id_list,checkbook_add_type)
            var sql="update tri_tm_settlement_cost_share set checkbook='2' where settlement_cost_id in (select id from tri_tm_settlement_cost where checkbook='2') and checkbook is null"
            $.queryService.jdbcTemplate.update(sql);
        }
    }else if(checkbook_add_type=="3"){
        //更新所有没生成过对账单且没标记的 审批通过的 费用不为0的 不是优惠价格的 海外费用数据的CHECKBOOK标记3
        var settlement_list=$.queryService.select("tm_settlement").isNull("checkbook_mark").eq("execute_bu",execute_bu).eq("audit_status", "TRINA.SH_FIN_APPROVED").llike("order_type","国际").findAll("id","shipment_no","bl_no","inco_term","version")
        //可能存在生成对账单后补费用的情况
        var settlement_list2=$.queryService.select("tm_settlement_cost_with_settlement").isNull("checkbook").isNotNull("sp__checkbook_mark").eq("st__audit_status", "TRINA.SH_FIN_APPROVED").llike("sp__order_type","国际").eq("sp__execute_bu",execute_bu).findAll("sp__id","sp__shipment_no","sp__bl_no","sp__inco_term","sp__version")
        if(settlement_list2.size()>0){
            settlement_list2.forEach(function (st){
                var map=common.hashMap()
                map.put("id",st.sp__id)
                map.put("shipment_no",st.sp__shipment_no)
                map.put("bl_no",st.sp__bl_no)
                map.put("inco_term",st.sp__inco_term)
                map.put("version",st.sp__version)
                settlement_list.add(map)
            })
        }
        if(settlement_list.size()>0){
            settle_id_list=common.checkSettlementApproveAll($,settlement_list,execute_bu)
        }
        if(settle_id_list.size()>0){
            common.updateSettlementCostCheckbook($,settle_id_list,checkbook_add_type)
            var sql="update tri_tm_settlement_cost_share set checkbook='3' where settlement_cost_id in (select id from tri_tm_settlement_cost where checkbook='3') and checkbook is null"
            $.queryService.jdbcTemplate.update(sql);
        }
    }
    logmsg("=====最终的结算单id为"+settle_id_list)
    common.createCheckbook($, settle_id_list, checkbook_add_type, execute_bu,settlement_list)
}
/*匹配结算单明细的税率、会计科目、erp费用类型*/
common.match_tax_rate_erp_type=function ($,settlement_cost_list,execute_bu){
    if(execute_bu=='MMBU'){
        execute_bu='CMBU'
    }
    var tax_rate_list= $.queryService.select("md_base_data").eq("query_type","EXPENSE_TAXRATE").eq("execute_bu",execute_bu).findAll()
    var cost_center_list= $.queryService.select("md_base_data").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("execute_bu",execute_bu).findAll()
    var accessorial_code_list= $.queryService.select("md_base_data").eq("query_type","COST_TYPE_TO_ACCESSORIAL_CODE").eq("execute_bu",execute_bu).findAll()
    var cost_erp_list= $.queryService.select("md_base_data").eq("query_type","COST_TYPE_TO_ERP_TYPE").eq("execute_bu",execute_bu).findAll()
    var cost_attribute_list = $.queryService.select("md_base_data").eq("query_type","COST_TYPE").eq("execute_bu",execute_bu).findAll();
    var cost_center_attribute_map = common.hashMap();  //成本中心属性
    var cost_attribute_map = common.hashMap(); //费用类型
    var erp_type_map = common.hashMap();  //会计科目+ERP类型
    for (var i = 0; i < cost_center_list.length; i++) {
        cost_center_attribute_map.put(cost_center_list[i].sou1,cost_center_list[i].des);
    }
    for (var i = 0; i < cost_attribute_list.length; i++) {
        cost_attribute_map.put(cost_attribute_list[i].sou1,cost_attribute_list[i]);
    }
    for (var i = 0; i < cost_erp_list.length; i++) {
        erp_type_map.put(cost_erp_list[i].sou1+cost_erp_list[i].sou2,cost_erp_list[i].sou3+'||'+cost_erp_list[i].des);
    }
    settlement_cost_list.forEach(function (settlement_cost){
      if (!common.isNullOrEmpty(settlement_cost.checkbook)) {
        throw '结算单['+ settlement_cost.sp__shipment_no +']下勾选的分摊结果存在已生成对账单的数据，无法重新匹配数据'
      }
        //增加如果为空使用运单上的成本中心
        // if(common.isNullOrEmpty(settlement_cost.sp__cost_center)){
        // }
        settlement_cost.cost_center=settlement_cost.sp__cost_center
        //如果账套有值、erpid没值则重新更新
        if(common.isNullOrEmpty(settlement_cost.clearing_company_erpid) && !common.isNullOrEmpty(settlement_cost.clearing_company)){
            var clearing_company_list = $.queryService.select("md_clearing_company").eq("code",settlement_cost.clearing_company).findAll("erp_id","name");
            if(clearing_company_list.size()>0){
                settlement_cost.put("clearing_company_erpid",clearing_company_list[0].erp_id);//结算公司ERPID
                settlement_cost.put("clearing_company_name",clearing_company_list[0].name);//结算公司名称
            }
        }
        settlement_cost.inner_clearing_company=settlement_cost.sp__inner_clearing_company;
        logmsg("settlement_cost.inner_clearing_company=======" + settlement_cost.inner_clearing_company);
        logmsg("settlement_cost.sp__inner_clearing_company=======" + settlement_cost.sp__inner_clearing_company);
        if(!common.isNullOrEmpty(settlement_cost.inner_clearing_company)){
            var clearing_company_list = $.queryService.select("md_clearing_company").eq("code",settlement_cost.inner_clearing_company).findAll("erp_id","name","code");
            if(clearing_company_list.size()>0){
                settlement_cost.put("inner_clearing_company_erpid",clearing_company_list[0].erp_id);//结算公司ERPID
                settlement_cost.put("inner_clearing_company",clearing_company_list[0].code);//结算公司名称
            }
        }
        if(execute_bu=='CMBU'){
            //匹配税率
            tax_rate_list.forEach(function (tax){
                if(tax.sou1==settlement_cost.rate_item && tax.sou2==settlement_cost.currency){
                    settlement_cost.tax_rate=tax.des
                }
            })
            var cost_center=settlement_cost.cost_center
            if(settlement_cost.sp__inco_term=='FOB' && settlement_cost.sp__hainan_occupation_quota==1){
                cost_center=settlement_cost.sp__cost_center
            }
            var cc_type=""
            cost_center_list.forEach(function (cost_c){
                if(cost_c.sou1==cost_center){
                    cc_type=cost_c.des
                }
            })
            logmsg("====成本中心属性为"+cc_type)
            //匹配erp_type
            cost_erp_list.forEach(function (cost_erp){
                if(cost_erp.sou1==settlement_cost.rate_item && cost_erp.sou2==cc_type){
                    settlement_cost.erp_cost_type=cost_erp.des
                }
            })
            //匹配会计科目
            accessorial_code_list.forEach(function (accessorial_code){
                if(accessorial_code.sou1==settlement_cost.rate_item && accessorial_code.sou2==cc_type){
                    settlement_cost.accounting_subject=accessorial_code.des
                }
            })
        }else if(execute_bu=='ESBU'){
            //匹配税率
            tax_rate_list.forEach(function (tax){
                if(tax.sou1==settlement_cost.rate_item && tax.sou2==settlement_cost.currency){
                    settlement_cost.tax_rate=tax.des
                }
            })
            var cost_center=settlement_cost.cost_center
            var cc_type=""
            cost_center_list.forEach(function (cost_c){
                if(cost_c.sou1==cost_center){
                    cc_type=cost_c.des
                }
            })
            logmsg("====成本中心属性为"+cc_type)
            //匹配erp_type
            cost_erp_list.forEach(function (cost_erp){
                if(cost_erp.sou1==settlement_cost.rate_item && cost_erp.sou2==cc_type){
                    settlement_cost.erp_cost_type=cost_erp.des
                }
            })
            //匹配会计科目
            accessorial_code_list.forEach(function (accessorial_code){
                if(accessorial_code.sou1==settlement_cost.rate_item && accessorial_code.sou2==cc_type){
                    settlement_cost.accounting_subject=accessorial_code.des
                }
            })
            if(settlement_cost.clearing_company=='TES(CZ)' && settlement_cost.cost_center=='0'){
               var tes_cs_config= $.queryService.select("md_base_data").eq("query_type","TES(CZ)默认储能成本中心").eq("execute_bu","ESBU").find()
               settlement_cost.accounting_subject=tes_cs_config.des
            }
        }else if(execute_bu=='TBU'){
            var cost_center_attribute=cost_center_attribute_map.get(settlement_cost.cost_center)
            if(common.isNullOrEmpty(cost_attribute_map.get(settlement_cost.rate_item))){
                throw '系统参数[COST_TYPE]未配置'+settlement_cost.rate_item+"的费用类型,请检查"
            }
            var aaa=erp_type_map.get(cost_attribute_map.get(settlement_cost.rate_item).des+cost_center_attribute)
            settlement_cost.accounting_subject=(common.isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
            settlement_cost.erp_cost_type = (common.isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型
            var tax_rate =  cost_attribute_map.get(settlement_cost.rate_item).sou3;  //税率
            tax_rate = common.isNullOrEmpty(tax_rate) ? '0' : tax_rate;  //税率
            if (settlement_cost.currency != 'CNY' && settlement_cost.currency != 'RMB') {
                tax_rate = '0'
            }
            settlement_cost.tax_rate=tax_rate
        }


    })
    logmsg("====要更新的列表值为"+common.toJson(settlement_cost_list))
    $.queryService.batchUpdate("tm_settlement_cost_share", settlement_cost_list,"tax_rate","erp_cost_type","accounting_subject","cost_center","clearing_company_erpid","clearing_company_name","inner_clearing_company_erpid","inner_clearing_company")
}
//结算单-打开修改明细账套的panel
actions.tm_ac_Set_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    // var row=rows[0]
    var shipmentNoList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      shipmentNoList.add(rows[i].shipment_no)
    }
    //构造panel的空数组数据
    var list=$.queryService.select("tm_shipment_line").ne("scp_deleted","Y").in("shipment_no",shipmentNoList).orderBy("insert_date", "DESC").findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'ShipmentLineUpdatePanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'ShipmentLineUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//结算单-打开修改明细账套的panel1
actions.tm_ac_Set_BatchUpdateOpenPanel1 = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("============rows============" + rows);
  logmsg("============aux============" + aux);

  var shipmentLineUpdatePanel = aux.shipmentLineUpdatePanel;
  if (common.isNullOrEmpty(shipmentLineUpdatePanel) || shipmentLineUpdatePanel.length <= 0) {
    throw '请勾选对应运单明细'
  }
  var map = common.hashMap();
  map.put("clearing_company",null);
  map.put("clearing_company_name",null);
  map.put("clearing_company_erp_id",null);
  logmsg("============map============" + map);
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
      'name': 'ShipmentLineUpdatePanel1',
      'value': map
  })
  response.appendData(common.arrayList({
      'rawEventName': 'ShipmentLineUpdatePanel1.showDialog',
      'rawEventData': 'data'
  }))
}

//结算单-打开修改明细账套的panel确认按钮
actions.ShipmentLineUpdatePanel1Submit = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("============rows============" + rows);
  logmsg("============aux============" + aux);

  var shipmentLineUpdatePanel = aux.shipmentLineUpdatePanel;
  var panelData = aux.panelData;
  logmsg("============shipmentLineUpdatePanel============" + shipmentLineUpdatePanel);
  logmsg("============panelData============" + panelData);

  if (common.isNullOrEmpty(panelData)) {
    throw '请选择要修改的结算公司'
  }else {
    if (common.isNullOrEmpty(panelData.clearing_company)) {
      throw '请选择要修改的结算公司'
    }
  }

  var shipmentLineIdList = common.arrayList();
  var shipment_no_set= new java.util.HashSet();
  for (var i = 0; i < shipmentLineUpdatePanel.length; i++) {
    shipmentLineIdList.add(shipmentLineUpdatePanel[i].id);
  }
  $.queryService.createUpdate("tm_shipment_line").in("id",shipmentLineIdList).set("ac_set",panelData.clearing_company).update()
    var line_list=$.queryService.select("tm_shipment_line").in("id",shipmentLineIdList).findAll("shipment_no")
    line_list.forEach((function (line){
        shipment_no_set.add(line.shipment_no)
    }))
    var shipmentNoList = common.arrayList();
     shipment_no_set.forEach(function (set){
         shipmentNoList.add(set)
     })
    rows=$.queryService.select("tm_settlement_query").in("shipment_no",shipmentNoList).findAll()
    var settlementIdList = common.arrayList();

    var blNoByLaneTypeForSettlementIdMap = common.hashMap();//按提单号、运输段类型分组
  for (var i = 0; i < rows.length; i++) {
    settlementIdList.add(rows[i].id)

    var row = rows[i];
    //获取按提单号、运输段类型分组情况
    if (!blNoByLaneTypeForSettlementIdMap[row.shipment_type]) {
      var groupMap = common.hashMap();
      var blNoList = common.arrayList();
      var settlementIdList = common.arrayList();
      blNoList.add(row.bl_no);
      settlementIdList.add(row.id);
      groupMap.put("blNoList", blNoList);
      groupMap.put("settlementIdList", settlementIdList);
      blNoByLaneTypeForSettlementIdMap.put(row.shipment_type, groupMap);
    }else {
      blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("blNoList").add(row.bl_no);
      blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("settlementIdList").add(row.id);
    }
  }

  //250918 gaoyang 修改账套时判断是否存在未勾选结算单有按票费用，是则判断其状态是否为二级财务通过，是则报错，否则自动分摊
  var noHbAuditSeNoList = common.arrayList();//非后补费用对应二级财务审批通过的结算单运单号
  var isHbAuditSeNoList = common.arrayList();//后补费用被二级财务通过对应的结算单运单号
  var noProblemScList = common.arrayList();//可以被自动分摊的按票计费的费用明细数据
  var noProblemScIdList = common.arrayList();//可以被自动分摊的按票计费的费用明细ID数据
  for (var key in blNoByLaneTypeForSettlementIdMap) {
    if (!common.isNullOrEmpty(key)) {
      var groupMap = blNoByLaneTypeForSettlementIdMap.get(key)
      if (!common.isNullOrEmpty(groupMap)) {
        var blNoList = groupMap.get("blNoList")
        var settlementIdList = groupMap.get("settlementIdList")
        if (!common.isNullOrEmpty(blNoList) && blNoList.length > 0 && !common.isNullOrEmpty(settlementIdList) && settlementIdList.length > 0) {
          var isRateBsCostFromOtherSettlementList = $.queryService.select("tm_settlement_cost_head_query").eq("sp__shipment_type", key).in("sp__bl_no", blNoList).notIn("sp__id", settlementIdList).eq("pricing_method", "按票").findAll();
          if (isRateBsCostFromOtherSettlementList.length > 0) {
            for (var i = 0; i < isRateBsCostFromOtherSettlementList.length; i++) {
              if (isRateBsCostFromOtherSettlementList[i].is_hb == '1') {
                //后补费用看自己的状态
                if (isRateBsCostFromOtherSettlementList[i].settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].audit_status == 'TRINA.SH_FIN_APPROVED') {
                  isHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                }else {
                  noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                  noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                }
              }else {
                //非后补看对应结算单的状态
                if (isRateBsCostFromOtherSettlementList[i].sp__settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].sp__audit_status == 'TRINA.SH_FIN_APPROVED') {
                  noHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                }else {
                  noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                  noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                }
              }
            }
          }
        }
      }
    }
  }

  var anPiaoErrorMessage = '';
  if (noHbAuditSeNoList.length > 0) {
    anPiaoErrorMessage = '存在无法自动分摊的按票费用，请先将结算单'+noHbAuditSeNoList+'反审核；'
  }
  if (isHbAuditSeNoList.length > 0) {
    anPiaoErrorMessage = (anPiaoErrorMessage == '') ? ('存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核') : (anPiaoErrorMessage+'存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核')
  }
  if (anPiaoErrorMessage != '') {
    throw anPiaoErrorMessage;
  }

  //将未勾选的按票费用进行分摊和匹配预算号处理
  if (noProblemScList.length > 0) {
    var noProblemScExecuteBu = noProblemScList[0].execute_bu;
    common.shareTmSettlementCostForLine($, noProblemScList, null)
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_cost_id",noProblemScIdList).findAll()
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    if (settlement_cost_share_list.length > 0) {
      common.match_tax_rate_erp_type($,settlement_cost_share_list,noProblemScExecuteBu)
      common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,noProblemScExecuteBu)
    }
  }

  try {
      common.shareTmSettlementCost($, rows)
  } catch (e) {
      logmsg("====重新分摊报错:"+e)
  }
  //重新匹配明细税率 会计科目
  var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlementIdList).findAll()
  if(settlement_cost_share_list.size()>0){
      //匹配费用明细税率 会计科目等
      common.match_tax_rate_erp_type($,settlement_cost_share_list,rows[0].execute_bu)
  }

  //CMBU国际业务-拖车段重新匹配出口工厂是否正确
  common.updateSeOrLineAcSetToCheckCmsMatch($, rows)

  //构造panel的空数组数据
  var list=$.queryService.select("tm_shipment_line").in("shipment_no",shipmentNoList).orderBy("insert_date", "DESC").findAll();

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
      'name': 'ShipmentLineUpdatePanel',
      'value': {
          rows: list
      }
  })
  response.appendData(common.arrayList({
      'rawEventName': 'ShipmentLineUpdatePanel.showDialog',
      'rawEventData': 'data'
  }))
}

//结算单-批量更新-确认
actions.tmShipmentLineUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var shipment_line_list=aux.ShipmentLineUpdatePanel.rows
    logmsg("====shipment_line_list为"+common.toJson(shipment_line_list))
    var shipment_no_list = common.arrayList();
    var shipment_no_set = new java.util.HashSet()
    if(shipment_line_list.size()>0){
        //先更新运单明细
        shipment_line_list.forEach(function (shipment_line){
            $.queryService.createUpdate("tm_shipment_line").eq("shipment_line_no",shipment_line.shipment_line_no).set("ac_set",shipment_line.ac_set).set("ac_set_source","手动").update()
            shipment_no_set.add(shipment_line.shipment_no)
        })
    }
    shipment_no_set.forEach(function (set){
        shipment_no_list.add(set)
    })
    var rows=$.queryService.select("tm_settlement_query").in("shipment_no",shipment_no_list).findAll()
    var blNoByLaneTypeForSettlementIdMap = common.hashMap();//按提单号、运输段类型分组
    var settlementIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      settlementIdList.add(rows[i].id)
      var row = rows[i];
      //获取按提单号、运输段类型分组情况
      if (!blNoByLaneTypeForSettlementIdMap[row.shipment_type]) {
        var groupMap = common.hashMap();
        var blNoList = common.arrayList();
        var settlementIdList = common.arrayList();
        blNoList.add(row.bl_no);
        settlementIdList.add(row.id);
        groupMap.put("blNoList", blNoList);
        groupMap.put("settlementIdList", settlementIdList);
        blNoByLaneTypeForSettlementIdMap.put(row.shipment_type, groupMap);
      }else {
        blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("blNoList").add(row.bl_no);
        blNoByLaneTypeForSettlementIdMap.get(row.shipment_type).get("settlementIdList").add(row.id);
      }
    }

    //250918 gaoyang 修改账套时判断是否存在未勾选结算单有按票费用，是则判断其状态是否为二级财务通过，是则报错，否则自动分摊
    var noHbAuditSeNoList = common.arrayList();//非后补费用对应二级财务审批通过的结算单运单号
    var isHbAuditSeNoList = common.arrayList();//后补费用被二级财务通过对应的结算单运单号
    var noProblemScList = common.arrayList();//可以被自动分摊的按票计费的费用明细数据
    var noProblemScIdList = common.arrayList();//可以被自动分摊的按票计费的费用明细ID数据
    for (var key in blNoByLaneTypeForSettlementIdMap) {
      if (!common.isNullOrEmpty(key)) {
        var groupMap = blNoByLaneTypeForSettlementIdMap.get(key)
        if (!common.isNullOrEmpty(groupMap)) {
          var blNoList = groupMap.get("blNoList")
          var settlementIdList = groupMap.get("settlementIdList")
          if (!common.isNullOrEmpty(blNoList) && blNoList.length > 0 && !common.isNullOrEmpty(settlementIdList) && settlementIdList.length > 0) {
            var isRateBsCostFromOtherSettlementList = $.queryService.select("tm_settlement_cost_head_query").eq("sp__shipment_type", key).in("sp__bl_no", blNoList).notIn("sp__id", settlementIdList).eq("pricing_method", "按票").findAll();
            if (isRateBsCostFromOtherSettlementList.length > 0) {
              for (var i = 0; i < isRateBsCostFromOtherSettlementList.length; i++) {
                if (isRateBsCostFromOtherSettlementList[i].is_hb == '1') {
                  //后补费用看自己的状态
                  if (isRateBsCostFromOtherSettlementList[i].settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].audit_status == 'TRINA.SH_FIN_APPROVED') {
                    isHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                  }else {
                    noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                    noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                  }
                }else {
                  //非后补看对应结算单的状态
                  if (isRateBsCostFromOtherSettlementList[i].sp__settlement_stage == 'TRINA.SH_FIN_APPROVED' || isRateBsCostFromOtherSettlementList[i].sp__audit_status == 'TRINA.SH_FIN_APPROVED') {
                    noHbAuditSeNoList.add(isRateBsCostFromOtherSettlementList[i].shipment_no)
                  }else {
                    noProblemScList.add(isRateBsCostFromOtherSettlementList[i])
                    noProblemScIdList.add(isRateBsCostFromOtherSettlementList[i].id)
                  }
                }
              }
            }
          }
        }
      }
    }

    var anPiaoErrorMessage = '';
    if (noHbAuditSeNoList.length > 0) {
      anPiaoErrorMessage = '存在无法自动分摊的按票费用，请先将结算单'+noHbAuditSeNoList+'反审核；'
    }
    if (isHbAuditSeNoList.length > 0) {
      anPiaoErrorMessage = (anPiaoErrorMessage == '') ? ('存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核') : (anPiaoErrorMessage+'存在无法自动分摊的按票后补费用，请先将后补费用'+ isHbAuditSeNoList +'反审核')
    }
    if (anPiaoErrorMessage != '') {
      throw anPiaoErrorMessage;
    }

    //将未勾选的按票费用进行分摊和匹配预算号处理
    if (noProblemScList.length > 0) {
      var noProblemScExecuteBu = noProblemScList[0].execute_bu;
      common.shareTmSettlementCostForLine($, noProblemScList, null)
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_cost_id",noProblemScIdList).findAll()
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      if (settlement_cost_share_list.length > 0) {
        common.match_tax_rate_erp_type($,settlement_cost_share_list,noProblemScExecuteBu)
        common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,noProblemScExecuteBu)
      }
    }
    try {
        common.shareTmSettlementCost($, rows)
    } catch (e) {
        logmsg("====重新分摊报错:"+e)
    }
    //重新匹配明细税率 会计科目
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlementIdList).findAll()
    if(settlement_cost_share_list.size()>0){
        //匹配费用明细税率 会计科目等
        common.match_tax_rate_erp_type($,settlement_cost_share_list,rows[0].execute_bu)
        var check_map=common.hashMap()
        var check_map2=common.hashMap()
        common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,rows[0].execute_bu)
    }

    //CMBU国际业务-拖车段重新匹配出口工厂是否正确
    common.updateSeOrLineAcSetToCheckCmsMatch($, rows)
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_sp_BatchUpdateOpenPanel.update_success");
}
//组件国际自动生成对账单
actions.cmbu_oversea_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国际', 'CMBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }


}
//组件国内自动生成对账单
actions.cmbu_inland_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国内', 'CMBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }


}

//支架国内自动生成对账单
actions.tbu_inland_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国内', 'TBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }


}

//支架国际自动生成对账单
actions.tbu_oversea_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国际', 'TBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }


}

//主材国内自动生成对账单
actions.mmbu_inland_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国内', 'MMBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }


}
//后补费用明细-承运商审批
actions.tm_ser_audit_for_hb = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    var nowdate = $.now();
    var user=$.userName

    // 1、按订单类型分类，并记录gid
    var settlement_cost_id_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var execute_bu=rows[0].execute_bu
    var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选
    logmsg("==========执行bu为"+execute_bu)
    for(var i=0;i<rows.length;i++) {
      abnormalEventCodeList.add(rows[i].ae__code);
        settlement_cost_id_list.add(rows[i].id)
        settlement_id_list.add(rows[i].settlement_id)
    }
    //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
    common.checkHbSettlementCostAbnormalEvent($, rows);
    // if (abnormalEventCodeList.length > 0 && settlement_cost_id_list.length > 0) {
    //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", settlement_cost_id_list).findAll();
    //   if (costCountCheckList.length > 0) {
    //     var abnormalEventCodeSet = new java.util.HashSet();
    //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
    //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
    //     }
    //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
    //   }
    // }else {
    //   throw '出错，请刷新后重试'
    // }
    //调用费用分摊
    try {
        common.shareTmSettlementCostForLine($, rows);
    } catch (e) {
        logmsg("======费用明细分摊报错"+e)
    }
    /*var match_list=common.arrayList()
    rows.forEach(function (se){
        if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
            match_list.add(se)
        }
    })
    //匹配费用明细税率 会计科目等
    if(match_list.size()>0){
        common.match_tax_rate_erp_type($,match_list,execute_bu)
    }*/
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=="CMBU" || execute_bu=="MMBU"){
        logmsg("==========组件bu进来了"+execute_bu)

    }else if(execute_bu=="TBU"){

    }else if(execute_bu=="ESBU"){

    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
        .set("audit_status", "TRINA.SH_SERV_APPROVED")
        .set("settlement_stage", "TRINA.LOG_AUDIT")
        .set("serv_audit_user",user)
        .set("serv_audit_time",nowdate)
        .update()

    tm_settlement_hb_record($,rows,"TRINA.SH_SERV_APPROVED","TRINA.SER_AUDIT","TRINA.LOG_AUDIT",user,null,execute_bu);
    response.code = 'none'
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");

}
//后补费用明细-物流审批
actions.tm_log_audit_for_hb = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user=$.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status
    var updateCusRowsList = common.arrayList();
    var updatePurRowsList = common.arrayList();
    var updateCusIdList = common.arrayList();
    var updatePurIdList = common.arrayList();
    var reject_id_list = common.arrayList();//驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
    var reject_bsNo_set = new java.util.HashSet();;//驳回至承运商时，记录运单号，用于重新汇总运单头上的总费用字段
    var execute_bu=rows[0].execute_bu
    var overseaIdList = common.arrayList();
    var settlement_id_list = common.arrayList();
    var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选-驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
    var seCostIdList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选
    for (var i = 0; i < rows.length; i++) {
      abnormalEventCodeList.add(rows[i].ae__code);
      seCostIdList.add(rows[i].id);
        settlement_id_list.add(rows[i].settlement_id)
        if (rows[i].sp__order_type.indexOf("国内")>=0) {
        }else {
            overseaIdList.add(rows[i].id)
        }
        if (status==1){
            //审核通过
            rows[i].audit_status = "TRINA.SH_LOG_APPROVED";
            rows[i].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_date = nowdate;
            updateCusIdList.add(rows[i].id)
            updateCusRowsList.add(rows[i])
        }else{
            // 3、审批驳回
            if (common.isNullOrEmpty(aux.remark)) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.rehect_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_LOG_REJECT";
            rows[i].settlement_stage = "TRINA.SER_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_time = nowdate;
            reject_id_list.add(rows[i].id)
            if (!common.isNullOrEmpty(rows[i].shipment_no)) {
              reject_bsNo_set.add(rows[i].shipment_no)
            }
        }
    }
    //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
    common.checkHbSettlementCostAbnormalEvent($, rows);
    // if (abnormalEventCodeList.length > 0 && seCostIdList.length > 0) {
    //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", seCostIdList).findAll();
    //   if (costCountCheckList.length > 0) {
    //     var abnormalEventCodeSet = new java.util.HashSet();
    //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
    //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
    //     }
    //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
    //   }
    // }else {
    //   throw '出错，请刷新后重试'
    // }
    if(status==1){
        common.check_all_settlement_shared($,seCostIdList,true)
    }
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=='CMBU'){
        if(status==1){
            //组件
            var tmsBasemodelList=$.queryService.select("md_expense_details_query").eq("execute_bu",execute_bu).findAll();
            var checkList = common.arrayList();
            for (var mm = 0; mm < tmsBasemodelList.length; mm++) {
                checkList.add(tmsBasemodelList[mm].des)
            }
            for (var j = 0; j < rows.length; j++) {
                /*var cu_flag=true
                for (var mm = 0; mm < tmsBasemodelList.length; mm++) {
                    if(rows[j].rate_item==tmsBasemodelList[mm].des){
                        cu_flag=false
                    }
                }
                if(!cu_flag){
                    rows[j].audit_status = "TRINA.SH_LOG_APPROVED";
                    rows[j].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
                    rows[j].log_audit_user = user;
                    rows[j].log_audit_date = nowdate;
                    updateCusIdList.add(rows[j].id);
                    updateCusRowsList.add(rows[j])
                }else{
                    rows[j].audit_status = "TRINA.SH_LOG_APPROVED";
                    rows[j].settlement_stage = "TRINA.PUR_AUDIT";
                    rows[j].log_audit_user = user;
                    rows[j].log_audit_date = nowdate;
                    updatePurIdList.add(rows[j].id);
                    updatePurRowsList.add(rows[j])
                }*/
                rows[j].audit_status = "TRINA.SH_LOG_APPROVED";
                rows[j].settlement_stage = "TRINA.PUR_AUDIT";
                rows[j].log_audit_user = user;
                rows[j].log_audit_date = nowdate;
                updatePurIdList.add(rows[j].id);
                updatePurRowsList.add(rows[j])
            }
        }


    }else if(execute_bu=='TBU' || execute_bu=='ESBU'){
        //支架
        if (status==1) {
            // 2、审批通过
            // 2.1、物流审批，国际支架业务，判断是否进入单证关务审批--基础数据校验
            var tmsBasemodelList=$.queryService.select("md_expense_details_query").eq("execute_bu",execute_bu).findAll();
            var checkList = common.arrayList();
            for (var i = 0; i < tmsBasemodelList.length; i++) {
                checkList.add(tmsBasemodelList[i].des)
            }
            var customsUpdateIdList = common.arrayList();
            if (overseaIdList.length > 0) {
                customsUpdateIdList = $.queryService.select("tm_settlement_cost").in("id",overseaIdList).in("rate_item",checkList).findAll("id");
            }
            // 2.2、根据查询到的需要关务单证审批的shipment_gid，分别处理勾选数据
            for (var k = 0; k < rows.length; k++) {
                var flag = false;
                for (var mm = 0; mm < customsUpdateIdList.length; mm++) {
                    if (rows[k].id == customsUpdateIdList[mm].id || rows[k].id.toString() == customsUpdateIdList[mm].id.toString()) {
                        flag = true;
                        break;
                    }
                }
                if (flag) {
                    rows[k].audit_status = "TRINA.SH_LOG_APPROVED";
                    rows[k].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
                    rows[k].log_audit_user = user;
                    rows[k].log_audit_date = nowdate;
                    updateCusIdList.add(rows[k].id);
                    updateCusRowsList.add(rows[k])
                }else {
                    rows[k].audit_status = "TRINA.SH_LOG_APPROVED";
                    rows[k].settlement_stage = "TRINA.PUR_AUDIT";
                    rows[k].log_audit_user = user;
                    rows[k].log_audit_date = nowdate;
                    updatePurIdList.add(rows[k].id);
                    updatePurRowsList.add(rows[k])
                }
            }
        }
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    //更新
    if (updateCusIdList.length > 0) {
        $.queryService.createUpdate("tm_settlement_cost").in("id",updateCusIdList)
            .set("audit_status", "TRINA.SH_LOG_APPROVED")
            .set("settlement_stage", "TRINA.CUSTOMOS_AUDIT")
            .set("log_audit_user",user)
            .set("log_audit_time",nowdate)
            .update()
    }
    if(reject_id_list.length >0){
        // $.queryService.createUpdate("tm_settlement_cost").in("id",reject_id_list)
        //     .set("audit_status", "TRINA.SH_LOG_REJECT")
        //     .set("settlement_stage", "TRINA.SER_AUDIT")
        //     .set("log_audit_user",user)
        //     .set("log_audit_time",nowdate)
        //     .update()
        //20250917 gaoyang 后补费用驳回至承运商，直接删除费用及分摊结果，回退异常管理状态
        $.queryService.delete("tm_settlement_cost_share").in("settlement_cost_id", reject_id_list).execute();
        $.queryService.delete("tm_settlement_cost").in("id", reject_id_list).execute();
        if (reject_bsNo_set.size() <= 0) {
          throw '出错，请刷新后重试'
        }else {
          var reject_bsNo_list = common.arrayList();
          reject_bsNo_set.forEach(function (rejectBsNo){
            reject_bsNo_list.add(rejectBsNo);
          })
          if (reject_bsNo_list.length > 0) {
            // 2、更新运单金额数据
            var map = common.calculateTotalCost($,reject_bsNo_list,'shipment');
            for (var key1 in map) {
              logmsg("=========key1=======" + key1);
              var exchange_rate_map = map.get(key1).exchange_rate_map
              var currency = map.get(key1).currency
              var total_actual_cost = map.get(key1).total_actual_cost
              var total_base_cost = map.get(key1).total_base_cost
              var total_extra_cost = map.get(key1).total_extra_cost
              var total_adjustment_cost = map.get(key1).total_adjustment_cost
              var total_abnormal_cost = map.get(key1).total_abnormal_cost
              $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no",key1)
              .set("total_actual_cost",total_base_cost)
              .set("total_base_cost",total_base_cost)
              .update();
              $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no",key1)
              .set("currency",currency)
              .set("total_actual_cost",total_actual_cost)
              .set("total_base_cost",total_base_cost)
              .set("total_extra_cost",total_extra_cost)
              .set("total_adjustment_cost",total_adjustment_cost)
              .set("total_abnormal_cost",total_abnormal_cost)
              .update();
              for (var key2 in exchange_rate_map) {
                logmsg("=========key2=======" + key2);
                $.queryService.createUpdate("tm_shipment_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
                $.queryService.createUpdate("tm_settlement_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
              }
            }
          }
        }
        if (abnormalEventCodeList.length <= 0) {
          throw '出错，请刷新后重试'
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", abnormalEventCodeList)
            .set("status", "LogisticsReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("logistics_approver_time", $.now())
            .set("logistics_approver_user_name", $.userName)
            .set("logistics_approver_name",user1)
            .set("logistics_approver_opinion", aux.remark)
            .update();
          //增加异常审批记录
          if (abnormalEventCodeList.length > 0) {
            var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", abnormalEventCodeList).findAll("id", "code", "execute_bu");
            var abnormal_record_list = common.arrayList();
            for (var abi = 0; abi < rebackAbDataList.length; abi++) {
              var abnormal_record_map=common.hashMap()
              abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
              abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
              abnormal_record_map.put("remark",aux.remark)
              abnormal_record_map.put("status","TRINA.SH_LOG_REJECT")
              abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
              abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
              abnormal_record_map.put("audit_user",$.userName)
              abnormal_record_map.put("audit_date",common.now())
              abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
              abnormal_record_map.put("is_hb_reject","1")
              abnormal_record_list.add(abnormal_record_map)
            }
            if(abnormal_record_list.size()>0){
              $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
            }
          }
        }
    }
    if (updatePurIdList.length > 0) {
        $.queryService.createUpdate("tm_settlement_cost").in("id",updatePurIdList)
            .set("audit_status", "TRINA.SH_LOG_APPROVED")
            .set("settlement_stage", "TRINA.PUR_AUDIT")
            .set("log_audit_user",user)
            .set("log_audit_time",nowdate)
            .update()
    }

    if (status == '1') {
      tm_settlement_hb_record($,updateCusRowsList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.CUSTOMOS_AUDIT",user,aux.remark,execute_bu);
      tm_settlement_hb_record($,updatePurRowsList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.PUR_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
    }else {
      tm_settlement_hb_record($,rows,"TRINA.SH_LOG_REJECT","TRINA.LOG_AUDIT","TRINA.SER_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }
}
//后补费用明细-单证/关务审核
actions.tm_cus_audit_for_hb = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user = $.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status
    var reject=aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var settlement_cost_id_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选-驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
    var reject_bsNo_set = new java.util.HashSet();;//驳回至承运商时，记录运单号，用于重新汇总运单头上的总费用字段
    for (var i = 0; i < rows.length; i++) {
        // 1.1、审批通过时构造通过数据
        abnormalEventCodeList.add(rows[i].ae__code);
        settlement_cost_id_list.add(rows[i].id)
        settlement_id_list.add(rows[i].settlement_id)
        if (!common.isNullOrEmpty(rows[i].shipment_no)) {
          reject_bsNo_set.add(rows[i].shipment_no)
        }
        if (status==1) {
            rows[i].audit_status = "TRINA.SH_CUSTOMOS_APPROVED";
            rows[i].settlement_stage = "TRINA.PUR_AUDIT";
            rows[i].cus_doc_audit_user = user;
            rows[i].cus_doc_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_object");
            }
            if (common.isNullOrEmptyNew(aux.remark)) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_CUSTOMOS_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].cus_doc_audit_user = user;
            rows[i].cus_doc_audit_date = nowdate;
        }
    }
    //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
    common.checkHbSettlementCostAbnormalEvent($, rows);
    // if (abnormalEventCodeList.length > 0 && settlement_cost_id_list.length > 0) {
    //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", settlement_cost_id_list).findAll();
    //   if (costCountCheckList.length > 0) {
    //     var abnormalEventCodeSet = new java.util.HashSet();
    //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
    //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
    //     }
    //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
    //   }
    // }else {
    //   throw '出错，请刷新后重试'
    // }
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=='CMBU' || execute_bu=='MMBU'){
        //组件

    }else if(execute_bu=='TBU'){
        //支架
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    // 1.3、校验勾选数据是否全部为单证关务处理阶段
    if (status==1) {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_CUSTOMOS_APPROVED")
            .set("settlement_stage", "TRINA.PUR_AUDIT")
            .set("customs_audit_user",user)
            .set("customs_audit_time",nowdate)
            .update()
    }else {
      if (reject == 'TRINA.SER_AUDIT') {
        ////20250917 gaoyang 后补费用驳回至承运商，直接删除费用及分摊结果，回退异常管理状态
        $.queryService.delete("tm_settlement_cost_share").in("settlement_cost_id", settlement_cost_id_list).execute();
        $.queryService.delete("tm_settlement_cost").in("id", settlement_cost_id_list).execute();
        if (reject_bsNo_set.size() <= 0) {
          throw '出错，请刷新后重试'
        }else {
          var reject_bsNo_list = common.arrayList();
          reject_bsNo_set.forEach(function (rejectBsNo){
            reject_bsNo_list.add(rejectBsNo);
          })
          if (reject_bsNo_list.length > 0) {
            // 2、更新运单金额数据
            var map = common.calculateTotalCost($,reject_bsNo_list,'shipment');
            for (var key1 in map) {
              logmsg("=========key1=======" + key1);
              var exchange_rate_map = map.get(key1).exchange_rate_map
              var currency = map.get(key1).currency
              var total_actual_cost = map.get(key1).total_actual_cost
              var total_base_cost = map.get(key1).total_base_cost
              var total_extra_cost = map.get(key1).total_extra_cost
              var total_adjustment_cost = map.get(key1).total_adjustment_cost
              var total_abnormal_cost = map.get(key1).total_abnormal_cost
              $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no",key1)
              .set("total_actual_cost",total_base_cost)
              .set("total_base_cost",total_base_cost)
              .update();
              $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no",key1)
              .set("currency",currency)
              .set("total_actual_cost",total_actual_cost)
              .set("total_base_cost",total_base_cost)
              .set("total_extra_cost",total_extra_cost)
              .set("total_adjustment_cost",total_adjustment_cost)
              .set("total_abnormal_cost",total_abnormal_cost)
              .update();
              for (var key2 in exchange_rate_map) {
                logmsg("=========key2=======" + key2);
                $.queryService.createUpdate("tm_shipment_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
                $.queryService.createUpdate("tm_settlement_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
              }
            }
          }
        }
        if (abnormalEventCodeList.length <= 0) {
          throw '出错，请刷新后重试'
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", abnormalEventCodeList)
            .set("status", "CustomsReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("customs_approver_time", $.now())
            .set("customs_approver_user_name", $.userName)
            .set("customs_approver_name",user1)
            .set("customs_approver_opinion", aux.remark)
            .update();
          //增加异常审批记录
          if (abnormalEventCodeList.length > 0) {
            var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", abnormalEventCodeList).findAll("id", "code", "execute_bu");
            var abnormal_record_list = common.arrayList();
            for (var abi = 0; abi < rebackAbDataList.length; abi++) {
              var abnormal_record_map=common.hashMap()
              abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
              abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
              abnormal_record_map.put("remark",aux.remark)
              abnormal_record_map.put("status","TRINA.SH_CUSTOMOS_REJECT")
              abnormal_record_map.put("stage1","TRINA.CUSTOMOS_AUDIT")
              abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
              abnormal_record_map.put("audit_user",$.userName)
              abnormal_record_map.put("audit_date",common.now())
              abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
              abnormal_record_map.put("is_hb_reject","1")
              abnormal_record_list.add(abnormal_record_map)
            }
            if(abnormal_record_list.size()>0){
              $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
            }
          }
        }
      }else {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_CUSTOMOS_REJECT")
            .set("settlement_stage", reject)
            .set("customs_audit_user",user)
            .set("customs_audit_time",nowdate)
            .update()
      }
    }
    if (status == '1') {
      tm_settlement_hb_record($,rows,"TRINA.SH_CUSTOMOS_APPROVED","TRINA.CUSTOMOS_AUDIT","TRINA.PUR_AUDIT",user,aux.remark,execute_bu)
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
    }else {
      tm_settlement_hb_record($,rows,"TRINA.SH_CUSTOMOS_REJECT","TRINA.CUSTOMOS_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }
}

//后补费用明细-采购审核
actions.tm_pur_audit_for_hb = function($,namespace,request,response){
    logmsg("========tms_pur_audit============start=========")
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user=$.userName;
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    var status = aux.status;
    var reject = aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var settlement_cost_id_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选-驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
    var reject_bsNo_set = new java.util.HashSet();;//驳回至承运商时，记录运单号，用于重新汇总运单头上的总费用字段
    for (var i = 0; i < rows.length; i++) {
        if (status==1) {
            // 1.1、审批通过时构造通过数据
            rows[i].audit_status = "TRINA.SH_PUR_APPROVED";
            rows[i].settlement_stage = "TRINA.FIN_AUDIT";
            rows[i].pur_audit_user = user;
            rows[i].pur_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_objec");
            }
            if (common.isNullOrEmpty(aux.remark)) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_PUR_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].pur_audit_user = user;
            rows[i].pur_audit_date = nowdate;
        }
        settlement_cost_id_list.add(rows[i].id);
        settlement_id_list.add(rows[i].settlement_id);
        abnormalEventCodeList.add(rows[i].ae__code);
        if (!common.isNullOrEmpty(rows[i].shipment_no)) {
          reject_bsNo_set.add(rows[i].shipment_no)
        }
    }
    //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
    common.checkHbSettlementCostAbnormalEvent($, rows);
    // if (abnormalEventCodeList.length > 0 && settlement_cost_id_list.length > 0) {
    //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", settlement_cost_id_list).findAll();
    //   if (costCountCheckList.length > 0) {
    //     var abnormalEventCodeSet = new java.util.HashSet();
    //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
    //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
    //     }
    //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
    //   }
    // }else {
    //   throw '出错，请刷新后重试'
    // }
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=="CMBU"  || execute_bu=="MMBU"){
        //组件

    }else if(execute_bu=='TBU'){
        //支架
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    if (status==1) {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_PUR_APPROVED")
            .set("settlement_stage", "TRINA.FIN_AUDIT")
            .set("pur_audit_user",user)
            .set("pur_audit_time",nowdate)
            .update()
    }else {
    	if (reject == 'TRINA.SER_AUDIT') {
        ////20250917 gaoyang 后补费用驳回至承运商，直接删除费用及分摊结果，回退异常管理状态
        $.queryService.delete("tm_settlement_cost_share").in("settlement_cost_id", settlement_cost_id_list).execute();
        $.queryService.delete("tm_settlement_cost").in("id", settlement_cost_id_list).execute();
        if (reject_bsNo_set.size() <= 0) {
          throw '出错，请刷新后重试'
        }else {
          var reject_bsNo_list = common.arrayList();
          reject_bsNo_set.forEach(function (rejectBsNo){
            reject_bsNo_list.add(rejectBsNo);
          })
          if (reject_bsNo_list.length > 0) {
            // 2、更新运单金额数据
            var map = common.calculateTotalCost($,reject_bsNo_list,'shipment');
            for (var key1 in map) {
              logmsg("=========key1=======" + key1);
              var exchange_rate_map = map.get(key1).exchange_rate_map
              var currency = map.get(key1).currency
              var total_actual_cost = map.get(key1).total_actual_cost
              var total_base_cost = map.get(key1).total_base_cost
              var total_extra_cost = map.get(key1).total_extra_cost
              var total_adjustment_cost = map.get(key1).total_adjustment_cost
              var total_abnormal_cost = map.get(key1).total_abnormal_cost
              $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no",key1)
              .set("total_actual_cost",total_base_cost)
              .set("total_base_cost",total_base_cost)
              .update();
              $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no",key1)
              .set("currency",currency)
              .set("total_actual_cost",total_actual_cost)
              .set("total_base_cost",total_base_cost)
              .set("total_extra_cost",total_extra_cost)
              .set("total_adjustment_cost",total_adjustment_cost)
              .set("total_abnormal_cost",total_abnormal_cost)
              .update();
              for (var key2 in exchange_rate_map) {
                logmsg("=========key2=======" + key2);
                $.queryService.createUpdate("tm_shipment_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
                $.queryService.createUpdate("tm_settlement_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
              }
            }
          }
        }
        if (abnormalEventCodeList.length <= 0) {
          throw '出错，请刷新后重试'
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", abnormalEventCodeList)
            .set("status", "PurchaseReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("purchase_approver_time", $.now())
            .set("purchase_approver_user_name", $.userName)
            .set("purchase_approver_name",user1)
            .set("purchase_approver_opinion", aux.remark)
            .update();
          //增加异常审批记录
          if (abnormalEventCodeList.length > 0) {
            var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", abnormalEventCodeList).findAll("id", "code", "execute_bu");
            var abnormal_record_list = common.arrayList();
            for (var abi = 0; abi < rebackAbDataList.length; abi++) {
              var abnormal_record_map=common.hashMap()
              abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
              abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
              abnormal_record_map.put("remark",aux.remark)
              abnormal_record_map.put("status","TRINA.SH_PUR_REJECT")
              abnormal_record_map.put("stage1","TRINA.PUR_AUDIT")
              abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
              abnormal_record_map.put("audit_user",$.userName)
              abnormal_record_map.put("audit_date",common.now())
              abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
              abnormal_record_map.put("is_hb_reject","1")
              abnormal_record_list.add(abnormal_record_map)
            }
            if(abnormal_record_list.size()>0){
              $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
            }
          }
        }
      }else {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_PUR_REJECT")
            .set("settlement_stage", reject)
            .set("pur_audit_user",user)
            .set("pur_audit_time",nowdate)
            .update()
      }
    }
    if (status == '1') {
      tm_settlement_hb_record($,rows,"TRINA.SH_PUR_APPROVED","TRINA.PUR_AUDIT","TRINA.FIN_AUDIT",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");
    }else {
      tm_settlement_hb_record($,rows,"TRINA.SH_PUR_REJECT","TRINA.PUR_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success");
    }
}

//后补费用明细--二级财务审核
actions.tm_fin_audit_for_hb = function($,namespace,request,response){
    logmsg("========tms_fin_audit============start=========")
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    logmsg('========aux=============' + aux)
    var nowdate = $.now();
    var user = $.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }

    var status = aux.status;
    var reject = aux.reject;
    var execute_bu=rows[0].execute_bu
    // 1、数据状态校验
    var settlement_cost_id_list = common.arrayList();
    var settlement_id_list = common.arrayList();
    var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选-驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
    var reject_bsNo_set = new java.util.HashSet();;//驳回至承运商时，记录运单号，用于重新汇总运单头上的总费用字段
    for (var i = 0; i < rows.length; i++) {
        if (status==1) {
            // 1.1、审批通过时构造通过数据
            rows[i].audit_status = "TRINA.SH_FIN_APPROVED";
            rows[i].settlement_stage = "TRINA.SH_FIN_APPROVED";
            rows[i].fin_audit_user = user;
            rows[i].fin_audit_date = nowdate;
        }else {
            // 1.2、驳回时校验aux数据，并构造驳回数据
            if (reject == null || reject == '' || reject == undefined) {
                //throw '驳回时，请选择驳回对象'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.choose_reject_objec");
            }
            if (common.isNullOrEmptyNew(aux.remark)) {
                //throw '驳回时，请填写备注'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cus_audit.reject_add_remark");
            }
            rows[i].audit_status = "TRINA.SH_REJECT";
            rows[i].settlement_stage = reject;
            rows[i].fin_audit_user = user;
            rows[i].fin_audit_date = nowdate;
        }
        settlement_cost_id_list.add(rows[i].id);
        settlement_id_list.add(rows[i].settlement_id);
        abnormalEventCodeList.add(rows[i].ae__code);
        if (!common.isNullOrEmpty(rows[i].shipment_no)) {
          reject_bsNo_set.add(rows[i].shipment_no)
        }
    }
    //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
    common.checkHbSettlementCostAbnormalEvent($, rows);
    // if (abnormalEventCodeList.length > 0 && settlement_cost_id_list.length > 0) {
    //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", settlement_cost_id_list).findAll();
    //   if (costCountCheckList.length > 0) {
    //     var abnormalEventCodeSet = new java.util.HashSet();
    //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
    //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
    //     }
    //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
    //   }
    // }else {
    //   throw '出错，请刷新后重试'
    // }
    if(status==1){
        common.check_all_settlement_shared($,settlement_cost_id_list,true)
    }
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_id",settlement_id_list).findAll()
    if(settlement_cost_share_list.size()>0){
        var match_list=common.arrayList()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                match_list.add(se)
            }
        })
        //匹配费用明细税率 会计科目等
        if(match_list.size()>0){
            common.match_tax_rate_erp_type($,match_list,execute_bu)
        }
    }
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    var match_list=common.arrayList()
    settlement_cost_share_list.forEach(function (se){
        if(common.isNullOrEmpty(se.budget_number)){
            match_list.add(se)
        }
    })
    //匹配预算号
    if(match_list.size()>0){
        common.match_budget_id($,match_list,check_map,check_map2,execute_bu)
    }
    if (execute_bu=="CMBU"  || execute_bu=="MMBU"){
        //组件

    }else if(execute_bu=='TBU'){
        //支架
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    if(status==1){
        //匹配之后重新校验
        var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_cost_id",settlement_cost_id_list).findAll()
        settlement_cost_share_list.forEach(function (se){
            if(common.isNullOrEmpty(se.tax_rate) || common.isNullOrEmpty(se.erp_cost_type) || common.isNullOrEmpty(se.accounting_subject)){
                throw  se.shipment_no+'存在税率/erp费用类型/会计科目为空的费用明细,请检查'
            }
            if(common.isNullOrEmpty(se.budget_number) || common.isNullOrEmpty(se.clearing_company_erpid) || common.isNullOrEmpty(se.cost_center)){
                throw  se.shipment_no+'存在预算号/结算公司ERPID/成本中心为空的费用明细,请检查'
            }
            if(common.isNullOrEmpty(se.clearing_company)){
                throw  se.shipment_no+'存在结算公司为空的费用明细,请检查'
            }
        })
    }
    // 1.3、校验勾选数据是否全部为二级财务处理阶段
    if (status==1) {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_FIN_APPROVED")
            .set("settlement_stage", "TRINA.SH_FIN_APPROVED")
            .set("fin2_audit_user",user)
            .set("fin2_audit_time",nowdate)
            .update()
        $.queryService.createUpdate("tm_settlement_cost_share").in("settlement_cost_id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_FIN_APPROVED")
            .set("settlement_stage", "TRINA.SH_FIN_APPROVED")
            .set("fin2_audit_user",user)
            .set("fin2_audit_time",nowdate)
            .update()
    }else {
    	if (reject == 'TRINA.SER_AUDIT') {
        ////20250917 gaoyang 后补费用驳回至承运商，直接删除费用及分摊结果，回退异常管理状态
        $.queryService.delete("tm_settlement_cost_share").in("settlement_cost_id", settlement_cost_id_list).execute();
        $.queryService.delete("tm_settlement_cost").in("id", settlement_cost_id_list).execute();
        if (reject_bsNo_set.size() <= 0) {
          throw '出错，请刷新后重试'
        }else {
          var reject_bsNo_list = common.arrayList();
          reject_bsNo_set.forEach(function (rejectBsNo){
            reject_bsNo_list.add(rejectBsNo);
          })
          if (reject_bsNo_list.length > 0) {
            // 2、更新运单金额数据
            var map = common.calculateTotalCost($,reject_bsNo_list,'shipment');
            for (var key1 in map) {
              logmsg("=========key1=======" + key1);
              var exchange_rate_map = map.get(key1).exchange_rate_map
              var currency = map.get(key1).currency
              var total_actual_cost = map.get(key1).total_actual_cost
              var total_base_cost = map.get(key1).total_base_cost
              var total_extra_cost = map.get(key1).total_extra_cost
              var total_adjustment_cost = map.get(key1).total_adjustment_cost
              var total_abnormal_cost = map.get(key1).total_abnormal_cost
              $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no",key1)
              .set("total_actual_cost",total_base_cost)
              .set("total_base_cost",total_base_cost)
              .update();
              $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no",key1)
              .set("currency",currency)
              .set("total_actual_cost",total_actual_cost)
              .set("total_base_cost",total_base_cost)
              .set("total_extra_cost",total_extra_cost)
              .set("total_adjustment_cost",total_adjustment_cost)
              .set("total_abnormal_cost",total_abnormal_cost)
              .update();
              for (var key2 in exchange_rate_map) {
                logmsg("=========key2=======" + key2);
                $.queryService.createUpdate("tm_shipment_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
                $.queryService.createUpdate("tm_settlement_cost")
                .eq("shipment_no",key1)
                .eq("currency",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
              }
            }
          }
        }
        if (abnormalEventCodeList.length <= 0) {
          throw '出错，请刷新后重试'
        }else {
          $.queryService.createUpdate("tm_abnormal_event")
            .in("code", abnormalEventCodeList)
            .set("status", "FINReject")
            .set("processing_stage", "TRINA.SER_AUDIT")
            .set("fin_approver_time", $.now())
            .set("fin_approver_user_name", $.userName)
            .set("fin_approver_name",user1)
            .set("fin_approver_opinion", aux.remark)
            .update();
          //增加异常审批记录
          if (abnormalEventCodeList.length > 0) {
            var rebackAbDataList = $.queryService.select("tm_abnormal_event").in("code", abnormalEventCodeList).findAll("id", "code", "execute_bu");
            var abnormal_record_list = common.arrayList();
            for (var abi = 0; abi < rebackAbDataList.length; abi++) {
              var abnormal_record_map=common.hashMap()
              abnormal_record_map.put("abnormal_event_id",rebackAbDataList[abi].id)
              abnormal_record_map.put("abnormal_code",rebackAbDataList[abi].code)
              abnormal_record_map.put("remark",aux.remark)
              abnormal_record_map.put("status","TRINA.SH_REJECT")
              abnormal_record_map.put("stage1","TRINA.FIN_AUDIT")
              abnormal_record_map.put("stage2","TRINA.SER_AUDIT")
              abnormal_record_map.put("audit_user",$.userName)
              abnormal_record_map.put("audit_date",common.now())
              abnormal_record_map.put("execute_bu",rebackAbDataList[abi].execute_bu)
              abnormal_record_map.put("is_hb_reject","1")
              abnormal_record_list.add(abnormal_record_map)
            }
            if(abnormal_record_list.size()>0){
              $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
            }
          }
        }
      }else {
        $.queryService.createUpdate("tm_settlement_cost").in("id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_REJECT")
            .set("settlement_stage", reject)
            .set("fin2_audit_user",user)
            .set("fin2_audit_time",nowdate)
            .update()
        $.queryService.createUpdate("tm_settlement_cost_share").in("settlement_cost_id",settlement_cost_id_list)
            .set("audit_status", "TRINA.SH_REJECT")
            .set("settlement_stage", reject)
            .set("fin2_audit_user",user)
            .set("fin2_audit_time",nowdate)
            .update()
      }
    }
    if (status == '1') {
      tm_settlement_hb_record($,rows,"TRINA.SH_FIN_APPROVED","TRINA.FIN_AUDIT","TRINA.SH_FIN_APPROVED",user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");
    }else {
      tm_settlement_hb_record($,rows,"TRINA.SH_REJECT","TRINA.FIN_AUDIT",reject,user,aux.remark,execute_bu);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success");
    }
}

//结算单分摊公共方法-按费用明细纬度
common.shareTmSettlementCostForLine = function($,settlementCostList,queryServiceA){
  logmsg("========shareTmSettlementCostForLine============start=========")
  if (!common.isNullOrEmpty($)) {
    queryServiceA = $.queryService
  }
  // 1、数据校验
  if (common.isNullOrEmpty(settlementCostList)) {
    throw '请选择结算单费用明细进行分摊'
  }
  if (settlementCostList.length <= 0) {
      throw '请选择结算单费用明细进行分摊'
  }

  var settlementIdList = common.arrayList();//所有结算单ID
  var shipmentNoList = common.arrayList();//所有运单号
  var shipmentNoStr = '';
  var shipmentLineMapByBs = common.hashMap();//按运单号为纬度的运单明细数据
  var settlementCostMapByBs = common.hashMap();//按运单号为纬度的费用明细数据

  var errorBsNoList = common.arrayList();
  for (var i = 0; i < settlementCostList.length; i++) {
    if (!common.isNullOrEmpty(settlementCostList[i].checkbook_id)) {
      errorBsNoList.add(settlementCostList[i].shipment_no)
    }else {
      settlementIdList.add(settlementCostList[i].settlement_id);
      shipmentNoList.add(settlementCostList[i].shipment_no);
      shipmentNoStr = getFieldStr(shipmentNoStr, settlementCostList[i].shipment_no)

      if (!settlementCostMapByBs.get(settlementCostList[i].shipment_no)) {
        var list = common.arrayList();
        list.add(settlementCostList[i]);
        settlementCostMapByBs.put(settlementCostList[i].shipment_no,list)
      }else {
        settlementCostMapByBs.get(settlementCostList[i].shipment_no).add(settlementCostList[i]);
      }
    }
  }
  if (errorBsNoList.length > 0) {
    throw '结算单'+ errorBsNoList + '已生成对账单，无法重新分摊'
  }

  var shipmentLineSql = "select ac_set,shipment_no,sum(net_weight) as sum_weight from tri_tm_shipment_line where shipment_no IN ("+ shipmentNoStr +") and scp_deleted <> 'Y' group by ac_set,shipment_no"
  logmsg("=========shipmentLineSql=========" + shipmentLineSql)
  var shipmentLineList = queryServiceA.jdbcTemplate.queryForList(shipmentLineSql);

  for (var i = 0; i < shipmentLineList.length; i++) {
    if (!shipmentLineMapByBs.get(shipmentLineList[i].shipment_no)) {
      var list = common.arrayList();
      list.add(shipmentLineList[i]);
      shipmentLineMapByBs.put(shipmentLineList[i].shipment_no,list)
    }else {
      shipmentLineMapByBs.get(shipmentLineList[i].shipment_no).add(shipmentLineList[i]);
    }
  }

  var settlementList = queryServiceA.select("tm_settlement").in("id", settlementIdList).findAll();


  //3、循环结算单，分别处理分摊
  var shipmentLineMapByBlNo = common.hashMap();
  var checkMap4BlNo = common.hashMap();
  var isCmbuOverseaFailShipmentCostIdList = common.arrayList();
  for (var i = 0; i < settlementList.length; i++) {
    var tm_settlement_cost_share_insert_data_list = common.arrayList();
    var settlementData = settlementList[i];
    var checkMap4BlNoKey = settlementData.bl_no+'-'+settlementData.shipment_type;
    var order_type = settlementList[i].order_type;
    var execute_bu = settlementList[i].execute_bu;
    var isCmbuOversea = false;
    if (execute_bu == 'CMBU' && order_type.toString().indexOf('国际') >= 0) {
      isCmbuOversea = true;
    }
    var shipment_no = settlementList[i].shipment_no;
    var bl_no = settlementList[i].bl_no;
    var shipmentLineDataList = shipmentLineMapByBs.get(settlementData.shipment_no)
    var settlementCostDataList = settlementCostMapByBs.get(settlementData.shipment_no)

    // 3.1、判断本结算单是否具备分摊条件
    var shareFlagMap = common.checkShareTmSettlementCost($, settlementData, shipmentLineDataList);
    var shareFlag = shareFlagMap.shareFlag;//是否可分摊
    var totalWeight = shareFlagMap.totalWeight;//运单明细的总净重
    var failReason = shareFlagMap.failReason;//失败原因
    var shareProportionDataList = shareFlagMap.shareProportionDataList;//有加成比例的运单行数据
    if (!shareFlag) {
      checkMap4BlNo.put(checkMap4BlNoKey, failReason);
    }

    var shareDataCostIdDeleteList = common.arrayList();
    for (var j = 0; j < settlementCostDataList.length; j++) {
      var settlementCostData = settlementCostDataList[j];
      //3.2、执行分摊
      if (!shareFlag) {
        //3.2.1、本结算单不具备分摊条件，则不区分费用类型，全部使用头上的账套信息
        if (failReason == 'noBsLineData' || !isCmbuOversea) {
          //无运单明细 或 非CMBU国际业务，直接使用头账套生成分摊结果
          var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
          tm_settlement_cost_share_insert_data_list.add(insertMap);
        }else {
          //CMBU国际业务 且 有运单明细但缺失数据的结算单 不生成分摊结果并记录
          isCmbuOverseaFailShipmentCostIdList.add(settlementCostData.id);
        }
      }else {
        //3.2.2、本结算单具备分摊条件，则区分费用类型(是否按票费用)，进行分摊
        if (settlementCostData.pricing_method == '按票') {
          //按票计价费用
          if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noBsLineData') {
            //无运单明细 不可分摊 则:不区分业务类型 直接使用头账套生成分摊结果
            var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
            tm_settlement_cost_share_insert_data_list.add(insertMap);
          }else if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noShareData') {
            //运单明细确实数据 不可分摊
            if (!isCmbuOversea) {
              //非CMBU国际业务 直接使用头账套生成分摊结果
              var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
              tm_settlement_cost_share_insert_data_list.add(insertMap);
            }else {
              //CMBU国际业务 不生成分摊结果并记录
              isCmbuOverseaFailShipmentCostIdList.add(settlementCostData.id);
            }
          }else {
            if (!shipmentLineMapByBlNo.get(checkMap4BlNoKey)) {
              //无分摊数据，则查询
              var shipmentLineByBlNoSql = "select line.ac_set,bs.bl_no,sum(line.net_weight) as sum_weight from tri_tm_shipment_line line left join tri_tm_shipment bs on bs.id = line.shipment_id where bs.shipment_type = '"+ settlementData.shipment_type +"' and bs.bl_no = '"+ settlementData.bl_no +"' and scp_deleted <> 'Y' group by line.ac_set,bs.bl_no"
              logmsg("=========shipmentLineByBlNoSql=========" + shipmentLineByBlNoSql)
              var shipmentLineByBlNoList = queryServiceA.jdbcTemplate.queryForList(shipmentLineByBlNoSql);
              if (shipmentLineByBlNoList.length <= 0) {
                //无分摊数据，则直接处理
                checkMap4BlNo.put(checkMap4BlNoKey, 'noBsLineData');
              }else {
                //有分摊数据，则检查是否可分摊
                var shareFlagMap1 = common.checkShareTmSettlementCost($, settlementData, shipmentLineByBlNoList);
                if (!shareFlagMap1.shareFlag) {
                  //不可分摊，则直接处理
                  checkMap4BlNo.put(checkMap4BlNoKey, 'noShareData');
                }else {
                  //可分摊，则记录明细数据
                  var shareProportionDataList1 = shareFlagMap1.shareProportionDataList;//有加成比例的运单行数据
                  shipmentLineMapByBlNo.put(checkMap4BlNoKey, shareProportionDataList1);
                }
              }
            }

            if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noBsLineData') {
              //无运单明细 不可分摊 则:不区分业务类型 直接使用头账套生成分摊结果
              var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
              tm_settlement_cost_share_insert_data_list.add(insertMap);
            }else if (checkMap4BlNo.get(checkMap4BlNoKey) == 'noShareData') {
              //运单明细确实数据 不可分摊
              if (!isCmbuOversea) {
                //非CMBU国际业务 直接使用头账套生成分摊结果
                var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, null, null);
                tm_settlement_cost_share_insert_data_list.add(insertMap);
                }else {
                //CMBU国际业务 不生成分摊结果并记录
                isCmbuOverseaFailShipmentCostIdList.add(settlementCostData.id);
              }
            }else {
              //处理分摊
              var shareProportionDataList1 = shipmentLineMapByBlNo.get(checkMap4BlNoKey);
              for (var k = 0; k < shareProportionDataList1.length; k++) {
                var ac_set = shareProportionDataList1[k].ac_set;
                var sum_weight = shareProportionDataList1[k].sum_weight;
                var share_proportion = shareProportionDataList1[k].share_proportion;
                var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, share_proportion, ac_set);
                tm_settlement_cost_share_insert_data_list.add(insertMap);
                }
            }
          }
        }else {
          //非按票费用的分摊处理
          for (var k = 0; k < shareProportionDataList.length; k++) {
            var ac_set = shareProportionDataList[k].ac_set;
            var sum_weight = shareProportionDataList[k].sum_weight;
            var share_proportion = shareProportionDataList[k].share_proportion;
            var insertMap = common.createTmSettlementCostShareMap($, settlementList[i], settlementCostData, share_proportion, ac_set);
            tm_settlement_cost_share_insert_data_list.add(insertMap);
          }
        }
      }
      //无论分摊失败，均删除本单分摊结果
      shareDataCostIdDeleteList.add(settlementCostData.id)
    }
    if (shareDataCostIdDeleteList.length > 0) {
      queryServiceA.delete("tm_settlement_cost_share").in("settlement_cost_id", shareDataCostIdDeleteList).execute();
    }
    if (tm_settlement_cost_share_insert_data_list.length > 0) {
      queryServiceA.batchInsert("tm_settlement_cost_share", tm_settlement_cost_share_insert_data_list);
    }
  }

  return isCmbuOverseaFailShipmentCostIdList;
  logmsg("========shareTmSettlementCostForLine=============end==========")
}
//后补费用明细-费用分摊
actions.tm_settlement_cost_share_for_hb = function($,namespace,request,response){
    logmsg("========tm_settlement_cost_share============start=========")
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选结算单操作'
    }else {
        common.shareTmSettlementCostForLine($,rows);
    }
    response.code = 'none';
    response.message = '操作成功';
    logmsg("========tm_settlement_cost_share=============end==========")
}

//结算单-费用汇总至头上
actions.tm_settlement_cost_sum = function($,namespace,request,response){
  logmsg("========tm_settlement_cost_sum============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选结算单操作'
  }else {
    var bsNoList = common.arrayList()
    for (var i = 0; i < rows.length; i++) {
      bsNoList.add(rows[i].shipment_no)
    }
    if (bsNoList.length > 0) {
      var map = common.calculateTotalCost($,bsNoList,'shipment');
      for (var key1 in map) {
        logmsg("=========key1=======" + key1);
        var exchange_rate_map = map.get(key1).exchange_rate_map
        var currency = map.get(key1).currency
        var total_actual_cost = map.get(key1).total_actual_cost
        var total_base_cost = map.get(key1).total_base_cost
        var total_extra_cost = map.get(key1).total_extra_cost
        var total_adjustment_cost = map.get(key1).total_adjustment_cost
        var total_abnormal_cost = map.get(key1).total_abnormal_cost
        $.queryService.createUpdate("tm_shipment")
        .eq("shipment_no",key1)
        .set("total_actual_cost",total_base_cost)
        .set("total_base_cost",total_base_cost)
        .update();
        $.queryService.createUpdate("tm_settlement")
        .eq("shipment_no",key1)
        .set("currency",currency)
        .set("total_actual_cost",total_actual_cost)
        .set("total_base_cost",total_base_cost)
        .set("total_extra_cost",total_extra_cost)
        .set("total_adjustment_cost",total_adjustment_cost)
        .set("total_abnormal_cost",total_abnormal_cost)
        .update();
        for (var key2 in exchange_rate_map) {
          logmsg("=========key2=======" + key2);
          $.queryService.createUpdate("tm_shipment_cost")
          .eq("shipment_no",key1)
          .eq("currency",key2)
          .set("exchange_rate",exchange_rate_map.get(key2))
          .update();
          $.queryService.createUpdate("tm_settlement_cost")
          .eq("shipment_no",key1)
          .eq("currency",key2)
          .set("exchange_rate",exchange_rate_map.get(key2))
          .update();
        }
      }
    }
  }
  response.code = 'none';
  response.message = '操作成功';
  logmsg("========tm_settlement_cost_sum=============end==========")
}
//cmbu判断审批节点的公共方法
common.cmbu_cus_or_pur_adit=function ($,row,updateCusNoList,updateFin1NoList,execute_bu){
   //组件
    var tmsBasemodelList=$.queryService.select("md_expense_details_query").eq("execute_bu",execute_bu).findAll();
    var checkList = common.arrayList();
    for (var mm = 0; mm < tmsBasemodelList.length; mm++) {
        checkList.add(tmsBasemodelList[mm].des)
    }
    var cus_count = $.queryService.select("tm_settlement_cost").eq("settlement_id",row.id).eq("cost_classification","basic").in("rate_item",checkList).ne("is_hb","1").count();
    var cu_flag=true
    if(cus_count>0){
        //存在单证关务审批费用
        cu_flag=false
    }
    if(!cu_flag){
        row.audit_status = "TRINA.SH_LOG_APPROVED";
        row.settlement_stage = "TRINA.CUSTOMOS_AUDIT";
        row.log_audit_user = $.userName;
        row.log_audit_date = $.now();
        updateCusNoList.add(row.shipment_no);
    }else{
        row.audit_status = "TRINA.SH_LOG_APPROVED";
        row.settlement_stage = "TRINA.PUR_AUDIT";
        row.log_audit_user = $.userName;
        row.log_audit_date = $.now();
        row.cus_doc_audit_user = 'DEFAULT.ADMIN';
        row.cus_doc_audit_date = $.now();
        updateFin1NoList.add(row.shipment_no);
    }
}
/*匹配预算号*/
common.match_budget_id=function ($,settlement_cost_share_list,check_map,check_map2,execute_bu){
    logmsg("====进来匹配预算的分摊结果为"+common.toJson(settlement_cost_share_list))
    var bmMap = common.hashMap();//成本中心map
    if(execute_bu=="TBU"){
          //查询预算号信息
            var budgetNumber= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                           .eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
            budgetNumber.forEach(function(bm){
                if(bm.sou1!=null) {
                    bmMap.put(bm.sou1+bm.sou3,bm.des);
                }else{
                    bmMap.put(bm.sou3,bm.des);
                }
            })
    }
    settlement_cost_share_list.forEach(function (settlement_cost_share){
        if(execute_bu=='CMBU' || execute_bu=='MMBU'){
            var key = settlement_cost_share.clearing_company + settlement_cost_share.cost_center
            var budget_id = '';
            if (common.isNullOrEmpty(check_map.get(key))){
                var list = $.queryService.select("md_base_data").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",settlement_cost_share.clearing_company).eq("sou2",settlement_cost_share.cost_center).findAll();
                if(list.length > 0){
                    budget_id = list[0].des;
                    check_map.put(key,budget_id)
                }else{
                    //根据S0505--check_map1已查询，进入此步骤时，理论上查不到，则预算号置为空字符换
                    if(settlement_cost_share.cost_center != 'S0505'){
                        //根据组件料件查询
                        var parcel_zone_type = settlement_cost_share.sp__order_type.substring(2);
                        key = settlement_cost_share.clearing_company + parcel_zone_type;
                        if(common.isNullOrEmpty(check_map2.get(key))){
                            var list2 = $.queryService.select("md_base_data").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",settlement_cost_share.clearing_company).eq("sou2",parcel_zone_type).findAll();
                            if(list2.length > 0){
                                budget_id = list2[0].des;
                                check_map2.put(key,budget_id)
                            }else{
                                //查不到数据
                            }
                        }else{
                            budget_id = check_map2.get(key);
                        }
                    }
                }
            }else{
                budget_id = check_map.get(key);
            }
            logmsg("使用结算公司:"+settlement_cost_share.clearing_company+"和成本中心:"+settlement_cost_share.cost_center+"和订单类型"+settlement_cost_share.sp__order_type.substring(2)+"匹配到的预算号为"+budget_id)
            // 返回信息
            settlement_cost_share.put("budget_number",budget_id)

        }else if(execute_bu=='ESBU'){
            //储能的直接取运单上的预算号
            settlement_cost_share.put("budget_number",settlement_cost_share.sp__budget_number)
        }else if(execute_bu=='TBU' && !common.isNullOrEmpty(settlement_cost_share.cost_center)){
            var or= $.queryService.select("tm_order_release").eq("id",settlement_cost_share.sp__order_release_id).find()
            var exsit_ori_shipping_advice_id=false
            if(!common.isNullOrEmpty(or)){
                var adviceDate=$.queryService.select("tm_srm_shipping_advice").eq("id", or.shipping_advice_id).find();
                if(!common.isNullOrEmpty(adviceDate) && !common.isNullOrEmpty(adviceDate.ori_shipping_advice_id)){
                    exsit_ori_shipping_advice_id=true
                }
            }
            var budget_id="";//支架
            //COPQ有默认值,不可能为空:1代表是;0代表否
            if(settlement_cost_share.sp__is_cq_pq == "1"){
                //=======国内支架、国际支架:
                if(!common.isNullOrEmpty(settlement_cost_share.clearing_company) && !common.isNullOrEmpty(settlement_cost_share.sp__project_code)){
                     //账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
                    budget_id=settlement_cost_share.clearing_company + "_COPQ_" + settlement_cost_share.sp__project_code + bmMap.get(settlement_cost_share.cost_center);
                }

            }else{
                  //COPQ为否的时候逻辑
                    if(settlement_cost_share.sp__business_type=="售后业务"){
                        //=======预算号:账套_GCS(TRACKER)_W
                        if(!common.isNullOrEmpty(settlement_cost_share.clearing_company)){
                            budget_id=settlement_cost_share.clearing_company + bmMap.get(settlement_cost_share.sp__business_type+settlement_cost_share.cost_center);//获取配载默认预算号
                        }

                    }else if((settlement_cost_share.sp__business_type.indexOf("调拨业务")>=0 && !exsit_ori_shipping_advice_id )|| settlement_cost_share.sp__business_type=="委外加工"){

                        //=======预算号:账套_TWGM_B999_OH
                        if(!common.isNullOrEmpty(settlement_cost_share.clearing_company)){
                            budget_id=settlement_cost_share.clearing_company + bmMap.get(settlement_cost_share.sp__business_type + settlement_cost_share.cost_center)
                        }

                    }else if(settlement_cost_share.sp__business_type=="销售业务" || settlement_cost_share.sp__business_type=="增补业务"
                        || settlement_cost_share.sp__business_type=="备货业务" || settlement_cost_share.sp__business_type=="退货业务" || (settlement_cost_share.sp__business_type.indexOf("调拨业务")>=0 && exsit_ori_shipping_advice_id)){

                        //=======国内支架、国际支架:
                        if(!common.isNullOrEmpty(settlement_cost_share.clearing_company) && !common.isNullOrEmpty(settlement_cost_share.sp__project_code)){
                            //账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
                            budget_id=settlement_cost_share.clearing_company +"_"+ settlement_cost_share.sp__project_code + bmMap.get(settlement_cost_share.cost_center);
                        }
                    //===结束
                    }else if(settlement_cost_share.sp__business_type.indexOf("杂项")>=0){
                            budget_id=settlement_cost_share.sp__budget_number;
                    }
            }
            logmsg("budget_id=="+budget_id)
            logmsg("sp__order_type=="+settlement_cost_share.sp__order_type)
            logmsg("sp__order_type=="+settlement_cost_share.sp__shipment_type)
             // 返回信息
              if(settlement_cost_share.sp__order_type.indexOf("国际")>=0 && !common.isNullOrEmpty(budget_id)){
                //海运、空运、铁运业务
                if(settlement_cost_share.sp__shipment_type=='3' || settlement_cost_share.sp__shipment_type=='5' || settlement_cost_share.sp__shipment_type=='6'){
                    if(settlement_cost_share.sp__is_cq_pq  == "1" ){
                        budget_id = budget_id +"_Sea"
                      }else{
                         if(settlement_cost_share.sp__business_type=="销售业务" || settlement_cost_share.sp__business_type=="增补业务"
                           || settlement_cost_share.sp__business_type=="备货业务" || settlement_cost_share.sp__business_type=="退货业务"){
                                budget_id = budget_id+"_Sea"
                        }
                    }
                }
              }
               logmsg("222222=="+budget_id)
            settlement_cost_share.put("budget_number",budget_id)
        }
    })
    $.queryService.batchUpdate("tm_settlement_cost_share", settlement_cost_share_list,"budget_number")

}
//分摊结果-手动更新预算号
actions.tmUpdateBudgetNumber = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var execute_bu=request.body.aux.rows[0].execute_bu
    logmsg("=====row的值为"+common.toJson(rows))
    logmsg("=====execute_bu值为"+execute_bu)
    var settlement_cost_share_id_list=common.arrayList()
    rows.forEach(function (row){
        //row.sp__order_type=common.isNullOrEmpty(request.body.aux.rows[0].order_type)?request.body.aux.rows[0].sp__order_type:request.body.aux.rows[0].order_type
        settlement_cost_share_id_list.add(row.id)
    })
    var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("id",settlement_cost_share_id_list).findAll()
    var check_map=common.hashMap()
    var check_map2=common.hashMap()
    common.match_tax_rate_erp_type($,settlement_cost_share_list,execute_bu)
    common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,execute_bu)
    response.code = 'none';
    response.message = '更新成功'
}

//结算单分摊明细-打开批量更新
actions.tm_settlement_share_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        //throw '该功能不支持全选操作'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_settlement_share_BatchUpdateOpenPanel.not_select_all");
    }
    var map = common.hashMap();
    var showjs=true;
    rows.forEach(function (row){
        if(row.execute_bu!='ESBU'){
            showjs=false
        }
        if(row.clearing_company!='TES'){
            showjs=false
        }
    })
    if (rows.length > 1) {
        map.put("budget_number",null);
    }else {
        map = rows[0];
    }
    map.put("showjs",showjs)
    logmsg("===showjs的值为"+showjs)
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'tmSettlementShareBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'tmSettlementShareBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//结算单分摊结果-批量更新-确认
actions.tmSettlementShareUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.tmSettlementShareBatchUpdatePanel
    var budget_number = panel.budget_number
    logmsg("====panel为"+common.toJson(panel))
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====budget_number为"+budget_number)

    rows.forEach(function (row){
      row.budget_number = budget_number;
      row.accounting_subject=common.isNullOrEmpty(panel.accounting_subject)?row.accounting_subject:panel.accounting_subject
    })

    $.queryService.batchUpdate("tm_settlement_cost_share", rows, "budget_number","accounting_subject");
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_sp_BatchUpdateOpenPanel.update_success");
}
//校验是否满足生成对账单条件
common.checkSettlementApproveAll=function ($,settlement_list,execute_bu){
    var settlement_id_list=common.arrayList()
    var bl_no1_list=common.arrayList()  //放TBU-D条款提单号
    var bl_no2_list=common.arrayList()
    var bl_no3_list=common.arrayList()  //TBU-F条款,拖车直达确认即可
    settlement_list.forEach(function (settlement){
        if(!common.isNullOrEmpty(settlement.bl_no)){
            if(execute_bu=='TBU' && settlement.inco_term && (settlement.inco_term.indexOf("D")==0 || settlement.inco_term.indexOf("C")==0)){
                bl_no1_list.add(settlement.bl_no)
            }else if(execute_bu=='TBU' && settlement.inco_term && settlement.inco_term.indexOf("F")==0){
                bl_no3_list.add(settlement.bl_no)
            }else{
                bl_no2_list.add(settlement.bl_no)
            }
        }

    })
    var real_bl_no_list1=common.arrayList()
    var real_bl_no_list2=common.arrayList()
    var real_bl_no_list3=common.arrayList()
    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    var errorBlNoList = common.arrayList();
    for (var i = 0; i < bl_no1_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            real_bl_no_list1.add(bl_no1_list[i])
        }else {
            var select_bl_no_list = $.queryService.select("tm_shipment_with_settlement").ne("shipment_type","4").in("bl_no",real_bl_no_list1).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list);
            bsNoStrCount1 = 0;
            real_bl_no_list1.clear()
            real_bl_no_list1.add(bl_no1_list[i])
        }

        if (bsNoStrCount2 == bl_no1_list.length && real_bl_no_list1.size()>0) {
            var select_bl_no_list2 = $.queryService.select("tm_shipment_with_settlement").ne("shipment_type","4").in("bl_no",real_bl_no_list1).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list2);
            bsNoStrCount1 = 0;
            real_bl_no_list1.clear()
        }
    }

    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    var errorBlNoList = common.arrayList();
    for (var i = 0; i < bl_no3_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            real_bl_no_list3.add(bl_no3_list[i])
        }else {
            var select_bl_no_list = $.queryService.select("tm_shipment_with_settlement").in("shipment_type","1,2").in("bl_no",real_bl_no_list3).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list);
            bsNoStrCount1 = 0;
            real_bl_no_list3.clear()
            real_bl_no_list3.add(bl_no3_list[i])
        }

        if (bsNoStrCount2 == bl_no3_list.length && real_bl_no_list3.size()>0) {
            var select_bl_no_list2 = $.queryService.select("tm_shipment_with_settlement").in("shipment_type","1,2").in("bl_no",real_bl_no_list3).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list2);
            bsNoStrCount1 = 0;
            real_bl_no_list3.clear()
        }
    }

    bsNoStrCount1 = 0;
    bsNoStrCount2 = 0;
    for (var i = 0; i < bl_no2_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            real_bl_no_list2.add(bl_no2_list[i])
        }else {
            var select_bl_no_list = $.queryService.select("tm_shipment_with_settlement").in("bl_no",real_bl_no_list2).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list);
            bsNoStrCount1 = 0;
            real_bl_no_list2.clear()
            real_bl_no_list2.add(bl_no2_list[i])
        }

        if (bsNoStrCount2 == bl_no2_list.length && real_bl_no_list2.size()>0) {
            var select_bl_no_list2 = $.queryService.select("tm_shipment_with_settlement").in("bl_no",real_bl_no_list2).findAll("bl_no");
            errorBlNoList.addAll(select_bl_no_list2);
            bsNoStrCount1 = 0;
            real_bl_no_list2.clear()
        }
    }

    for (var j = 0; j < settlement_list.size(); j++) {
        for (var k = 0; k < errorBlNoList.size(); k++) {
            if(settlement_list[j].bl_no==errorBlNoList[k].bl_no){
                settlement_list.remove(j)
                j--;
                break;
            }
        }
    }
    settlement_list.forEach(function (se){
        settlement_id_list.add(se.id)
    })
    return settlement_id_list

}
/*更新费用明细对账单标识*/
common.updateSettlementCostCheckbook=function ($,settlement_id_list,add_type){
    var part_list=common.arrayList()
    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    for (var i = 0; i < settlement_id_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            part_list.add(settlement_id_list[i])
        }else {
            $.queryService.createUpdate("tm_settlement_cost")
                .in("settlement_id",part_list)
                .eq("audit_status", "TRINA.SH_FIN_APPROVED")
                // .isNull("checkbook")
                .ne("cost",0)
                .set("checkbook",add_type)
                .update()

            bsNoStrCount1 = 0;
            part_list.clear()
            part_list.add(settlement_id_list[i])
        }

        if (bsNoStrCount2 == settlement_id_list.length && part_list.size()>0) {
            $.queryService.createUpdate("tm_settlement_cost")
                .in("settlement_id",part_list)
                .eq("audit_status", "TRINA.SH_FIN_APPROVED")
                // .isNull("checkbook")
                .ne("cost",0)
                .set("checkbook",add_type)
                .update()
            bsNoStrCount1 = 0;
            part_list.clear()
        }
    }
}
/*更新费用明细对账单编号和账期*/
common.updateSettlementCostShipmentBillId=function ($,settlement_cost_id,shipment_bill_id){
    var part_list=common.arrayList()
    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    for (var i = 0; i < settlement_cost_id.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            part_list.add(settlement_cost_id[i])
        }else {
            $.queryService.createUpdate("tm_settlement_cost")
                .in("id",part_list)
                .set("shipment_bill_id",shipment_bill_id.split('-')[0])
                .set("checkbook_id",shipment_bill_id)
                .update()
            bsNoStrCount1 = 0;
            part_list.clear()
            part_list.add(settlement_cost_id[i])
        }
        if (bsNoStrCount2 == settlement_cost_id.length && part_list.size()>0) {
            $.queryService.createUpdate("tm_settlement_cost")
                .in("id",part_list)
                .set("shipment_bill_id",shipment_bill_id.split('-')[0])
                .set("checkbook_id",shipment_bill_id)
                .update()
            bsNoStrCount1 = 0;
            part_list.clear()
        }
    }
}

//结算单-二级财务通过后状态回退
actions.tm_fin_audit_back = function($,namespace,request,response){
  var rows = request.body.selectedRows;
  // logmsg('========选中的数据为=============' +common.toJson(rows))
  var nowdate = $.now();
  var user=$.userName

  var shipmentNoList = common.arrayList();
  var settlementIdList = common.arrayList();
  var execute_bu = '';
  for (var i = 0; i < rows.length; i++) {
    execute_bu = rows[i].execute_bu
    shipmentNoList.add(rows[i].shipment_no);
    settlementIdList.add(rows[i].id);
    if (!common.isNullOrEmpty(rows[i].checkbook_ids)) {
      throw '结算单['+ rows[i].shipment_no +']已生成对账单['+ rows[i].checkbook_ids +']，无法回退状态'
    }
  }

  if (settlementIdList.length > 0) {
    $.queryService.createUpdate("tm_settlement").in("id", settlementIdList).set("audit_status", "TRINA.SH_PUR_APPROVED").set("settlement_stage", "TRINA.FIN_AUDIT").update();
    if (shipmentNoList.length > 0) {
      tm_settlement_record($,shipmentNoList,"二级财务通过后状态回退","二级财务通过后状态回退","TRINA.FIN_AUDIT",user,null,execute_bu);
    }
  }

  response.code = 'none'
  response.message = '回退成功'
}

//结算单驳回邮件功能
function rejectSendEmail($,rows,reject,examine) {//被驳回数据，驳回阶段，当前处理阶段
  var rejectUser = rejectUsers(reject)
  //驳回时，对结算单根据被驳回人分组，并发送提醒邮件
  //1、分组
  var group_by_rejected = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_rejected[rows[j].get(rejectUser)]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_rejected[rows[j].get(rejectUser)] = list;
    }else {
      group_by_rejected[rows[j].get(rejectUser)].add(rows[j])
    }
  }
  logmsg("=========group_by_rejected=========" + group_by_rejected);
  var msg = '';
  //2、遍历group_by_rejected分别给被驳回人发送邮件;
  for (var key in group_by_rejected) {
    var null_flag = false;
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list1 = group_by_rejected.get(key)
    var title="结算单审核"+ examine +"驳回提醒";
    // var content = "您好！\n\t        您有以下结算单在审核中，被"+ examine +"驳回，请及时处理：\n\t https://otms.trinasolar.com/ \n\t"
    // for (var k = 0; k < list1.length; k++) {
    //   content = content + "            " + list1[k].shipment_xid + "\n\t"
    // }
    var content = "您好！您有以下结算单在审核中，被"+ examine +"驳回，请及时处理(处理地址:https://otms.trinasolar.com/)：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>提单号/托书号</th><th>订舱号</th><th>运单号</th><th>PI号</th><th>承运商简称</th><th>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td>"+ list1[k].bl_no +"</td><td>"+ list1[k].booking_no +"</td><td>"+ list1[k].shipment_no +"</td><td>"+ list1[k].pi_no +"</td><td>"+ list1[k].carrier +"</td><td>"+ list1[k].dest_location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListQueryService;
    if (reject == 'TRINA.SER_AUDIT') {
      emailListQueryService = $.queryService.select("md_contact_query").eq("party_id", key);
    }else {
      emailListQueryService = $.queryService.select("user").eq("user_gid", key)
    }
    var emailListSqlList = emailListQueryService.findAll();
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      if (reject == 'TRINA.SER_AUDIT') {
        if (emailListSqlList[l].email == null || emailListSqlList[l].email == undefined || emailListSqlList[l].email == "") {
          null_flag = true;
        }else {
          var ser_address_list = emailListSqlList[l].email.toString().split(",");
          logmsg("=========ser_address_list=========" + ser_address_list);
          for (var m = 0; m < ser_address_list.length; m++) {
            emailList.add(ser_address_list[m]);
          }
        }
      }else {
        if (emailListSqlList[l].email == null || emailListSqlList[l].email == undefined || emailListSqlList[l].email == "") {
          null_flag = true;
        }else {
          emailList.add(emailListSqlList[l].email);
        }
      }
    }
    logmsg("=========emailList=========" + emailList);
    //2.3其他-抄送列表、附件列表
    var emailCopyList = common.arrayList();//抄送邮箱列表

    //2.4、附件
    var file_return = common.ducExcelReturnCode($,list1);
    var file_list=common.arrayList()
    var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    file_list.add(code1)

    //2.4、发送邮件
  	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  	logmsg("========otmHost=======" + otmHost)
    if (otmHost.indexOf('otms.trinasolar')<0) {
      // 测试
      // 测试邮箱
      var test_emailList = common.arrayList();
      test_emailList.add('ian.gao@logwirecloud.com')
      logmsg("===========test_emailList=======2====" + test_emailList);
      var test_ccList = common.arrayList();
      test_ccList.add('dade.dong@logwirecloud.com')
      logmsg("===========test_ccList=======2====" + test_ccList);
      messageEmailService.send('【测试】'+title, content, test_emailList, test_ccList, file_list, "eu_email_account");
    }else {
      //正式
      messageEmailService.send(title, content, emailList, emailCopyList, file_list, "eu_email_account")
    }

    if (emailList.length <= 0) {
      if (!common.isNullOrEmpty(key)) {
        var msgUser = (key.toString().indexOf('DEFAULT') >= 0) ? key : list1[0].carrier
        if (msg == '') {
          msg = msg + msgUser
        }else {
          msg = msg + ',' + msgUser
        }
      }
    }
  }
  return msg
}

function rejectUsers(reject) {
  if (reject == 'TRINA.CUSTOMOS_AUDIT') {//单证/关务
    return 'cus_audit_user'
  }else if (reject == 'TRINA.FIN_AUDIT') {//二级财务
    return 'fin_audit_user'
  }else if (reject == 'TRINA.LOG_AUDIT') {//物流
    return 'log_audit_user'
  }else if (reject == 'TRINA.PUR_AUDIT') {//采购
    return 'pur_audit_user'
  }else if (reject == 'TRINA.SER_AUDIT') {//承运商
    return 'carrier_id'
  }
}

//结算单驳回邮件附件
common.ducExcelReturnCode = function($, rows) {
  // logmsg("===========rows==========="+rows)
  var tittles = [["提单/托书号","bl_no"],
                 ["订舱号","booking_no"],
                 ["运单号","shipment_no"],
                 ["PI号","pi_no"],
                 ["承运商简称","carrier"],
                 ["目的地","dest_location_name"]]//tittle是一个list
  var workbook = new HSSFWorkbook();
  var sheet = workbook.createSheet("Sheet1");
  // 设置列宽
  sheet.setColumnWidth(0, 8000);
  sheet.setColumnWidth(1, 8000);
  sheet.setColumnWidth(2, 8000);
  sheet.setColumnWidth(3, 8000);
  sheet.setColumnWidth(4, 8000);
  sheet.setColumnWidth(5, 8000);
  //设置导出的表的名字
  var fileName = "被驳回结算单列表.xls";
  //设置头
  var rowNum =1;
  var headers = common.arrayList();
  tittles.forEach(function(tittle){
    headers.add(tittle[0])
  })
  var tlength = tittles.length  //标题的长度
  var row = sheet.createRow(0);
  var style = workbook.createCellStyle();
  var font = workbook.createFont();
  font.setBold(true);
  style.setAlignment(HorizontalAlignment.CENTER);//单元格居中
  style.setFont(font);
  for(var i=0;i<headers.length;i++) {
    var cell = row.createCell(i);
    var text = new HSSFRichTextString(headers[i]);
    cell.setCellValue(text);
    cell.setCellStyle(style);
  }
  rows.forEach(function(data){
    var rown = sheet.createRow(rowNum);
    for(var j = 0;j<tlength;j++){
      if(data.get(tittles[j][1])==null){
        rown.createCell(j).setCellValue("");
      }else{
        rown.createCell(j).setCellValue(data.get(tittles[j][1]).toString());
      }
    }
    rowNum++;
  })
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename",fileName);
  file_return.put("outstream",outstream);
  return file_return;
}

//结算单后补审批记录添加
function tm_settlement_hb_record($,hbList,settlement_status,stage1,stage2,user_name,remark,execute_bu){
  var settlementCostRecordList = common.arrayList();
  for (var i = 0; i < hbList.length; i++) {
      var settlementCostRecordMap = common.hashMap();
      settlementCostRecordMap.put("shipment_no",hbList[i].shipment_no);
      settlementCostRecordMap.put("rate_item",hbList[i].rate_item);
      settlementCostRecordMap.put("cost_classification",hbList[i].cost_classification);
      settlementCostRecordMap.put("cost",hbList[i].cost);
      settlementCostRecordMap.put("currency",hbList[i].currency);
      settlementCostRecordMap.put("cost_remark",hbList[i].cost_remark);
      settlementCostRecordMap.put("abnormal_event_cost_id",hbList[i].abnormal_event_cost_id);
      settlementCostRecordMap.put("status",settlement_status);
      settlementCostRecordMap.put("stage1",stage1);
      settlementCostRecordMap.put("stage2",stage2);
      settlementCostRecordMap.put("remark",remark);
      settlementCostRecordMap.put("audit_user",user_name);
      settlementCostRecordMap.put("audit_date",common.now());
      settlementCostRecordMap.put("execute_bu",execute_bu);
      settlementCostRecordList.add(settlementCostRecordMap);
  }
  if (settlementCostRecordList.length > 0) {
      $.queryService.batchInsert("tm_settlement_cost_log",settlementCostRecordList);
  }
}

//结算单后补审批-二级财务通过后状态回退
actions.tm_fin_audit_back_for_hb = function($,namespace,request,response){
  var rows = request.body.selectedRows;
  // logmsg('========选中的数据为=============' +common.toJson(rows))
  var nowdate = $.now();
  var user=$.userName

  var settlementCostHbIdList = common.arrayList();
  var execute_bu = '';
  var abnormalEventCodeList = common.arrayList();//判断是否存在其他同一异常下的费用未勾选-驳回至承运商时，删除费用及其分摊结果，并回退异常管理的状态
  for (var i = 0; i < rows.length; i++) {
    execute_bu = rows[i].execute_bu
    settlementCostHbIdList.add(rows[i].id);
    abnormalEventCodeList.add(rows[i].ae__code);
    if (!common.isNullOrEmpty(rows[i].checkbook_id)) {
      throw '结算单['+ rows[i].shipment_no +']的后补费用['+ rows[i].rate_item +']已生成对账单['+ rows[i].checkbook_id +']，无法回退状态'
    }
  }
  //251014 GAOYANG 校验方式改为公共方法--判断是否存在其他同一异常下的费用未勾选
  common.checkHbSettlementCostAbnormalEvent($, rows);
  // if (abnormalEventCodeList.length > 0 && settlementCostHbIdList.length > 0) {
  //   var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", settlementCostHbIdList).findAll();
  //   if (costCountCheckList.length > 0) {
  //     var abnormalEventCodeSet = new java.util.HashSet();
  //     for (var abi = 0; abi < costCountCheckList.length; abi++) {
  //       abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
  //     }
  //     throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
  //   }
  // }else {
  //   throw '出错，请刷新后重试'
  // }

  if (settlementCostHbIdList.length > 0) {
    $.queryService.createUpdate("tm_settlement_cost").in("id", settlementCostHbIdList).set("audit_status", "TRINA.SH_PUR_APPROVED").set("settlement_stage", "TRINA.FIN_AUDIT").update();
    if (rows.length > 0) {
      tm_settlement_hb_record($,rows,"二级财务通过后状态回退","二级财务通过后状态回退","TRINA.FIN_AUDIT",user,null,execute_bu);
    }
  }

  response.code = 'none'
  response.message = '回退成功'
}

common.createCheckbook = function($, settle_id_list, checkbook_add_type, execute_bu,settlement_list){
  if(settle_id_list.size()>0){
    //查询此次要生成对账单的费用明细
    //var settlement_cost_list=$.queryService.select("tm_settlement_cost_share_with_head").eq("checkbook",checkbook_add_type).findAll()
    var sts_sql="SELECT TO_CHAR(tm_settlement_cost_share_with_head.id) id,tm_settlement_cost_share_with_head.insert_date insert_date,tm_settlement_cost_share_with_head.update_date update_date,tm_settlement_cost_share_with_head.insert_user insert_user,tm_settlement_cost_share_with_head.update_user update_user,tm_settlement_cost_share_with_head.domain_name domain_name,tm_settlement_cost_share_with_head.execute_bu execute_bu,tm_settlement_cost_share_with_head.settlement_id settlement_id,tm_settlement_cost_share_with_head.settlement_cost_id settlement_cost_id,tm_settlement_cost_share_with_head.shipment_no shipment_no,tm_settlement_cost_share_with_head.bl_no bl_no,tm_settlement_cost_share_with_head.booking_no booking_no,tm_settlement_cost_share_with_head.clearing_company_erpid clearing_company_erpid,tm_settlement_cost_share_with_head.clearing_company clearing_company,tm_settlement_cost_share_with_head.clearing_company_name clearing_company_name,tm_settlement_cost_share_with_head.cost_center cost_center,tm_settlement_cost_share_with_head.inner_clearing_company inner_clearing_company,tm_settlement_cost_share_with_head.inner_clearing_company_erpid inner_clearing_company_erpid,tm_settlement_cost_share_with_head.cost_center_attribute cost_center_attribute,tm_settlement_cost_share_with_head.cost_classification cost_classification,tm_settlement_cost_share_with_head.rate_item rate_item,tm_settlement_cost_share_with_head.cost cost,tm_settlement_cost_share_with_head.currency currency,tm_settlement_cost_share_with_head.cost_remark cost_remark,tm_settlement_cost_share_with_head.accounting_subject accounting_subject,tm_settlement_cost_share_with_head.erp_cost_type erp_cost_type,tm_settlement_cost_share_with_head.tax_rate tax_rate,tm_settlement_cost_share_with_head.pricing_method pricing_method,tm_settlement_cost_share_with_head.original_cost original_cost,tm_settlement_cost_share_with_head.share_proportion share_proportion,tm_settlement_cost_share_with_head.audit_status audit_status,tm_settlement_cost_share_with_head.settlement_stage settlement_stage,tm_settlement_cost_share_with_head.remark remark,tm_settlement_cost_share_with_head.serv_audit_user serv_audit_user,tm_settlement_cost_share_with_head.serv_audit_time serv_audit_time,tm_settlement_cost_share_with_head.log_audit_user log_audit_user,tm_settlement_cost_share_with_head.log_audit_time log_audit_time,tm_settlement_cost_share_with_head.customs_audit_user customs_audit_user,tm_settlement_cost_share_with_head.customs_audit_time customs_audit_time,tm_settlement_cost_share_with_head.fin1_audit_user fin1_audit_user,tm_settlement_cost_share_with_head.fin1_audit_time fin1_audit_time,tm_settlement_cost_share_with_head.pur_audit_user pur_audit_user,tm_settlement_cost_share_with_head.pur_audit_time pur_audit_time,tm_settlement_cost_share_with_head.fin2_audit_user fin2_audit_user,tm_settlement_cost_share_with_head.fin2_audit_time fin2_audit_time,tm_settlement_cost_share_with_head.is_can_deleted is_can_deleted,tm_settlement_cost_share_with_head.exchange_rate exchange_rate,tm_settlement_cost_share_with_head.person_responsible person_responsible,tm_settlement_cost_share_with_head.responsible_person responsible_person,tm_settlement_cost_share_with_head.cost_file cost_file,tm_settlement_cost_share_with_head.cost_upload_time cost_upload_time,tm_settlement_cost_share_with_head.budget_number budget_number,tm_settlement_cost_share_with_head.checkbook checkbook,tm_settlement_cost_share_with_head.checkbook_id checkbook_id,tm_settlement_cost_share_with_head.shipment_bill_id shipment_bill_id,tm_settlement_cost_share_with_head.is_match is_match,tm_settlement_cost_share_with_head.version version,st.carrier_id st__carrier_id,st.carrier st__carrier,st.order_type st__order_type,st.pur_audit_user st__pur_audit_user,st.clearing_company st__clearing_company,st.clearing_company_erpid st__clearing_company_erpid,st.id st__id,st.source_location_name st__source_location_name,st.dest_location_name st__dest_location_name,st.pi_no st__pi_no,st.project_id st__project_id,st.project_code st__project_code,st.bl_no st__bl_no,st.truck_no st__truck_no,st.container_no st__container_no,st.sales_area st__sales_area,st.channel st__channel,st.booking_no st__booking_no,st.business_type st__business_type,st_cost.id st_cost__id,st_cost.shipment_bill_id st_cost__shipment_bill_id,st_cost.checkbook st_cost__checkbook,st_cost.checkbook_id st_cost__checkbook_id FROM tri_tm_settlement_cost_share tm_settlement_cost_share_with_head left JOIN tri_tm_settlement st ON tm_settlement_cost_share_with_head.settlement_id=to_char(st.id) left JOIN tri_tm_settlement_cost st_cost ON tm_settlement_cost_share_with_head.settlement_cost_id=to_char(st_cost.id)  WHERE tm_settlement_cost_share_with_head.checkbook ='"+checkbook_add_type+"'";
    logmsg("===查询sql为"+sts_sql)
    var settlement_cost_list=$.getQueryService().getJdbcTemplate().queryForList(sts_sql)
    logmsg("===查询结果为"+common.toJson(settlement_cost_list))
    var settlement_cost_set=  new java.util.HashSet()
    if(settlement_cost_list.size()>0){
        var map = settlement_cost_list.stream().collect(Collectors.groupingBy(function (line) {
            if(execute_bu=='TBU'){
                return line.st__carrier_id+"_"+line.st__order_type+"_"+line.st__pur_audit_user+"_"+line.clearing_company+"_"+line.currency+"_"+line.clearing_company_erpid+"_"+line.tax_rate
            }else{
                return line.st__carrier_id+"_"+line.st__order_type+"_"+line.st__pur_audit_user+"_"+line.clearing_company+"_"+line.currency+"_"+line.clearing_company_erpid
            }
        }));
        map.forEach(function (key,list){
            logmsg("===本次分组的key为"+key)
            //每组生成一个对账单号
            var shipment_bill_id=$.businessNumberService.generateByCode("tm_checkbook_no")
            list.forEach(function (item){
                item.shipment_bill_id=shipment_bill_id.split('-')[0]
                item.checkbook_id=shipment_bill_id
                item.version=Integer.valueOf(item.version)
                settlement_cost_set.add(item.settlement_cost_id)
            })
            $.queryService.batchUpdate("tm_settlement_cost_share",list,"shipment_bill_id","checkbook_id");
            var cost=0;
            var settlement_cost_id=common.arrayList()
            var settlement_cost_set_id=new java.util.HashSet();
            list.forEach(function (item){
                cost+=item.cost
                settlement_cost_set_id.add(item.settlement_cost_id)
            })
            if(settlement_cost_set_id.size()>0){
                settlement_cost_set_id.forEach(function (st_cost_id){
                    settlement_cost_id.add(st_cost_id)
                })
                //对账单id和账期也同步到费用明细上
                //common.updateSettlementCostShipmentBillId($,settlement_cost_id,shipment_bill_id)
            }
            //构造对账单map
            var checkbook_map=common.hashMap()
            checkbook_map.put("checkbook_no",shipment_bill_id)
            checkbook_map.put("carrier_id",list[0].st__carrier_id)
            checkbook_map.put("carrier",list[0].st__carrier)
            checkbook_map.put("clearing_company_erpid",list[0].clearing_company_erpid)
            checkbook_map.put("clearing_company",list[0].clearing_company)
            checkbook_map.put("audit_status",'TRINA.SH_FIN_FIRST')
            checkbook_map.put("order_type",list[0].st__order_type)
            checkbook_map.put("currency",list[0].currency)
            checkbook_map.put("tax_rate",list[0].tax_rate)
            checkbook_map.put("pur_audit_user",list[0].st__pur_audit_user)
            checkbook_map.put("cost",cost)
            checkbook_map.put("execute_bu",execute_bu)
            $.queryService.insert("tm_checkbook",checkbook_map); // 插入数据
            //生成对账单明细
            var line_list=common.arrayList()
            list.forEach(function (line){
                var line_map=common.hashMap()
                line_map.put("checkbook_no",shipment_bill_id)
                line_map.put("checkbook_id",checkbook_map.id)
                line_map.put("shipment_no",line.shipment_no)
                line_map.put("settlement_id",line.st__id)
                line_map.put("cost_classification",line.cost_classification)
                line_map.put("rate_item",line.rate_item)
                line_map.put("cost",line.cost)
                line_map.put("erp_type",line.erp_cost_type)
                line_map.put("accessorial_code",line.accounting_subject)
                line_map.put("center_cost",line.cost_center)
                line_map.put("budget_number",line.budget_number)
                line_map.put("project_id",line.st__project_id)
                line_map.put("project_code",line.st__project_code)
                line_map.put("bl_no",line.st__bl_no)
                line_map.put("booking_no",line.st__booking_no)
                line_map.put("truck_no",line.st__truck_no)
                line_map.put("container_no",line.st__container_no)
                line_map.put("pi_no",line.st__pi_no)
                line_map.put("sales_area",line.st__sales_area)
                line_map.put("carrier",line.st__carrier)
                line_map.put("carrier_id",line.st__carrier_id)
                line_map.put("clearing_company",line.clearing_company)
                line_map.put("order_type",line.st__order_type)
                line_map.put("business_type",line.st__business_type)
                line_map.put("currency",line.currency)
                line_map.put("tax_rate",line.tax_rate)
                line_map.put("pur_audit_user",line.pur_audit_user)
                line_map.put("clearing_company_erpid",line.clearing_company_erpid)
                line_map.put("channel",line.st__channel)
                line_map.put("execute_bu",execute_bu)
                line_map.put("settlement_cost_share_id",line.id)
                line_map.put("settlement_cost_id",line.settlement_cost_id)
                line_map.put("source_location_name",line.st__source_location_name)
                line_map.put("dest_location_name",line.st__dest_location_name)
                line_map.put("clearing_company_internal",line.inner_clearing_company)
                line_map.put("internal_erpid",line.inner_clearing_company_erpid)
                line_list.add(line_map)
            })
            $.queryService.batchInsert("tm_checkbook_line",line_list);
        })


        /*更新结算单对账单标记*/
        common.update_settlement_checkboos_ids($,settle_id_list,settlement_list)

        var costList=common.arrayList()
        settlement_cost_set.forEach(function (settlement_cost_id) {
            costList.add(settlement_cost_id)
        })
        /*更新结算单费用明细对账单标记*/
        common.update_settlement_cost_checkboos_ids($,costList,checkbook_add_type)

    }
  }
  var count_sql="select count(1) from  tri_tm_settlement_cost  where checkbook='"+checkbook_add_type+"'"
    logmsg("更新费用明细数量sql为"+count_sql)
    var count_data = $.queryService.jdbcTemplate.queryForList(count_sql);
    logmsg("更新费用明细数量为"+common.toJson(count_data))

    var update_cost_sql="update tri_tm_settlement_cost set checkbook='1' where checkbook='"+checkbook_add_type+"'";
  logmsg("更新费用明细标识sql为"+update_cost_sql)
  $.queryService.jdbcTemplate.update(update_cost_sql);


    var count_sql2="select count(1) from  tri_tm_settlement_cost_share  where checkbook='"+checkbook_add_type+"'"
    logmsg("更新费用明细数量sql2为"+count_sql2)
    var count_data2 = $.queryService.jdbcTemplate.queryForList(count_sql2);
    logmsg("更新费用明细数量2为"+common.toJson(count_data2))
  var update_cost_share_sql="update tri_tm_settlement_cost_share set checkbook='1' where checkbook='"+checkbook_add_type+"'";
   logmsg("更新分摊结果标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_share_sql);
}


//结算单-手工生成对账单
actions.manualCreateCheckbook = function($,namespace,request,response){
  logmsg("-------------------manualCreateCheckbook--------------------start-----------")
  var rows = request.body.selectedRows;
  var userName = $.userName;
  var message = '';

  var settlementIdList = common.arrayList();
  var execute_bu = '';
  for(var i=0; i<rows.length; i++){
    execute_bu = rows[i].execute_bu;
    if (rows[i].execute_bu != rows[0].execute_bu) {
      throw '不能勾选不同BU的数据进行操作'
    }

    settlementIdList.add(rows[i].id);
  }

  // var cost_check1 = $.queryService.select("tm_settlement_cost")
  //         .in("settlement_id", settlementIdList)
  //         .eq("audit_status", "TRINA.SH_FIN_APPROVED")
  //         .isNull("checkbook")
  //         .ne("cost",0)
  //         .findAll();
  // var cost_check2 = $.queryService.select("tm_settlement_cost")
  //         .in("settlement_id", settlementIdList)
  //         .ne("audit_status", "TRINA.SH_FIN_APPROVED")
  //         .isNull("checkbook")
  //         .ne("cost",0)
  //         .findAll();

  var cost_check1 = $.queryService.select("tm_settlement_cost_share_with_head")
          .in("settlement_id", settlementIdList)
          .eq("st_cost__audit_status", "TRINA.SH_FIN_APPROVED")
          .isNull("checkbook")
          .ne("cost",0)
          .findAll();
  var cost_check2 = $.queryService.select("tm_settlement_cost_share_with_head")
          .in("settlement_id", settlementIdList)
          .ne("st_cost__audit_status", "TRINA.SH_FIN_APPROVED")
          .isNull("checkbook")
          .ne("cost",0)
          .findAll();
  if (cost_check1.length <= 0) {
    throw '勾选的结算单中，没有可生成对账单的费用明细';
  }else if (cost_check2.length > 0) {
    var shipmentNoSet = new java.util.HashSet();
    for (var i = 0; i < cost_check2.length; i++) {
      shipmentNoSet.add(cost_check2[i].shipment_no)
    }
    message = message + '结算单'+ shipmentNoSet +'，存在部分未审核完成的费用明细，对应的费用明细无法生成对账单；';
  }

  if(settlementIdList.size()>0){
    common.updateSettlementCostCheckbook($,settlementIdList,'4')
    var sql="update tri_tm_settlement_cost_share set checkbook='4' where settlement_cost_id in (select id from tri_tm_settlement_cost where checkbook='4') and checkbook is null"
    $.queryService.jdbcTemplate.update(sql);
  }
  logmsg("=====最终的结算单id为"+settlementIdList)
  common.createCheckbook($, settlementIdList, '4', execute_bu,rows)

  if (message == '') {
    response.code = 'none';
    response.message = '操作成功';
  }else {
    response.code = 'error';
    response.message = message;
  }
  logmsg("-------------------manualCreateCheckbook---------------------end------------")
}
//储能国际自动生成对账单
actions.esbu_oversea_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国际', 'ESBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }

}
//储能国内自动生成对账单
actions.esbu_inland_generate_checkbook = function($,namespace,request,response){
    var err_msg=""
    try {
        //生成对账单公共方法
        common.tm_checkbook_create($, '国内', 'ESBU')
    } catch (e) {
        err_msg=e
    }
    if(common.isNullOrEmptyNew(err_msg)){
        response.code = 'none'
        response.message ='操作成功'
    }else{
        response.code = 'error'
        response.message =err_msg
    }

}

//结算单费用明细-调整为后补费用
actions.tmSettlementCostToHb = function($,namespace,request,response){
  var rows = request.body.selectedRows;
  var execute_bu=request.body.aux.rows[0].execute_bu
  var abnormalCostIdList1 = common.arrayList();
  var abnormalCostIdList2 = common.arrayList();
  var abnormalIdSet = new java.util.HashSet();
  var abnormalIdList = common.arrayList();

  //1、获取勾选结算单费用明细对应的异常费用明细ID
  rows.forEach(function (row){
    if (!common.isNullOrEmpty(row.abnormal_event_cost_id)) {
      abnormalCostIdList1.add(row.abnormal_event_cost_id)
    }
  })
  if (abnormalCostIdList1.length > 0) {
    //2、获取对应异常的ID
    var abnormalCostData1 = $.queryService.select("tm_abnormal_event_cost").in("id", abnormalCostIdList1).findAll("abnormal_event_id");
    for (var i = 0; i < abnormalCostData1.length; i++) {
      abnormalIdSet.add(abnormalCostData1[i].abnormal_event_id);
    }
    abnormalIdSet.forEach(function (set){
      abnormalIdList.add(set)
    })
    if (abnormalIdList.length > 0) {
      //3、获取异常下所有异常费用明细的ID
      var abnormalCostData2 = $.queryService.select("tm_abnormal_event_cost").in("abnormal_event_id", abnormalIdList).findAll("id");
      for (var i = 0; i < abnormalCostData2.length; i++) {
        abnormalCostIdList2.add(abnormalCostData2[i].id)
      }

      if (abnormalCostIdList2.length > 0) {
        //4、根据异常ID更新后补标识
        $.queryService.createUpdate("tm_settlement_cost").set("is_hb", "1").in("abnormal_event_cost_id", abnormalCostIdList2).update();
      }
    }
  }
  response.code = 'none';
  response.message = '更新成功'
}
//更新结算单对账单号的公共方法
common.update_settlement_checkboos_ids=function ($,settlement_id_list,settlement_list){
    var real_settlement_id_list1=common.arrayList()
    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    var updateList = common.arrayList();
    for (var i = 0; i < settlement_id_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            real_settlement_id_list1.add(settlement_id_list[i])
        }else {
            var select_checkbook_id_list = "select regexp_replace((listagg(tcbl.checkbook_no, '/') WITHIN GROUP(ORDER BY tcbl.checkbook_no)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_no,tcbl.settlement_id from tri_tm_checkbook_line tcbl where tcbl.settlement_id in "+real_settlement_id_list1.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" GROUP by tcbl.settlement_id";
            logmsg("[sql1为"+select_checkbook_id_list)
            updateList.addAll($.queryService.jdbcTemplate.queryForList(select_checkbook_id_list));
            bsNoStrCount1 = 0;
            real_settlement_id_list1.clear()
            real_settlement_id_list1.add(settlement_id_list[i])
        }

        if (bsNoStrCount2 == settlement_id_list.length && real_settlement_id_list1.size()>0) {
            var select_checkbook_id_list2 = "select regexp_replace((listagg(tcbl.checkbook_no, '/') WITHIN GROUP(ORDER BY tcbl.checkbook_no)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_no,tcbl.settlement_id from tri_tm_checkbook_line tcbl where tcbl.settlement_id in "+real_settlement_id_list1.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" GROUP by tcbl.settlement_id";
            logmsg("[sql2为"+select_checkbook_id_list2)
            updateList.addAll($.queryService.jdbcTemplate.queryForList(select_checkbook_id_list2));
            bsNoStrCount1 = 0;
            real_settlement_id_list1.clear()
        }
    }
    if(updateList.size()>0){
        logmsg("[===最后查询到的结果为"+common.toJson(updateList))
        var update_settlement_list = common.arrayList();
        settlement_list.forEach(function (settlement){
            updateList.forEach(function (update){
              // logmsg("======update======" + update)
                if(settlement.id.toString()==update.settlement_id.toString()){
                  // logmsg("======update.CHECKBOOK_NO======" + update.CHECKBOOK_NO)
                  // logmsg("======update.checkbook_no======" + update.checkbook_no)
                    settlement.put("checkbook_mark","1")
                    settlement.put("checkbook_ids",update.CHECKBOOK_NO)
                    update_settlement_list.add(settlement);
                }
            })
        })
        if (update_settlement_list.length > 0) {
          $.queryService.batchUpdate("tm_settlement", update_settlement_list,"checkbook_ids","checkbook_mark")
        }
    }
}

common.update_settlement_cost_checkboos_ids=function ($,settlement_cost_id_list,checkbook_add_type){
    var real_settlement_id_list1=common.arrayList()
    var bsNoStrCount1 = 0;
    var bsNoStrCount2 = 0;
    var updateList = common.arrayList();
    var sql="select * from tri_tm_settlement_cost where checkbook='"+checkbook_add_type+"'";
    var settlement_cost_list=$.queryService.jdbcTemplate.queryForList(sql)
    for (var i = 0; i < settlement_cost_id_list.length; i++) {
        bsNoStrCount1++;
        bsNoStrCount2++;
        if (bsNoStrCount1 <= 999) {
            real_settlement_id_list1.add(settlement_cost_id_list[i])
        }else {
            var shareSql = "select regexp_replace((listagg(tcs.checkbook_id, '/') WITHIN GROUP(ORDER BY tcs.checkbook_id)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_id," +
                "regexp_replace((listagg(tcs.shipment_bill_id, '/') WITHIN GROUP(ORDER BY tcs.shipment_bill_id)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS shipment_bill_id,tcs.settlement_cost_id " +
                "from TRI_TM_SETTLEMENT_COST_share tcs " +
                "where tcs.SETTLEMENT_COST_ID in "+real_settlement_id_list1.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by tcs.settlement_cost_id";
            updateList.addAll($.queryService.jdbcTemplate.queryForList(shareSql));
            bsNoStrCount1 = 0;
            real_settlement_id_list1.clear()
            real_settlement_id_list1.add(settlement_cost_id_list[i])
        }

        if (bsNoStrCount2 == settlement_cost_id_list.length && real_settlement_id_list1.size()>0) {
            var shareSql2 = "select regexp_replace((listagg(tcs.checkbook_id, '/') WITHIN GROUP(ORDER BY tcs.checkbook_id)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_id," +
                "regexp_replace((listagg(tcs.shipment_bill_id, '/') WITHIN GROUP(ORDER BY tcs.shipment_bill_id)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS shipment_bill_id,tcs.settlement_cost_id " +
                "from TRI_TM_SETTLEMENT_COST_share tcs " +
                "where tcs.SETTLEMENT_COST_ID in "+real_settlement_id_list1.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by tcs.settlement_cost_id";
            updateList.addAll($.queryService.jdbcTemplate.queryForList(shareSql2));
            bsNoStrCount1 = 0;
            real_settlement_id_list1.clear()
        }
    }
    if(updateList.size()>0){
        logmsg("======查询的update为"+common.toJson(updateList))
        var update_settlement_cost_list = common.arrayList();
        settlement_cost_list.forEach(function (settlement_cost){
            settlement_cost.put("version",Integer.valueOf(settlement_cost.version))
            updateList.forEach(function (update){
                if(settlement_cost.id.toString()==update.settlement_cost_id.toString()){
                    settlement_cost.put("checkbook_id",update.checkbook_id)
                    settlement_cost.put("shipment_bill_id",update.shipment_bill_id)
                    update_settlement_cost_list.add(settlement_cost);
                }
            })
        })
        if (update_settlement_cost_list.length > 0) {
          $.queryService.batchUpdate("tm_settlement_cost", update_settlement_cost_list,"checkbook_id","shipment_bill_id")
        }
    }
}
//校验是否明细全部分摊
common.check_all_settlement_shared=function ($,id_list,is_hb){
    if(id_list.size()>0){
        var id_str = '';
        for (var i = 0; i < id_list.length; i++) {
            if (i == 0) {
                id_str = "'" + id_list[0] + "'";
            }else {
                id_str = id_str + ",'" + id_list[i] + "'";
            }
        }
        if(is_hb){
            var sql="SELECT ttsc.SHIPMENT_NO,ttsc.RATE_ITEM FROM TRI_TM_SETTLEMENT_COST ttsc LEFT JOIN TRI_TM_SETTLEMENT_COST_SHARE ttscs ON ttsc.id = ttscs.SETTLEMENT_COST_ID WHERE ttscs.id IS NULL AND ttsc.IS_HB ='1' and ttsc.ID in("+id_str+")";
        }else{
            var sql="SELECT ttsc.SHIPMENT_NO,ttsc.RATE_ITEM FROM TRI_TM_SETTLEMENT_COST ttsc LEFT JOIN TRI_TM_SETTLEMENT_COST_SHARE ttscs ON ttsc.id = ttscs.SETTLEMENT_COST_ID WHERE ttscs.id IS NULL AND ttsc.IS_HB ='0' and ttsc.SETTLEMENT_ID in("+id_str+")";
        }
        logmsg("============select_sql=============" + sql)
        var data = $.queryService.jdbcTemplate.queryForList(sql);
        logmsg("===查到的data为"+common.toJson(data))
        if(data.size()>0){
            //存在没生成分摊的数据
            var shipment_no_set = new java.util.HashSet();
            var rate_list = common.arrayList()
            data.forEach(function (item){
                shipment_no_set.add(item.shipment_no)
                rate_list.add(item.RATE_ITEM)
            })
            throw shipment_no_set+"下的"+rate_list+"还未生成分摊,请检查"
        }
    }
}


//分摊结果-手动更新预算号
actions.tmUpdateInnerAcSet = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    var execute_bu = rows[0].execute_bu;
    logmsg("=====row的值为"+common.toJson(rows))
    logmsg("=====execute_bu值为"+execute_bu)
    if (execute_bu != 'CMBU') {
      throw '不可操作非CMBU业务数据'
    }

    var seIdList=common.arrayList();
    var orIdList=common.arrayList();
    rows.forEach(function (row){
      if (row.order_type != '国际料件') {
        throw '不可操作非国际料件业务数据'
      }
      orIdList.add(row.order_release_id);
    })

    var liaojianBaseDataAcSetMap = common.hashMap();
    var liaojianBaseDataCostCenterMap = common.hashMap();
    var liaojianBaseDataCostCenterMap2 = common.hashMap();
    var liaojianDestNameSet = new java.util.HashSet();
    var liaojianBaseData1 = $.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll();
    var liaojianBaseData2 = $.queryService.select("md_base_data").eq("query_type","CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER").isNull("is_active").eq("execute_bu","CMBU").findAll();
    for (var mbdi = 0; mbdi < liaojianBaseData1.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData1[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData1[mbdi].des)) {
        liaojianBaseDataAcSetMap.put(liaojianBaseData1[mbdi].sou1, liaojianBaseData1[mbdi].des);
        liaojianDestNameSet.add(liaojianBaseData1[mbdi].sou1);
      }
    }
    for (var mbdi = 0; mbdi < liaojianBaseData2.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData2[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].sou2) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].des)) {
        liaojianBaseDataCostCenterMap.put(liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
        liaojianBaseDataCostCenterMap2.put(liaojianBaseData2[mbdi].sou1+'--'+liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
      }
    }

    if (orIdList.length > 0) {
      var orderReleaseList = $.queryService.select("tm_order_release").in("id", orIdList).findAll();
      for (var i = 0; i < orderReleaseList.length; i++) {
        var orData = orderReleaseList[i];
        logmsg("==========orData======" + common.toJson(orData))
        var settlementDataList = $.queryService.select("tm_settlement").eq("order_release_id", orData.id).in("shipment_type", '2,3,5,6,7').findAll("id", "shipment_no", "shipment_type", "clearing_company", "checkbook_mark");
        logmsg("==========settlementDataList======" + common.toJson(settlementDataList))
        var settlementData1 = common.hashMap();
        var settlementData2 = common.hashMap();
        for (var j = 0; j < settlementDataList.length; j++) {
          if(settlementDataList[j].shipment_type == '2'){
            settlementData1 = settlementDataList[j];
          }else {
            settlementData2 = settlementDataList[j];
          }
        }
        logmsg("==========settlementData1======" + common.toJson(settlementData1))
        logmsg("==========settlementData2======" + common.toJson(settlementData2))

        var isNoTumCFlag = false;
        var isCIncoTerm = false;
        var innerAcSet = null;
        var costCenter = null;
        if (orData.inco_term.toString().toUpperCase().indexOf('C') == 0) {
         isCIncoTerm = true;
        }
        var clearing_company_check = common.isNullOrEmpty(settlementData1) ? orData.clearing_company : settlementData1.clearing_company;
        if (clearing_company_check != 'TUM' && clearing_company_check != 'TUS' && isCIncoTerm) {
          //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
          isNoTumCFlag=true;
        }

        innerAcSet = liaojianBaseDataAcSetMap.get(orData.dest_location_name);
        var costCenterCheckSou = innerAcSet + '--' + orData.goods_info;
        if (!liaojianBaseDataCostCenterMap2.get(costCenterCheckSou)) {
          costCenter = 'N';
        }else {
          costCenter = liaojianBaseDataCostCenterMap2.get(costCenterCheckSou);
        }

        logmsg("==========settlementData1.size()======" + settlementData1.size())
        logmsg("==========settlementData2.size()======" + settlementData2.size())
        logmsg("==========common.hashMap().size()======" + common.hashMap().size())
        logmsg("isNoTumCFlag==============" + isNoTumCFlag);
        logmsg("isCIncoTerm==============" + isCIncoTerm);
        if (isNoTumCFlag) {
          //泰越工厂业务的第一段成本中心为0，内部结算公司为参数配置
          if (settlementData1.size() > 0) {
            seIdList.add(settlementData1.id);
            $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no", settlementData1.shipment_no)
              .set("cost_center", "0")
              .set("inner_clearing_company", innerAcSet)
              .set("inner_clearing_company_erpid", null)
              .update();
            $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no", settlementData1.shipment_no)
              .set("cost_center", "0")
              .set("inner_clearing_company", innerAcSet)
              .set("inner_clearing_company_erpid", null)
              .update();
          }
          if (settlementData2.size() > 0) {
            seIdList.add(settlementData2.id);
            $.queryService.createUpdate("tm_settlement")
              .eq("shipment_no", settlementData2.shipment_no)
              .set("cost_center", costCenter)
              .set("clearing_company", innerAcSet)
              .set("clearing_company_erpid", null)
              .set("clearing_company_name", null)
              .set("inner_clearing_company", null)
              .set("inner_clearing_company_erpid", null)
              .update();
            $.queryService.createUpdate("tm_shipment")
              .eq("shipment_no", settlementData2.shipment_no)
              .set("cost_center", costCenter)
              .set("clearing_company", innerAcSet)
              .set("clearing_company_erpid", null)
              .set("clearing_company_name", null)
              .set("inner_clearing_company", null)
              .set("inner_clearing_company_erpid", null)
              .update();
          }
        }
      }
    }
    if (seIdList.length > 0) {
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("sp__id",seIdList).findAll()
      logmsg("==========settlement_cost_share_list======" + common.toJson(settlement_cost_share_list))
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      common.match_tax_rate_erp_type($,settlement_cost_share_list,execute_bu)
      common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,execute_bu)
    }
    response.code = 'none';
    response.message = '更新成功'
}


//后补费用审批校验同一异常下的费用需要同时勾选
common.checkHbSettlementCostAbnormalEvent=function ($, settlementCostHbList){
  var abnormalEventCodeMap = common.hashMap();

  for (var i = 0; i < settlementCostHbList.length; i++) {
    if (!abnormalEventCodeMap[settlementCostHbList[i].ae__code]) {
      var list = common.arrayList();
      list.add(settlementCostHbList[i].id);
      abnormalEventCodeMap.put(settlementCostHbList[i].ae__code, list);
    }else {
      abnormalEventCodeMap.get(settlementCostHbList[i].ae__code).add(settlementCostHbList[i].id);
    }
  }

  var abnormalEventCodeList = common.arrayList();
  var seCostIdList = common.arrayList();
  var abnormalEventCodeSet = new java.util.HashSet();
  for (var key in abnormalEventCodeMap) {
    var abnormalCode = key;
    var settlementCostIdList = abnormalEventCodeMap.get(key);

    if ((seCostIdList.length + settlementCostIdList.length) >= 1000) {
      logmsg("=========abnormalEventCodeList.length===111==" + abnormalEventCodeList.length);
      logmsg("=========seCostIdList.length===111==" + seCostIdList.length);
      logmsg("=========settlementCostIdList.length===111==" + settlementCostIdList.length);
      var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", seCostIdList).findAll();
      if (costCountCheckList.length > 0) {
        for (var abi = 0; abi < costCountCheckList.length; abi++) {
          abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
        }
      }

      abnormalEventCodeList.clear();
      seCostIdList.clear();
    }

    abnormalEventCodeList.add(abnormalCode);
    seCostIdList.addAll(settlementCostIdList);
  }

  if (abnormalEventCodeList.length > 0 && seCostIdList.length > 0) {
    logmsg("=========abnormalEventCodeList.length===222==" + abnormalEventCodeList.length);
    logmsg("=========seCostIdList.length===222==" + seCostIdList.length);
    var costCountCheckList = $.queryService.select("tm_settlement_cost_head_query").in("ae__code", abnormalEventCodeList).notIn("id", seCostIdList).findAll();
    if (costCountCheckList.length > 0) {
      for (var abi = 0; abi < costCountCheckList.length; abi++) {
        abnormalEventCodeSet.add(costCountCheckList[abi].ae__code);
      }
    }
  }
  if (abnormalEventCodeSet.size() > 0) {
    throw '存在来自同一异常的费用未一起勾选进行审批：'+abnormalEventCodeSet;
  }
}

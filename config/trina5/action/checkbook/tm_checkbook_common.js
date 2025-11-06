var Integer = Java.type("java.lang.Integer");

function logmsg(msg) {
    common.getLogger("**********tm_checkbook_common.js**********").info(msg);
}
// 对账单-一级财务审批
actions.tm_checkbook_fin1_audit = function($,namespace,request,response){
    var actionData = request.body;
    var aux = actionData.aux;
    var status = aux.status
    var rows =actionData.selectedRows;
    var user = $.userName;
    var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
    logmsg("============sql++++++"+sql)
    var user_num = $.jdbcTemplate.queryForList(sql);
    // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
    if(user_num.size()>0){
        user  = user_num[0].label
    }
    var nowdate = $.now();
    for(var i=0;i<rows.length;i++){
        var remark = aux.Remark
        var checkbook_no  = rows[i].checkbook_no
        var shipment_remark = $.queryService.select("tm_checkbook").eq("checkbook_no", checkbook_no).findAll()
        if(remark != null && remark != ""){
            if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
                remark = shipment_remark[0].remark+'\n'+user+":"+remark
            }else {
                remark = user+":"+remark
            }
        }else {
            if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
                remark = shipment_remark[0].remark
            }
        }
        if(status == 1){
            $.queryService.createUpdate("tm_checkbook").eq("checkbook_no", checkbook_no)
                .set("audit_status", "TRINA.SH_FIN1_APPROVED")
                .set("settlement_stage", "TRINA.FIN_AUDIT")
                .set("remark",remark)
                .set("checkbook_fin1_audit_user",user)
                .set("checkbook_fin1_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_checkbook_line").eq("checkbook_no", checkbook_no)
                .set("checkbook_fin1_audit_user",user)
                .set("checkbook_fin1_audit_date",nowdate)
                .update()
        }else{
            $.queryService.createUpdate("tm_checkbook").eq("checkbook_no", checkbook_no)
                .set("audit_status", "TRINA.SH_REJECT")
                .set("settlement_stage", "TRINA.FIN1_AUDIT")
                .set("remark",remark)
                .set("checkbook_fin1_audit_user",user)
                .set("checkbook_fin1_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_checkbook_line").eq("checkbook_no", checkbook_no)
                .set("checkbook_fin1_audit_user",user)
                .set("checkbook_fin1_audit_date",nowdate)
                .update()
        }
    }
    response.code = 'none'
    response.message =  $.getProject().getMessageSourceAccessor().getMessage("common.message.success");
}

// 对账单-二级财务审批
actions.tm_checkbook_fin_audit = function($,namespace,request,response){
    var actionData = request.body;
    var aux = actionData.aux;
    var status = 1
    var rows =actionData.selectedRows;
    var user = $.userName;
    var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
    logmsg("============sql++++++"+sql)
    var user_num = $.jdbcTemplate.queryForList(sql);
    if(user_num.size()>0){
        user  = user_num[0].label
    }
    var nowdate = $.now();
    for(var i=0;i<rows.length;i++){
        var remark = aux.Remark
        var checkbook_no  = rows[i].checkbook_no
        var shipment_remark = $.queryService.select("tm_checkbook").eq("checkbook_no", checkbook_no).findAll()
        if(remark != null && remark != ""){
            if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
                remark = shipment_remark[0].remark+'\n'+user+":"+remark
            }else {
                remark = user+":"+remark
            }
        }else {
            if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
                remark = shipment_remark[0].remark
            }
        }
        if(status == 1){
            $.queryService.createUpdate("tm_checkbook").eq("checkbook_no", checkbook_no)
                .set("audit_status", "TRINA.SH_FIN_APPROVED")
                .set("settlement_stage", "TRINA.SH_FIN_APPROVED")
                .set("remark",remark)
                .set("checkbook_fin_audit_user",user)
                .set("checkbook_fin_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_checkbook_line").eq("checkbook_no", checkbook_no)
                .set("checkbook_fin_audit_user",user)
                .set("checkbook_fin_audit_date",nowdate)
                .update()
        }else{
            $.queryService.createUpdate("tm_checkbook").eq("checkbook_no", checkbook_no)
                .set("audit_status", "TRINA.SH_REJECT")
                .set("settlement_stage", "TRINA.FIN1_AUDIT")
                .set("remark",remark)
                .set("checkbook_fin_audit_user",user)
                .set("checkbook_fin_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_checkbook_line").eq("checkbook_no", checkbook_no)
                .set("checkbook_fin_audit_user",user)
                .set("checkbook_fin_audit_date",nowdate)
                .update()
        }
    }
    response.code = 'none'
    response.message = $.getProject().getMessageSourceAccessor().getMessage("common.message.success");
}

//对账单-对账完成按钮
actions.tm_erp_po= function($,namespace,request,response){
    var query = $.query(namespace);
    var rows = request.body.selectedRows;
    var auxValues = request.body.aux
    var execute_bu=rows[0].execute_bu
    var TaskContext = Java.type("logwire.web.service.task.TaskContext");
    var user = $.userName;
    var ctx = new TaskContext($.user.tenant,"DEFAULT.EDI","erp_po_task")
    var clearing_company_list = $.queryService.select("md_clearing_company_query").findAll();
    var check_map = common.hashMap();
    for (var i = 0; i < clearing_company_list.length; i++) {
        check_map.put(clearing_company_list[i].code,clearing_company_list[i].erp_id);
    }
    var sendingIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        if (rows[i].audit_status == "TRINA.SENDING") {
            sendingIdList.add(rows[i].checkbook_no);
        }

        if (common.isNullOrEmpty((rows[i].clearing_company))) {
            //throw '对账单['+ rows[i].checkbook_no +']的结算公司为空，请联系管理员处理'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_erp_po.clearing_company_empty", [rows[i].checkbook_no], "默认内容");
        }
        if (!check_map.get(rows[i].clearing_company)) {
            if (rows[i].clearing_company == 'TCZ[N]') {
                rows[i].put("clearing_company_erpid",check_map.get("TCZ"))
            }else if (rows[i].clearing_company == 'TST[N]') {
                rows[i].put("clearing_company_erpid",check_map.get("TST"))
            }
        }else {
            rows[i].put("clearing_company_erpid",check_map.get(rows[i].clearing_company))
        }
        rows[i].put("audit_status","TRINA.SENDING")
        rows[i].put("erp_return","")
    }

    if (sendingIdList.length > 0) {
        //throw sendingIdList+'正在处理，无需重复操作，请刷新后重试'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_erp_po.processing_no_repeat_operate", [sendingIdList], "默认内容");
    }
    $.queryService.batchUpdate("tm_checkbook",rows,"clearing_company_erpid","audit_status","erp_return")
    $.task(ctx, [rows,namespace,execute_bu,auxValues,user])
    //response.message = "已交后台处理，请稍后查询发送结果"
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_erp_po.backend_processing")
}
tasks.erp_po_task = function ($, taskContext, args) {
    var rows = args[0]
    var namespace = args[1]
    var execute_bu = args[2]
    var aux = args[3]
    var user = args[4]
    logmsg("====================_tms_erp_po_task==========start====================")
    var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
    if(user_num.size()>0){
        user = user_num[0].label
    }
    var execute_bu=rows[0].execute_bu
    // 预查询视图数据
    var checkbook_no_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        checkbook_no_list.add(rows[i].checkbook_no)
    }
    logmsg("===============checkbook_id_list===============" + checkbook_no_list)
    var view_datas=null;
    if(execute_bu=='TBU'){
        view_datas =  $.queryService.select("tm_checkbook_api_view_tbu").in("checkbook_no",checkbook_no_list).findAll();
    }else{
        view_datas =  $.queryService.select("tm_checkbook_api_view").in("checkbook_no",checkbook_no_list).findAll();
    }
    $.queryService.delete("tm_checkbook_po").in("checkbook_no",checkbook_no_list).execute();
    $.queryService.batchInsert("tm_checkbook_po",view_datas);

    var po_datas = $.queryService.select("tm_checkbook_po").in("checkbook_no",checkbook_no_list).findAll();
    logmsg("===============po_datas===============" + po_datas)
    $.queryService.batchInsert("tm_checkbook_po_check",po_datas);
    var checkbook_id_map = common.hashMap();
    for (var i = 0; i < po_datas.length; i++) {
        if (!checkbook_id_map[po_datas[i].checkbook_no]) {
            var list = common.arrayList();
            list.add(po_datas[i]);
            checkbook_id_map.put(po_datas[i].checkbook_no,list)
        }else {
            checkbook_id_map[po_datas[i].checkbook_no].add(po_datas[i])
        }
    }
    logmsg("===============checkbook_id_map===============" + checkbook_id_map)

    for (var key in checkbook_id_map) {
        var unknowErrorFlag = false;
        logmsg("===============key===============" + key)
        var senddata = checkbook_id_map.get(key);
        logmsg("===============senddata===============" + senddata)
        if (!common.isNullOrEmpty(senddata) && senddata.length > 0) {
            var checkbook_no = senddata[0].checkbook_no
            var clearing_company = senddata[0].clearing_company
            var currency = senddata[0].currency
            if(currency == "CNY"){
                currency = "RMB"
            }
            //checkbook_api_view.servprov_id是erp接口发来的，在locat.attribute20
            var servprov_id = senddata[0].code
            logmsg("=====承运商code为"+servprov_id)
            var pur_audit_user = senddata[0].pur_audit_user.substr(8)
            var cmments = senddata[0].cmments
            var create_date = senddata[0].create_date
            //明细
            var lineData = common.arrayList();
            for(var j=0;j<senddata.length;j++){
                var pk = senddata[j].id
                var erp_type = senddata[j].erp_type
                var accessorial_code_gid = senddata[j].accessorial_code_gid
                var quantity = senddata[j].quantity
                var cost = senddata[j].cost
                var charge_account = senddata[j].charge_account
                var center_cost = senddata[j].center_cost
                var budget_id = senddata[j].budget_number
                var sale_type = senddata[j].channel
                var project_id = senddata[j].project_id
                var tax_rate = senddata[j].tax_rate //税率
                var lii = {}
                if(execute_bu=='TBU'){
                    lii={
                        "OTM_LINE_ID":parseInt(pk),
                        "ITEM_CATEGORY":erp_type,
                        "ITEM_DESCRIPTION":accessorial_code_gid,
                        "QUANTITY":parseInt(quantity),
                        "UNIT_PRICE":parseFloat(cost),
                        "CHARGE_ACCOUNT":charge_account,
                        "COST_CENTER":center_cost,
                        "BUDGET_NUM":budget_id,
                        "CHANNEL":sale_type,
                        "ORG_ID":parseInt(clearing_company),
                        "ORIGINAL_ORG_ID":null,
                        "PROJECT_ID":project_id
                    }
                }else{
                    lii={
                        "OTM_LINE_ID":parseInt(pk),
                        "ITEM_CATEGORY":erp_type,
                        "ITEM_DESCRIPTION":"TRINA."+accessorial_code_gid,
                        "QUANTITY":parseInt(quantity),
                        "UNIT_PRICE":parseFloat(cost),
                        "CHARGE_ACCOUNT":charge_account,
                        "COST_CENTER":center_cost,
                        "BUDGET_NUM":budget_id,
                        "TAX_VAT_CODE":tax_rate==0?null:tax_rate,
                        "CHANNEL":sale_type,
                        "ORG_ID":parseInt(clearing_company),
                        "ORIGINAL_ORG_ID":null
                    }
                }
                lineData.add(lii);
            }
            var new_otmData = common.hashMap();
            var otmDat1 = common.hashMap()
            if(execute_bu=='TBU'){
                otmDat1 = common.hashMap(
                    "OTM_ID",checkbook_no,
                    "ORG_ID",parseInt(clearing_company),
                    "CURRENCY_CODE",currency,
                    "VENDOR_ID",parseInt(servprov_id),
                    "VENDOR_SITE_ID","",
                    "AGENT_NUMBER",pur_audit_user,
                    "COMMENTS",cmments,
                    "CREATE_DATE",create_date,
                    "TAX_VAT",tax_rate,
                    "ATTRIBUTE5",'N',
                    "ATTRIBUTE10",'Tracker',
                    "TERMS_NAME",'发票90天+6个月银承',
                    "Line_Data",lineData
                );
            }else{
                otmDat1 = common.hashMap(
                    "OTM_ID",checkbook_no,
                    "ORG_ID",parseInt(clearing_company),
                    "CURRENCY_CODE",currency,
                    "VENDOR_ID",parseInt(servprov_id),
                    "VENDOR_SITE_ID","",
                    "AGENT_NUMBER",pur_audit_user,
                    "COMMENTS",cmments,
                    "CREATE_DATE",create_date,
                    "Line_Data",lineData
                );
            }

            new_otmData.put("Data",otmDat1)
            logmsg("========json========"+new_otmData)
            try {
              // 发送数据
              var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp',new_otmData);
              logmsg("【po_order_2_erp】=>接口返回参数为 " + returnToken);
              var json = JSON.parse(returnToken);
              var status=json.bizcode === 10000?"S":"E"
              var P_MSG_DATA=null
              if(status=="S"){
                  //返回成功,更新对账单的po号
                  P_MSG_DATA=json.data.x_return_mesg
                  $.queryService.createUpdate("tm_checkbook").eq("checkbook_no",checkbook_no).set("audit_status","TRINA.SH_FIN_END").set("is_need_adjustment","0").set("settlement_stage","TRINA.SH_FIN_END").set("erp_return",P_MSG_DATA).update()
                  //
                  var update_sql="update tri_tm_settlement a set a.erp_return_pos =(select b.erp_pos from (select tcbl.settlement_id,regexp_replace((listagg(tcb.erp_return, '/') within group(order by tcb.erp_return)),'([^/]+)(/\\1)*(/|$)', '\\1\\3') as erp_pos from tri_tm_checkbook tcb left join tri_tm_checkbook_line tcbl on tcb.id = tcbl.checkbook_id where tcbl.settlement_id = a.id group by tcbl.settlement_id) b) where a.id IN (SELECT settlement_id FROM TRI_tm_CHECKBOOK_LINE  WHERE CHECKBOOK_no = '"+checkbook_no+"'  GROUP BY settlement_id)";
                  $.queryService.jdbcTemplate.update(update_sql);
                  //更新分摊结果的po号
                  $.queryService.createUpdate("tm_settlement_cost_share").eq("checkbook_id",checkbook_no).set("erp_return",P_MSG_DATA).update()
                  var cost_ids=$.queryService.select("tm_settlement_cost_share").eq("checkbook_id",checkbook_no).findAll("settlement_cost_id")
                  var settlement_cost_id_list=common.arrayList()
                  var settlement_cost_id_set=new java.util.HashSet()
                  cost_ids.forEach(function (cost_id){
                      settlement_cost_id_set.add(cost_id.settlement_cost_id)
                  })
                  settlement_cost_id_set.forEach(function (settlement_cost_id){
                      settlement_cost_id_list.add(settlement_cost_id)
                  })
                  settlement_cost_id_list.forEach(function (settlement_cost_id){
                      //同步到费用明细上的po号
                      var update_settlement_cost_sql = "UPDATE tri_tm_settlement_cost t\n" +
                          "SET erp_return = (\n" +
                          "    SELECT NVL(LISTAGG(DISTINCT s.erp_return, ',') WITHIN GROUP (ORDER BY s.erp_return), '')\n" +
                          "    FROM tri_tm_settlement_cost_share s\n" +
                          "    WHERE s.settlement_cost_id = t.id\n" +
                          "      AND s.settlement_cost_id = '" + settlement_cost_id + "'\n" +
                          ")\n" +
                          "WHERE EXISTS (\n" +
                          "    SELECT 1\n" +
                          "    FROM tri_tm_settlement_cost_share s\n" +
                          "    WHERE s.settlement_cost_id = t.id\n" +
                          "      AND s.settlement_cost_id = '" + settlement_cost_id + "'\n" +
                          ")";
                      $.queryService.jdbcTemplate.update(update_settlement_cost_sql);
                  })


              }else{
                  P_MSG_DATA=json.bizmsg
                  $.queryService.createUpdate("tm_checkbook").eq("checkbook_no",checkbook_no).set("audit_status","TRINA.SEND_FAILED").set("is_need_adjustment","1").set("erp_return",P_MSG_DATA).update()
              }
            } catch (e) {
              logmsg("========unknowError========"+e)
              unknowErrorFlag = true
            }

            if (unknowErrorFlag) {
              $.queryService.createUpdate("tm_checkbook").eq("checkbook_no",checkbook_no).set("audit_status","TRINA.SEND_FAILED").set("is_need_adjustment","1").set("erp_return","未知错误，请重试").set("checkbook_end_user",user).set("checkbook_end_date",common.now()).update()
            }else {
              $.queryService.createUpdate("tm_checkbook").eq("checkbook_no",checkbook_no).set("checkbook_end_user",user).set("checkbook_end_date",common.now()).update()
            }
        }
    }
}

// 查看对账单费用明细--打开panel
actions.tmCheckbookSearchOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0) {
        throw '请勾选一条对账单'
    }else if (rows.length > 1) {
        throw '请勾选一条对账单'
    }
    var datas  = $.queryService.select("tm_checkbook_line").eq("checkbook_id",rows[0].id).findAll();
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'checkbookLineData',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'checkbookLineData.showDialog',
        'rawEventData': 'data'
    }))
}

// 对账单-取消PO
actions.tm_erp_po_cancel = function($,namespace,request,response){
  logmsg("==========tm_erp_po_cancel========start=======")
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;
  var cancel_reason = aux.cancel_reason;
  if (common.isNullOrEmpty(cancel_reason)) {
    throw '请录入取消原因'
  }

  var logList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var logMap = common.hashMap();
    logMap.put("cancel_reason", cancel_reason);
    logMap.put("cancel_type", "po");
    logMap.put("checkbook_id", rows[i].checkbook_id);
    logMap.put("checkbook_no", rows[i].checkbook_no);
    logMap.put("erp_return", rows[i].erp_return);
    logMap.put("execute_bu", rows[i].execute_bu);
    logList.add(logMap)

    rows[i].erp_return = '已在ERP取消PO';
    rows[i].audit_status = 'TRINA.SEND_FAILED';
    rows[i].settlement_stage = 'TRINA.FIN_AUDIT';
   $.queryService.createUpdate("tm_settlement_cost_share").eq("checkbook_id",rows[i].checkbook_no).set("erp_return","已在ERP取消PO").update()

  }
  $.queryService.batchUpdate("tm_checkbook", rows, "erp_return", "audit_status", "settlement_stage");

  $.queryService.batchInsert("tm_checkbook_cancel_log", logList)

  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logmsg("==========tm_erp_po_cancel=========end========")
}

// 对账单-删除对账单
actions.tm_checkbook_delete = function($,namespace,request,response){
  logmsg("==========tm_checkbook_delete========start=======")
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;
  var cancel_reason = aux.cancel_reason;
  if (common.isNullOrEmpty(cancel_reason)) {
    throw '请录入删除原因'
  }

  var shareIdList = common.arrayList();
  var checkbookIdList = common.arrayList();
  //1、操作记录留存
  var logHeadList = common.arrayList();
  var logLineList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var logMap = common.hashMap();
    logMap.put("cancel_reason", cancel_reason);
    logMap.put("cancel_type", "head");
    logMap.put("checkbook_id", rows[i].checkbook_id);
    logMap.put("checkbook_no", rows[i].checkbook_no);
    logMap.put("erp_return", rows[i].erp_return);
    logMap.put("execute_bu", rows[i].execute_bu);
    $.queryService.insert("tm_checkbook_cancel_log", logMap);

    checkbookIdList.add(rows[i].id);

    var checkbookLineList = $.queryService.select("tm_checkbook_line").eq("checkbook_id", rows[i].id).findAll();
    for (var j = 0; j < checkbookLineList.length; j++) {
      shareIdList.add(checkbookLineList[j].settlement_cost_share_id);
      checkbookLineList[j].put("cancel_id", logMap.id);
      checkbookLineList[j].put("checkbook_line_id", checkbookLineList[j].id);
      checkbookLineList[j].remove("id");
      logLineList.add(checkbookLineList[j])
    }

    rows[i].put("cancel_id", logMap.id);
    rows[i].put("checkbook_id", rows[i].id);
    rows[i].remove("id");
    logHeadList.add(rows[i])
  }

  $.queryService.batchInsert("tm_checkbook_cancel", logHeadList);
  $.queryService.batchInsert("tm_checkbook_line_cancel", logLineList);


  //2、删除对账单及明细
  if (checkbookIdList.length > 0) {
    var checkbookIdList1 = common.arrayList();
    var checkbookIdCount1 = 0;
    var checkbookIdCount2 = 0;
    for (var i = 0; i < checkbookIdList.length; i++) {
      checkbookIdCount1++;
      checkbookIdCount2++;
      if (checkbookIdCount1 <= 500) {
          checkbookIdList1.add(checkbookIdList[i])
      }else {
        $.queryService.delete("tm_checkbook_line").in("checkbook_id", checkbookIdList1).execute();
        $.queryService.delete("tm_checkbook").in("id", checkbookIdList1).execute();
        //计数器回调
        checkbookIdCount1 = 0;
        checkbookIdList1.clear();
        checkbookIdList1.add(checkbookIdList[i]);
      }

      if (checkbookIdCount2 == checkbookIdList.length && checkbookIdList1.length > 0) {
        $.queryService.delete("tm_checkbook_line").in("checkbook_id", checkbookIdList1).execute();
        $.queryService.delete("tm_checkbook").in("id", checkbookIdList1).execute();
        //计数器回调
        checkbookIdCount1 = 0;
        checkbookIdList1.clear();
      }
    }
  }

  //3、结算单分摊、结算单明细、结算单状态回调
  common.handDeleteCheckbookSettlement($, shareIdList);


  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logmsg("==========tm_checkbook_delete=========end========")
}

// 对账单-删除对账单明细
actions.tm_checkbook_line_delete = function($,namespace,request,response){
  logmsg("==========tm_checkbook_line_delete========start=======")
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;
  var cancel_reason = aux.cancel_reason;
  if (common.isNullOrEmpty(cancel_reason)) {
    throw '请录入删除原因'
  }
  logmsg("==========rows========" + rows)
  logmsg("==========aux========" + aux)

  var shareIdList = common.arrayList();
  var checkbookIdList = common.arrayList();
  var checkbookLineIdList = common.arrayList();
  //1、操作记录留存
  var logHeadList = common.arrayList();
  var logLineList = common.arrayList();
  var logMap = common.hashMap();
  logMap.put("cancel_reason", cancel_reason);
  logMap.put("cancel_type", "line");
  logMap.put("execute_bu", rows[0].execute_bu);
  $.queryService.insert("tm_checkbook_cancel_log", logMap);

  var checkbookNoSet = new java.util.HashSet()
  for (var i = 0; i < rows.length; i++) {
    checkbookNoSet.add(rows[i].checkbook_no)
    checkbookLineIdList.add(rows[i].id);
    checkbookIdList.add(rows[i].checkbook_id);
    shareIdList.add(rows[i].settlement_cost_share_id);
    rows[i].put("cancel_id", logMap.id);
    rows[i].put("checkbook_line_id", rows[i].id);
    rows[i].remove("id");
    logLineList.add(rows[i])
  }

  $.queryService.batchInsert("tm_checkbook_line_cancel", logLineList);

  var checkbook_nos = '';
  checkbookNoSet.forEach(function (checkbookNo) {
    if (checkbook_nos == '') {
      checkbook_nos = checkbookNo;
    }else {
      checkbook_nos = checkbook_nos + '/' + checkbookNo
    }
  });
  logMap.put("checkbook_no", checkbook_nos);
  $.queryService.update("tm_checkbook_cancel_log", logMap, "checkbook_no");


  //2、删除对账单明细
  if (checkbookLineIdList.length > 0) {
    var checkbookLineIdList1 = common.arrayList();
    var checkbookLineIdCount1 = 0;
    var checkbookLineIdCount2 = 0;
    for (var i = 0; i < checkbookLineIdList.length; i++) {
      checkbookLineIdCount1++;
      checkbookLineIdCount2++;
      if (checkbookLineIdCount1 <= 500) {
          checkbookLineIdList1.add(checkbookLineIdList[i])
      }else {
        $.queryService.delete("tm_checkbook_line").in("id", checkbookLineIdList1).execute();
        //计数器回调
        checkbookLineIdCount1 = 0;
        checkbookLineIdList1.clear();
        checkbookLineIdList1.add(checkbookLineIdList[i]);
      }

      if (checkbookLineIdCount2 == checkbookLineIdList.length && checkbookLineIdList1.length > 0) {
        $.queryService.delete("tm_checkbook_line").in("id", checkbookLineIdList1).execute();
        //计数器回调
        checkbookLineIdCount1 = 0;
        checkbookLineIdList1.clear();
      }
    }
  }

  //3、结算单分摊、结算单明细、结算单状态回调
  common.handDeleteCheckbookSettlement($, shareIdList);

  //4、重新汇总对账单头上的金额
  if (checkbookIdList.length > 0) {
    var checkbookIdStr = '';
    var checkbookIdCount1 = 0;
    var checkbookIdCount2 = 0;
    for (var i = 0; i < checkbookIdList.length; i++) {
      checkbookIdCount1++;
      checkbookIdCount2++;
      if (checkbookIdCount1 <= 500) {
          checkbookIdStr = getWhereInStr(checkbookIdStr, checkbookIdList[i]);
      }else {
        // //检查是否有对账单的明细全部清空，有则删除对应对账单头
        // var selectHeadsql = "select t.id,(select count(1) from tri_tm_checkbook_line line where line.checkbook_id = t.id) as countt from tri_tm_checkbook t where t.id in ("+ checkbookIdStr +")";
        // logmsg("==========selectHeadsql====1====" + selectHeadsql)
        // var selectHeadList = $.queryService.jdbcTemplate.queryForList(selectHeadsql);
        // var deleteCheckbookId = common.arrayList();
        // if (selectHeadList.length > 0) {
        //   for (var k = 0; k < selectHeadList.length; k++) {
        //     if (selectHeadList[k].countt == 0) {
        //       deleteCheckbookId.add(selectHeadList[k].id);
        //     }
        //   }
        // }
        // if (deleteCheckbookId.length > 0) {
        //   $.queryService.delete("tm_checkbook").in("id", deleteCheckbookId).execute();
        // }
        var updateSql = "update tri_tm_checkbook t set t.cost = (select sum(line.cost) from tri_tm_checkbook_line line where line.checkbook_id = t.id) where t.id in ("+ checkbookIdStr +")"
        logmsg("==========updateSql====1====" + updateSql)
        $.queryService.jdbcTemplate.update(updateSql);
        //计数器回调
        checkbookIdCount1 = 0;
        checkbookIdStr = '';
        checkbookIdStr = getWhereInStr(checkbookIdStr, checkbookIdList[i]);
      }

      if (checkbookIdCount2 == checkbookIdList.length && checkbookIdStr != '') {
        // //检查是否有对账单的明细全部清空，有则删除对应对账单头
        // var selectHeadsql = "select t.id,(select count(1) from tri_tm_checkbook_line line where line.checkbook_id = t.id) as countt from tri_tm_checkbook t where t.id in ("+ checkbookIdStr +")";
        // logmsg("==========selectHeadsql====2====" + selectHeadsql)
        // var selectHeadList = $.queryService.jdbcTemplate.queryForList(selectHeadsql);
        // var deleteCheckbookId = common.arrayList();
        // if (selectHeadList.length > 0) {
        //   for (var k = 0; k < selectHeadList.length; k++) {
        //     if (selectHeadList[k].countt == 0) {
        //       deleteCheckbookId.add(selectHeadList[k].id);
        //     }
        //   }
        // }
        // if (deleteCheckbookId.length > 0) {
        //   $.queryService.delete("tm_checkbook").in("id", deleteCheckbookId).execute();
        // }
        var updateSql = "update tri_tm_checkbook t set t.cost = (select sum(line.cost) from tri_tm_checkbook_line line where line.checkbook_id = t.id) where t.id in ("+ checkbookIdStr +")"
        logmsg("==========updateSql===2=====" + updateSql)
        $.queryService.jdbcTemplate.update(updateSql);
        //计数器回调
        checkbookIdCount1 = 0;
        checkbookIdStr = '';
      }
    }
  }

  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logmsg("==========tm_checkbook_line_delete=========end========")
}

//结算单分摊、结算单明细、结算单状态回调
common.handDeleteCheckbookSettlement = function($, shareIdList){
  logmsg("=========shareIdList=======" + shareIdList);
  //2.1、处理分摊结果+查询对应费用明细
  var settlementList = common.arrayList();
  var settlementCostList = common.arrayList();
  if (shareIdList.length > 0) {
    var shareIdList1 = common.arrayList();
    var shareIdCount1 = 0;
    var shareIdCount2 = 0;
    for (var i = 0; i < shareIdList.length; i++) {
      shareIdCount1++;
      shareIdCount2++;
      if (shareIdCount1 <= 500) {
          shareIdList1.add(shareIdList[i])
      }else {
        //处理分摊结果
        $.queryService.createUpdate("tm_settlement_cost_share").in("id", shareIdList1)
                                                                .set("checkbook", null)
                                                                .set("shipment_bill_id", null)
                                                                .set("checkbook_id", null)
                                                                .set("erp_return", null)
                                                                .update()
        //查询费用明细
        var settlementCostSql = "select cost.* from tri_tm_settlement_cost cost where cost.id in (select sharee.settlement_cost_id from tri_tm_settlement_cost_share sharee where sharee.id in  "+shareIdList1.toString().replace("[","(").replace("]",")")+ ")"
          logmsg("=========settlementCostSql=======" + settlementCostSql);
        var settlementCostList1 = $.queryService.jdbcTemplate.queryForList(settlementCostSql);
        if (settlementCostList1.length > 0) {
          settlementCostList.addAll(settlementCostList1);
        }
        //查询结算单
        var settlementSql = "select se.* from tri_tm_settlement se where se.id in (select sharee.settlement_id from tri_tm_settlement_cost_share sharee where sharee.id in  "+shareIdList1.toString().replace("[","(").replace("]",")")+ ")"
          logmsg("=========settlementSql=======" + settlementSql);
        var settlementList1 = $.queryService.jdbcTemplate.queryForList(settlementSql);
        if (settlementList1.length > 0) {
          settlementList.addAll(settlementList1);
        }
        //计数器回调
        shareIdCount1 = 0;
        shareIdList1.clear();
        shareIdList1.add(shareIdList[i]);
      }

      if (shareIdCount2 == shareIdList.length && shareIdList1.length > 0) {
        //处理分摊结果
        $.queryService.createUpdate("tm_settlement_cost_share").in("id", shareIdList1)
                                                                .set("checkbook", null)
                                                                .set("shipment_bill_id", null)
                                                                .set("checkbook_id", null)
                                                                .set("erp_return", null)
                                                                .update()
        //查询费用明细
        var settlementCostSql = "select cost.* from tri_tm_settlement_cost cost where cost.id in (select sharee.settlement_cost_id from tri_tm_settlement_cost_share sharee where sharee.id in  "+shareIdList1.toString().replace("[","(").replace("]",")")+ ")"
        var settlementCostList1 = $.queryService.jdbcTemplate.queryForList(settlementCostSql);
        if (settlementCostList1.length > 0) {
          settlementCostList.addAll(settlementCostList1);
        }
        //查询结算单
        var settlementSql = "select se.* from tri_tm_settlement se where se.id in (select sharee.settlement_id from tri_tm_settlement_cost_share sharee where sharee.id in  "+shareIdList1.toString().replace("[","(").replace("]",")")+ ")"
        var settlementList1 = $.queryService.jdbcTemplate.queryForList(settlementSql);
        if (settlementList1.length > 0) {
          settlementList.addAll(settlementList1);
        }
        shareIdCount1 = 0;
        shareIdList1.clear();
      }
    }
  }

  logmsg("=========settlementCostList=======" + settlementCostList);
  logmsg("=========settlementList=======" + settlementList);
  //2.2、处理费用明细
  if (settlementCostList.length > 0) {
    for (var i = 0; i < settlementCostList.length; i++) {
      var sql= "select regexp_replace((listagg(tcbl.checkbook_no, '/') WITHIN GROUP(ORDER BY tcbl.checkbook_no)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_no from tri_tm_checkbook_line tcbl where tcbl.settlement_cost_id ='"+settlementCostList[i].id+"'";
      logmsg("=========sql====1===" + sql);
      var checkbook_ids=$.queryService.jdbcTemplate.queryForList(sql);
      if (checkbook_ids.size()>0) {
        var checkbook_no_str = common.isNullOrEmpty(checkbook_ids[0].checkbook_no) ? checkbook_ids[0].CHECKBOOK_NO : checkbook_ids[0].checkbook_no;
        if (common.isNullOrEmpty(checkbook_no_str)) {
          settlementCostList[i].checkbook_id = null
          settlementCostList[i].checkbook = null
        }else {
          settlementCostList[i].checkbook_id = checkbook_no_str
        }
      }
      settlementCostList[i].version=Integer.valueOf(settlementCostList[i].version)
    }

    logmsg("=========settlementCostList=======" + settlementCostList);
    $.queryService.batchUpdate("tm_settlement_cost", settlementCostList, "checkbook", "checkbook_id")
  }
  //2.3、处理结算单
  var settlementIdList = common.arrayList();
  if (settlementList.length > 0) {
    for (var i = 0; i < settlementList.length; i++) {
      settlementIdList.add(settlementList[i].id);
      var sql= "select regexp_replace((listagg(tcbl.checkbook_no, '/') WITHIN GROUP(ORDER BY tcbl.checkbook_no)), '([^/]+)(/\\1)*(/|$)', '\\1\\3') AS checkbook_no from tri_tm_checkbook_line tcbl where tcbl.settlement_id ='"+settlementList[i].id+"'";
      logmsg("=========sql===2====" + sql);
      var checkbook_ids=$.queryService.jdbcTemplate.queryForList(sql);
      if (checkbook_ids.size()>0) {
        var checkbook_no_str = common.isNullOrEmpty(checkbook_ids[0].checkbook_no) ? checkbook_ids[0].CHECKBOOK_NO : checkbook_ids[0].checkbook_no;
        if (common.isNullOrEmpty(checkbook_no_str)) {
          settlementList[i].checkbook_ids = null
          settlementList[i].checkbook_mark = null
        }else {
          settlementList[i].checkbook_ids = checkbook_no_str
        }
      }
      settlementList[i].version=Integer.valueOf(settlementList[i].version)
    }

    logmsg("=========settlementList=======" + settlementList);
    $.queryService.batchUpdate("tm_settlement", settlementList, "checkbook_mark", "checkbook_ids")
  }
  if (settlementIdList.length > 0) {
    var update_sql="update tri_tm_settlement a set a.erp_return_pos =(select b.erp_pos from (select tcbl.settlement_id,regexp_replace((listagg(tcb.erp_return, '/') within group(order by tcb.erp_return)),'([^/]+)(/\\1)*(/|$)', '\\1\\3') as erp_pos from tri_tm_checkbook tcb left join tri_tm_checkbook_line tcbl on tcb.id = tcbl.checkbook_id where tcbl.settlement_id = a.id group by tcbl.settlement_id) b) where a.id IN "+settlementIdList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','");
    logmsg("=========update_sql=======" + update_sql);
    $.queryService.jdbcTemplate.update(update_sql);
  }
}

function getWhereInStr(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}

// 对账单-其他结算方式
actions.tm_checkbook_offline = function($,namespace,request,response){
  logmsg("==========tm_checkbook_offline========start=======")
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;
  var cancel_reason = aux.cancel_reason;
  var cancel_type = aux.cancel_type;
  if (common.isNullOrEmpty(cancel_type)) {
    throw '请选择线下结算方式'
  }
  if (common.isNullOrEmpty(cancel_reason)) {
    throw '请录入删除原因'
  }

  var shareIdList = common.arrayList();
  var checkbookIdList = common.arrayList();
  //1、操作记录留存
  var logHeadList = common.arrayList();
  var logLineList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var logMap = common.hashMap();
    logMap.put("cancel_reason", cancel_reason);
    logMap.put("cancel_type", cancel_type);
    logMap.put("checkbook_id", rows[i].checkbook_id);
    logMap.put("checkbook_no", rows[i].checkbook_no);
    logMap.put("erp_return", rows[i].erp_return);
    logMap.put("execute_bu", rows[i].execute_bu);
    $.queryService.insert("tm_checkbook_cancel_log", logMap);

    checkbookIdList.add(rows[i].id);

    var checkbookLineList = $.queryService.select("tm_checkbook_line").eq("checkbook_id", rows[i].id).findAll();
    for (var j = 0; j < checkbookLineList.length; j++) {
      checkbookLineList[j].put("cancel_id", logMap.id);
      checkbookLineList[j].put("checkbook_line_id", checkbookLineList[j].id);
      checkbookLineList[j].remove("id");
      logLineList.add(checkbookLineList[j])
    }

    rows[i].put("audit_status", cancel_type);
    rows[i].put("settlement_stage", cancel_type);
    rows[i].put("cancel_id", logMap.id);
    rows[i].put("checkbook_id", rows[i].id);
    rows[i].remove("id");
    logHeadList.add(rows[i])
  }

  $.queryService.createUpdate("tm_checkbook").in("id", checkbookIdList).set("audit_status", cancel_type).set("settlement_stage", cancel_type).update();

  $.queryService.batchInsert("tm_checkbook_cancel", logHeadList);
  $.queryService.batchInsert("tm_checkbook_line_cancel", logLineList);


  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logmsg("==========tm_checkbook_offline=========end========")
}

// 查看对账单预生产PO费用明细--打开panel
actions.tmCheckbookPoViewSearchOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0) {
        throw '请勾选一条对账单'
    }else if (rows.length > 1) {
        throw '请勾选一条对账单'
    }

    var sql = "select * from tm_checkbook_api_view t where t.checkbook_no = '"+ rows[0].checkbook_no +"'";
    if (rows[0].execute_bu == 'TBU') {
      sql = "select * from tm_checkbook_api_view_tbu t where t.checkbook_no = '"+ rows[0].checkbook_no +"'";
    }
    logmsg("===============sql============" + sql);
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'checkbookApiViewData',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'checkbookApiViewData.showDialog',
        'rawEventData': 'data'
    }))
}

// 对账单-删除对账单
actions.send_checkbook_email = function($,namespace,request,response){
  logmsg("==========send_checkbook_email========start=======")
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;
  var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logmsg("======otmHost=====" + otmHost);

  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    throw '请勾选对账单再操作'
  }

  //1、查询费用明细并汇总
  var checkbookNoList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    checkbookNoList.add(rows[i].checkbook_no);
  }

  var selectSql = "select * from (select t.rate_item,t.currency,sum(t.cost) as sum_cost from tri_tm_checkbook_line t where t.checkbook_no in "+checkbookNoList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" GROUP by t.rate_item,t.currency) order by rate_item"
  logmsg("===============selectSql============" + selectSql);
  var selectList = $.queryService.jdbcTemplate.queryForList(selectSql);

  if (selectList.length <= 0) {
    throw '出错，未查询到费用信息'
  }

  var costSumByCurrencyMap = common.hashMap();
  var costSumByRateItemMap = common.hashMap();
  for (var i = 0; i < selectList.length; i++) {
    var rate_item = selectList[i].rate_item;
    var sum_cost = selectList[i].sum_cost;
    var currency = selectList[i].currency;
    if (!costSumByCurrencyMap[currency]) {
      costSumByCurrencyMap.put(currency, parseFloat(sum_cost))
    }else {
      costSumByCurrencyMap.put(currency, parseFloat(sum_cost)+parseFloat(costSumByCurrencyMap.get(currency)))
    }

    if (!costSumByRateItemMap[rate_item]) {
      var map = common.hashMap();
      map.put(currency, parseFloat(sum_cost))
      costSumByRateItemMap.put(rate_item, map)
    }else {
      if (!costSumByRateItemMap.get(rate_item).get(currency)) {
        costSumByRateItemMap.get(rate_item).put(currency, parseFloat(sum_cost));
      }else {
        costSumByRateItemMap.get(rate_item).put(currency, parseFloat(sum_cost)+parseFloat(costSumByRateItemMap.get(rate_item).get(currency)))
      }
    }
  }
  logmsg("===============costSumByCurrencyMap============" + costSumByCurrencyMap);
  logmsg("===============costSumByRateItemMap============" + costSumByRateItemMap);

  //2、获取收件人和抄送人
  var execute_bu = rows[0].execute_bu;
  var order_type = rows[0].order_type;
  var orderTypeStr = (order_type.indexOf('国际') >= 0 ? 'oversea' : 'inland');
  var queryTypeStr1 = execute_bu+ '_' + orderTypeStr +"_checkbook_email";
  var queryTypeStr2 = execute_bu+ '_' + orderTypeStr +"_checkbook_email_copy";
  logmsg("===============queryTypeStr1============" + queryTypeStr1);
  logmsg("===============queryTypeStr2============" + queryTypeStr2);
  var emailData = $.queryService.select("md_base_data").eq("query_type", queryTypeStr1).findAll();
  var copyData = $.queryService.select("md_base_data").eq("query_type", queryTypeStr2).findAll();
  if (emailData.length <= 0 && copyData.length <= 0) {
    throw '未查询到收件人和抄送人参数配置信息'
  }

  var emailList = common.arrayList();
  var emailCopyList = common.arrayList();

  for (var i = 0; i < emailData.length; i++) {
    if (!common.isNullOrEmpty(emailData[i].des)) {
      var split_list = emailData[i].des.toString().split(';')
      for (var j = 0; j < split_list.length; j++) {
        emailList.add(split_list[j]);
      }
    }
  }
  for (var i = 0; i < copyData.length; i++) {
    if (!common.isNullOrEmpty(copyData[i].des)) {
      var split_list = copyData[i].des.toString().split(';')
      for (var j = 0; j < split_list.length; j++) {
        emailCopyList.add(split_list[j]);
      }
    }
  }

  if (otmHost.indexOf('otms.trinasolar')<0) {
    emailList.clear()
    emailCopyList.clear()
    emailList.add("ian.gao@logwirecloud.com");
    emailCopyList.add("colby.cao@logwirecloud.com");
  }

  if (emailList.length <= 0) {
    throw '未查询到有效的收件人邮箱信息'
  }

  //3、构造邮件信息
  var emailTitleStr1 = (order_type.indexOf('国际') >= 0 ? '国际' : '国内');
  var emailTitleStr2 = (execute_bu=='CMBU' ? '组件' : (execute_bu == 'TBU' ? '支架' : (execute_bu == 'MMBU' ? '主材' : '储能')))
  var emailTitleStr3 = rows[0].checkbook_no.toString().split('-')[0]
  logmsg("===============emailTitleStr1============" + emailTitleStr1);
  logmsg("===============emailTitleStr2============" + emailTitleStr2);
  logmsg("===============emailTitleStr3============" + emailTitleStr3);
  var title = emailTitleStr3 + '期账单-' + emailTitleStr1 + emailTitleStr2;
  if (otmHost.indexOf('otms.trinasolar')<0) {
    title = '【测试】' + title;
  }
  logmsg("===============title============" + title);

  var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"

  content += "<h4>"+ emailTitleStr3 + '期' + emailTitleStr1 + emailTitleStr2 +"物流应付费用，对账结果如下：</h4>"
  // content += "<h4>20251031期国际组物流应付费用，对账结果如下：</h4>"

  //第一个表格
  content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
    "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>币种</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>总金额</th>"
  content = content + "</tr>";

  var currencyList = common.arrayList();
  for (var key in costSumByCurrencyMap) {
    logmsg("===============key=1===========" + key);
    logmsg("===============costSumByCurrencyMap.get(key)=1===========" + costSumByCurrencyMap.get(key));
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
    "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ key +"</td>"+
    "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ costSumByCurrencyMap.get(key) +"</td>"
    content = content + "</tr>";
    currencyList.add(key);
  }
  content = content + "</table>"
  logmsg("===============currencyList============" + currencyList);

  //第二个表格
  content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
    "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>费用项</th>";
      for (var i = 0; i < currencyList.length; i++) {
        content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>"+ currencyList[i] +"金额</th>";
      }
  content = content + "</tr>";
  for (var key in costSumByRateItemMap) {
    logmsg("===============key=2===========" + key);
    var sumCostMap = costSumByRateItemMap.get(key);
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
    "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ key +"</td>";
    for (var i = 0; i < currencyList.length; i++) {
      var sumCost = sumCostMap.get(currencyList[i]);
      content = content + "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ (common.isNullOrEmpty(sumCost) ? '' : sumCost) +"</td>";
    }
    content = content + "</tr>";
  }
  content = content + "</table>"
  content = content + "</body></html>"

  //4、发送邮件
  var fileList = common.arrayList();
  messageEmailService.send(title, content, emailList, emailCopyList, fileList, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码

  response.code = 'none';
  response.message = '操作成功'
  logmsg("==========send_checkbook_email=========end========")
}

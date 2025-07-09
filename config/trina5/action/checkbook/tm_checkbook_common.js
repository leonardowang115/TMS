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
  var actionData = request.body;
  var aux = actionData.aux;
  var rows =actionData.selectedRows;

  for (var i = 0; i < rows.length; i++) {
    rows[i].erp_return = '已在ERP取消PO['+ rows[i].erp_return +']';
  }
  $.queryService.batchUpdate("tm_checkbook", rows);
}

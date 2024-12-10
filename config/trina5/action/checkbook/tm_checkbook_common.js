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
    var status = aux.status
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
    var ctx;
    var user = $.userName;
    if (execute_bu=='TBU'){
        //支架的对账完成
        ctx = new TaskContext($.user.tenant,"DEFAULT.ADMIN","tbu_erp_po_task")
    }else{
        //其他
    }
    var clearing_company_list = $.queryService.select("md_clearing_company_query").findAll();
    var check_map = common.hashMap();
    for (var i = 0; i < clearing_company_list.length; i++) {
        check_map.put(clearing_company_list[i].code,clearing_company_list[i].id);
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
            }else {
               // throw '对账单['+ rows[i].checkbook_id +']的结算公司有误，请联系管理员处理'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_erp_po.clearing_company_error", [rows[i].checkbook_no], "默认内容");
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
    $.task(ctx, [rows,namespace,"",auxValues,user])
    //response.message = "已交后台处理，请稍后查询发送结果"
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_erp_po.backend_processing")
}
tasks.tbu_erp_po_task = function ($, taskContext, args) {

}
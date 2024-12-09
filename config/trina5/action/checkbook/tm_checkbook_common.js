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
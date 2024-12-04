function logmsg(msg){
    common.getLogger("********tms_settlement_common.js********").info(msg)
}
//结算单-承运商审批
actions.tm_ser_audit = function($,namespace,request,response){
    var rows = request.body.selectedRows;
    logmsg('========选中的数据为=============' +common.toJson(rows))
    var nowdate = $.now();
    var user=$.userName

    // 1、按订单类型分类，并记录gid
    var shipment_no_list = common.arrayList();
    var inlandIdList = common.arrayList();
    var overseaIdList = common.arrayList();
    var execute_bu=rows[0].execute_bu
    logmsg("==========执行bu为"+execute_bu)
    if (execute_bu=="CMBU"){
        logmsg("==========组件bu进来了"+execute_bu)
    }else if(execute_bu=="TBU"){
        for(var i=0;i<rows.length;i++) {
            shipment_no_list.add(rows[i].shipment_no);
            if (rows[i].order_type == '国内支架') {
                inlandIdList.add(rows[i].id)
            }else {
                overseaIdList.add(rows[i].id)
            }
        }

        // 1.1、国内业务，校验POD是否上传
        if (inlandIdList.length > 0) {
            var inlandPodCheckList = $.queryService.select("tm_shipment").in("id",inlandIdList).isNull("pod_file").ne("complete_status","CLOSED").findAll("shipment_no");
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
        if (overseaIdList.length > 0) {
            var overseaPodCheckList = $.queryService.select("tm_shipment").in("id",overseaIdList).isNull("pod_file").ne("complete_status","CLOSED").llike("inco_term","D").findAll("shipment_no");
            if (overseaPodCheckList.length > 0) {
                var overseaErrorXidList = common.arrayList();
                for (var i = 0; i < overseaPodCheckList.length; i++) {
                    overseaErrorXidList.add(overseaPodCheckList[i].shipment_no);
                }
                //throw '国际支架业务的运单'+ overseaErrorXidList +'未上传POD，无法发起结算审批'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_oversea_ship_no_pod", [overseaErrorXidList], "默认内容");

            }
        }

        // 2、更新数据
        var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).eq("settlement_stage","TRINA.SER_AUDIT").eq("execute_bu","TBU").findAll();
        if (checkList.length == shipment_no_list.length) {
            $.queryService.createUpdate("tm_settlement").in("shipment_no",shipment_no_list)
                .set("audit_status", "TRINA.SH_SERV_APPROVED")
                .set("settlement_stage", "TRINA.LOG_AUDIT")
                .set("serv_audit_user",user)
                .set("serv_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_list)
                .set("audit_status", "TRINA.SH_SERV_APPROVED")
                .set("settlement_stage", "TRINA.LOG_AUDIT")
                .set("serv_audit_user",user)
                .set("serv_audit_time",nowdate)
                .update()
        }else {
            //throw '勾选的数据中，已被他人更新，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_been_updated");
        }
        logmsg("========tms_ser_audit=============end==========")
        tm_settlement_record($,shipment_no_list,"TRINA.SH_SERV_APPROVED","SER_AUDIT","LOG_AUDIT",user,null);
    }else if(execute_bu=="MMBU"){

    }else if(execute_bu=="ESBU"){

    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    response.code = 'none'
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass");

}
//结算单审批记录添加
function tm_settlement_record($,shipment_no_list,settlement_status,stage1,stage2,user_name,remark){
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
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }else{
        var user1 = user
    }
    var status = aux.status
    var remark= aux.remark;
    var updateFin1IdList = common.arrayList();
    var updateCusIdList = common.arrayList();
    var execute_bu=rows[0].execute_bu

    if (execute_bu=='CMBU'){
        //组件
    }else if(execute_bu=='TBU'){
        //支架
        // 1、数据状态校验--是否为物流处理阶段
        var idList = common.arrayList();
        var inlandIdList = common.arrayList();
        var overseaIdList = common.arrayList();
        for (var i = 0; i < rows.length; i++) {
            remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
            rows[i].approval_opinion = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
            idList.add(rows[i].id);
            if (rows[i].order_type == '国内支架') {
                inlandIdList.add(rows[i].id)
            }else {
                overseaIdList.add(rows[i].id)
            }
        }

        var checkList = $.queryService.select("tm_settlement").in("id",idList).eq("settlement_stage","TRINA.LOG_AUDIT").eq("execute_bu","TBU").findAll();
        if (checkList.length == idList.length) {
            if (status==1) {
                // 2、审批通过
                // 2.1、物流审批，国际支架业务，判断是否进入单证关务审批--基础数据校验
                var tmsBasemodelList=$.queryService.select("md_expense_details_query").findAll();
                var checkList = common.arrayList();
                for (var i = 0; i < tmsBasemodelList.length; i++) {
                    checkList.add(tmsBasemodelList[i].des)
                }
                var customsUpdateIdList = common.arrayList();
                if (overseaIdList.length > 0) {
                    customsUpdateIdList = $.queryService.select("tm_settlement_cost").in("settlement_id",overseaIdList).in("rate_item",checkList).findAll("shipment_no");
                }
                // 2.2、根据查询到的需要关务单证审批的shipment_gid，分别处理勾选数据
                for (var i = 0; i < rows.length; i++) {
                    var flag = false;
                    for (var j = 0; j < customsUpdateIdList.length; j++) {
                        if (rows[i].shipment_no == customsUpdateIdList[j].shipment_no) {
                            flag = true;
                            break;
                        }
                    }
                    if (flag) {
                        rows[i].audit_status = "TRINA.SH_LOG_APPROVED";
                        rows[i].settlement_stage = "TRINA.CUSTOMOS_AUDIT";
                        rows[i].log_audit_user = user;
                        rows[i].log_audit_date = nowdate;
                        updateCusIdList.add(rows[i].id);
                    }else {
                        rows[i].audit_status = "TRINA.SH_LOG_APPROVED";
                        rows[i].settlement_stage = "TRINA.FIN1_AUDIT";
                        rows[i].log_audit_user = user;
                        rows[i].log_audit_date = nowdate;
                        updateFin1IdList.add(rows[i].shipment_gid);
                    }
                }
                // 2.3、更新
                $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","log_audit_user","log_audit_date")
                if (updateCusIdList.length > 0) {
                    $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",updateCusIdList)
                        .set("audit_status", "TRINA.SH_LOG_APPROVED")
                        .set("settlement_stage", "TRINA.CUSTOMOS_AUDIT")
                        .set("log_audit_user",user)
                        .set("log_audit_time",nowdate)
                        .update()
                }
                if (updateFin1IdList.length > 0) {
                    $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",updateFin1IdList)
                        .set("audit_status", "TRINA.SH_LOG_APPROVED")
                        .set("settlement_stage", "TRINA.FIN1_AUDIT")
                        .set("log_audit_user",user)
                        .set("log_audit_time",nowdate)
                        .update()
                }
            }else {
                // 3、审批驳回
                if (remark == null || remark == '' || remark == undefined) {
                    //throw '驳回时，请填写备注'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.rehect_add_remark");
                }
                for (var i = 0; i < rows.length; i++) {
                    rows[i].audit_status = "TRINA.SH_LOG_REJECT";
                    rows[i].settlement_stage = "TRINA.SER_AUDIT";
                    rows[i].log_audit_user = user;
                    rows[i].log_audit_time = nowdate;
                }
                $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","log_audit_user","log_audit_time")
                $.queryService.createUpdate("tm_settlement_cost").in("settlement_id",idList)
                    .set("audit_status", "TRINA.SH_LOG_REJECT")
                    .set("settlement_stage", "TRINA.SER_AUDIT")
                    .set("log_audit_user",user)
                    .set("log_audit_time",nowdate)
                    .update()
            }
        }else {
            //throw '勾选的数据中，已被他人更新，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_been_updated");
        }
        logmsg("========tms_log_audit=============end==========")
    }else if(execute_bu=='MMBU'){
        //主材
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }

    if (status == '1') {
        tm_settlement_record($,updateCusIdList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.CUSTOMOS_AUDIT",user,aux.remark);
        tm_settlement_record($,updateFin1IdList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.FIN1_AUDIT",user,aux.remark);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
    }else {
        tm_settlement_record($,idList,"TRINA.SH_LOG_REJECT","TRINA.LOG_AUDIT","TRINA.SER_AUDIT",user,aux.remark);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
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
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }else{
        var user1 = user
    }
    var status = aux.status
    var remark= aux.remark;
    var reject=aux.reject;
    var execute_bu=rows[0].execute_bu
    if (execute_bu=='CMBU'){
        //组件
    }else if(execute_bu=='TBU'){
        //支架
        // 1、数据状态校验
        var shipment_no_ist = common.arrayList();
        for (var i = 0; i < rows.length; i++) {
            // 1.1、审批通过时构造通过数据
            if (status==1) {
                rows[i].audit_status = "TRINA.SH_CUSTOMOS_APPROVED";
                rows[i].settlement_stage = "TRINA.FIN1_AUDIT";
                rows[i].cus_audit_user = user;
                rows[i].cus_audit_date = nowdate;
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
                rows[i].cus_audit_user = user;
                rows[i].cus_audit_date = nowdate;
            }
            remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
            rows[i].approval_opinion = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
            shipment_no_ist.add(rows[i].shipment_no);
        }
        // 1.3、校验勾选数据是否全部为单证关务处理阶段
        var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_ist).eq("settlement_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu","TBU").findAll();
        if (checkList.length == shipment_no_ist.length) {
            // 2、批量更新
            $.queryService.batchUpdate("tm_settlement",rows,"audit_status","settlement_stage","approval_opinion","cus_audit_user","cus_audit_date");
            if (status==1) {
                $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_ist)
                    .set("audit_status", "TRINA.SH_CUSTOMOS_APPROVED")
                    .set("settlement_stage", "TRINA.FIN1_AUDIT")
                    .set("cus_audit_user",user)
                    .set("cus_audit_date",nowdate)
                    .update()
            }else {
                $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_ist)
                    .set("audit_status", "TRINA.SH_CUSTOMOS_REJECT")
                    .set("settlement_stage", reject)
                    .set("customs_audit_user",user)
                    .set("customs_audit_time",nowdate)
                    .update()
            }
        }else {
            //throw '勾选的数据中，已被他人更新，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_been_updated");
        }

    }else if(execute_bu=='MMBU'){
        //主材
    }else if(execute_bu=='ESBU'){
        //储能
    }else{
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.incorrect_bu",[execute_bu],'默认内容');
    }
    if (status == '1') {
        tm_settlement_record($,shipment_no_ist,"TRINA.SH_FIN_APPROVED","TRINA.CUSTOMOS_AUDIT","TRINA.FIN1_AUDIT",user,aux.remark)
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_ser_audit.tbu_ship_aduit_pass")
    }else {
        tm_settlement_record($,shipment_no_ist,"TRINA.SH_CUSTOMOS_REJECT","TRINA.CUSTOMOS_AUDIT",reject,user,aux.remark);
        response.code = 'none'
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_log_audit.reject_success")
    }
}
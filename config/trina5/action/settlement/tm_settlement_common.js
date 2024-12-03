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
        var checkList = $.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).eq("settlement_stage","SER_AUDIT").eq("execute_bu","TBU").findAll();
        if (checkList.length == shipment_no_list.length) {
            $.queryService.createUpdate("tm_settlement").in("shipment_no",shipment_no_list)
                .set("audit_status", "TRINA.SH_SERV_APPROVED")
                .set("settlement_stage", "LOG_AUDIT")
                .set("serv_audit_user",user)
                .set("serv_audit_date",nowdate)
                .update()
            $.queryService.createUpdate("tm_settlement_cost").in("shipment_no",shipment_no_list)
                .set("audit_status", "TRINA.SH_SERV_APPROVED")
                .set("settlement_stage", "LOG_AUDIT")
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

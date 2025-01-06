function logmsg(msg) {
    common.getLogger("**********tm_order_pod_common.js**********").info(msg);
}
//国内回单-回单确认按钮
actions.tm_lw_pod_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var pod_id_list=common.arrayList()
    var shipemnt_id_list=common.arrayList()
    rows.forEach(function (item){
        pod_id_list.add(item.id)
        shipemnt_id_list.add(item.sp__id)
    })
    $.queryService.createUpdate("tm_lw_pod")
        .in("id",pod_id_list)
        .set("confirm_status","CONFIRMED")
        .update();
    //运单也进行确认
    if(shipemnt_id_list.size()>0){
        common.tm_generate_settlement($,rows[0].execute_bu,shipemnt_id_list)
    }
}

//海外pod-审核pod
actions.tm_lw_pod_lotline_approve_pod = function($,namespace, request, response) {
    logmsg("===========tm_lw_pod_lotline_approve_pod========");
    var rows = request.body.selectedRows;
    var user_name = $.userName;

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "approved";
        rows[i].approved_user = user_name;
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status","approved_user");

    response.code = 'none';
    response.message = 'success';
}

//海外pod-退回pod
actions.tm_lw_pod_lotline_reject_pod = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "returned"
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status");

    response.code = 'none';
    response.message = 'success';
}


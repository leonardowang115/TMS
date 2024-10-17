function logmsg(msg) {
    common.getLogger("update_tax_rate.js").info(msg);
}
actions.batch_update_new_ac_set_open = function($,namespace, request, response) {
    // var rows = request.body.selectedRows;
    // var aux=request.body.aux
    // logmsg("=======aux========" + aux);
    // if (aux.selectAll){
    //     throw '该功能不支持全选操作'
    // }
    // var map = common.hashMap();
    // if (rows.length > 1) {
    //     map.put("new_ac_set",null);
    // }else {
    //     map = rows[0];
    // }
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    logmsg("===========ob_list==========" + ob_list);
    logmsg("===========selectAll==========" + selectAll);
    if (rows.length>1){
        rows[0].new_ac_set=""
    }
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能更新结算公司"
        }
    })

    var ob_gid_hashSet=new java.util.HashSet()
    rows.forEach(function (row) {
        ob_gid_hashSet.add(row.order_base_gid)
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BatchUpdateNewAcSetPanel',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BatchUpdateNewAcSetPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//批量更新账套
actions.BatchUpdateNewAcSetPanelSubmit = function($,namespace, request, response) {
    // var aux = request.body.aux;
    // var rows=aux.rows
    var aux = request.body.aux;
    var rows=aux.rows
    var new_ac_set=aux.new_ac_set
    if (common.isNullOrEmpty(new_ac_set)){
        throw '账套必填！'
    }
        logmsg("=======new_ac_set========" + new_ac_set);
    var order_base_list=common.arrayList()
    rows.forEach(function (row){
        order_base_list.add(row.order_base_line_gid)
    })
    logmsg("=======order_base_list========" + order_base_list);

    $.queryService.createUpdate("order_base_line").in("order_base_line_gid", order_base_list)
        .set("new_ac_set", new_ac_set).update()
    response.message='更新成功'
}
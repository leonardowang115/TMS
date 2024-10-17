function logmsg(msg) {
    common.getLogger("update_tax_rate.js").info(msg);
}
actions.tax_rate_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    logmsg("=======aux========" + aux);
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("tax_rate",null);
        map.put("remark",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BatchUpdateTaxRatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BatchUpdateTaxRatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//批量更新税率更新
actions.BatchUpdateTaxRateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var tax_rate=aux.SpBatchUpdatePanel.tax_rate
    var remark=aux.SpBatchUpdatePanel.remark

    logmsg("=======tax_rate========" + tax_rate);

    // if (common.isNullOrEmpty(tax_rate)){
    //     throw '税率不能为空'
    // }else if(isNaN(tax_rate)){
    //     throw '必须填写数字'
    // }else if(tax_rate<0){
    //     throw '必须大于0'
    // }else if(tax_rate>1){
    //     throw '必须小于1'
    // }
    var checkbook_list=common.arrayList()
    rows.forEach(function (row){
        checkbook_list.add(row.id)
    })
    logmsg("=======checkbook_list========" + checkbook_list);

    $.queryService.createUpdate("checkbookmodel_line").in("id", checkbook_list)
        .set("tax_rate", tax_rate).set("remark", remark).update()
    response.message='更新成功'
}
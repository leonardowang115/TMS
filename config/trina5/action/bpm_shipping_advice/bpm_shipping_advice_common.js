function logmsg(msg) {
    common.getLogger("**********bpm_shipping_advice_common.js**********").info(msg);
}
actions.open_bpm_work_group_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length>1){
        rows[0].log_work_group=""
        rows[0]._TX_CODE="I"
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'bpm_work_group_data',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'bpm_work_group_data.showDialog',
        'rawEventData': 'data'
    }))
}
//更新发货通知物流工作组
actions.update_bpm_work_group = function($,namespace, request, response) {
    var aux = request.body.aux;
    var log_work_group=aux.bpm_work_group_data.log_work_group
    if (common.isNullOrEmpty(log_work_group)){
        throw '物流工作组必填！'
    }
    var rows=aux.rows
    rows.forEach(function (row) {
        row.put("log_work_group",log_work_group)
    })
    $.queryService.batchUpdate("tm_bpm_shipping_advice", rows, "log_work_group");
    response.code = "none";
    response.message = "更新成功";
}
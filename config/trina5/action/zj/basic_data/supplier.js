function logmsg(msg){
    common.getLogger("********supplier.js********").info(msg)
}
/*
* 支架-供应商管理-批量更新按钮-打开panel*/
actions.supplierUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("code",null);
        map.put("name",null);
        map.put("refer_id",null);
        map.put("refer_code",null);
        map.put("is_active",null);
        map.put("tbu",null);
        map.put("cmbu",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'supplierUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'supplierUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
/*支架-供应商管理-批量更新确认*/
actions.supplierUpdatePanelSubmit = function($,namespace, request, response) {

    var aux = request.body.aux;
    var supplierUpdatePanel = aux.supplierUpdatePanel;
    var rows = aux.rows;
    if(_isNullOrEmpty(supplierUpdatePanel.is_active)){
        throw'是否激活不能为空！！'
    }
    for (var i = 0; i < rows.length; i++) {
        if ((rows.length > 1 && !_isNullOrEmpty(supplierUpdatePanel.is_active)) || rows.length==1) {
            rows[i].is_active = supplierUpdatePanel.is_active;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(supplierUpdatePanel.tbu)) || rows.length==1) {
            rows[i].tbu = supplierUpdatePanel.tbu;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(supplierUpdatePanel.cmbu)) || rows.length==1) {
            rows[i].cmbu = supplierUpdatePanel.cmbu;
        }

    }
    logmsg("=======rows为========" + common.toJson(rows));

    $.queryService.batchUpdate("md_party",rows,"is_active","tbu","cmbu");
    //返回信息
    response.code = "none";
    response.message ="success";
}
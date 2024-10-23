function logmsg(msg){
    common.getLogger("********md_location.js********").info(msg)
}
/*支架-交通港管理-批量更新-打开panel*/
actions.mdPortUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("code",null);
        map.put("province",null);
        map.put("city",null);
        map.put("route",null);
        map.put("description",null);
        map.put("refer_code",null);
        map.put("is_active",null);
    }else {
        map = rows[0];
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'portUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'portUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
/*支架-交通港管理-批量更新-确认*/
actions.mdPortUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var portUpdatePanel = aux.portUpdatePanel;
    var rows = aux.rows;
    //构造新语句
    if(_isNullOrEmpty(portUpdatePanel.is_active)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.servprovUpdatePanelSubmit.is_active_empty")
    }

    for (var i = 0; i < rows.length; i++) {
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.province)) {
            rows[i].province = portUpdatePanel.province;
        }
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.city)) {
            rows[i].city = portUpdatePanel.city;
        }
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.route)) {
            rows[i].route = portUpdatePanel.route;
        }
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.description)) {
            rows[i].description = portUpdatePanel.description;
        }
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.refer_code)) {
            rows[i].refer_code = portUpdatePanel.refer_code;
        }
        if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.is_active)) {
            rows[i].is_active = portUpdatePanel.is_active;
        }
    }
    logmsg("=======rows========" + rows);

    $.queryService.batchUpdate("md_location",rows,"is_active","refer_code","province","city","route","description");

    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
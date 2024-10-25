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


/*
* 支架-运输地点管理-批量更新-打开panel*/
actions.mdTransportationUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("打开之前的数据为",common.toJson(rows))
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("code",null);
        map.put("province",null);
        map.put("city",null);
        map.put("route",null);
        map.put("description",null);
        map.put("refer_code",null);
        map.put("refer_id",null);
        map.put("is_active",null);
        map.put("tbu",null);
        map.put("cmbu",null);
    }else {
        map = rows[0];
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'transportationUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'transportationUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
/*支架-运输地点管理-批量更新-确认*/
actions.mdTransportationUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var transportationUpdatePanel = aux.transportationUpdatePanel;
    var rows = aux.rows;
    //构造新语句
    if(_isNullOrEmpty(transportationUpdatePanel.is_active)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.servprovUpdatePanelSubmit.is_active_empty")
    }

    for (var i = 0; i < rows.length; i++) {
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.province)) || rows.length ==1) {
            rows[i].province = transportationUpdatePanel.province;
        }

        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.city)) || rows.length ==1) {
            rows[i].city = transportationUpdatePanel.city;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.zone)) || rows.length ==1) {
            rows[i].zone = transportationUpdatePanel.zone;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.description)) || rows.length ==1) {
            rows[i].description = transportationUpdatePanel.description;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.refer_code)) || rows.length ==1) {
            rows[i].refer_code = transportationUpdatePanel.refer_code;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.refer_id)) || rows.length ==1) {
            rows[i].refer_id = transportationUpdatePanel.refer_id;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.is_active)) || rows.length ==1) {
            rows[i].is_active = transportationUpdatePanel.is_active;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.tbu)) || rows.length ==1) {
            rows[i].tbu = transportationUpdatePanel.tbu;
        }
        if ((rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.cmbu)) || rows.length ==1) {
            rows[i].cmbu = transportationUpdatePanel.cmbu;
        }
    }
    logmsg("====批量更新前的rows为"+common.toJson(rows))

    $.queryService.batchUpdate("md_location",rows,"is_active","refer_id","refer_code","province","city","zone","description","tbu","cmbu");
    logmsg("====批量更新的rows为"+common.toJson(rows))
    var list = common.arrayList();
    var old_list=common.arrayList()
   /* rows.forEach(function (row){
        var map = common.hashMap();
        map.put("locationXid",row.location_xid)
        map.put("locationFullName",row.location_name)
        map.put("locationName",row.attribute1)
        map.put("isActive",row.is_active)
        map.put("description",row.description)
        map.put("city",row.city)
        map.put("province",row.province)
        map.put("country",row.country_code3_gid)
        map.put("contacts",row.attribute2)
        map.put("tel",row.attribute3)
        map.put("email",row.attribute4)
        map.put("type",row.attribute5)
        map.put("zone1",row.zone1)
        map.put("insertDate",common.formatDateTime(row.insert_date, 'yyyy-MM-dd HH:mm:ss'))
        map.put("insertUser",row.insert_user)
        map.put("portCode",row.attribute7)
        list.add(map)
        var old_map_big=common.hashMap()
        var old_map=common.hashMap()
        old_map.put("address",row.description)
        old_map.put("is_active",row.is_active)
        old_map.put("location_xid",row.location_xid)
        old_map.put("location_type",row.attribute5)
        old_map.put("country",row.country_code3_gid)
        old_map.put("city",row.city)
        old_map_big.put("header",old_map)
        old_list.add(old_map_big)
    })*/
    //调用新的srm接口
    /*logmsg("调用新的srm接口的list为"+common.toJson(list))
    try {
        common.location_to_srm_com($, list)
    } catch (e) {
        logmsg("====调用新的srm接口报错"+e)
    }
    //调用旧的srm接口
    logmsg("调用旧的srm接口的list为"+common.toJson(old_list))
    try {
        common.location_to_srm_old($, old_list);
    } catch (e) {
        logmsg("====调用旧的srm接口报错"+e)
    }*/
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
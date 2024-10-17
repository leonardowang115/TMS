function logmsg(msg){
    common.getLogger("********master_data.js********").info(msg)
}
// 基础数据失效启用
actions.active_base_model = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (!_isNullOrEmpty(rows[0].is_active)) {
        // 启用
        $.queryService.createUpdate("tms_base_model").in("id",ids_list).set("is_active",null).update();
    }else {
        // 失效
        $.queryService.createUpdate("tms_base_model").in("id",ids_list).set("is_active","失效").update();
    }
    response.code = 'none';
    response.message = '操作成功'
}
//-批量更新交通港--打开panel
actions.portUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====portUpdateOpenPanel=====rows=============" + rows)

    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("loaction_xid",null);
        map.put("province",null);
        map.put("city",null);
        map.put("zone1",null);
        map.put("description",null);
        map.put("attribute2",null);
        map.put("attribute3",null);
        map.put("attribute4",null);
        map.put("supplier_gid",null);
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
//交通港--批量更新
actions.portUpdatePanelSubmit = function($,namespace, request, response) {
    logmsg("=======portUpdatePanelSubmit========");
    //var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======aux========" + aux);
    var portUpdatePanel = aux.portUpdatePanel;
    var rows = aux.rows;
    logmsg("=======portUpdatePanel=====portUpdatePanel===" + portUpdatePanel);
    //构造新语句
    if(_isNullOrEmpty(portUpdatePanel.is_active)){
        throw'是否激活不能为空！！'
    }

    for (var i = 0; i < rows.length; i++) {
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.province)) {
        rows[i].province = portUpdatePanel.province;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.city)) {
        rows[i].city = portUpdatePanel.city;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.zone1)) {
        rows[i].zone1 = portUpdatePanel.zone1;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.description)) {
        rows[i].description = portUpdatePanel.description;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.supplier_gid)) {
        rows[i].supplier_gid = portUpdatePanel.supplier_gid;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.attribute2)) {
        rows[i].attribute2 = portUpdatePanel.attribute2;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.attribute3)) {
        rows[i].attribute3 = portUpdatePanel.attribute3;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.attribute4)) {
        rows[i].attribute4 = portUpdatePanel.attribute4;
      }
      if (rows.length > 1 && !_isNullOrEmpty(portUpdatePanel.is_active)) {
        rows[i].is_active = portUpdatePanel.is_active;
      }
    }
    logmsg("=======rows========" + rows);

    $.queryService.batchUpdate("location",rows,"attribute2","attribute3","attribute4","is_active","supplier_gid","province","city","zone1","description");

    //返回信息
    response.code = "none";
    response.message ="更新成功";
}
//-批量更新承运商--打开panel
actions.servprovUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====servprovUpdateOpenPanel=====rows=============" + rows)

    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("location_xid",null);
        map.put("attribute2",null);
        map.put("attribute3",null);
        map.put("attribute4",null);
        map.put("is_active",null);
        map.put("is_tbu",null);
        map.put("is_zujian",null);
    }else {
        map = rows[0];
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'servprovUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'servprovUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//承运商--批量更新
actions.servprovUpdatePanelSubmit = function($,namespace, request, response) {
    logmsg("=======servprovUpdatePanelSubmit========");
    //var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======aux========" + aux);
    var servprovUpdatePanel = aux.servprovUpdatePanel;
    var rows = aux.rows;
    logmsg("=======servprovUpdatePanel========" + servprovUpdatePanel);
    if(_isNullOrEmpty(servprovUpdatePanel.is_active)){
        throw'是否激活不能为空！！'
    }

    for (var i = 0; i < rows.length; i++) {
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.attribute2)) || rows.length==1) {
        rows[i].attribute2 = servprovUpdatePanel.attribute2;
      }
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.attribute3))||rows.length==1) {
        rows[i].attribute3 = servprovUpdatePanel.attribute3;
      }
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.attribute4))||rows.length==1) {
        rows[i].attribute4 = servprovUpdatePanel.attribute4;
      }
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.is_active))||rows.length==1) {
        rows[i].is_active = servprovUpdatePanel.is_active;
      }
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.is_tbu))||rows.length==1) {
        rows[i].is_tbu = servprovUpdatePanel.is_tbu;
      }
      if ((rows.length > 1 && !_isNullOrEmpty(servprovUpdatePanel.is_zujian))||rows.length==1) {
        rows[i].is_zujian = servprovUpdatePanel.is_zujian;
      }
    }
    logmsg("=======rows为========" + common.toJson(rows));

    $.queryService.batchUpdate("location",rows,"attribute2","attribute3","attribute4","is_active","is_tbu","is_zujian");

    //返回信息
    response.code = "none";
    response.message ="success";
}
//-批量更新运输地点--打开panel
actions.transportationUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====transportationUpdateOpenPanel=====rows=============" + rows)

    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("location_xid",null);
        map.put("province",null);
        map.put("city",null);
        map.put("zone1",null);
        map.put("description",null);
        map.put("attribute2",null);
        map.put("attribute3",null);
        map.put("attribute4",null);
        map.put("supplier_gid",null);
        map.put("is_active",null);
        map.put("is_tbu",null);
        map.put("is_zujian",null);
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
//运输地点--批量更新
actions.transportationUpdatePanelSubmit = function($,namespace, request, response) {
    logmsg("=======transportationUpdatePanelSubmit========");
    //var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======aux========" + aux);
    var transportationUpdatePanel = aux.transportationUpdatePanel;
    var rows = aux.rows;
    logmsg("=======transportationUpdatePanel========" + transportationUpdatePanel);
    //构造新语句
    if(_isNullOrEmpty(transportationUpdatePanel.is_active)){
        throw'是否激活不能为空！！'
    }

    for (var i = 0; i < rows.length; i++) {
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.province)) {
        rows[i].province = transportationUpdatePanel.province;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.city)) {
        rows[i].city = transportationUpdatePanel.city;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.zone1)) {
        rows[i].zone1 = transportationUpdatePanel.zone1;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.description)) {
        rows[i].description = transportationUpdatePanel.description;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.supplier_gid)) {
        rows[i].supplier_gid = transportationUpdatePanel.supplier_gid;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.attribute2)) {
        rows[i].attribute2 = transportationUpdatePanel.attribute2;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.attribute3)) {
        rows[i].attribute3 = transportationUpdatePanel.attribute3;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.attribute4)) {
        rows[i].attribute4 = transportationUpdatePanel.attribute4;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.is_active)) {
        rows[i].is_active = transportationUpdatePanel.is_active;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.is_tbu)) {
        rows[i].is_tbu = transportationUpdatePanel.is_tbu;
      }
      if (rows.length > 1 && !_isNullOrEmpty(transportationUpdatePanel.is_zujian)) {
        rows[i].is_zujian = transportationUpdatePanel.is_zujian;
      }
    }
    logmsg("=======rows========" + rows);

    $.queryService.batchUpdate("location",rows,"attribute2","attribute3","attribute4","is_active","supplier_gid","province","city","zone1","description","is_tbu","is_zujian");

    logmsg("====批量更新的rows为"+common.toJson(rows))
    var list = common.arrayList();
    var old_list=common.arrayList()
    rows.forEach(function (row){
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
    })
    //调用新的srm接口
    logmsg("调用新的srm接口的list为"+common.toJson(list))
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
    }
    //返回信息
    response.code = "none";
    response.message ="更新成功";
}

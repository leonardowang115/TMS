function logmsg(msg) {
    common.getLogger("**********update_tms_order_release.js**********").info(msg);
}
//国内订单信息更新
actions.tms_inland_or_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("project_id",null);
        map.put("supplier",null);
        map.put("source_location_xid",null);
        map.put("dest_location_xid",null);
        map.put("transport_mode",null);
        map.put("remark",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'InlandORBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'InlandORBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//国内基础订单信息更新确认
actions.InlandORBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.InlandORBatchUpdatePanel
    logmsg("====panel"+common.toJson(panel))
    var update_map=common.hashMap()
    update_map.put("dest_location_xid",panel.dest_location_xid)
    update_map.put("dest_location_gid",panel.dest_location_gid)
    update_map.put("source_location_xid",panel.source_location_xid)
    update_map.put("source_location_gid",panel.source_location_gid)
    update_map.put("clearing_company",panel.clearing_company)
    update_map.put("cost_center",panel.cost_center)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    update_map.put("transport_mode",panel.transport_mode)
    update_map.put("supplier",panel.supplier)
    update_map.put("supplier_gid",panel.supplier_gid)
    update_map.put("remark",panel.remark)
    update_map.put("equipment_group_xid",panel.equipment_group_xid)
    update_map.put("equipment_group_gid",panel.equipment_group_gid)
    update_map.put("early_pickup_date",panel.early_pickup_date)
    update_map.put("arrange_date",panel.arrange_date)
    update_map.put("goods_info",panel.goods_info)
    update_map.put("pi_number",panel.pi_number)
    update_map.put("sub_pi_number",panel.sub_pi_number)
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_gid_list.add(row.order_release_gid)
    })
    logmsg("========order_release_gid_list为"+common.toJson(order_release_gid_list))
    var update = $.queryService.createUpdate("tms_order_release").in("order_release_gid",order_release_gid_list);
    for (var key in update_map) {
        if (order_release_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    response.message='更新成功'
}

//国际订单信息更新
actions.tms_oversea_or_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("project_id",null);
        map.put("supplier",null);
        map.put("source_location_xid",null);
        map.put("dest_location_xid",null);
        map.put("transport_mode",null);
        map.put("remark",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'overseaORBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'overseaORBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//国际基础订单信息更新确认
actions.overORBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.overseaORBatchUpdatePanel
    logmsg("====panel"+common.toJson(panel))
    var update_map=common.hashMap()
    update_map.put("dest_location_xid",panel.dest_location_xid)
    update_map.put("dest_location_gid",panel.dest_location_gid)
    update_map.put("source_location_xid",panel.source_location_xid)
    update_map.put("source_location_gid",panel.source_location_gid)
    update_map.put("clearing_company",panel.clearing_company)
    update_map.put("cost_center",panel.cost_center)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    update_map.put("transport_mode",panel.transport_mode)
    update_map.put("supplier",panel.supplier)
    update_map.put("supplier_gid",panel.supplier_gid)
    update_map.put("remark",panel.remark)
    update_map.put("pol",panel.pol)
    update_map.put("pol_gid",panel.pol_gid)
    update_map.put("pod",panel.pod)
    update_map.put("pod_gid",panel.pod_gid)
    update_map.put("equipment_group_xid",panel.equipment_group_xid)
    update_map.put("equipment_group_gid",panel.equipment_group_gid)
    update_map.put("early_pickup_date",panel.early_pickup_date)
    update_map.put("arrange_date",panel.arrange_date)
    update_map.put("pi_number",panel.pi_number)
    update_map.put("sub_pi_number",panel.sub_pi_number)
    update_map.put("tc_servprov_xid",panel.tc_servprov_xid)
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_gid_list.add(row.order_release_gid)
    })
    logmsg("========order_release_gid_list为"+common.toJson(order_release_gid_list))
    var update = $.queryService.createUpdate("tms_order_release").in("order_release_gid",order_release_gid_list);
    for (var key in update_map) {
        if (order_release_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    response.message='更新成功'
}


//国内筛选费率弹窗
actions.tms_inland_filter_rate_openPanel = function($,namespace, request, response) {
    var row = request.body.selectedRows[0];
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    //构造数据
    var list=common.inland_rate_mate($,row,common.hashMap(),true)
    logmsg("=====费率列表为"+common.toJson(list))
    //判断是否已调度生成运单
    var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
    if (shipment_list.length){
        throw '订单号:'+row.order_release_xid+"已调度完成,请刷新重试"
    }
    var count=1;
    list.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'inland_rate_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'inland_rate_data.showDialog',
        'rawEventData': 'data'
    }))
}
//跳转到国际筛选费率页面
actions.go_to_tms_oversea_filter_rate = function($, namespace, request, response){
    //var order_release_gid=request.body.selectedRows[0].order_release_gid
    var rows=request.body.selectedRows
    var order_release_gid_str=""
    rows.forEach(function (row){
        //判断是否已调度生成运单
        /*var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
        if (shipment_list.length){
            throw '订单号:'+row.order_release_gid.replace("TRINA.","")+"已调度完成,请刷新重试"
        }*/
        order_release_gid_str+=row.order_release_gid+"&"
    })
    order_release_gid_str=order_release_gid_str.substring(0,order_release_gid_str.length-1)
    logmsg("=====订单号字符串为"+order_release_gid_str)
    var url = "/#/l/order_release_rate_match_page/edit?id="+order_release_gid_str;
    response.code = "open";
    response.data = {
        url: url
    }
}
//拖车费率选定合同
actions.road_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_gid=request.body.aux.source_location_gid
    var pol_gid=request.body.aux.pol_gid
    var equipment_group_xid=request.body.aux.equipment_group_xid
    //var servprov_gid=request.body.aux.servprov_gid
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_base_gid_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_base_gid_list.add(query[key])
        }else{
            order_base_gid_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.get_box_type_para_name($,equipment_group_xid)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_gid!=source_location_gid){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].dest_location_gid!=pol_gid){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0][attribute]<=0){
            throw '箱型费用小于0,请检查'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }
    }
    //更新此费率和承运商
    if (!common.isNullOrEmpty(rows[0].servprov_xid)){
        $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_base_gid_list)
            .set("trailer_rate_id", rows[0].rate_geo_gid)//海国际拖车费率
            .set("trailer_rate_label", rows[0].rate_geo_desc)//海国际拖车费率标号
            .set("servprov_xid",rows[0].servprov_xid)//承运商
            .set("servprov_gid",rows[0].servprov_gid)
            .update()
    }else{
        $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_base_gid_list)
            .set("trailer_rate_id", rows[0].rate_geo_gid)//海国际拖车费率
            .set("trailer_rate_label", rows[0].rate_geo_desc)//海国际拖车费率标号
            .update()
    }
    response.message="选中成功"
}
//海运费率选定合同
actions.ocean_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var pol_gid=request.body.aux.pol_gid
    var pod_gid=request.body.aux.pod_gid
    var equipment_group_gid=request.body.aux.equipment_group_gid
    //var servprov_gid=request.body.aux.servprov_gid
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_base_gid_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_base_gid_list.add(query[key])
        }else{
            order_base_gid_list.add(key)
        }
    }
    logmsg("===订单号为"+order_base_gid_list)
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_gid!=pol_gid){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].dest_location_gid!=pod_gid){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0].equipment_group_gid!=equipment_group_gid){
            throw '箱型不匹配,不能选择此费率'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }
    }
    //更新此费率和承运商
    $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_base_gid_list)
        .set("ocean_rate_id", rows[0].rate_geo_gid)//海运费率
        .set("ocean_rate_label", rows[0].rate_geo_desc)//海运费率标号
        .set("servprov_xid",rows[0].servprov_xid)//承运商
        .set("servprov_gid",rows[0].servprov_gid)
        .update()
    response.message="选中成功"
}
//local_charge费率选定合同
actions.local_charge_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var pol_gid=request.body.aux.pol_gid
    var pod_gid=request.body.aux.pod_gid
    var equipment_group_gid=request.body.aux.equipment_group_gid
    //var servprov_gid=request.body.aux.servprov_gid
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_base_gid_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_base_gid_list.add(query[key])
        }else{
            order_base_gid_list.add(key)
        }
    }
    logmsg("===订单号为"+order_base_gid_list)
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_gid!=pol_gid){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].dest_location_gid && rows[0].dest_location_gid!=pod_gid){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0].equipment_group_gid!=equipment_group_gid){
            throw '箱型不匹配,不能选择此费率'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }
    }
    //更新此费率和承运商
    $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_base_gid_list)
        .set("local_charge_rate_id", rows[0].rate_geo_gid)//local_charge费率
        .set("local_charge_rate_label", rows[0].rate_geo_desc)//local_charge费率标号
        .update()
    response.message="选中成功"
}
//自动筛选费率按钮
actions.automatically_choose_contracts = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====rows[0]"+common.toJson(rows))
    var road_rate_list=common.road_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====road_rate_list为"+common.toJson(road_rate_list))
    var ocean_rate_list=common.ocean_rate_mate($,rows[0],true,common.hashMap(),"match")
    logmsg("=====ocean_rate_list为"+common.toJson(ocean_rate_list))
    var local_charge_rate_list=common.local_charge_rate_mate($,rows[0],true,common.hashMap())
    logmsg("=====local_charge_rate_list为"+common.toJson(local_charge_rate_list))
    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'road_rate_search',
            value: {
                rows: road_rate_list
            }
        },
        {
            name: 'ocean_rate_search',
            value: {
                rows: ocean_rate_list
            }
        },
        {
            name: 'local_charge_rate_search',
            value: {
                rows: local_charge_rate_list
            }
        }

    )


}
//支架订单信息更新
actions.tms_or_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持选择全部操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("project_id",null);
        map.put("supplier",null);
        map.put("source_location_xid",null);
        map.put("dest_location_xid",null);
        map.put("transport_mode",null);
        map.put("remark",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'oRBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'oRBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//支架订单信息更新确认
actions.oRBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.oRBatchUpdatePanel
    logmsg("====panel"+common.toJson(panel))
    var update_map=common.hashMap()
    update_map.put("dest_location_xid",panel.dest_location_xid)
    update_map.put("dest_location_gid",panel.dest_location_gid)
    update_map.put("source_location_xid",panel.source_location_xid)
    update_map.put("source_location_gid",panel.source_location_gid)
    update_map.put("clearing_company",panel.clearing_company)
    update_map.put("cost_center",panel.cost_center)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    update_map.put("transport_mode",panel.transport_mode)
    update_map.put("supplier",panel.supplier)
    update_map.put("supplier_gid",panel.supplier_gid)
    if (rows[0].order_type=='国际支架'){
        update_map.put("pol",panel.pol)
        update_map.put("pol_gid",panel.pol_gid)
        update_map.put("pod",panel.pod)
        update_map.put("pod_gid",panel.pod_gid)
    }
    update_map.put("remark",panel.remark)
    update_map.put("equipment_group_xid",panel.equipment_group_xid)
    update_map.put("equipment_group_gid",panel.equipment_group_gid)
    update_map.put("early_pickup_date",panel.early_pickup_date)
    update_map.put("arrange_date",panel.arrange_date)
    update_map.put("goods_info",panel.goods_info)
    update_map.put("pi_number",panel.pi_number)
    update_map.put("sub_pi_number",panel.sub_pi_number)
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_gid_list.add(row.order_release_gid)
    })
    logmsg("========order_release_gid_list为"+common.toJson(order_release_gid_list))
    var update = $.queryService.createUpdate("tms_order_release").in("order_release_gid",order_release_gid_list);
    for (var key in update_map) {
        if (order_release_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    response.message='更新成功'
}

//基础订单筛选费率弹窗
actions.order_release_filter_rate = function($,namespace, request, response) {
    var rows=request.body.selectedRows;
    var row = request.body.selectedRows[0];
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    if (row.order_type=='国内支架'){
        //构造数据
        var list=common.inland_rate_mate($,row,common.hashMap(),true)
        logmsg("=====费率列表为"+common.toJson(list))
        var count=1;
        list.forEach(function (item) {
            item.put("_TX_CODE","I")
            item.put("seq_id",count)
            count++
        })
        response.setCode('dataset')
        response.appendCode('raw_event')
        response.appendData({
            'name': 'inland_rate_data',
            'value': {
                rows: list
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'inland_rate_data.showDialog',
            'rawEventData': 'data'
        }))
    }else if(row.order_type='国际支架'){
        var order_release_gid_str=''
        rows.forEach(function (row){
            //判断是否已调度生成运单
            /*var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
            if (shipment_list.length){
                throw '订单号:'+row.order_release_gid.replace("TRINA.","")+"已调度完成,请刷新重试"
            }*/
            order_release_gid_str+=row.order_release_gid+"&"
        })
        order_release_gid_str=order_release_gid_str.substring(0,order_release_gid_str.length-1)
        var url = "/#/l/order_release_rate_match_page/edit?id="+order_release_gid_str;
        response.code = "open";
        response.data = {
            url: url
        }
    }

}

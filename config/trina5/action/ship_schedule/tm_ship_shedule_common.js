function logmsg(msg) {
    common.getLogger("**********tm_ship_schedule_common**********").info(msg);
}
/**
 * 亿海蓝船期发布订阅
 */
actions.tmElaneShipSubscribe = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    var tenant_name = $.getStringPreference('elane.tenant_name', '');
    var updateList = common.arrayList();
    rows.forEach(function(row){
        var subscribeParams = common.hashMap();

        subscribeParams.put("SCAC", row.scac);
        subscribeParams.put("Route", '');
        subscribeParams.put("POLCode", row.port_of_departure_code);
        subscribeParams.put("PODCode", row.port_of_destination_code);
        subscribeParams.put("Vessel", '');
        subscribeParams.put("TransportType", "1");
        subscribeParams.put("RequestId", row.id);
        subscribeParams.put("TenantName", tenant_name);
        subscribeParams.put("ReferenceData", {});

        // 船期订阅接口调用
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ship_subscribe", subscribeParams);
        subscribeResult = JSON.parse(subscribeResult);
        if(subscribeResult.state == 100){
            // 更新订阅标志位和订阅时间
            row.whether_subscribed = '1';
            row.subscription_date = common.now();
            row.query_id = subscribeResult.queryid;
            updateList.add(row);
        }
    })
    if(updateList.length){
        $.queryService.batchUpdate("tm_ship_schedule", updateList, "whether_subscribed", "subscription_date", "query_id");
    }
    response.message = StringUtils.format("发布订阅：%d 条，成功：%d 条", rows.length, updateList.length);
}


/**
 * 亿海蓝接收船期信息接口
 */
actions.tmElaneShipPortInfo = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var data = JSON.parse(jsonData);
    var message;
    var code;

    var shipSchedules = $.queryService.select("tm_ship_schedule").eq("scac", data.scac).eq("port_of_departure_code", data.depportcode).eq("port_of_destination_code", data.arrportcode).eq('whether_subscribed','1').findAll();
    if(shipSchedules.length){
        var ship_schedule = shipSchedules[0];
        data.ship_schedule_id = ship_schedule.id;
        try{
            // 船期明细表1时间格式转换
            data.cutoffportdate = common.isNullOrEmpty(data.cutoffportdate) ? null :common.parseDateTime(data.cutoffportdate, "yyyy-MM-dd HH:mm");
            data.cutoffdocdate = common.isNullOrEmpty(data.cutoffdocdate) ? null :common.parseDateTime(data.cutoffdocdate, "yyyy-MM-dd HH:mm");
            data.cutoffvgmdate = common.isNullOrEmpty(data.cutoffvgmdate) ? null :common.parseDateTime(data.cutoffvgmdate, "yyyy-MM-dd HH:mm");
            data.depportarrive_e = common.isNullOrEmpty(data.depportarrive_e) ? null :common.parseDateTime(data.depportarrive_e, "yyyy-MM-dd HH:mm");
            data.depportarrive_a = common.isNullOrEmpty(data.depportarrive_a) ? null :common.parseDateTime(data.depportarrive_a, "yyyy-MM-dd HH:mm");
            data.depportberth_e = common.isNullOrEmpty(data.depportberth_e) ? null :common.parseDateTime(data.depportberth_e, "yyyy-MM-dd HH:mm");
            data.depportberth_a = common.isNullOrEmpty(data.depportberth_a) ? null :common.parseDateTime(data.depportberth_a, "yyyy-MM-dd HH:mm");
            data.depportdepart_e = common.isNullOrEmpty(data.depportdepart_e) ? null :common.parseDateTime(data.depportdepart_e, "yyyy-MM-dd HH:mm");
            data.depportdepart_a = common.isNullOrEmpty(data.depportdepart_a) ? null :common.parseDateTime(data.depportdepart_a, "yyyy-MM-dd HH:mm");
            data.arrportarrive_e = common.isNullOrEmpty(data.arrportarrive_e) ? null :common.parseDateTime(data.arrportarrive_e, "yyyy-MM-dd HH:mm");
            data.arrportarrive_s = common.isNullOrEmpty(data.arrportarrive_s) ? null :common.parseDateTime(data.arrportarrive_s, "yyyy-MM-dd HH:mm");
            data.arrportarrive_a = common.isNullOrEmpty(data.arrportarrive_a) ? null :common.parseDateTime(data.arrportarrive_a, "yyyy-MM-dd HH:mm");
            data.arrportberth_e = common.isNullOrEmpty(data.arrportberth_e) ? null :common.parseDateTime(data.arrportberth_e, "yyyy-MM-dd HH:mm");
            data.arrportberth_a = common.isNullOrEmpty(data.arrportberth_a) ? null :common.parseDateTime(data.arrportberth_a, "yyyy-MM-dd HH:mm");
            data.updatedate = common.isNullOrEmpty(data.updatedate) ? null :common.parseDateTime(data.updatedate, "yyyy-MM-dd HH:mm");

            $.queryService.insert("tm_ship_schedule_line_one", data);

            data.transitship.forEach(function(row){
                row.ship_schedule_id = ship_schedule.id;
                row.shiping_line_one_id = data.id;
                // 船期明细表2时间格式转换
                row.arrive_e = common.isNullOrEmpty(row.arrive_e) ? null :common.parseDateTime(row.arrive_e, "yyyy-MM-dd HH:mm");
                row.arrive_a = common.isNullOrEmpty(row.arrive_a) ? null :common.parseDateTime(row.arrive_a, "yyyy-MM-dd HH:mm");
                row.berth_e = common.isNullOrEmpty(row.berth_e) ? null :common.parseDateTime(row.berth_e, "yyyy-MM-dd HH:mm");
                row.berth_a = common.isNullOrEmpty(row.berth_a) ? null :common.parseDateTime(row.berth_a, "yyyy-MM-dd HH:mm");
                row.depart_e = common.isNullOrEmpty(row.depart_e) ? null :common.parseDateTime(row.depart_e, "yyyy-MM-dd HH:mm");
                row.depart_a = common.isNullOrEmpty(row.depart_a) ? null :common.parseDateTime(row.depart_a, "yyyy-MM-dd HH:mm");

            })
            $.queryService.batchInsert("tm_ship_schedule_line_two", data.transitship);
            message = "成功接收";
            code = "200";
            //根据船期id查找对应的基础订单
            var ob_list=$.queryService.select("tm_order_base").eq("ship_schedule_id",data.ship_schedule_id).findAll()
            if (ob_list.length){
                //更新对应基础订单的预计到港时间
                $.queryService.createUpdate("tm_order_base").eq("ship_schedule_id",data.ship_schedule_id).set("eta",data.arrportarrive_e).update()
                //更新对应运单的预计到港时间
                $.queryService.createUpdate("tm_shipment").eq("order_base_id",ob_list[0].id).set("m_eta",data.arrportarrive_e).update()
                //重新调用wms装车计划接口
                var sp_list=$.queryService.select("tm_shipment_query").eq("order_base_id",ob_list[0].id).in("shipment_type","1,3").eq("is_outgoing","0").findAll()
                common.tm_resolve_loading_plan_result($,sp_list)
            }
        }catch(e){
            logmsg(e)
            code = "201";
            message = "接收失败，请检查类型";
        }
    }else{
        code = "202";
        message = "未找到符合的SCAC、起运港、目的港的船期订阅记录"
    }
    response.code = code;
    response.message = message;
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneShipPortInfo", "亿海蓝_接收船期信息")
}


/**
 * 亿海蓝船期地图
 */
actions.tmGetElaneShipMap = function($, namespace, request, response){
    var tenant_name = $.getStringPreference('elane.tenant_name', '');
    var map_url = $.getStringPreference('elane.ship_schedule_map', '');
    var url=map_url+"?tenantname="+tenant_name
    response.code = "open";
    response.data = {
        url: url
    }
}

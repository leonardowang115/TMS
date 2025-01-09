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
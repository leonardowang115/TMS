function logmsg(msg) {
    common.getLogger("**********to_oms_in_order_interface.js**********").info(msg);
}
/**
 * 基础订单同步
 *
 */
actions.to_oms_in_order = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var rows = JSON.parse(jsonData);
    var to_oms_in_order_list=common.arrayList()
    if(rows.so){
        var inOrderList = $.queryService.select("to_oms_in_order")
            .eq("so_no", rows.so)
            .find(rows.pageNo-1,rows.pageSize);
        var inOrderListCount = $.queryService.select("to_oms_in_order")
            .eq("so_no", rows.so)
            .count();
    }else{
        logmsg("-----------rows---------"+ common.toJson(rows))
        var inOrderList = $.queryService.select("to_oms_in_order")
            .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
            .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
            .find(rows.pageNo-1,rows.pageSize);
        var inOrderListCount = $.queryService.select("to_oms_in_order")
            .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
            .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
            .count();
    }


    inOrderList.forEach(function(item){
        var map = common.hashMap();

        map.put("orderNo", item.order_no);
        map.put("status", item.status);
        map.put("dataSource", item.data_source);
        map.put("agentSysStatus", item.agent_sys_status);
        map.put("laneType", item.lane_type);
        map.put("customerPiReal", item.customer_pi_real);
        map.put("businessType", item.business_type);
        map.put("channel", item.channel);
        map.put("drNo",item.dr_no);
        map.put("agentName", item.agent_name);
        map.put("customerName", item.customer_name);
        map.put("totalQty", item.total_qty);
        map.put("totalMw", item.total_mw);
        map.put("orderLineNo", item.order_line_no);
        map.put("insertUser", item.insert_user);
        map.put("insertDate", item.insert_date);
        map.put("id", item.id);
        map.put("so", item.so_no);
        map.put("soLine", item.so_line_no);
        map.put("product", item.product);
        map.put("power", item.power);
        map.put("qty", item.qty);
        map.put("watts", item.watts);
        map.put("batch", item.lot_no);
        map.put("containerNO", item.container_no);
        to_oms_in_order_list.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",to_oms_in_order_list)
    result_map.put("total",inOrderListCount)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","to_oms_in_order","OMS release订单同步",jsonData,response,"OMS")

}
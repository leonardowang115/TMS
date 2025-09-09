function logmsg(msg) {
    common.getLogger("**********to_oms_order_base_interface.js**********").info(msg);
}
/**
 * 基础订单同步
 *
 */
actions.to_oms_order_base = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var rows = JSON.parse(jsonData);
    var to_oms_order_base_list=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    var orderBaseList = $.queryService.select("to_oms_order_base")
        .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
        .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
        .find(rows.pageNo-1,rows.pageSize);
    var orderBaseListCount = $.queryService.select("to_oms_order_base")
        .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
        .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
        .count();
    orderBaseList.forEach(function(item){
        var map = common.hashMap();

        map.put("orderBaseNo", item.order_base_no);
        map.put("shippingAdviceReferId", item.shipping_advice_refer_id);
        map.put("currentNode", item.current_node);
        map.put("status", item.status);
        map.put("transportMode", item.transport_mode);
        map.put("opiNumber", item.opi_number);
        map.put("businessType", item.business_type);
        map.put("channel", item.channel);
        map.put("carrier", item.carrier);
        map.put("customer", item.customer);
        map.put("totalCount", item.total_count);
        map.put("power", item.power);
        map.put("blNo", item.bl_no);
        to_oms_order_base_list.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",to_oms_order_base_list)
    result_map.put("total",orderBaseListCount)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","to_oms_order_base","OMS基础订单同步",jsonData,response,"OMS")

}
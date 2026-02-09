function logmsg(msg) {
    common.getLogger("**********ddp_delivery_data_interface.js**********").info(msg);
}
/**
 * 基础订单同步
 *
 */
actions.ddp_delivery_data = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var rows = JSON.parse(jsonData);
    var ddp_delivery_data_list=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    var ddpDeliveryDataList = $.queryService.select("ddp_delivery_data")
        .ge("insert_date", common.parseDateTime(rows.dateFrom, "yyyy-MM-dd HH:mm:ss"))
        .le("insert_date", common.parseDateTime(rows.dateTo, "yyyy-MM-dd HH:mm:ss"))
        .find(rows.pageNo-1,rows.pageSize);
    var ddpDeliveryDataCount = $.queryService.select("ddp_delivery_data")
        .ge("insert_date", common.parseDateTime(rows.dateFrom, "yyyy-MM-dd HH:mm:ss"))
        .le("insert_date", common.parseDateTime(rows.dateTo, "yyyy-MM-dd HH:mm:ss"))
        .count();
    ddpDeliveryDataList.forEach(function(item){
        var map = common.hashMap();
        map.put("earlyPickupDate", item.early_pickup_date);
        map.put("shipmentNo", item.shipment_no);
        map.put("equipment", item.equipment);
        map.put("truckNo", item.truck_no);
        map.put("driverName", item.driver_name);
        map.put("driverTel", item.driver_tel);
        map.put("pallets", item.pallets);
        map.put("qty", item.qty);
        map.put("productName", item.product_name);
        map.put("singlePower", item.single_power);
        map.put("currentGrading", item.combined_current_grading);
        map.put("warehouseRemark", item.warehouse_remark);
        map.put("customerName", item.customer_name);
        map.put("piNo", item.pi_no);
        map.put("termLocationText", item.term_location_text);
        map.put("finalIndex", item.final_index);
        map.put("leaveDate", item.leave_time);
        ddp_delivery_data_list.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",ddp_delivery_data_list)
    result_map.put("total",ddpDeliveryDataCount)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","ddp_delivery_data","DDP提货数据下发",jsonData,response,"OMS")

}
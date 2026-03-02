function logmsg(msg) {
    common.getLogger("**********to_oms_shipment_interface.js**********").info(msg);
}
/**
 * 运单同步
 *
 */
actions.to_oms_shipment = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var rows = JSON.parse(jsonData);
    var to_oms_shipment_list=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    var shipmentList = $.queryService.select("to_oms_shipment")
        .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
        .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
        .orderBy("shipment_no", "desc")
        .find(rows.pageNo-1,rows.pageSize);
    logmsg("-----------pageNo---------"+ common.toJson(rows.pageNo-1))
    var shipmentListCount = $.queryService.select("to_oms_shipment")
        .ge("update_date", common.parseDateTime(rows.updateDateBegin, "yyyy-MM-dd HH:mm:ss"))
        .le("update_date", common.parseDateTime(rows.updateDateEnd, "yyyy-MM-dd HH:mm:ss"))
        .count();
    shipmentList.forEach(function(item){
        var map = common.hashMap();

        map.put("lotNo", item.lotno);
        map.put("shipmentNo", item.shipment_no);
        map.put("podNo", item.podno);
        map.put("sourceLocationName", item.source_location_name);
        map.put("destNocationName", item.dest_location_name);
        map.put("currentNode", item.current_node);
        map.put("localEta", item.local_eta);
        map.put("shipmentType", item.shipment_type);
        map.put("piNumber", item.pi_no);
        map.put("businessType", item.business_type);
        map.put("channel", item.channel);
        map.put("carrier", item.carrier);
        map.put("customerName", item.customer_name);
        map.put("qty", item.qty);
        map.put("power", item.power);
        map.put("orderNo", item.order_no);
        map.put("blNo", item.bl_no);
        map.put("truckNo", item.truck_no);
        map.put("localAta", item.local_ata);
        map.put("signTime", item.sign_time);
        map.put("orderType", item.order_type);
        map.put("shippingAdviceNo", item.shipping_advice_no);
        map.put("shippingAdviceId", item.shipping_advice_id);
        to_oms_shipment_list.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",to_oms_shipment_list)
    result_map.put("total",shipmentListCount)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","to_oms_shipment","OMS运单同步",jsonData,response,"OMS")

}
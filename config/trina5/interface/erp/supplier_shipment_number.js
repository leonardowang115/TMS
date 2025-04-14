function logmsg(msg) {
    common.getLogger("**********supplier_shipment_number.js**********").info(msg);
}
/**
 * 供应商发运运单数量
 *
 */
actions.supplierShipmentNumber = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    //var  rows=common.fromJson(jsonData)
    var rows = JSON.parse(jsonData);
    var supplier_shipment_number_list1=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    var supplier_shipment_number_list=$.queryService.select("supplier_shipment_number").findAll();

    logmsg("-----------supplier_shipment_number_list---------"+ common.toJson(supplier_shipment_number_list))
    supplier_shipment_number_list.forEach(function(supplier_shipment_number_list){
        var map = common.hashMap();

        map.put("supplierName", supplier_shipment_number_list.supplier_name);
        map.put("supplierId", supplier_shipment_number_list.supplier_id);
        map.put("shipmentNumber", supplier_shipment_number_list.shipment_number);
        supplier_shipment_number_list1.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",supplier_shipment_number_list1)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_erp_interface_log","supplierShipmentNumber","供应商发运运单数量",jsonData,response,"ERP")

}

function logmsg(msg){
    common.getLogger("tianhetong").info(msg);
}

//天合通查看物流信息接口
actions.inland_logistics_info = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var row = JSON.parse(jsonData);
    var shipment_xid=row.waybillNo
    logmsg("====运单号为"+shipment_xid)
    var shipment=$.queryService.select("shipment_query_inland").eq("shipment_gid","TRINA."+shipment_xid).find();
    if (shipment){
        //判断是否订阅,没有订阅则先进行订阅
        if (shipment.whether_subscribed=='1'){
            //表示已订阅
            common.get_node_data($,shipment,response)
        }else{
            //进行订阅
            var list=common.arrayList()
            list.add(shipment)
            var updateList=common.elaneRoadSubscribeCommon($,list,null)
            if (typeof updateList =='string'){
                common.get_node_data($,shipment,response)
                response.message=updateList
                response.code=500
                response.messageType='error'
            }else{
                //表示订阅成功
                shipment=$.queryService.select("shipment_query_inland").eq("shipment_gid","TRINA."+shipment_xid).find();
                common.get_node_data($,shipment,response)
            }
        }
    }else{
        response.message="系统中不存在的运单号"
        response.code=500
        response.messageType='error'
    }
    var interfaceLogMap=common.hashMap()
    if(response.code == 200){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", "inland_logistics_info");
    interfaceLogMap.put("interface_name", "天合通查看物流信息接口");
    interfaceLogMap.put("request_data", common.toJson(row));
    interfaceLogMap.put("response_data", common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式
    try {
        $.queryService.insert("interface_log", interfaceLogMap);
    } catch (e) {
        logmsg("===天合通获取物流信息接口保存日志报错"+e)
    }


}
//组装节点数据
common.get_node_data=function ($,row,response){
    var path = $.queryService.select("preference").eq("key", "elane.road.map-path").find().value;
    var tenantid = $.queryService.select("preference").eq("key", "elane.road.map-tenant-id").find().value;
    var queryid = row.query_id;
    var url = path + "?tenantid=" + tenantid + "&queryid=" + queryid +"&token=" + common.getElaneMapToken($, "map");
    var data_map=common.hashMap()
    data_map.put("mapAddress",common.isNullOrEmpty(row.query_id)?null:url)
    data_map.put("expectedArrivalTime",row.attribute_date4==null?null:common.formatDateTime(row.attribute_date4, 'yyyy-MM-dd HH:mm:ss'))
    data_map.put("driver",row.attribute9)
    data_map.put("driverTel",row.attribute10)
    data_map.put("carNumber",row.attribute11)
    data_map.put("shipmentInsertDate",common.formatDateTime(row.insert_date, 'yyyy-MM-dd HH:mm:ss'))
    var node_list= $.queryService.select("ship_event").eq("shipment_gid",row.shipment_gid).findAll();
    var nodeList=common.arrayList()
    node_list.forEach(function (node){
        var node_map=common.hashMap()
        node_map.put("nodeName",node.bl_event_code_label)
        node_map.put("nodeTime",common.formatDateTime(node.event_date, 'yyyy-MM-dd HH:mm:ss'))
        node_map.put("insertDate",common.formatDateTime(node.insert_date, 'yyyy-MM-dd HH:mm:ss'))
        node_map.put("dataSource",node.data_source_label)
        nodeList.add(node_map)
    })
    data_map.put("nodeList",nodeList)
    response.code=200
    response.message='成功'
    response.messageType='success'
    response.data=data_map

}
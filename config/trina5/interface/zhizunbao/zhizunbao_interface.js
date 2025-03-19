function logmsg(msg){
    common.getLogger("zhizunbao_interface.js").info(msg);
}
//至尊宝国内订阅物流信息接口
actions.tm_inland_logistics_info = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var row = JSON.parse(jsonData);
    var shipment_no=row.waybillNo
    logmsg("====运单号为"+shipment_no)
    var shipment=$.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).find();
    if (shipment){
        //判断是否订阅,没有订阅则先进行订阅
        if (shipment.whether_subscribed=='1'){
            //表示已订阅
            common.tm_get_node_data($,shipment,response)
        }else{
            //进行订阅
            var list=common.arrayList()
            list.add(shipment)
            var updateList=common.tmElaneRoadSubscribeCommon($,list,null)
            if (typeof updateList =='string'){
                common.tm_get_node_data($,shipment,response)
                response.message=updateList
                response.code=500
                response.messageType='error'
            }else{
                //表示订阅成功
                shipment=$.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).find();
                common.tm_get_node_data($,shipment,response)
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
    interfaceLogMap.put("interface_name", "至尊宝国内订阅物流信息接口");
    interfaceLogMap.put("request_data", common.toJson(row));
    interfaceLogMap.put("response_data", common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "至尊宝");	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式
    try {
        $.queryService.insert("tm_interface_log", interfaceLogMap);
    } catch (e) {
        logmsg("===至尊宝国内订阅物流信息接口保存日志报错"+e)
    }


}
//组装节点数据
common.tm_get_node_data=function ($,row,response){
    var road_map =  common.get_preference($,'elane.road_map', '');
    var tenant_id =  common.get_preference($,'elane.tenant_id', '');
    var url=road_map+"?queryid="+row.query_id+"&tenantid="+tenant_id
    var data_map=common.hashMap()
    data_map.put("mapAddress",common.isNullOrEmpty(row.query_id)?null:url)
    data_map.put("expectedArrivalTime",row.local_eta==null?null:common.formatDateTime(row.local_eta, 'yyyy-MM-dd HH:mm:ss'))
    data_map.put("driver",row.driver_name)
    data_map.put("driverTel",row.driver_tel)
    data_map.put("carNumber",row.truck_no)
    data_map.put("shipmentInsertDate",common.formatDateTime(row.insert_date, 'yyyy-MM-dd HH:mm:ss'))
    var node_list= $.queryService.select("tm_shipment_event").eq("shipment_id",row.id).findAll();
    var nodeList=common.arrayList()
    node_list.forEach(function (node){
        var node_map=common.hashMap()
        node_map.put("nodeName",node.current_code_label)
        node_map.put("nodeTime",common.formatDateTime(node.event_time, 'yyyy-MM-dd HH:mm:ss'))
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

//crm查看国际物流信息接口
actions.tm_oversea_logistics_info = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("===tm_oversea_logistics_info===")
    var row = JSON.parse(jsonData);
    var bl_no=row.blNo
    var language=row.language;
    logmsg("===language=="+language)
    logmsg("====提单号为"+bl_no)
    var ob=$.queryService.select("tm_cmbu_oversea_order_base_query").eq("bl_no",bl_no).find();
    if (ob){
        //判断是否订阅,没有订阅则先进行订阅
        if (ob.whether_subscribed=='1'){
            //表示已订阅
            common.tm_get_oversea_node_data($,ob,language,response)
        }else{
            //进行订阅
            var list=common.arrayList()
            list.add(ob)
            logmsg("===list=="+list)

            var updateList=common.tmElaneOceanSubscribeCommon($,list)
            if (typeof updateList =='string'){
                common.tm_get_oversea_node_data($,ob,language,response)
                response.message=updateList
                response.code=500
                response.messageType='error'
            }else{
                //表示订阅成功
                ob=$.queryService.select("tm_cmbu_oversea_order_base_query").eq("bl_no",bl_no).find();;
                common.tm_get_oversea_node_data($,ob,language,response)
            }
        }
    }else{
        response.message="系统中不存在的提单号"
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
    interfaceLogMap.put("interface_code", "oversea_logistics_info");
    interfaceLogMap.put("interface_name", "crm查看国际物流信息接口");
    interfaceLogMap.put("request_data", common.toJson(row));
    interfaceLogMap.put("response_data", common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式
    try {
        $.queryService.insert("tm_interface_log", interfaceLogMap);
    } catch (e) {
        logmsg("===crm获取国际物流信息接口保存日志报错"+e)
    }


}
//组装节点数据
common.tm_get_oversea_node_data=function ($,row,language,response){
    var road_map =  common.get_preference($,'elane.road_map', '');
    var tenant_id =  common.get_preference($,'elane.tenant_id', '');
    var url=road_map+"?queryid="+row.query_id+"&tenantid="+tenant_id+"&language=" + language
    var data_map=common.hashMap()
    data_map.put("mapAddress",common.isNullOrEmpty(row.query_id)?null:url)
    response.code=200
    response.message='成功'
    response.messageType='success'
    response.data=data_map

}
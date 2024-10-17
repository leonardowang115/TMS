function logmsg(msg){
    common.getLogger("crm_oversea_map").info(msg);
}
//crm查看国际物流信息接口
actions.oversea_logistics_info = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var row = JSON.parse(jsonData);
    var bl_no=row.blNo
    var language=row.language;
    logmsg("===language=="+language)
    logmsg("====提单号为"+bl_no)
    var ob=$.queryService.select("ob_sea_query").eq("bl_no",bl_no).find();
    if (ob){
        //判断是否订阅,没有订阅则先进行订阅
        if (ob.whether_subscribed=='1'){
            //表示已订阅
            common.get_oversea_node_data($,ob,language,response)
        }else{
            //进行订阅
            var list=common.arrayList()
            list.add(ob)
            logmsg("===list=="+list)

            var updateList=common.elaneOceanSubscribeCommon($,list)
            if (typeof updateList =='string'){
                common.get_oversea_node_data($,ob,language,response)
                response.message=updateList
                response.code=500
                response.messageType='error'
            }else{
                //表示订阅成功
                ob=$.queryService.select("ob_sea_query").eq("bl_no",bl_no).find();;
                common.get_oversea_node_data($,ob,language,response)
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
        $.queryService.insert("interface_log", interfaceLogMap);
    } catch (e) {
        logmsg("===crm获取国际物流信息接口保存日志报错"+e)
    }


}
//组装节点数据
common.get_oversea_node_data=function ($,row,language,response){
    var path = $.queryService.select("preference").eq("key", "elane.ocean.map-path").find().value;
    var tenantid = $.queryService.select("preference").eq("key", "elane.ocean.map-tenant-id").find().value;
    var queryid = row.query_id;
    var url = path + "?tenantid=" + tenantid + "&queryid=" + queryid +"&token=" + common.getElaneMapToken($, "map") +"&language=" + language;
    var data_map=common.hashMap()
    data_map.put("mapAddress",common.isNullOrEmpty(row.query_id)?null:url)
    response.code=200
    response.message='成功'
    response.messageType='success'
    response.data=data_map

}
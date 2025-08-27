function logmsg(msg){
    common.getLogger("********wam_base_data_interface.js********").info(msg)
}
//wms基地数据接入接口
httpHandlers.baseDataAccess = function ($, httpRequest, httpResponse) {
    logmsg("==========baseDataAccess====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)

    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();

    var interface_log_map = common.hashMap();
    //定义校验变量
    var error=""
    json_list.forEach(function (item) {
        item = JSON.parse(item)
        var exist_locations=$.queryService.select("md_location").eq("code",item.whseId).findAll()
        if(exist_locations.size()<=0){
            //根据仓库编码没有查询到,直接报错
            error+="根据仓库编码"+item.whseId+"查不到对应仓库;"
        }else{
            var warehouse_name=exist_locations[0].name
            var id=exist_locations[0].id
            //系统中存在的仓库,查询对应的基地
            exist_locations=$.queryService.select("md_location").eq("type","base").eq("name",item.basePlace).findAll()
            if(exist_locations.size()<=0){
                //系统不存在的基地,直接新增
                var insert_map=common.hashMap()
                insert_map.put("code",item.basePlace);
                insert_map.put("name",item.basePlace);
                insert_map.put("full_name",item.basePlace);
                insert_map.put("type","base");
                insert_map.put("is_active",'1');
                insert_map.put("cmbu",'1');
                insert_map.put("tbu",'1');
                insert_map.put("mmbu",'1');
                insert_map.put("esbu",'1');
                insert_map.put('data_source',"WMS");//数据来源
                //更新对应的仓库的上级编码
                $.queryService.createUpdate("md_location").eq("id",id)
                    .set("warehouse_code",item.basePlace)
                    .set("warehouse_name",item.basePlace)
                    .update()

                $.queryService.insert("md_location",insert_map);
                var contactMap=common.hashMap()
                contactMap.put("location_id",insert_map.id);
                contactMap.put("type","location_contact");
                contactMap.put('data_source',"WMS");//数据来源
                contactMap.put("code",item.basePlace);
                contactMap.put("name",item.basePlace);
                contactMap.put("is_active",'1');
                contactMap.put("cmbu",'1');
                contactMap.put("tbu",'1');
                contactMap.put("mmbu",'1');
                contactMap.put("esbu",'1');
                contactMap.put("email",item.email);
                $.queryService.insert("md_contact",contactMap);
            }else{
                $.queryService.createUpdate("md_location")
                    .eq("id",id)
                    .set("warehouse_code",exist_locations[0].code)
                    .set("warehouse_name",exist_locations[0].name)
                    .update();
               var contacts_list=$.queryService.select("md_contact").eq("location_id",exist_locations[0].id).findAll()
               if(contacts_list.size()>0){
                   $.queryService.createUpdate("md_contact")
                       .eq("id",contacts_list[0].id)
                       .set("email",item.email)
                       .update();
               }else{
                   var contactMap=common.hashMap()
                   contactMap.put("location_id",contacts_list[0].id);
                   contactMap.put("type","location_contact");
                   contactMap.put('data_source',"WMS");//数据来源
                   contactMap.put("code",item.basePlace);
                   contactMap.put("name",item.basePlace);
                   contactMap.put("is_active",'1');
                   contactMap.put("cmbu",'1');
                   contactMap.put("tbu",'1');
                   contactMap.put("mmbu",'1');
                   contactMap.put("esbu",'1');
                   contactMap.put("email",item.email);
                   $.queryService.insert("md_contact",contactMap);
               }
            }
        }
    })
    logmsg("==========baseDataAccess====结束====")
    if(common.isNullOrEmpty(error)){
        responseData.setCode("200");
        responseData.setMessageType("success");
        interface_log_map.put("interface_status", "10");
    }else{
        responseData.setCode("400");
        responseData.setMessageType("fail");
        responseData.setMessage(error);
        interface_log_map.put("interface_status", "20");
    }
    try {
        interface_log_map.put("interface_code","baseDataAccess");	//接口代码
        interface_log_map.put("interface_name","基地基础数据同步接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","WMS");	//外部系统
        interface_log_map.put("interface_way","接收");	//接口方式
        interface_log_map.put("request_data",bodyJson);	//请求报文
        interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    } catch (e) {
        logmsg("==========baseDataAccess====日志表插入失败，请稍后重试====" + e)
    }
    httpResponse.writer.print(common.toJson(responseData));
}
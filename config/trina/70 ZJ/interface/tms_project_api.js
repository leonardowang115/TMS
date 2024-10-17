function logmsg(msg){
    common.getLogger("********tms_projectapi********").info(msg);
}
/**
 * 项目接口
 */
actions.projectapi = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ jsonData)
    var data=JSON.parse(jsonData)
    var message;
    var code;
    var insert_project_list =common.arrayList();
    var update_project_list =common.arrayList();
    var insert_project_map  = common.hashMap();
    if(common.isNullOrEmpty(data.projectCode)){
        message = "项目编码不能为空";
        code = "400";
    }else if(common.isNullOrEmpty(data.isActive)){
        message = "是否启用不能为空";
        code = "400";
    }
    //查询数据库中是否存在接口中的数据
    if (common.isNullOrEmpty(message)){
        var project_new = $.queryService.select("project").eq("project_code",data.projectCode).findAll();
        //判断是否为新增还是修改，如果project_new.leath>0,说明数据已经存在走修改流程
        if(project_new.length>0){
            insert_project_map.put('id',project_new[0].id)
            insert_project_map.put('project_code',data.projectCode)
            insert_project_map.put('description',data.description)
            insert_project_map.put('is_active',data.isActive)
            insert_project_map.put('effective_date',data.effectiveDate)
            insert_project_map.put('expiration_date',data.expirationDate)
            update_project_list.add(insert_project_map)
        }else{
            insert_project_map.put('project_code',data.projectCode)
            insert_project_map.put('description',data.description)
            insert_project_map.put('is_active',data.isActive)
            insert_project_map.put('effective_date',data.effectiveDate)
            insert_project_map.put('expiration_date',data.expirationDate)
            insert_project_list.add(insert_project_map)
        }
        if(update_project_list.length>0){
            $.queryService.batchUpdate("project",update_project_list,"description","is_active","effective_date","expiration_date");
            message = "修改成功";
            code = "200";
        }
        if(insert_project_list.length>0){
            $.queryService.batchInsert("project", insert_project_list);
            message = "新增成功";
            code = "200";
        }
    }
    response.code = code;
    response.message = message;
    common.projectapiLog($,jsonData,response,"projectapi","项目接口","ERP")
}
//接口调用日志
common.projectapiLog = function($, jsonData,response,  interfaceCode, interfaceName,external_system){
    var interfaceLogMap = common.hashMap();

    if(response.code == "200"){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", jsonData);
    interfaceLogMap.put("response_data",common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", external_system);	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式

    $.queryService.insert("tms_interface_log", interfaceLogMap);
}
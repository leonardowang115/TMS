function logmsg(msg){
    common.getLogger("********materialDistribution********").info(msg);
}
/**
 * 物料下发接口
 */
actions.materialDistribution = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    var message;
    var code;
    logmsg("-----------rows---------"+ common.toJson(rows))
    var insert_item_list =common.arrayList();
    var update_item_list =common.arrayList();
    var update_packaged_item_list= common.arrayList();
    var insert_packaged_item_list = common.arrayList();
    rows.forEach(function(row){
        var insert_item_map  = common.hashMap();
        var insert_packaged_item_map = common.hashMap();
        if(row.operatorType=="ADD" || row.operatorType=="UPDATE"){
            //查询数据库中是否存在接口中的数据
            var item_new = $.queryService.select("item").eq("item_xid",row.operatorData_cn.M_ItemCode).findAll();
            //判断是否为新增还是修改，如果item_new.leath>0,说明数据已经存在走修改流程
            if(item_new.length>0){
                insert_item_map.put('item_gid',"TRINA."+row.operatorData_cn.M_ItemCode)
                insert_item_map.put('item_name',row.operatorData_cn.M_ItemCode)
                insert_item_map.put('description',row.operatorData_cn.M_ItemDescription)
                if(row.operatorData_cn.M_ItemStatus == "有效"){
                    insert_item_map.put('effective_date',common.parseDateTime(row.operatorData_cn.LastUpdatedTime,"yyyy-MM-dd HH:mm:ss"))
                    insert_item_map.put('expiration_date',null)
                }else{
                    insert_item_map.put('expiration_date',common.parseDateTime(row.operatorData_cn.LastUpdatedTime,"yyyy-MM-dd HH:mm:ss"))
                    insert_item_map.put('effective_date',null)
                }
                update_item_list.add(insert_item_map)
                insert_packaged_item_map.put('packaged_item_gid',"TRINA."+row.operatorData_cn.M_ItemCode)
                insert_packaged_item_map.put('description',row.operatorData_cn.M_ItemDescription)
                update_packaged_item_list.add(insert_packaged_item_map)
            }else{
                //插入item表
                insert_item_map.put('item_gid',"TRINA."+row.operatorData_cn.M_ItemCode)
                insert_item_map.put('item_xid',row.operatorData_cn.M_ItemCode)
                insert_item_map.put('item_name',row.operatorData_cn.M_ItemCode)
                insert_item_map.put('description',row.operatorData_cn.M_ItemDescription)
                if(row.operatorData_cn.M_ItemStatus == "有效"){
                    insert_item_map.put('effective_date',common.parseDateTime(row.operatorData_cn.LastUpdatedTime,"yyyy-MM-dd HH:mm:ss"))
                }else{
                    insert_item_map.put('expiration_date',common.parseDateTime(row.operatorData_cn.LastUpdatedTime,"yyyy-MM-dd HH:mm:ss"))
                }
                insert_item_list.add(insert_item_map)
                //插入packaged_item表
                insert_packaged_item_map.put('packaged_item_gid',"TRINA."+row.operatorData_cn.M_ItemCode)
                insert_packaged_item_map.put('packaged_item_xid',row.operatorData_cn.M_ItemCode)
                insert_packaged_item_map.put('item_gid',"TRINA."+row.operatorData_cn.M_ItemCode)
                insert_packaged_item_map.put('description',row.operatorData_cn.M_ItemDescription)
                insert_packaged_item_map.put('is_allow_mixed_freight',"Y")
                insert_packaged_item_list.add(insert_packaged_item_map)
            }
        }

    })
    logmsg("--------修改数据条数---------"+update_item_list.length)
    logmsg ("--------新增数据条数---------"+insert_item_list.length)
    if(update_item_list.length>0){
        $.queryService.batchUpdate("item",update_item_list,"item_name","effective_date","expiration_date");
        $.queryService.batchUpdate("packaged_item",update_packaged_item_list,"description");
        message = "修改成功";
        code = "200";
    }
    if(insert_item_list.length>0){
        $.queryService.batchInsert("item", insert_item_list);
        $.queryService.batchInsert("packaged_item", insert_packaged_item_list);
        message = "新增成功";
        code = "200";
    }

    response.code = code;
    response.message = message;
    common.materialDistributionLog($,jsonData,response,"materialDistribution","物料下发接口","WMS")
}
//接口调用日志
common.materialDistributionLog = function($, jsonData,response,  interfaceCode, interfaceName,external_system){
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

    $.queryService.insert("interface_log", interfaceLogMap);
}
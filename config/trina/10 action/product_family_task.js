function logmsg(msg){
    common.getLogger("********product_family_task********").info(msg);
}
/**
 * 产品族接口
 */
//产品信息select方法
common.get_productFamilyInformation = function($, list) {
    var datas = $.queryService.select("packaged_item").findAll();
    logmsg("======get_productFamilyInformation======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}
//产品信息接口data转换成json方法
common.productFamilyInformation = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var c_map = common.hashMap()
        json_data.add(c_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}
//产品信息接口返回数据处理方法
//产品信息接口返回数据处理方法
common.productFamilyInformation= function ($, resultData, map) {
    logmsg("=======productFamilyInformation===========" + resultData);
    logmsg("=============返回结果为===================" + map);
    var datas =JSON.parse(map).data.result
    var interface_log_map = common.hashMap();
    var insert_packaged_item_list = common.arrayList();
    var update_packaged_item_list= common.arrayList();
    var update_item_list = common.arrayList();
    var insert_item_list= common.arrayList();
    var yesterday = common.formatDateTime(common.now().plusDays(-1), 'yyyy-MM-dd').toString()
    if(JSON.parse(map).code == 200){
        datas.forEach(function (data) {
            var insert_packaged_item_map = common.hashMap();
            var insert_item_map  = common.hashMap();
            //if(data.UpdateTime == yesterday ){
            logmsg("------当前数据为--------" +common.toJson(data))
            if( data.Status == "ACTIVE" || data.Status=='NPI-P' || data.Status =='EOP' ){
                var name=$.queryService.select("packaged_item").eq("packaged_item_xid",data.CodeName).findAll();
                if(name.length>0){
                    insert_packaged_item_map.put('packaged_item_gid',"TRINA." + data.CodeName)
                    insert_packaged_item_map.put('attribute1',"组件")
                    insert_packaged_item_map.put('attribute2',data.Props.ModuleWeight +'/'+ data.Props.ModuleLength + '/'+ data.Props.ModuleWidth + '/' + data.Props.ModuleHeight)
                    update_packaged_item_list.add(insert_packaged_item_map)
                    insert_item_map.put('item_gid',"TRINA." + data.CodeName)
                    insert_item_map.put('effective_date',common.parseDateTime(data.UpdateTime+" 00:00:00", 'yyyy-MM-dd HH:mm:ss'))
                    insert_item_map.put('item_name',data.CodeName)
                    insert_item_map.put('attribute1',"组件")
                    insert_item_map.put('attribute2',data.Props.ModuleWeight +'/'+ data.Props.ModuleLength + '/'+ data.Props.ModuleWidth + '/' + data.Props.ModuleHeight)
                    update_item_list.add(insert_item_map)
                }else{
                    insert_packaged_item_map.put('packaged_item_xid',data.CodeName)
                    insert_packaged_item_map.put('packaged_item_gid',"TRINA." + data.CodeName)
                    insert_packaged_item_map.put('item_gid',"TRINA." + data.CodeName)
                    insert_packaged_item_map.put('is_allow_mixed_freight',"Y")
                    insert_packaged_item_map.put('attribute1',"组件")
                    insert_packaged_item_map.put('attribute2',data.Props.ModuleWeight +'/'+ data.Props.ModuleLength + '/'+ data.Props.ModuleWidth + '/' + data.Props.ModuleHeight)
                    insert_packaged_item_list.add(insert_packaged_item_map)
                    insert_item_map.put('item_gid',"TRINA." + data.CodeName)
                    insert_item_map.put('item_xid', data.CodeName)
                    insert_item_map.put('item_name',data.CodeName)
                    insert_item_map.put('effective_date',common.parseDateTime(data.UpdateTime+" 00:00:00", 'yyyy-MM-dd HH:mm:ss'))
                    insert_item_map.put('attribute1',"组件")
                    insert_item_map.put('attribute2',data.Props.ModuleWeight +'/'+ data.Props.ModuleLength + '/'+ data.Props.ModuleWidth + '/' + data.Props.ModuleHeight)
                    insert_item_list.add(insert_item_map)
                }
            }
            //}
        })
        //调用成功
        if(insert_packaged_item_list.length>0){
            $.queryService.batchInsert("item",insert_item_list)
            $.queryService.batchInsert("packaged_item",insert_packaged_item_list);
        }
        if(update_packaged_item_list.length>0){
            $.queryService.batchUpdate("item",update_item_list,"attribute2","effective_date","item_name","attribute1");
            $.queryService.batchUpdate("packaged_item",update_packaged_item_list,"attribute1","attribute2");
        }
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",map.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","productFamilyInformation");	//接口代码
    interface_log_map.put("interface_name","产品族信息");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","PBI");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",map);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
}

function logmsg(msg){
    common.getLogger("********getErpMaterialAPI.js********").info(msg);
}
/**
 * 获取erpA-料号接口
 */

tasks.getErpMaterialAPI = function($){
        var erp_json = common.hashMap();
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'getErpMaterialAPI',erp_json);
        logmsg("the ErpMaterial is " + returnToken);
        var json = JSON.parse(returnToken);
        logmsg("the json is " + json);
        var interface_log_map = common.hashMap();
        var insert_packaged_item_list = common.arrayList();
        var insert_item_list =common.arrayList();
        var datas = JSON.parse(returnToken).data
        if (JSON.parse(returnToken).bizcode == 10000) {
                datas.forEach(function (data) {
                        //查找系统中是否存在该物料
                        var item_list=$.queryService.select("item").eq("item_xid",data.itemNumber).findAll();
                        var insert_item_map = common.hashMap();
                        var insert_packaged_item_map = common.hashMap();
                        logmsg("==================tax_rate_id.length============="+ item_list.length)
                        if(item_list.length<=0){
                                insert_item_map.put('item_xid', data.itemNumber);
                                insert_item_map.put('item_gid',"TRINA."+ data.itemName);
                                insert_item_list.add(insert_item_map)
                                insert_packaged_item_map.put('packaged_item_xid', data.itemNumber);
                                insert_packaged_item_map.put('packaged_item_gid',"TRINA."+ data.itemName);
                                insert_packaged_item_map.put('item_gid',"TRINA." + data.itemName)
                                insert_packaged_item_map.put('is_allow_mixed_freight',"Y");
                                insert_packaged_item_list.add(insert_packaged_item_map)
                        }
                })
                if(insert_item_list.length>0){
                        $.queryService.batchInsert("item", insert_item_list);
                        $.queryService.batchInsert("packaged_item", insert_packaged_item_list);

                }
                interface_log_map.put("interface_status", "10");
        }else{
                //调用失败
                interface_log_map.put("error_message",returnToken.msg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        interface_log_map.put("interface_code","getErpMaterialAPI");	//接口代码
        interface_log_map.put("interface_name","获取erpA-料号接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","erp");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",erp_json);	//请求报文
        interface_log_map.put("response_data",returnToken);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
        logmsg("==================getErpMaterialAPI==========结束======")

}
common.getErpMaterialAPI_request = function ($, datas) {
        logmsg("=======组装前的参数为=======" + common.toJson(datas))
        var json_data = common.arrayList();
        datas.forEach(function (data) {
                var erp_map = common.hashMap()
                json_data.add(erp_map)
        })
        var json = common.toJson(json_data[0])
        logmsg("====json转换=======" + json)
        return json;
}
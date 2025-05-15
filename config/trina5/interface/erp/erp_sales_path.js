function logmsg(msg){
    common.getLogger("********erp_sales_path.js********").info(msg)
}

//获取erp销售路径-记录结果日志
common.tm_get_erp_saels_patt_result = function($,resultData,result){
    logmsg("=====获取erp销售路径请求参数==========" + resultData);
    logmsg("=====获取erp销售路径返回数据===============" + result);
    var interface_log_map = common.hashMap();
    var request_list=JSON.parse(resultData)
    logmsg("===请求列表为"+common.toJson(request_list))
    if(JSON.parse(result).bizcode==10000){
        interface_log_map.put("interface_status","10");	//接口状态-异常
    }else{
        interface_log_map.put("error_message",JSON.parse(result).message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志记录
    interface_log_map.put("interface_code","get_erp_saels_path");	//接口代码
    interface_log_map.put("interface_name","获取erp交易路径");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","ERP");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}
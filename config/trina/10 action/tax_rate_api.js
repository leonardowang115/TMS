function logmsg(msg) {
    common.getLogger("tax_rate_api.js").info(msg);
}
//erp税率接口
tasks.tax_rate = function($, taskContext, args){
    logmsg("==================tax_rate==========开始======")
    var erp_data_map = common.hashMap();
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null,"tax_rate_information",erp_data_map);
    logmsg("the tax_rate_information is " + returnToken);
    var interface_log_map = common.hashMap();
    var json_data = common.arrayList();
    var update_list = common.arrayList();
    var datas = JSON.parse(returnToken).data
    logmsg("==================datas============="+ common.toJson(JSON.parse(returnToken)))
    if (JSON.parse(returnToken).bizcode == 10000) {
        datas.forEach(function (data) {
            var tax_rate_id=$.queryService.select("tax_rate").eq("tax_rate_id",data.taxRateId).findAll();
            var insert_map = common.hashMap();
            logmsg("==================tax_rate_id.length============="+ tax_rate_id.length)
            if(tax_rate_id.length<=0){
                insert_map.put('tax_rate_id', data.taxRateId);
                insert_map.put('tax_rate_code', data.taxRateCode);
                insert_map.put('percentage_rate', data.percentageRate);
                json_data.add(insert_map)
            }
        })
        if(json_data.length>0){
            $.queryService.batchInsert("tax_rate", json_data);
        }
        interface_log_map.put("interface_status", "10");
    }else{
        //调用失败
        interface_log_map.put("error_message",returnToken.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","tax_rate_information");	//接口代码
    interface_log_map.put("interface_name","税率接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","erp");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",erp_data_map);	//请求报文
    interface_log_map.put("response_data",returnToken);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
    logmsg("==================frt_rate_task==========结束======")
}
common.tax_rate_information_request = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var e_map = common.hashMap()
        e_map.put('tax_rate_code',data.taxRateCode)
        e_map.put('percentage_rate',data.percentageRate)
        e_map.put('tax_rate_id',data.taxRateId)
        json_data.add(e_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}

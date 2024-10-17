function logmsg(msg) {
    common.getLogger("po_order_2_erp.js").info(msg);
}


//wms产品簇入参
common.po_order_2_erp_request = function ($, datas) {
    logmsg("=======[po_order_2_erp_request]组装前的参数为=======" + datas)
    var json = common.hashMap()
    //throw common.toJson(datas[0].Data)
    try {
        //var requestBody = datas = JSON.parse(datas[0]).Data;
        // var json_data = common.arrayList();
        // datas.forEach(function (data) {
        //     json_data.add(data)
        // })
        // var json = common.toJson(json_data[0])
        var requestBody=datas[0].Data
        json.put("agentNumber", requestBody.AGENT_NUMBER);
        json.put("comments", requestBody.COMMENTS);
        json.put("createDate", requestBody.CREATE_DATE);
        json.put("currencyCode", requestBody.CURRENCY_CODE);
        json.put("lineData", requestBody.Line_Data);
        json.put("orgId", parseInt(requestBody.ORG_ID));
        json.put("otmId", requestBody.OTM_ID);
        json.put("vendorId", parseInt(requestBody.VENDOR_ID));
        json.put("vendorSiteId", requestBody.VENDOR_SITE_ID);
        json.put("TAX_VAT", requestBody.TAX_VAT);
        json.put("ATTRIBUTE5", requestBody.ATTRIBUTE5);
        json.put("ATTRIBUTE10", requestBody.ATTRIBUTE10);
        json.put("TERMS_NAME", requestBody.TERMS_NAME);

    } catch (e) {
        logmsg("========报错为"+e)
    }
    logmsg("=======[po_order_2_erp_request]组装后参数为=======" + common.toJson(json))
    return common.toJson(json);
}

common.po_order_2_erp_response = function ($, resultData, map) {
    logmsg("=====po_order_2_erp_response===resultData==========" + resultData);
    logmsg("=====po_order_2_erp_response===输出===============" +  common.toJson(JSON.parse(map)));
    var interface_log_map = common.hashMap();
    var datas = JSON.parse(map).data
    if (JSON.parse(map).bizcode == 10000) {
        interface_log_map.put("interface_status", "S");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", JSON.parse(map).bizmsg);	//异常信息
        interface_log_map.put("interface_status", "E");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "po_order_2_erp");	//接口代码
    interface_log_map.put("interface_name", "otms导入po数据到erp");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", resultData);	//请求报文
    interface_log_map.put("response_data", map);	//响应报文

}

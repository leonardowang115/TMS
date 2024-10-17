function logmsg(msg) {
    common.getLogger("********podErpTask********").info(msg);
}

tasks.podErpTask = function ($, taskContext, args) {
    common.getLogger("********podErpTask***start*****");
    var noList = $.getQueryService().getJdbcTemplate().queryForList("select distinct ERP_SHIPMENT_NO from XX_POD_V ");
    var sql = " (";
    for (var i = 0; i < noList.length; i++) {
        var no = noList.get(i);
        if (no == null) {
            continue;
        }
        sql += "'" + no.ERP_SHIPMENT_NO + "',";
        if ((i + 1) % 500 === 0) {
            sql = sql.substring(0, sql.length - 1);
            sql += " )";
            exec($, sql);
            sql = " (";
        }
    }
    sql += " )";
    exec($, sql);
}

function exec($, sql) {
    logmsg("=====podNoList===============" + sql);
    var podList = $.getQueryService().getJdbcTemplate().queryForList("select * from XX_POD_V  where ERP_SHIPMENT_NO in " + sql);
    var podStatusList = $.getQueryService().getJdbcTemplate().queryForList("select * from XX_POD_STATUS  where POD_NO in " + sql);
    var podStatusMap = common.hashMap();
    podStatusList.forEach(function (data) {
        podStatusMap.put(data.POD_NO, data.ERP_STATUS);
    });
    var json_data = common.arrayList();
    var data = common.hashMap();
    //组装request
    var ERP_SHIPMENT_NO = '';
    podList.forEach(function (data) {
        var insert_map = common.hashMap();
        ERP_SHIPMENT_NO = data.ERP_SHIPMENT_NO;
        insert_map.put('podNo', data.ERP_SHIPMENT_NO);
        insert_map.put('erpStatus', podStatusMap.get(data.ERP_SHIPMENT_NO));
        insert_map.put('imagePath', data.IMAGE_PATH);
        insert_map.put('eventdate', data.EVENTDATE);
        insert_map.put('signQty', data.SIGN_QTY);
        json_data.add(insert_map);
    });
    data.put('data',json_data);
    data.put('optType','I');
    data.put('podNo', ERP_SHIPMENT_NO);
    logmsg("=====request===============" + common.toJson(data));
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "pod_erp_http", data);
    logmsg("podErpTask result " + returnToken);
}

//http结果
common.pod_erp_http_result = function ($, request, response) {
    var result = JSON.parse(response);
    logmsg("=====输出===============" + common.toJson(result));
    var interface_log_map = common.hashMap();
    if (result.bizcode == 10000) {
        interface_log_map.put("interface_status", "10");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", result.msg);	//异常信息
        interface_log_map.put("interface_status", "20");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "pod_erp_http");	//接口代码
    interface_log_map.put("interface_name", "erp的pod推送");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", request);	//请求报文
    interface_log_map.put("response_data", response);	//响应报文
    $.queryService.insert("interface_log", interface_log_map);
}
function logmsg(msg) {
    common.getLogger("erpapi_new.js").info(msg);
}
/**
 * 汇率
 */
tasks.exchangeRateInformation = function ($, taskContext, args) {
    var erp_data_map = common.hashMap();
    //入参时间当前日期和前一天日期
    erp_data_map.put("creationDateFrom",common.formatDateTime(common.now().plusDays(-1), 'yyyy-MM-dd HH:mm:ss').toString());
    erp_data_map.put("creationDateTo", common.formatDateTime(common.now(), 'yyyy-MM-dd HH:mm:ss').toString() );
    var page = 1;
    erp_data_map.put("pageNum", page);
    erp_data_map.put("pageSize", "1000");
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "Exchange_rate", erp_data_map);
    logmsg("the exchangeRateInformation is " + returnToken);
    totalPages = JSON.parse(returnToken).total_pages;
    for (; page+1 <= totalPages; page++) {
        erp_data_map.put("pageNum", page);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "Exchange_rate", erp_data_map);
        logmsg("the exchangeRateInformation for is " +returnToken);
    }
    logmsg("the exchangeRateInformation is success "+ totalPages);
}

common.get_Exchange_rate_information = function ($, list) {
    var erp_data_map = common.hashMap();
    // erp_data_map.put("conversion_date_from", "2023-02-23 00:00:00");
    // erp_data_map.put("conversion_date_to", "2023-03-01 23:59:59");
    // erp_data_map.put("pageNum", "1");
    // erp_data_map.put("pageSize", "1000");
    return erp_data_map;
}
//汇率信息data转化成jsonObject方法
common.build_Exchange_rate_information = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var c_map = common.hashMap()
        if (data.creationDateFrom) {
            c_map.put("creationDateFrom", data.creationDateFrom);
        }
        if (data.creationDateFromTo) {
            c_map.put("creationDateFromTo", data.creationDateFromTo);
        }
        c_map.put("pageNum", data.pageNum);
        c_map.put("pageSize", data.pageSize);
        json_data.add(c_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}

common.build_Exchange_rate_information_return_result = function ($, resultData, map) {
    logmsg("=====build_Exchange_rate_information_information_return_result===resultData==========" + resultData);
    logmsg("=====返回结果为=====map===============" + map);
    var interface_log_map = common.hashMap();
    var datas = JSON.parse(map).data
    logmsg("=====输出===============" +  common.toJson(JSON.parse(map)));
    var json_data = common.arrayList();
    var from_currency_list = common.arrayList();
    var to_currency_list = common.arrayList();
    if (JSON.parse(map).bizcode == 10000) {
        datas.forEach(function (data) {
            var insert_map = common.hashMap();
            insert_map.put('from_currency', data.from_currency);
            insert_map.put('to_currency', data.to_currency);
            insert_map.put('conversion_date', common.parseDateTime(data.conversion_date, 'yyyy-MM-dd HH:mm:ss'));
            insert_map.put('conversion_rate', parseFloat(data.conversion_rate));
            insert_map.put('creation_date', common.parseDateTime(data.creation_date, 'yyyy-MM-dd HH:mm:ss'));
            json_data.add(insert_map)
            from_currency_list.add(data.from_currency)
            to_currency_list.add(data.to_currency)
        })
        $.queryService.delete("cux_e20_rate_temp").in("from_currency", from_currency_list)
            .in("to_currency", to_currency_list).execute();
        $.queryService.batchInsert("cux_e20_rate_temp", json_data);
        interface_log_map.put("interface_status", "10");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", map.msg);	//异常信息
        interface_log_map.put("interface_status", "20");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "Exchange_rate");	//接口代码
    interface_log_map.put("interface_name", "汇率相关信息");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", resultData);	//请求报文
    interface_log_map.put("response_data", map);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
}

/**
 * 组织
 */
tasks.OrganizationReletedInformation = function ($, taskContext, args) {
    var erp_data_map = common.hashMap();
    var requests = common.hashMap();
    var page = 1;
    erp_data_map.put("pageNum", page);
    erp_data_map.put("pageSize", "1000");
    requests.put("erp_data_map",erp_data_map);
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "Organization_related",requests);
    logmsg("the OrganizationReletedInformation is " + returnToken);
    var interface_log_map = common.hashMap();
    var datas = JSON.parse(returnToken).data
    logmsg("=====输出===============" +  common.toJson(JSON.parse(returnToken)));
    var json_data = common.arrayList();
    if (JSON.parse(returnToken).bizcode == 10000) {
        $.queryService.delete("erp_id").execute();
        datas.forEach(function (data) {
            var insert_map = common.hashMap();
            insert_map.put('id', data.organizationId);
            insert_map.put('name', data.name);
            insert_map.put('code', data.code);
            var insert_sql = "insert into tri_erp_id(id,name,code)select '"+ data.organizationId+"','"+(_isNullOrEmpty(data.name) ? null : data.name.toString().replace("'","''"))+"','"+data.code+"' from dual where not exists(select 'Y' from tri_erp_id where name='"+(_isNullOrEmpty(data.name) ? null : data.name.toString().replace("'","''"))+"' )"
            json_data.add(insert_map)
            $.queryService.jdbcTemplate.update(insert_sql);
        })
        //全量删除
        //$.queryService.delete("erp_id").execute();

        interface_log_map.put("interface_status", "10");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", JSON.parse(returnToken).msg);	//异常信息
        interface_log_map.put("interface_status", "20");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "Organization_releted");	//接口代码
    interface_log_map.put("interface_name", "组织相关信息");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", common.toJson(erp_data_map));	//请求报文
    interface_log_map.put("response_data", returnToken);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);

    var totalPages = JSON.parse(returnToken).data.pages;
    for (; page+1 <= totalPages; page++) {
        erp_data_map.put("pageNum", page);
        requests.put("erp_data_map",erp_data_map);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "Organization_related", requests);
        logmsg("the OrganizationReletedInformation for is " +returnToken);
        var interface_log_map = common.hashMap();
        var datas = JSON.parse(returnToken).data
        logmsg("=====输出===============" +  common.toJson(JSON.parse(returnToken)));
        var json_data = common.arrayList();
        if (JSON.parse(returnToken).bizcode == 10000) {
            $.queryService.delete("erp_id").execute();
            datas.forEach(function (data) {
                var insert_map = common.hashMap();
                insert_map.put('id', data.organizationId);
                insert_map.put('name', data.name);
                insert_map.put('code', data.code);
                var insert_sql = "insert into tri_erp_id(id,name,code)select '"+ data.organizationId+"','"+(_isNullOrEmpty(data.name) ? null : data.name.toString().replace("'","''"))+"','"+data.code+"' from dual where not exists(select 'Y' from tri_erp_id where name='"+(_isNullOrEmpty(data.name) ? null : data.name.toString().replace("'","''"))+"' )"
                logmsg("==========insert_sql==============="+ insert_sql)
                $.queryService.jdbcTemplate.update(insert_sql);
                json_data.add(insert_map)
            })
            // $.queryService.batchInsert("erp_id", json_data);


            interface_log_map.put("interface_status", "10");	//接口状态-正常
        } else {
            //调用失败
            interface_log_map.put("error_message", JSON.parse(returnToken).msg);	//异常信息
            interface_log_map.put("interface_status", "20");	//接口状态-异常
        }
        interface_log_map.put("interface_code", "Organization_releted");	//接口代码
        interface_log_map.put("interface_name", "组织相关信息");	//接口描述
        interface_log_map.put("interface_type", "HTTP");	//接口类型
        interface_log_map.put("external_system", "ERP");	//外部系统
        interface_log_map.put("interface_way", "发起");	//接口方式
        interface_log_map.put("request_data", common.toJson(erp_data_map));	//请求报文
        interface_log_map.put("response_data", returnToken);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
    }

    logmsg("the OrganizationReletedInformation is success "+ totalPages);
}

//组织相关信息data转化成jsonObject方法
common.organization_releted_request = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var c_map = common.hashMap()
        // "sync_identifier","I",  //同步标识
        // "organizationid",data.organizationid,//组织id
        // "name",data.name,//组织名称
        // "code",data.code,//组织code
        c_map.put("pageNum", data.erp_data_map.pageNum);
        c_map.put("pageSize", data.erp_data_map.pageSize);
        json_data.add(c_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}
function logmsg(msg){
    common.getLogger("********sku_package_sync_task********").info(msg);
}

tasks.skuPackageSyncTask = function ($, taskContext, args) {
    var requests = common.hashMap();
    var pageDto = common.hashMap();
    var page = 1;
    pageDto.put("pageNum", page);
    pageDto.put("pageSize", "1000");
    requests.put("pageDto", pageDto);
    // $.queryService.delete("md_sku_package_v").execute();
    var deleteSql = "delete from tri_md_sku_package_v";
    $.queryService.jdbcTemplate.update(deleteSql);
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "sku_package_sync", requests);
    logmsg("==========the exchangeRateInformation is " + returnToken);
    totalPages = JSON.parse(returnToken).data.pages;
    for (; page+1 <= totalPages; page++) {
        pageDto.put("pageNum", page);
        requests.put("pageDto", pageDto);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "sku_package_sync", requests);
        logmsg("==========the skuPackageSyncTask for is " +returnToken);
    }
    logmsg("==========the skuPackageSyncTask is success "+ totalPages);
}


//wms产品簇入参
common.sku_package_sync_request = function ($, datas) {
    logmsg("=======[sku_package_sync_request]组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        json_data.add(data)
    })
    var json = common.toJson(json_data[0])
    logmsg("=======[sku_package_sync_request]组装后参数为=======" + json)
    return json;
}

common.sku_package_sync_response = function ($, resultData, map) {
    logmsg("=====sku_package_sync_response===resultData==========" + resultData);
    logmsg("=====sku_package_sync_response===输出===============" +  common.toJson(JSON.parse(map)));
    var interface_log_map = common.hashMap();
    var datas = JSON.parse(map).data
    var json_data = common.arrayList();
    if (JSON.parse(map).bizcode == 10000) {
        datas.records.forEach(function (data) {
            var insert_map = common.hashMap();
            insert_map.put('sku', data.sku);
            insert_map.put('qtyperlpn', data.qtyperlpn);
            insert_map.put('per_width', data.perWidth);
            insert_map.put('per_length', data.perLength);
            insert_map.put('per_height', data.perHeight);
            insert_map.put('per_weight', data.perWeight);
            insert_map.put('gls_thick', data.glsThick);
            insert_map.put('frame_angle', data.frameAngle);
            insert_map.put('remark', common.isNullOrEmpty(data.remark)?null:data.remark);
            insert_map.put('box_width', data.boxWidth);
            insert_map.put('box_length', data.boxLength);
            insert_map.put('box_height', data.boxHeight);
            insert_map.put('box_weight', data.boxWeight);
            insert_map.put('lpn_width', data.lpnWidth);
            insert_map.put('lpn_length', data.lpnLength);
            insert_map.put('lpn_height', data.lpnHeight);
            insert_map.put('lpn_weight', data.lpnWeight);
            insert_map.put('pkg_width', data.pkgWidth);
            insert_map.put('pkg_length', data.pkgLength);
            insert_map.put('pkg_height', data.pkgHeight);
            insert_map.put('pkg_weight', data.pkgWeight);
            if (!common.isNullOrEmpty(data.lpnperctr)){
                insert_map.put('lpnperctr', data.lpnperctr);
            }
            if (!common.isNullOrEmpty(data.qtyperctr)){
                insert_map.put('qtyperctr', data.qtyperctr);
            }
            if (!common.isNullOrEmpty(data.ctrWeight)){
                insert_map.put('ctr_weight', data.ctrWeight);
            }
            if (!common.isNullOrEmpty(data.qtyper20gp)){
                insert_map.put('qtyper20gp', data.qtyper20gp);
            }
            if (!common.isNullOrEmpty(data.lpnperctrUs)){
                insert_map.put('lpnperctr_us', data.lpnperctrUs);
            }
            if (!common.isNullOrEmpty(data.qtyperctrUs)){
                insert_map.put('qtyperctr_us', data.qtyperctrUs);
            }
            if (!common.isNullOrEmpty(data.ctrWeightUs)){
                insert_map.put('ctr_weight_us', data.ctrWeightUs);
            }
            if (!common.isNullOrEmpty(data.qtyper20gpUs)){
                insert_map.put('qtyper20gp_us', data.qtyper20gpUs);
            }
            json_data.add(insert_map)
        })

        $.queryService.batchInsert("md_sku_package_v", json_data);
        interface_log_map.put("interface_status", "10");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", map.bizmsg);	//异常信息
        interface_log_map.put("interface_status", "20");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "sku_package_sync");	//接口代码
    interface_log_map.put("interface_name", "wms产品簇同步");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "WMS");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", resultData);	//请求报文
    interface_log_map.put("response_data", map);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}

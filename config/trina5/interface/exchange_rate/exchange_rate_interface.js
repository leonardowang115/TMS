function logmsg(msg){
    common.getLogger("********exchange_rate_interface********").info(msg);
}
/**
 * 税率接口通过
 * 定时任务获取ERP税率
* */
tasks.get_exchange_rate = function($) {
    // 记录获取汇率信息日志的开始
    logmsg("==================get_exchange_rate==========开始======");

    try {
        var interface_log_map = common.hashMap();
        var insert_exchange_rate_list=common.arrayList();
        var erp_data_map = common.hashMap();
        var respData = common.hashMap()
        // 初始化页码为第1页
        var page = 1;
        // 开始查询第1页的汇率信息
        var conversion_date_from = common.formatDateTime(common.now().plusDays(1), 'yyyy-MM-dd HH:mm:ss').toString();
        var conversion_date_to = common.formatDateTime(common.now().plusDays(2), 'yyyy-MM-dd HH:mm:ss').toString();
        erp_data_map.put("conversion_date_from", conversion_date_from);
        erp_data_map.put("conversion_date_to", conversion_date_to);
        erp_data_map.put("pageSize", "1000");
        erp_data_map.put("pageNum", page);
        logmsg("-----组装的参数为----" + erp_data_map);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "exchange_rate", erp_data_map);
        // 记录第1页汇率信息的查询结果
        logmsg("-----接口返回结果为-----" + returnToken);
        if (!returnToken) {
            logmsg("Error: returnToken is null or undefined");
            return;
        }
        var totalPages = JSON.parse(returnToken).total_pages;
        logmsg("---------总页数为-----" + totalPages);
        if(totalPages<=1){
            var datas = JSON.parse(returnToken).data
            if (JSON.parse(returnToken).bizcode == 10000) {
                // 遍历返回的物料数据

                datas.forEach(function (data) {

                    var exchange_rate_map = common.hashMap();
                    if (data.user_conversion_type=='期初汇率'){
                        exchange_rate_map.put('currencya', data.from_currency)
                        exchange_rate_map.put('currencyb', data.to_currency)
                        exchange_rate_map.put('effective_date',common.now().plusDays(1))
                        exchange_rate_map.put('expiration_date',common.now().plusDays(2))
                        exchange_rate_map.put('rate', data.conversion_rate);
                        // 将汇率添加到插入列表中
                        insert_exchange_rate_list.add(exchange_rate_map)
                    }
                    var currencyList= $.queryService.select("rate_currency").eq("code",data.from_currency).findAll()
                    if (currencyList.length == 0) {
                        var currencyMap = common.hashMap();
                        currencyMap.put('code', data.from_currency);
                        currencyMap.put('name', data.from_currency);
                        $.queryService.insert("rate_currency", currencyMap);
                    }
                })
                if(insert_exchange_rate_list.length>0){
                    $.queryService.batchInsert("rate_currency_exchange", insert_exchange_rate_list);
                }

                respData.put("code",'200');
                respData.put("data",'');
                respData.put("msg",'调用成功');
            }else{
                respData.put("code","400");
                respData.put("data",'');
                respData.put("msg",'调用失败:'+e);
            }

        }
        else{
            // 循环查询所有页的汇率信息，直到当前页加1大于总页数为止
            for (; page <= totalPages; page++) {
                // 更新当前页码
                erp_data_map.put("pageNum", page);
                erp_data_map.put("conversion_date_from", conversion_date_from);
                erp_data_map.put("conversion_date_to", conversion_date_to);
                erp_data_map.put("pageSize", "1000");
                erp_data_map.put("pageNum", page);
                // 查询当前页的汇率信息
                returnToken = $.getSpringBean("AdapterProtocolService").output(null, "exchange_rate", erp_data_map);
                // 记录当前页汇率信息的查询结果
                logmsg("第"+page+"页的返回结果为---" + returnToken);
                if (JSON.parse(returnToken).bizcode == 10000) {
                    var datas = JSON.parse(returnToken).data
                    // 遍历返回的物料数据
                    if(data.user_conversion_type=='期初汇率') {
                        datas.forEach(function (data) {
                            var exchange_rate_map = common.hashMap();
                            if (data.user_conversion_type == '期初汇率') {
                                exchange_rate_map.put('currencyb', data.from_currency)
                                exchange_rate_map.put('currencya', data.to_currency)
                                exchange_rate_map.put('effective_date', common.now().plusDays(1))
                                exchange_rate_map.put('expiration_date', common.now().plusDays(2))
                                exchange_rate_map.put('rate', data.conversion_rate);
                                // 将汇率添加到插入列表中
                                insert_exchange_rate_list.add(exchange_rate_map)
                            }
                            var currencyList = $.queryService.select("rate_currency").eq("code", data.from_currency).findAll()
                            if (currencyList.length == 0) {
                                var currencyMap = common.hashMap();
                                currencyMap.put('code', data.from_currency);
                                currencyMap.put('name', data.from_currency);
                                $.queryService.insert("rate_currency", currencyMap);
                            }
                        })
                        if (insert_exchange_rate_list.length > 0) {
                            $.queryService.batchInsert("rate_currency_exchange", insert_exchange_rate_list);

                        }
                    }
                    // respData.put("code",'200');
                    // respData.put("data",'');
                    // respData.put("msg",'调用成功');
                // }else{
                //     respData.put("code","400");
                //     respData.put("data",'');
                //     respData.put("msg",'调用失败:'+e);
                }
            }

            // 所有页的汇率信息查询成功后，记录总页数
            logmsg("查询的总页数为" + totalPages);
        }
        logmsg("接口调用结束" +interface_log_map)
        common.insertInterfaceLogCommon ($,"tm_erp_interface_log","exchange_rate","获取汇率",common.toJson(erp_data_map),JSON.parse(returnToken),"ERP")
    } catch (error) {
        logmsg("Error in get_exchange_rate: " + error.message);
    }
}

common.get_exchange_rate_request = function($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas));

    try {
        var json_data = common.arrayList();
        datas.forEach(function(data) {
            var erp_map = common.hashMap();
            // 设置查询汇率信息的时间范围，今天0点到明天0点
            erp_map.put("conversion_date_from", data.conversion_date_from);
            erp_map.put("conversion_date_to", data.conversion_date_to);
            erp_map.put("pageSize", data.pageSize);
            erp_map.put("pageNum", data.pageNum);
            json_data.add(erp_map);
        });
        var json = common.toJson(json_data[0]);
        logmsg("====json转换=======" + json);
        return json;
    } catch (error) {
        logmsg("Error in get_exchange_rate_request: " + error.message);
        return null;
    }
}

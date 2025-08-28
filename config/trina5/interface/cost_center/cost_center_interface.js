function logmsg(msg) {
    common.getLogger("**********cost_center_interface.js**********").info(msg);
}
/**成本中心
 * TMS定时任务获取成本中心，并保存到TMS。
 **/
tasks.get_cost_center = function($) {
    // 记录获取成本中心信息日志的开始
    logmsg("==================get_cost_center==========开始======");

    try {
        var interface_log_map = common.hashMap();
        var insert_cost_center_list = common.arrayList();
        var update_cost_center_list = common.arrayList();

        var erp_data_map = common.hashMap();
        // 设置查询。成本中心的时间范围，从昨天到今天
        var last_update_date_from = common.formatDateTime(common.now(), 'yyyy-MM-dd HH:mm:ss').toString();
        var last_update_date_to = common.formatDateTime(common.now().plusDays(1), 'yyyy-MM-dd HH:mm:ss').toString();

        // 初始化页码为第1页
        var page = 1;
        // 开始查询第1页的成本中心信息
        erp_data_map.put("pageNum", page);
        erp_data_map.put("pageSize", "1000");
        // erp_data_map.put("last_update_date_from", last_update_date_from);
        // erp_data_map.put("last_update_date_to", last_update_date_to);
        logmsg("-----组装的参数为----" + erp_data_map);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "cost_center_interface", erp_data_map);
        // 记录第1页成本中心查询结果
        logmsg("-----接口返回结果为-----" + returnToken)
        var totalPages = JSON.parse(returnToken).total_pages;
        logmsg("---------总页数为-----" + totalPages);
        if(totalPages==0){
            logmsg("ERP成本中心接口返回结果为空，结束");
            common.insertInterfaceLogCommon ($,"tm_erp_interface_log","cost_center_interface","ERP成本中心接口",common.toJson(erp_data_map),JSON.parse(returnToken),"ERP")
            return;
        }
        var datas = JSON.parse(returnToken).data
        if(totalPages<=1){
            datas.forEach(function (data) {
                logmsg("------当前数据为--------" +common.toJson(data))
                var cost_center_code=$.queryService.select("md_cost_center").eq("cost_center_code",data.flexValue).eq("ledger_id",data.setOfBooksId).eq("different_countries",data.language).findAll();
                //如果成本中心已存在，则更新成本中心
                if(cost_center_code.length>0){
                    var update_cost_center_map = common.hashMap();
                    logmsg("成本中心已存在，准备更新成本中心信息")
                    update_cost_center_map.put('organization_name',data.flexValueRuleName);//组织名
                    update_cost_center_map.put('cost_center_code',data.flexValue);//成本中心代码
                    update_cost_center_map.put('id',cost_center_code[0].id);
                    update_cost_center_map.put('cost_center_name',data.flexValueName);//成本中心名称
                    update_cost_center_map.put('cost_center_description',data.description);//成本中心描述
                    update_cost_center_map.put('cost_center_type',data.deptType);//成本中心类别
                    update_cost_center_map.put('different_countries',data.language);//国别
                    update_cost_center_map.put('is_active',data.enabledFlag);//是否有效
                    update_cost_center_map.put('ledger_id',data.setOfBooksId);//帐套ID
                    update_cost_center_map.put('ledger_code',data.code);//账套编码
                    update_cost_center_map.put('ledger_name',data.ledgerName);//帐套名称
                    update_cost_center_map.put('organization_id',data.organizationId);//业务实体ID
                    update_cost_center_map.put('last_update_date',common.isNullOrEmpty(data.lastUpdateDate)?null:common.parseDateTime(data.lastUpdateDate,"yyyy-MM-dd HH:mm:ss"));//最后更新人日期
                    update_cost_center_map.put('ledger_status',data.glAttribute11);//账套状态
                    update_cost_center_map.put('currency_code',data.currencyCode);//本位币
                    update_cost_center_list.add(update_cost_center_map)
                }else{
                    logmsg("成本中心不存在，准备插入成本中心信息")
                    var insert_cost_center_map = common.hashMap();
                    insert_cost_center_map.put('organization_name',data.flexValueRuleName);//组织名
                    insert_cost_center_map.put('cost_center_code',data.flexValue);//成本中心代码
                    insert_cost_center_map.put('cost_center_description',data.description);//成本中心描述
                    insert_cost_center_map.put('cost_center_type',data.deptType);//成本中心类别
                    insert_cost_center_map.put('different_countries',data.language);//国别
                    insert_cost_center_map.put('is_active',data.enabledFlag);//是否有效
                    insert_cost_center_map.put('ledger_id',data.setOfBooksId);//帐套ID
                    insert_cost_center_map.put('ledger_code',data.code);//账套编码
                    insert_cost_center_map.put('ledger_name',data.ledgerName);//帐套名称
                    insert_cost_center_map.put('organization_id',data.organizationId);//业务实体ID
                    insert_cost_center_map.put('last_update_date',common.isNullOrEmpty(data.lastUpdateDate)?null:common.parseDateTime(data.lastUpdateDate,"yyyy-MM-dd HH:mm:ss"));//最后更新人日期
                    insert_cost_center_map.put('ledger_status',data.glAttribute11);//账套状态
                    insert_cost_center_map.put('currency_code',data.currencyCode);//本位币
                    insert_cost_center_list.add(insert_cost_center_map)
                }
            })
            //调用成功
            //如果存在插入的成本中心列表，则批量插入
            if(insert_cost_center_list.length>0){
                $.queryService.batchInsert("md_cost_center",insert_cost_center_list)
            }
            //如果存在更新的产品列表，则批量更新
            if(update_cost_center_list.length>0){
                $.queryService.batchUpdate("md_cost_center",update_cost_center_list);
            }

        }
        else{
            // 循环查询所有页的汇率信息，直到当前页加1大于总页数为止
            logmsg("---------总页数大于1，开始分页查询--------")
            for (; page <= totalPages; page++) {
                // 更新当前页码
                erp_data_map.put("pageNum", parseInt(page));
                // erp_data_map.put("last_update_date_from",last_update_date_from);
                // erp_data_map.put("last_update_date_to", last_update_date_to);
                erp_data_map.put("pageSize", "1000");
                logmsg("erp_data_map结果---" + erp_data_map);

                // 查询当前页的汇率信息
                returnToken = $.getSpringBean("AdapterProtocolService").output(null, "cost_center_interface", erp_data_map);
                // 记录当前页汇率信息的查询结果
                logmsg("第"+page+"页的返回结果为---" + returnToken);
                if (JSON.parse(returnToken).bizcode == 10000) {
                    var datas = JSON.parse(returnToken).data

                    datas.forEach(function (data) {
                        logmsg("------当前数据为--------" +common.toJson(data))
                        var cost_center_code=$.queryService.select("md_cost_center").eq("cost_center_code",data.flexValue).eq("ledger_id",data.setOfBooksId).eq("different_countries",data.language).findAll();
                        //如果成本中心存在，则更新成本中心
                        if(cost_center_code.length>0){
                            var update_cost_center_map = common.hashMap();
                            update_cost_center_map.put('organization_name',data.flexValueRuleName);//组织名
                            update_cost_center_map.put('cost_center_code',data.flexValue);//成本中心代码
                            update_cost_center_map.put('id',cost_center_code[0].id);
                            update_cost_center_map.put('cost_center_name',data.flexValueName);//成本中心名称
                            update_cost_center_map.put('cost_center_description',data.description);//成本中心描述
                            update_cost_center_map.put('cost_center_type',data.deptType);//成本中心类别
                            update_cost_center_map.put('different_countries',data.language);//国别
                            update_cost_center_map.put('is_active',data.enabledFlag);//是否有效
                            update_cost_center_map.put('ledger_id',data.setOfBooksId);//帐套ID
                            update_cost_center_map.put('ledger_code',data.code);//账套编码
                            update_cost_center_map.put('ledger_name',data.ledgerName);//帐套名称
                            update_cost_center_map.put('organization_id',data.organizationId);//业务实体ID
                            update_cost_center_map.put('last_update_date',common.isNullOrEmpty(data.lastUpdateDate)?null:common.parseDateTime(data.lastUpdateDate,"yyyy-MM-dd HH:mm:ss"));//最后更新人日期
                            update_cost_center_map.put('ledger_status',data.glAttribute11);//账套状态
                            update_cost_center_map.put('currency_code',data.currencyCode);//本位币
                            update_cost_center_list.add(update_cost_center_map)
                        }else{
                            var insert_cost_center_map = common.hashMap();
                            insert_cost_center_map.put('organization_name',data.flexValueRuleName);//组织名
                            insert_cost_center_map.put('cost_center_code',data.flexValue);//成本中心代码
                            insert_cost_center_map.put('cost_center_description',data.description);//成本中心描述
                            insert_cost_center_map.put('cost_center_type',data.deptType);//成本中心类别
                            insert_cost_center_map.put('different_countries',data.language);//国别
                            insert_cost_center_map.put('is_active',data.enabledFlag);//是否有效
                            insert_cost_center_map.put('ledger_id',data.setOfBooksId);//帐套ID
                            insert_cost_center_map.put('ledger_code',data.code);//账套编码
                            insert_cost_center_map.put('ledger_name',data.ledgerName);//帐套名称
                            insert_cost_center_map.put('organization_id',data.organizationId);//业务实体ID
                            insert_cost_center_map.put('last_update_date',common.isNullOrEmpty(data.lastUpdateDate)?null:common.parseDateTime(data.lastUpdateDate,"yyyy-MM-dd HH:mm:ss"));//最后更新人日期
                            insert_cost_center_map.put('ledger_status',data.glAttribute11);//账套状态
                            insert_cost_center_map.put('currency_code',data.currencyCode);//本位币
                            insert_cost_center_list.add(insert_cost_center_map)
                        }
                    })

                }
            }//调用成功
            //如果存在插入的成本中心列表，则批量插入
            if(insert_cost_center_list.length>0){
                $.queryService.batchInsert("md_cost_center",insert_cost_center_list)
                logmsg("插入的数量为" + insert_cost_center_list.length);
            }
            //如果存在更新的产品列表，则批量更新
            if(update_cost_center_list.length>0){
                $.queryService.batchUpdate("md_cost_center",update_cost_center_list);
                logmsg("更新的数量为" + update_cost_center_list.length);
            }

        }
        common.insertInterfaceLogCommon ($,"tm_erp_interface_log","cost_center_interface","ERP成本中心接口",common.toJson(erp_data_map),JSON.parse(returnToken),"ERP")

    } catch (error) {
        logmsg("Error in cost_center: " + error.message);
    }
}
common.get_cost_center_request = function($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas));

    try {
        var json_data = common.arrayList();
        datas.forEach(function(data) {
            var erp_map = common.hashMap();
            erp_map.put("last_update_date_from",data.last_update_date_from);
            erp_map.put("last_update_date_to", data.last_update_date_to);
            erp_map.put("pageSize",data.pageSize );
            erp_map.put("pageNum", data.pageNum);
            json_data.add(erp_map);
        });
        var json = common.toJson(json_data[0]);
        logmsg("====json转换=======" + json);
        return json;
    } catch (error) {
        logmsg("Error in cost_center_request: " + error.message);
        return null;
    }
}
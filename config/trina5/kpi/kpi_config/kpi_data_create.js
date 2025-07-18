function logmsg(msg) {
    common.getLogger("**********kpi_data_create.js**********").info(msg);
}
/**
* kpi--》生成按钮
* 
* @param $
* @auth wy 20250715
*/
actions.kpi_data_create = function ($, namespace, request, response) {
    logger.info("===================开始执行生成数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var correctionList = common.arrayList();
    //===循环增加处理记录====
    rows.forEach(function (row) {

        var sql1 = row.get("sone1")
        var kpi_config_id = row.get("id");
        var remark1 = row.get("remark1");
        logger.info("===================kpi_config_id========================" + kpi_config_id)


        if (sql1 != null) {
            // var dataList = $.queryService.jdbcTemplate.queryForList(sql1);
            // logger.info("===================dataList.size()========================:" + dataList.size())
            var sqltest = "select '组件-国内物流供应商KPI考核及处罚表'as label,'承运商1' as carrier_name ,'国内公路' as carrier_type,'2025年6月' as kpi_month ,100 as shipment_count,'100%' as shipment_ratio "
                + " union all select '组件-国内物流供应商KPI考核及处罚表'as label,'承运商2' as carrier_name ,'国内公铁' as carrier_type,'2025年6月' as kpi_month ,100 as shipment_count,'100%' as shipment_ratio "
                + " union all select '组件-国内物流供应商KPI考核及处罚表'as label,'承运商3' as carrier_name ,'国内公路' as carrier_type,'2025年6月' as kpi_month ,100 as shipment_count,'100%' as shipment_ratio "
                + " union all select '组件-国内物流供应商KPI考核及处罚表'as label,'承运商3' as carrier_name ,'国内公铁' as carrier_type,'2025年6月' as kpi_month ,100 as shipment_count,'100%' as shipment_ratio "
                + " union all select '组件-国内物流供应商KPI考核及处罚表'as label,'承运商3' as carrier_name ,'全部' as carrier_type,'2025年6月' as kpi_month ,100 as shipment_count,'100%' as shipment_ratio "

            var data_list = $.queryService.jdbcTemplate.queryForList(sqltest);
            logger.info("===================dataList.size()========================:" + data_list.size())
            var kpi_config_detail_list = $.queryService.select("kpi_config_detail")
                .eq("kpi_config_id", kpi_config_id).
                findAll();
                   if (kpi_config_detail_list.size()) {
                        for (var j = 0; j < kpi_config_detail_list.length; j++) {
                            var kpi_config_detail = kpi_config_detail_list.get(j);
                    
                            putRangeRating(kpi_config_detail, "1");
                            putRangeRating(kpi_config_detail, "2");
                            putRangeRating(kpi_config_detail, "3");
                            putRangeRating(kpi_config_detail, "4");
                            putRangeRating(kpi_config_detail, "5");
                            putRangeRating(kpi_config_detail, "6"); 

                        }
                   }


            //创建头表数据
            if (data_list.size() > 0) {
                for (var i = 0; i < data_list.length; i++) {
                    var lsp_data = data_list.get(i);
                    logger.info("===================lsp_data========================:" + lsp_data);
                    lsp_data.put("kpi_config_id", kpi_config_id);
                    lsp_data.put("remark1", remark1);
                    // 插入头
                    $.queryService.insert("kpi_result", lsp_data);
                    logger.info("===================kpi_result_id111========================:" + lsp_data.get("id"));

                    var kpi_result_id = lsp_data.get("id");
                    //处理明细
                    if (kpi_config_detail_list.size()) {
                        for (var j = 0; j < kpi_config_detail_list.length; j++) {
                            var kpi_config_detail = kpi_config_detail_list.get(j);
                            logger.info("===================kpi_result_id222========================:" + kpi_result_id);
                            kpi_config_detail.put("is_active", "Y")

                            kpi_config_detail.put("kpi_result_id", kpi_result_id)
                            kpi_config_detail.put("kpi_config_detail_id", kpi_config_detail.get("id"))
                            logger.info("================kpi_config_detail===kpi_result_id========================:" + kpi_config_detail.get('kpi_result_id'));

                            kpi_config_detail.remove("id") 
                            $.queryService.insert("kpi_result_detail", kpi_config_detail);

                        }
                    }

                }


            }


        }

    });

    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.success")
}


function putRangeRating(kpi_config_detail, num) {
    var rangeCol = "range" + num
    var ratingCol = "rating" + num

    logger.info("===================rangeCol========================:" + rangeCol);
    logger.info("===================rating========================:" + ratingCol);

    var rangeData = kpi_config_detail.get(rangeCol);
    rangeData = rangeData ? rangeData : "";
    logger.info("===================rangeData========================:" + rangeData);

    var ratingData = kpi_config_detail.get(ratingCol);
    ratingData = ratingData ? ratingData : "";
    logger.info("===================ratingData========================:" + ratingData);
    var resultData = ""
    if (rangeData != "" && ratingData != "") {
        resultData = ratingData + "\n" + rangeData;
    } else if (rangeData != "" && ratingData != "") {

    }
    kpi_config_detail.put("range" + num, resultData);
}


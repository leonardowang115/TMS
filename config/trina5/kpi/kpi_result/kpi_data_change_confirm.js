function logmsg(msg) {
    common.getLogger("**********kpi_data_change_confirm_cmbu.js**********").info(msg);
}


/**
* kpi--》修改确认-国内组件F
*
* @param $
* @auth wy 20250715
*/
actions.kpi_data_change_confirm_cmbu = function ($, namespace, request, response) {
    var BigDecimal = Java.type("java.math.BigDecimal")

    var auxData = request.body.aux;
    var rows = auxData.rows;
    var kpi_detail = auxData.kpi_detail.rows
    var kpi_result = auxData.kpi_header
    logger.info("row的值为=====" + common.toJson(rows))
    logger.info("kpi_result的值为=====" + common.toJson(kpi_result))

    var kpi_result_label = kpi_result.get("label")

    var queryService = $.getQueryService()

    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()
    logger.info("kpi_detail=====" + common.toJson(kpi_detail))
    // //logger.info("rows=====" + common.toJson(rows.get(0)))

    //logger.info("kpi_result=====" + common.toJson(kpi_result))
    //查询Header数据after
    var kpi_config_header_after = $.queryService.select("kpi_config_header")
        .eq("kpi_config_id", kpi_result.kpi_config_id)
        .eq("is_before", false)
        .eq("type", 'C001')
        .eq("is_after", true)
        .findAll();

    //kpi_ratio  kpi_ratio_new 
    var old_map = common.hashMap();
    var new_map = common.hashMap();
    kpi_detail.forEach(function (change_data) {
        var old_map_detail = common.hashMap();
        var label = change_data.get("label1")
        if (!old_map.containsKey(label)) {
            // old_map_detail.put("kpi_count", change_data.get("kpi_count"))//单独
            old_map_detail.put("kpi_rating", change_data.get("kpi_rating"))
            old_map_detail.put("kpi_ratio", change_data.get("kpi_ratio"))
            old_map_detail.put("fine_amount", change_data.get("fine_amount"))
            old_map_detail.put("deduction_amount", change_data.get("deduction_amount"))
            old_map.put(label, old_map_detail)
        } else {
        }

    })
    //logger.info("old_map.json=====" + common.toJson(old_map))

    kpi_detail.forEach(function (change_data) {
        var new_map_detail = common.hashMap();
        var label = change_data.get("label1")
        // //logger.info("label.json=====" + label)
        var need_put = false

        // var kpi_count = old_map.get(label).get("kpi_count") ? old_map.get(label).get("kpi_count").toString() : "空"
        // var kpi_count_new = change_data.get("kpi_count_new") ? change_data.get("kpi_count_new").toString() : "空"
        // if (!kpi_count.equals(kpi_count_new)) {
        //     new_map_detail.put("kpi_count", kpi_count_new)
        //     need_put = true
        // }
        var kpi_rating = old_map.get(label).get("kpi_rating") ? old_map.get(label).get("kpi_rating").toString() : "空"
        var kpi_rating_new = change_data.get("kpi_rating_new") ? change_data.get("kpi_rating_new").toString() : "空"
        // //logger.info("kpi_rating_new.json=====" + kpi_rating_new)
        // //logger.info("kpi_rating.json=====" + kpi_rating)
        if (!kpi_rating.equals(kpi_rating_new)) {
            new_map_detail.put("kpi_rating", kpi_rating_new)
            need_put = true
        }

        var kpi_ratio = old_map.get(label).get("kpi_ratio") ? old_map.get(label).get("kpi_ratio").toString() : "空"
        var kpi_ratio_new = change_data.get("kpi_ratio_new") ? change_data.get("kpi_ratio_new").toString() : "空"
        if (!kpi_ratio.equals(kpi_ratio_new)) {
            new_map_detail.put("kpi_ratio", kpi_ratio_new)
            need_put = true
        }


        var fine_amount = old_map.get(label).get("fine_amount") ? old_map.get(label).get("fine_amount").toString() : "空"
        var fine_amount_new = change_data.get("fine_amount_new") ? change_data.get("fine_amount_new").toString() : "空"
        if (!fine_amount.equals(fine_amount_new)) {
            new_map_detail.put("fine_amount", fine_amount_new)
            need_put = true
        }

        var deduction_amount = old_map.get(label).get("deduction_amount") ? old_map.get(label).get("deduction_amount").toString() : "空"
        var deduction_amount_new = change_data.get("deduction_amount_new") ? change_data.get("deduction_amount_new").toString() : "空"
        if (!deduction_amount.equals(deduction_amount_new)) {
            new_map_detail.put("deduction_amount", deduction_amount_new)
            need_put = true
        }
        // //logger.info("new_map_detail.json=====" + common.toJson(new_map_detail))
        if (need_put) {
            new_map_detail.put("kpi_result_id", change_data.get("kpi_result_id"))
            new_map_detail.put("kpi_rating_item_id", change_data.get("kpi_rating_item_id"))
            new_map.put(label, new_map_detail)

        }


    })
    logger.info("new_map.json=====" + common.toJson(new_map))

    //todo汇总分数
    // //logger.info("updateList.json=====" + common.toJson(updateList))
    //logger.info("new_map.json==用于汇总数据===" + common.toJson(new_map))
    var updateList = common.arrayList();
    var kpi_count_map = common.hashMap();
    var detail_change_his_list = common.arrayList()
    kpi_detail.forEach(function (detail) {
        //是否创建变更记录标识
        var detailChangeFlag = false

        //记录map
        var detail_change_his = common.hashMap();
        detail.remove("_TX_CODE")
        detail_change_his.putAll(detail);
        var label1 = detail.get("label1")
        //统计指标维度的打分
        if (new_map.containsKey(label1)) {
            var new_map_data = new_map.get(label1)
            if (new_map_data.containsKey("kpi_rating")) {
                detailChangeFlag = true;
                detail.put("kpi_rating_new", null);
                detail.put("kpi_rating", new_map_data.get("kpi_rating"));
            }
            if (new_map_data.containsKey("fine_amount")) {
                detailChangeFlag = true;
                detail.put("fine_amount_new", null);
                detail.put("fine_amount", new_map_data.get("fine_amount"));
            }
            if (new_map_data.containsKey("deduction_amount")) {
                detailChangeFlag = true;
                detail.put("deduction_amount_new", null);
                detail.put("deduction_amount", new_map_data.get("deduction_amount"));
            }
        }

        logger.info("kpi_count_new=====" + detail.get("kpi_count_new"))
        logger.info("kpi_count=====" + detail.get("kpi_count"))
        if(kpi_result_label.contains("主材")){
            if(detail.label1=='提货环节'){
                logger.info("进到主材了"+common.toJson(detail))
                var kpi_count_new= detail.kpi_count_new
                if(kpi_count_new<=0){
                    detail.kpi_rating=detail.rating1
                }else if(kpi_count_new==1){
                    detail.kpi_rating=detail.rating2
                }else if(kpi_count_new==2){
                    detail.kpi_rating=detail.rating3
                }else if(kpi_count_new==3){
                    detail.kpi_rating=detail.rating4
                }else if(kpi_count_new==4){
                    detail.kpi_rating=detail.rating5
                }else{
                    detail.kpi_rating=detail.rating6
                }
                logger.info("最后的得分"+detail.kpi_rating)
            }else if(detail.label1=='到货环节'){
                var total_count1=0
                rows.forEach(function (row){
                    if(row.id.toString()==detail.kpi_result_id.toString()){
                        total_count1=row.total_count1
                    }
                })
                logger.info("到货环节的总分数"+total_count1)
                var kpi_ratio= detail.kpi_count_new<=0?1:((total_count1-detail.kpi_count_new)/total_count1)
                logger.info("计算比例"+kpi_ratio)
                if(kpi_ratio>=1){
                    detail.kpi_rating=detail.rating1
                }else if(kpi_ratio>=0.995){
                    detail.kpi_rating=detail.rating2
                }else if(kpi_ratio>=0.99){
                    detail.kpi_rating=detail.rating3
                }else if(kpi_ratio>=0.985){
                    detail.kpi_rating=detail.rating4
                }else if(kpi_ratio>=0.98){
                    detail.kpi_rating=detail.rating5
                }else{
                    detail.kpi_rating=detail.rating6
                }
                logger.info("最后的得分"+detail.kpi_rating)


            }
        }
        var kpi_count_new = detail.get("kpi_count_new")
        var kpi_count = detail.get("kpi_count")

        if (kpi_count_new != kpi_count) {
            detailChangeFlag = true;
            detail.put("kpi_count_new", null);
            detail.put("kpi_count", kpi_count_new);

            var header_kpi_count = (new BigDecimal(kpi_count_new)).add(kpi_count_map.get(label1) ? kpi_count_map.get(label1) : new BigDecimal(0))
            kpi_count_map.put(label1, header_kpi_count)

        }

        //logger.info("detailChangeFlag=====" + detailChangeFlag)
        logger.info("detail=====" + common.toJson(detail))

        //logger.info("detail_change_his=====" + common.toJson(detail_change_his))

        if (detailChangeFlag) {
            detail.put("changed_flag", true)
            updateList.add(detail)
            detail_change_his.remove("id");
            detail_change_his.put("is_active", "N");
            detail_change_his_list.add(detail_change_his)
            // //logger.info("detail=====" + common.toJson(detail))
            //logger.info("detail_change_his=====" + common.toJson(detail_change_his))

            // // 更新数据
            // $.queryService.update("kpi_result_detail", detail, "kpi_count", "fine_amount", "deduction_amount", "kpi_rating");
            // 创建修改记录 
            // $.queryService.insert("kpi_result_detail", detail_change_his);

        }

    });
    //logger.info("detail_change_his_list.json1=====:" + common.toJson(detail_change_his_list));
    // logger.info("kpi_detail.json1=====:" + common.toJson(kpi_detail));


    //创建头表历史记录
    var heder_his = common.hashMap();
    heder_his.putAll(kpi_result)
    heder_his.put("kpi_result_id", kpi_result.id)
    heder_his.remove("id")
    $.queryService.insert("kpi_result_his", heder_his);

    //TODO 汇总数据到头上
    //汇总到打分项目上
    //找到打分节点
    //查询打分项目数据
    var kpi_result_header_point = $.queryService.select("kpi_result_rating_item")
        .eq("kpi_result_id", kpi_result.get("id"))
        .findAll();
    logger.info("kpi_count_map.json label1 11111=====:" + kpi_count_map); 
    kpi_result_header_point.forEach(function (point) {
        //logger.info("kpi_result_header_point label1 11111=====:" + point.get("label1"));

        if (kpi_count_map.containsKey(point.get("label1"))) {

            point.put("kpi_result_data", kpi_result)

            if (kpi_count_map.containsKey(point.get("label1"))) {
                //kpicount
                var kpi_count = kpi_count_map.get(point.get("label1"))
                logger.info("倒数第四明细" + common.toJson(kpi_detail))
                logger.info("kpi_count数量为" + kpi_count)

                //修改数量 并且没有修改分数时自动根据header公式计算分数
                var kpi_config_header_point = $.queryService.select("kpi_config_header")
                    .eq("id", point.get("kpi_config_header_id"))
                    .eq("label", point.get("label1"))
                    .eq("type", 'C002')
                    .find();

                if (!common.isNullOrEmpty(kpi_config_header_point)) {
                    var formula = kpi_config_header_point.get("formula")
                    point.put("formula", formula)
                    point.put("rating_weight", kpi_config_header_point.get("rating_weight"))
                    point.put("kpi_count", kpi_count);

                    var checkResult = common.checkKpiRatingReuslt(kpi_count, 1, point, null, tenantScriptEngine);
                    logger.info("计算结果为" + common.toJson(checkResult))

                    var kpi_rating = checkResult.get("calc_result")
                    kpi_rating = new BigDecimal(kpi_rating)
                    if (kpi_rating.compareTo(new BigDecimal(0)) < 0) {
                        kpi_rating = new BigDecimal(0)
                    }
                    logger.info("计算得分为" + kpi_rating)

                    var kpi_ratio = checkResult.get("calc_result")
                    logger.info("计算比例为" + kpi_ratio)

                    //logger.info("kpi_rating 分数=====:" + checkResult.get("calc_result"));
                    logger.info("倒数第三明细" + common.toJson(kpi_detail))
                    logger.info("point的值为" + common.toJson(point))
                    logger.info("kpi_result_label的值为" + common.toJson(kpi_result_label))

                    if (!kpi_result_label.contains("组件-国内") && !kpi_result_label.contains("主材")) {
                        point.put("kpi_rating", kpi_rating);
                        point.put("kpi_ratio", kpi_count);


                    } else {
                        //根据kpi new匹配
                        
                        kpi_detail.forEach(function (detail) {
                               
                            if (detail.get("label1").equals(point.get("label1"))) {
                
                                kpi_rating = detail.get("kpi_rating")
                                point.put("kpi_rating", detail.get("kpi_rating"));
                                logger.info("明细的得分为" + kpi_rating)

                            }
                        });

                    }
                    var result_col = kpi_config_header_point.get("result_col")
                    logger.info("每个结果赋值key" + result_col)
                    logger.info("每个结果赋值value" + kpi_rating)

                    kpi_result.put(result_col, kpi_rating)


                    $.queryService.update("kpi_result_rating_item", point, "kpi_rating", "kpi_ratio");

                }

            }
        }
        // logger.info("kpi_result.json==汇总后数据===" + common.toJson(kpi_result))
        // logger.info("kpi_result_header_point.json==汇总后数据===" + common.toJson(kpi_result_header_point)) 
        //分数
        if (new_map.containsKey(point.get("label1"))) {
            //logger.info("kpi_result_header_point label1=====:" + point.get("label1"));

            if (new_map.get(point.get("label1")).containsKey("kpi_rating")) {

                var kpi_config_header_point = $.queryService.select("kpi_config_header")
                    .eq("id", point.get("kpi_config_header_id"))
                    .eq("label", point.get("label1"))
                    .eq("type", 'C002')
                    .find();

                var kpi_rating_new = new_map.get(point.get("label1")).get("kpi_rating")
                var result_col = kpi_config_header_point.get("result_col")
                point.put("kpi_rating", kpi_rating_new);
                //logger.info("kpi_result_header_point label1==result_col===:" + result_col);

                kpi_result.put(result_col, kpi_rating_new)
            }

        }

    })

    // throw common.toJson(kpi_result_header_point)
    // logger.info("kpi_result.json==汇总后数据===" + common.toJson(kpi_result))

    logger.info("倒数第二明细" + common.toJson(kpi_detail))
    //更新明细分数
    kpi_detail.forEach(function (detail) {
        if (!kpi_result_label.contains("组件-国内") && !kpi_result_label.contains("主材")) {
            //遍历header
            kpi_result_header_point.forEach(function (point) {
                if (detail.get("label1").equals(point.get("label1"))) {
                    detail.put("kpi_rating", point.get("kpi_rating"))

                }
            });
        }

        // // 更新数据
        $.queryService.update("kpi_result_detail", detail, "kpi_count", "fine_amount", "deduction_amount", "kpi_rating");

    });
    logger.info("kpi_detail.得分更新后===" + common.toJson(kpi_detail))
    // throw 111

    detail_change_his_list.forEach(function (detail_change_his) {
        // // 创建修改记录 
        $.queryService.insert("kpi_result_detail", detail_change_his);

    })



    if (!common.isNullOrEmpty(kpi_result.get("remark2_new"))) {
        kpi_result.put("remark2", kpi_result.get("remark2_new"))
    }


    //logger.info("kpi_result.json==汇总后数据===" + common.toJson(kpi_result))

    //后更新数据-根据配置公式更新统计字段
    common.afterDataProcess(kpi_config_header_after, kpi_result, tenantScriptEngine);
    //调用脚本 TODO：这坨貌似没用
    kpi_config_header_after.forEach(function (after_data) {
        var after_formula = after_data.get("formula");
        var after_script = after_data.get("script");
        var after_column = after_data.get("result_col");
        if (common.isNullOrEmpty(after_formula)) {
            if (!common.isNullOrEmpty(after_script)) {

                tenantScriptEngine.put("$", $)
                tenantScriptEngine.put("kpi_result", kpi_result)
                tenantScriptEngine.put("detail", kpi_detail)
                tenantScriptEngine.put("column", after_column)

                tenantScriptEngine.eval(after_script)

            }
        }
    });
    //logger.info("kpi_result.json==调用计算后===" + common.toJson(kpi_result))

    //更新头表数据
    $.queryService.update("kpi_result", kpi_result);

}

//罚款金额汇总头
common.fineSummaryToheader = function ($, column, kpi_result, detail) {
    var BigDecimal = Java.type("java.math.BigDecimal")
    // //logger.info("kpi_result.json==fineSummaryToheader= start==" + common.toJson(kpi_result))
    var label_list = common.arrayList();
    var amount = new BigDecimal(0)
    detail.forEach(function (dd) {
        if (!label_list.contains(dd.get("label1"))) {
            label_list.add(dd.get("label1"))
            var dd_amount = dd.get("fine_amount") ? dd.get("fine_amount") : new BigDecimal(0)
            amount = amount.add(new BigDecimal(dd_amount))
        }
    });

    kpi_result.put(column, amount)
    //logger.info("kpi_result.json==fineSummaryToheader= amount 罚款==" + amount)

    // //logger.info("kpi_result.json==fineSummaryToheader==end=" + common.toJson(kpi_result))


}
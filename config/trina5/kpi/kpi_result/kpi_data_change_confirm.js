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

    var auxData = request.body.aux;
    var rows = auxData.rows;
    var kpi_detail = auxData.kpi_detail.rows
    var kpi_header = auxData.kpi_header

    var queryService = $.getQueryService()

    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()
    logger.info("kpi_detail=====" + common.toJson(kpi_detail))
    // logger.info("rows=====" + common.toJson(rows.get(0)))

    logger.info("kpi_header=====" + common.toJson(kpi_header))
    //查询Header数据after
    var kpi_config_header_after = $.queryService.select("kpi_config_header")
        .eq("kpi_config_id", kpi_header.kpi_config_id)
        .eq("is_before", false)
        .eq("is_after", true)
        .findAll();

    //kpi_ratio  kpi_ratio_new 
    var old_map = common.hashMap();
    var new_map = common.hashMap();
    kpi_detail.forEach(function (change_data) {
        var old_map_detail = common.hashMap();
        var label = change_data.get("label1")
        if (!old_map.containsKey(label)) {
            old_map_detail.put("kpi_count", change_data.get("kpi_count"))
            old_map_detail.put("kpi_rating", change_data.get("kpi_rating"))
            old_map_detail.put("kpi_ratio", change_data.get("kpi_ratio"))
            old_map_detail.put("fine_amount", change_data.get("fine_amount"))
            old_map_detail.put("deduction_amount", change_data.get("deduction_amount"))
            old_map.put(label, old_map_detail)
        } else {
        }

    })
    logger.info("old_map.json=====" + common.toJson(old_map))

    kpi_detail.forEach(function (change_data) {
        var new_map_detail = common.hashMap();
        var label = change_data.get("label1")
        logger.info("label.json=====" + label)
        var need_put = false

        var kpi_count = old_map.get(label).get("kpi_count") ? old_map.get(label).get("kpi_count").toString() : "空"
        var kpi_count_new = change_data.get("kpi_count_new") ? change_data.get("kpi_count_new").toString() : "空"
        if (!kpi_count.equals(kpi_count_new)) {
            new_map_detail.put("kpi_count", kpi_count_new)
            need_put = true
        }
        var kpi_rating = old_map.get(label).get("kpi_rating") ? old_map.get(label).get("kpi_rating").toString() : "空"
        var kpi_rating_new = change_data.get("kpi_rating_new") ? change_data.get("kpi_rating_new").toString() : "空"
        logger.info("kpi_rating_new.json=====" + kpi_rating_new)
        logger.info("kpi_rating.json=====" + kpi_rating)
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
        logger.info("new_map_detail.json=====" + common.toJson(new_map_detail))
        if (need_put) { 
            new_map_detail.put("kpi_result_id",kpi_detail.get("kpi_result_id"))
            new_map.put(label, new_map_detail)

        }


    })
    logger.info("new_map.json=====" + common.toJson(new_map))

    // throw new_map

    kpi_detail.forEach(function (detail) {
        //是否创建变更记录标识
        var detailChangeFlag = false
        //记录map
        var detail_change_his = common.hashMap();
        detail.remove("_TX_CODE")
        detail_change_his.putAll(detail);

        logger.info("kpi_count_new=====" + detail.get("kpi_count_new"))
        var kpi_count_new = detail.get("kpi_count_new")
        logger.info("fine_amount_new=====" + detail.get("fine_amount_new"))
        var fine_amount_new = detail.get("fine_amount_new")
        logger.info("deduction_amount_new=====" + detail.get("deduction_amount_new"))
        var deduction_amount_new = detail.get("deduction_amount_new")

        if (kpi_count_new != null) {
            detailChangeFlag = true;
            detail.put("kpi_count_new", null);
            detail.put("kpi_count", kpi_count_new);
        }
        if (fine_amount_new != null) {
            detailChangeFlag = true;
            detail.put("fine_amount_new", null);
            detail.put("fine_amount", fine_amount_new);
        }
        if (deduction_amount_new != null) {
            detailChangeFlag = true;
            detail.put("deduction_amount_new", null);
            detail.put("deduction_amount", deduction_amount_new);
        }
        if (detailChangeFlag) {
            detail_change_his.remove("id");
            detail_change_his.put("is_active", "N");

            // logger.info("detail=====" + common.toJson(detail))
            // logger.info("detail_change_his=====" + common.toJson(detail_change_his))

            //更新数据
            $.queryService.update("kpi_result_detail", detail, "kpi_count", "fine_amount", "deduction_amount");
            //创建修改记录 
            $.queryService.insert("kpi_result_detail", detail_change_his);

        }


    });
    //todo汇总分数



    //创建头表历史记录
    var heder_his = common.hashMap();
    heder_his.putAll(kpi_header)
    heder_his.put("kpi_result_id", kpi_header.id)
    heder_his.remove("id")
    $.queryService.insert("kpi_result_his", heder_his);


    kpi_header.put("remark2", kpi_header.get("remark2_new"))

    //后更新数据-根据配置公式更新统计字段
    common.afterDataProcess(kpi_config_header_after, kpi_header, tenantScriptEngine);
    //更新头表数据
    $.queryService.update("kpi_result", kpi_header);

}

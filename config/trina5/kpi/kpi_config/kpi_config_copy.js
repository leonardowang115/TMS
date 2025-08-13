function logmsg(msg) {
    common.getLogger("**********billing_task.js**********").info(msg);
}

actions.kpi_config_copy = function ($, namespace, request, response) {
    logger.info("kpi_config_copy开始执行生成数据=====")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()
    //===循环增加处理记录====
    rows.forEach(function (kpiConfig) {
        var kpi_config_id = kpiConfig.get("id")
        kpiConfig.remove("id");
        kpiConfig.put("label", kpiConfig.get("label") + "-复制")
        //插入config
        $.queryService.insert("kpi_config", kpiConfig);

        var kpi_config_id_new = kpiConfig.get("id")
        //查询Header
        var kpi_config_header = $.queryService.select("kpi_config_header")
            .eq("kpi_config_id", kpi_config_id)
            .findAll();

        kpi_config_header.forEach(function (config_header) {
            var config_header_id = config_header.get("id")
            config_header.remove("id")
            config_header.put("kpi_config_id", kpi_config_id_new)
            //插入header
            $.queryService.insert("kpi_config_header", config_header);
            var config_header_id_new = config_header.get("id")
            var kpi_config_detail = $.queryService.select("kpi_config_detail")
                .eq("kpi_config_id", kpi_config_id)
                .eq("kpi_config_header_id", config_header_id)
                .findAll();
            kpi_config_detail.forEach(function (detail) {
                detail.put("kpi_config_header_id", config_header_id_new)
                detail.put("kpi_config_id", kpi_config_id_new)
                detail.remove("id")
                //插入detail
                $.queryService.insert("kpi_config_detail", detail);
            })


        })

    });
    logger.info("kpi_config_copy结束执行生成数据=====")

    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.success")
}
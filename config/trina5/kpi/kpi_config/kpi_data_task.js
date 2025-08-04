function logmsg(msg) {
    common.getLogger("**********billing_task.js**********").info(msg);
}

//kpi 定时任务
tasks.kpi_data_task = function ($, taskContext, args) {
    logmsg("kpi_data_task==============start===========")

    var scheduleCode = taskContext.scheduleCode;//计划任务名称
    var handlerName = taskContext.handlerName;//计划任务处理器
    var queryService = $.getQueryService()
    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()
    var kpi_config_list = queryService.select("kpi_config")
        .eq("task_label", handlerName)
        .eq("label", scheduleCode)
        .findAll()
    logmsg("kpi_data_task====kpi_config_list.json========" + common.toJson(kpi_config_list))
    kpi_config_list.forEach(function (kpi_config) {

        common.createOneTypeKpiData(kpi_config, $, tenantScriptEngine, queryService);

    });

    logmsg("kpi_data_task===============end============")
}
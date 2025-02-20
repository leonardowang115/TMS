var ReportData = Java.type("logwire.core.meta.report.ReportData")
/**
* 新增SRM装箱资料表
* 描述: 1、装箱资料新增时效验项目、提货地
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_srm_shipping_advice_before = function ($, event) {
    logger.info("===================开始执行》插入前效验========================")
    var data = event.data.data;
    //查询项目是否存在
    var project = $.queryService.select("md_project").eq("project_code",data.project_code).findAll();
    if(project.size()>0){
        event.data.data.project_name=project.get(0).description;//项目说明就是名称
    }
  
}


   
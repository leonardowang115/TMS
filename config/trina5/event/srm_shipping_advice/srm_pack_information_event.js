var ReportData = Java.type("logwire.core.meta.report.ReportData")
/**
* 新增SRM装箱资料表
* 描述: 1、装箱资料新增时效验项目、提货地
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_pack_information_before = function ($, event) {
    logger.info("===================开始执行》插入前效验========================")
    var data = event.data.data;
   logger.info(common.toJson(data));
    //新增业务，判断提货地是否存在(详细地址)12/03
    var orgLocation = $.queryService.select("md_location").eq("description",data.source_destination).findAll();
    if(orgLocation.size()==0){
       throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.source_location_name_empty")
    }else{
        event.data.data.source_location_id=orgLocation.get(0).id;
        event.data.data.source_location_name=orgLocation.get(0).name;
    }
    //查询项目是否存在
    var project = $.queryService.select("md_project").eq("project_code",data.project_code).findAll();
    if(project.size()==0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.project_empty")  
    }else{
        event.data.data.project_name=project.get(0).description;//项目说明就是名称
    }
  
}

/**
* 新增SRM装箱资料明细表
* 描述: 1、装箱资料新增时效验物料
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_pack_information_line_before = function ($, event) {
    logger.info("===================开始执行》插入装箱明细前效验========================")
    var data = event.data.data;
    //查询物料是否存在，
    var product = $.queryService.select("md_product").eq("code",data.product_name).count();
    if(product==0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.product_empty")  
    }

}
    
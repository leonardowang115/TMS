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


/**
* srm发货通知-编辑页面修改
* 描述: 根据编辑页面就行修改srm发货通知头上信息。
*      1、生成预配车次之前可以编辑修改, 生成预配之后不允许修改。
*      2、针对调拨业务,无预配信息，托盘发放之前可以调整，发放之后不能调整。
* @param $
* @auth hss 20241202
*/
eventHandlers.tm_srm_shipping_advice_query_before = function ($, event) {
    logger.info("===================开始执行》修改发货通知========================")
    var data = event.data.data;
    var row = data.header;
   //查询srm发货通知下托盘是否已经预配载
   var dataList =$.queryService.select("tm_srm_packing").eq("sale_notices_id", row.id).eq("order_type",row.order_type)
                                                                              .eq("business_type",row.business_type).findAll();
  logger.info("1============="+dataList.size())                                  
 dataList.forEach(function(aux){
        if(aux.business_type.indexOf("调拨业务")>=0 && aux.grant_status=="已发放"){
            throw "发货通知存在托盘["+aux.pallet_number+"]已经发放的托盘，无法修改！"
        }
        if(aux.business_type.indexOf("调拨业务")<0 && !common.isNullOrEmptyNew(aux.srm_shipment_id)){
            throw "发货通知存在托盘["+aux.pallet_number+"]已经预配载，请先取消配载！"
        }
    })   
}

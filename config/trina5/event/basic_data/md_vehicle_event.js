/**
* 效验车辆唯一性：承运商+车牌
* @param $
* @auth hss 20241120
*/
eventHandlers.md_vehicle_insert_before = function ($, event) {
    logger.info("===================开始执行》插入前效验========================")
    var data = event.data.data;
    var header=data.header
    logger.info("data==========="+common.toJson(data))
   //查询是否重复
   var driverList = $.queryService.select("md_vehicle_query").eq("code",header.code).eq("party_id",header.party_id).count();
   if(driverList>0){
    var args =[header.code,header.party_name];
   throw $.getProject().getMessageSourceAccessor().getMessage("response.md_vehicle_insert_before.repeat", args, "默认内容");  
   }
}


//修改事件：效验车辆唯一性：承运商+车牌
eventHandlers.md_vehicle_update_before = function ($, event) {
    var data = event.data.data;
    var header=data.header
    //查询是否重复
    var driverList = $.queryService.select("md_vehicle_query").ne("id",header.id)
                                   .eq("code",header.code).eq("party_id",header.party_id).count();
    if(driverList>0){
    var args =[header.code,header.party_name];
    throw $.getProject().getMessageSourceAccessor().getMessage("response.md_vehicle_insert_before.repeat", args, "默认内容");  
}
                                      
}

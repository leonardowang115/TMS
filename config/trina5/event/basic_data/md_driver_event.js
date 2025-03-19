/**
* 效验司机唯一性：手机号+承运商
* @param $
* @auth hss 20241120
*/
eventHandlers.md_driver_insert_before = function ($, event) {
    logger.info("===================开始执行》插入前效验========================")
    var data = event.data.data;
    var header=data.header
    logger.info("data==========="+common.toJson(data))
   //查询是否重复
   var driverList = $.queryService.select("md_driver_query").eq("tel",header.tel).eq("party_id",header.party_id).count();
   if(driverList>0){
    var args =[header.tel,header.party_name];
   throw $.getProject().getMessageSourceAccessor().getMessage("response.md_driver_insert_before.repeat", args, "默认内容");  
   }
}


//修改事件：效验司机唯一性：手机号+承运商
eventHandlers.md_driver_update_before = function ($, event) {
    var data = event.data.data;
    var header=data.header
    //logger.info("update==========="+common.toJson(header))
    //查询是否重复
    var driverList = $.queryService.select("md_driver_query").ne("id",header.id)
                                   .eq("tel",header.tel).eq("party_id",header.party_id).count();
    if(driverList>0){
    var args =[header.tel,header.party_name];
    throw $.getProject().getMessageSourceAccessor().getMessage("response.md_driver_insert_before.repeat", args, "默认内容");  
}
                                      
}

/**
* 运输地址-插入事件
* 描述:md_transportation_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_transportation_insert_before = function ($, event) {
   var header = event.data.header;
       header.srm_status="I";
    //在所有地址信息中，效验运输名称唯一   
   var orgLocation = $.queryService.select("md_location").eq("name",header.name).findAll("id","name");
   if(orgLocation.size()>0){
      var args= [header.name];
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_transportation_insert_before.repeat", args, "默认内容"); 
   }
   if(header.country_code=='CN'){
       //中国的城市和区县必须为下拉框选择
       if(common.isNullOrEmpty(header.city_code) && !common.isNullOrEmpty(header.city)){
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_transportation_insert_before.city_have_to_choose");
       }
       if(common.isNullOrEmpty(header.district_code) && !common.isNullOrEmpty(header.district)){
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_transportation_insert_before.district_have_to_choose");
       }
   }

}


/**
* 运输地址-修改事件
* 描述:md_transportation_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_transportation_update_before = function ($, event) {
   var header = event.data.header;
       header.srm_status="U";

}
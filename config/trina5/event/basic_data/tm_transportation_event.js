/**
* 运输地址-插入事件
* 描述:md_transportation_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_transportation_insert_before = function ($, event) {
   var header = event.data.header;
       header.srm_status="I";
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
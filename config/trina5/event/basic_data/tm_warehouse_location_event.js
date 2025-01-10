/**
* 库位信息-插入事件
* 描述:md_warehouse_location_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_warehouse_location_insert_before = function ($, event) {
    var header = event.data.header;
        header.srm_status="I";
}


/**
* 库位信息-修改事件
* 描述:md_warehouse_location_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_warehouse_location_update_before = function ($, event) {
    var header = event.data.header;
        header.srm_status="U";
}
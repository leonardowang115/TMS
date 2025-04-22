/**
* 库位信息-插入事件
* 描述:md_warehouse_location_query
* @param $
* @auth hss 20250109
*/
eventHandlers.tm_warehouse_location_insert_before = function ($, event) {
    var header = event.data.header;
        header.srm_status="I";
    if(!common.isNullOrEmpty(header)){      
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


/*仓库新增之前校验*/
eventHandlers.tm_md_warehouse_insert_before = function ($, event) {
    var header = event.data.header;
    if(!common.isNullOrEmpty(header)){   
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
}
/*库区新增之前校验*/
eventHandlers.tm_md_warehouse_area_query_insert_before = function ($, event) {
    var header = event.data.header;
    if(!common.isNullOrEmpty(header)){  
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
}
/*交通港新增之前校验*/
eventHandlers.tm_md_port_query_insert_before = function ($, event) {
    var header = event.data.header;
    if(!common.isNullOrEmpty(header)){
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
  
}
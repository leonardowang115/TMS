function logmsg(msg) {
    common.getLogger("**********md_x_lane_insert.js**********").info(msg);
}
//承运商新增之前
eventHandlers.md_x_lane_insert_before = function ($, event) {
    var data = event.data.data;
    logmsg("data的值为"+common.toJson(data))
    if(common.isNullOrEmpty(data.source_geo_hierarchy)){
        data.source_geo_hierarchy='CITY'
    }
    if(data.source_geo_hierarchy=='CITY'){
        data.x_lane_name=data.source_location_city+"_"+data.dest_location_city
    }
}

//时效导入
actions.x_lane_service_timeQueryImport = function( $, namespace, request, response){
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("rows===========" + rows);
    var insert_list=common.arrayList()
    var check_map=common.hashMap()
    rows.forEach(function(row){
        var header = row.header;
        var check_list = common.arrayList();
        if (!check_map[header.source_location_city]) {
            //没有此类数据
            check_map[header.source_location_city] = $.queryService.select("md_location").eq("name",header.source_location_city).findAll();
        }
        check_list = check_map[header.source_location_city];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == header.source_location_city) {
                header.source_location_id=check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的始发城市:'+header.source_location_city
        }

        if (!check_map[header.dest_location_city]) {
            //没有此类数据
            check_map[header.dest_location_city] = $.queryService.select("md_location").eq("name",header.dest_location_city).findAll();
        }
        check_list = check_map[header.dest_location_city];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == header.dest_location_city) {
                header.source_location_id=check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在目的城市:'+header.dest_location_city
        }
        if(common.isNullOrEmpty(header.source_geo_hierarchy)){
            header.source_geo_hierarchy='CITY'
        }
        if(header.source_geo_hierarchy=='CITY'){
            header.x_lane_name=header.source_location_city+"_"+header.dest_location_city
        }
        header.is_active=true
        insert_list.add(header)
    })
    $.queryService.batchInsert("md_x_lane",insert_list);

}
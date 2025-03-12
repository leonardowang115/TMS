function logmsg(msg) {
    common.getLogger("**********md_x_lane_insert.js**********").info(msg);
}
//承运商新增之前
eventHandlers.md_x_lane_insert_before = function ($, event) {
    var data = event.data.data;
    logmsg("data的值为"+common.toJson(data))
    if(data.source_geo_hierarchy=='CITY'){
        data.x_lane_name=data.source_location_city+"_"+data.dest_location_city
    }
}
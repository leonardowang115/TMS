function logmsg(msg) {
	common.getLogger("**********x_lane.js**********").info(msg);
}

//订单确认和运输事件导入方法、pod上传（无图片上传）
actions.x_lane_service_timeQueryImport = function( $, namespace, request, response){
	var actionData = request.body;
	var rows = actionData.selectedRows;
  logmsg("rows===========" + rows);
  var city_province_map = common.hashMap();

  rows.forEach(function(row){
    var header = row.header;
		var x_lane_xid = header.source_city + '_' + header.dest_city;
    var count_sql = "select count(1) as countt from x_lane where x_lane_xid = '"+ x_lane_xid +"'";
    logmsg("count_sql===========" + count_sql);
    var count_select = $.jdbcTemplate.queryForList(count_sql);
    logmsg("count_select===========" + count_select);
    if (count_select[0].countt > 0) {
      var update_sql = "update x_lane set source_zone2 = "+ header.source_zone2 +" where x_lane_xid = '"+ x_lane_xid +"'";
      logmsg("update_sql===========" + update_sql);
      $.jdbcTemplate.update(update_sql);
    }else {
      var insert_sql = "insert into x_lane (x_lane_gid,x_lane_xid,source_city,source_country_code3_gid,source_geo_hierarchy_gid,dest_city,dest_country_code3_gid,dest_geo_hierarchy_gid,source_zone1,source_zone2,source_zone4,domain_name,insert_user,insert_date)values('TRINA."+ x_lane_xid +"','"+ x_lane_xid +"','"+ header.source_city +"','CN','CITY','"+ header.dest_city +"','CN','CITY','时效基础数据','"+ header.source_zone2 +"','1','TRINA','TRINA.EDI',SYSDATE-1/3)";
      logmsg("insert_sql===========" + insert_sql);
      $.jdbcTemplate.update(insert_sql);
    }
  })
}

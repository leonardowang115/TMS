function logmsg(msg){
  common.getLogger("**********srm_interface.js**********").info(msg);
}

tasks.loc_adapter_to_srm_repair = function ($, taskContext, args) {
  logmsg("=========loc_adapter_to_srm_repair开始=========")

  //1、声明adapter协议服务
  var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");

  // 2、查询未发送数据
  var location_sql = "select description as address,is_active,location_xid, ATTRIBUTE5 as location_type,ATTRIBUTE10 as country,city from location where insert_date>= to_date('2021-11-05 05:14:00','yyyy-mm-dd hh24:mi:ss') and insert_date<= to_date('2021-11-05 05:14:24','yyyy-mm-dd hh24:mi:ss')";

  logmsg("=========location_sql==========" + location_sql)
  var location_list = $.queryService.jdbcTemplate.queryForList(location_sql);
  logmsg("=========location_list==========" + location_list)

  for (var i = 0; i < location_list.length; i++) {
    // 3、分批构造接口数据
    var bodyMap = common.hashMap();
    var datas = common.arrayList();
    bodyMap.put("CONTEXT", datas);
    var data = common.hashMap();
  	data.put("LOCATION_DESC", location_list[i].address);
  	data.put("ENABLED_FLAG", location_list[i].is_active);
  	data.put("LOCATION_NAME", location_list[i].location_xid);
  	data.put("LOCATION_TYPE", location_list[i].location_type);
  	data.put("LOCATION_COUNTRY", location_list[i].country);
  	data.put("LOCATION_CITY", location_list[i].city);
  	datas.add(data);

    var content = common.toJson(bodyMap);
    var redata = common.hashMap();
    redata.put("content", content);

    //3、调用adapter服务发送srm接口
    adapterProtocolService.output(null, "loc_adapter_to_srm", redata);
  }


  logmsg("=========loc_adapter_to_srm_repair结束=========")
}

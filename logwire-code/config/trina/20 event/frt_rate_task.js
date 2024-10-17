function logmsg(msg){
  common.getLogger("********basemodel.js********").info(msg)
}


//定时存取更新海南天合对结算公司的加成比例
tasks.frt_rate_task = function ($, taskContext, args) {
  logmsg("==================frt_rate_task==========开始======")
  var erp_data_map = common.hashMap();

  var returnToken = $.getSpringBean("AdapterProtocolService").output(null,"frt_rate_information",erp_data_map);
  logmsg("the frt_rate_information is " + returnToken);
  //1、检查erp视图count和表count是否一致
  var select_erp_frt_rate=JSON.parse(returnToken).data;
  logmsg("是否获取数据" + select_erp_frt_rate.length)
  //var select_erp_frt_rate_sql= "select * from cux3_otm_frt_rate_v@otm_TO_erp";
  //var select_erp_frt_rate = $.queryService.jdbcTemplate.queryForList(select_erp_frt_rate_sql);
  var select_frt_rate_sql= "select * from tri_frt_rate";
  var select_frt_rate = $.queryService.jdbcTemplate.queryForList(select_frt_rate_sql);

  //2、不一致，则更新为最新数据
  if (select_erp_frt_rate.length != select_frt_rate.size()) {
    logmsg("========select_erp_frt_rate.size()========" + select_erp_frt_rate.length)
    logmsg("========select_frt_rate.size()========" + select_frt_rate.size())
    //删除表
    var delete_sql = "delete from tri_frt_rate";
    $.queryService.jdbcTemplate.update(delete_sql);
    //插表
    // var insert_sql = "insert into tri_frt_rate(id,ORG_ID,FRT_RATE,insert_date)(select SEQ_HAINAN_FRT_RATE_ID.NEXTVAL,ORG_ID,FRT_RATE,sysdate-1/3 from cux3_otm_frt_rate_v@otm_TO_erp)";
    //$.queryService.jdbcTemplate.update(insert_sql);
    var interface_log_map = common.hashMap();
    var json_data = common.arrayList();
    var datas = JSON.parse(returnToken).data
    if (JSON.parse(returnToken).bizcode == 10000) {
      datas.forEach(function (data) {
        var insert_map = common.hashMap();
        insert_map.put('org_id', data.orgId);
        insert_map.put('frt_rate', data.frtRate);
        json_data.add(insert_map);
      })
      $.queryService.batchInsert("frt_rate", json_data);
      interface_log_map.put("interface_status", "10");	//接口状态-正常
    } else {
      //调用失败
      interface_log_map.put("error_message", returnToken.msg);	//异常信息
      interface_log_map.put("interface_status", "20");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "frt_rate_information");	//接口代码
    interface_log_map.put("interface_name", "获取加成比例");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", erp_data_map);	//请求报文
    interface_log_map.put("response_data", returnToken);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }


  logmsg("==================frt_rate_task==========结束======")
}
common.frt_rate_information_request = function ($, datas) {
  logmsg("=======组装前的参数为=======" + common.toJson(datas))
  var json_data = common.arrayList();
  datas.forEach(function (data) {
    var e_map = common.hashMap()
    e_map.put('org_id',data.orgId)
    e_map.put('frt_rate',data.frtRate)
    json_data.add(e_map)
  })
  var json = common.toJson(json_data[0])
  logmsg("====json转换=======" + json)
  return json;
}

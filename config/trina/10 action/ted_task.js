var SimpleDateFormat = Java.type("java.text.SimpleDateFormat");
var Date = Java.type("java.util.Date");
var df = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss")
var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
// var date = df.format(new Date())

function logmsg(msg){
  common.getLogger("************ted_task************").info(msg);
}
// 海运段运单结算公司自动更新为TED
tasks.oversea_ted = function($){
  //TED前道境内工厂：
  var ted_before_sql = "select * from tri_basemodel where query_type = 'ted_bofore_check'"
  var ted_before = $.queryService.jdbcTemplate.queryForList(ted_before_sql);
  logmsg("===========ted_before========" + ted_before);
  var ted_before_str = ""
  if (ted_before.size() > 0) {
    for (var i = 0; i < ted_before.length; i++) {
      ted_before_str = ted_before_str=="" ? "" : ted_before_str + "',"
      ted_before_str = ted_before_str + "'" + ted_before[i].des + ""
    }
    ted_before_str = ted_before_str + "'"
  }else {
    throw '请先维护TED前置工厂'
  }
  logmsg("===========ted_before_str========" + ted_before_str);
  // 正式环境使用查询
  logmsg("===========taday========" + new Date(new Date().getTime() - 24*60*60*1000));
  var check_shipments_sql = "select ship.attribute2 from (select ship1.attribute2 from shipment ship1 where ship1.attribute_number4 = 2  and ship1.insert_date > trunc(sysdate) - 7 - 1/3 and ship1.parcel_zone = '海外组件' and ship1.attribute3 in ("+ ted_before_str +")) ship group by ship.attribute2"
  var check_shipments1 = $.queryService.jdbcTemplate.queryForList(check_shipments_sql);
  // // 测试环境使用查询
  // var check_shipments_sql1 = "select ship.attribute2 from (select ship1.attribute2 from shipment ship1 where ship1.attribute_number4 = 2 and ship1.insert_date > sysdate -200 and ship1.insert_date < sysdate -195 and ship1.attribute3 in ("+ ted_before_str +")) ship group by ship.attribute2"
  // var check_shipments1 = $.queryService.jdbcTemplate.queryForList(check_shipments_sql1);
  logmsg("===========check_shipments1========" + check_shipments1);

  // var test_sql = "select * from shipment where shipment_gid = 'TRINA.S20110301311'"
  // // S20110301312
  // var check_shipments1 = $.queryService.jdbcTemplate.queryForList(test_sql);
  // TSW-A11043-2008-XSI-21003
  // var check_shipments1 = common.arrayList();
  // var map = common.hashMap();
  // map.put("attribute2","TSW-A11043-2008-XSI-21003")
  // check_shipments1.add(map)
  // logmsg("===========check_shipments1========" + check_shipments1);

  for (var i = 0; i < check_shipments1.length; i++) {
    var x_ted_flag = ""//ERP返回结果1
    var x_lc_flag = ""//ERP返回结果2
    var x_path_name = ""//ERP返回结果3
    var x_return_status = ""//ERP返回结果4
    var x_msg_data = ""//ERP返回结果5
    logmsg("============check_shipments1[i].attribute2===========" + check_shipments1[i].attribute2);
    var pi_no_list = check_shipments1[i].attribute2.split("-")
    logmsg("============pi_no_list===========" + pi_no_list);
    var pi_no = ""
    for (var k = 0; k < 5; k++) {
      if (k == 0) {
        pi_no = pi_no + pi_no_list[k]
      }else {
        pi_no = pi_no + '-' + pi_no_list[k]
      }
    }
    logmsg("============pi_no===========" + pi_no);


    var erp_json = common.hashMap();
    erp_json.put('pi_no',pi_no);
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'erp_ted',erp_json);
    logmsg("the erp_ted is " + returnToken);
    var json = JSON.parse(returnToken);

    try {
      //cs.execute();  // 执行存储过程!
      // x_ted_flag = cs.getString(2)
      // x_lc_flag = cs.getString(3)
      // x_path_name = cs.getString(4)
      // x_return_status = cs.getString(5)
      // x_msg_data = cs.getString(6)
      x_ted_flag=json.data.xtedFlag;
      x_lc_flag = json.data.xlcFlag;
      x_path_name = json.data.xpathName;
      x_return_status =json.data.xreturnStatus;
      x_msg_data = json.data.xmsgData;

      logmsg("==========x_ted_flag===========" + x_ted_flag)
      logmsg("==========x_lc_flag===========" + x_lc_flag)
      logmsg("==========x_path_name===========" + x_path_name)
      logmsg("==========x_return_status===========" + x_return_status)
      logmsg("==========x_msg_data===========" + x_msg_data)
      logmsg("返回结果--result------>")
      if (x_ted_flag == 'Y') {
        //符合条件，则更新对应运单的第二段运单的成本中心
        var update_shipments_sql = "select ship.shipment_gid,ship.t_actual_cost_currency_gid,ship.attribute3,ship.attribute2,ship.attribute17 from shipment ship where ship.attribute2 = '"+ check_shipments1[i].attribute2 +"' and ship.attribute_number4 = 3 and ship.parcel_zone = '海外组件' and ship.t_actual_cost_currency_gid = 'USD' AND not exists(select 1 from TRI_oversea_ted_log a where a.shipment_gid = ship.shipment_gid)";
        logmsg("===========update_shipments_sql========" + update_shipments_sql);
        var update_shipments = $.queryService.jdbcTemplate.queryForList(update_shipments_sql);
        logmsg("===========update_shipments========" + update_shipments);
        for (var j = 0; j < update_shipments.length; j++) {
          var update_sql = "update shipment set attribute3_before = attribute3, attribute3='TED' where shipment_gid = '"+ update_shipments[j].shipment_gid +"'";
          var oversea_ted_log = common.hashMap();
          oversea_ted_log.put("shipment_gid",update_shipments[j].shipment_gid);
          oversea_ted_log.put("t_actual_cost_currency_gid1",update_shipments[j].t_actual_cost_currency_gid);
          oversea_ted_log.put("attribute31",update_shipments[j].attribute3);
          oversea_ted_log.put("attribute311",'TED');
          if (update_shipments[j].attribute17 == 'NA') {
            oversea_ted_log.put("attribute311",'TUS');
            update_sql = "update shipment set attribute3_before = attribute3, attribute3='TUS' where shipment_gid = '"+ update_shipments[j].shipment_gid +"'";
          }
          oversea_ted_log.put("attribute21",update_shipments[j].attribute2);
          oversea_ted_log.put("x_ted_flag",x_ted_flag);
          oversea_ted_log.put("x_lc_flag",x_lc_flag);
          oversea_ted_log.put("x_path_name",x_path_name);
          oversea_ted_log.put("x_return_status",x_return_status);
          oversea_ted_log.put("x_msg_data",common.isNullOrEmpty(x_msg_data)?null:x_msg_data);
          logmsg("===========oversea_ted_log========" + oversea_ted_log);
          logmsg("===========update_sql========" + update_sql);
          $.queryService.insert("oversea_ted_log",oversea_ted_log)
          $.queryService.jdbcTemplate.update(update_sql);
        }
      }
    } catch(e) {
      logmsg("接口调用失败!"+e);
    }
  }

  //   $.queryService.jdbcTemplate.execute(
  //     // new CallableStatementCreator({
  //     //   createCallableStatement: function(con) {
  //     //     try {
  //     //       var cs = con.prepareCall('{call cux3_otm_po_order_pkg.check_pi@OTM_TO_ERP(?, ?, ?, ?, ?, ?)}')
  //     //       // cs.setString(1, check_shipments1[i].attribute2)
  //     //       cs.setString(1, pi_no)
  //     //       cs.registerOutParameter(2, java.sql.Types.VARCHAR)
  //     //       cs.registerOutParameter(3, java.sql.Types.VARCHAR)
  //     //       cs.registerOutParameter(4, java.sql.Types.VARCHAR)
  //     //       cs.registerOutParameter(5, java.sql.Types.VARCHAR)
  //     //       cs.registerOutParameter(6, java.sql.Types.VARCHAR)
  //     //       return cs
  //     //     } catch(e) {
  //     //       logmsg("调用存储过程check_pi异常" + e);
  //     //     }
  //     //   }
  //     // }),
  //     new CallableStatementCallback({
  //       doInCallableStatement: function(cs) {
  //         try {
  //           //cs.execute();  // 执行存储过程!
  //           x_ted_flag=json.xtedFlag;
  //           x_lc_flag = json.xlcFlag;
  //           x_path_name = json.xpathName;
  //           x_return_status =json.xreturnStatus;
  //           x_msg_data = json.xmsgData;
  //           // x_ted_flag = cs.getString(2)
  //           // x_lc_flag = cs.getString(3)
  //           // x_path_name = cs.getString(4)
  //           // x_return_status = cs.getString(5)
  //           // x_msg_data = cs.getString(6)
  //           logmsg("==========x_ted_flag===========" + x_ted_flag)
  //           logmsg("==========x_lc_flag===========" + x_lc_flag)
  //           logmsg("==========x_path_name===========" + x_path_name)
  //           logmsg("==========x_return_status===========" + x_return_status)
  //           logmsg("==========x_msg_data===========" + x_msg_data)
  //           logmsg("执行存储过程返回结果--result------>")
  //           if (x_ted_flag == 'Y') {
  //             //符合条件，则更新对应运单的第二段运单的成本中心
  //             var update_shipments_sql = "select ship.shipment_gid,ship.t_actual_cost_currency_gid,ship.attribute3,ship.attribute2 from shipment ship where ship.attribute2 = '"+ check_shipments1[i].attribute2 +"' and ship.attribute_number4 = 3 and ship.parcel_zone = '海外组件' and ship.t_actual_cost_currency_gid = 'USD' AND not exists(select 1 from TRI_oversea_ted_log a where a.shipment_gid = ship.shipment_gid)";
  //             logmsg("===========update_shipments_sql========" + update_shipments_sql);
  //             var update_shipments = $.queryService.jdbcTemplate.queryForList(update_shipments_sql);
  //             logmsg("===========update_shipments========" + update_shipments);
  //             for (var j = 0; j < update_shipments.length; j++) {
  //               var oversea_ted_log = common.hashMap();
  //               oversea_ted_log.put("shipment_gid",update_shipments[j].shipment_gid);
  //               oversea_ted_log.put("t_actual_cost_currency_gid1",update_shipments[j].t_actual_cost_currency_gid);
  //               oversea_ted_log.put("attribute31",update_shipments[j].attribute3);
  //               oversea_ted_log.put("attribute311",'TED');
  //               oversea_ted_log.put("attribute21",update_shipments[j].attribute2);
  //               oversea_ted_log.put("x_ted_flag",x_ted_flag);
  //               oversea_ted_log.put("x_lc_flag",x_lc_flag);
  //               oversea_ted_log.put("x_path_name",x_path_name);
  //               oversea_ted_log.put("x_return_status",x_return_status);
  //               oversea_ted_log.put("x_msg_data",x_msg_data);
  //               logmsg("===========oversea_ted_log========" + oversea_ted_log);
  //               $.queryService.insert("oversea_ted_log",oversea_ted_log)
  //               var update_sql = "update shipment set attribute3_before = attribute3, attribute3='TED' where shipment_gid = '"+ update_shipments[j].shipment_gid +"'";
  //               $.queryService.jdbcTemplate.update(update_sql);
  //             }
  //           }
  //         } catch(e) {
  //           logmsg("接口调用失败!"+e);
  //         } finally {
  //           if (cs != null) cs.close();
  //         }
  //       }
  //     })
  //   )
  // }
}
common.erp_ted_request = function ($, datas) {
  logmsg("=======组装前的参数为=======" + common.toJson(datas))
  var json_data = common.arrayList();
  datas.forEach(function (data) {
    var erp_map = common.hashMap()
    erp_map.put('pomPi',data.pi_no)
    json_data.add(erp_map)
  })
  var json = common.toJson(json_data[0])
  logmsg("====json转换=======" + json)
  return json;
}
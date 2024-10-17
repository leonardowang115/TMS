// 测试
actions.chosenBuyRate = function ($, namespace, request, response) {


  var queryName = namespace;
  var actionData = request.body
  var query = $.query(queryName);
  var queryService = $.queryService
  var rows = actionData.selectedRows
  common.getLogger("***********chosenBuyRate************").info("=============rows===========" + rows);
  var aux = actionData.aux
  common.getLogger("***********chosenBuyRate************").info("=============aux===========" + aux);
  var or_gid = aux.or_gid
  // var header = actionData.aux.header
  var id = rows[0].rate_geo_gid
  var row = rows[0]
  common.getLogger("***********chosenBuyRate************").info("=============row===========" + row);

  // print('----------------------------------------------------------------?')
  // print('--------request.body-----------------------------------------------??')
  // print (request.body)
  // print('----------------------------------------------------------------??')
  // print('-----selectedRows--------------------------------')
  // print (rows)
  // print('-----------------row------------------------------------------??')
  // print(row)
  // print('----------rate_geo_id--------------------------------------------------??')
  // print (id)
  // print('--------------row.order_release_gid--------------------------------------------------??')
  // print (row.order_release_gid)
  // print('--------------aux--------------------------------------------------??')
  // print (aux)
  // print('--------------aux.or_gid--------------------------------------------------??')
  // print (or_gid)
  // print('--------------row.order_release_gid--------------------------------------------------??')
  // print (row.order_release_gid)
  // print('----------------------------------------------------------------------??')
  // throw '123213'
  // print('----------aux.order_release_gid--------------------------------------------------??')
  // print (aux.order_release_gid)

  var order_release = $.queryService.select("order_releaseQuery")    //构建空query
    // .eq('order_release_gid',row.order_release_gid)
    .eq('order_release_gid', or_gid)
    .find()
  print('--------or_release--------------------------------------------------------?')
  print(order_release)
  // print('--------or_release--------------------------------------------------------?')



  if (_isNullOrEmpty(row.order_release_gid)) {
    //替换逻辑， 重新匹配手选合同是否合规       throw '无法匹配订单，请使用"自动筛选有效合同"'   // 如果不需要判断是否自动晒徐艳合同， 则注释该句
    print("******************************************")
    print(row.x_lane_gid__source_city != order_release.source_location_gid__city)
    print(row.x_lane_gid__dest_city != order_release.dest_location_gid__city)
    print(row.effective_date.isAfter(order_release.early_pickup_date))
    print(row.expiration_date.isBefore(order_release.early_pickup_date))
    print('row.x_lane_gid__source_city  =    ' + row.x_lane_gid__source_city)
    print('row.x_lane_gid__dest_city  =    ' + row.x_lane_gid__dest_city)
    print('order_release.source_location_gid__city  =    ' + order_release.source_location_gid__city)
    print('order_release.dest_location_gid__city  =    ' + order_release.dest_location_gid__city)
    print('or_gid   ==' + or_gid)
    print("******************************************")

    switch (row.attribute20) {
      case '国内大表格城市-城市':

        if (row.x_lane_gid__source_city != order_release.source_location_gid__city ||
          row.x_lane_gid__dest_city != order_release.dest_location_gid__city ||
          row.effective_date.isAfter(order_release.early_pickup_date) ||
          row.expiration_date.isBefore(order_release.early_pickup_date)) {
          throw '手选费率无法和订单匹配，请重新选择'
        }
        break;
      case '国内大表格点-点': case '国内招标': case '国内询价':
        // case '国内大表格点-点': case '国内招标':  case '国内询价':
        if (row.x_lane_gid__source_location_gid != order_release.source_location_gid ||
          row.x_lane_gid__dest_location_gid != order_release.dest_location_gid ||
          row.effective_date.isAfter(order_release.early_pickup_date) ||
          row.expiration_date.isBefore(order_release.early_pickup_date)) {
          throw '手选费率无法和订单匹配，请重新选择'
        }
        break;
      case '海外海运询价': case '海外海运约价': case '海外海运操作费': case '海外海运招标': case '海外直达':
        if (row.x_lane_gid__source_location_gid != order_release.port_of_load_location_gid ||
          row.x_lane_gid__dest_location_gid != order_release.port_of_dis_location_gid ||
          row.effective_date.isAfter(order_release.early_pickup_date) ||
          row.expiration_date.isBefore(order_release.early_pickup_date) ||
          row.attribute19 != order_release.equipment_group_gid.substring(6)) {
          throw '手选费率无法和订单匹配，请重新选择'
        }
        break;
      default:
        throw '费率类型不明，请联系IT服务台';
    }
  }

  var logger = common.getLogger("logwire.action.rate_geo");
  logger.debug("order_release:  " + order_release);
  var orRateColumn  // 合同费率 rate_geo_gid 更新到 order_release的列名
  if (row.attribute20 == '海外海运操作费') {
    var org_tmp = $.queryService.select("rate_geo").eq('rate_geo_gid', order_release.rate_geo_gid).find();
    if (org_tmp && org_tmp.attribute20 == '海外海运约价') {
      orRateColumn = 'sell_rate_geo_gid';
    } else {
      throw '只有先选择海外海运约价才能选择海外海运操作费';
    }
    //先更新ORDER_RELEASE_REFNUM
    // var row = common.hashMap();
    row.put("order_release_gid", or_gid);
    row.put("order_release_refnum_qual_gid", "trina.operation_rate");
    row.put("order_release_refnum_value", id);
    row.put("DOMAIN_NAME", "TRINA");
    var first_check = "select *from ORDER_RELEASE_REFNUM where order_release_refnum_qual_gid='TRINA.OPERATION_RATE' and ORDER_RELEASE_GID='" + or_gid + "'";
    var check_result = $.jdbcTemplate.queryForList(first_check);//先检查ORDER_RELEASE_REFNUM 是否有 TRINA.OPERATION_RATE，存在则更新成新的海运操作费，反之则插入
    var sql_row;
    if (check_result.size() < 1) {
      sql_row = "insert into order_release_refnum (order_release_gid,order_release_refnum_qual_gid,order_release_refnum_value,DOMAIN_NAME) values ('" + or_gid + "','TRINA.OPERATION_RATE','" + id + "','TRINA')";
    } else {
      sql_row = "UPDATE order_release_refnum SET ORDER_RELEASE_REFNUM_VALUE='" + id + "' WHERE order_release_refnum_qual_gid='TRINA.OPERATION_RATE' and ORDER_RELEASE_GID='" + or_gid + "'";
    }
    logger.debug("sql_row:    " + sql_row);
    logger.debug("插入或更新结果：  " + $.jdbcTemplate.update(sql_row));
    //{ $.jdbcTemplate.update("commit"); }


    //把海运操作费导入rate_geo_gid对应的计算费率中
    var org_res = $.queryService.select("rate_geo_cost_group").eq('rate_geo_gid', order_release.rate_geo_gid).find();

    logger.debug(org_res);
    var rate_geo_cost_group_gid = org_res.rate_geo_cost_group_gid;
    var sql = "select *from rate_geo_cost where RATE_GEO_COST_GROUP_GID='" + rate_geo_cost_group_gid + "' and (low_value1='" + id + "' OR low_value2='" + id + "' OR low_value3='" + id + "' OR low_value4='" + id + "' )";
    logger.debug("sql:    " + sql);
    var result = $.jdbcTemplate.queryForList(sql);//查询rate_geo_cost 是否存在这条海运操作费，存在则不操作，反之则插入
    logger.debug("查询结果：  " + result);

    // if (result.size() >0 ) {
    //   var tmp_geo_cost_seq=result[0].rate_geo_cost_seq;
    //   var tmp_group_gid=result[0].rate_geo_cost_group_gid;

    //   logger.debug("rate_geo_cost_seq: "+tmp_geo_cost_seq+"    rate_geo_cost_group_gid:  "+tmp_group_gid);
    //  //$.queryService.deleteModel("rate_geo_cost", result[0]);

    //   var sql_del="delete from rate_geo_cost where rate_geo_cost_seq ="+tmp_geo_cost_seq+" and rate_geo_cost_group_gid= '"+tmp_group_gid+"'";
    //   logger.debug(sql_del);
    //   $.jdbcTemplate.update(sql_del)
    // }

    if (result.size() < 1) {

      var now_res = $.queryService.select("rate_geo_cost_group").eq('rate_geo_gid', id).find();
      logger.debug(now_res.rate_geo_cost_group_gid)
      logger.debug(now_res);

      var row_czf = $.queryService.select("rate_geo_cost").eq('rate_geo_cost_group_gid', now_res.rate_geo_cost_group_gid).find();
      logger.debug('--------or_row_czf--------------------------------------------------------?');
      logger.debug(row_czf);
      row_czf.put("rate_geo_cost_group_gid", rate_geo_cost_group_gid);

      var sql_seq = "SELECT  RATE_GEO_COST_SEQUENCE.NEXTVAL seq FROM dual";
      var seq = $.jdbcTemplate.queryForMap(sql_seq).seq;
      logger.debug("seq:    " + seq);

      row_czf.put("rate_geo_cost_seq",seq);

     // row_czf.remove("rate_geo_cost_seq");
      row_czf.remove("insert_user");
      row_czf.remove("insert_date");

      // delete row_czf.rate_geo_cost_seq;
      // delete row_czf.insert_user;
      // delete row_czf.insert_date;

      var begin_num;
      if (row_czf.left_operand1 == null) { begin_num = 1; }
      else if (row_czf.left_operand2 == null) { begin_num = 2; }
      else if (row_czf.left_operand3 == null) { begin_num = 3; }
      else { throw "条件超过两个，无法选定操作费" };
      if (begin_num > 1) {
        var tmp_num1 = begin_num - 1;
        eval("row_czf.and_or" + tmp_num1 + "= 'A'");
      }
      eval("row_czf.oper" + begin_num + "_gid" + " = 'EQ'");
      eval("row_czf.left_operand" + begin_num + "= 'SHIPMENT.ORDERS.ORREFNUMS.REFNUM_QUAL'");
      eval("row_czf.low_value" + begin_num + "= 'TRINA.OPERATION_RATE'");

      begin_num++;
      var tmp_num2 = begin_num - 1;
      eval("row_czf.and_or" + tmp_num2 + "= 'A'");
      eval("row_czf.oper" + begin_num + "_gid" + " = 'EQ'");
      eval("row_czf.left_operand" + begin_num + "= 'SHIPMENT.ORDERS.ORREFNUMS.REFNUM_VALUE'");
      eval("row_czf.low_value" + begin_num + "= '" + id + "'");
      logger.debug('--------after_row_czf--------------------------------------------------------?');
      logger.debug(row_czf);
      $.queryService.insert("rate_geo_cost", row_czf);
    }
  }
  else if (row.attribute20 == '海外海运询价' || row.attribute20 == '海外海运招标' || row.attribute20 == '海外直达') {
    order_release.sell_rate_geo_gid == null ? null : null;
    orRateColumn = 'rate_geo_gid';
  }

  else if (row.attribute20 == '海外国内陆运标准费率') {
    orRateColumn = 'attribute20'
  } else {
    orRateColumn = 'rate_geo_gid'
  }
  var logger = common.getLogger("orRateColumn：" + orRateColumn);

  //更新合同费率
  if (!(_isNullOrEmpty(orRateColumn))) {
    order_release.put(orRateColumn, id)
    if (orRateColumn == 'sell_rate_geo_gid') {
      if (!queryService.update("order_release", order_release, orRateColumn)) {
        throw '数据不存在或已修改，请刷新后重试';
      }
    } else {
      if (!queryService.update("order_release", order_release, orRateColumn, 'sell_rate_geo_gid')) {
        throw '数据不存在或已修改，请刷新后重试';
      }
    }
  }

  //如果更新费率为主运费合同， 则同时更新订单承运商

  // if (row.attribute20 != '海外海运约价'){
  if (orRateColumn == 'rate_geo_gid' || orRateColumn == 'sell_rate_geo_gid') {
    common.getLogger("***********chosenBuyRate************").info("=============row1===========" + row);
    common.getLogger("***********chosenBuyRate************").info("=============row.rate_offering_gid__servprov_gid===========" + row.rate_offering_gid__servprov_gid);
    common.getLogger("***********chosenBuyRate************").info("=============row.rate_offering_gid__servprov_gid===========" + row.rate_offering_gid__servprov_gid);
    order_release.put('servprov_gid', row.rate_offering_gid__servprov_gid)
    order_release.put('sell_servprov_gid', row.rate_offering_gid__servprov_gid)
    // throw  (row.rate_offering_gid__servprov_gid)
    if (!queryService.update("order_release", order_release, 'servprov_gid', 'sell_servprov_gid')) {
      throw '数据不存在或已修改，请刷新后重试';
    }
  }
  // }
  //更新起运港

  if (order_release.equipment_group_gid == 'TRINA.AIR' || order_release.equipment_group_gid == 'TRINA.LCL') {
    order_release.put('port_of_load_location_gid', row.x_lane_gid__source_location_gid)
    order_release.put('plan_from_location_gid', row.x_lane_gid__source_location_gid)


    queryService.update("order_release", order_release, 'port_of_load_location_gid', 'plan_from_location_gid')
  }

  common.getLogger("***********chosenBuyRate************").info("=============row2===========" + row);
  common.getLogger("***********chosenBuyRate************").info("=============row.rate_geo_xid===========" + row.rate_geo_xid);
  var responseMessage = "【" + row.rate_geo_xid + "】 " + "费率已选中！"
  response.message = responseMessage

}
actions.chosenBuyRate.namespace = '*'
actions.chosenBuyRate.action = 'chosenBuyRate'



// 国内大表格-城市到城市

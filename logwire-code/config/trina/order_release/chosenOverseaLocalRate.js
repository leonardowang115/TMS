/**
 * 海外业务国内陆运费用选择
 * @param {*} $
 * @param {*} namespace
 * @param {*} request
 * @param {*} response
 */
actions.chosenOverseaLocalRate = function ($, namespace, request, response) {

  var queryName = namespace;
  var actionData = request.body
  var query = $.query(queryName);
  var queryService = $.queryService
  var rows = actionData.selectedRows
  var aux = actionData.aux
  var or_gid = aux.or_gid
  // var header = actionData.aux.header
  var id = rows[0].rate_geo_gid
  var row = rows[0]

  var order_release = $.queryService.select("order_releaseQuery")    //构建空query
    // .eq('order_release_gid',row.order_release_gid)
    .eq('order_release_gid', or_gid)
    .find()

  if (_isNullOrEmpty(row.order_release_gid)) {
    //替换逻辑， 重新匹配手选合同是否合规       throw '无法匹配订单，请使用"自动筛选有效合同"'   // 如果不需要判断是否自动晒徐艳合同， 则注释该句

    switch (row.attribute20) {
      case '海外国内陆运标准费率':

        if (row.x_lane_gid__source_city != order_release.source_location_gid__city ||
          row.x_lane_gid__source_location_gid != order_release.source_location_gid ||
          row.x_lane_gid__dest_location_gid != order_release.port_of_load_location_gid ||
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
  // 2021-06-24 gaoyang 查询条件去除'海外国内陆运标准费率'条件
  // if (row.attribute20 == '海外国内陆运标准费率') {
  if (aux.rgOverseaLocalQuote_flag == '海外陆运') {
    //海外国内陆运标准费率
    // var row = common.hashMap();
    row.put("order_release_gid", or_gid);
    row.put("order_release_refnum_qual_gid", "trina.operation_rate");
    row.put("order_release_refnum_value", id);
    row.put("DOMAIN_NAME", "TRINA");
    // 查询下是否存在参考号OVERSEA_CNLOCAL_RATE是否存在
    var first_check = "select *from ORDER_RELEASE_REFNUM where order_release_refnum_qual_gid='TRINA.OVERSEA_CNLOCAL_RATE' and ORDER_RELEASE_GID='" + or_gid + "'";
    var check_result = $.jdbcTemplate.queryForList(first_check);//先检查ORDER_RELEASE_REFNUM 是否有 TRINA.OVERSEA_CNLOCAL_RATE，存在则更新成新的海运操作费，反之则插入
    var sql_row;
    if (check_result.size() < 1) {
      sql_row = "insert into order_release_refnum (order_release_gid,order_release_refnum_qual_gid,order_release_refnum_value,DOMAIN_NAME) values ('" + or_gid + "','TRINA.OVERSEA_CNLOCAL_RATE','" + id + "','TRINA')";
    } else {
      sql_row = "UPDATE order_release_refnum SET ORDER_RELEASE_REFNUM_VALUE='" + id + "' WHERE order_release_refnum_qual_gid='TRINA.OVERSEA_CNLOCAL_RATEOVERSEA_CNLOCAL_RATE' and ORDER_RELEASE_GID='" + or_gid + "'";
    }
    logger.debug("sql_row:    " + sql_row);
    logger.debug("插入或更新结果：  " + $.jdbcTemplate.update(sql_row));
  }

  var logger = common.getLogger("orRateColumn：" + orRateColumn);

  if (order_release.equipment_group_gid == 'TRINA.AIR' || order_release.equipment_group_gid == 'TRINA.LCL') {
    order_release.put('port_of_load_location_gid', row.x_lane_gid__source_location_gid)
    order_release.put('plan_from_location_gid', row.x_lane_gid__source_location_gid)


    queryService.update("order_release", order_release, 'port_of_load_location_gid', 'plan_from_location_gid')
  }

  var responseMessage = "【" + row.rate_geo_xid + "】 " + "费率已选中！"
  response.message = responseMessage

}
actions.chosenOverseaLocalRate.namespace = '*'
actions.chosenOverseaLocalRate.action = 'chosenOverseaLocalRate'

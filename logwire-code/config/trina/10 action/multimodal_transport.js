function logmsg(msg) {
  common.getLogger("**********multimodal_transport**********").info(msg);
}

actions.batchChangeMultimodal = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  logmsg("aux==========" + aux);
  if (!aux.multimodal_transport_new) {
    throw '请选择多式联运'
  }

  if (rows.size() > 0) {
    // 1、循环勾选数据，校验是否有已生成运单的订单
    var order_release_gid_str = ''
    for (var i = 0; i < rows.length; i++) {
      if (i == 0) {
        order_release_gid_str = rows[i].order_release_gid
      }else {
        order_release_gid_str = order_release_gid_str + "','" + rows[i].order_release_gid;
      }
    }
    var sql = "select substr(regexp_replace(listagg(glog_util.remove_domain(om.order_release_gid),'/') within group (order by om.order_release_gid), '([^/]+)(/\\1)+', '\\1'),1,100) order_release_xid_str from shipment ship join order_movement om on om.shipment_gid = ship.shipment_gid where om.order_release_gid in ('"+ order_release_gid_str +"')";
    logmsg("sql==========" + sql);
    var list = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("list==========" + list);
    if (list.size() > 0) {
      var order_release_xid_str = list[0].order_release_xid_str;
      if (order_release_xid_str != null && order_release_xid_str != '' && order_release_xid_str != undefined) {
        throw '不能修改已计划的订单：['+ order_release_xid_str +']'
      }else {
        // 2、更新
        var update_sql = "update order_release set multimodal_transport = '"+ aux.multimodal_transport_new +"' where order_release_gid in ('"+ order_release_gid_str +"')";
        logmsg("update_sql==========" + update_sql);
        $.queryService.jdbcTemplate.update(update_sql);

        response.code = 'none';
        response.message = '修改成功';
      }
    }
  }else {
    throw '请勾选数据';
  }
}

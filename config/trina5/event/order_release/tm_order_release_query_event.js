function logmsg(msg) {
    common.getLogger("**********tm_order_release_query_event.js**********").info(msg);
}

//承运商新增之前
eventHandlers.tmOrderReleaseQueryDeleteBefore = function ($, event) {
  var data = event.data.data;
  var header = data.header; //订单头
  var line = data.line; //订单头
  logmsg("header==============" + header);
  logmsg("line==============" + line);

  var order_base_id = header.order_base_id;
  if (!common.isNullOrEmpty(order_base_id)) {
    //有对应基础订单，进行基础订单发放数量回退处理
    //1、查询运输订单对应订单明细信息
    var deleteLineDataSql = "SELECT order_base_line_id,SUM(qty) AS qty,SUM(pallets) AS pallets FROM TRI_TM_ORDER_RELEASE_LINE WHERE order_release_id = '"+ header.id +"' GROUP BY order_base_line_id";
    logmsg("deleteLineDataSql==============" + deleteLineDataSql);
    var deleteLineDataList = $.queryService.jdbcTemplate.queryForList(deleteLineDataSql);
    logmsg("deleteLineDataList==============" + deleteLineDataList);

    for (var i = 0; i < deleteLineDataList.length; i++) {
      var oblId = deleteLineDataList[i].order_base_line_id;
      if (!common.isNullOrEmpty(oblId)) {
        //2、根据基础订单明细ID，获取所有运输订单明细的汇总情况
        var allLineDataSql = "SELECT nvl(SUM(orl.qty),0) as orl_qty, nvl(sum(orl.pallets),0) as orl_pallets FROM TRI_TM_ORDER_RELEASE_LINE orl WHERE order_base_line_id = '"+ oblId +"'";
        logmsg("allLineDataSql==============" + allLineDataSql);
        var allLineDataList = $.queryService.jdbcTemplate.queryForList(allLineDataSql);
        logmsg("allLineDataList==============" + allLineDataList);

        //3、更新基础订单明细数据
        var updateSql = "UPDATE TRI_TM_ORDER_BASE_LINE SET "+
                        " unreleased_qty = qty - "+ allLineDataList[0].orl_qty +" + NVL("+ deleteLineDataList[i].qty +",0),"+
                        " released_qty = "+ allLineDataList[0].orl_qty +" - NVL("+ deleteLineDataList[i].qty +",0),"+
                        " unreleased_pallets = pallets - "+ allLineDataList[0].orl_pallets +" +  NVL("+ deleteLineDataList[i].pallets +",0),"+
                        " released_pallets = "+ allLineDataList[0].orl_pallets +" -  NVL("+ deleteLineDataList[i].pallets +",0)"+
                        " WHERE ID = '"+ oblId +"'"
        logmsg("updateSql==============" + updateSql);
        $.queryService.jdbcTemplate.update(updateSql);
      }
    }

    //4、回滚基础订单
    var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ order_base_id +"'";
    logmsg("======select_obl_sql======" + select_obl_sql);
    var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
    logmsg("======select_obl_list======" + select_obl_list);
    if (select_obl_list.size() <= 0) {
      throw '出错，请联系管理员处理'
    }else {
      // logmsg("======select_obl_list[0].released_sum======" + select_obl_list[0].released_sum);
      // logmsg("======select_obl_list[0].qty_sum======" + select_obl_list[0].qty_sum);
      // logmsg("======ssss======" + (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()));
      if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
        // 全部发放
        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
      }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
        // 未发放
        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","release_cancel").update();
      }else {
        // 部分发放
        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
      }
    }
  }
}

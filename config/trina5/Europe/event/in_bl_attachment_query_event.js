function logmsg(msg) {
    common.getLogger("in_bl_attachment_query_event.js").info(msg);
}

// 订单删除事件处理方法
eventHandlers.in_bl_attachment_query_update_after = function ($, event) {
  var header = event.data.data.header;
  var bl_no = header.bl_no;
  // logmsg("============bl_no===========" + bl_no);
  if (bl_no) {
    //根据bl_no获取对应欧洲订单
    var inOrderSql = "select head.order_no,head.status from tri_in_order head left join tri_in_order_line line on line.order_no = head.order_no where line.bl_no = '"+ bl_no +"' group by head.order_no,head.status";
    logmsg("============inOrderSql===========" + inOrderSql);
    var inOrderData = $.queryService.jdbcTemplate.queryForList(inOrderSql);
    // logmsg("============inOrderData===========" + inOrderData);
    for (var i = 0; i < inOrderData.length; i++) {
      if (inOrderData[i].status != 'New') {
        var order = $.queryService.select("in_order").eq("order_no", inOrderData[i].order_no).find();
        if (order) {
          // logmsg("============order.order_no===========" + order.order_no);
          var resultMap = common.in_order_release_common($, order, null);
          common.send_release_email_to_carrier($, order);
        }
      }
    }
  }
}

function logmsg(msg) {
    common.getLogger("in_bl_attachment_query_event.js").info(msg);
}
var ResponseData = Java.type("logwire.web.service.ResponseData");// 引用java的ResponseData类，创建响应【ResponseData】实例使用

// 订单删除事件处理方法
eventHandlers.in_bl_attachment_query_update_after = function ($, event) {
  var data = event.data.data;
  var bl_no = data.bl_no;
  var response = new ResponseData();
  if (!bl_no) {
    //根据bl_no获取对应欧洲订单
    var inOrderSql = "select head.order_no,head.status from tri_in_order head left join tri_in_order_line line where line.bl_no = '"+ bl_no +"' group by head.order_no,head.status";
    logmsg("============inOrderSql===========" + inOrderSql);
    var inOrderData = $.queryService.jdbcTemplate.queryForList(inOrderSql);
    logmsg("============inOrderSql===========" + inOrderSql);
    for (var i = 0; i < inOrderData.length; i++) {
      if (inOrderData[i].status != 'New') {
        var order = $.queryService.select("in_order").eq("order_no", inOrderData[i].order_no).find();
        if (order) {
          var resultMap = common.in_order_release_common($, order, response);
        }
      }
    }
  }
}

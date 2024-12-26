// 订单删除事件处理方法
eventHandlers.in_order_delete = function ($, event) {
    var data = event.data.data;
    var line_row;
    if (data.header != null) {
        line_row = data.header;
    }
    else {
        line_row = data;
    }
    if (line_row.data_source == "TMS") {
        // 删除订单时清空国内运单的欧洲订单号
        $.queryService.createUpdate("tm_shipment").set("in_order_no", null).set("eu_stock_type", "A").set("eu_order_stock", "A").set("eu_order_process", "NEW").eq("in_order_no", line_row.order_no).update();// 更新数据   
    } else if (line_row.data_source == "WMS") {
        $.queryService.createUpdate("eu_rma_order").set("in_order_no", null).set("is_push", "0").eq("release_order", line_row.rma_sn_id).update();// 更新数据   
    }
}
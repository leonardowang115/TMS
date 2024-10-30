// 推送运单
actions.in_shipment_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        var lines = $.queryService.select("in_shipment_line").eq("shipment_id", row.id).findAll(); // 查询数据
        row.lines = lines;
    });
    common.getLogger("***日志示例***").info("rows:" + common.toJson(rows));
    response.code = 'refresh';
    response.message = '操作完成';
}



// 接收运单数据
actions.in_shipment_interface_import = function ($, namespace, request, response) {
    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowNew = row;
        rowNew.data_source = "interface test";
        rowNew.last_update_date = $.now();
        rowNew.customer_id = row.customer_name;
        rowNew.agent_sys_status = "0";

        $.queryService.insert("in_shipment", rowNew);
        // var lines = common.arrayList();
        row.lines.forEach(function (line) {
            var rowLineNew = line;
            rowLineNew.shipment_id = rowNew.id;
            rowLineNew.shipment_no = rowNew.shipment_no;
            rowLineNew.last_update_date = $.now();
            rowLineNew.data_source = "interface test";
            // 订单信息查询和赋值
            var orderLineRow = $.queryService.select("in_order_line_query").eq("order_line_no", line.order_line_no).find(); // 查询数据
            if (orderLineRow) {
                rowLineNew.order_id = orderLineRow.order_id;
                rowLineNew.order_no = orderLineRow.order__order_no;
                rowLineNew.order_line_id = orderLineRow.id;
                // rowLineNew.qty = orderLineRow.qty;
                rowLineNew.releases_batch = orderLineRow.releases_batch;
                rowLineNew.lot_no = orderLineRow.lot_no;
                rowLineNew.so_no = orderLineRow.so_no;
                rowLineNew.so_line_no = orderLineRow.so_line_no;
                rowLineNew.product_id = orderLineRow.product_id;
                rowLineNew.product = orderLineRow.product;
                rowLineNew.product_category1 = orderLineRow.product_category1;
                rowLineNew.product_category2 = orderLineRow.product_category2;
                rowLineNew.product_category3 = orderLineRow.product_category3;
                rowLineNew.power = orderLineRow.power;
                rowLineNew.pallets = orderLineRow.pallets;
                rowLineNew.qty_per_pallet = orderLineRow.qty_per_pallet;
                rowLineNew.line_mw = orderLineRow.line_mw;
                rowLineNew.weight = orderLineRow.weight;
                rowLineNew.volumn = orderLineRow.volumn;
                // rowLineNew.pod_file_url = orderLineRow.pod_file_url;
                // rowLineNew.pod_file = orderLineRow.pod_file;
                // rowLineNew.sign_qty = orderLineRow.sign_qty;
            }
            else {
                response.code = '400';
                response.message = "推送失败，订单行号" + line.in_order_line_no + "不存在。";
                return;
            }
            $.queryService.insert("in_shipment_line", rowLineNew);
        });

        // 计算总计
    });
    response.code = '200';
    response.message = '推送成功';
}

// 运单事件更新
actions.in_shipment_status_update = function ($, namespace, request, response) {
    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowLineNew = line;
        rowLineNew.order_id = rowNew.id;
        rowLineNew.order_no = rowNew.order_no;
        rowLineNew.last_update_date = $.now();
        $.queryService.insert("in_shipment_status", rowLineNew);
    });
    response.code = '200';
    response.message = '推送成功';
}
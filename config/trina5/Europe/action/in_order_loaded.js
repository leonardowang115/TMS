// 订单一对一运单发放
actions.order_create_1_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;

    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    rows.forEach(function (orderRow) {
        var rowshipmentNew = common.hashMap();
        rowshipmentNew.data_source = "manual";
        rowshipmentNew.last_update_date = $.now();
        rowshipmentNew.execute_bu = orderRow.execute_bu;
        rowshipmentNew.agent_id = orderRow.agent_id;
        rowshipmentNew.agent_name = orderRow.agent_name;
        rowshipmentNew.order_type = orderRow.order_type;
        rowshipmentNew.business_type = orderRow.business_type;
        rowshipmentNew.work_group = orderRow.work_group;
        rowshipmentNew.truck_no = orderRow.truck_no;
        rowshipmentNew.driver_name = orderRow.driver_name;
        rowshipmentNew.driver_phone = orderRow.driver_phone;
        rowshipmentNew.source_location_id = orderRow.source_location_id;
        rowshipmentNew.source_location_name = orderRow.source_location_name;
        rowshipmentNew.sour_stock_code = orderRow.sour_stock_code;
        rowshipmentNew.sour_location_country = orderRow.sour_location_country;
        rowshipmentNew.sour_location_description = orderRow.sour_location_description;
        rowshipmentNew.dest_location_id = orderRow.dest_location_id;
        rowshipmentNew.dest_location_name = orderRow.dest_location_name;
        rowshipmentNew.dest_stock_code = orderRow.dest_stock_code;
        rowshipmentNew.dest_location_country = orderRow.dest_location_country;
        rowshipmentNew.dest_location_postal = orderRow.dest_location_postal;
        rowshipmentNew.dest_location_description = orderRow.dest_location_description;
        rowshipmentNew.dest_location_contact = orderRow.dest_location_contact;
        rowshipmentNew.dest_location_contact_tel = orderRow.dest_location_contact_tel;
        rowshipmentNew.dest_location_contact_email = orderRow.dest_location_contact_email;
        rowshipmentNew.lane_type = aux.lane_type || orderRow.lane_type;
        rowshipmentNew.transport_mode = aux.transport_mode;
        rowshipmentNew.truck_mode = aux.truck_mode;
        switch (rowshipmentNew.lane_type) {
            case "Inbound":
                rowshipmentNew.sour_location_type = "Port";
                rowshipmentNew.dest_location_type = "Warehouse";
                break;
            case "Outbound":
                rowshipmentNew.sour_location_type = "Warehouse";
                rowshipmentNew.dest_location_type = "Customer";
                break;
            case "direct":
                rowshipmentNew.sour_location_type = "Port";
                rowshipmentNew.dest_location_type = "Customer";
                break;
            case "PortSendTransfer":
                rowshipmentNew.sour_location_type = "Port";
                rowshipmentNew.dest_location_type = "Transfer";
                break;
            case "PortSendYard":
                rowshipmentNew.sour_location_type = "Port";
                rowshipmentNew.dest_location_type = "Yard";
                break;
            case "TransferSendTransfer":
                rowshipmentNew.sour_location_type = "Transfer";
                rowshipmentNew.dest_location_type = "Transfer";
                break;
            case "TransferSendYard":
                rowshipmentNew.sour_location_type = "Transfer";
                rowshipmentNew.dest_location_type = "Yard";
                break;
            case "YardSendYard":
                rowshipmentNew.sour_location_type = "Yard";
                rowshipmentNew.dest_location_type = "Yard";
                break;
            case "YardSendTransfer":
                rowshipmentNew.sour_location_type = "Yard";
                rowshipmentNew.dest_location_type = "Transfer";
                break;
            case "TransferSendCustomer":
                rowshipmentNew.sour_location_type = "Transfer";
                rowshipmentNew.dest_location_type = "Customer";
                break;
            case "YardSendCustomer":
                rowshipmentNew.sour_location_type = "";
                rowshipmentNew.dest_location_type = "Customer";
                break;
            default:
                break;
        }

        $.queryService.insert("in_shipment", rowshipmentNew);

        var lines = common.arrayList();
        line_datas = $.queryService.select("in_order_line").eq("order_id", orderRow.id).findAll(); // 查询数据
        line_datas.forEach(function (line) {
            var rowLineNew = common.hashMap();
            rowLineNew.data_source = "manual";//手工录入
            rowLineNew.shipment_id = rowshipmentNew.id;
            rowLineNew.shipment_no = rowshipmentNew.shipment_no;
            rowLineNew.order_id = orderRow.id;
            rowLineNew.order_no = orderRow.order_no;
            rowLineNew.order_line_id = line.id;
            rowLineNew.order_line_no = line.order_line_no;

            rowLineNew.releases_batch = line.releases_batch;
            rowLineNew.lot_no = line.lot_no;
            rowLineNew.so_no = line.so_no;
            rowLineNew.so_line_no = line.so_line_no;
            rowLineNew.product_id = line.product_id;
            rowLineNew.product = line.product;
            rowLineNew.product_category1 = line.product_category1;
            rowLineNew.product_category2 = line.product_category2;
            rowLineNew.product_category3 = line.product_category3;

            rowLineNew.qty = line.qty - (line.loaded_qty || 0);
            rowLineNew.power = line.power;
            rowLineNew.pallets = line.pallets;
            rowLineNew.qty_per_pallet = line.qty_per_pallet;
            rowLineNew.line_mw = rowLineNew.qty * rowLineNew.power / 1000000;
            rowLineNew.weight = line.weight;
            rowLineNew.volumn = line.volumn;
            lines.add(rowLineNew);

        });
        $.queryService.batchInsert("in_shipment_line", lines);//插入运单明细
        common.update_shipment_total($, rowshipmentNew);
        if (rowshipmentNew.lane_type == "Inbound" || rowshipmentNew.lane_type == "Outbound" || rowshipmentNew.dest_location_type == "customer") {
            line_datas.forEach(function (line) {
                $.queryService.createUpdate("in_order_line").set("loaded_qty", line.qty).eq("id", line.id).update();//更新订单行的已配载数量
            });
            $.queryService.createUpdate("in_order").set("status", "loaded").eq("id", orderRow.id).update();//更新订单的状态为已配载
        }
    });



    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}
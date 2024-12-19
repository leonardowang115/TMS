// RMA订单处理相关方法集

var ResponseData = Java.type("logwire.web.service.ResponseData");// 引用java的ResponseData类，创建响应【ResponseData】实例使用



// 引用欧洲RMA订单生成欧洲订单-按钮触发方法
// RMA订单查询页面
actions.rma_order_gen_euorder_action = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        common.rma_order_gen_euorder($, row, response);
    });
    if (response.code != "none") {
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    }
}

// 引用欧洲RMA订单生成欧洲订单-公共方法
/*
参数：$:queryService
row:RMA订单数据（1条，common.hashMap()类型
response:响应
*/
common.rma_order_gen_euorder = function ($, row, response) {
    if (row.cs_code == "TSW") {//cs_code有两种值TSW-欧洲，TUS-美国
        if ((row.is_push || "0") == "1") {
            throw common.messageTransport($, "message.rma_order_gen_euorder.is_push_check", "订单已推送，不能再生成欧洲订单。");
        } else {
            var lineRows = $.queryService.select("eu_rma_order_line").eq("rma_order_id", row.id).findAll(); // 查询RMA订单明细数据
            if (lineRows.size() == 0) {// 无明细报错，不生成欧洲订单
                throw common.messageTransport($, "message.rma_order_gen_euorder.rma_order_line_check", "RMA订单无明细");
            }
            else {
                var rowNew = common.hashMap();
                var orderRows = $.queryService.select("in_order").eq("rma_sn_id", row.release_order).findAll(); // 
                if (orderRows.size() == 0) {
                    // 订单类型=组件，业务类型=销售，渠道=RMA
                    rowNew.data_source = "WMS";
                    rowNew.data_source_no = row.release_order;
                    rowNew.last_update_date = $.now();
                    rowNew.status = "New";
                    rowNew.agent_sys_status = "New";
                    rowNew.lane_type = "Outbound";
                    rowNew.bu = "EUMU";//执行BU默认EUMU
                    rowNew.channel = "RMA";//渠道=RMA
                    rowNew.business_type = "Sales";//业务类型=销售
                    rowNew.order_type = "Module";//订单类型=组件
                    var agent_rows = $.queryService.select("md_party").llike("name", "HIH").like("business_area", "欧洲").findAll(); // 查询欧洲的、名称HIH开头的承运商数据
                    if (agent_rows.size() == 1) {
                        rowNew.agent_id = agent_rows[0].id;
                        rowNew.agent_name = agent_rows[0].name;
                    }
                    else {
                        throw common.messageTransport($, "message.rma_order_gen_euorder.agent_check", "货代【HIH】维护出错。");
                    }
                    // rowNew.customer_id = row.order__customer_id;
                    rowNew.customer_name = row.company;
                    rowNew.rma_sn_id = row.release_order;
                    rowNew.rma_no = row.rma_no;
                    rowNew.rma_dest_contact2 = row.tele_phone2;
                    rowNew.rma_dest_contact3 = row.tele_phone3;
                    rowNew.rma_cs_code = row.cs_code;
                    rowNew.dest_location_contact = row.contact_person;
                    rowNew.dest_location_contact_tel = row.tele_phone1;
                    rowNew.dest_location_contact_email = row.email;
                    rowNew.dest_location_description = row.address;
                    // rowNew.customer_pi_no = row.order__customer_pi_no;
                    // rowNew.inco_term = row.order__inco_term;
                    // rowNew.order_type = row.order__order_type;
                    // rowNew.business_type = row.order__business_type;
                    // rowNew.work_group = row.order__work_group;
                    // rowNew.owner = row.order__owner;
                    // rowNew.channel = row.order__channel;
                    // rowNew.ship_line = row.order__ship_line;
                    // rowNew.ship_name = row.order__ship_name;
                    // rowNew.voyage_number = row.order__voyage_number;
                    // rowNew.container_no = row.order__container_no;
                    // rowNew.seal_no = row.order__seal_no;
                    // rowNew.latest_eta = row.order__latest_eta;
                    // rowNew.original_eta = row.order__original_eta;
                    // rowNew.source_port_name = row.order__source_port_name;
                    // rowNew.sour_location_type = row.order__sour_location_type;
                    // rowNew.source_location_name = row.order__source_location_name;
                    // rowNew.dest_location_type = row.order__dest_location_type;
                    // rowNew.dest_location_name = row.order__dest_location_name;
                    // rowNew.owner_remark = row.order__owner_remark;
                    // rowNew.request_release_date = row.order__request_release_date;
                    // rowNew.agent_import = row.order__agent_import;
                    // rowNew.wms_stock = row.order__wms_stock;
                    // rowNew.release_count = row.order__release_count;
                    $.queryService.insert("in_order", rowNew);
                    $.queryService.createUpdate("eu_rma_order").set("in_order_no", rowNew.order_no).set("is_push", "1").eq("id", row.id).update();// 更新是否推送标志未1（是）数据

                }
                else if (orderRows.size() > 0) {
                    throw common.messageTransport($, "message.rma_order_push_hih.check_order_repeat", "系统已经存在多个订单。");
                }
                lineRows.forEach(function (lineRow) {
                    var lineNew = common.hashMap();
                    lineNew.order_id = rowNew.id;
                    lineNew.order_no = rowNew.order_no;
                    lineNew.last_update_date = $.now();
                    lineNew.product = lineRow.product_type;
                    lineNew.lot_no = lineRow.batch;
                    lineNew.power = lineRow.power;
                    lineNew.qty = lineRow.qty;
                    lineNew.watts = lineRow.amount || (lineNew.power || 0) * (lineNew.qty || 0);
                    lineNew.line_mw = lineNew.watts / 1000000;
                    lineNew.rma_work_order_id = lineRow.work_order_id;
                    lineNew.rma_reservation_no = lineRow.reservation_no;
                    lineNew.rma_stock_type = lineRow.stock_type;
                    lineNew.rma_whseid = lineRow.whse_id;
                    lineNew.rma_currency = lineRow.currency;
                    lineNew.rma_amount = lineRow.amount;
                    // lineNew.releases_batch = row.releases_batch;
                    // lineNew.request_release_date = row.request_release_date;
                    // lineNew.so_no = row.so_no;
                    // lineNew.so_line_no = row.so_line_no;
                    // lineNew.product_id = row.product_id;
                    // lineNew.product_category1 = row.product_category1;
                    // lineNew.product_category2 = row.product_category2;
                    // lineNew.product_category3 = row.product_category3;
                    // lineNew.pallets = row.pallets;
                    // lineNew.qty_per_pallet = row.qty_per_pallet;
                    // lineNew.weight = row.weight;
                    // lineNew.volumn = row.volumn;
                    // lineNew.so_tax = row.so_tax;
                    // lineNew.release_count = row.release_count;
                    // lineNew.inter_company_po = row.inter_company_po;
                    // lineNew.location = row.location;
                    // lineNew.bl_no = row.bl_no;
                    // lineNew.booking_no = row.booking_no;
                    // lineNew.ship_line = row.ship_line;
                    // lineNew.ship_name = row.ship_name;
                    // lineNew.voyage_number = row.voyage_number;
                    // lineNew.container_no = row.container_no;
                    // lineNew.seal_no = row.seal_no;
                    // lineNew.original_eta = row.original_eta;
                    // lineNew.latest_eta = row.latest_eta;
                    // lineNew.cn_source_port_id = row.cn_source_port_id;
                    // lineNew.cn_source_port_name = row.cn_source_port_name;
                    // lineNew.customer_pi_no = row.customer_pi_no;
                    $.queryService.insert("in_order_line", lineNew);
                });
                common.update_order_total($, rowNew);
                common.in_order_release_common($, rowNew, response);
                if (rowNew.lane_type == "Outbound") {
                    common.gen_transfer_order($, rowNew, response);
                }
            }
        }
    }
    else {
        throw common.messageTransport($, "message.rma_order_gen_euorder.rma_order_type_check", "非欧洲RMA订单，无需生成欧洲出库订单。");
    }
}

// 删除RMA订单前删除关联的欧洲运单和订单-公共方法
/*
参数：$:queryService
row:RMA订单数据（1条，common.hashMap()类型
response:响应
*/
common.rma_order_delete_euorder = function ($, row, response) {
    // 查找订单
    var eu_order = $.queryService.select("in_order").eq("rma_sn_id", row.release_order).find(); // 查询数据
    // 查找运单
    var shipments = $.jdbcTemplate.queryForList("select shipment_no,count(1) line_count from tri_in_shipment_line t1 where order_id=" + eu_order.id + " group by shipment_no"); // 查询数据
    // var sh_lines = $.queryService.select("in_shipment_line").eq("order_id", eu_order.id).findAll(); // 查询数据
    // 删除运单明细
    $.queryService.delete("in_shipment_line").eq("order_id", eu_order.id).execute();// 删除
    // 判断运单的明细是否全部被删除了
    shipments.forEach(function (shipment) {
        var line_count = $.jdbcTemplate.queryForList("select count(1) line_count from tri_in_shipment_line t1 where shipment_no='" + shipment.shipment_no + "'"); // 查询运单是否有明细数据，没有则删除运单和运单状态事件
        if (!line_count[0].line_count || line_count[0].line_count == 0) {
            $.queryService.delete("in_shipment").eq("shipment_no", shipment.shipment_no).execute();// 删除运单数据
            $.queryService.delete("in_shipment_status").eq("shipment_no", shipment.shipment_no).execute();// 删除运单明细数据
        }
    });

    // 订单，撤销发放，发送撤销信息给承运商，再删除订单
    common.order_push_cancel_common($, eu_order, response);
    $.queryService.delete("in_order").eq("id", eu_order.id).execute();// 删除订单
    $.queryService.delete("in_order_line").eq("order_id", eu_order.id).execute();// 删除订单行
    $.queryService.delete("in_order_attachment").eq("order_id", eu_order.id).execute();// 删除订单附件
}

// RMA订单处理计划任务
tasks.rma_order_push_task = function ($, taskContext) {
    var rmas = $.queryService.select("eu_rma_order").eq("is_push", "0").eq("is_cancel", "0").findAll(); // 查询数据，未推送、未删除
    var response = new ResponseData();
    var rma_us = common.arrayList();
    rmas.forEach(function (rma) {
        if (rma.cs_code == "TSW") {// 判断RMA订单销售区域为欧洲
            common.rma_order_gen_euorder($, rma, response);// 调用【引用欧洲RMA订单生成欧洲订单】方法
        }
        else if (rma.cs_code == "TUS") {// 判断RMA订单销售区域为美国
            rma_us.add(rma);
        }
    });
    common.rma_order_forward_hih($, rma_us);// 调用【推送美国RMA订单到海航接口】方法
};
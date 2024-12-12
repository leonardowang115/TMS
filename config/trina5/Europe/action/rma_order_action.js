// WMS推送RMA数据到TMS
// TMS收到数据后根据销售区域处理
// 1）美国
// 将数据传输给HIH
// 2）欧洲
// 生成出库订单，自动发放给HIH


// 删除
// 1）美国
// 标记RMA订单
// 2）欧洲
// 撤销发放出库订单

// HIH返回订单状态
// 1）美国
// 更新RMA订单状态
// 2）欧洲
// 更新RMA订单状态


// 生成出库订单
common.rma_order_push_hih = function ($, row) {
    var orderRows = $.queryService.select("in_order").eq("data_source_no", row.release_order).findAll(); // 
    if (orderRows.size() == 0) {
        rowNew.data_source = "RMA";
        rowNew.data_source_no = importNew.release_order;
        rowNew.last_update_date = $.now();
        rowNew.status = "New";
        rowNew.agent_sys_status = "New";
        rowNew.bu = "EUMU";//执行BU默认EUMU
        rowNew.customer_pi_no = row.order__customer_pi_no;
        rowNew.inco_term = row.order__inco_term;
        rowNew.order_type = row.order__order_type;
        rowNew.business_type = row.order__business_type;
        rowNew.work_group = row.order__work_group;
        rowNew.owner = row.order__owner;
        rowNew.channel = row.order__channel;
        rowNew.ship_line = row.order__ship_line;
        rowNew.ship_name = row.order__ship_name;
        rowNew.voyage_number = row.order__voyage_number;
        rowNew.container_no = row.order__container_no;
        rowNew.seal_no = row.order__seal_no;
        rowNew.latest_eta = row.order__latest_eta;
        rowNew.original_eta = row.order__original_eta;
        rowNew.source_port_name = row.order__source_port_name;
        rowNew.sour_location_type = row.order__sour_location_type;
        rowNew.source_location_name = row.order__source_location_name;
        rowNew.dest_location_type = row.order__dest_location_type;
        rowNew.dest_location_name = row.order__dest_location_name;
        rowNew.dest_location_contact = row.order__dest_location_contact;
        rowNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
        rowNew.dest_location_contact_email = row.order__dest_location_contact_email;
        rowNew.owner_remark = row.order__owner_remark;
        rowNew.request_release_date = row.order__request_release_date;
        rowNew.agent_import = row.order__agent_import;
        rowNew.wms_stock = row.order__wms_stock;
        rowNew.release_count = row.order__release_count;
        rowNew.lane_type = "Outbound";
        rowNew.agent_id = row.order__agent_id;
        rowNew.agent_name = "HIH";
        rowNew.customer_id = row.order__customer_id;
        rowNew.customer_name = row.order__customer_name;
        $.queryService.insert("in_order", rowNew);

    }
    else if (orderRows.size() > 1) {
        throw common.messageTransportArgs($, "message.order_import.check_order_repeat", "系统已经存在多个订单。");
    }
    else {
        rowNew = orderRows[0];
        if ((rowNew.status || "New") != "New") {
            throw common.messageTransportArgs($, "message.order_import.check_order_new", [rowNew.order_no], "系统已经导入订单【{0}】且订单非新增状态，无法更新。");
        }
        rowNew.data_source = "input";
        rowNew.data_source_no = importNew.import_no;
        rowNew.last_update_date = $.now();
        // rowNew.opi_no = row.order__opi_no;
        rowNew.customer_pi_no = row.order__customer_pi_no;
        rowNew.inco_term = row.order__inco_term;
        // rowNew.execute_bu = row.order__execute_bu;
        rowNew.order_type = row.order__order_type;
        rowNew.business_type = row.order__business_type;
        rowNew.work_group = row.order__work_group;
        rowNew.owner = row.order__owner;
        rowNew.ship_line = row.order__ship_line;
        rowNew.ship_name = row.order__ship_name;
        rowNew.voyage_number = row.order__voyage_number;
        rowNew.container_no = row.order__container_no;
        rowNew.seal_no = row.order__seal_no;
        rowNew.latest_eta = row.order__latest_eta;
        rowNew.original_eta = row.order__original_eta;
        rowNew.source_port_name = row.order__source_port_name;
        rowNew.sour_location_type = row.order__sour_location_type;
        rowNew.source_location_name = row.order__source_location_name;
        rowNew.dest_location_type = row.order__dest_location_type;
        rowNew.dest_location_name = row.order__dest_location_name;
        rowNew.dest_location_contact = row.order__dest_location_contact;
        rowNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
        rowNew.dest_location_contact_email = row.order__dest_location_contact_email;
        rowNew.owner_remark = row.order__owner_remark;
        rowNew.wms_stock = row.order__wms_stock;
        rowNew.release_count = row.order__release_count;
        rowNew.lane_type = row.order__lane_type;
        // rowNew.agent_sys_status = "New";
        // rowNew.bu = "EUMU";
        // orderRow.channel = row.order__channel;
        // orderRow.request_release_date = row.order__request_release_date;
        // orderRow.agent_import = row.order__agent_import;
        // orderRow.agent_id = row.order__agent_id;
        // orderRow.agent_name = row.order__agent_name;
        // orderRow.customer_id = row.order__customer_id;
        $.queryService.update("in_order", rowNew);// 更新整行数据
    }

    var rowLineNew = common.hashMap();
    var orderLineRows = common.arrayList();
    if (row.order__order_type == "Outbound") {
        // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入

        orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("inter_company_po", row.inter_company_po).and(" to_char(request_release_date,'yyyy-mm-dd')='" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "' ").findAll();
    } else {
        // 根据lot_no判断明细是否已经导入，如果已导入，不允许再次导入
        if (row.lot_no) {
            orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).findAll();
        }
        else {
            orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("releases_batch", row.releases_batch).findAll();
        }
    }
    if (orderLineRows.size() > 0) {//更新数据
        rowLineNew = orderLineRows[0];
        rowLineNew.last_update_date = $.now();
        rowLineNew.releases_batch = row.releases_batch;
        // rowLineNew.lot_no = row.lot_no;
        rowLineNew.so_no = row.so_no;
        rowLineNew.so_line_no = row.so_line_no;
        rowLineNew.product_id = row.product_id;
        rowLineNew.product = row.product;
        rowLineNew.product_category1 = row.product_category1;
        rowLineNew.product_category2 = row.product_category2;
        rowLineNew.product_category3 = row.product_category3;
        rowLineNew.power = row.power;
        rowLineNew.pallets = row.pallets;
        rowLineNew.qty_per_pallet = row.qty_per_pallet;
        rowLineNew.qty = row.qty;
        rowLineNew.line_mw = row.watts / 1000000;
        rowLineNew.weight = row.weight;
        rowLineNew.volumn = row.volumn;
        rowLineNew.so_tax = row.so_tax;
        rowLineNew.watts = row.watts;
        rowLineNew.release_count = row.release_count;
        rowLineNew.bl_no = row.bl_no;
        // rowLineNew.request_release_date = row.request_release_date;
        // rowLineNew.customer_pi_no = row.customer_pi_no;
        // rowLineNew.inter_company_po = row.inter_company_po;
        rowLineNew.location = row.location;
        rowLineNew.bl_no = row.bl_no;
        rowLineNew.booking_no = row.booking_no;
        rowLineNew.ship_line = row.ship_line;
        rowLineNew.ship_name = row.ship_name;
        rowLineNew.voyage_number = row.voyage_number;
        rowLineNew.container_no = row.container_no;
        rowLineNew.seal_no = row.seal_no;
        rowLineNew.original_eta = row.original_eta;
        rowLineNew.latest_eta = row.latest_eta;
        rowLineNew.cn_source_port_id = row.cn_source_port_id;
        rowLineNew.cn_source_port_name = row.cn_source_port_name;
        $.queryService.update("in_order_line", rowLineNew);// 更新整行数据
    } else {
        rowLineNew.order_id = rowNew.id;
        rowLineNew.order_no = rowNew.order_no;
        rowLineNew.last_update_date = $.now();
        rowLineNew.releases_batch = row.releases_batch;
        rowLineNew.request_release_date = row.request_release_date;
        rowLineNew.lot_no = row.lot_no;
        rowLineNew.so_no = row.so_no;
        rowLineNew.so_line_no = row.so_line_no;
        rowLineNew.product_id = row.product_id;
        rowLineNew.product = row.product;
        rowLineNew.product_category1 = row.product_category1;
        rowLineNew.product_category2 = row.product_category2;
        rowLineNew.product_category3 = row.product_category3;
        rowLineNew.power = row.power;
        rowLineNew.pallets = row.pallets;
        rowLineNew.qty_per_pallet = row.qty_per_pallet;
        rowLineNew.qty = row.qty;
        rowLineNew.watts = row.watts || (rowLineNew.power || 0) * (rowLineNew.qty || 0);
        rowLineNew.line_mw = rowLineNew.watts / 1000000;
        rowLineNew.weight = row.weight;
        rowLineNew.volumn = row.volumn;
        rowLineNew.so_tax = row.so_tax;
        rowLineNew.release_count = row.release_count;
        rowLineNew.inter_company_po = row.inter_company_po;
        rowLineNew.location = row.location;
        rowLineNew.bl_no = row.bl_no;
        rowLineNew.booking_no = row.booking_no;
        rowLineNew.ship_line = row.ship_line;
        rowLineNew.ship_name = row.ship_name;
        rowLineNew.voyage_number = row.voyage_number;
        rowLineNew.container_no = row.container_no;
        rowLineNew.seal_no = row.seal_no;
        rowLineNew.original_eta = row.original_eta;
        rowLineNew.latest_eta = row.latest_eta;
        rowLineNew.cn_source_port_id = row.cn_source_port_id;
        rowLineNew.cn_source_port_name = row.cn_source_port_name;
        // rowLineNew.customer_pi_no = row.customer_pi_no;
        $.queryService.insert("in_order_line", rowLineNew);
    }
    common.update_order_total($, rowNew);
}
// 欧洲订单方法集合

// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 合计订单总数量、总体积、总重量、总功率
common.update_order_total = function ($, orderRow) {
    // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(pallets) pallets,sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_order_line where order_id = " + orderRow.id + " group by order_id"); // 查询数据
    if (updateLists.size() > 0) {
        orderRow.total_pallets = updateLists[0].pallets;
        orderRow.total_qty = updateLists[0].qty;
        orderRow.total_weight = updateLists[0].weight;
        orderRow.total_mw = updateLists[0].line_mw;
        orderRow.total_volumn = updateLists[0].volumn;
        $.queryService.update("in_order", orderRow);// 更新整行数据
    }
}

// 接收订单数据-通过adapter接收订单数据(暂未使用)
actions.in_order_interface_import = function ($, namespace, request, response) {
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowOrderNew = common.hashMap();
        rowOrderNew.data_source = row.dataSource;
        rowOrderNew.last_update_date = $.now();
        rowOrderNew.agent_sys_status = "New";
        rowOrderNew.inco_term = row.incoTerm;
        // rowOrderNew.opi_no = row.opiNo;
        rowOrderNew.customer_pi_no = row.customerPiNo;
        rowOrderNew.customer_pi_real = common.get_customer_pi_real(row.customerPiNo);
        rowOrderNew.customer_name = row.customerName;
        rowOrderNew.bu = row.executeBu;
        rowOrderNew.work_group = row.workGroup;
        rowOrderNew.order_type = row.orderType;
        rowOrderNew.business_type = row.businessType;
        rowOrderNew.lane_type = row.laneType;
        rowOrderNew.owner = row.owner;
        rowOrderNew.agent_name = row.agentName;
        rowOrderNew.channel = row.channel;
        rowOrderNew.total_qty = row.totalQty;
        rowOrderNew.total_volumn = row.totalVolumn;
        rowOrderNew.total_weight = row.totalWeight;
        rowOrderNew.total_mw = row.totalMw;
        rowOrderNew.ship_line = row.shipLine;
        rowOrderNew.ship_name = row.shipName;
        rowOrderNew.voyage_number = row.voyageNumber;
        rowOrderNew.bl_no = row.blNo;
        rowOrderNew.container_no = row.containerNo;
        rowOrderNew.seal_no = row.sealNo;
        rowOrderNew.original_eta = row.originalEta;
        rowOrderNew.latest_eta = row.latestEta;
        rowOrderNew.source_port_name = row.portOfSourceLocationName;
        rowOrderNew.source_port_code = row.portOfSourceLocationCode;
        rowOrderNew.source_location_id = row.sourceLocationId;
        rowOrderNew.source_location_name = row.sourceLocationName;
        rowOrderNew.sour_location_type = row.sourLocationType;
        rowOrderNew.sour_stock_code = row.sourStockCode;
        rowOrderNew.sour_location_country = row.sourLocationCountry;
        rowOrderNew.sour_location_postal = row.sourLocationPostal;
        rowOrderNew.sour_location_description = row.sourLocationDescription;
        rowOrderNew.dest_location_id = row.destLocationId;
        rowOrderNew.dest_location_name = row.destLocationName;
        rowOrderNew.dest_location_type = row.destLocationType;
        rowOrderNew.dest_stock_code = row.destStockCode;
        rowOrderNew.dest_location_country = row.destLocationCountry;
        rowOrderNew.dest_location_postal = row.destLocationPostal;
        rowOrderNew.dest_location_description = row.destLocationDescription;
        rowOrderNew.dest_location_contact = row.destLocationContact;
        rowOrderNew.dest_location_contact_tel = row.destLocationContactTel;
        rowOrderNew.dest_location_contact_email = row.destLocationContactEmail;
        rowOrderNew.owner_remark = row.ownerRemark;
        $.queryService.insert("in_order", rowOrderNew);
        var lines = common.arrayList();
        row.orderLineList.forEach(function (line) {
            var rowLineNew = common.hashMap();
            rowLineNew.order_id = rowOrderNew.id;
            rowLineNew.order_no = rowOrderNew.order_no;
            rowLineNew.data_source = row.dataSource;
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = line.releasesBatch;
            rowLineNew.lot_no = line.lotNo;
            rowLineNew.so_no = line.soNo;
            rowLineNew.so_line_no = line.soLineNo;
            rowLineNew.product = line.product;
            rowLineNew.product_category1 = line.productCategory1;
            rowLineNew.product_category2 = line.productCategory2;
            rowLineNew.product_category3 = line.productCategory3;
            rowLineNew.power = line.power;
            rowLineNew.pallets = line.pallets;
            rowLineNew.qty_per_pallet = line.qtyPerPallet;
            rowLineNew.qty = line.qty;
            rowLineNew.line_mw = line.lineMw;
            rowLineNew.weight = line.weight;
            rowLineNew.volumn = line.volumn;
            lines.add(rowLineNew);
        });
        $.queryService.batchInsert("in_order_line", lines);// 批量插入数据
    });
    response.code = '200';
    response.message = '推送成功';
}

// 保存订单方法-新增和修改订单时保存
actions.save_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    /*
    page中按钮配置includeSubDatasets="true"，会将明细数据一并传后台，结构参考如下：
    {
        "attachments": {
            "rows": [{"id": ""}]
        },
        "header": {
            "id": ""
        },
        "lines": {
            "rows": [{}]
        }
    }
    */
    var order_id = "";
    rows.forEach(function (row) {
        if (row.header.id) {//如果已经有ID，则表示此单需要更新，如果没有，则需要新增
            order_id = row.header.id;
            row.header.last_update_date = $.now();
            row.lines.rows.forEach(function (line) {
                line.order_no = row.header.order_no;
                line.last_update_date = $.now();
            });
            $.queryService.update("in_order_query", row);// 更新整行数据
        }
        else {
            var rowOrderNew = row.header;
            $.queryService.insert("in_order", rowOrderNew);
            order_id = rowOrderNew.id;
            var lineList = common.arrayList();
            row.lines.rows.forEach(function (line) {
                var rowLineNew = line;
                rowLineNew.order_id = rowOrderNew.id;
                rowLineNew.order_no = rowOrderNew.order_no;
                rowLineNew.last_update_date = $.now();
                lineList.add(rowLineNew);
            });
            $.queryService.batchInsert("in_order_line", lineList);// 批量插入数据
            var attachmentList = common.arrayList();
            row.attachments.rows.forEach(function (attachment) {
                var rowAttachmentNew = attachment;
                rowAttachmentNew.order_id = rowOrderNew.id;
                rowAttachmentNew.order_no = rowOrderNew.order_no;
                attachmentList.add(rowAttachmentNew);
            });
            $.queryService.batchInsert("in_order_attachment", attachmentList);// 批量插入数据
        }
        common.update_order_total($, row.header);
    });

    var path;
    if (rows[0].header.lane_type == "Inbound" || rows[0].header.lane_type == "Outbound" || rows[0].header.lane_type == "direct") {
        path = "/l/in_order_page_" + rows[0].header.lane_type + "/edit?id=" + order_id;
    } else {
        path = "/l/in_order_page/edit?id=" + order_id;
    }
    var redirect = { path: path };
    response.code = "redirect";
    response.data = redirect;
    response.message = common.messageTransport($, "common.message.success", "操作完成");

}

// 新增订单附加方法-在新增时默认值
actions.new_order_defualt = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-入仓
actions.new_order_defualt_inbound = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_Inbound",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "ori_lane_type": "Inbound",
            "lane_type": "Inbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-出仓
actions.new_order_defualt_outbound = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_Outbound",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "ori_lane_type": "Outbound",
            "lane_type": "Outbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-直发
actions.new_order_defualt_direct = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_direct",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "ori_lane_type": "direct",
            "lane_type": "direct",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 设置订单发货仓库编码
actions.set_sour_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].source_type != "warehouse") {
        rows[0].sour_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_order_page',
            value: rows[0]
        });
    }
}

// 设置订单收货仓库编码
actions.set_dest_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].dest_type != "warehouse") {
        rows[0].dest_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_order_page',
            value: rows[0]
        });
    }
}

// 批量修改SO
actions.batch_modify_so = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    // 判断SO是否超量
    /*
    var order_sql = "select sum(qty) qty from tri_in_order_line where so_no='" + aux.so_no + "' and order_id <>" + rows[0].id;
    var arr1 = $.jdbcTemplate.queryForList(order_sql); // 查询除本单外订单行中SO的数量合计
    var order_qty = arr1[0].qty || 0;

    var current_sql = "select sum(qty) qty from tri_in_order_line where order_id =" + rows[0].id;
    var arr2 = $.jdbcTemplate.queryForList(current_sql); // 查询本单订单行中数量合计
    var current_qty = arr2[0].qty || 0;

    var so_qty = common.so_total_qty($, aux.so_no);// 查询SO表中数量合计

    if (order_qty + current_qty > so_qty) {
        throw common.messageTransportArgs($, "message.batch_modify_so.so_qty_check", [aux.so_no, order_qty, current_qty, so_qty], "SO[{0}]已生成订单数量[{1}]与本单数量[{2}]大于SO订单汇总数量[{3}]。");
    }
    */
    $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("order_id", rows[0].id).update();// 更新数据
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 修改SO
actions.batch_modify_line = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var aux = actionData.aux;
    if (aux.so_no || aux.so_tax) {
        var order_ids = common.arrayList();
        var line_str;
        var lineArray = common.arrayList();
        var current_qty = 0;
        rows.forEach(function (row) {
            lineArray.add(row.id);
            if (order_ids.indexOf(row.order_id) == -1) {
                order_ids.add(row.order_id);
            }
            if (!line_str) {
                line_str = row.id;
            } else {
                line_str += "," + row.id;
            }
            current_qty += row.qty;
        });
        common.getLogger("***日志示例***").info("lineArray：" + common.toJson(lineArray));
        common.getLogger("***日志示例***").info("order_ids：" + common.toJson(order_ids));
        common.getLogger("***日志示例***").info("line_str：" + line_str);
        common.getLogger("***日志示例***").info("current_qty：" + current_qty);
        if (aux.so_no) {

            // 判断SO数量
            /*
            var order_sql = "select sum(qty) qty from tri_in_order_line where so_no='" + aux.so_no + "' and id not in(" + line_str + ")";
            var arr1 = $.jdbcTemplate.queryForList(order_sql); // 查询除本单外订单行中SO的数量合计
            var order_qty = arr1[0].qty || 0;

            var so_qty = common.so_total_qty($, aux.so_no);// 查询SO表中数量合计

            if (order_qty + current_qty > so_qty) {
                throw common.messageTransportArgs($, "message.batch_modify_so.so_qty_check", [aux.so_no, order_qty, current_qty, so_qty], "SO[{0}]已生成订单数量[{1}]与本单数量[{2}]大于SO订单汇总数量[{3}]。");
            }
            */
            $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).in("id", lineArray).update();// 更新so数据

        }
        if (aux.so_tax) {
            $.queryService.createUpdate("in_order_line").set("so_tax", aux.so_tax).set("last_update_date", $.now()).in("id", lineArray).update();// 更新tax数据
        }
        var orders = $.queryService.select("in_order").in("id", order_ids).findAll(); // 查询数据
        orders.forEach(function (order) {
            if (order.status == "New" || order.status == "Released") {
                common.in_order_release_common($, order, response);
            }
        });
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    }
    else {
        response.code = "none";
        response.message = common.messageTransport($, "message.order_modify.no_input", "未填写要修改的字段信息。");
    }
}

// 修改承运商
actions.modify_carrier = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    if (rows[0].agent_name != aux.agent_name) {
        $.queryService.createUpdate("in_order").set("agent_id", aux.agent_id).set("agent_name", aux.agent_name).set("last_update_date", $.now()).eq("id", rows[0].id).update();// 更新数据

        // 插入订单日志记录变更
        var logMap = common.hashMap();
        logMap.order_id = rows[0].id;
        logMap.order_no = rows[0].order_no;
        logMap.operator = $.getUserName();
        var user = $.queryService.select("user").eq("user_gid", $.getUserName()).find(); // 查询数据
        logMap.operator_name = user.common_name;
        logMap.operation_time = $.now();
        logMap.pre_operation_carrier = rows[0].agent_name;
        logMap.post_operation_carrier = aux.agent_name;
        logMap.operation_message = "Carrier: Before Modification [" + rows[0].agent_name + "], After Modification [" + aux.agent_name + "]";
        logMap.operation_mode = "Re-assign [EU Logistic]";
        $.queryService.insert("in_order_log", logMap); // 插入数据
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 生成提单附件
actions.gen_bl_attachemnt = function ($, namespace, request, response) {
    common.cn_shipment_gen_bl_attachemnt($);
    response.code = 'refresh';
    response.message = '操作完成';
}
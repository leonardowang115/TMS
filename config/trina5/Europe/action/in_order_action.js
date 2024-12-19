
// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");


// 完善订单信息、同时检验数据-根据各名称更新客户ID、货代ID、港口ID、发货地信息、收货地信息
common.complete_order_information = function ($, order_row) {
    var lineErrorMsg = "";
    if (order_row.channel != "Distribution" && order_row.channel != "Utility") {
        lineErrorMsg += "Chanel必须为Distribution或Utility；";
    }
    // 根据客户名称写入客户id，暂时不校验客户
    var customer_rows = $.queryService.select("md_party").eq("name", order_row.customer_name).findAll(); // 查询数据
    if (customer_rows.size() == 1) {
        order_row.customer_id = customer_rows[0].id;
    }
    else {
        // 暂时不校验客户
        // lineErrorMsg += "查找客户【" + order_row.customer_name + "】出错，未维护客户或维护了相同的客户。";
    }
    // 货代导入非Direct to site delivery需要校验货代，根据货代名称写入货代id
    if (order_row.agent_import != "Direct to site delivery") {
        var agent_rows = $.queryService.select("md_party").eq("name", order_row.agent_name).findAll(); // 查询数据
        if (agent_rows.size() == 1) {
            order_row.agent_id = agent_rows[0].id;
        }
        else {
            lineErrorMsg += "查找货代【" + order_row.agent_name + "】出错，未维护此货代；";
        }
    }
    // 根据港口名称写入港口id
    // var source_port_rows = $.queryService.select("md_port_query").eq("name", order_row.source_port_name).findAll(); // 查询数据
    // if (source_port_rows.size() == 1) {
    //     order_row.source_port_id = source_port_rows[0].id;
    // }
    // else {
    //     lineErrorMsg += "查找港口【" + order_row.source_port_name + "】出错，未维护港口或维护了相同的港口。";

    // }
    // 根据发货地址名称写入发货地相关信息
    // var sour_rows = $.queryService.select("md_location").eq("name", order_row.source_location_name).in("type", "location,transportation,warehouse").findAll(); // 查询数据
    // if (sour_rows.size() == 1) {
    //     order_row.source_location_id = sour_rows[0].id;
    //     order_row.sour_location_country = sour_rows[0].iso1;
    //     order_row.sour_location_postal = sour_rows[0].postal_code;
    //     order_row.sour_location_description = sour_rows[0].description;
    //     if (sour_rows[0].type == "warehouse") {
    //         order_row.sour_stock_code = sour_rows[0].code;
    //     }
    // }
    // else {
    //     lineErrorMsg += "查找发货地址【" + order_row.source_location_name + "】出错，未维护地址或维护了相同的地址。";
    // }
    // 根据收货地址名称写入收货地相关信息
    // var dest_rows = $.queryService.select("md_location").eq("name", order_row.dest_location_name).in("type", "location,transportation,warehouse").findAll(); // 查询数据
    // if (dest_rows.size() == 1) {
    //     order_row.dest_location_id = dest_rows[0].id;
    //     order_row.dest_location_country = dest_rows[0].iso1;
    //     order_row.dest_location_postal = dest_rows[0].postal_code;
    //     order_row.dest_location_description = dest_rows[0].description;
    //     if (dest_rows[0].type == "warehouse") {
    //         order_row.dest_stock_code = dest_rows[0].code;
    //     }
    // }
    // else {
    //     lineErrorMsg += "查找收货地址【" + order_row.dest_location_name + "】出错，未维护地址或维护了相同的地址。";
    // }
    return lineErrorMsg;
}

// 合计订单总数量、总体积、总重量、总功率
common.update_order_total = function ($, orderRow) {
    // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(pallets) pallets,sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn,listagg(DISTINCT location,',') within group(order by order_line_no) as locations,listagg(DISTINCT product,',') within group(order by order_line_no) as products,listagg(DISTINCT inter_company_po,',') within group(order by order_line_no) as inter_company_pos,listagg(DISTINCT lot_no,',') within group(order by order_line_no) as lot_nos from tri_in_order_line where order_id = " + orderRow.id + " group by order_id"); // 查询数据
    if (updateLists.size() > 0) {
        orderRow.total_pallets = updateLists[0].pallets;
        orderRow.total_qty = updateLists[0].qty;
        orderRow.total_weight = updateLists[0].weight;
        orderRow.total_mw = updateLists[0].line_mw;
        orderRow.total_volumn = updateLists[0].volumn;
        orderRow.locations = updateLists[0].locations ? updateLists[0].locations.substring(0, 1000) : "";
        orderRow.products = updateLists[0].products ? updateLists[0].products.substring(0, 1000) : "";
        orderRow.inter_company_pos = updateLists[0].inter_company_pos ? updateLists[0].inter_company_pos.substring(0, 1000) : "";
        orderRow.lot_nos = updateLists[0].lot_nos ? updateLists[0].lot_nos.substring(0, 1000) : "";
        $.queryService.update("in_order", orderRow);// 更新整行数据
    }
}

// 接收订单数据-通过adapter接收订单数据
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
        common.complete_order_information($, rowOrderNew);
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

//将字符串转换成二进制形式，中间用空格隔开
common.strToBinary = function (str) {
    var result = [];
    var list = str.split("");
    for (var i = 0; i < list.length; i++) {
        if (i != 0) {
            result.push(" ");
        }
        var item = list[i];
        var binaryStr = item.charCodeAt().toString(2);
        result.push(binaryStr);
    }
    return result.join("");
}

// 保存订单方法-新增和修改订单是保存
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
        // row.header.email_content = common.strToBinary(row.header.email_content);
        // row.header.email_content=new java.lang.String(row.header.email_content.getBytes("ISO-8859-1"), "UTF-8");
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

// 新增订单附加方法-在新增时给业务最后更新时间默认为当前时间
actions.new_order_save_append = function ($, namespace, request, response) {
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

// 新增订单附加方法-入仓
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

// 新增订单附加方法-入仓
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
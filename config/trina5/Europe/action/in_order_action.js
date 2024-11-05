
// 保存订单方法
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
    });

    var redirect = { path: '/l/in_order_page/edit?id=' + order_id }
    response.code = 'redirect';
    response.data = redirect;
    response.message = '保存成功';
}

// 保存附加方法
actions.new_order_save_append = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        common.getLogger("***日志示例***").info("row:" + common.toJson(row));

    });
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page",
        value: {
            "data_source": "hand",
            "last_update_date": $.now()
        }
    });
}

// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 导入订单和明细
actions.in_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户

    var importNew = common.import_head($, request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list
    common.getLogger("***日志示例***").info("rows:" + common.toJson(rows));

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}

        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRow = $.queryService.select("in_order").eq("container_no", row.order__container_no).find(); // 暂时根据集装箱号查询查询数据
        if (!orderRow) {
            var rowOrderNew = common.hashMap();
            rowOrderNew.data_source = "import";
            rowOrderNew.data_source_no = importNew.import_no;
            rowOrderNew.last_update_date = $.now();
            rowOrderNew.customer_id = row.order__customer_name;
            rowOrderNew.agent_sys_status = "0";
            rowOrderNew.agent_sys = "AGENT";
            rowOrderNew.opi_no = row.order__opi_no;
            rowOrderNew.customer_pi_no = row.order__customer_pi_no;
            rowOrderNew.inco_term = row.order__inco_term;
            rowOrderNew.execute_bu = row.order__execute_bu;
            rowOrderNew.customer_name = row.order__customer_name;
            rowOrderNew.order_type = row.order__order_type;
            rowOrderNew.business_type = row.order__business_type;
            rowOrderNew.lane_type = row.order__lane_type;
            rowOrderNew.work_group = row.order__work_group;
            rowOrderNew.owner = row.order__owner;
            rowOrderNew.agent_id = row.order__agent_id;
            rowOrderNew.agent_name = row.order__agent_name;
            rowOrderNew.channel = row.order__channel;
            rowOrderNew.ship_line = row.order__ship_line;
            rowOrderNew.ship_name = row.order__ship_name;
            rowOrderNew.voyage_number = row.order__voyage_number;
            rowOrderNew.container_no = row.order__container_no;
            rowOrderNew.seal_no = row.order__seal_no;
            rowOrderNew.latest_eta = row.order__latest_eta;
            rowOrderNew.original_eta = row.order__original_eta;
            rowOrderNew.source_port_id = row.order__source_port_id;
            rowOrderNew.source_port_name = row.order__source_port_name;
            rowOrderNew.source_location_id = row.order__source_location_id;
            rowOrderNew.source_location_name = row.order__source_location_name;
            rowOrderNew.source_stock_code = row.order__source_stock_code;
            rowOrderNew.dest_location_id = row.order__dest_location_id;
            rowOrderNew.dest_location_name = row.order__dest_location_name;
            rowOrderNew.dest_stock_code = row.order__dest_stock_code;
            rowOrderNew.dest_location_country = row.order__dest_location_country;
            rowOrderNew.dest_location_postal = row.order__dest_location_postal;
            rowOrderNew.dest_location_description = row.order__dest_location_description;
            rowOrderNew.dest_location_contact = row.order__dest_location_contact;
            rowOrderNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
            rowOrderNew.dest_location_contact_email = row.order__dest_location_contact_email;
            rowOrderNew.owner_remark = row.order__owner_remark;
            $.queryService.insert("in_order", rowOrderNew);
            orderRow = rowOrderNew;
        }

        var rowLineNew = common.hashMap();
        rowLineNew.order_id = orderRow.id;
        rowLineNew.order_no = orderRow.order_no;
        rowLineNew.last_update_date = $.now();
        rowLineNew.releases_batch = row.releases_batch;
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
        rowLineNew.line_mw = row.line_mw;
        rowLineNew.weight = row.weight;
        rowLineNew.volumn = row.volumn;
        $.queryService.insert("in_order_line", rowLineNew);

        // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
        var updateLists = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_order_line where order_id = " + orderRow.id + " "); // 查询数据
        orderRow.total_qty = updateLists[0].qty;
        orderRow.total_weight = updateLists[0].weight;
        orderRow.total_mw = updateLists[0].line_mw;
        orderRow.total_volumn = updateLists[0].volumn;
        $.queryService.update("in_order", orderRow);// 更新整行数据

        errorMsg += lineErrorMsg;
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "订单" + orderRow.order_no + "明细" + rowLineNew.order_line_no, lineErrorMsg);//导入记录明细map
        importlines.add(importLineNew);

    });

    $.queryService.batchInsert("in_import_line", importlines);// 批量插入导入记录明细表数据

    if (failCount > 0) {
        response.message = "导入完成，共" + rows.length + "条，失败" + failCount + "条。<br/>失败详细信息：" + errorMsg;
    }
    else {
        response.message = "导入完成，共" + rows.length + "条。";
    }
}

//获取发送给EU系统的token
common.getHIHToken = function ($, request) {

    var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "getYCToken", common.hashMap());
    result = JSON.parse(result);
    logger.debug('result:' + result.row.token)
    var token = result.row.token;
    return token;
}

// 推送订单
actions.in_order_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
        row.lines = lines;
        var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
        row.attachments = attachments;
    });
    $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", rows);

    response.code = 'refresh';
    response.message = '操作完成';
}

// 接口请求参数将map转换为json，在adapter接口配置中使用
common.order_data_toJson = function (request, datas) {
    var bodyArray = common.arrayList();
    datas.forEach(function (data) {
        var row = common.hashMap();
        row.isDelete = "INSERT";
        row.orderNo = data.order_no;
        row.incoTerm = data.inco_term;
        row.opiNo = data.opi_no;
        row.customerPiNo = data.customer_pi_no;
        row.customerName = data.customer_name;
        row.orderType = data.order_type;
        row.businessType = data.business_type;
        row.laneType = data.lane_type;
        row.owner = data.owner;
        row.agentName = data.agent_name;
        row.channel = data.channel;
        row.totalQty = data.total_qty;
        row.totalVolumn = data.total_volumn;
        row.totalWeight = data.total_weight;
        row.totalMw = data.total_mw;
        row.shipLine = data.ship_line;
        row.shipName = data.ship_name;
        row.voyageNumber = data.voyage_number;
        row.blNo = data.bl_no;
        row.containerNo = data.container_no;
        row.sealNo = data.seal_no;
        row.originalEta = data.original_eta;
        row.latestEta = data.latest_eta;
        row.portOfSourceLocationName = data.source_port_name;
        row.portOfSourceLocationCode = data.source_port_code;
        row.sourceLocationName = data.source_location_name;
        row.sourceStockCode = data.source_stock_code;
        row.sourcePortCode = data.source_port_code;
        row.destLocationName = data.dest_location_name;
        row.destStockCode = data.dest_stock_code;
        row.destLocationCountry = data.dest_location_country;
        row.destLocationPostal = data.dest_location_postal;
        row.destLocationDescription = data.dest_location_description;
        row.destLocationContact = data.dest_location_contact;
        row.destLocationContactTel = data.dest_location_contact_tel;
        row.destLocationContactEmail = data.dest_location_contact_email;
        row.ownerRemark = data.owner_remark;
        var lineArray = common.arrayList();
        data.lines.forEach(function (line) {
            var line_row = common.hashMap();
            line_row.orderLineNo = line.order_line_no;
            line_row.releasesBatch = line.releases_batch;
            line_row.lotNo = line.lot_no;
            line_row.soNo = line.so_no;
            line_row.soLineNo = line.so_line_no;
            line_row.product = line.product;
            line_row.productCategory1 = line.product_category1;
            line_row.productCategory2 = line.product_category2;
            line_row.productCategory3 = line.product_category3;
            line_row.power = line.power;
            line_row.pallets = line.pallets;
            line_row.qtyPerPallet = line.qty_per_pallet;
            line_row.qty = line.qty;
            line_row.totalMw = line.line_mw;
            line_row.weight = line.weight;
            line_row.volumn = line.volumn;
            lineArray.add(line_row);
        });
        var attachmentArray = common.arrayList();
        data.attachments.forEach(function (attachment) {
            var attachment_row = common.hashMap();
            attachment_row.attachmentLineNo = line.order_attachment_no;
            attachment_row.attachmentType = line.attachment_type;
            attachment_row.attachment = line.attachment;

            attachmentArray.add(attachment_row);
        });
        bodyArray.add(row);
    });
    request.bodyText(common.toJson(bodyArray));
}



// 接收订单数据
actions.in_order_interface_import = function ($, namespace, request, response) {
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowOrderNew = row;
        rowOrderNew.data_source = "interface test";
        rowOrderNew.last_update_date = $.now();
        rowOrderNew.customer_id = row.customer_name;
        rowOrderNew.agent_sys_status = "0";

        $.queryService.insert("in_order", rowOrderNew);
        // var lines = common.arrayList();
        row.lines.forEach(function (line) {
            var rowLineNew = line;
            rowLineNew.order_id = rowOrderNew.id;
            rowLineNew.order_no = rowOrderNew.order_no;
            rowLineNew.last_update_date = $.now();
            $.queryService.insert("in_order_line", rowLineNew);
        });

        // 需要更新主单的总计
    });
    response.code = '200';
    response.message = '推送成功';
}

// 更新发放状态
common.update_release_status = function ($, aa, bb) {
    // 检查已发放的数量
    // 已发放的数量包括手工发放的数量和末端发放的数量
    var sql = "select "

}

// 订单手工发放方法
actions.manual_release = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;

    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw "未选择数据";
    }

    // 判断选择的数据每一行的【行数量-已发放数量-本次发放数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    rows.forEach(function (row) {
        release_qty += (row.current_qty || 0);
        if (row.qty - (row.release_qty || 0) - (row.current_qty || 0) <= 0) {
            throw "订单行【" + row.order_line_no + "】超额发放";
        }
    });
    // 判断选择的数据的总本次发放数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw "未填写本次发放数量";
    }

    var rowshipmentNew = common.hashMap();
    rowshipmentNew.data_source = "manual";
    rowshipmentNew.last_update_date = $.now();

    // 订单信息查询和赋值
    var orderRow = $.queryService.select("in_order").eq("order_no", rows[0].order__order_no).find(); // 查询数据
    if (orderRow) {
        rowshipmentNew.execute_bu = orderRow.execute_bu;
        rowshipmentNew.agent_id = orderRow.agent_id;
        rowshipmentNew.agent_name = orderRow.agent_name;
        rowshipmentNew.order_type = orderRow.order_type;
        rowshipmentNew.business_type = orderRow.business_type;
        rowshipmentNew.lane_type = orderRow.lane_type;
        rowshipmentNew.work_group = orderRow.work_group;
        rowshipmentNew.truck_no = orderRow.truck_no;
        rowshipmentNew.driver_name = orderRow.driver_name;
        rowshipmentNew.driver_phone = orderRow.driver_phone;

        rowshipmentNew.source_location_id = orderRow.source_location_id;
        rowshipmentNew.source_location_name = orderRow.source_location_name;
        rowshipmentNew.sour_location_type = orderRow.sour_location_type;
        rowshipmentNew.sour_stock_code = orderRow.sour_stock_code;
        rowshipmentNew.sour_location_country = orderRow.sour_location_country;
        rowshipmentNew.sour_location_description = orderRow.sour_location_description;
        rowshipmentNew.dest_location_id = orderRow.dest_location_id;
        rowshipmentNew.dest_location_name = orderRow.dest_location_name;
        rowshipmentNew.dest_location_type = orderRow.dest_location_type;
        rowshipmentNew.dest_stock_code = orderRow.dest_stock_code;
        rowshipmentNew.dest_location_country = orderRow.dest_location_country;
        rowshipmentNew.dest_location_postal = orderRow.dest_location_postal;
        rowshipmentNew.dest_location_description = orderRow.dest_location_description;
        rowshipmentNew.dest_location_contact = orderRow.dest_location_contact;
        rowshipmentNew.dest_location_contact_tel = orderRow.dest_location_contact_tel;
        rowshipmentNew.dest_location_contact_email = orderRow.dest_location_contact_email;
        $.queryService.insert("in_shipment", rowshipmentNew);
    }
    else {
        throw "订单" + row[0].order__order_no + "不存在。";
    }
    var lines = common.arrayList();
    rows.forEach(function (row) {
        if ((row.current_qty || 0) > 0) {// 本次发放数量大于0，需要生产运单
            var rowLineNew = common.hashMap();
            rowLineNew.data_source = "manual";
            rowLineNew.shipment_id = rowshipmentNew.id;
            rowLineNew.shipment_no = rowshipmentNew.shipment_no;
            rowLineNew.order_id = row.order_id;
            rowLineNew.order_no = row.order__order_no;
            rowLineNew.order_line_id = row.id;
            rowLineNew.order_line_no = row.order_line_no;

            rowLineNew.releases_batch = row.releases_batch;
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
            rowLineNew.line_mw = row.line_mw;
            rowLineNew.weight = row.weight;
            rowLineNew.volumn = row.volumn;
            rowLineNew.qty = row.qty;

            lines.add(rowLineNew);
        }
    });
    $.queryService.batchInsert("in_shipment_line", lines)
    response.code = 'refresh';
    response.message = '操作完成';
}

// 订单手工合并发放
actions.manual_merge_release = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw "未选择数据";
    }

    // 判断选择的数据每一行的【行数量-已发放数量-本次发放数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    rows.forEach(function (row) {
        release_qty += (row.current_qty || 0);
        if (row.qty - (row.release_qty || 0) - (row.current_qty || 0) <= 0) {
            throw "订单行【" + row.order_line_no + "】超额发放";
        }
    });
    // 判断选择的数据的总本次发放数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw "未填写本次发放数量";
    }

    // 已第一条数据未基准，判断是否能合并
    var firstRow = rows[0];
    rows.forEach(function (row) {
        if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
            if (firstRow.customer_name != row.customer_name) {
                throw "客户不同，不允许合并发放";
            }
        }
    });

    var rowshipmentNew = common.hashMap();
    rowshipmentNew.data_source = "manual";
    rowshipmentNew.last_update_date = $.now();

    // 订单信息查询和赋值
    var orderRow = $.queryService.select("in_order").eq("order_no", rows[0].order__order_no).find(); // 查询数据
    if (orderRow) {
        rowshipmentNew.execute_bu = orderRow.execute_bu;
        rowshipmentNew.agent_id = orderRow.agent_id;
        rowshipmentNew.agent_name = orderRow.agent_name;
        rowshipmentNew.order_type = orderRow.order_type;
        rowshipmentNew.business_type = orderRow.business_type;
        rowshipmentNew.lane_type = orderRow.lane_type;
        rowshipmentNew.work_group = orderRow.work_group;
        rowshipmentNew.truck_no = orderRow.truck_no;
        rowshipmentNew.driver_name = orderRow.driver_name;
        rowshipmentNew.driver_phone = orderRow.driver_phone;
        rowshipmentNew.source_location_id = orderRow.source_location_id;
        rowshipmentNew.source_location_name = orderRow.source_location_name;
        rowshipmentNew.sour_location_type = orderRow.sour_location_type;
        rowshipmentNew.sour_stock_code = orderRow.sour_stock_code;
        rowshipmentNew.sour_location_country = orderRow.sour_location_country;
        rowshipmentNew.sour_location_description = orderRow.sour_location_description;
        rowshipmentNew.dest_location_id = orderRow.dest_location_id;
        rowshipmentNew.dest_location_name = orderRow.dest_location_name;
        rowshipmentNew.dest_location_type = orderRow.dest_location_type;
        rowshipmentNew.dest_stock_code = orderRow.dest_stock_code;
        rowshipmentNew.dest_location_country = orderRow.dest_location_country;
        rowshipmentNew.dest_location_postal = orderRow.dest_location_postal;
        rowshipmentNew.dest_location_description = orderRow.dest_location_description;
        rowshipmentNew.dest_location_contact = orderRow.dest_location_contact;
        rowshipmentNew.dest_location_contact_tel = orderRow.dest_location_contact_tel;
        rowshipmentNew.dest_location_contact_email = orderRow.dest_location_contact_email;

        $.queryService.insert("in_shipment", rowshipmentNew);
    }
    else {
        throw "订单" + row[0].order__order_no + "不存在。";
    }
    var lines = common.arrayList();
    rows.forEach(function (row) {
        if ((row.current_qty || 0) > 0) {// 本次发放数量大于0，需要生产运单
            var rowLineNew = common.hashMap();
            rowLineNew.data_source = "manual";
            rowLineNew.shipment_id = rowshipmentNew.id;
            rowLineNew.shipment_no = rowshipmentNew.shipment_no;
            rowLineNew.order_id = row.order_id;
            rowLineNew.order_no = row.order__order_no;
            rowLineNew.order_line_id = row.id;
            rowLineNew.order_line_no = row.order_line_no;

            rowLineNew.releases_batch = row.releases_batch;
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
            rowLineNew.line_mw = row.line_mw;
            rowLineNew.weight = row.weight;
            rowLineNew.volumn = row.volumn;
            rowLineNew.qty = row.qty;

            lines.add(rowLineNew);
        }
    });
    $.queryService.batchInsert("in_shipment_line", lines)
    response.code = 'refresh';
    response.message = '操作完成';
}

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
    var importNew = common.import_head($, "inOrder", request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list

    if (rows.size() < 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var groupArray = new Array();

    // 先全部进行数据校验
    rows.forEach(function (rowHead) {
        var row = rowHead.header;

        // 统计发货数量
        var groupMap = common.array_find(groupArray, row.order__channel);
        if (groupMap) {
            groupMap.qty += row.qty;
        }
        else {
            groupMap = new Object();
            groupMap.channel = row.order__channel;
            groupMap.qty = row.qty;
            groupArray.push(groupMap);
        }
        if (row.order__agent_import == "Direct to site delivery") {// 导入时agent填的是Direct to site delivery，此时运输段类型lane_type为direct，货代需要通过releases_batch关联国内运单海运段的xxx字段
            row.order__lane_type = "direct";
        }
        else {
            row.order__lane_type = "Outbound";
            var agent_array = row.order__agent_import.split(" ");
            row.order__agent_name = agent_array[0];
            // if (agent_array.length > 1) {
            //     row.order__agent_name = agent_array[1];
            // 1.Direct to site delivery，lane_type(运输段类型)为direct(港口直发)
            // 2.非Direct to site delivery，lane_type(运输段类型)为outbound(出仓)，货代+“ ”+仓库，空格拆分，前面货代做校验，后面仓库不校验
            // }
        }
        var lineErrorMsg = common.order_import_check($, row);
        if (lineErrorMsg && lineErrorMsg != "") {// 如果有错误提示则错误行数+1《并将错误提示显示》
            failCount++;
            errorMsg += "第" + row._row_num + 1 + "行 " + lineErrorMsg;
        }
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.order__request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.customer_pi_no + "】", lineErrorMsg);//导入记录明细map
        importlines.add(importLineNew);
    });
    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.batchInsert("in_import_line", importlines);// 批量插入导入记录明细表数据
    }, 3000);
    if (failCount > 0) {
        response.code = 'refresh';
        response.message = common.messageTransportArgs($, "message.order_import.check_message", [rows.length, failCount], "导入失败，共{0}条数据，其中{1}条校验失败。详细校验信息请进入“导入记录查询”页面中查看。");
        return;
    }

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}
        // common.getLogger("***日志示例***").info("data:" + "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.order__request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.customer_pi_no + "】");

        var rowNew = common.hashMap();
        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRows = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).and(" to_char(request_release_date,'yyyy-mm-dd')='" + common.dateFormart(row.order__request_release_date, "yyyy-mm-dd") + "' ").findAll(); // 
        if (orderRows.size() == 0) {
            rowNew.data_source = "input";
            rowNew.data_source_no = importNew.import_no;
            rowNew.last_update_date = $.now();
            rowNew.agent_sys_status = "New";
            rowNew.opi_no = row.order__opi_no;
            rowNew.customer_pi_no = row.order__customer_pi_no;
            rowNew.inco_term = row.order__inco_term;
            rowNew.execute_bu = row.order__execute_bu;
            rowNew.order_type = row.order__order_type;
            rowNew.business_type = row.order__business_type;
            rowNew.lane_type = row.order__lane_type;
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
            rowNew.bu = "EUMU";
            rowNew.lane_type = row.order__lane_type;
            rowNew.agent_id = row.order__agent_id;
            rowNew.agent_name = row.order__agent_name;
            rowNew.customer_id = row.order__customer_id;
            rowNew.customer_name = row.order__customer_name;
            $.queryService.insert("in_order", rowNew);
        }
        else {
            rowNew = orderRows[0];
            if (rowNew.status || "New" != "New") {
                throw "系统已经导入订单，且订单非新增状态，无法更新。"
            }
            rowNew.data_source = "input";
            rowNew.data_source_no = importNew.import_no;
            rowNew.last_update_date = $.now();
            rowNew.agent_sys_status = "New";
            rowNew.opi_no = row.order__opi_no;
            rowNew.customer_pi_no = row.order__customer_pi_no;
            rowNew.inco_term = row.order__inco_term;
            rowNew.execute_bu = row.order__execute_bu;
            rowNew.order_type = row.order__order_type;
            rowNew.business_type = row.order__business_type;
            rowNew.lane_type = row.order__lane_type;
            rowNew.work_group = row.order__work_group;
            rowNew.owner = row.order__owner;
            // orderRow.channel = row.order__channel;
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
            // orderRow.request_release_date = row.order__request_release_date;
            // orderRow.agent_import = row.order__agent_import;
            rowNew.wms_stock = row.order__wms_stock;
            rowNew.release_count = row.order__release_count;
            rowNew.lane_type = row.order__lane_type;
            // orderRow.agent_id = row.order__agent_id;
            // orderRow.agent_name = row.order__agent_name;
            // orderRow.customer_id = row.order__customer_id;
            rowNew.bu = "EUMU";
            $.queryService.update("in_order", rowNew);// 更新整行数据
        }

        var rowLineNew = common.hashMap();
        // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
        var orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("customer_pi_no", row.customer_pi_no).eq("inter_company_po", row.inter_company_po).findAll();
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
            // rowLineNew.customer_pi_no = row.customer_pi_no;
            // rowLineNew.inter_company_po = row.inter_company_po;
            rowLineNew.location = row.location;
            $.queryService.update("in_order_line", rowLineNew);// 更新整行数据
        } else {
            rowLineNew.order_id = rowNew.id;
            rowLineNew.order_no = rowNew.order_no;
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
            rowLineNew.line_mw = row.watts / 1000000;
            rowLineNew.weight = row.weight;
            rowLineNew.volumn = row.volumn;
            rowLineNew.so_tax = row.so_tax;
            rowLineNew.watts = row.watts;
            rowLineNew.release_count = row.release_count;
            rowLineNew.customer_pi_no = row.customer_pi_no;
            rowLineNew.inter_company_po = row.inter_company_po;
            rowLineNew.location = row.location;
            $.queryService.insert("in_order_line", rowLineNew);
        }
        common.update_order_total($, rowNew);
    });
    response.message = common.messageTransportArgs($, "message.order_import.success_message", [rows.length], "导入成功，共{0}条数据。");
}

common.array_find = function (dataArray, channel) {
    for (var index = 0; index < dataArray.length; index++) {
        if (dataArray[index].channel == channel) {
            return dataArray[index];
        }
    }
}

common.order_import_check = function ($, import_data) {
    var lineErrorMsg = "";
    if (import_data.order__channel != "DISTRIBUTION" && import_data.order__channel != "UTILITY") {
        lineErrorMsg += common.messageTransport($, "message.order_import.chanel_check", "CHANEL必须为DISTRIBUTION或UTILITY；");
    }
    var customer_rows = $.queryService.select("md_party").eq("name", import_data.order__customer_name).findAll(); // 查询数据
    if (customer_rows.size() == 1) {
        import_data.order__customer_id = customer_rows[0].id;
    }
    else {
        // 暂时不校验客户
        // lineErrorMsg += "查找客户【" + import_data.order__customer_name + "】出错，未维护客户或维护了相同的客户。";
    }
    // 货代导入非Direct to site delivery需要校验货代，根据货代名称写入货代id
    if (import_data.order__agent_import != "Direct to site delivery") {
        var agent_rows = $.queryService.select("md_party").eq("name", import_data.order__agent_name).findAll(); // 查询数据
        if (agent_rows.size() == 1) {
            import_data.order__agent_id = agent_rows[0].id;
        }
        else {

            lineErrorMsg += common.messageTransportArgs($, "message.order_import.agent_check", [import_data.order__agent_name], "查找货代【{0}】出错，未维护此货代；");
        }
    }
    // channel为Utility时，Releases Batch 必填
    if (import_data.order__business_typechannel == "Utility" && !import_data.releases_batch) {
        lineErrorMsg += common.messageTransport($, "message.order_import.releases_batch_check", "Releases Batch 为空（Channel为Utility时，Releases Batch 必填）");
    }
    // 直发时，为始发港。仓库发，不校验，保存供参考。
    if (import_data.order__lane_type == "direct") {
        var location_rows = $.queryService.select("md_location").eq("name", import_data.location).in("type", "port").findAll(); // 查询港口数据
        if (location_rows.size() == 0) {
            lineErrorMsg += common.messageTransportArgs($, "message.order_import.location_check", [import_data.location], "Location【{0}】校验错误，未维护此地址;");
        }
    }
    return lineErrorMsg;
}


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
    var updateLists = $.jdbcTemplate.queryForList("select sum(pallets) pallets,sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_order_line where order_id = " + orderRow.id + " "); // 查询数据
    orderRow.total_pallets = updateLists[0].pallets;
    orderRow.total_qty = updateLists[0].qty;
    orderRow.total_weight = updateLists[0].weight;
    orderRow.total_mw = updateLists[0].line_mw;
    orderRow.total_volumn = updateLists[0].volumn;
    $.queryService.update("in_order", orderRow);// 更新整行数据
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
        rowOrderNew.opi_no = row.opiNo;
        rowOrderNew.customer_pi_no = row.customerPiNo;
        rowOrderNew.customer_name = row.customerName;
        rowOrderNew.execute_bu = row.executeBu;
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

// 保存订单方法-新增和修改订单是保存
actions.save_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    common.getLogger("***日志示例***").info("msg");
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

// 新增订单附加方法-在新增时给业务最后更新时间默认为当前时间
actions.new_order_save_append = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page",
        value: {
            "data_source": "manual",
            "agent_sys_status": "New",
            "last_update_date": $.now()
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
            "agent_sys_status": "New",
            "lane_type": "Inbound",
            "bu": "EUMU",
            "last_update_date": $.now()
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
            "agent_sys_status": "New",
            "lane_type": "Outbound",
            "bu": "EUMU",
            "last_update_date": $.now()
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
            "agent_sys_status": "New",
            "lane_type": "direct",
            "bu": "EUMU",
            "last_update_date": $.now()
        }
    });
}

//获取海航（HIH）的token，在推送订单给海航时需要的token
common.getHIHToken = function ($) {
    // 查询是否已经有token
    var token_row = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").and("update_date >sysdate-1").find(); // 查询token数据
    if (token_row) {
        return token_row.token;
    }
    else {
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "getHIHToken", common.hashMap());
        result = JSON.parse(result);
        var token = result.data.access_token;
        var token_row_update = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").find(); // 查询token数据
        if (token_row_update) {
            $.queryService.createUpdate("adapter_token").set("token", token).eq("id", token_row_update.id).update();// 更新token数据
        }
        else {
            var token_map = common.hashMap();
            token_map.title = "订单推送海航Token";
            token_map.token = token;
            $.queryService.insert("adapter_token", token_map); // 插入数据
        }
        return token;
    }
}

// token测试方法
actions.token_testing = function ($, namespace, request, response) {
    common.getHIHToken($);
}

// 推送订单给海航(HIH)-使用adapter
actions.in_order_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        // 根据承运商判断，该承运商是否进行了接口对接，目前仅海航进行了对接
        if (row.agent_name == "HIH") {//接口发放
            common.order_push_hih($, row, response);
        } else {//TMS内发放
            $.queryService.createUpdate("in_order").set("status", "Released").set("agent_sys_status", "NoNeedSync").set("agent_sys", "EUTMS").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
            // 更新订单行的已发货数量=数量
            // var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
            // lines.forEach(function (line) {
            //     $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("released_qty", line.qty).eq("id", line.id).update();//更新订单信息
            // });
            // throw common.messageTransportArgs($, "message.order_push.docking_carrier", [row.agent_name], "未对接承运商{0}，请手工发放");
        }
    });
}

// 推送HIH
common.order_push_hih = function ($, row, response) {
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    // var repData = httpRequestResult.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "Released").set("agent_sys_status", "Synchronized").set("agent_sys", "HIH").set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {
        $.queryService.createUpdate("in_order").set("status", "Released").set("agent_sys_status", "SyncFailed").set("agent_sys", "HIH").set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", [jsonObj.message], "推送失败，供应商系统给出的提示：{0}");
        return;
    }
}

// 推送撤销订单给供应商
actions.push_agent_revocation = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        if (row.agent_sys_status == "NoNeedSync" || row.agent_sys_status == "SyncFailed") {// 无需同步、同步失败 时不需要调用接口
            $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "").set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        } else if (row.agent_sys_status == "Synchronized") {
            if (row.agent_name == "HIH") {
                common.order_push_hih_revocation($, row, response);
            } else {
                throw common.messageTransportArgs($, "message.order_push.revocation_docking_carrier", [row.agent_name], "未对接承运商{0}，不能撤销推送。");
            }
        }
        else {
            throw "同步货代系统状态非已同步、同步失败、无需同步，不需要撤销发放。"
        }
    });
}

// 推送撤销订单给海航(HIH)
common.order_push_hih_revocation = function ($, row, response) {
    row.isDelete = "1";//删除标志为1-删除
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    // 更新货代同步标志为未同步
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "撤销推送成功").set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        // 更新订单行的已发货数量=0
        // lines.forEach(function (line) {
        //     $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("released_qty", 0).eq("id", line.id).update();//更新订单信息
        // });
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {//不管撤销同步接口失败与否，都标记为未发放
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "撤销推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", [jsonObj.message], "推送失败，供应商系统给出的提示：{0}");
        return;
    }
}

// 推送订单给海航(HIH)时将订单的map转换为json，在adapter接口配置中使用
common.order_data_toJson = function ($, request, data) {
    var token = "Bearer " + common.getHIHToken($);
    var down_api = common.get_preference($, "LogwireHost", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    // row.opiNo = data.opi_no;
    // row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.workGroup = data.work_group;
    row.executeBu = data.execute_bu;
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
    row.sourceLocationId = data.source_location_id;
    row.sourceLocationName = data.source_location_name;
    row.sourLocationType = data.sour_location_type;
    row.sourStockCode = data.sour_stock_code;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationId = data.dest_location_id;
    row.destLocationName = data.dest_location_name;
    row.destLocationType = data.dest_location_type;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    row.requestReleaseDate = data.request_release_date;
    row.etd = data.etd;
    row.atd = data.atd;
    row.eta = data.eta;
    row.ata = data.ata;
    row.containerType = data.container_type;
    row.totalPallets = data.total_pallets;
    row.dischargeDate = data.discharge_date;
    row.bu = data.bu;
    row.dischargePortId = data.discharge_port_id;
    row.dischargePortName = data.discharge_port_name;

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
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight;
        line_row.volumn = line.volumn;
        line_row.soTax = line.so_tax;
        line_row.customerPiNo = line.customer_pi_no;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.interCompanyPo = line.inter_company_po;
        lineArray.add(line_row);
    });
    row.tmsOrderDetailItemList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        var attachment_row = common.hashMap();
        attachment_row.attachmentLineNo = attachment.attachment_line_no;
        attachment_row.attachmentType = attachment.attachment_type;
        var file_list = attachment.attachment.split("=");
        attachment_row.attachment = down_api + file_list[1];
        attachmentArray.add(attachment_row);
    });
    if (attachmentArray.size() > 0) {
        row.tmsOrderAttachmentItemList = attachmentArray;
    }
    request.bodyText(common.toJson(row), "application/json").header("Authorization", token);
}

// 手工发放订单方法
actions.manual_release = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;

    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var layout_mode = actionData.aux.mode;// 页面的模式，order/orderLine/shipment
    var line_datas;// 明细数据
    var head_datas;
    if (layout_mode == "order") {
        line_datas = actionData.aux.data;
        head_datas = rows;
    } else {
        line_datas = rows;
    }

    // 判断选择的数据每一行的【行数量-已发放数量-本次发放数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    line_datas.forEach(function (row) {
        if (row.order__agent_sys && row.order__agent_sys != "EUTMS") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", [row.order_no], "订单【{0}】已推送承运商，不能再手工发放。")
        }
        release_qty += (row.current_qty || 0);
        if (row.qty - (row.released_qty || 0) - (row.current_qty || 0) <= 0) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", [row.order_line_no], "订单行【{0}】超额发放。")
        }
    });
    // 判断选择的数据的总本次发放数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次发放数量。")
    }

    var layout_type = actionData.aux.type;// 页面的类型，release\merge\add三种
    // 订单详情页面类型为：release，此时点击“发放”按钮，弹出对话框，只能选择相同订单的明细发放，可同时发放多个明细
    // 订单明细页面类型为：merge，此时点击“发放”按钮，弹出对话框，可选择不同订单的明细合并发放，可同时发放多个明细
    // 运单明细页面类型为：add，此时点击“添加”按钮，弹出对话框，可选择相同agent、BU、订单类型、业务类型、运输段类型的订单明细，可同时添加多个明细
    var layout_data = actionData.aux.data;// 运单页面的数据

    if (layout_mode == "shipment" && layout_type == "add") {
        // 字段是否满足发放条件判断
        // 入仓订单和运单需一对一；出仓订单的发货仓需相同。
        line_datas.forEach(function (row) {
            // if (row.order__execute_bu != layout_data.execute_bu) {
            //     throw "执行BU不同，不允许发放";
            // }
            if (row.order__lane_type == "Inbound" && row.order_no != layout_data.order_no) {
                throw "入库订单不能合并发放";
            }
            if (row.order__lane_type != layout_data.order__lane_type) {
                throw "运输段类型不同，不能合并发放";
            }
            if (row.order__agent_id != layout_data.agent_id) {
                throw "货代不同，不能合并发放";
            }
            // if (row.order__order_type != layout_data.order_type) {
            //     throw "订单类型不同，不允许发放";
            // }
            // if (row.order__business_type != layout_data.business_type) {
            //     throw "业务类型不同，不允许发放";
            // }
            // if (row.order__lane_type != layout_data.lane_type) {
            //     throw "运输段类型不同，不允许发放";
            // }
            if (row.order__source_location_id != layout_data.source_location_id) {
                throw "发货地不同，不允许发放";
            }
            // if (row.order__dest_location_id != layout_data.dest_location_id) {
            //     throw "收货地不同，不允许发放";
            // }
        });
    }
    if (layout_type == "merge") {// 合并时需要判断明细对于的订单是否满足合并条件，非合并时，此时的订单相同，因此无需判断订单是否满足合并条件
        // 已第一条数据为基准，判断是否能合并
        var firstRow = line_datas[0];
        line_datas.forEach(function (row) {
            if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
                if (row.order__lane_type == "Inbound" && row.order_no != firstRow.order_no) {
                    throw "入库订单不能合并发放";
                }
                if (row.order__lane_type != firstRow.order__lane_type) {
                    throw "运输段类型不同，不能合并发放";
                }
                if (row.order__agent_name != firstRow.order__agent_name) {
                    throw "货代不同，不允许合并发放";
                }
                // if (row.order__order_type != firstRow.order__order_type) {
                //     throw "订单类型不同，不允许合并发放";
                // }
                // if (row.order__business_type != firstRow.order__business_type) {
                //     throw "业务类型不同，不允许合并发放";
                // }
                // if (row.order__lane_type != firstRow.order__lane_type) {
                //     throw "运输段类型不同，不允许合并发放";
                // }
                if (row.order__source_location_id != firstRow.order__source_location_id) {
                    throw "发货地不同，不允许合并发放";
                }
                // if (row.order__dest_location_id != firstRow.order__dest_location_id) {
                //     throw "收货地不同，不允许合并发放";
                // }
            }
        });
    }
    var rowshipmentNew = common.hashMap();

    if (layout_type == "add") {//从运单页面添加时，更新业务时间
        rowshipmentNew = layout_data;
        rowshipmentNew.last_update_date = $.now();
    }
    else {// 非添加时，需要先创建运单

        rowshipmentNew.data_source = "manual";
        rowshipmentNew.last_update_date = $.now();

        // 订单信息查询和赋值
        var orderRow = $.queryService.select("in_order").eq("order_no", line_datas[0].order__order_no).find(); // 查询数据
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
            throw common.messageTransportArgs($, "message.manual_release.order_not_exist", [row[0].order__order_no], "订单{0}不存在。");
        }
    }
    var lines = common.arrayList();
    line_datas.forEach(function (row) {
        if ((row.current_qty || 0) > 0) {// 本次发放数量大于0，需要生产运单
            var rowLineNew = common.hashMap();
            rowLineNew.data_source = "manual";//手工录入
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
            rowLineNew.qty = row.current_qty;

            lines.add(rowLineNew);
        }
    });
    $.queryService.batchInsert("in_shipment_line", lines);
    // 更新订单的已发放数量和已配载数量；
    line_datas.forEach(function (line) {
        // var shipment_lines = $.jdbcTemplate.queryForList("select sum(qty) qty from tri_in_shipment_line where order_id = " + line.order_id + " "); // 查询所有运单明细的数据，合计数量
        // $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("released_qty", shipment_lines[0].qty).eq("id", line.id).update();//更新订单信息
        $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("loaded_qty", (line.loaded_qty || 0) + line.current_qty).eq("id", line.id).update();
        // $.queryService.createUpdate("in_order").set("agent_sys", "EUTMS").eq("id", line.order_id).update();// 手工发放标记货代系统为EUTMS
    });
    common.update_shipment_total($, rowshipmentNew);
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 更新发放状态
common.update_release_status = function ($, aa, bb) {
    // 检查已发放的数量
    // 已发放的数量包括手工发放的数量和末端发放的数量
    var sql = "select "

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

// 设置订单收获仓库编码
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

// 根据国内运单生产EU订单
actions.cn_shipment_gen_eu = function ($, namespace, request, response) {
    // C条款的销售区域为EU的海运运单，自动生成
    // 只有从中国去欧洲仓备货的运单，可以直接生成欧洲订单；中国直发欧洲客户(不是备货)的运单，需要放货运营手工生成订单。
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        // 订单主表数据
        var rowOrderNew = common.hashMap();
        rowOrderNew.data_source = "TMS-CN";// 数据来源固定值
        rowOrderNew.last_update_date = $.now();

        rowOrderNew.opi_no = row.erp_return_pos;//PO号 
        rowOrderNew.customer_pi_no = row.pi_no;

        rowOrderNew.inco_term = row.inco_term;
        rowOrderNew.customer_id = row.customer_id;
        rowOrderNew.customer_name = row.customer_name;
        rowOrderNew.agent_id = row.carrier_id;
        rowOrderNew.agent_name = row.carrier;// 货代
        rowOrderNew.work_group = row.log_work_group;
        rowOrderNew.order_type = row.order_type;
        rowOrderNew.business_type = row.business_type;
        rowOrderNew.channel = row.channel;
        rowOrderNew.data_source_no = row.shipment_no;// 数据单元业务单号取运单号
        rowOrderNew.source_port_id = row.port_of_source_location_id;
        rowOrderNew.source_port_name = row.port_of_source_location_name;// 国内发货港
        rowOrderNew.ship_line = row.shipowner;// 船东
        rowOrderNew.ship_name = row.ship_name;
        rowOrderNew.voyage_number = row.voyage_number;
        rowOrderNew.bl_no = row.bl_no;
        rowOrderNew.container_no = row.container_no;
        rowOrderNew.seal_no = row.seal_no;
        rowOrderNew.total_mw = row.total_mw;
        rowOrderNew.total_volume = row.volume;
        rowOrderNew.total_qty = row.qty;
        rowOrderNew.total_weight = row.weight;
        $.queryService.insert("in_order", rowOrderNew);

        // 订单货物明细
        var rowLineNew = common.hashMap();
        rowLineNew.order_id = rowOrderNew.id;
        rowLineNew.order_no = rowOrderNew.order_no;
        rowLineNew.data_source = rowOrderNew.data_source;
        rowLineNew.last_update_date = $.now();
        // rowLineNew.releases_batch = row.releasesBatch;
        // rowLineNew.lot_no = row.lotNo;
        // rowLineNew.so_no = row.soNo;
        // rowLineNew.so_line_no = row.soLineNo;
        rowLineNew.product_id = row.product_id;
        rowLineNew.product = row.product;
        rowLineNew.product_category1 = row.product_category1;
        rowLineNew.product_category2 = row.product_category2;
        rowLineNew.product_category3 = row.product_category3;
        rowLineNew.power = row.power;
        rowLineNew.pallets = row.pallets;
        rowLineNew.qty_per_pallet = row.qty_per_pallet;
        rowLineNew.qty = row.qty;
        rowLineNew.line_mw = row.total_mw;
        rowLineNew.weight = row.weight;
        rowLineNew.volumn = row.volumn;
        $.queryService.insert("in_order_line", rowLineNew);// 批量插入数据
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}


// 批量修改SO
actions.batch_modify_so = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("order_id", rows[0].id).update();// 更新数据
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}


// 修改承运商
actions.modify_carrier = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    $.queryService.createUpdate("in_order").set("agent_id", aux.agent_id).set("agent_name", aux.agent_name).set("last_update_date", $.now()).eq("id", rows[0].id).update();// 更新数据
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

actions.send_carrier_email = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    row = rows[0];
    if (carrier && carrier.email) {
        var tos = common.arrayList();//收件人邮箱列表
        tos.add(carrier.email);// 添加收件人邮箱
        var title = "天合光能电子邮件推送承运商";// 邮件标题
        var email_code = $.getStringPreference("天合光能电子邮件推送承运商", "send_carrier_email");// 邮件发送配置
        var tms_url = $.getStringPreference("LogwireHost", "http://172.22.2.118:8080");
        var content = "<p>***公司</p><p/><p>您好！你公司的订单已发放，请登录天合光能TMS系统【" + tms_url + "  】，打开订单查询，或通过链接：【" + tms_url + "/#/l/in_order_search，进行访问。</p><p/><p>发件人：天合光能TMS系统</p><p/><p>此邮件为系统自动发出，请勿直接回复，如有异常可与您专属对接人联系</p>";// 邮件内容设置
        messageEmailService.send(title, content, tos, null, email_code);//标题、内容、收件人、附件、消息配置代码
        response.code = 'refresh';
        response.message = '操作完成';
    }
    else {
        throw "未维护承运商邮箱";
    }

}
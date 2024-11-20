
// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");


// 导入订单和明细
actions.in_order_line_import2 = function ($, namespace, request, response) {

    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户

    var importNew = common.import_head($, request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}

        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRow = $.queryService.select("in_order").eq("opi_no", row.order__opi_no).eq("customer_pi_no", row.order__customer_pi_no).find(); // 
        if (!orderRow) {
            var rowOrderNew = common.hashMap();
            rowOrderNew.data_source = "input";
            rowOrderNew.data_source_no = importNew.import_no;
            rowOrderNew.last_update_date = $.now();
            rowOrderNew.agent_sys_status = "New";
            rowOrderNew.opi_no = row.order__opi_no;
            rowOrderNew.customer_pi_no = row.order__customer_pi_no;
            rowOrderNew.inco_term = row.order__inco_term;
            rowOrderNew.execute_bu = row.order__execute_bu;
            rowOrderNew.customer_name = row.order__customer_name;
            rowOrderNew.agent_name = row.order__agent_name;
            rowOrderNew.order_type = row.order__order_type;
            rowOrderNew.business_type = row.order__business_type;
            rowOrderNew.lane_type = row.order__lane_type;
            rowOrderNew.work_group = row.order__work_group;
            rowOrderNew.owner = row.order__owner;
            rowOrderNew.channel = row.order__channel;
            rowOrderNew.ship_line = row.order__ship_line;
            rowOrderNew.ship_name = row.order__ship_name;
            rowOrderNew.voyage_number = row.order__voyage_number;
            rowOrderNew.container_no = row.order__container_no;
            rowOrderNew.seal_no = row.order__seal_no;
            rowOrderNew.latest_eta = row.order__latest_eta;
            rowOrderNew.original_eta = row.order__original_eta;
            rowOrderNew.source_port_name = row.order__source_port_name;
            rowOrderNew.sour_location_type = row.order__sour_location_type;
            rowOrderNew.source_location_name = row.order__source_location_name;
            rowOrderNew.dest_location_type = row.order__dest_location_type;
            rowOrderNew.dest_location_name = row.order__dest_location_name;
            rowOrderNew.dest_location_contact = row.order__dest_location_contact;
            rowOrderNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
            rowOrderNew.dest_location_contact_email = row.order__dest_location_contact_email;
            rowOrderNew.owner_remark = row.order__owner_remark;
            var check_str = common.complete_order_information($, rowOrderNew);
            if (check_str || check_str != "") {// 如果存在错误信息，则不新增订单
                lineErrorMsg += check_str;
            }
            else {
                $.queryService.insert("in_order", rowOrderNew);
                orderRow = rowOrderNew;
            }
        }
        if (!lineErrorMsg || lineErrorMsg == "") {// 如果不存在错误信息，则继续新增明细数据
            var rowLineNew = common.hashMap();
            // 根据lot_no，so_no，so_line_no判断明细是否已经导入，如果已导入，不允许再次导入
            var orderLineRows = $.queryService.select("in_order_line").eq("lot_no", row.lot_no).eq("so_no", row.so_no).eq("releases_batch", row.releases_batch).findAll();
            if (orderLineRows.size() > 0) {
                lineErrorMsg += "Lot No.【" + row.lot_no + "】SO No.【" + row.so_no + "】releases batch No.【" + row.releases_batch + "】已存在，不能重复导入。";
            } else {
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
                common.update_order_total($, orderRow);
            }
        }

        if (lineErrorMsg || lineErrorMsg != "") {
            failCount++;
        }
        errorMsg += lineErrorMsg;
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "PO【" + row.order__opi_no + "】Container No.【" + row.order__container_no + "】Batch【" + row.releases_batch + "】Lot No.【" + row.lot_no + "】SO No.【" + row.so_no + "】SO Line No.【" + row.so_line_no + "】", lineErrorMsg);//导入记录明细map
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
        throw "无数据";
    }

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}
        common.getLogger("***日志示例***").info("data:" + "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.order__request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.customer_pi_no + "】");
        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRow = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).and(" to_char(request_release_date,'yyyy-mm-dd')='" + common.dateFormart(row.order__request_release_date, "ууyy-mm-dd") + "' ").find(); // 
        if (!orderRow) {
            var rowOrderNew = common.hashMap();
            rowOrderNew.data_source = "input";
            rowOrderNew.data_source_no = importNew.import_no;
            rowOrderNew.last_update_date = $.now();
            rowOrderNew.agent_sys_status = "New";
            rowOrderNew.opi_no = row.order__opi_no;
            rowOrderNew.customer_pi_no = row.order__customer_pi_no;
            rowOrderNew.inco_term = row.order__inco_term;
            rowOrderNew.execute_bu = row.order__execute_bu;
            rowOrderNew.customer_name = row.order__customer_name;
            // rowOrderNew.agent_name = row.order__agent_name;
            rowOrderNew.order_type = row.order__order_type;
            rowOrderNew.business_type = row.order__business_type;
            rowOrderNew.lane_type = row.order__lane_type;
            rowOrderNew.work_group = row.order__work_group;
            rowOrderNew.owner = row.order__owner;
            rowOrderNew.channel = row.order__channel;
            rowOrderNew.ship_line = row.order__ship_line;
            rowOrderNew.ship_name = row.order__ship_name;
            rowOrderNew.voyage_number = row.order__voyage_number;
            rowOrderNew.container_no = row.order__container_no;
            rowOrderNew.seal_no = row.order__seal_no;
            rowOrderNew.latest_eta = row.order__latest_eta;
            rowOrderNew.original_eta = row.order__original_eta;
            rowOrderNew.source_port_name = row.order__source_port_name;
            rowOrderNew.sour_location_type = row.order__sour_location_type;
            rowOrderNew.source_location_name = row.order__source_location_name;
            rowOrderNew.dest_location_type = row.order__dest_location_type;
            rowOrderNew.dest_location_name = row.order__dest_location_name;
            rowOrderNew.dest_location_contact = row.order__dest_location_contact;
            rowOrderNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
            rowOrderNew.dest_location_contact_email = row.order__dest_location_contact_email;
            rowOrderNew.owner_remark = row.order__owner_remark;
            rowOrderNew.request_release_date = row.order__request_release_date;
            rowOrderNew.agent_import = row.order__agent_import;
            rowOrderNew.wms_stock = row.order__wms_stock;
            rowOrderNew.bu = "EUMU";

            if (rowOrderNew.agent_import == "Direct to site delivery") {// 导入时agent填的是Direct to Customer，此时运输段类型lane_type为direct，货代需要通过releases_batch关联国内运单海运段的xxx字段
                rowOrderNew.lane_type = "direct";
            }
            else {
                rowOrderNew.lane_type = "Outbound";
                var agent_array = rowOrderNew.agent_import.split(" ");
                rowOrderNew.agent_name = agent_array[0];
                if (agent_array.length > 1) {
                    rowOrderNew.carrier_name = agent_array[1];
                }
            }
            var check_str = common.complete_order_information($, rowOrderNew);
            if (check_str && check_str != "") {// 如果存在错误信息，则不新增订单，继续执行下一行的数据
                lineErrorMsg += check_str;
            }
            else {
                $.queryService.insert("in_order", rowOrderNew);
                orderRow = rowOrderNew;
            }
        }
        else {
            orderRow.data_source = "input";
            orderRow.data_source_no = importNew.import_no;
            orderRow.last_update_date = $.now();
            orderRow.agent_sys_status = "New";
            orderRow.opi_no = row.order__opi_no;
            orderRow.customer_pi_no = row.order__customer_pi_no;
            orderRow.inco_term = row.order__inco_term;
            orderRow.execute_bu = row.order__execute_bu;
            // orderRow.customer_name = row.order__customer_name;
            // orderRow.agent_name = row.order__agent_name;
            orderRow.order_type = row.order__order_type;
            orderRow.business_type = row.order__business_type;
            orderRow.lane_type = row.order__lane_type;
            orderRow.work_group = row.order__work_group;
            orderRow.owner = row.order__owner;
            // orderRow.channel = row.order__channel;
            orderRow.ship_line = row.order__ship_line;
            orderRow.ship_name = row.order__ship_name;
            orderRow.voyage_number = row.order__voyage_number;
            orderRow.container_no = row.order__container_no;
            orderRow.seal_no = row.order__seal_no;
            orderRow.latest_eta = row.order__latest_eta;
            orderRow.original_eta = row.order__original_eta;
            orderRow.source_port_name = row.order__source_port_name;
            orderRow.sour_location_type = row.order__sour_location_type;
            orderRow.source_location_name = row.order__source_location_name;
            orderRow.dest_location_type = row.order__dest_location_type;
            orderRow.dest_location_name = row.order__dest_location_name;
            orderRow.dest_location_contact = row.order__dest_location_contact;
            orderRow.dest_location_contact_tel = row.order__dest_location_contact_tel;
            orderRow.dest_location_contact_email = row.order__dest_location_contact_email;
            orderRow.owner_remark = row.order__owner_remark;
            // orderRow.request_release_date = row.order__request_release_date;
            // orderRow.agent_import = row.order__agent_import;
            orderRow.wms_stock = row.order__wms_stock;
            orderRow.bu = "EUMU";
            if (orderRow.agent_import == "Direct to site delivery") {// 导入时agent填的是Direct to site delivery，此时运输段类型lane_type为direct，货代需要通过releases_batch关联国内运单海运段的xxx字段
                orderRow.lane_type = "direct";
            }
            else {
                orderRow.lane_type = "Outbound";
                var agent_array = orderRow.agent_import.split(" ");
                orderRow.agent_name = agent_array[0];
                if (agent_array.length > 1) {
                    orderRow.carrier_name = agent_array[1];
                }
            }
            var check_str = common.complete_order_information($, orderRow);
            if (check_str && check_str != "") {// 如果存在错误信息，则不更新订单，执行下一行数据
                lineErrorMsg += check_str;
            }
            else {
                $.queryService.update("in_order", orderRow);// 更新整行数据
            }
        }
        if (orderRow) {
            var rowLineNew = common.hashMap();
            // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
            var orderLineRows = $.queryService.select("in_order_line").eq("order_id", orderRow.id).eq("lot_no", row.lot_no).eq("customer_pi_no", row.customer_pi_no).eq("inter_company_po", row.inter_company_po).findAll();
            if (orderLineRows.size() > 0) {
                // lineErrorMsg += "Lot No.【" + row.lot_no + "】Customer Pi No.【" + row.customer_pi_no + "】已存在，不能重复导入。";
                rowLineNew = orderLineRows[0];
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
                var check_line_str = common.check_order_line($, orderRow, rowLineNew);
                if (check_line_str && check_line_str != "") {// 如果存在错误信息，则不更新订单，执行下一行数据
                    lineErrorMsg += check_line_str;
                }
                else {
                    $.queryService.update("in_order_line", rowLineNew);// 更新整行数据
                }
            } else {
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
                rowLineNew.line_mw = row.watts / 1000000;
                rowLineNew.weight = row.weight;
                rowLineNew.volumn = row.volumn;
                rowLineNew.so_tax = row.so_tax;
                rowLineNew.watts = row.watts;
                rowLineNew.release_count = row.release_count;
                rowLineNew.customer_pi_no = row.customer_pi_no;
                rowLineNew.inter_company_po = row.inter_company_po;
                rowLineNew.location = row.location;
                common.getLogger("***日志示例***").info("row.inter_company_po:" + row.inter_company_po);
                var check_line_str = common.check_order_line($, orderRow, rowLineNew);
                if (check_line_str && check_line_str != "") {// 如果存在错误信息，则不更新订单，执行下一行数据
                    lineErrorMsg += check_line_str;
                }
                else {
                    $.queryService.insert("in_order_line", rowLineNew);
                }
            }
        }
        if (lineErrorMsg && lineErrorMsg != "") {
            failCount++;
        }
        else {
            common.update_order_total($, orderRow);
        }
        errorMsg += lineErrorMsg;
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.order__request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.customer_pi_no + "】", lineErrorMsg);//导入记录明细map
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

common.check_order_line = function ($, order_row, order_line_row) {
    var lineErrorMsg = "";
    // channel为Utility时，Releases Batch 必填
    if (order_row.channel == "Utility" && !order_line_row.releases_batch) {
        lineErrorMsg += "Releases Batch 为空（Channel为Utility时，Releases Batch 必填）;";
    }
    // 直发时，为始发港。仓库发，不校验，保存供参考。
    if (order_row.lane_type == "direct") {
        var Location_rows = $.queryService.select("md_location").eq("name", order_line_row.location).in("type", "port").findAll(); // 查询港口数据
        if (Location_rows.size() == 0) {
            lineErrorMsg += "Location【" + order_line_row.location + "】校验错误，未维护此地址。";
        }
    }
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
    response.code = 'redirect';
    response.data = redirect;
    response.message = '保存成功';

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
    if (rows.size() > 1) {
        response.code = "refresh";
        response.message = "每次只能选择1条数据";
        return;
    }
    rows.forEach(function (row) {
        row.isDelete = "0";
        var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
        row.lines = lines;
        var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
        row.attachments = attachments;
        var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
        // var repData = httpRequestResult.bodyText();
        var jsonObj = JSON.parse(httpRequestResult);
        if (jsonObj.code == "200") {
            $.queryService.createUpdate("in_order").set("agent_sys", "HIH").set("agent_sys_status", "Synchronized").eq("id", row.id).update();
            response.code = "refresh";
            response.message = "推送完成";
            return;
        } else {
            response.code = "refresh";
            response.message = "推送失败，错误提示：" + jsonObj.message;
            return;
        }
    });
}


// 推送撤销订单给海航(HIH)-使用adapter
actions.push_agent_revocation = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 1) {
        response.code = "refresh";
        response.message = "每次只能选择1条数据";
        return;
    }
    rows.forEach(function (row) {
        row.isDelete = "1";//删除标志为1-删除
        var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
        row.lines = lines;
        var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
        row.attachments = attachments;
        var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
        // 更新货代同步标志为未同步
        var jsonObj = JSON.parse(httpRequestResult);
        if (jsonObj.code == "200") {
            $.queryService.createUpdate("in_order").set("agent_sys", "").set("agent_sys_status", "New").eq("id", row.id).update();
            response.code = "refresh";
            response.message = "推送完成";
            return;
        } else {
            response.code = "refresh";
            response.message = "推送失败，错误提示：" + jsonObj.message;
            return;
        }
    });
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
    row.opiNo = data.opi_no;
    row.customerPiNo = data.customer_pi_no;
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

    var layout_type = actionData.aux.type;// 页面的类型，release\merge\add三种
    // 订单详情页面类型为：release，此时点击“发放”按钮，弹出对话框，只能选择相同订单的明细发放，可同时发放多个明细
    // 订单明细页面类型为：merge，此时点击“发放”按钮，弹出对话框，可选择不同订单的明细合并发放，可同时发放多个明细
    // 运单明细页面类型为：add，此时点击“添加”按钮，弹出对话框，可选择相同agent、BU、订单类型、业务类型、运输段类型的订单明细，可同时添加多个明细
    var layout_data = actionData.aux.data;// 页面的数据

    if (layout_type == "add") {
        // 字段是否满足发放条件判断
        rows.forEach(function (row) {
            if (row.order__execute_bu != layout_data.execute_bu) {
                throw "执行BU不同，不允许发放";
            }
            if (row.order__agent_id != layout_data.agent_id) {
                throw "货代不同，不允许发放";
            }
            if (row.order__order_type != layout_data.order_type) {
                throw "订单类型不同，不允许发放";
            }
            if (row.order__business_type != layout_data.business_type) {
                throw "业务类型不同，不允许发放";
            }
            if (row.order__lane_type != layout_data.lane_type) {
                throw "运输段类型不同，不允许发放";
            }
            if (row.order__source_location_id != layout_data.source_location_id) {
                throw "发货地不同，不允许发放";
            }
            if (row.order__dest_location_id != layout_data.dest_location_id) {
                throw "收货地不同，不允许发放";
            }
        });
    }
    if (layout_type == "merge") {
        // 已第一条数据未基准，判断是否能合并
        var firstRow = rows[0];
        rows.forEach(function (row) {
            if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
                if (row.order__execute_bu != firstRow.order__execute_bu) {
                    throw "执行BU不同，不允许合并发放";
                }
                if (row.order__agent_id != firstRow.order__agent_id) {
                    throw "货代不同，不允许合并发放";
                }
                if (row.order__order_type != firstRow.order__order_type) {
                    throw "订单类型不同，不允许合并发放";
                }
                if (row.order__business_type != firstRow.order__business_type) {
                    throw "业务类型不同，不允许合并发放";
                }
                if (row.order__lane_type != firstRow.order__lane_type) {
                    throw "运输段类型不同，不允许合并发放";
                }
                if (row.order__source_location_id != firstRow.order__source_location_id) {
                    throw "发货地不同，不允许合并发放";
                }
                if (row.order__dest_location_id != firstRow.order__dest_location_id) {
                    throw "收货地不同，不允许合并发放";
                }
            }
        });
    }
    var rowshipmentNew = common.hashMap();

    if (layout_type == "add") {
        rowshipmentNew = layout_data;
        rowshipmentNew.last_update_date = $.now();
    }
    else {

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
    }
    var lines = common.arrayList();
    rows.forEach(function (row) {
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
    common.update_shipment_total($, rowshipmentNew)
    response.code = 'refresh';
    response.message = '操作完成';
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
    response.code = 'refresh';
    response.message = '操作完成';
}


// 批量修改SO
actions.batch_modify_so = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("order_id", rows[0].id).update();// 更新数据
    response.code = 'refresh';
    response.message = '操作完成';
}


// 修改承运商
actions.modify_carrier = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    $.queryService.createUpdate("in_order").set("agent_id", aux.agent_id).set("agent_name", aux.agent_name).set("last_update_date", $.now()).eq("id", rows[0].id).update();// 更新数据
    response.code = 'refresh';
    response.message = '操作完成';
}

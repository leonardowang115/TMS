// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");



// 导入订单和明细
actions.eu_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户

    common.getLogger("***日志示例***").info("request.body.aux:" + request.body.aux);

    var importNew = common.hashMap();//导入记录主表map
    importNew.file_name = request.body.aux.fileNames[0].fileName;
    importNew.file_code = request.body.aux.fileNames[0].code;
    var importlines = common.arrayList();// 导入记录明细list

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}

        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRow = $.queryService.select("in_order").eq("order_no", row.order__order_no).find(); // 查询数据
        if (!orderRow) {
            var rowOrderNew = common.hashMap();
            rowOrderNew.data_source = "import";
            rowOrderNew.last_update_date = $.now();
            rowOrderNew.customer_id = row.order__customer_name;
            rowOrderNew.agent_sys_status = "0";
            rowOrderNew.agent_sys = "AGENT";
            rowOrderNew.total_qty = 1;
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
            $.queryService.insert("in_order_query", rowOrderNew);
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


        errorMsg += lineErrorMsg;
        var importLineNew = common.hashMap();//导入记录主表map
        importLineNew.excel_row = row._row_num + 1;
        importLineNew.bill_no = "订单" + row.order__order_no + "明细" + row.order_line_no;
        if (!lineErrorMsg || lineErrorMsg == "") {
            importLineNew.import_status = "SUCCESS";
        }
        else {
            importLineNew.import_status = "FAIL";
        }
        importLineNew.message = lineErrorMsg;
        importlines.add(importLineNew);

    });
    //  导入记录更新
    // 装配导入记录主表数据
    var importRowNew = common.hashMap();
    importRowNew.header = importNew;
    // 装配导入记录明细表数据
    var importLine = common.hashMap();
    importLine.rows = importlines;
    importRowNew.lines = importLine;
    // 插入主表和明细表数据
    $.queryService.insert("in_import_query", importRowNew);

    if (failCount > 0) {
        response.message = "导入完成，共" + rows.length + "条，失败" + failCount + "条。<br/>失败详细信息：" + errorMsg;
    }
    else {
        response.message = "导入完成，共" + rows.length + "条。";
    }
}


/**
 * 获取发送给EU系统的token
 * @param $
 * @param request
 */
common.getHIHToken = function ($, request) {

    var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "getYCToken", common.hashMap());
    result = JSON.parse(result);
    logger.debug('result:' + result.row.token)
    var token = result.row.token;
    return token;
}

// 推送订单
actions.eu_order_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        var lines = $.queryService.select("eu_order_line").eq("order_id", row.id).findAll(); // 查询数据
        // 装配主表数据
        var rowNew = common.hashMap();
        rowNew.header = row;
        // 装配明细表数据
        var line = common.hashMap();
        line.rows = lines;
        rowNew.lines = line;

        common.getLogger("***日志示例***").info("row:" + common.toJson(row));
        $.applicationContext.getBean("AdapterProtocolService").output("eu_order_json", "order_release", rowNew);

    });

    response.code = 'refresh';
    response.message = '操作完成';
}

// 订单手动配载
actions.eu_order_stowage = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;

    var rowshipmentNew = common.hashMap();
    rowshipmentNew.data_source = "hand";
    rowshipmentNew.last_update_date = $.now();
    $.queryService.insert("in_shipment_query", rowshipmentNew);

    var lines = common.arrayList();

    rows.forEach(function (row) {
        var rowLineNew = common.hashMap();
        rowLineNew.shipment_id = rowshipmentNew.id;
        rowLineNew.shipment_no = rowshipmentNew.shipment_no;
        rowLineNew.order_id = row.order_id;
        rowLineNew.order_no = row.order__order_no;
        rowLineNew.order_line_id = row.id;
        rowLineNew.order_line_no = row.order_line_no;
        rowLineNew.power = row.power;
        rowLineNew.pallets = row.pallets;
        rowLineNew.qty_per_pallet = row.qty_per_pallet;
        rowLineNew.line_mw = row.line_mw;
        rowLineNew.weight = row.weight;
        rowLineNew.volumn = row.volumn;
        rowLineNew.qty = row.qty;
        lines.add(rowLineNew);
    });

    common.getLogger("***日志示例***").info("lines:" + common.toJson(lines));
    // // 同时更新订单和订单明细表
    // // 装配主表数据
    // var rowNew = common.hashMap();
    // rowNew.header = rowshipmentNew;
    // // 装配明细表数据
    // var line = common.hashMap();
    // line.rows = lines;
    // rowNew.lines = line;
    // 插入主表和明细表数据

    $.queryService.batchInsert("in_shipment_line", lines)
    response.code = 'refresh';
    response.message = '操作完成';
}
// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");



// 导入订单明细（先实现功能，后续再调整具体需要导入的字段，增加对字段的逻辑判断）
actions.eu_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    // var pageRow = pageRows[0];

    common.getLogger("***日志示例***").info("request.body.aux:" + request.body.aux);

    var importNew = common.hashMap();//导入记录主表map
    importNew.file_name = request.body.aux.fileNames[0].fileName;
    importNew.file_code = request.body.aux.fileNames[0].code;
    var importlines = common.arrayList();// 导入记录明细list

    rows.forEach(function (row) {
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}

        // 判断是否已经有订单，如果已经有则值添加明细，如果没有则明细和订单同时添加 
        var orderRow = $.queryService.select("eu_order").eq("order_no", row.header.order__order_no).find(); // 查询数据
        if (orderRow) {
            var rowLineNew = common.hashMap();
            rowLineNew.order_id = orderRow.id;
            rowLineNew.order_line_no = row.header.order_line_no;
            rowLineNew.release_batch = row.header.release_batch;
            rowLineNew.lot_no = row.header.lot_no;
            rowLineNew.power = row.header.power;
            rowLineNew.watts = row.header.watts;
            $.queryService.insert("eu_order_line", rowLineNew);
        }
        else {
            var rowOrderNew = common.hashMap();
            rowOrderNew.order_no = row.header.order__order_no;
            rowOrderNew.order_type = row.header.order__order_type;
            rowOrderNew.bu = row.header.order__bu;
            rowOrderNew.bl_no = row.header.order__bl_no;
            rowOrderNew.agent = row.header.order__agent;
            rowOrderNew.container_no = row.header.order__container_no;
            rowOrderNew.channel = row.header.order__channel;
            var rowLineNew = common.hashMap();
            rowLineNew.order_line_no = row.header.order_line_no;
            rowLineNew.release_batch = row.header.release_batch;
            rowLineNew.lot_no = row.header.lot_no;
            rowLineNew.power = row.header.power;
            rowLineNew.watts = row.header.watts;
            var lines = common.arrayList();
            lines.add(rowLineNew);

            // 同时更新订单和订单明细表
            // 装配主表数据
            var rowNew = common.hashMap();
            rowNew.header = rowOrderNew;
            // 装配明细表数据
            var line = common.hashMap();
            line.rows = lines;
            rowNew.lines = line;
            // 插入主表和明细表数据
            $.queryService.insert("eu_order_query", rowNew);
        }

        errorMsg += lineErrorMsg;
        var importLineNew = common.hashMap();//导入记录主表map
        importLineNew.excel_row = row.header._row_num + 1;
        importLineNew.bill_no = "订单" + row.header.order__order_no + "明细" + row.header.order_line_no;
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
    $.queryService.insert("eu_import_query", importRowNew);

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


3-3：3^3^3
3=3-3-3：(3^3^3)-3=3^3^3……[(3^3^3)个3]
3=3=3：3^3^3……[(3^3^3)个3]=3-3-3[(3^3^3)个3]
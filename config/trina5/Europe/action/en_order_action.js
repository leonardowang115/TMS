// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 导入订单
actions.eu_order_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    // var pageRow = pageRows[0];
    var aaa = JSON.stringify(rows);
    // common.getLogger("***日志示例***").info("aaaaa:"+aaa);
    rows.forEach(function (row) {
        // row内容示例 :{header={_file_Name=订到导 入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}
        var rowNew = common.hashMap();
        rowNew.bl = row.header.bl;
        rowNew.container = row.header.container;

        $.queryService.insert("eu_order", rowNew);
    });
    if (failCount > 0) {
        response.message = "导入完成，共" + rows.length + "条，失败" + failCount + "条。<br/>失败详细信息：" + errorMsg;
    }
    else {
        response.message = "导入完成，共" + rows.length + "条。";
    }
}

// 导入订单明细（先实现功能，后续再调整具体需要导入的字段，增加对字段的逻辑判断）
actions.eu_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    // var pageRow = pageRows[0];

    common.getLogger("***日志示例***").info("rows:" + rows);
    rows.forEach(function (row) {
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
    });
    if (failCount > 0) {
        response.message = "导入完成，共" + rows.length + "条，失败" + failCount + "条。<br/>失败详细信息：" + errorMsg;
    }
    else {
        response.message = "导入完成，共" + rows.length + "条。";
    }
}

// 推送订单
actions.eu_order_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {

        // common.getLogger("***日志示例***").info("row:" + common.toJson(row));

    });
    $.applicationContext.getBean("AdapterProtocolService").output("eu_order_json", "order_release", rows);
    response.code = 'refresh';
    response.message = '操作完成';
}
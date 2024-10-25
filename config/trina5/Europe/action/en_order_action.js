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
        rowNew.bl = row.head.bl;
        rowNew.container = row.head.container;

        $.queryService.insert("eu_order", rowNew);
    });
    if (failCount > 0) {
        response.message = "导入完成，共" + rows.length + "条，失败" + failCount + "条。<br/>失败详细信息：" + errorMsg;
    }
    else {
        response.message = "导入完成，共" + rows.length + "条。";
    }
}
// 导入订单明细
actions.eu_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    // var pageRow = pageRows[0];
    var aaa = JSON.stringify(rows);
    // common.getLogger("***日志示例***").info("aaaaa:"+aaa);
    rows.forEach(function (row) {
        // row内容示例 :{header={_file_Name=订到导 入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}
        var rowOrderNew = common.hashMap();
        rowOrderNew.order_no = row.head.order__order_no;
        rowOrderNew.order_type = row.head.order__order_type;
        rowOrderNew.bu = row.head.order__bu;
        rowOrderNew.bl_no = row.head.order__bl_no;
        rowOrderNew.agent = row.head.order__agent;
        rowOrderNew.container_no = row.head.order__container_no;
        rowOrderNew.channel = row.head.order__channel;
        $.queryService.insert("eu_order_query", rowOrderNew);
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
        
        common.getLogger("***日志示例***").info("row:"+row);
        
    });
    // $.applicationContext.getBean("AdapterProtocolService").output("eu_order_json", "order_release", rows);
    response.code = 'refresh';
    response.message = '操作完成';
}
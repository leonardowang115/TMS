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
        rowNew.batch = row.head.batch;
        rowNew.product_type = row.head.product_type;
        rowNew.power_class = row.head.power_class;
        rowNew.pallets = row.head.pallets;
        rowNew.quantity_pcs = row.head.quantity_pcs;
        rowNew.volume_watt = row.head.volume_watt;
        rowNew.channel = row.head.channel;
        rowNew.original_eta = row.head.original_eta;
        rowNew.latest_eta = row.head.latest_eta;
        rowNew.unlaoding_date = row.head.unlaoding_date;
        rowNew.eta_warehouse = row.head.eta_warehouse;
        rowNew.actual_inbound_date = row.head.actual_inbound_date;
        rowNew.expected_location = row.head.expected_location;
        rowNew.actual_location = row.head.actual_location;
        rowNew.agent = row.head.agent;
        rowNew.incoterm = row.head.incoterm;
        rowNew.so_number = row.head.so_number;
        rowNew.customer_pi_number = row.head.customer_pi_number;
        rowNew.customer_name = row.head.customer_name;
        rowNew.trina_solar_operator = row.head.trina_solar_operator;
        rowNew.agent_operator = row.head.agent_operator;
        rowNew.destination_country = row.head.destination_country;
        rowNew.release_date = row.head.release_date;
        rowNew.goods_status = row.head.goods_status;
        rowNew.expected_loading_date = row.head.expected_loading_date;
        rowNew.expected_delivery_date = row.head.expected_delivery_date;
        rowNew.actual_loading_date = row.head.actual_loading_date;
        rowNew.actual_delivery_date = row.head.actual_delivery_date;
        rowNew.agent_remarks = row.head.agent_remarks;
        rowNew.cmr_status = row.head.cmr_status;
        rowNew.tms_order = row.head.tms_order;
        rowNew.last_update_time = row.head.last_update_time;
        rowNew.origin_port = row.head.origin_port;
        rowNew.discharge_port = row.head.discharge_port;
        rowNew.ship_line = row.head.ship_line;
        rowNew.marine_vsl_voy = row.head.marine_vsl_voy;
        rowNew.attachment = row.head.attachment;
        rowNew.order_no = row.head.order_no;
        rowNew.remarks = row.head.remarks;
        $.queryService.insert("eu_order", rowNew);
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
        
        // $.applicationContext.getBean("AdapterProtocolService").output("eu_order_json", "order_release", row);
    });
    $.applicationContext.getBean("AdapterProtocolService").output("eu_order_json", "order_release", rows);
    response.code = 'refresh';
    response.message = '操作完成';
}
// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 费用导入
actions.in_invoice_inbound_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户

    var importNew = common.import_head($, "inInvoiceInbound",request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = "";//当前行错误提示
        // row内容示例 :{header={_file_Name=订到导入测试.xlsx, _row_data=[VV004, null, null], bl=VV004, _row_num=2, _sheet_name=欧洲订单导入}}

        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var invoiceRow = $.queryService.select("in_invoice_inbound").eq("order_no", row.order_no).find(); // 暂时根据集装箱号查询查询数据
        if (!rowNew) {
            var rowNew = row;
            rowNew.data_source = "input";
            rowNew.data_source_no = importNew.import_no;
            rowNew.last_update_date = $.now();
            $.queryService.insert("in_invoice_inbound", rowNew);
            invoiceRow = rowNew;
            // 费用信息写入
            var cost_type_rows = $.queryService.select("choice").eq("category", "cost_type_inbound").findAll("value"); // 查询枚举数据
            var costList = common.arrayList();
            cost_type_rows.forEach(function (cost_row) {
                var cost_amount = row.get(cost_row.value + "__amount");
                if (cost_amount || cost_amount > 0) {
                    common.getLogger("***日志示例***").info("cost_amount:" + cost_amount);
                    var itemNew = common.hashMap();
                    itemNew.invoice_id = rowNew.id;
                    itemNew.invoice_bill_no = rowNew.invoice_bill_no;
                    itemNew.invoice_type = rowNew.invoice_type;
                    itemNew.cost_type = cost_row.value;
                    itemNew.amount = cost_amount;
                    itemNew.currency = "EUR";
                    costList.add(itemNew);
                }
            });
            if (costList.size() > 0) {
                $.queryService.batchInsert("in_invoice_item", costList);// 批量插入数据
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
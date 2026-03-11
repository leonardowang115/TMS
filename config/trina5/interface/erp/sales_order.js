function logmsg(msg) {
    common.getLogger("sales_order.js").info(msg);
}
/*执行销售确认时间获取异步任务*/
tasks.sales_order_task = function ($) {
    logmsg("==================sales_order_task==========开始======");
    //var rows = args[0];
//     try {
//         common.build_sales_order_interface($, rows);
//     } catch (e) {
//         logmsg("销售确认时间获接口报错为：" + e.message);
//     }
// }
/**
 * TMS运单汇总表新加销售确认时间字段，字段通过erp接口获取：接口编号：CA2129
 * 查询wms出库记录，wms出库后一步出发接口，通过so到erp获取销售确认时间
 * 测试地址：https://comm-gw-apic.apps.ocp4uat.trinasolar.com/63002172210b96af78f374b9/erp-catalog/ca2129/test/cux3OtmtArSalesOrderV/page
 *
 */
// actions.build_sales_order_interface = function($, namespace, request, response){
    var insert_sales_order_list = common.arrayList();
    var interface_log_map = common.hashMap();
    var fail_flag = false;
    var fail_message = "";
    var resultData = "";
    var responseData = "";
        // 1. 确定查询时间范围 (过去300天)
        var conversion_date_from = common.now().plusDays(-300);
        logmsg("-----查询起始日期: " + conversion_date_from);

        // 2. 查询原始数据
    // 1. 查询数据 (返回的是对象列表，如 [{so: 1105}, {so: 11231}])
    var raw_so_list = $.queryService.select("tm_shipment_loadbox")
        .ge("insert_date", conversion_date_from)
        .findAll("so");

    logmsg("==================raw_so_list 原始数据===================" + common.toJson(raw_so_list));

    // 2. 提取并清洗数据
        var uniqueSoList = common.arrayList();
        if (raw_so_list) {
            raw_so_list.forEach(function(item) {
                // 确保 item.so 存在且不为空
                if (item.so != null && item.so !== "") {
                    var soVal = item.so;
                        uniqueSoList.add(soVal);

                }
            });
        }
        logmsg("==================SO 列表===================" + common.toJson(uniqueSoList));

        // 3. 组装最终参数格式
        var erp_map = common.hashMap();
        erp_map.put("salesOrderList", uniqueSoList);

        logmsg("-----最终组装的请求参数: " + common.toJson(erp_map));

    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "build_sales_order_interface", erp_map);

            logmsg("返回结果为：" + returnToken);
            var datas = returnToken.data || [];

            if (datas && datas.length > 0) {
                datas.forEach(function (data) {
                    try {
                        var insert_sales_order_map = common.hashMap();
                        insert_sales_order_map.put('customer_trx_id', data.customerTrxId);
                        insert_sales_order_map.put('gl_date', data.glDate);
                        insert_sales_order_map.put('sales_order', data.salesOrder);
                        insert_sales_order_map.put('org_id', data.orgId);
                        insert_sales_order_list.add(insert_sales_order_map);
                    } catch (itemError) {
                        logmsg("处理单条数据失败：" + itemError.message);
                        fail_flag = true;
                        fail_message = "数据处理失败：" + itemError.message;
                    }
                });

                if (insert_sales_order_list.size() > 0) {
                    $.queryService.batchInsert("tm_sales_order", insert_sales_order_list);
                }
            }


    // 记录接口日志
    common.insertInterfaceLogCommon ($,"tm_erp_interface_log","build_sales_order_interface","销售确认时间获取",common.toJson(erp_map),JSON.parse(returnToken),"ERP")

}

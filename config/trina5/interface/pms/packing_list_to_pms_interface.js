function logmsg(msg) {
    common.getLogger("**********packing_list_to_pms_interface.js**********").info(msg);
}
// 装箱资料推送PMS接口
common.build_packing_list_to_pms_interface = function($, datas) {
    logmsg("=======packing_list_to_pms_interface=======" + common.toJson(datas));

    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");

    // 只处理第一条数据（根据原代码逻辑）
    var data = datas[0];

    try {
        // 查询关联的行项目数据
        var lines = $.queryService.select("tm_pms_packing_list_join_line")
            .eq("order_base_id", data.id)
            .findAll();
        logmsg("=======lines for order_base_id " + data.id + " =======" + common.toJson(lines));
        // 处理行项目数据
        var processedLines = create_packing_list_lines($, lines);
        // 构建请求数据Map - 直接使用单条数据，不包装在dataList中
        var batch_no = $.queryService.select("tm_srm_shipping_advice").eq("id", data.shipping_advice_id).findAll('batch_no');
        var requestData = common.hashMap(
            "applyNo", data.bl_no, // 提单号
            "proCode", data.project_code, // 项目编码
            "proName", data.project_name, // 项目名称
            "proArea", data.sales_area, // 销售区域
            "batch", batch_no[0].batch_no, // 批次
            "shipNoticeNo", data.sa__shipping_advice_no , // 发货通知单号
            "version", data.version , // 版本号
            "tradeTerms", data.inco_term , // 贸易条款
            "list", processedLines // 明细信息
        );
        logmsg("=====装箱资料参数为========" + common.toJson(requestData));

        // 调用接口服务
        var result = $.getSpringBean("AdapterProtocolService")
            .output("", "packing_list_to_pms_interface", requestData);

        logmsg("接口返回结果===" + result);

        var parsedResult = JSON.parse(result);
        // 记录接口日志
        common.insertInterfaceLogCommon($, "tm_interface_log", "packing_list_to_pms_interface", "装箱资料推PMS接口", common.toJson(requestData), parsedResult, "PMS");

        return parsedResult;

    } catch (error) {
        logmsg("接口调用异常: " + error);
        // 记录错误日志
        common.insertInterfaceLogCommon(
            $, "tm_interface_log", "packing_list_to_pms_interface", "装箱资料推PMS接口-异常", common.toJson(requestData || {}), {error: error.toString()}, "PMS");
        throw error;
    }
};

// 装箱资料明细处理函数
function create_packing_list_lines($, lines) {
    var list = common.arrayList();
    lines.forEach(function(line) {
        try {
            var supplierCode = "";
            // 查询供应商编码，添加空值保护
            var supplierResult = $.queryService.select("md_supplier_query")
                .eq("name", line.supplier)
                .find();
            if (supplierResult && supplierResult.code) {
                supplierCode = supplierResult.code;
                logmsg("=====supplierCode========" + supplierCode);
            } else {
                logmsg("警告: 未找到供应商 " + line.supplier + " 的编码");
            }

            var map = common.hashMap();
            map.put("erp", line.ac_set || ""); // 账套
            map.put("supplier", line.supplier || ""); // 供应商名称
            map.put("supplierCode", supplierCode); // 供应商编码
            map.put("materialCode", line.line__product_name || ""); // 物料编码
            map.put("customsCode", line.line__product_name || ""); // 报关料号
            map.put("spec", line.line__packing_specification || ""); // 规格型号

            // 数量处理，确保数值类型
            var quantity = parseFloat(line.line__qty) || 0;
            logmsg("=====line__qty========" + quantity);
            map.put("totalAmount", quantity); // 实际发运数量
            list.add(map);
        } catch (error) {
            logmsg("处理行项目数据异常: " + error + ", 行数据: " + common.toJson(line));
            // 可以选择继续处理其他行，或者抛出异常
        }
    });
    return list;
}

//测试接口按钮
actions.packing_list_to_pms_interface_ac = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    common.build_packing_list_to_pms_interface ($,rows);

}

// 装箱资料推送PMS接口(发货通知)
common.build_packing_list_to_pms_shipping_interface = function($, datas) {
    logmsg("=======build_packing_list_to_pms_shipping_interface=======" + common.toJson(datas));

    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");

    // 只处理第一条数据（根据原代码逻辑）
    var data = datas[0];

    try {
        // 查询关联的行项目数据
        var lines = $.queryService.select("tm_srm_packing_join_line")
            .eq("sale_notices_id", data.id)
            .findAll();
        logmsg("=======lines for sale_notices_id " + data.id + " =======" + common.toJson(lines));
        // 处理行项目数据
        var processedLines = create_packing_list_shipping_lines($, lines);
        // 构建请求数据Map - 直接使用单条数据，不包装在dataList中
        var requestData = common.hashMap(
            "applyNo", '', // 提单号
            "proCode", data.project_code, // 项目编码
            "proName", data.project_name, // 项目名称
            "proArea", data.sales_area, // 销售区域
            "batch", data.batch_no, // 批次
            "shipNoticeNo", data.shipping_advice_no , // 发货通知单号
            "version", data.version , // 版本号
            "tradeTerms", data.inco_term , // 贸易条款
            "list", processedLines // 明细信息
        );
        logmsg("=====装箱资料参数为========" + common.toJson(requestData));

        // 调用接口服务
        var result = $.getSpringBean("AdapterProtocolService")
            .output("", "packing_list_to_pms_interface", requestData);

       logmsg("接口返回结果===" + result);

        var parsedResult = JSON.parse(result);
        //记录接口日志
        common.insertInterfaceLogCommon($, "tm_interface_log", "packing_list_to_pms_interface", "装箱资料推PMS接口", common.toJson(requestData), parsedResult, "PMS");

       return parsedResult;

    } catch (error) {
        logmsg("接口调用异常: " + error);
        // 记录错误日志
        common.insertInterfaceLogCommon(
            $, "tm_interface_log", "packing_list_to_pms_interface", "装箱资料推PMS接口-异常", common.toJson(requestData || {}), {error: error.toString()}, "PMS");
        throw error;
    }
};

// 装箱资料明细处理函数
function create_packing_list_shipping_lines($, lines) {
    logmsg("=======create_packing_list_shipping_lines=======" + common.toJson(lines));
    var list = common.arrayList();
    lines.forEach(function(line) {
        try {
            var supplierCode = "";
            // 查询供应商编码，添加空值保护
            var supplierResult = $.queryService.select("md_supplier_query")
                .eq("name", line.supplier)
                .find();
            if (supplierResult && supplierResult.code) {
                supplierCode = supplierResult.code;
                logmsg("=====supplierCode========" + supplierCode);
            } else {
                logmsg("警告: 未找到供应商 " + line.supplier + " 的编码");
            }

            var map = common.hashMap();
            map.put("erp", line.new_ac_set || ""); // 账套
            map.put("supplier", line.supplier || ""); // 供应商名称
            map.put("supplierCode", supplierCode); // 供应商编码
            map.put("materialCode", line.line__product_name || ""); // 物料编码
            map.put("customsCode", line.line__product_name || ""); // 报关料号
            map.put("spec", line.line__packing_specification || ""); // 规格型号

            // 数量处理，确保数值类型
            var quantity = parseFloat(line.line__qty) || 0;
            logmsg("=====line__qty========" + quantity);
            map.put("totalAmount", quantity); // 实际发运数量
            list.add(map);
        } catch (error) {
            logmsg("处理行项目数据异常: " + error + ", 行数据: " + common.toJson(line));
            // 可以选择继续处理其他行，或者抛出异常
        }
    });
    return list;
}
//测试接口按钮
actions.packing_list_to_pms_shipping_interface_ac = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    common.build_packing_list_to_pms_shipping_interface ($,rows);

}
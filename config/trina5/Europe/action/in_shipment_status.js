
// 接口接收运单事件更新-adapter
actions.in_shipment_status_update = function ($, namespace, request, response) {
    var url = "/interface/adapter/in_shipment_update"; //请求地址，com后面部分
    var sys_cfg = common.interface_sign_check($, request, url, "in_shipment_update");
    var data_source = sys_cfg.code;

    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    response.code == "200";
    var message = "";
    bodys.forEach(function (row) {
        // 判断运单号是否已经在EU-TMS中存在

        var shipment_row = $.queryService.select("in_shipment").eq("agent_shipment_no", row.agentShipmentNo).find(); // 根据供应商运单号查询数据
        var shipment_line_row;
        if (row.agentShipmentNo && row.agentShipmentNo != "") {
            shipment_line_row = $.queryService.select("in_shipment_line").eq("agent_shipment_no", row.agentShipmentNo).eq("agent_shipment_line_no", row.agentShipmentLineNo).find();
        }
        if (shipment_row) {
            var rowLineNew = common.hashMap();

            rowLineNew.data_source = data_source;//数据来源接口中提供
            rowLineNew.shipment_id = shipment_row.id;
            rowLineNew.shipment_no = shipment_row.shipment_no;
            rowLineNew.shipment_line_id = shipment_line_row.id;
            rowLineNew.shipment_line_no = shipment_line_row.shipment_no;
            rowLineNew.agent_shipment_no = row.agentShipmentNo;
            rowLineNew.agent_shipment_line_no = row.agentShipmentLineNo;
            rowLineNew.event_name = row.eventName;
            rowLineNew.agent_remark = row.agentRemark || null;
            rowLineNew.event_date1 = row.eventDate1 || null;
            rowLineNew.event_date2 = row.eventDate2 || null;
            rowLineNew.event_date3 = row.eventDate3 || null;
            rowLineNew.event_date4 = row.eventDate4 || null;
            rowLineNew.event_date5 = row.eventDate5 || null;
            rowLineNew.event_string1 = row.eventString1 || null;
            rowLineNew.event_string2 = row.eventString2 || null;
            rowLineNew.event_string3 = row.eventString3 || null;
            rowLineNew.event_string4 = row.eventString4 || null;
            rowLineNew.event_string5 = row.eventString5 || null;
            rowLineNew.event_number1 = row.eventNumber1 || null;
            rowLineNew.event_number2 = row.eventNumber2 || null;
            rowLineNew.event_number3 = row.eventNumber3 || null;
            rowLineNew.event_number4 = row.eventNumber4 || null;
            rowLineNew.event_number5 = row.eventNumber5 || null;
            rowLineNew.is_last = "1";
            $.queryService.insert("in_shipment_status", rowLineNew);
            $.queryService.createUpdate("in_shipment_status").set("is_last", "0").eq("shipment_id", rowLineNew.shipment_id).eq("agent_shipment_line_no", rowLineNew.agent_shipment_line_no).ne("id", rowLineNew.id).eq("is_last", "1").update();// 更新数据
            // 更新调度单或调度单明细
            // 查询节点字段配置
            var config_row = $.queryService.select("in_shipment_status_config").eq("event_name", row.eventName).find(); // 根据供应商运单号查询数据
            if (config_row) {
                if (config_row.agent_remark) { shipment_row.put(config_row.agent_remark, row.agentRemark); }
                if (config_row.event_date1) { shipment_row.put(config_row.event_date1, row.eventDate1); }
                if (config_row.event_date2) { shipment_row.put(config_row.event_date2, row.eventDate2); }
                if (config_row.event_date3) { shipment_row.put(config_row.event_date3, row.eventDate3); }
                if (config_row.event_date4) { shipment_row.put(config_row.event_date4, row.eventDate4); }
                if (config_row.event_date5) { shipment_row.put(config_row.event_date5, row.eventDate5); }
                if (config_row.event_string1) { common.update_pod($, config_row.event_string1, row.eventString1, shipment_row, shipment_line_row); }
                if (config_row.event_string2) { common.update_pod($, config_row.event_string2, row.eventString2, shipment_row, shipment_line_row); }
                if (config_row.event_string3) { common.update_pod($, config_row.event_string3, row.eventString3, shipment_row, shipment_line_row); }
                if (config_row.event_string4) { common.update_pod($, config_row.event_string4, row.eventString4, shipment_row, shipment_line_row); }
                if (config_row.event_string5) { common.update_pod($, config_row.event_string5, row.eventString5, shipment_row, shipment_line_row); }
                if (config_row.event_number1) { common.update_pod($, config_row.event_number1, row.eventNumber1, shipment_row, shipment_line_row); }
                if (config_row.event_number2) { common.update_pod($, config_row.event_number2, row.eventNumber2, shipment_row, shipment_line_row); }
                if (config_row.event_number3) { common.update_pod($, config_row.event_number3, row.eventNumber3, shipment_row, shipment_line_row); }
                if (config_row.event_number4) { common.update_pod($, config_row.event_number4, row.eventNumber4, shipment_row, shipment_line_row); }
                if (config_row.event_number5) { common.update_pod($, config_row.event_number5, row.eventNumber5, shipment_row, shipment_line_row); }
                $.queryService.update("in_shipment", shipment_row);// 更新整行数据
                if (shipment_line_row) {// 判断是否配置了明细字段，判断接口是否传输了货代明细单号
                    $.queryService.update("in_shipment_line", shipment_line_row);// 更新整行数据
                }
            }
        }
        else {
            response.code = "data";
            var data = common.hashMap();
            data.code = "400";
            data.success = false;
            data.put("message", "供应商运单没有推送到TMS。");
            response.setData(data);
        }
    });
    if (response.code == "200") {
        response.message = "接口处理数据成功";
    }
    else {
        response.code = "data";
        var data = common.hashMap();
        data.code = "200";
        data.success = true;
        data.put("message", "请求成功");
        response.setData(data);
    }
}
// 更新pdo信息到运单及明细
common.update_pod = function ($, column_name, column_value, shipment_row, shipment_line_row) {
    var column_name_array = column_name.split(".");
    if (column_name_array.length == 2 && shipment_line_row) {// 判断是否配置了明细字段，判断接口是否传输了货代明细单号
        shipment_line_row.put(column_name_array[1], column_value);// 更新明细字段
        if (column_value && column_name_array[1] == "pod_file_url") {
            var file_code = common.downloadFileByUrl($, column_value);
            shipment_line_row.put("pod_file", file_code);// 更新明细字段
        }
    } else {
        shipment_row.put(column_name, column_value);
        if (column_name == "expected_inbound_wh_name" || column_name == "actual_inbound_wh_name") {
            common.update_shipment_status_warehouse($, column_name, shipment_row);
        }
    }
}

// 更新运单事件仓库ID、CODE信息
common.update_shipment_status_warehouse = function ($, column_name, shipment_row) {
    var lineErrorMsg = "";
    if (column_name == "expected_inbound_wh_name") {
        // 根据地址名称写入地相关信息
        var expected_rows = $.queryService.select("md_location").eq("name", shipment_row.expected_inbound_wh_name).eq("type", "warehouse").findAll(); // 查询数据
        if (expected_rows.size() == 1) {
            shipment_row.expected_inbound_wh_id = expected_rows[0].id;//预期入仓仓库ID
            shipment_row.expected_inbound_wh_code = expected_rows[0].code;//预期入仓仓库代码
        }
        else {
            lineErrorMsg += "查找预期入仓仓库【" + shipment_row.expected_inbound_wh_name + "】出错，未维护仓库或维护了相同的仓库。";
        }
    }
    else if (column_name == "actual_inbound_wh_name") {
        // 根据地址名称写入地相关信息
        var actual_rows = $.queryService.select("md_location").eq("name", shipment_row.actual_inbound_wh_name).eq("type", "warehouse").findAll(); // 查询数据
        if (actual_rows.size() == 1) {
            shipment_row.actual_inbound_wh_id = actual_rows[0].id;//实际入仓仓库ID
            shipment_row.actual_inbound_wh_code = actual_rows[0].code;//实际入仓仓库代码
        }
        else {
            lineErrorMsg += "查找实际入仓仓库【" + shipment_row.actual_inbound_wh_name + "】出错，未维护仓库或维护了相同的仓库。";
        }
    }
}

// 接口接收运单事件更新-httphandler
httpHandlers.update_shipment_status = function ($, httpRequest, httpResponse) {
    var paramsMap = common.hashMap();
    paramsMap.put("$", $);
    paramsMap.put("httpRequest", httpRequest);
    paramsMap.put("httpResponse", httpResponse);
    // var returnMap = _analysisJs(paramsMap, "skuMaterialJoinInput");
    // if (returnMap.flag) {
    //     returnMap.result;
    // }
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);// 获取body json
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8");
    // var jsonTree = common.fromJson(bodyJson);// json转对象
    var jsonTree = JSON.parse(bodyJson);// json转对象
    var response = common.hashMap();//响应数据
    response.put("success", true);
    response.put("message", "");
    response.put("dateTime", $.now());
    //集合
    var statusList = common.arrayList();
    // common.getLogger("***日志示例***").info("bodyJson:" + bodyJson);
    jsonTree.forEach(function (row) {
        // common.getLogger("***日志示例***").info("row:" + row);
        var statusMap = common.hashMap();
        var shipmentRow = $.queryService.select("in_shipment").eq("shipment_no", row.shipmentNo).find();
        if (shipmentRow) {
            statusMap.shipment_no = row.shipmentNo;
            statusMap.shipment_id = shipmentRow.id;
            statusMap.carrier_shipment_no = row.carrierShipmentMo;
            statusMap.carrier_shipment_line_no = row.carrierShipmenLineNo;
            statusMap.agent_remark = row.agentRemark;

            statusMap.data_source = "httpHandlers test";
            statusMap.event_name = row.eventName;
            statusList.add(statusMap);
        }
        else {
            response.message = "未找到运单【" + row.shipmentNo + "】";
        }
    });
    $.queryService.batchInsert("in_shipment_status", statusList);

    httpResponse.addHeader('Content-Type', 'application/json;charset=UTF-8');

    httpResponse.writer.println(common.toJson(response));
};
httpHandlers.update_shipment_status.user = 'DEFAULT.YHG';
httpHandlers.update_shipment_status.path = '/update_shipment_status';

// 添加“运单事件”方法
actions.in_shipment_add_event = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    var newMap = aux;
    newMap.data_source = "manual";
    // newMap.shipment_id = rows[0].id;
    // newMap.shipment_no = rows[0].shipment_no;
    // newMap.agent_shipment_no = rows[0].agent_shipment_no;
    newMap.is_last = "1";
    $.queryService.insert("in_shipment_status", newMap); // 插入数据
    if (newMap.shipment_line_id) {
        $.queryService.createUpdate("in_shipment_status").set("is_last", "0").eq("shipment_id", newMap.shipment_id).eq("event_name", newMap.event_name).eq("shipment_line_id", newMap.shipment_line_id).ne("id", newMap.id).eq("is_last", "1").update();// 更新数据
    } else {
        $.queryService.createUpdate("in_shipment_status").set("is_last", "0").eq("shipment_id", newMap.shipment_id).eq("event_name", newMap.event_name).ne("id", newMap.id).eq("is_last", "1").update();// 更新数据
    }
    var shipment = $.queryService.select("in_shipment").eq("id", newMap.shipment_id).find(); // 查询数据
    var line = $.queryService.select("in_shipment_line").eq("id", newMap.shipment_line_id).find();
    common.event_update_shipment($, shipment, line, newMap);
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 事件更新运单
common.event_update_shipment = function ($, shipment, line, row) {
    // 更新调度单或调度单明细
    // 查询节点字段配置
    var config_row = $.queryService.select("in_shipment_status_config").eq("event_name", row.event_name).find(); // 根据供应商运单号查询数据
    if (config_row) {
        if (config_row.agent_remark) { shipment.put(config_row.agent_remark, row.agent_remark); }
        if (config_row.event_date1) { shipment.put(config_row.event_date1, row.event_date1); }
        if (config_row.event_date2) { shipment.put(config_row.event_date2, row.event_date2); }
        if (config_row.event_date3) { shipment.put(config_row.event_date3, row.event_date3); }
        if (config_row.event_date4) { shipment.put(config_row.event_date4, row.event_date4); }
        if (config_row.event_date5) { shipment.put(config_row.event_date5, row.event_date5); }
        if (config_row.event_string1) { common.update_pod($, config_row.event_string1, row.event_string1, shipment, line); }
        if (config_row.event_string2) { common.update_pod($, config_row.event_string2, row.event_string2, shipment, line); }
        if (config_row.event_string3) { common.update_pod($, config_row.event_string3, row.event_string3, shipment, line); }
        if (config_row.event_string4) { common.update_pod($, config_row.event_string4, row.event_string4, shipment, line); }
        if (config_row.event_string5) { common.update_pod($, config_row.event_string5, row.event_string5, shipment, line); }
        if (config_row.event_number1) { common.update_pod($, config_row.event_number1, row.event_number1, shipment, line); }
        if (config_row.event_number2) { common.update_pod($, config_row.event_number2, row.event_number2, shipment, line); }
        if (config_row.event_number3) { common.update_pod($, config_row.event_number3, row.event_number3, shipment, line); }
        if (config_row.event_number4) { common.update_pod($, config_row.event_number4, row.event_number4, shipment, line); }
        if (config_row.event_number5) { common.update_pod($, config_row.event_number5, row.event_number5, shipment, line); }
        $.queryService.update("in_shipment", shipment);// 更新整行数据
        if (line) {// 判断是否配置了明细字段，判断接口是否传输了货代明细单号
            $.queryService.update("in_shipment_line", line);// 更新整行数据
        }
    }
}

// 查询最新事件数据
actions.query_last = function ($, namespace, request, response) {
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    var aux = actionData.aux;
    var data = $.queryService.select("in_shipment_status_query").eq("is_last", "1").eq("shipment_id", aux.shipment_id).findAll(); // 查询数据
    common.getLogger("***日志示例***").info("data:" + common.toJson(data));
    response.code = "dataset_set";
    response.appendData({
        name: "in_shipment_status_innersearch",
        value: {
            'rows': data
        }
    });
    response.message = '查询成功';
}
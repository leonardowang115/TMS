// 保存运单方法-暂时没有使用
actions.save_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;

    var shipment_id = "";
    rows.forEach(function (row) {
        if (row.header.id) {//如果已经ID，则表示此单需要更新，如果没有，则需要新增
            shipment_id = row.header.id;
            row.header.last_update_date = $.now();
            $.queryService.update("in_shipment_query", row);// 更新整行数据
        }
        else {
            var rowHeaderNew = row.header;
            $.queryService.insert("in_shipment", rowHeaderNew);
            shipment_id = rowHeaderNew.id;
            var lineList = common.arrayList();
            row.lines.rows.forEach(function (line) {
                var rowLineNew = line;
                rowLineNew.shipment_id = rowHeaderNew.id;
                rowLineNew.shipment_no = rowHeaderNew.shipment_no;
                rowLineNew.last_update_date = $.now();
                lineList.add(rowLineNew);
            });
            $.queryService.batchInsert("in_shipment_line", lineList);// 批量插入数据
            var statusList = common.arrayList();
            row.status.rows.forEach(function (statu) {
                var rowStatusNew = statu;
                rowStatusNew.shipment_id = rowHeaderNew.id;
                rowStatusNew.shipment_no = rowHeaderNew.shipment_no;
                statusList.add(rowStatusNew);
            });
            $.queryService.batchInsert("in_shipment_status", statusList);// 批量插入数据
        }
    });

    var redirect = { path: '/l/in_shipment_page/edit?id=' + shipment_id }
    response.code = 'redirect';
    response.data = redirect;
    response.message = '保存成功';
}

// 接口接收运单数据
actions.in_shipment_insert = function ($, namespace, request, response) {
    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    var message = ""

    var datas = common.arrayList();//存放处理的信息
    // datas数据结构
    // datas[rowNum].agentShipmentNo 存放本条货代运单号
    // datas[rowNum].message 存放本条货代运单号处理情况，有失败、删除、更新、新增
    // datas[rowNum].deleteLineNo 存放本次删除的明细，删除在TMS中有的但在本次接口未传的货代运单行号
    // datas[rowNum].lines[lineNum].agentShipmentLineNo 存放本条货代运单行号
    // datas[rowNum].lines[lineNum].message 存放本条货代运单行号处理情况，有失败、删除、更新、新增

    bodys.forEach(function (row) {
        var dataMap = common.hashMap();//存放本条货代运单号
        dataMap.agentShipmentNo = row.agentShipmentNo;
        var dataLines = common.arrayList();//存放本条货代运单行信息
        if (row.isDelete == "1") {
            $.queryService.delete("in_shipment_query").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", row.dataSource).execute();// 删除运单数据
            $.queryService.delete("in_shipment_line").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", row.dataSource).execute();// 删除运单明细数据
            $.queryService.delete("in_shipment_status").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", row.dataSource).execute();// 删除运单明细数据
            dataMap.message = "删除" + row.dataSource + "单据【" + row.agentShipmentNo + "】成功；";
            message += "删除" + row.dataSource + "单据【" + row.agentShipmentNo + "】成功；";
        }
        else {
            var shmList = $.queryService.select("in_shipment_query").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", row.dataSource).findAll(); // 查询数据，EU是否已经生成运单，如果已经生成运单，则更新明细
            if (shmList.size() > 0) {
                var rowNew = shmList[0];
                // 更新运单数据

                rowNew.transport_mode = row.transportMode;//
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty;
                rowNew.total_volumn = row.totalVolumn;
                rowNew.total_weight = row.totalWeight;
                rowNew.total_mw = row.totalMw;

                rowNew.source_location_name = row.sourLocationName;
                rowNew.sour_location_type = row.sourLocationType;
                rowNew.sour_stock_code = row.sourStockCode;
                rowNew.sour_location_country = row.sourLocationCountry;
                rowNew.sour_location_postal = row.sourLocationPostal;
                rowNew.sour_location_description = row.sourLocationDescription;

                rowNew.dest_location_name = row.destLocationName;
                rowNew.dest_location_type = row.destLocationType;
                rowNew.dest_stock_code = row.destStockCode;
                rowNew.dest_location_country = row.destLocationCountry;
                rowNew.dest_location_postal = row.destLocationPostal;
                rowNew.dest_location_description = row.destLocationDescription;
                rowNew.agent_remark = row.agentRemark;
                $.queryService.update("in_shipment", rowNew);// 更新整行数据

                var lineNoList = common.arrayList();
                // 如果已经有主单，更新明细
                // 判断明细是否已经存在，如果已经存在，则清除明细上相关的POD信息，需要重新发送一次节点数据；
                row.lines.forEach(function (line) {
                    var datalineMap = common.hashMap();//存放处理的信息
                    datalineMap.agentShipmentLineNo = line.agentShipmentLineNo;
                    lineNoList.add(line.agentShipmentLineNo);
                    var shmlineRow = $.queryService.select("in_shipment_line").eq("shipment_id", rowNew.id).eq("agent_shipment_line_no", line.agentShipmentLineNo).find(); // 查询数据，EU是否已经生成运单，入如果已经生成运单，则更新明细
                    if (shmlineRow) {
                        shmlineRow.agent_shipment_no = rowNew.agent_shipment_no;
                        shmlineRow.agent_shipment_line_no = line.agentShipmentLineNo;
                        shmlineRow.qty = line.qty;
                        shmlineRow.pod_file_url = null;
                        shmlineRow.pod_file = null;
                        shmlineRow.sign_qty = null;
                        $.queryService.update("in_shipment_line", shmlineRow);// 更新整行数据

                        datalineMap.message = "更新数据【" + line.agentShipmentLineNo + "】成功"
                    } else {//新增行
                        var rowLineNew = common.hashMap();
                        rowLineNew.order_line_no = line.orderLineNo;
                        rowLineNew.shipment_id = rowNew.id;
                        rowLineNew.shipment_no = rowNew.shipment_no;
                        rowLineNew.agent_shipment_no = rowNew.agent_shipment_no;
                        rowLineNew.agent_shipment_line_no = line.agentShipmentLineNo;
                        rowLineNew.last_update_date = $.now();
                        rowLineNew.data_source = "interface test";
                        rowLineNew.qty = line.qty;

                        // 订单行信息查询和赋值
                        var orderLineRow = $.queryService.select("in_order_line_query").eq("order_line_no", line.orderLineNo).find(); // 查询数据
                        if (orderLineRow) {
                            rowLineNew.order_id = orderLineRow.order_id;
                            rowLineNew.order_no = orderLineRow.order__order_no;
                            rowLineNew.order_line_id = orderLineRow.id;
                            rowLineNew.releases_batch = orderLineRow.releases_batch;
                            rowLineNew.lot_no = orderLineRow.lot_no;
                            rowLineNew.so_no = orderLineRow.so_no;
                            rowLineNew.so_line_no = orderLineRow.so_line_no;
                            rowLineNew.product_id = orderLineRow.product_id;
                            rowLineNew.product = orderLineRow.product;
                            rowLineNew.product_category1 = orderLineRow.product_category1;
                            rowLineNew.product_category2 = orderLineRow.product_category2;
                            rowLineNew.product_category3 = orderLineRow.product_category3;
                            rowLineNew.power = orderLineRow.power;
                            rowLineNew.pallets = orderLineRow.pallets;
                            rowLineNew.qty_per_pallet = orderLineRow.qty_per_pallet;
                            rowLineNew.line_mw = orderLineRow.power * rowLineNew.qty / 1000000;
                            rowLineNew.weight = orderLineRow.weight;
                            rowLineNew.volumn = orderLineRow.volumn;
                        }
                        else {
                            response.code = '400';
                            response.message = "推送单据失败，订单行号【" + line.orderLineNo + "】不存在。";
                            return;
                        }
                        $.queryService.insert("in_shipment_line", rowLineNew);
                        datalineMap.message = "新增数据【" + line.agentShipmentLineNo + "】成功";
                    }
                    dataLines.add(datalineMap);
                });
                dataMap.deleteLineNo = $.queryService.select("in_shipment_line").eq("shipment_id", rowNew.id).notIn("agent_shipment_line_no", lineNoList).findAll("agent_shipment_line_no"); // 查询数据

                // 更新和新增处理完毕，需要删除没有的明细
                $.queryService.delete("in_shipment_line").eq("shipment_id", rowNew.id).notIn("agent_shipment_line_no", lineNoList).execute();// 删除数据

                dataMap.message = "更新单据【" + row.agentShipmentNo + "】成功；";
                message += "更新单据【" + row.agentShipmentNo + "】成功；";
            }
            else {
                var rowNew = common.hashMap();
                rowNew.data_source = row.dataSource;
                rowNew.last_update_date = $.now();
                rowNew.transport_mode = row.transportMode;
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty;
                rowNew.total_volumn = row.totalVolumn;
                rowNew.total_weight = row.totalWeight;
                rowNew.total_mw = row.totalMw;
                rowNew.agent_shipment_no = row.agentShipmentNo;
                rowNew.agent_remark = row.agentRemark;

                rowNew.source_location_name = row.sourLocationName;
                rowNew.sour_location_type = row.sourLocationType;
                rowNew.sour_stock_code = row.sourStockCode;
                rowNew.sour_location_country = row.sourLocationCountry;
                rowNew.sour_location_postal = row.sourLocationPostal;
                rowNew.sour_location_description = row.sourLocationDescription;

                rowNew.dest_location_name = row.destLocationName;
                rowNew.dest_location_type = row.destLocationType;
                rowNew.dest_stock_code = row.destStockCode;
                rowNew.dest_location_country = row.destLocationCountry;
                rowNew.dest_location_postal = row.destLocationPostal;
                rowNew.dest_location_description = row.destLocationDescription;

                // 订单信息查询和赋值
                var orderRow = $.queryService.select("in_order").eq("order_no", row.lines[0].orderNo).find(); // 查询数据
                if (orderRow) {
                    rowNew.execute_bu = orderRow.execute_bu;
                    rowNew.agent_id = orderRow.agent_id;
                    rowNew.agent_name = orderRow.agent_name;
                    rowNew.order_type = orderRow.order_type;
                    rowNew.business_type = orderRow.business_type;
                    rowNew.lane_type = orderRow.lane_type;
                    rowNew.work_group = orderRow.work_group;
                    rowNew.truck_no = orderRow.truck_no;
                    rowNew.driver_name = orderRow.driver_name;
                    rowNew.driver_phone = orderRow.driver_phone;
                    rowNew.source_location_id = orderRow.source_location_id;
                    rowNew.source_location_name = orderRow.source_location_name;
                    rowNew.sour_stock_code = orderRow.source_stock_code;
                    rowNew.dest_location_id = orderRow.dest_location_id;
                    rowNew.dest_location_contact = orderRow.dest_location_contact;
                    rowNew.dest_location_contact_tel = orderRow.dest_location_contact_tel;
                    rowNew.dest_location_contact_email = orderRow.dest_location_contact_email;
                    $.queryService.insert("in_shipment", rowNew);
                }
                else {
                    response.code = '400';
                    response.message = "推送失败，订单号【" + row.lines[0].orderNo + "】不存在。";
                    return;
                }
                // var lines = common.arrayList();
                row.lines.forEach(function (line) {
                    var datalineMap = common.hashMap();//存放处理的信息
                    datalineMap.agentShipmentLineNo = line.agentShipmentLineNo;

                    var rowLineNew = common.hashMap();
                    rowLineNew.order_line_no = line.orderLineNo;
                    rowLineNew.shipment_id = rowNew.id;
                    rowLineNew.shipment_no = rowNew.shipment_no;
                    rowLineNew.agent_shipment_no = rowNew.agent_shipment_no;
                    rowLineNew.agent_shipment_line_no = line.agentShipmentLineNo;
                    rowLineNew.last_update_date = $.now();
                    rowLineNew.data_source = row.dataSource;
                    rowLineNew.qty = line.qty;

                    // 订单行信息查询和赋值
                    var orderLineRow = $.queryService.select("in_order_line_query").eq("order_line_no", line.orderLineNo).find(); // 查询数据
                    if (orderLineRow) {
                        rowLineNew.order_id = orderLineRow.order_id;
                        rowLineNew.order_no = orderLineRow.order__order_no;
                        rowLineNew.order_line_id = orderLineRow.id;
                        rowLineNew.releases_batch = orderLineRow.releases_batch;
                        rowLineNew.lot_no = orderLineRow.lot_no;
                        rowLineNew.so_no = orderLineRow.so_no;
                        rowLineNew.so_line_no = orderLineRow.so_line_no;
                        rowLineNew.product_id = orderLineRow.product_id;
                        rowLineNew.product = orderLineRow.product;
                        rowLineNew.product_category1 = orderLineRow.product_category1;
                        rowLineNew.product_category2 = orderLineRow.product_category2;
                        rowLineNew.product_category3 = orderLineRow.product_category3;
                        rowLineNew.power = orderLineRow.power;
                        rowLineNew.pallets = orderLineRow.pallets;
                        rowLineNew.qty_per_pallet = orderLineRow.qty_per_pallet;
                        rowLineNew.line_mw = orderLineRow.power * rowLineNew.qty / 1000000;
                        rowLineNew.weight = orderLineRow.weight;
                        rowLineNew.volumn = orderLineRow.volumn;
                    }
                    else {
                        response.code = '400';
                        response.message = "推送失败，订单行号【" + line.orderLineNo + "】不存在。";
                        return;
                    }
                    $.queryService.insert("in_shipment_line", rowLineNew);
                    common.update_order_line_loaded_qty($, rowLineNew, orderLineRow);
                    datalineMap.message = "创建明细【" + line.agentShipmentLineNo + "】成功";
                });

                dataMap.message = "创建单据【" + row.agentShipmentNo + "】成功；";
                message += "创建单据【" + row.agentShipmentNo + "】成功；";
            }
            // 更新订单数据
        }
        dataMap.lines = dataLines;
        datas.add(dataMap);
    });
    if (response.code != "400") {
        response.code = '200';
        response.message = message;
        response.data = datas;
    }
}

// 接口接收运单事件更新-adapter
actions.in_shipment_status_update = function ($, namespace, request, response) {
    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    response.code == "200";
    var message = "";
    bodys.forEach(function (row) {
        // 判断运单号是否已经在EU-TMS中存在

        var shipment_row = $.queryService.select("in_shipment").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", row.dataSource).find(); // 根据供应商运单号查询数据
        var shipment_line_row;
        if (row.agentShipmentNo && row.agentShipmentNo != "") {
            shipment_line_row = $.queryService.select("in_shipment_line").eq("agent_shipment_line_no", row.agentShipmentLineNo).eq("data_source", row.dataSource).find();
        }
        if (shipment_row) {
            var rowLineNew = common.hashMap();

            rowLineNew.data_source = row.dataSource;//数据来源接口中提供
            rowLineNew.shipment_id = shipment_row.id;
            rowLineNew.shipment_no = shipment_row.shipment_no;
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
            response.code == "400";
            message = "供应商运单没有推送到TMS。";
        }
    });
    if (response.code == "200") {
        response.message = "接口处理数据成功";
    }
    else {
        response.message = message;
    }
}
// 更新pdo信息到运单及明细
common.update_pod = function ($, column_name, column_value, shipment_row, shipment_line_row) {
    var column_name_array = column_name.split(".");
    if (column_name_array.length == 2 && shipment_line_row) {// 判断是否配置了明细字段，判断接口是否传输了货代明细单号
        shipment_line_row.put(column_name_array[1], column_value);// 更新明细字段
        if (column_name_array[1] == "pod_file_url") {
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

// 设置运单发货仓库编码
actions.set_sh_sour_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].source_type != "warehouse") {
        rows[0].sour_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_shipment_page',
            value: rows[0]
        });
    }
}

// 设置运单收获仓库编码
actions.set_sh_dest_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].dest_type != "warehouse") {
        rows[0].dest_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_shipment_page',
            value: rows[0]
        });
    }
}

// 合计运单总数量、总体积、总重量、总功率
common.update_shipment_total = function ($, row) {
    // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_shipment_line where shipment_id = " + row.id + " "); // 查询数据
    row.total_qty = updateLists[0].qty;
    row.total_weight = updateLists[0].weight;
    row.total_mw = updateLists[0].line_mw;
    row.total_volumn = updateLists[0].volumn;
    $.queryService.update("in_shipment", row);// 更新整行数据
}

// 运单明细删除事件处理方法
eventHandlers.in_shipment_line_delete = function ($, event) {
    var data = event.data.data;
    var line_row;
    if (data.header != null) {
        line_row = data.header;
    }
    else {
        line_row = data;
    }
    // 删除手工运单的明细时更新订单的已发运数量和已配载数量
    var shipment_row = $.queryService.select("in_shipment").eq("id", line_row.shipment_id).find(); // 查询数据
    // 判断运单运输段类型是否为入库、出库或者收货地类型是否为客户
    if (shipment_row.lane_type == "Inbound" || shipment_row.lane_type == "Outbound" || shipment_row.dest_location_type == "customer") {
        var updateLists = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_shipment_line where order_line_id = " + line_row.order_line_id + " "); // 查询数据
        var total_qty = updateLists[0].qty - line_row.qty;
        // 删除接口运单的明细时更新订单的已配载数量，已发运数量不需要处理
        $.queryService.createUpdate("in_order_line").set("loaded_qty", total_qty).eq("id", line_row.order_line_id).update();// 更新数据
        var order_row = $.queryService.select("in_order_query").eq("id", line_row.order_id).find(); // 查询订单数据
        if (order_row.loaded_qty || 0 == 0) {
            $.queryService.createUpdate("in_order").set("status", "Released").eq("id", line_row.order_id).update();// 更新数据
        }
        else {
            $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", line_row.order_id).update();// 更新数据
        }
    }
}

common.update_order_line_loaded_qty = function ($, lineRow, orderLineRow) {
    if (!orderLineRow) {
        orderLineRow = $.queryService.select("in_order_line_qty").eq("id", lineRow.order_line_id).find(); // 查询明细数据
    }
    var shipment_row = $.queryService.select("in_shipment").eq("id", lineRow.shipment_id).find(); // 查询数据
    if (shipment_row.lane_type == "Inbound" || shipment_row.lane_type == "Outbound" || shipment_row.dest_location_type == "customer") {
        $.queryService.createUpdate("in_order_line").set("loaded_qty", Number(orderLineRow.loaded_qty || 0) + Number(lineRow.qty)).eq("id", orderLineRow.id).update();
        var order_judge = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(loaded_qty)loaded_qty from tri_in_order_line where order_id=" + lineRow.order_id); // 查询数据
        var shipment_judge = $.jdbcTemplate.queryForList("select count(1) shipment_count from tri_in_shipment_line where order_id=" + lineRow.order_id); // 查询数据
        if (order_judge[0].qty == order_judge[0].loaded_qty) {
            $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", lineRow.order_id).update();//订单数量=已配载数量，更新订单的状态为已配载
        } else if (shipment_judge[0].shipment_count > 0) {
            $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", lineRow.order_id).update();//存在运单，更新订单的状态为部分配载
        } else {
            $.queryService.createUpdate("in_order").set("status", "Released").eq("id", lineRow.order_id).update();//不存在运单，更新订单的状态为已发放
        }
    }
}
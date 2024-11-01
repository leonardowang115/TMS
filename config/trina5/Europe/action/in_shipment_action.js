// 推送运单
actions.in_shipment_push = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        var lines = $.queryService.select("in_shipment_line").eq("shipment_id", row.id).findAll(); // 查询数据
        row.lines = lines;
    });
    common.getLogger("***日志示例***").info("rows:" + common.toJson(rows));
    response.code = 'refresh';
    response.message = '操作完成';
}


// 接收运单数据
actions.in_shipment_interface_import = function ($, namespace, request, response) {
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
            $.queryService.delete("in_shipment").eq("agent_shipment_no", row.agentShipmentNo).execute();// 删除运单数据
            $.queryService.delete("in_shipment_line").eq("agent_shipment_no", row.agentShipmentNo).execute();// 删除运单明细数据
            dataMap.message = "删除单据【" + row.agentShipmentNo + "】成功；";
            message += "删除单据【" + row.agentShipmentNo + "】成功；";
        }
        else {
            var shmList = $.queryService.select("in_shipment_query").eq("agent_shipment_no", row.agentShipmentNo).findAll(); // 查询数据，EU是否已经生成运单，如果已经生成运单，则更新明细
            if (shmList.size() > 0) {
                var rowNew = shmList[0];
                // 更新运单数据
                rowNew.dest_location_country = row.destLocationCountry;
                rowNew.dest_location_postal = row.destLocationPostal;
                rowNew.dest_stock_code = row.destStockCode;
                rowNew.transport_mode = row.transportMode;//
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty;
                rowNew.total_volumn = row.totalVolumn;
                rowNew.total_weight = row.totalWeight;
                rowNew.total_mw = row.totalMw;
                rowNew.dest_location_name = row.destLocationName;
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
                            rowLineNew.line_mw = orderLineRow.line_mw;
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
                rowNew.data_source = "interface test";
                rowNew.last_update_date = $.now();
                rowNew.customer_id = row.customer_name;
                rowNew.agent_sys_status = "0";

                rowNew.dest_location_country = row.destLocationCountry;
                rowNew.dest_location_postal = row.destLocationPostal;
                rowNew.dest_stock_code = row.destStockCode;
                rowNew.transport_mode = row.transportMode;//
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty;
                rowNew.total_volumn = row.totalVolumn;
                rowNew.total_weight = row.totalWeight;
                rowNew.total_mw = row.totalMw;
                rowNew.agent_shipment_no = row.agentShipmentNo;
                rowNew.dest_location_name = row.destLocationName;
                rowNew.dest_location_description = row.destLocationDescription;
                rowNew.agent_remark = row.agentRemark;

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
                    rowNew.source_stock_code = orderRow.source_stock_code;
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
                        rowLineNew.line_mw = orderLineRow.line_mw;
                        rowLineNew.weight = orderLineRow.weight;
                        rowLineNew.volumn = orderLineRow.volumn;
                    }
                    else {
                        response.code = '400';
                        response.message = "推送失败，订单行号【" + line.orderLineNo + "】不存在。";
                        return;
                    }
                    $.queryService.insert("in_shipment_line", rowLineNew);
                    datalineMap.message = "创建明细【" + line.agentShipmentLineNo + "】成功";
                });

                dataMap.message = "创建单据【" + row.agentShipmentNo + "】成功；";
                message += "创建单据【" + row.agentShipmentNo + "】成功；";
            }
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
// 运单事件更新
actions.in_shipment_status_update = function ($, namespace, request, response) {
    var actionData = request.body;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowLineNew = line;
        rowLineNew.order_id = rowNew.id;
        rowLineNew.order_no = rowNew.order_no;
        rowLineNew.last_update_date = $.now();
        $.queryService.insert("in_shipment_status", rowLineNew);
    });
    response.code = '200';
    response.message = '推送成功';
}

// 更新运单状态事件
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
    common.getLogger("***日志示例***").info("bodyJson:" + bodyJson);
    jsonTree.forEach(function (row) {
        common.getLogger("***日志示例***").info("row:" + row);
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



// 接口接收运单数据
actions.in_shipment_insert = function ($, namespace, request, response) {
    var url = "/interface/adapter/in_shipment_insert"; //请求地址，com后面部分
    var sys_cfg = common.interface_sign_check($, request, url, "in_shipment_insert");
    var data_source = sys_cfg.code;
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
            $.queryService.delete("in_shipment_line").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", data_source).execute();// 删除运单明细数据
            $.queryService.delete("in_shipment_status").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", data_source).execute();// 删除运单明细数据
            $.queryService.delete("in_shipment_query").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", data_source).execute();// 删除运单数据
            row.lines.forEach(function (line_item) {
                var line_sum_sql = "select sum(qty) loaded_qty from tri_in_shipment_line where order_line_no ='" + line_item.orderLineNo + "' and agent_shipment_no <> '" + row.agentShipmentNo + "'";
                var line_sum_arr = $.jdbcTemplate.queryForList(line_sum_sql); // 查询当前数据库中剩余的配载数量总计数据
                $.queryService.createUpdate("in_order_line").set("loaded_qty", line_sum_arr[0].loaded_qty || 0).eq("order_line_no", line_item.orderLineNo).update();// 更新数据

                var order_judge = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(loaded_qty)loaded_qty from tri_in_order_line where order_no='" + line_item.orderNo+"'"); // 查询订单明细对应订单的总数量和已配载数据
                var shipment_judge = $.jdbcTemplate.queryForList("select count(1) shipment_count from tri_in_shipment_line where order_no='" + line_item.orderNo+"'"); // 查询是否有运单行数据
                if (order_judge[0].qty - order_judge[0].loaded_qty < 0.00000001) {// 订单的已配载数量=订单数量则全部配载。使用小于0.00000001判断，避免出现长尾小数不等的情况
                    $.queryService.createUpdate("in_order").set("status", "Loaded").eq("order_no", line_item.orderNo).update();//订单数量=已配载数量，更新订单的状态为已配载
                } else if (shipment_judge[0].shipment_count > 0) {
                    $.queryService.createUpdate("in_order").set("status", "Loading").eq("order_no", line_item.orderNo).update();//存在运单，更新订单的状态为部分配载
                } else {
                    $.queryService.createUpdate("in_order").set("status", "Released").eq("order_no", line_item.orderNo).update();//不存在运单，更新订单的状态为已发放
                }
            });
            // 删除后更新已配载重量

            dataMap.message = "删除" + data_source + "单据【" + row.agentShipmentNo + "】成功；";
            message += "删除" + data_source + "单据【" + row.agentShipmentNo + "】成功；";
        }
        else {
            var shmList = $.queryService.select("in_shipment_query").eq("agent_shipment_no", row.agentShipmentNo).eq("data_source", data_source).findAll(); // 查询数据，EU是否已经生成运单，如果已经生成运单，则更新明细
            if (shmList.size() > 0) {
                var rowNew = shmList[0];
                // 更新运单数据
                rowNew.transport_mode = row.transportMode;//
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty || 0;
                rowNew.total_volumn = row.totalVolumn || 0;
                rowNew.total_weight = row.totalWeight || 0;
                rowNew.total_mw = row.totalMw || 0;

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
                        rowLineNew.data_source = data_source;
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
                rowNew.data_source = data_source;
                rowNew.last_update_date = $.now();
                rowNew.transport_mode = row.transportMode;
                rowNew.truck_mode = row.truckMode;
                rowNew.total_qty = row.totalQty || 0;
                rowNew.total_volumn = row.totalVolumn || 0;
                rowNew.total_weight = row.totalWeight || 0;
                rowNew.total_mw = row.totalMw || 0;
                rowNew.agent_shipment_no = row.agentShipmentNo;
                rowNew.agent_remark = row.agentRemark;
                rowNew.lane_type = row.laneType;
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
                    rowNew.order_lane_type = orderRow.ori_lane_type;
                    rowNew.execute_bu = orderRow.bu;
                    rowNew.agent_id = orderRow.agent_id;
                    rowNew.agent_name = orderRow.agent_name;
                    rowNew.order_type = orderRow.order_type;
                    rowNew.business_type = orderRow.business_type;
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
                    rowLineNew.data_source = data_source;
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

// 合计明细到运单-合计运单总数量、总体积、总重量、总功率
common.update_shipment_total = function ($, row) {
    // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_shipment_line where shipment_id = '" + row.id + "'"); // 查询数据
    row.total_qty = updateLists[0].qty;
    row.total_weight = updateLists[0].weight;
    row.total_mw = updateLists[0].line_mw;
    row.total_volumn = updateLists[0].volumn;
    $.queryService.update("in_shipment", row);// 更新整行数据
}

// 运单明细删除事件处理方法-删除明细时，释放订单行已发放数量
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
    common.getLogger("***日志***").info("shipment_row:" + common.toJson(shipment_row));
    // 判断运单运输段类型是否为入库、出库或者收货地类型是否为客户
    if (shipment_row.lane_type == "Inbound" || shipment_row.lane_type == "Outbound" || shipment_row.lane_type == "YardToCustomer" || shipment_row.lane_type == "TransferToCustomer" || shipment_row.lane_type == "direct" || shipment_row.lane_type == "transfer") {
        var updateLists = $.jdbcTemplate.queryForList("select sum(t1.qty) qty from tri_in_shipment_line t1 left join tri_in_shipment b1 on b1.id=t1.shipment_id where t1.order_line_id = '" + line_row.order_line_id + "' and b1.lane_type in('Inbound','Outbound','YardToCustomer','TransferToCustomer','direct','transfer')"); // 查询数据订单行已配载的件数
        var total_qty = updateLists[0].qty - line_row.qty;//订单行已配载的件数-当前运单行的件数=剩下已配载的件数
        common.getLogger("***日志示例***").info("updateLists:" + updateLists[0].qty + ";line_row.qty" + line_row.qty);
        // 删除接口运单的明细时更新订单的已配载数量
        $.queryService.createUpdate("in_order_line").set("loaded_qty", (total_qty < 0 ? 0 : total_qty)).eq("id", line_row.order_line_id).update();// 更新数据
        var order_row = $.queryService.select("in_order_query").eq("id", line_row.order_id).find(); // 查询订单数据
        if (order_row && (order_row.loaded_qty || 0) <= 0) {
            $.queryService.createUpdate("in_order").set("status", "Released").eq("id", line_row.order_id).update();// 更新数据
        }
        else {
            $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", line_row.order_id).update();// 更新数据
        }
    }
    else {
        // 如果时直发（从港口发出）
        if (shipment_row.lane_type == "PortToTransfer" || shipment_row.lane_type == "PortToYard") {
            var lines = $.queryService.select("in_shipment_line").eq("order_id", line_row.order_id).ne("shipment_id", line_row.shipment_id).findAll(); // 查询订单数据
            if (lines.size() > 0) {
                throw common.messageTransport($, "message.in_shipment_line_delete.shipment_line_check", "需要先删除后续执行的运单，最后才能删除港口发出的运单。");
            }
            // 判断订单的关联的所有运单行（不包含本运单的运单行）是否都被删除
            var shipment_judge = $.jdbcTemplate.queryForList("select count(1) cnt from tri_in_shipment_line where order_id='" + line_row.order_id + "' and shipment_id <>'" + shipment_row.shipment_id + "'"); // 查询订单明细对应订单
            if (shipment_judge[0].cnt == 0) {
                // 更新订单状态为已发放
                $.queryService.createUpdate("in_order").set("status", "Released").eq("id", line_row.order_id).update();// 更新数据
                $.queryService.createUpdate("in_order_line").set("loaded_qty", 0).eq("order_id", line_row.order_id).update();// 清零订单行配载数量数据
            }
        }
    }
}

// 更新订单行已配载数量
/*
lineRow:运单行数据
orderLineRow:订单行数据
*/
common.update_order_line_loaded_qty = function ($, lineRow, orderLineRow) {
    if (!orderLineRow) {
        orderLineRow = $.queryService.select("in_order_line_qty").eq("id", lineRow.order_line_id).find(); // 查询明细数据
    }
    var shipment_row = $.queryService.select("in_shipment").eq("id", lineRow.shipment_id).find(); // 查询数据
    if (shipment_row.lane_type == "Inbound" || shipment_row.lane_type == "Outbound" || shipment_row.lane_type == "YardToCustomer" || shipment_row.lane_type == "TransferToCustomer" || shipment_row.lane_type == "direct" || shipment_row.lane_type == "transfer") {
        // 判断是否超额配载
        var loaded_qty = Number(orderLineRow.loaded_qty || 0) + Number(lineRow.qty);
        if (loaded_qty > orderLineRow.qty) {
            throw common.messageTransport($, "message.update_order_line_loaded_qty.loaded_qty_check", [orderLineRow.order_line_no], "订单行【{0}】超额配载。")
        }
        $.queryService.createUpdate("in_order_line").set("loaded_qty", loaded_qty).eq("id", orderLineRow.id).update();// 更新订单行已配载数量
        var order_judge = $.jdbcTemplate.queryForList("select sum(qty) qty,sum(loaded_qty)loaded_qty from tri_in_order_line where order_id='" + lineRow.order_id +"'"); // 查询订单明细对应订单的总数量和已配载数据
        var shipment_judge = $.jdbcTemplate.queryForList("select count(1) shipment_count from tri_in_shipment_line where order_id='" + lineRow.order_id +"'"); // 查询是否有运单行数据
        if (order_judge[0].qty - order_judge[0].loaded_qty < 0.00000001) {// 订单的已配载数量=订单数量则全部配载。使用小于0.00000001判断，避免出现长尾小数不等的情况
            $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", lineRow.order_id).update();//订单数量=已配载数量，更新订单的状态为已配载
        } else if (shipment_judge[0].shipment_count > 0) {
            $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", lineRow.order_id).update();//存在运单，更新订单的状态为部分配载
        } else {
            $.queryService.createUpdate("in_order").set("status", "Released").eq("id", lineRow.order_id).update();//不存在运单，更新订单的状态为已发放
        }
    }
}

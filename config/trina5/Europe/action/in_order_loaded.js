function logmsg(msg) {
  common.getLogger("**********in_order_loaded.js**********").info(msg);
}

// 订单配载相关方法集合

// 订单创建运单按钮点击方法
actions.order_create_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;

    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    // 生成运单：不同段类型不允许，非已发放且非部分配载不允许，
    rows.forEach(function (data) {
        if (rows[0].lane_type != data.lane_type) {
            throw common.messageTransport($, "message.order_create_shipment.lane_type_diff", "运输段类型不同");
        }
        else if (data.status != 'Released' && data.status != 'Loading') {
            throw common.messageTransport($, "message.order_create_shipment.released_check", "订单状态非已发放或部分配载");
        }
    });
    var lane_type = aux.lane_type || rows[0].lane_type;
    if (lane_type == "Inbound") {// 入库默认为整车
        aux.transport_mode = "FTL";
    }
    var location_type_map = common.get_loaction_type_by_lane_type(lane_type);
    rows.forEach(function (orderRow) {
        var lineRows = $.queryService.select("in_order_line").eq("order_id", orderRow.id).orderBy("order_line_no", "ASC").findAll(); // 查询数据
        // 创建待发放订单行数组，存储待发放的订单行。逐行判断查询出的订单行的本次发放数量是否大于0，是则插入带发放的订单行数组，否则不插入
        var loadedArr = common.arrayList()
        lineRows.forEach(function (line) {
            line.current_qty = line.qty - (line.loaded_qty || 0);
            if (line.current_qty > 0) {
                loadedArr.add(line);
            }
        });
        if (loadedArr.size() <= 0) {
            throw common.messageTransport($, "message.order_create_shipment.lines_check", "已全部配载，无法生成运单。");
        } else {
            common.create_shipment($, location_type_map, aux, orderRow, loadedArr, "order");
        }
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 订单行创建运单按钮点击方法
actions.order_line_create_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    var lane_type = aux.lane_type || rows[0].order__lane_type;
    var location_type_map = common.get_loaction_type_by_lane_type(lane_type);

    // 判断选择的数据每一行的【行数量-已发放数量-本次配载数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    rows.forEach(function (row) {
        if (row.order__status != "Released" && row.order__status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能配载。", [row.order_no])
        }
        release_qty += (row.current_qty || 0);
        if (location_type_map.is_load && (row.qty - (row.loaded_qty || 0) - (row.current_qty || 0) < 0)) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", "订单行【{0}】超额配载。", [row.order_line_no])
        }
        if (row.current_qty < 0) {
            throw common.messageTransport($, "message.manual_release.negative_check", "本次配载数量需填写正数。");
        }
    });
    // 判断选择的数据的总本次配载数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次配载数量。");
    }

    // 已第一条数据为基准，判断是否能合并
    var firstRow = rows[0];
    rows.forEach(function (row) {
        if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
            if (row.order__lane_type != firstRow.order__lane_type) {
                throw common.messageTransport($, "message.order_create_shipment.lane_type_diff", "运输段类型不同");
            }
            else if (data.order__status != 'Released' && data.order__status != 'Loading') {
                throw common.messageTransport($, "message.order_create_shipment.released_check", "订单状态非已发放或部分配载");
            }
            else if (row.order__lane_type == "Inbound") {
                throw common.messageTransport($, "message.order_create_shipment.Inbound_check", "运输段类型为Inbound需整单配载，不能按货物明细创建运单");
            }
            else if (data.order__lane_type == 'direct' && data.shipment_line_count == 0) {
                throw common.messageTransport($, "message.order_create_shipment.direct_check", "运输段类型为direct第一段需整单配载，不能按货物明细创建运单");
            }
            else if (row.order__sour_location_type == "Port") {
                throw common.messageTransport($, "message.order_create_shipment.sour_location_type_check", "发货地类型为港口的订单，不能按货物明细创建运单");
            }
            else if (row.order__agent_name != firstRow.order__agent_name) {
                throw common.messageTransport($, "message.order_create_shipment.agent_check", "货代不同，不允许合并创建运单");

            }
        }
    });

    // 订单信息查询和赋值
    var orderRow = $.queryService.select("in_order_query").eq("id", rows[0].order_id).find(); // 查询数据
    if (!orderRow) {
        throw common.messageTransportArgs($, "message.manual_release.order_not_exist", "订单{0}不存在。", [row[0].order__order_no]);

    }
    common.create_shipment($, location_type_map, aux, orderRow, rows, "orderLine");

    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据运输段类型判断发货地收货地类型和是或否需要更新订单号的已配载重量
common.get_loaction_type_by_lane_type = function (lane_type) {
    var return_map = common.hashMap();
    return_map.lane_type = lane_type;
    switch (lane_type) {
        case "Inbound":
            return_map.sour_location_type = "Port";
            return_map.dest_location_type = "Warehouse";
            break;
        case "Outbound":
            return_map.sour_location_type = "Warehouse";
            return_map.dest_location_type = "Customer";
            break;
        case "direct":
            return_map.sour_location_type = "Port";
            return_map.dest_location_type = "Customer";
            break;
        case "PortToTransfer":
            return_map.sour_location_type = "Port";
            return_map.dest_location_type = "Transfer";
            break;
        case "PortToYard":
            return_map.sour_location_type = "Port";
            return_map.dest_location_type = "Yard";
            break;
        case "TransferToTransfer":
            return_map.sour_location_type = "Transfer";
            return_map.dest_location_type = "Transfer";
            break;
        case "TransferToYard":
            return_map.sour_location_type = "Transfer";
            return_map.dest_location_type = "Yard";
            break;
        case "YardToYard":
            return_map.sour_location_type = "Yard";
            return_map.dest_location_type = "Yard";
            break;
        case "YardToTransfer":
            return_map.sour_location_type = "Yard";
            return_map.dest_location_type = "Transfer";
            break;
        case "TransferToCustomer":
            return_map.sour_location_type = "Transfer";
            return_map.dest_location_type = "Customer";
            break;
        case "YardToCustomer":
            return_map.sour_location_type = "";
            return_map.dest_location_type = "Customer";
            break;
        default:
            break;
    }
    return_map.is_load = (lane_type == "Inbound" || lane_type == "Outbound" || lane_type == "direct" || lane_type == "TransferToCustomer" || lane_type == "YardToCustomer");
    return return_map;
}

// 创建运单-公共方法
common.create_shipment = function ($, location_type_map, aux, orderRow, lineRows, type) {
    if (!lineRows || lineRows.size() == 0) {
        throw common.messageTransport($, "message.order_create_shipment.lines_check", "已全部配载，无法生成运单。");
    }
    var rowshipmentNew = common.hashMap();
    rowshipmentNew.data_source = "manual";
    rowshipmentNew.last_update_date = $.now();
    rowshipmentNew.execute_bu = orderRow.bu;
    rowshipmentNew.agent_id = orderRow.agent_id;
    rowshipmentNew.agent_name = orderRow.agent_name;
    rowshipmentNew.order_type = orderRow.order_type;
    rowshipmentNew.business_type = orderRow.business_type;
    rowshipmentNew.work_group = orderRow.work_group;
    rowshipmentNew.truck_no = orderRow.truck_no;
    rowshipmentNew.driver_name = orderRow.driver_name;
    rowshipmentNew.driver_phone = orderRow.driver_phone;



    rowshipmentNew.country = aux.country;
    rowshipmentNew.source_location_id = aux.source_location_id || orderRow.source_location_id;
    rowshipmentNew.source_location_name = aux.source_location_name || orderRow.source_location_name;
    // rowshipmentNew.sour_stock_code = aux.dest_location_id || orderRow.sour_stock_code;
    rowshipmentNew.sour_location_country = aux.sour_location_country || orderRow.sour_location_country;
    rowshipmentNew.sour_location_description = aux.sour_location_description || orderRow.sour_location_description;
    rowshipmentNew.dest_location_id = aux.dest_location_id || orderRow.dest_location_id;
    rowshipmentNew.dest_location_name = aux.dest_location_name || orderRow.dest_location_name;
    // rowshipmentNew.dest_stock_code = aux.dest_location_id || orderRow.dest_stock_code;
    rowshipmentNew.dest_location_country = aux.dest_location_country || orderRow.dest_location_country;
    rowshipmentNew.dest_location_postal = aux.dest_location_postal || orderRow.dest_location_postal;
    rowshipmentNew.dest_location_description = aux.dest_location_description || orderRow.dest_location_description;
    rowshipmentNew.dest_location_contact = orderRow.dest_location_contact;
    rowshipmentNew.dest_location_contact_tel = orderRow.dest_location_contact_tel;
    rowshipmentNew.dest_location_contact_email = orderRow.dest_location_contact_email;
    rowshipmentNew.order_lane_type = orderRow.ori_lane_type;
    rowshipmentNew.lane_type = location_type_map.lane_type;
    rowshipmentNew.transport_mode = aux.transport_mode;
    rowshipmentNew.truck_mode = aux.truck_mode;
    rowshipmentNew.sour_location_type = location_type_map.sour_location_type;
    rowshipmentNew.dest_location_type = location_type_map.dest_location_type;
    $.queryService.insert("in_shipment", rowshipmentNew);

    var lines = common.arrayList();
    var order_id_array = common.arrayList();
    lineRows.forEach(function (line) {
        if (line.current_qty > 0) {
            if (order_id_array.indexOf(line.order_id) == -1) {
                order_id_array.add(line.order_id);
            }
            var rowLineNew = common.hashMap();
            rowLineNew.data_source = "manual";//手工录入
            rowLineNew.shipment_id = rowshipmentNew.id;
            rowLineNew.shipment_no = rowshipmentNew.shipment_no;
            rowLineNew.order_id = orderRow.id;
            rowLineNew.order_no = orderRow.order_no;
            rowLineNew.order_line_id = line.id;
            rowLineNew.order_line_no = line.order_line_no;

            rowLineNew.releases_batch = line.releases_batch;
            rowLineNew.lot_no = line.lot_no;
            rowLineNew.so_no = line.so_no;
            rowLineNew.so_line_no = line.so_line_no;
            rowLineNew.product_id = line.product_id;
            rowLineNew.product = line.product;
            rowLineNew.product_category1 = line.product_category1;
            rowLineNew.product_category2 = line.product_category2;
            rowLineNew.product_category3 = line.product_category3;

            rowLineNew.qty = line.current_qty;
            rowLineNew.power = line.power;
            rowLineNew.pallets = line.pallets;
            rowLineNew.qty_per_pallet = line.qty_per_pallet;
            rowLineNew.line_mw = rowLineNew.qty * rowLineNew.power / 1000000;
            rowLineNew.weight = line.weight;
            rowLineNew.volumn = line.volumn;
            lines.add(rowLineNew);
        }
    });
    $.queryService.batchInsert("in_shipment_line", lines);//插入运单明细
    common.update_shipment_total($, rowshipmentNew);//更新运单总计

    if (location_type_map.is_load) {
        lineRows.forEach(function (line) {
            $.queryService.createUpdate("in_order_line").set("loaded_qty", Number(line.loaded_qty || 0) + Number(line.current_qty)).eq("id", line.id).update();//更新订单行的已配载数量
        });
        if (type == "order") {
            $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", orderRow.id).update();//更新订单的状态为已配载
        } else {
            var update_orders = $.queryService.select("in_order_query").in("id", order_id_array).findAll("id", "total_qty", "loaded_qty"); // 查询数据
            update_orders.forEach(function (update_order) {
                if (update_order.total_qty == update_order.loaded_qty) {
                    $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", update_order.id).update();//更新订单的状态为已配载
                }
                else {
                    $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", update_order.id).update();//更新订单的状态为已配载
                }
            });
        }
    }
    else {
        $.queryService.createUpdate("in_order").set("status", "Loading").eq("status", "Released").in("id", order_id_array).update();//更新订单的状态为部分配载
    }
}

// 订单添加到运单
actions.order_add_to_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    var orderRows = aux.data;
    if (orderRows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    orderRows.forEach(function (data) {
        if (orderRows[0].lane_type != data.lane_type) {
            throw common.messageTransport($, "message.order_create_shipment.lane_type_diff", "运输段类型不同");
        }
        else if (data.status != 'Released' && data.status != 'Loading') {
            throw common.messageTransport($, "message.order_create_shipment.released_check", "订单状态非已发放或部分配载");
        }
        else if (data.lane_type == 'Inbound') {
            throw common.messageTransport($, "message.order_create_shipment.Inbound_check", "运输段类型为Inbound需整单配载，不能按货物明细创建运单");
        }
        else if (data.lane_type == 'direct' && data.shipment_line_count == 0) {
            throw common.messageTransport($, "message.order_create_shipment.direct_check", "运输段类型为direct第一段需整单配载，不能按货物明细创建运单");
        }
    });

    var lane_type = rows[0].lane_type;
    var location_type_map = common.get_loaction_type_by_lane_type(lane_type);

    // 判断选择的数据每一行的【行数量-已发放数量-本次配载数量】是否大于0，如果大于0，发放超额，给出错误提示
    orderRows.forEach(function (row) {
        if (row.status != "Released" && row.status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能发放。", [row.order_no])
        }
    });

    orderRows.forEach(function (orderRow) {
        var lineRows = $.queryService.select("in_order_line").eq("order_id", orderRow.id).findAll(); // 查询数据
        lineRows.forEach(function (line) {
            line.current_qty = line.qty - (line.loaded_qty || 0)
        });
        common.order_line_add_to_shipment_line($, rows[0], lineRows, "order", location_type_map.is_load);
    });


    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 订单行添加到运单
actions.order_line_add_to_shipment = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    var lineRows = aux.data;
    if (lineRows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var lane_type = rows[0].lane_type;
    var location_type_map = common.get_loaction_type_by_lane_type(lane_type);
    // 判断选择的数据每一行的【行数量-已发放数量-本次配载数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    lineRows.forEach(function (row) {
        if (row.order__status != "Released" && row.order__status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能配载。", [row.order_no])
        }
        release_qty += (row.current_qty || 0);
        if (location_type_map.is_load && (row.qty - (row.loaded_qty || 0) - (row.current_qty || 0) < 0)) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", "订单行【{0}】超额配载。", [row.order_line_no])
        }
    });
    // 判断选择的数据的总本次配载数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次配载数量。")
    }

    var firstRow = lineRows[0];
    lineRows.forEach(function (row) {
        if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
            if (row.order__lane_type != firstRow.order__lane_type) {
                throw common.messageTransport($, "message.order_create_shipment.lane_type_diff", "运输段类型不同");
            }
            else if (data.order__status != 'Released' && data.order__status != 'Loading') {
                throw common.messageTransport($, "message.order_create_shipment.released_check", "订单状态非已发放或部分配载");
            }
            else if (row.order__lane_type == "Inbound") {
                throw common.messageTransport($, "message.order_create_shipment.Inbound_check", "运输段类型为Inbound需整单配载，不能按货物明细创建运单");
            }
            else if (data.order__lane_type == 'direct' && data.shipment_line_count == 0) {
                throw common.messageTransport($, "message.order_create_shipment.direct_check", "运输段类型为direct第一段需整单配载，不能按货物明细创建运单");
            }
            else if (row.order__sour_location_type == "Port") {
                throw common.messageTransport($, "message.order_create_shipment.sour_location_type_check", "发货地类型为港口的订单，不能按货物明细创建运单");
            }
            else if (row.order__agent_name != firstRow.order__agent_name) {
                throw common.messageTransport($, "message.order_create_shipment.agent_check", "货代不同，不允许合并创建运单");
            }
        }
    });


    // 判断选择的数据每一行的【行数量-已发放数量-本次配载数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    lineRows.forEach(function (row) {
        if (row.order__status != "Released" && row.order__status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能发放。", [row.order_no])
        }
        release_qty += (row.current_qty || 0);
        if (location_type_map.is_load && (row.qty - (row.loaded_qty || 0) - (row.current_qty || 0) < 0)) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", "订单行【{0}】超额发放。", [row.order_line_no])
        }
    });
    // 判断选择的数据的总本次配载数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次配载数量。")
    }

    common.order_line_add_to_shipment_line($, rows[0], lineRows, "orderLine", location_type_map.is_load);

    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据订单行生成运单行
common.order_line_add_to_shipment_line = function ($, rowshipmentNew, lineRows, type, is_load) {
    var lines = common.arrayList();
    var order_id_array = common.arrayList();
    lineRows.forEach(function (line) {
        if (order_id_array.indexOf(line.order_id) === -1) {
            order_id_array.add(line.order_id);
        }
        var rowLineNew = common.hashMap();
        rowLineNew.data_source = "manual";//手工录入
        rowLineNew.shipment_id = rowshipmentNew.id;
        rowLineNew.shipment_no = rowshipmentNew.shipment_no;
        rowLineNew.order_id = line.order_id;
        rowLineNew.order_no = line.order_no;
        rowLineNew.order_line_id = line.id;
        rowLineNew.order_line_no = line.order_line_no;

        rowLineNew.releases_batch = line.releases_batch;
        rowLineNew.lot_no = line.lot_no;
        rowLineNew.so_no = line.so_no;
        rowLineNew.so_line_no = line.so_line_no;
        rowLineNew.product_id = line.product_id;
        rowLineNew.product = line.product;
        rowLineNew.product_category1 = line.product_category1;
        rowLineNew.product_category2 = line.product_category2;
        rowLineNew.product_category3 = line.product_category3;

        rowLineNew.qty = line.current_qty;
        rowLineNew.power = line.power;
        rowLineNew.pallets = line.pallets;
        rowLineNew.qty_per_pallet = line.qty_per_pallet;
        rowLineNew.line_mw = rowLineNew.qty * rowLineNew.power / 1000000;
        rowLineNew.weight = line.weight;
        rowLineNew.volumn = line.volumn;
        lines.add(rowLineNew);
    });
    $.queryService.batchInsert("in_shipment_line", lines);//插入运单明细
    common.update_shipment_total($, rowshipmentNew);//更新运单总计

    if (is_load) {
        lineRows.forEach(function (line) {
            $.queryService.createUpdate("in_order_line").set("loaded_qty", Number(line.loaded_qty || 0) + Number(line.current_qty)).eq("id", line.id).update();//更新订单行的已配载数量
        });
        if (type == "order") {
            $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", lineRows[0].order_id).update();//更新订单的状态为已配载
        } else {
            var update_orders = $.queryService.select("in_order_query").in("id", order_id_array).findAll("id", "total_qty", "loaded_qty"); // 查询数据
            update_orders.forEach(function (update_order) {
                if (update_order.total_qty == update_order.loaded_qty) {
                    $.queryService.createUpdate("in_order").set("status", "Loaded").eq("id", update_order.id).update();//更新订单的状态为已配载
                }
                else {
                    $.queryService.createUpdate("in_order").set("status", "Loading").eq("id", update_order.id).update();//更新订单的状态为已配载
                }
            });
        }
    }
    else {
        $.queryService.createUpdate("in_order").set("status", "Loading").eq("status", "Released").in("id", order_id_array).update();//更新订单的状态为部分配载
    }
}

// 订单行添加到运单
actions.shipment_add_order_line = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;// 订单明细数据（多条数据）
    var aux = actionData.aux;
    var shipment_row = aux.data;// 运单数据（1个运单）
    // 判断是否选择数据，如果没有数据，给出错误提示
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    var is_load = (shipment_row.lane_type == "Inbound" || shipment_row.lane_type == "Outbound" || shipment_row.lane_type == "YardToCustomer" || shipment_row.lane_type == "TransferToCustomer" || shipment_row.lane_type == "direct" || shipment_row.lane_type == "transfer");
    // 判断选择的数据每一行的【行数量-已超额数量-本次配载数量】是否大于0，如果大于0，超额超额，给出错误提示
    var release_qty = 0;
    rows.forEach(function (row) {
        if (row.order__status != "Released" && row.order__status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能发放。", [row.order_no])
        }
        release_qty += (row.current_qty || 0);
        if (is_load && (row.qty - (row.loaded_qty || 0) - (row.current_qty || 0) < 0)) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", "订单行【{0}】超额配载。", [row.order_line_no])
        }
    });
    // 判断选择的数据的总本次配载数量是否大于0，如果等于零，本次没有超额数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次配载数量。")
    }

    var firstRow = rows[0];
    rows.forEach(function (row) {
        if (firstRow.order_id != row.order_id) {// 订单号不相同，才需要判断其他条件
            // if (row.order__lane_type != firstRow.order__lane_type) {
            //     throw common.messageTransport($, "message.order_create_shipment.lane_type_diff", "运输段类型不同");
            // }
            // else
            if (data.order__status != 'Released' && data.order__status != 'Loading') {
                throw common.messageTransport($, "message.order_create_shipment.released_check", "订单状态非已发放或部分配载");
            }
            // else if (row.order__lane_type == "Inbound") {
            //     throw common.messageTransport($, "message.order_create_shipment.Inbound_check", "运输段类型为Inbound需整单配载，不能按货物明细创建运单");
            // }
            else if (data.order__lane_type == 'direct' && data.shipment_line_count == 0) {
                throw common.messageTransport($, "message.order_create_shipment.direct_check", "运输段类型为direct第一段需整单配载，不能按货物明细创建运单");
            }
            else if (row.order__sour_location_type == "Port") {
                throw common.messageTransport($, "message.order_create_shipment.sour_location_type_check", "发货地类型为港口的订单，不能按货物明细创建运单");
            }
            else if (row.order__agent_name != firstRow.order__agent_name) {
                throw common.messageTransport($, "message.order_create_shipment.agent_check", "货代不同，不允许合并创建运单");
            }
        }
    });


    // 判断选择的数据每一行的【行数量-已发放数量-本次配载数量】是否大于0，如果大于0，发放超额，给出错误提示
    var release_qty = 0;
    rows.forEach(function (row) {
        if (row.order__status != "Released" && row.order__status != "Loading") {
            throw common.messageTransportArgs($, "message.manual_release.check_push", "订单【{0}】非已发放或部分配载状态，不能发放。", [row.order_no])
        }
        release_qty += (row.current_qty || 0);
        if (is_load && (row.qty - (row.loaded_qty || 0) - (row.current_qty || 0) < 0)) {
            throw common.messageTransportArgs($, "message.manual_release.check_over", "订单行【{0}】超额发放。", [row.order_line_no])
        }
    });
    // 判断选择的数据的总本次配载数量是否大于0，如果等于零，本次没有发放数量，给出错误提示
    if (release_qty <= 0) {
        throw common.messageTransport($, "message.manual_release.no_current_qty", "未填写本次配载数量。")
    }

    common.order_line_add_to_shipment_line($, shipment_row, rows, "orderLine", is_load);

    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 欧洲订单获取SF文件按钮
actions.get_eu_sf_files = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;

    //1、循环订单获取明细的SO号，并进行分组
    var headIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      headIdList.add(rows[i].id)
    }
    var inOrderLineList = $.queryService.select("in_order_line").in("order_id",headIdList).findAll();
    var soNoList = new java.util.HashSet();
    var inOrder4SoNo = common.hashMap();
    for (var i = 0; i < inOrderLineList.length; i++) {
      if (!common.isNullOrEmpty(inOrderLineList[i].so_no)) {
        soNoList.add(inOrderLineList[i].so_no)
        if (!inOrder4SoNo.get(inOrderLineList[i].so_no)) {
          var list = new java.util.HashSet();
          list.add(inOrderLineList[i].order_id);
          inOrder4SoNo.put(inOrderLineList[i].so_no,list);
        }else {
          inOrder4SoNo.get(inOrderLineList[i].so_no).add(inOrderLineList[i].order_id);
        }
      }

      if (!common.isNullOrEmpty(inOrderLineList[i].terminal_so)) {
        soNoList.add(inOrderLineList[i].terminal_so)
        if (!inOrder4SoNo.get(inOrderLineList[i].terminal_so)) {
          var list = new java.util.HashSet();
          list.add(inOrderLineList[i].order_id);
          inOrder4SoNo.put(inOrderLineList[i].terminal_so,list);
        }else {
          inOrder4SoNo.get(inOrderLineList[i].terminal_so).add(inOrderLineList[i].order_id);
        }
      }
    }
    //2、构造接口请求参数并调用SF接口
    var soNumberList = common.arrayList();
    soNoList.forEach(function (soNo) {
      soNumberList.add(soNo)
    })
    var returnM = common.synchronized_sign_to_salesforce($, soNumberList);
    //3、根据接口返回信息进行处理，并记录SF文件被更新的欧洲订单
    var inOrderIdGetNewSfFileMap = common.hashMap();//订单的文件列表
    var fileUrlMap = common.hashMap();//用于避免统一文件url重复下载
    for (var i = 0; i < returnM.length; i++) {
      //3.1、SF接口返回值
      var erpSONumber = returnM[i].erpSONumber;
      var fileUrlList = returnM[i].fileURL;
      var fileType = 'SF-'+erpSONumber;
      //3.2、根据文件urlList，循环下载文件
      var fileDatalist = common.arrayList();
      for (var j = 0; j < fileUrlList.length; j++) {
        // logmsg("======fileUrlList[j]=====" + fileUrlList[j]);
        var fileMap = common.hashMap();
        if (!fileUrlMap.get(fileUrlList[j])) {
          var fileDownloadCode = common.downloadFileByUrlCommon($,fileUrlList[j]);
          fileUrlMap.put(fileUrlList[j],fileDownloadCode);
        }
        var fileCode = fileUrlMap.get(fileUrlList[j]);
        fileMap.put("attachment_type",fileType);
        fileMap.put("attachment",fileCode);
        fileMap.put("file_url",fileUrlList[j]);
        fileDatalist.add(fileMap);
      }
      //3.3、根据SO找到对应的勾选的欧洲订单，并记录对应获取的文件
      var inOrderIdSetList = inOrder4SoNo.get(erpSONumber);
      inOrderIdSetList.forEach(function (inOrderId) {
        if (!inOrderIdGetNewSfFileMap.get(inOrderId)) {
          var list = common.arrayList();
          list.addAll(fileDatalist);
          inOrderIdGetNewSfFileMap.put(inOrderId,list);
        }else {
          inOrderIdGetNewSfFileMap.get(inOrderId).addAll(fileDatalist)
        }
      })
    }
    //4、根据上一步骤循环，可获取按订单ID纬度的所有SF文件，现进行处理
    for (var key in inOrderIdGetNewSfFileMap) {
      //4.1、删除订单下所有SF相关文件，并新增新文件数据
      $.queryService.delete("in_order_attachment").eq("order_id",key).llike("attachment_type","SF").execute();
      var inOrderHead = $.queryService.select("in_order").eq("id",key).find();
      var insertFileList = inOrderIdGetNewSfFileMap.get(key);
      var repeatabilityCheckMap = common.hashMap();
      for (var i = 0; i < insertFileList.length; i++) {
        if (!repeatabilityCheckMap.get(insertFileList[i].file_url) && repeatabilityCheckMap.get(insertFileList[i].file_url) != 0) {
        // if (!repeatabilityCheckMap.get(insertFileList[i].file_url)) {
          repeatabilityCheckMap.put(insertFileList[i].file_url,i);
          insertFileList[i].put("order_id",key)
          insertFileList[i].put("order_no",inOrderHead.order_no)
        }else {
          insertFileList.get(repeatabilityCheckMap.get(insertFileList[i].file_url)).attachment_type = 'SF'
          insertFileList.remove(i);
          i--;
        }
      }

      for (var i = 0; i < insertFileList.length; i++) {
        insertFileList[i].remove('id')
      }
      $.queryService.batchInsert("in_order_attachment", insertFileList);
      // //4.2、查询是否存在调拨单，是则同步SF文件
      // var dbrow = $.queryService.select("in_order").eq("data_source_no", data.order_no).find(); // 查询调拨单数据
      // if (dbrow) {
      //   var insertDbrowFileList = common.arrayList();
      //   for (var i = 0; i < insertFileList.length; i++) {
      //     var map = common.hashMap();
      //     map.put("order_id",dbrow.id)
      //     map.put("order_no",dbrow.order_no)
      //     map.put("attachment_type",fileType);
      //     map.put("attachment",fileCode);
      //     insertDbrowFileList.add(map);
      //   }
      //   $.queryService.delete("in_order_attachment").eq("order_id",dbrow.id).llike("attachment_type","SF").execute();
      //   $.queryService.batchInsert("in_order_attachment", insertDbrowFileList);
      // }
      //4.3、判断订单是否已发放，是则重新调用发放功能
      if (inOrderHead.status != 'New') {
        var resultMap = common.in_order_release_common($, inOrderHead, response);
        if (resultMap.sucess) {
            if (inOrderHead.lane_type == "Outbound") {
                common.gen_transfer_order($, inOrderHead, response);
            }
        }else {
            throw resultMap.message;
        }
        common.send_release_email_to_carrier($, inOrderHead);
      }
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}


// 入库订单创建入库调拨订单按钮
actions.gen_inbound_transfer_order_open = function ($, namespace, request, response) {
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;

  logmsg("rows===============" + rows);
  logmsg("aux===============" + aux);
  var linesData = aux.linesData;
  var selectAll = aux.selectAll;

  var linesDataId = common.arrayList();
  for (var i = 0; i < linesData.length; i++) {
    linesDataId.add(linesData[i].id);
  }
  var newLinesDataSelect = $.queryService.select("in_order_line").eq("is_inbound_transfer","0");
  if (selectAll || linesData == null || linesData.length <= 0) {
    //选择全部
    newLinesDataSelect = newLinesDataSelect.eq("order_id",rows[0].id);
  }else {
    //选择部分
    newLinesDataSelect = newLinesDataSelect.in("id",linesDataId);
  }
  var newLinesData = newLinesDataSelect.findAll();

  if (newLinesData.length <= 0) {
    throw 'There is no data available to generate transfer orders in the selected Inbound Order'
  }

  var map = common.hashMap();
  map.put("source_location_name",null);
  map.put("dest_location_name",null);
  map.put("agent_id",null);
  map.put("agent_name",null);
  map.put("owner_remark",null);

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'gen_inbound_transfer_order_panel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'gen_inbound_transfer_order_panel.showDialog',
    'rawEventData': 'data'
  }))
}

// 入库订单创建入库调拨订单按钮
actions.gen_inbound_transfer_order = function ($, namespace, request, response) {
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("aux===============" + aux);

  var gen_inbound_transfer_order_panel = aux.gen_inbound_transfer_order_panel;
  var rows = aux.rows;
  var linesData = aux.linesData;
  var selectAll = aux.selectAll;
  logmsg("gen_inbound_transfer_order_panel===============" + gen_inbound_transfer_order_panel);
  logmsg("rows===============" + rows);
  logmsg("linesData===============" + linesData);
  logmsg("selectAll===============" + selectAll);

  var source_location_name = gen_inbound_transfer_order_panel.source_location_name;
  var dest_location_name = gen_inbound_transfer_order_panel.dest_location_name;
  var agent_id = gen_inbound_transfer_order_panel.agent_id;
  var agent_name = gen_inbound_transfer_order_panel.agent_name;
  var owner_remark = gen_inbound_transfer_order_panel.owner_remark;

  if (common.isNullOrEmpty(source_location_name)) {
    throw 'Please fill in the [From Loc Name]';
  }
  if (common.isNullOrEmpty(dest_location_name)) {
    throw 'Please fill in the [Dest Loc Name]';
  }
  if (common.isNullOrEmpty(agent_name) || common.isNullOrEmpty(agent_id)) {
    throw 'Please choose the [Carrier]';
  }

  var linesDataId = common.arrayList();
  for (var i = 0; i < linesData.length; i++) {
    linesDataId.add(linesData[i].id);
  }
  var newLinesDataSelect = $.queryService.select("in_order_line").eq("is_inbound_transfer","0");
  if (selectAll || linesData == null || linesData.length <= 0) {
    //选择全部
    newLinesDataSelect = newLinesDataSelect.eq("order_id",rows[0].id);
  }else {
    //选择部分
    newLinesDataSelect = newLinesDataSelect.in("id",linesDataId);
  }
  var newLinesData = newLinesDataSelect.findAll();

  if (newLinesData.length > 0) {
    var newHeadMap = common.hashMap();
    var countT = $.queryService.select("in_order").eq("data_source_no",rows[0].order_no).findAll();
    newHeadMap.putAll(rows[0])
    newHeadMap.remove("id");
    newHeadMap.put("data_source_no",rows[0].order_no);
    newHeadMap.put("order_no",rows[0].order_no + 'A' + common.PrefixInteger((countT.length+1),3));
    newHeadMap.put("ori_lane_type",rows[0].lane_type);
    newHeadMap.put("lane_type","transfer");
    newHeadMap.put("data_source","manual");
    newHeadMap.put("business_type","Transfer");
    newHeadMap.put("source_location_name",source_location_name);
    newHeadMap.put("dest_location_name",dest_location_name);
    newHeadMap.put("agent_id",agent_id);
    newHeadMap.put("agent_name",agent_name);
    newHeadMap.put("owner_remark",owner_remark);
    $.queryService.insert("in_order",newHeadMap);

    var insertLinesData = common.arrayList();
    var total_qty = 0;
    var total_volumn = 0;
    var total_weight = 0;
    var total_mw = 0;
    for (var i = 0; i < newLinesData.length; i++) {
      var map = common.hashMap();
      map.putAll(newLinesData[i]);
      newLinesData[i].is_inbound_transfer = "1";
      map.remove("id");
      map.remove("order_line_no");
      map.put("order_id",newHeadMap.id)
      map.put("order_no",newHeadMap.order_no)
      map.put("data_source_line_no",newLinesData[i].order_line_no)
      insertLinesData.add(map)

      total_qty = total_qty + newLinesData[i].qty;
      total_weight = total_weight + newLinesData[i].weight;
      total_volumn = total_volumn + newLinesData[i].volumn;
      total_mw = total_mw + newLinesData[i].line_mw;
    }
    $.queryService.batchUpdate("in_order_line",newLinesData,"is_inbound_transfer");
    $.queryService.batchInsert("in_order_line",insertLinesData);
    $.queryService.createUpdate("in_order").eq("id",newHeadMap.id).set("total_qty",total_qty).set("total_weight",total_weight).set("total_volumn",total_volumn).set("total_mw",total_mw).update();
  }else {
    throw 'There is no data available to generate transfer orders in the selected Inbound Order'
  }

  response.code = "refresh";
  response.message = common.messageTransport($, "common.message.success", "操作完成");
}

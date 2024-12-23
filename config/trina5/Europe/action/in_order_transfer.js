
// action方法
actions.gen_db = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        common.gen_transfer_order($, row, response);
    });
    response.code = 'refresh';
    response.message = '操作完成';
}

// 引用欧洲出库订单生成调拨单
common.gen_transfer_order = function ($, data, response) {
    // 2、新增调拨订单逻辑(用于出库订单)：
    // 	2.1、检查该出库订单是否已存在调拨订单，不存在，则执行下列逻辑，已存在则跳过下列逻辑；
    // 	2.2、获取该订单下所有batch数据，并查询WMS接口，获取该batch当前所在仓库、库区、库位信息；
    // 	2.3、根据库位信息，检查是否存在batch所在的库区不属于当前订单所指定的agent，是则生成调拨订单：
    // 		2.3.1、每个出库订单，仅生成一个调拨订单；
    // 		2.3.2、订单行数据为所有、当前不位于订单所指定的货代的库位内的订单行；
    // 		2.3.3、订单头信息：
    // 			a、起运地取订单行任意一个，根据WMS查询结果的库位数据；
    // 			b、目的地取出库订单的起运地；
    // 			c、运输段类型为[调拨]；
    // 			d、其他字段信息保持一致；
    // 	2.4、调拨订单自动发放

    var dbrow = $.queryService.select("in_order").eq("data_source_no", data.order_no).find(); // 查询数据
    if (dbrow) {
        // common.messageTransport($, "message.gen_transfer_order.repeat_check", [dbrow.order_no], "已生成调拨订单【{0}】。")
        if (dbrow.status == "New") {
            common.in_order_release_common($, dbrow, response);
        }
        return;
    }
    else {
        var lineRows = $.queryService.select("in_order_line").eq("order_id", data.id).findAll(); // 查询所有订单行数据数据
        var lineArray = common.arrayList(); // 存放需要调拨的订单行数据
        var warehouse1; // 存放WMS接口对应仓库的基础数据，作为调拨单的发货地
        lineRows.forEach(function (lineRow) {
            var lotArray = common.arrayList();
            lotArray.add(lineRow.lot_no);
            var batchRows = common.eu_wms_search_interface($, null, lotArray);
            common.getLogger("***日志***").info("出库订单行：" + common.toJson(lineRow));
            if (batchRows.size() > 0) {
                // 仓库			DB_ALIAS
                // 库区			PUTAWAY_ZONE
                // 库位			LOC

                var loc;
                batchRows.forEach(function (row) {
                    if (batchRows[0].loc) {
                        loc = batchRows[0].loc
                    }
                });

                if (!loc) {
                    throw common.messageTransport($, "message.gen_transfer_order.wms_interface_loc_check", "WMS接口数据中库位为空");
                }
                var ware = $.queryService.select("md_warehouse_location_query").eq("code", batchRows[0].loc).find(); // 查询数据
                common.getLogger("***日志***").info("WMS返回batch数据：" + common.toJson(batchRows));
                common.getLogger("***日志***").info("WMS返回batch库位数据：" + common.toJson(ware));
                common.getLogger("***日志***").info("货代：" + data.agent_name);
                if (ware) {
                    if (ware.supplier_name != data.agent_name) {
                        if (!warehouse1) {
                            warehouse1 = ware;
                        }
                        lineArray.add(lineRow);
                    }
                }
                else {
                    throw common.messageTransport($, "message.gen_transfer_order.md_warehouse_check", "WMS接口数据中库位没有维护基础数据");
                }
            }
            else {
                throw common.messageTransportArgs($, "message.gen_transfer_order.wms_interface_check",[lineRow.lot_no], "当前库存查不到该lot（{0}）。");
            }
        });
        if (lineArray.size() > 0) {
            // 2.3.3、订单头信息：
            // a、起运地取订单行任意一个，根据WMS查询结果的库位数据；
            // b、目的地取出库订单的起运地；
            // c、运输段类型为[调拨]；
            // d、其他字段信息保持一致；
            var orderMap = data;
            orderMap.id = null;
            orderMap.data_source_no = data.order_no + "";
            orderMap.order_no = data.order_no + "A";
            orderMap.ori_lane_type = data.lane_type + "";
            orderMap.lane_type = "transfer";
            orderMap.data_source = "manual";
            orderMap.order_type = "Module";
            orderMap.business_type = "Transfer";// 24-12-19:由出库订单产生的调拨订单，订单类型=组件，业务类型=调拨，渠道=取出库订单上的渠道
            orderMap.dest_location_id = data.source_location_id;
            orderMap.dest_location_name = data.source_location_name;
            orderMap.source_location_id = warehouse1.id;
            orderMap.source_location_name = warehouse1.name;
            $.queryService.insert("in_order", orderMap); // 插入数据
            lineArray.forEach(function (line) {
                line.id = null;
                line.order_line_no = null;
                line.order_id = orderMap.id;
                line.order_no = orderMap.order_no;
            });
            $.queryService.batchInsert("in_order_line", lineArray); // 插入数据
            // 调拨单自动发放
            common.in_order_release_common($, orderMap, response);
        }
    }
}


// 撤销调拨单
common.cancel_transfer_order = function ($, data, response) {
    // 2、新增调拨订单逻辑：
    // 	2.1、调拨订单可单独操作取消发放；
    // 	2.2、出库订单在取消发放时，调拨订单应自动取消发放，并删除调拨单；


    var dbrow = $.queryService.select("in_order").eq("data_source_no", data.order_no).find(); // 查询调拨订单数据
    if (dbrow) {
        if (dbrow.status == "Released") {
            common.order_push_cancel_common($, dbrow, response);
            $.queryService.delete("in_order").eq("id", dbrow.id).execute();// 删除调拨订单
            $.queryService.delete("in_order_line").eq("id", dbrow.id).execute();// 删除调拨订单明细
        }
    }
}

function logmsg(msg) {
  common.getLogger("**********in_order_transfer.js**********").info(msg);
}

// 调拨单相关方法集合

// 引用欧洲出库订单生成调拨订单
common.gen_transfer_order = function ($, data, response) {
    // 出库订单生成调拨订单逻辑
    // 1.出库订单发放时，生成调拨订单。每个出库订单仅且对应一个调拨订单。按出库订单行逐行判断是否需要生成调拨订单行，如果所有出库订单行都无需生成调拨订单行，则也不生产调拨订单。
    // 2.数据检查：是否已经存在调拨订单，不存在的可以生成调拨单。
    // 3.对出库订单行判断，出库订单行上面的产品类型查询【标准流程->基础数据->物料->物料】根据名称查询，判断第一条数据的一级分类category1中是否包含“组件”字符串，包含则需要生成调拨单。特别的，如果找不到基础数据，也不生成调拨订单行。
    // 4.通过出库订单行的batch调用WMS接口查询数据，取库位信息（逐条取值，取到为止），查询【标准流程->基础数据->位置->仓库库区】根据代码code查询库位类型的数据，取数据中的承运商信息，和出库订单的承运商比较，相同不需要生成调拨订单行，不同则需要生成调拨订单行。
    // 5.调拨订单头信息赋值：运输段类型-调拨transfer，起运地-取出库订单行的batchWMS接口查询得到的数据的库位；目的地-取出库订单的起运地；其他信息和出库订单一致。
    // 6.调拨订单生成后自动发放。
    var dbrow = $.queryService.select("in_order").eq("data_source_no", data.order_no).find(); // 查询数据
    if (dbrow) {// 判断是否已经存在调拨单，如果存在，判断调拨单的状态，新建则发放调拨单，否则不做任何操作；如果不存在调拨单，则执行生成新调拨单的流程
        // common.messageTransportArgs($, "message.gen_transfer_order.repeat_check", "已生成调拨订单【{0}】。", [dbrow.order_no]);
        if (dbrow.status == "New") {
            common.in_order_release_common($, dbrow, response);
            common.send_release_email_to_carrier($, dbrow);
        }
        return;
    }
    else {
        var lineRows = $.queryService.select("in_order_line").eq("order_id", data.id).findAll(); // 查询所有订单行数据数据
        var lineArray = common.arrayList(); // 存放需要调拨的订单行数据
        var warehouse1; // 存放WMS接口对应仓库的基础数据，作为调拨单的发货地

        var productCheckMap = common.hashMap();
        var lotArray = common.arrayList();
        var lot2LineData = common.hashMap();
        lineRows.forEach(function (lineRow) {
          if (!productCheckMap[lineRow.product]) {
            var products = $.queryService.select("md_product_query").eq("name", lineRow.product).findAll();
            if (products.size() > 0) {
              productCheckMap.put(lineRow.product,common.isNullOrEmpty(products[0].category1) ? "其他" : products[0].category1);
            }else {
              productCheckMap.put(lineRow.product,"其他");
            }
          }
          if (productCheckMap[lineRow.product].indexOf("组件") > -1) {
            lotArray.add(lineRow.lot_no);
            lot2LineData.put(lineRow.lot_no,lineRow)
          }
        })
        if (lotArray.length > 0) {
          var batchRows = common.eu_wms_search_interface($, null, lotArray);
          logmsg("============batchRows========" + batchRows);
          if (batchRows.length > 0) {
            var locMap = common.hashMap();//库位数据
            var batchRowsLotCheckMap = common.hashMap();//检查每个lot的第一个库位数据
            batchRows.forEach(function (batchRow){
              logmsg("============batchRow========" + batchRow);
              if(!batchRowsLotCheckMap[batchRow.lotNo]){
                batchRowsLotCheckMap.put(batchRow.lotNo,"1");
                if (!common.isNullOrEmpty(batchRow.loc)) {
                  if (!locMap[batchRow.loc]) {
                    var ware = $.queryService.select("md_warehouse_location_query").eq("code", batchRow.loc).find(); // 查询【标准流程->基础数据->位置->仓库库区】基础数据
                    if (ware) {
                      locMap.put(batchRow.loc,ware);
                    }else {
                      throw common.messageTransport($, "message.gen_transfer_order.md_warehouse_check", "WMS接口数据中库位没有维护基础数据");
                    }
                  }
                  var wareData = locMap.get(batchRow.loc);
                  logmsg("============wareData.supplier_name========" + wareData.supplier_name);
                  logmsg("============data.agent_name========" + data.agent_name);
                  if (!common.isNullOrEmpty(wareData.supplier_name)) {
                    if (wareData.supplier_name != data.agent_name) {// 判断承运商是否一致
                      logmsg("============(!warehouse1)========" + (!warehouse1));
                      if (!warehouse1) {
                        warehouse1 = wareData;
                      }
                      lineArray.add(lot2LineData.get(batchRow.lotNo));
                    }
                  }
                }else {
                  throw common.messageTransport($, "message.gen_transfer_order.wms_interface_loc_check", "WMS接口数据中库位为空");
                }
              }
            })
            //检查是否有lotNo未查询到wms数据，有则报错--batchRowsLotCheckMap-WMS数据;lot2LineData-全
            for (var key in batchRowsLotCheckMap) {
              lot2LineData.remove(key);
            }
            var checkNoDataLotList = common.arrayList();
            for (var key in lot2LineData) {
              checkNoDataLotList.add(key);
            }
            if (checkNoDataLotList.length > 0) {
              var errorLotNoMsg = "";
              for (var j = 0; j < checkNoDataLotList.length; j++) {
                errorLotNoMsg = common.isNullOrEmpty(errorLotNoMsg) ? checkNoDataLotList[j] : errorLotNoMsg + "," + checkNoDataLotList[j];
              }
              throw common.messageTransportArgs($, "message.gen_transfer_order.wms_interface_check", "当前库存查不到该lot（{0}）。", [errorLotNoMsg]);
            }
          }else {
            if (lotArray.length > 0) {
              var errorLotNoMsg = "";
              for (var j = 0; j < lotArray.length; j++) {
                errorLotNoMsg = common.isNullOrEmpty(errorLotNoMsg) ? lotArray[j] : errorLotNoMsg + "," + lotArray[j];
              }
              throw common.messageTransportArgs($, "message.gen_transfer_order.wms_interface_check", "当前库存查不到该lot（{0}）。", [errorLotNoMsg]);
            }
          }
        }

        // lineRows.forEach(function (lineRow) {
        //     // 对出库订单行判断，出库订单行上面的产品类型查询【标准流程->基础数据->物料->物料】根据名称查询，判断第一条数据的一级分类category1中是否包含“组件”字符串，包含则需要生成调拨单。特别的，如果找不到基础数据，也不生成调拨订单行。
        //     var products = $.queryService.select("md_product_query").eq("name", lineRow.product).findAll();
        //     if (products.size() > 0 && products[0].category1.indexOf("组件") > -1) {
        //         var lotArray = common.arrayList();
        //         lotArray.add(lineRow.lot_no);
        //         // 调用WMS接口，部分字段解释：DB_ALIAS-仓库；PUTAWAY_ZONE-库区；LOC-库位
        //         var batchRows = common.eu_wms_search_interface($, null, lotArray);
        //         if (batchRows.size() > 0) {
        //             var loc;// 存放WMS中的库位信息
        //             batchRows.forEach(function (row) {
        //                 if (batchRows[0].loc) {
        //                     loc = batchRows[0].loc
        //                 }
        //             });
        //             if (!loc) {
        //                 throw common.messageTransport($, "message.gen_transfer_order.wms_interface_loc_check", "WMS接口数据中库位为空");
        //             }
        //             var ware = $.queryService.select("md_warehouse_location_query").eq("code", batchRows[0].loc).find(); // 查询【标准流程->基础数据->位置->仓库库区】基础数据
        //             if (ware) {
        //                 if (ware.supplier_name != data.agent_name) {// 判断承运商是否一致
        //                     if (!warehouse1) {
        //                         warehouse1 = ware;
        //                     }
        //                     lineArray.add(lineRow);
        //                 }
        //             }
        //             else {
        //                 throw common.messageTransport($, "message.gen_transfer_order.md_warehouse_check", "WMS接口数据中库位没有维护基础数据");
        //             }
        //         }
        //         else {
        //             throw common.messageTransportArgs($, "message.gen_transfer_order.wms_interface_check", "当前库存查不到该lot（{0}）。", [lineRow.lot_no]);
        //         }
        //     }
        // });

        if (lineArray.size() > 0) {
            // 调拨订单头信息赋值：运输段类型-调拨transfer，起运地-取出库订单行的batchWMS接口查询得到的数据的库位；目的地-取出库订单的起运地；其他信息和出库订单一致。
            var orderMap = common.hashMap();
            orderMap.putAll(data)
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
            common.send_release_email_to_carrier($, orderMap);
        }
        else {
            return "无需生成调拨订单"
        }
    }
}

// 撤销和删除调拨订单
common.cancel_transfer_order = function ($, data, response) {
    // 调拨撤销订单逻辑：
    // 1.调拨订单可单独操作取消发放；
    // 2.出库订单在取消发放时，调拨订单应自动取消发放，并删除调拨单；
    var dbrow = $.queryService.select("in_order").eq("data_source_no", data.order_no).find(); // 查询调拨订单数据
    if (dbrow) {
        if (dbrow.status == "Released") {
            common.order_push_cancel_common($, dbrow, response);
            $.queryService.delete("in_order").eq("id", dbrow.id).execute();// 删除调拨订单
            $.queryService.delete("in_order_line").eq("id", dbrow.id).execute();// 删除调拨订单明细
        }
    }
}

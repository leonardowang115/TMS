// 根据欧洲运单生成入库订单
tasks.cn_shipment_gen_eu_order = function ($, taskContext, args) {

    // 2.1.1、定时捞取-未生成欧洲订单的、总部发往欧洲的、有出库结果的海运运单，随机选取出库结果中的任意一个lot去查询WMS接口【该接口暂未开发(等待WMS确认)】，查询结果中的字段[channel]如果不带[-V]字符串，则该运单认定为备货性质的海运运单，可以生成欧洲订单；
    var sql = "select * from tri_tm_shipment t1 where ROWNUM<= 500 and t1.eu_order_stock in('Y','A') and t1.eu_order_process='NEW' and t1.sales_area='EU' and t1.shipment_type='3' and exists (select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no=t1.shipment_no) and (t1.in_order_no is null or t1.in_order_no ='') ";
    var shRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
    var blArray = common.arrayList();
    shRows.forEach(function (shRow) {
        if (shRow.eu_order_stock == "Y") {
            if (blArray.indexOf(shRow.bl_no) == -1) {
                blArray.add(shRow.bl_no);// 使用运单表BL NO
            }
        } else if (shRow.eu_order_stock == "A") {
            // 随机选取出库结果中的任意一个lot去查询WMS接口【该接口暂未开发(等待WMS确认)】，查询结果中的字段[channel]如果不带[-V]字符串，则该运单认定为备货性质的海运运单，可以生成欧洲订单；
            var boxs = $.queryService.select("tm_shipment_loadbox").eq("shipment_no", shRow.shipment_no).findAll(); // 查询数据
            if (boxs.size() > 0) {
                if (boxs[0].lot_no) {
                    var lotArray = common.arrayList();
                    lotArray.add(boxs[0].lot_no)
                    batchArray = common.eu_wms_search_interface($, null, lotArray);
                    shRow.eu_order_stock = "N";
                    shRow.eu_order_process = "NONEED";
                    for (var index = 0; index < batchArray.length; index++) {
                        if (batchArray[index].channel.indexOf("-V") == -1) {
                            if (blArray.indexOf(shRow.bl_no) == -1) {
                                blArray.add(shRow.bl_no);// 使用运单表BL NO
                            }
                            shRow.eu_order_stock = "Y";
                            shRow.eu_order_process = "NEW";
                            break;
                        }
                    }
                }
            }
            $.queryService.createUpdate("tm_shipment").set("eu_order_stock", shRow.eu_order_stock).set("eu_order_process", shRow.eu_order_process).eq("id", shRow.id).update();// 更新数据
        }
    });
    // 2.1.2、检查备货运单所属的提单号下所有运单，是否均已有出库结果，是则按提单维度生成一个欧洲订单。
    common.cn_shipment_gen_eu_order_in($, blArray);
}
tasks.cn_shipment_gen_eu_order.transaction = true;//加入事务控制


// 判断运单是否备货
tasks.cn_shipment_is_stock = function ($, taskContext, args) {
    common.cn_cn_shipment_is_stock_common($);
}
tasks.cn_shipment_is_stock.transaction = true;//加入事务控制

common.cn_cn_shipment_is_stock_common = function ($) {
    // 2.1.1、定时捞取-未生成欧洲订单的、总部发往欧洲的、有出库结果的海运运单，随机选取出库结果中的任意一个lot去查询WMS接口【该接口暂未开发(等待WMS确认)】，查询结果中的字段[channel]如果不带[-V]字符串，则该运单认定为备货性质的海运运单，可以生成欧洲订单；
    var sql = "select * from tri_tm_shipment t1 where ROWNUM<= 1000 and t1.eu_order_stock='A' and t1.eu_order_process='NEW' and t1.sales_area='EU' and t1.shipment_type='3' and exists (select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no=t1.shipment_no) and (t1.in_order_no is null or t1.in_order_no ='') ";
    var shRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
    shRows.forEach(function (shRow) {
        shRow.eu_order_stock = "N";
        shRow.eu_order_process = "NONEED";
        // 随机选取出库结果中的任意一个lot去查询WMS接口【该接口暂未开发(等待WMS确认)】，查询结果中的字段[channel]如果不带[-V]字符串，则该运单认定为备货性质的海运运单，可以生成欧洲订单；
        var boxs = $.queryService.select("tm_shipment_loadbox").eq("shipment_no", shRow.shipment_no).findAll(); // 查询数据
        if (boxs.size() > 0) {
            if (boxs[0].lot_no) {
                var lotArray = common.arrayList();
                lotArray.add(boxs[0].lot_no)
                batchArray = common.eu_wms_search_interface($, null, lotArray);
                for (var index = 0; index < batchArray.length; index++) {
                    if (batchArray[index].channel.indexOf("-V") == -1) {
                        shRow.eu_order_stock = "Y";
                        shRow.eu_order_process = "NEW";
                        break;
                    }
                }
            }
        }
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", shRow.eu_order_stock).set("eu_order_process", shRow.eu_order_process).eq("id", shRow.id).update();// 更新数据
    });
}

// 根据欧洲订单生成提单附件表任务
tasks.cn_shipment_gen_bl = function ($, taskContext, args) {
    common.cn_shipment_gen_bl_attachemnt($);
}
tasks.cn_shipment_gen_bl.transaction = true;//加入事务控制

// 根据欧洲订单生成提单附件表
common.cn_shipment_gen_bl_attachemnt = function ($) {
    var sql = "select distinct bl_no from tri_tm_shipment t1 where t1.sales_area='EU' and t1.shipment_type='3' and exists (select 1 from tri_tm_shipment_loadbox b1 where  b1.shipment_no=t1.shipment_no) and not exists (select 1 from tri_in_bl_attachment b2 where b2.bl_no=t1.bl_no)";
    var blRows = $.jdbcTemplate.queryForList(sql); // 查询数据
    // common.getLogger("***日志示例***").info("sql:" + sql);
    // common.getLogger("***日志示例***").info("blRows:" + common.toJson(blRows));
    blRows.forEach(function (blRow) {
        if (blRow.bl_no) {
            var laNew = common.hashMap();
            laNew.bl_no = blRow.bl_no;
            $.queryService.insert("in_bl_attachment", laNew); // 插入数据
        }
    });
}

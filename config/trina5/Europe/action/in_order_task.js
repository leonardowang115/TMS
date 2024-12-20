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


// 根据欧洲运单生成入库订单
tasks.cn_shipment_gen_eu_order2 = function ($, taskContext, args) {
    // 总体方案：
    // （1）标记运单的备货状态和备货类型
    // （2）按提单号和备货类型分组运单
    // （3）不同提单号、不同备货类型生成不同的欧洲订单
    // （4）处理欧洲订单字段和发放

    // 先更新需备货标记，独立事务。
    $.doInNewTransactionWithoutResult(function (status) {
        // 更新无需备货数据：客户名称字段不包含【RMA】和【备货】字符串，或销售区域为非EU，或销售类型非【Distribution】和【Utility】，或非海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("is_old_system", "1").eq("eu_order_stock", "A").and("((upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%备货%') or sales_area <>'EU' or upper(channel) not in ( 'DISTRIBUTION','UTILITY' ) or shipment_type <> '3')").update();// 更新无需备货数据

        // 更新需备货数据：客户名称字段包含【RMA】或【备货】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "Y").set("eu_stock_type", "A").eq("is_old_system", "1").eq("eu_order_stock", "A").eq("sales_area", "EU").eq("shipment_type", "3").and("((upper(customer_name) LIKE '%RMA%' or customer_name LIKE '%备货%') and upper(channel) in ( 'DISTRIBUTION','UTILITY' ))").update();// 更新需备货数据
        // RMA：客户名称字段包含【RMA】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) LIKE '%RMA%'  and upper(channel) in ( 'DISTRIBUTION','UTILITY' ) )").update();// 更新需备货数据
        // Utility：客户名称字段包含【备货】字符串，且销售类型为【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BES").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'UTILITY')").update();// 更新需备货数据
        // Distribution-HIH：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ROTTERDAM或KOPER，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BHIH").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and (dest_location_name like '%ROTTERDAM%' or dest_location_name like '%KOPER%'))").update();// 更新需备货数据
        // Distribution-VMR：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BVMR").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and dest_location_name like '%ANTWERP%')").update();// 更新需备货数据
        // Distribution-空：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地非ROTTERDAM、KOPER和ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BNULL").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and dest_location_name not like '%ROTTERDAM%' and dest_location_name not like '%KOPER%' and dest_location_name not like '%ANTWERP%')").update();// 更新需备货数据
    }, 30000);

    // 先查询系统中所有未处理的提单
    // 查询老系统，且需备货，且未生成欧洲订单提单数据
    var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where rownum <= 500 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.sales_area = 'EU' and t1.shipment_type = '3' and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
    var blRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
    common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
    common.cn_shipment_gen_eu_order_stock($, blRows);

}
tasks.cn_shipment_gen_eu_order2.transaction = true;//加入事务控制

// 根据国内运单生成EU入库订单
common.cn_shipment_gen_eu_order_stock = function ($, blArray) {
    // 入库订单根据定时任务生成
    // 可先查找出所有未生成入库订单的运单，根据提单号合并，再根据提单号来进行生成入库订单操作，入参未提单号集合

    var lane_type = "Inbound";
    blArray.forEach(function (bl) {
        common.getLogger("***EU日志***").info("海运段运单生成订单bl:" + common.toJson(bl));
        // 根据提单号查找运单号集合
        var shipment_rows = $.queryService.select("cn_shipment_query").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).findAll(); // 查询数据
        if (shipment_rows.size() > 0) {// 理论上一定会有数据
            var shipment_no_array = common.arrayList();
            var is_out_line = true;
            for (var index = 0; index < shipment_rows.length; index++) {
                var row = shipment_rows[index];
                common.getLogger("***EU日志***").info("海运段运单生成订单shipmentRow:" + common.toJson(row));
                if (row.box_count > 0) {
                    if (row.in_order_no) {
                        // 已生成EU订单的运单不能再次生成
                        throw common.messageTransportArgs($, "message.cn_shipment_gen_eu_order.exist_check", [row.in_order_no], "选择的运单已生成EU订单{0}不能再次生成。");
                    }
                    shipment_no_array.add(row.shipment_no);
                }
                else {
                    is_out_line = false;
                    break;
                }
            }
            if (is_out_line) {//所有运单存在出库明细则需要新增订单
                common.getLogger("***EU日志***").info("海运段运单生成订单is_out_line:" + is_out_line);
                row = shipment_rows[0];
                // 订单主表数据
                var rowOrderNew = common.hashMap();
                rowOrderNew.data_source = "TMS";// 数据来源固定值
                rowOrderNew.data_source_no = row.bl_no;// 数据来源业务单号取提单号
                rowOrderNew.last_update_date = $.now();
                rowOrderNew.status = "New";
                rowOrderNew.agent_sys_status = "New";
                rowOrderNew.bu = "EUMU";//执行BU默认EUMU
                rowOrderNew.cn_shipment_id = row.id;
                rowOrderNew.cn_shipment_no = row.shipment_no;// 记录国内运单id和单号（随机取一个）
                rowOrderNew.source_port_etd = row.m_etd;// 中国港口预计离港时间
                rowOrderNew.source_port_atd = row.m_atd;// 中国港口实际离港时间
                rowOrderNew.lane_type = lane_type;// 运输段类型
                rowOrderNew.inco_term = row.inco_term;
                rowOrderNew.customer_id = row.customer_id;
                rowOrderNew.customer_name = row.customer_name;
                // rowOrderNew.agent_id = row.carrier_id;
                // rowOrderNew.agent_name = row.carrier;// 货代
                rowOrderNew.work_group = row.log_work_group;
                rowOrderNew.channel = row.channel.trim().toUpperCase();

                if (bl.eu_stock_type == "RMA") {
                    rowOrderNew.channel = "RMA";
                    rowOrderNew.agent_name = "HIH";
                } else if (bl.eu_stock_type == "BES") {
                    rowOrderNew.agent_name = "EASYSENT";
                } else if (bl.eu_stock_type == "BHIH") {
                    rowOrderNew.agent_name = "HIH";
                } else if (bl.eu_stock_type == "BVMR") {
                    rowOrderNew.agent_name = "VMR";
                } else if (bl.eu_stock_type == "BNULL") {
                    rowOrderNew.agent_name = null;
                }
                var agent = common.get_agent_by_name($, rowOrderNew.agent_name);
                if (agent.sucess) {
                    rowOrderNew.agent_id = agent.agent_id;
                    rowOrderNew.agent_name = agent.agent_name;
                }
                rowOrderNew.order_type = "Module";
                rowOrderNew.business_type = "Stock";// 备货
                rowOrderNew.source_port_id = row.port_of_source_location_id;
                rowOrderNew.source_port_name = row.port_of_source_location_name.toUpperCase().replace("TRINA.", "");// 国内发货港
                rowOrderNew.discharge_port_id = row.dest_location_id
                rowOrderNew.discharge_port_name = row.dest_location_name.toUpperCase().replace("TRINA.", "");
                rowOrderNew.bl_no = row.bl_no;
                rowOrderNew.total_mw = row.total_mw;
                rowOrderNew.total_volume = row.volume;
                rowOrderNew.total_qty = row.qty;
                rowOrderNew.total_weight = row.weight;
                $.queryService.insert("in_order", rowOrderNew);
                var lines = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", shipment_no_array).findAll(); // 查询数据
                lines.forEach(function (line) {
                    // 订单货物明细
                    var rowLineNew = common.hashMap();
                    rowLineNew.order_id = rowOrderNew.id;
                    rowLineNew.order_no = rowOrderNew.order_no;
                    rowLineNew.cn_shipment_landbox_id = line.id;
                    rowLineNew.data_source = rowOrderNew.data_source;
                    rowLineNew.last_update_date = $.now();
                    rowLineNew.lot_no = line.lot_no;
                    rowLineNew.so_no = line.so;
                    rowLineNew.so_line_no = line.so_line;
                    // rowLineNew.customer_pi = row.customer_pi;
                    // rowLineNew.product_id = row.product_id;
                    rowLineNew.product = line.type;
                    // rowLineNew.product_category1 = row.category1;
                    // rowLineNew.product_category2 = row.category2;
                    // rowLineNew.product_category3 = row.category3;
                    rowLineNew.power = line.power;
                    rowLineNew.pallets = line.pkgs;
                    rowLineNew.weight = line.gw;
                    rowLineNew.volumn = line.volumn;
                    rowLineNew.qty = line.qty;
                    rowLineNew.watts = line.total_vol || (line.qty * line.power);
                    rowLineNew.line_mw = rowLineNew.watts / 1000000;
                    // rowLineNew.releases_batch = row.releasesBatch;
                    // rowLineNew.qty_per_pallet = row.qty_per_pallet;
                    rowLineNew.bl_no = row.bl_no;
                    rowLineNew.inter_company_po = line.sh__pi_no;// PO号 
                    rowLineNew.booking_no = line.sh__booking_no //订舱号
                    var m_vsl_voy = line.sh__m_vsl_voy.trim();
                    if (m_vsl_voy) {
                        var lo = m_vsl_voy.lastIndexOf("/");
                        if (lo == -1) {
                            lo = m_vsl_voy.lastIndexOf(" ");
                            if (lo == -1) {
                                rowLineNew.ship_name = m_vsl_voy.trim();
                            } else {
                                rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                                rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                            }
                        } else {
                            rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                            rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                        }
                    }
                    rowLineNew.ship_line = line.sh__m_vsl_voy ? line.sh__shipowner.replace("TRINA.", "") : "";
                    rowLineNew.container_type = line.container_no;
                    rowLineNew.container_no = line.container_no;
                    rowLineNew.seal_no = line.sh__seal_no;
                    rowLineNew.cn_source_port_id = line.sh__source_location_id;
                    rowLineNew.cn_source_port_name = line.sh__source_location_name ? line.sh__source_location_name.toUpperCase().replace("TRINA.", "") : "";// 国内发货港
                    rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
                    rowLineNew.latest_eta = line.sh__m_eta;// 最新预期到达日期
                    rowLineNew.source_port_etd = line.sh__m_etd;
                    rowLineNew.source_port_atd = line.sh__m_atd;
                    rowOrderNew.customer_pi_no = line.pi_number;
                    rowOrderNew.customer_pi_real = common.get_customer_pi_real(line.pi_number);
                    $.queryService.insert("in_order_line", rowLineNew);// 批量插入数据
                });
                $.queryService.update("in_order", rowOrderNew);// 更新整行数据
                var url = $.getStringPreference("Phase4Host", "http://172.22.2.118:8080") + "/handler/fileDownload?path=";
                var attrs = $.queryService.select("tm_lw_pod").eq("shipment_no", row.shipment_no).findAll(); // 查询数据
                attrs.forEach(function (attr) {
                    if (attr.image_group) {
                        var imgs = attr.image_group.split("|");// 多个图片文件是拆分
                        imgs.forEach(function (img) {
                            // 订单货物明细
                            var rowAttrNew = common.hashMap();
                            var file_code = common.downloadFileByUrl($, url + img);
                            rowAttrNew.cn_shipment_pod_id = attr.id;
                            rowAttrNew.order_id = rowOrderNew.id;
                            rowAttrNew.order_no = rowOrderNew.order_no;
                            rowAttrNew.attachment = file_code;
                            $.queryService.insert("in_order_attachment", rowAttrNew);// 批量插入数据
                        });
                    }
                });
                common.update_order_total($, rowOrderNew);
                //   更新国内运单数据的欧洲订单号字段
                $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).set("eu_order_process", "COMPLETED").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).update();
                if (rowOrderNew.agent_name) {
                    common.in_order_release_common($, rowOrderNew, null);
                }
            }
        } else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl.bl_no, "根据BL[{0}]未找到运单。");
        }
    });
}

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

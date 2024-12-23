
// 根据国内运单生产EU入库订单-按钮方法
actions.cn_shipment_gen_eu_inbound_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 0) {
        var row = rows[0];
        if (row.is_old_system != "1") {
            throw "非老系统数据";
        }
        if (row.sales_area != "EU") {
            throw "非欧洲数据";
        }
        if (row.shipment_type != "3") {
            throw "非海运段数据";
        }
        if (row.channel.toUpperCase() != "DISTRIBUTION" && row.channel != "UTILITY") {
            throw "channel非DISTRIBUTION、UTILITY数据";
        }
        if (row.customer_name.toUpperCase().indexOf("RMA") == -1 && row.customer_name.indexOf("备货") == -1) {
            throw "客户名称不含RMA、备货";
        }
        common.getLogger("***日志示例***").info("row:"+common.toJson(row));
        // 更新无需备货数据：客户名称字段不包含【RMA】和【备货】字符串，或销售区域为非EU，或销售类型非【Distribution】和【Utility】，或非海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("bl_no",row.bl_no).eq("is_old_system", "1").eq("eu_order_stock", "A").and("((upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%备货%') or sales_area <>'EU' or upper(channel) not in ( 'DISTRIBUTION','UTILITY' ) or shipment_type <> '3')").update();// 更新无需备货数据

        // 更新需备货数据：客户名称字段包含【RMA】或【备货】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "Y").set("eu_stock_type", "A").eq("bl_no",row.bl_no).eq("is_old_system", "1").eq("eu_order_stock", "A").eq("sales_area", "EU").eq("shipment_type", "3").and("((upper(customer_name) LIKE '%RMA%' or customer_name LIKE '%备货%') and upper(channel) in ( 'DISTRIBUTION','UTILITY' ))").update();// 更新需备货数据
        // RMA：客户名称字段包含【RMA】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("is_old_system", "1").eq("bl_no",row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) LIKE '%RMA%'  and upper(channel) in ( 'DISTRIBUTION','UTILITY' ) )").update();// 更新需备货数据
        // Utility：客户名称字段包含【备货】字符串，且销售类型为【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BES").eq("is_old_system", "1").eq("bl_no",row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'UTILITY')").update();// 更新需备货数据
        // Distribution-HIH：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ROTTERDAM或KOPER，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BHIH").eq("is_old_system", "1").eq("bl_no",row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and (dest_location_name like '%ROTTERDAM%' or dest_location_name like '%KOPER%'))").update();// 更新需备货数据
        // Distribution-VMR：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BVMR").eq("is_old_system", "1").eq("bl_no",row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and dest_location_name like '%ANTWERP%')").update();// 更新需备货数据
        // Distribution-空：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地非ROTTERDAM、KOPER和ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BNULL").eq("is_old_system", "1").eq("bl_no",row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and dest_location_name not like '%ROTTERDAM%' and dest_location_name not like '%KOPER%' and dest_location_name not like '%ANTWERP%')").update();// 更新需备货数据
        var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where sh.bl_no = '" + row.bl_no + "' and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and sh.bl_no not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.sales_area = 'EU' and t1.shipment_type = '3' and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
        var blRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
        common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
        common.cn_shipment_gen_eu_order_stock($, blRows);

    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生产EU直发订单-按钮方法
actions.cn_shipment_gen_eu_direct_order = function ($, namespace, request, response) {
    // C条款的销售区域为EU的海运运单，自动生成
    // 只有从中国去欧洲仓备货的运单，可以直接生成欧洲订单；中国直发欧洲客户(不是备货)的运单，需要放货运营手工生成订单。
    var actionData = request.body;
    var rows = actionData.selectedRows;



    var sh_no_array = common.arrayList();
    if (rows.size() > 0) {
        var sh_no_array = common.arrayList();
        rows.forEach(function (row) {
            sh_no_array.add(row.shipment_no);
        });
        // 查找所有出库结果
        var boxRows = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", sh_no_array).findAll(); // 查找所有出库结果
        var piArray = common.arrayList();// 存放不同的PI
        boxRows.forEach(function (boxRow) {
            var pi_real = common.get_customer_pi_real(boxRow.pi_number);
            if (piArray.indexOf(pi_real) == -1) {
                piArray.add(pi_real);
            }
        });

        // 逐条PI处理
        piArray.forEach
        piArray.forEach(function (pi_real) {
            var piboxRows = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", sh_no_array).like("pi_number", pi_real).findAll(); // 查找所有出库结果
            if (piboxRows.size() > 0) {
                var pibox0 = piboxRows[0];
                // 订单主表数据
                var rowOrderNew = common.hashMap();
                rowOrderNew.data_source = "TMS";// 数据来源固定值
                rowOrderNew.data_source_no = pi_real;// 数据来源业务单号取运单号
                rowOrderNew.last_update_date = $.now();
                rowOrderNew.status = "New";
                rowOrderNew.agent_sys_status = "New";
                rowOrderNew.bu = "EUMU";//执行BU默认EUMU
                rowOrderNew.cn_shipment_id = pibox0.id;
                rowOrderNew.cn_shipment_no = pibox0.shipment_no;// 记录国内运单id和单号
                rowOrderNew.booking_no = pibox0.booking_no //订舱号
                rowOrderNew.source_port_etd = pibox0.m_etd;// 中国港口预计离港时间
                rowOrderNew.source_port_atd = pibox0.m_atd;// 中国港口实际离港时间
                rowOrderNew.lane_type = "direct";// 运输段类型
                rowOrderNew.inco_term = pibox0.inco_term;
                rowOrderNew.customer_id = pibox0.customer_id;
                rowOrderNew.customer_name = pibox0.customer_name;

                rowOrderNew.work_group = pibox0.log_work_group;
                rowOrderNew.order_type = pibox0.order_type;

                rowOrderNew.business_type = row.business_type;

                rowOrderNew.channel = pibox0.channel;
                rowOrderNew.source_port_id = pibox0.port_of_source_location_id;
                rowOrderNew.source_port_name = pibox0.port_of_source_location_name;// 国内发货港
                rowOrderNew.discharge_port_id = pibox0.dest_location_id;
                rowOrderNew.discharge_port_name = pibox0.dest_location_name;
                rowOrderNew.bl_no = pibox0.bl_no;
                rowOrderNew.total_mw = pibox0.total_mw;
                rowOrderNew.total_volume = pibox0.volume;
                rowOrderNew.total_qty = pibox0.qty;
                rowOrderNew.total_weight = pibox0.weight;
                rowOrderNew.customer_pi_no = pibox0.pi_number;
                rowOrderNew.customer_pi_real = pi_real;
                $.queryService.insert("in_order", rowOrderNew);
            }
        });
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生成EU订单
common.cn_shipment_insert_direct = function ($, rows) {
    shipment_rows.forEach(function (row) {
        if (row.shipment_type != "3") {
            throw "不能引用国内非海运段运单生成欧洲订单";
        }
        if (row.sales_area != "EU") {
            throw "不能引用国内但销售区域非欧洲的运单生成欧洲订单";
        }
        // 已生成EU订单的运单不能再次生成
        var in_orders = $.queryService.select("in_order").eq("cn_shipment_id", row.id).findAll(); // 查询数据
        if (in_orders.size() > 0) {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order.exist_check", [in_orders[0].order_no], "选择的运单已生成EU订单{0}不能再次生成。");
        }
        // 订单主表数据
        var rowOrderNew = common.hashMap();
        rowOrderNew.data_source = "TMS";// 数据来源固定值
        rowOrderNew.data_source_no = row.shipment_no;// 数据来源业务单号取运单号
        rowOrderNew.last_update_date = $.now();
        rowOrderNew.status = "New";
        rowOrderNew.agent_sys_status = "New";
        rowOrderNew.bu = "EUMU";//执行BU默认EUMU
        rowOrderNew.cn_shipment_id = row.id;
        rowOrderNew.cn_shipment_no = row.shipment_no;// 记录国内运单id和单号
        // rowOrderNew.opi_no = row.pi_no;// PO号 
        rowOrderNew.booking_no = row.booking_no //订舱号
        rowOrderNew.source_port_etd = row.m_etd;// 中国港口预计离港时间
        rowOrderNew.source_port_atd = row.m_atd;// 中国港口实际离港时间
        rowOrderNew.lane_type = lane_type;// 运输段类型
        rowOrderNew.inco_term = row.inco_term;
        rowOrderNew.customer_id = row.customer_id;
        rowOrderNew.customer_name = row.customer_name;
        // rowOrderNew.agent_id = row.carrier_id;
        // rowOrderNew.agent_name = row.carrier;// 货代
        rowOrderNew.work_group = row.log_work_group;
        rowOrderNew.order_type = row.order_type;

        if (lane_type == "Inbound") {
            rowOrderNew.business_type = "Stock";// 备货
        }
        else {
            rowOrderNew.business_type = row.business_type;
        }
        rowOrderNew.channel = row.channel;
        rowOrderNew.source_port_id = row.port_of_source_location_id;
        rowOrderNew.source_port_name = row.port_of_source_location_name;// 国内发货港
        rowOrderNew.discharge_port_id = row.dest_location_id;
        rowOrderNew.discharge_port_name = row.dest_location_name;
        // rowOrderNew.discharge_date=
        // rowOrderNew.ship_name = row.ship_name;
        // rowOrderNew.voyage_number = row.voyage_number;
        rowOrderNew.bl_no = row.bl_no;
        // rowOrderNew.container_no = row.container_no;
        // rowOrderNew.seal_no = row.seal_no;
        rowOrderNew.total_mw = row.total_mw;
        rowOrderNew.total_volume = row.volume;
        rowOrderNew.total_qty = row.qty;
        rowOrderNew.total_weight = row.weight;
        // rowOrderNew.customer_pi_no = row.pi_no;
        $.queryService.insert("in_order", rowOrderNew);
        var lines = $.queryService.select("cn_shipment_loadbox_query").eq("shipment_no", row.shipment_no).findAll(); // 查询数据
        lines.forEach(function (line) {
            // 订单货物明细
            var rowLineNew = common.hashMap();
            rowLineNew.order_id = rowOrderNew.id;
            rowLineNew.order_no = rowOrderNew.order_no;
            rowLineNew.cn_shipment_landbox_id = line.id;
            rowLineNew.data_source = rowOrderNew.data_source;
            rowLineNew.last_update_date = $.now();
            rowLineNew.lot_no = line.sh__lot_no;
            rowLineNew.so_no = line.sh__so;
            rowLineNew.so_line_no = line.sh__so_line;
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
            // rowLineNew.releases_batch = line.releasesBatch;
            // rowLineNew.qty_per_pallet = line.qty_per_pallet;
            rowLineNew.bl_no = line.bl_no;
            rowLineNew.inter_company_po = line.sh__pi_no;// PO号 
            rowLineNew.booking_no = line.sh__booking_no //订舱号
            rowOrderNew.customer_pi_no = line.pi_number;
            rowOrderNew.customer_pi_real = common.get_customer_pi_real(line.pi_number);
            var m_vsl_voy = line.sh__m_vsl_voy.trim();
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
            rowLineNew.ship_line = line.sh__shipowner.replace("TRINA.", "");
            rowLineNew.container_type = line.sh__container_no;
            rowLineNew.container_no = line.sh__ontainer_no;
            rowLineNew.seal_no = line.sh__seal_no;
            rowLineNew.cn_source_port_id = line.sh__source_location_id;
            rowLineNew.cn_source_port_name = line.sh__source_location_name.replace("TRINA.", "");// 国内发货港
            rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
            rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
            rowLineNew.source_port_etd = line.sh__m_etd;
            rowLineNew.source_port_atd = line.sh__m_atd;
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
        $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).eq("id", row.id).update();// 更新国内运单数据的欧洲订单号字段
    });
}

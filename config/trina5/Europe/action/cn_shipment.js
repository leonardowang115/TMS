
// 根据国内运单生产EU入库订单
actions.cn_shipment_gen_eu_inbound_order = function ($, namespace, request, response) {
    // C条款的销售区域为EU的海运运单，自动生成
    // 只有从中国去欧洲仓备货的运单，可以直接生成欧洲订单；中国直发欧洲客户(不是备货)的运单，需要放货运营手工生成订单。
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 0) {
        // 随机选取出库结果中的任意一个lot去查询WMS接口【该接口暂未开发(等待WMS确认)】，查询结果中的字段[channel]如果不带[-V]字符串，则该运单认定为备货性质的海运运单，可以生成欧洲订单；
        var boxs = $.queryService.select("tm_shipment_loadbox").eq("shipment_no", rows[0].shipment_no).findAll(); // 查询数据
        var lotArray = common.arrayList();
        if (boxs.size() > 0) {
            lotArray.add(boxs[0].lot_no);
            batchArray = common.eu_wms_search_interface($, null, lotArray);
            var blArray = common.arrayList();

            for (var index = 0; index < batchArray.length; index++) {
                if (batchArray[index].channel.indexOf("-V") == -1) {
                    blArray.add(rows[0].bl_no);
                    break;
                }
            }
            if (blArray.size()) {
                common.cn_shipment_gen_eu_order_in($, blArray);
            }
            else {
                throw common.messageTransport($, "message.cn_shipment_gen_eu_inbound_order.v_check", "WMS接口中数据的channel带-V")
            }
        }
        else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_inbound_order.out_check", "无出库记录")

        }
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生产EU直发订单
actions.cn_shipment_gen_eu_direct_order = function ($, namespace, request, response) {
    // C条款的销售区域为EU的海运运单，自动生成
    // 只有从中国去欧洲仓备货的运单，可以直接生成欧洲订单；中国直发欧洲客户(不是备货)的运单，需要放货运营手工生成订单。
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 0) {
        common.cn_shipment_gen_eu_order($, rows, "direct");
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生产EU订单
actions.cn_shipment_gen_eu_order = function ($, namespace, request, response) {
    // C条款的销售区域为EU的海运运单，自动生成
    // 只有从中国去欧洲仓备货的运单，可以直接生成欧洲订单；中国直发欧洲客户(不是备货)的运单，需要放货运营手工生成订单。
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 0) {
        common.cn_shipment_gen_eu_order($, rows, rows[0].lane_type);
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生成EU订单
common.cn_shipment_gen_eu_order = function ($, shipment_rows, lane_type) {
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
            rowLineNew.latest_eta = line.sh__m_eta;// 最新预期到达日期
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

// 根据国内运单生成EU入库订单
common.cn_shipment_gen_eu_order_in = function ($, blArray) {
    // 入库订单根据定时任务生成
    // 可先查找出所有未生成入库订单的运单，根据提单号合并，再根据提单号来进行生成入库订单操作，入参未提单号集合

    var lane_type = "Inbound";
    blArray.forEach(function (bl) {
        // 根据提单号查找运单号集合
        // var arr1 = $.jdbcTemplate.queryForList("select distinct shipment_no from tri_tm_shipment where bl_no='" + bl + "'"); // 查询数据
        // var sh_no_arr = common.arrayList();
        // arr1.forEach(function (arr) {
        //     // sh_no_arr.add(arr.shipment_no);
        // });
        // common.getLogger("***日志示例***").info("msg" + common.toJson(sh_no_arr));
        var shipment_rows = $.queryService.select("cn_shipment_query").in("bl_no", bl).eq("shipment_type", "3").eq("sales_area", "EU").findAll(); // 查询数据
        if (shipment_rows.size() > 0) {// 理论上一定会有数据

            var shipment_no_array = common.arrayList();
            var is_out_line = true;
            for (var index = 0; index < shipment_rows.length; index++) {
                var row = shipment_rows[index];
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
    
                if (lane_type == "Inbound") {
                    // 分销和项目的备货订单，订单类型=组件，业务类型=备货，渠道=4期运单上的销售类型字段
                    rowOrderNew.order_type ="Module";
                    rowOrderNew.business_type = "Stock";// 备货
                }
                else {
                    rowOrderNew.order_type =row.order_type;
                    rowOrderNew.business_type = row.business_type;
                }
                rowOrderNew.channel = row.channel;
                rowOrderNew.source_port_id = row.port_of_source_location_id;
                rowOrderNew.source_port_name = row.port_of_source_location_name;// 国内发货港
                rowOrderNew.discharge_port_id = row.dest_location_id
                rowOrderNew.discharge_port_name = row.dest_location_name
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
                    rowLineNew.cn_source_port_name = line.sh__source_location_name ? line.sh__source_location_name.replace("TRINA.", "") : "";// 国内发货港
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
                $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).set("eu_order_process", "COMPLETED").eq("bl_no", bl).eq("shipment_type", "3").eq("sales_area", "EU").update();// 更新国内运单数据的欧洲订单号字段
            }
        } else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl, "根据BL[{0}]未找到运单。");
        }
    });
}
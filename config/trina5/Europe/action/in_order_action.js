
// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 导入订单和明细
actions.in_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    // request.body.aux:{code=eu_order_line_import, action=eu_order_line_import, file=eu_order_line_import.xlsx=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx, _TX_CODE=, selectRows=[], _file_name=eu_order_line_import.xlsx, sheet=Sheet0, fileNames=[{fileName=eu_order_line_import.xlsx, code=e4266f15e7828e7e945cc12d326f86ad91f7fd64.xlsx}]}
    var pageRows = request.body.aux.selectRows;//获取从页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    var importNew = common.import_head($, "inOrder", request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list

    if (rows.size() < 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var groupArray = new Array();
    var outArray = common.arrayList()
    // 先全部进行数据校验
    rows.forEach(function (rowHead) {
        var row = rowHead.header;

        // 统计发货数量
        /*
        var groupMap = common.array_find(groupArray, row.order__channel);
        if (groupMap) {
            groupMap.qty += row.qty;
        }
        else {
            groupMap = new Object();
            groupMap.channel = row.order__channel;
            groupMap.qty = row.qty;
            groupArray.push(groupMap);
        }
        */
        var lineErrorMsg = common.order_import_check($, row);
        if (row.order__lane_type == "Outbound") {
            var outMap = common.outArray_find(outArray, row.so_no, row.product);
            if (outMap) {
                outMap.qty += row.qty;
                var excel_num = row._row_num + 1
                outMap.rownumstr += "," + excel_num;
            } else {
                var outMapNew = common.hashMap();
                outMapNew.so_no = row.so_no;
                outMapNew.product = row.product;
                outMapNew.qty = row.qty;
                outMapNew.excel_num = row._row_num + 1
                var excel_num = row._row_num + 1
                outMapNew.rownumstr = excel_num
                outArray.add(outMapNew);
            }
        }
        if (lineErrorMsg && lineErrorMsg != "") {// 如果有错误提示则错误行数+1《并将错误提示显示》
            failCount++;
            errorMsg += "第" + row._row_num + 1 + "行 " + lineErrorMsg;
        }
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.order__customer_pi_no + "】", lineErrorMsg);//导入记录明细map
        importlines.add(importLineNew);
    });


    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.batchInsert("in_import_line", importlines);// 批量插入导入记录明细表数据
    }, 3000);
    outArray.forEach(function (outrow) {
        var lineErrorMsg = common.order_import_so_qty_check($, outrow);
        if (lineErrorMsg && lineErrorMsg != "") {// 如果有错误提示则错误行数+1《并将错误提示显示》

            errorMsg += "第" + outrow.rownumstr + "行 " + lineErrorMsg;
            var import_line = $.queryService.select("in_import_line").eq("import_id", importNew.id).eq("excel_row", outrow.excel_num).find(); // 查询数据
            if (import_line) {
                if (import_line.import_status = "SUCCESS") { failCount++; }
                $.queryService.createUpdate("in_import_line").set("import_status", "FAIL").set("message", (import_line.message || "") + lineErrorMsg).eq("id", import_line.id).update();// 更新数据
            } else {
                failCount++;
                var importLineNew = common.import_line($, importNew.id, outrow.excel_num, "So No【" + row.so_no + "】product【" + row.product + "】", lineErrorMsg);//导入记录明细map
                $.queryService.insert("in_import_line", importLineNew); // 插入数据
            }
        }
    });

    if (failCount > 0) {
        response.code = 'refresh';
        response.message = common.messageTransportArgs($, "message.order_import.check_message", [rows.length, failCount], "导入失败，共{0}条数据，其中{1}条校验失败。详细校验信息请进入“导入记录查询”页面中查看。");
        return;
    }

    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var rowNew = common.hashMap();
        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。 
        var orderRows;
        if (row.lane_type == "Outbound") {
            // 出库订单-----使用excel导入订单数据：
            // 1.1、判断唯一订单头的字段为：[Channel][Agent][Customer][Customer PI]
            // 1.2、判断唯一订单行的字段为：[Inter-Company PO][Release Batch][Batch][Customer][Date]
            orderRows = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).eq("customer_pi_no", row.order__customer_pi_no).findAll(); // 
        } else {
            // 港口直发订单
            // 按customerPI分组，一个customerPI为一个欧洲港口直发订单；
            orderRows = $.queryService.select("in_order").eq("customer_pi_no", row.order__customer_pi_no).findAll(); // 
        }
        var orderRows = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).eq("customer_pi_no", row.order__customer_pi_no).findAll(); // 
        if (orderRows.size() == 0) {
            rowNew.data_source = "input";
            rowNew.data_source_no = importNew.import_no;
            rowNew.last_update_date = $.now();
            rowNew.status = "New";
            rowNew.agent_sys_status = "New";
            rowNew.bu = "EUMU";//执行BU默认EUMU
            // rowNew.opi_no = row.order__opi_no;
            rowNew.customer_pi_no = row.order__customer_pi_no;
            rowNew.inco_term = row.order__inco_term;
            rowNew.order_type = row.order__order_type;
            rowNew.business_type = row.order__business_type;
            rowNew.work_group = row.order__work_group;
            rowNew.owner = row.order__owner;
            rowNew.channel = row.order__channel;
            rowNew.ship_line = row.order__ship_line;
            rowNew.ship_name = row.order__ship_name;
            rowNew.voyage_number = row.order__voyage_number;
            rowNew.container_no = row.order__container_no;
            rowNew.seal_no = row.order__seal_no;
            rowNew.latest_eta = row.order__latest_eta;
            rowNew.original_eta = row.order__original_eta;
            rowNew.source_port_name = row.order__source_port_name;
            rowNew.sour_location_type = row.order__sour_location_type;
            rowNew.source_location_name = row.order__source_location_name;
            rowNew.dest_location_type = row.order__dest_location_type;
            rowNew.dest_location_name = row.order__dest_location_name;
            rowNew.dest_location_contact = row.order__dest_location_contact;
            rowNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
            rowNew.dest_location_contact_email = row.order__dest_location_contact_email;
            rowNew.owner_remark = row.order__owner_remark;
            rowNew.request_release_date = row.order__request_release_date;
            rowNew.agent_import = row.order__agent_import;
            rowNew.wms_stock = row.order__wms_stock;
            rowNew.release_count = row.order__release_count;
            rowNew.lane_type = row.order__lane_type;
            rowNew.agent_id = row.order__agent_id;
            rowNew.agent_name = row.order__agent_name;
            rowNew.customer_id = row.order__customer_id;
            rowNew.customer_name = row.order__customer_name;
            $.queryService.insert("in_order", rowNew);

        }
        else if (orderRows.size() > 1) {
            throw common.messageTransportArgs($, "message.order_import.check_order_repeat", "系统已经存在多个订单。");
        }
        else {
            rowNew = orderRows[0];
            if ((rowNew.status || "New") != "New") {
                throw common.messageTransportArgs($, "message.order_import.check_order_new", [rowNew.order_no], "系统已经导入订单【{0}】且订单非新增状态，无法更新。");
            }
            rowNew.data_source = "input";
            rowNew.data_source_no = importNew.import_no;
            rowNew.last_update_date = $.now();
            // rowNew.opi_no = row.order__opi_no;
            rowNew.customer_pi_no = row.order__customer_pi_no;
            rowNew.inco_term = row.order__inco_term;
            // rowNew.execute_bu = row.order__execute_bu;
            rowNew.order_type = row.order__order_type;
            rowNew.business_type = row.order__business_type;
            rowNew.work_group = row.order__work_group;
            rowNew.owner = row.order__owner;
            rowNew.ship_line = row.order__ship_line;
            rowNew.ship_name = row.order__ship_name;
            rowNew.voyage_number = row.order__voyage_number;
            rowNew.container_no = row.order__container_no;
            rowNew.seal_no = row.order__seal_no;
            rowNew.latest_eta = row.order__latest_eta;
            rowNew.original_eta = row.order__original_eta;
            rowNew.source_port_name = row.order__source_port_name;
            rowNew.sour_location_type = row.order__sour_location_type;
            rowNew.source_location_name = row.order__source_location_name;
            rowNew.dest_location_type = row.order__dest_location_type;
            rowNew.dest_location_name = row.order__dest_location_name;
            rowNew.dest_location_contact = row.order__dest_location_contact;
            rowNew.dest_location_contact_tel = row.order__dest_location_contact_tel;
            rowNew.dest_location_contact_email = row.order__dest_location_contact_email;
            rowNew.owner_remark = row.order__owner_remark;
            rowNew.wms_stock = row.order__wms_stock;
            rowNew.release_count = row.order__release_count;
            rowNew.lane_type = row.order__lane_type;
            // rowNew.agent_sys_status = "New";
            // rowNew.bu = "EUMU";
            // orderRow.channel = row.order__channel;
            // orderRow.request_release_date = row.order__request_release_date;
            // orderRow.agent_import = row.order__agent_import;
            // orderRow.agent_id = row.order__agent_id;
            // orderRow.agent_name = row.order__agent_name;
            // orderRow.customer_id = row.order__customer_id;
            $.queryService.update("in_order", rowNew);// 更新整行数据
        }

        var rowLineNew = common.hashMap();
        // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
        var orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("inter_company_po", row.inter_company_po).and(" to_char(request_release_date,'yyyy-mm-dd')='" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "' ").findAll();
        if (orderLineRows.size() > 0) {//更新数据
            rowLineNew = orderLineRows[0];
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = row.releases_batch;
            // rowLineNew.lot_no = row.lot_no;
            rowLineNew.so_no = row.so_no;
            rowLineNew.so_line_no = row.so_line_no;
            rowLineNew.product_id = row.product_id;
            rowLineNew.product = row.product;
            rowLineNew.product_category1 = row.product_category1;
            rowLineNew.product_category2 = row.product_category2;
            rowLineNew.product_category3 = row.product_category3;
            rowLineNew.power = row.power;
            rowLineNew.pallets = row.pallets;
            rowLineNew.qty_per_pallet = row.qty_per_pallet;
            rowLineNew.qty = row.qty;
            rowLineNew.line_mw = row.watts / 1000000;
            rowLineNew.weight = row.weight;
            rowLineNew.volumn = row.volumn;
            rowLineNew.so_tax = row.so_tax;
            rowLineNew.watts = row.watts;
            rowLineNew.release_count = row.release_count;
            rowLineNew.bl_no = row.bl_no;
            // rowLineNew.request_release_date = row.request_release_date;
            // rowLineNew.customer_pi_no = row.customer_pi_no;
            // rowLineNew.inter_company_po = row.inter_company_po;
            rowLineNew.location = row.location;
            rowLineNew.bl_no = row.bl_no;
            rowLineNew.booking_no = row.booking_no;
            rowLineNew.ship_line = row.ship_line;
            rowLineNew.ship_name = row.ship_name;
            rowLineNew.voyage_number = row.voyage_number;
            rowLineNew.container_no = row.container_no;
            rowLineNew.seal_no = row.seal_no;
            rowLineNew.original_eta = row.original_eta;
            rowLineNew.latest_eta = row.latest_eta;
            rowLineNew.cn_source_port_id = row.source_port_id;
            rowLineNew.cn_source_port_name = row.source_port_name;
            rowLineNew.cn_source_port_id = row.source_port_id;
            rowLineNew.cn_source_port_name = row.cn_source_port_name;
            $.queryService.update("in_order_line", rowLineNew);// 更新整行数据
        } else {
            rowLineNew.order_id = rowNew.id;
            rowLineNew.order_no = rowNew.order_no;
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = row.releases_batch;
            rowLineNew.request_release_date = row.request_release_date;
            rowLineNew.lot_no = row.lot_no;
            rowLineNew.so_no = row.so_no;
            rowLineNew.so_line_no = row.so_line_no;
            rowLineNew.product_id = row.product_id;
            rowLineNew.product = row.product;
            rowLineNew.product_category1 = row.product_category1;
            rowLineNew.product_category2 = row.product_category2;
            rowLineNew.product_category3 = row.product_category3;
            rowLineNew.power = row.power;
            rowLineNew.pallets = row.pallets;
            rowLineNew.qty_per_pallet = row.qty_per_pallet;
            rowLineNew.qty = row.qty;
            rowLineNew.watts = row.watts || (rowLineNew.power || 0) * (rowLineNew.qty || 0);
            rowLineNew.line_mw = rowLineNew.watts / 1000000;
            rowLineNew.weight = row.weight;
            rowLineNew.volumn = row.volumn;
            rowLineNew.so_tax = row.so_tax;
            rowLineNew.release_count = row.release_count;
            rowLineNew.inter_company_po = row.inter_company_po;
            rowLineNew.location = row.location;
            rowLineNew.bl_no = row.bl_no;
            rowLineNew.bl_no = row.bl_no;
            rowLineNew.booking_no = row.booking_no;
            rowLineNew.ship_line = row.ship_line;
            rowLineNew.ship_name = row.ship_name;
            rowLineNew.voyage_number = row.voyage_number;
            rowLineNew.container_no = row.container_no;
            rowLineNew.seal_no = row.seal_no;
            rowLineNew.original_eta = row.original_eta;
            rowLineNew.latest_eta = row.latest_eta;
            rowLineNew.cn_source_port_id = row.source_port_id;
            rowLineNew.cn_source_port_name = row.source_port_name;
            rowLineNew.cn_source_port_id = row.source_port_id;
            rowLineNew.cn_source_port_name = row.cn_source_port_name;
            // rowLineNew.customer_pi_no = row.customer_pi_no;
            $.queryService.insert("in_order_line", rowLineNew);
        }
        common.update_order_total($, rowNew);
    });
    response.message = common.messageTransportArgs($, "message.order_import.success_message", [rows.length], "导入成功，共{0}条数据。");
}

common.outArray_find = function (dataArray, so_no, product) {
    for (var index = 0; index < dataArray.length; index++) {
        if (dataArray[index].so_no == so_no && dataArray[index].product == product) {
            return dataArray[index];
        }
    }
}

// 订单导入校验
common.order_import_check = function ($, import_data) {
    var lineErrorMsg = "";

    // 出库订单-----使用excel导入订单数据：
    // 	1.1、判断唯一订单头的字段为：[Channel][Agent][Customer][Customer PI]
    // 	1.2、判断唯一订单行的字段为：[Inter-Company PO][Release Batch][Batch][Customer][Date]

    // 非空判断
    if (!import_data.order__channel) {
        lineErrorMsg += common.messageTransport($, "message.order_import.channel_check", "Channel不能为空；");
    }
    else {
        import_data.order__channel = import_data.order__channel.toUpperCase();
        if (import_data.order__channel != "DISTRIBUTION" && import_data.order__channel != "UTILITY") {
            lineErrorMsg += common.messageTransport($, "message.order_import.chanel_check", "CHANEL必须为DISTRIBUTION或UTILITY；");
        }
        else if (import_data.order__channel == "UTILITY" && !import_data.releases_batch) {// channel为Utility时，Releases Batch 必填
            lineErrorMsg += common.messageTransport($, "message.order_import.releases_batch_check", "Releases Batch为空（Channel为UTILITY时，Releases Batch 必填）");
        }
        else if (import_data.order__channel == "DISTRIBUTION" && !import_data.lot_no) {// channel为DISTRIBUTION时，lot_no(Batch) 必填
            lineErrorMsg += common.messageTransport($, "message.order_import.batch_check", "Batch为空（Channel为DISTRIBUTION时，Batch必填）");
        }
    }
    if (!import_data.request_release_date) {
        lineErrorMsg += common.messageTransport($, "message.order_import.request_release_date_check", "Date不能为空；");
    }
    if (!import_data.order__agent_import) {
        lineErrorMsg += common.messageTransport($, "message.order_import.agent_import_check", "Agent不能为空；");
    }
    else {
        if (import_data.order__agent_import == "Direct to site delivery") {// 导入时agent填的是Direct to site delivery，此时运输段类型lane_type为direct，货代需要通过releases_batch关联国内运单海运段的xxx字段
            import_data.order__lane_type = "direct";
            // 直发时，为始发港，校验location是否为港口基础数据。
            var location_rows = $.queryService.select("md_location").eq("name", import_data.location).in("type", "port").findAll(); // 查询港口数据
            if (location_rows.size() == 0) {
                lineErrorMsg += common.messageTransportArgs($, "message.order_import.location_check", [import_data.location], "Location【{0}】校验错误，未维护此地址;");
            }
        }
        else {// 货代导入非Direct to site delivery需要校验货代，根据货代名称写入货代id
            import_data.order__lane_type = "Outbound";
            var agent_array = import_data.order__agent_import.split(" ");
            import_data.order__agent_name = agent_array[0];
            // if (agent_array.length > 1) {
            //     import_data.order__agent_name = agent_array[1];
            // 1.Direct to site delivery，lane_type(运输段类型)为direct(港口直发)
            // 2.非Direct to site delivery，lane_type(运输段类型)为outbound(出仓)，货代+“ ”+仓库，空格拆分，前面货代做校验，后面仓库不校验
            // }
            var agent_rows = $.queryService.select("md_party").eq("name", import_data.order__agent_name).findAll(); // 查询数据
            if (agent_rows.size() == 1) {
                import_data.order__agent_id = agent_rows[0].id;
            }
            else {
                lineErrorMsg += common.messageTransportArgs($, "message.order_import.agent_check", [import_data.order__agent_name], "查找货代【{0}】出错，未维护此货代；");
            }
        }
    }
    if (!import_data.inter_company_po) {
        lineErrorMsg += common.messageTransport($, "message.order_import.inter_company_po_check", "Inter-Company PO不能为空；");
    }
    if (!import_data.order__customer_name) {
        lineErrorMsg += common.messageTransport($, "message.order_import.customer_check", "Customer不能为空；");
    }
    else {
        var customer_rows = $.queryService.select("md_party").eq("name", import_data.order__customer_name).findAll(); // 查询数据
        if (customer_rows.size() == 1) {
            import_data.order__customer_id = customer_rows[0].id;
        }
        else {
            // 暂时不校验客户
            // lineErrorMsg += "查找客户【" + import_data.order__customer_name + "】出错，未维护客户或维护了相同的客户。";
        }
    }
    if (!import_data.order__customer_pi_no) {
        lineErrorMsg += common.messageTransport($, "message.order_import.customer_pi_no_check", "Customer PI不能为空；");
    }
    if ((!import_data.power) && import_data.power != 0) {// power为空（空但不为0）
        // if (!import_data.power) {
        lineErrorMsg += common.messageTransport($, "message.order_import.power_check", "Power不能为空；");
    }
    if (!import_data.qty) {
        lineErrorMsg += common.messageTransport($, "message.order_import.qty_check", "QTY不能为空；");
    }
    // if (!import_data.releases_batch && !import_data.lot_no) {
    //     lineErrorMsg += common.messageTransport($, "message.order_import.lot_no_check", "Releases Batch 和 Batch不能同时为空。");
    // }
    // 导入后，SO是否存在及放货数量校验：
    // 1.3.1、按SO+货物代码分组，并查询历史中相同SO+货物的订单行数量，进行数量汇总；
    // 1.3.2、查询SO接口数据，校验SO号是否存在，不存在则不允许导入；
    // 1.3.3、查询SO接口数据，SO+货物的汇总数量是否已超过SO接口数据的数量，是则不允许导入；
    if (import_data.order__lane_type == "Outbound") {
        if (!common.so_check_by_so($, import_data.so_no)) {
            lineErrorMsg += common.messageTransportArgs($, "message.order_import.so_no_check", [import_data.so_no], "SO号[{0}]在SO接口数据中不存在；");
        }
        else {
        }
    }
    else {
        // 3.2、订单导入时校验release_batch和batch字段不能同时为空；
        // 3.3、按照订单导入的情况，去查询WMS接口【该接口待WMS确认，本周三前完成确认】：
        // 	3.3.1、有batch信息的，按照batch信息去查询WMS接口，按返回结果补充订单行信息，一个batch对应一个订单号；
        // 	3.3.2、无batch信息的，按照release_batch+customerPI去查询WMS接口，按返回结果补充订单行信息，一个release_batch+customerPI可能会有多个batch，查询到的信息，每个batch对应一个订单行。

        var batchArray;
        if (import_data.lot_no) {
            var lotArray = common.arrayList();
            lotArray.add(import_data.lot_no)
            common.getLogger("***日志示例***").info("lotArray:" + common.toJson(lotArray));
            batchArray = common.eu_wms_search_interface($, null, lotArray);
        } else if (import_data.releases_batch) {
            var releaseBatchPI = common.hashMap();
            releaseBatchPI.releaseBatch = import_data.releases_batch;
            releaseBatchPI.pi = import_data.customer_pi_no;
            var releaseBatchPIArray = common.arrayList();
            releaseBatchPIArray.add(releaseBatchPI)
            common.getLogger("***日志示例***").info("releaseBatchPIArray:" + common.toJson(releaseBatchPIArray));
            batchArray = common.eu_wms_search_interface($, releaseBatchPIArray, null);
        }
        common.getLogger("***日志示例***").info("batchArray:" + common.toJson(batchArray));
        if (batchArray && batchArray.size() > 0) {
            import_data.releases_batch = batchArray[0].releaseBatch;
            import_data.customer_pi_no = batchArray[0].pi;
            import_data.lot_no = batchArray[0].lotNo;
            import_data.product = batchArray[0].type;
            import_data.location = batchArray[0].loc;
            var power = batchArray[0].power.trim();
            import_data.power = power.substring(0, power.length - 1)
            import_data.qty = batchArray[0].qty;
        }

        // 3.4、获取总部运单的航运信息：
        // 	3.4.1、在获取到所有订单行的信息后，依次使用batch字段去查询总部运单的出库数据、运单明细数据(先查出库，查不到查运单明细)【欧洲订单行.batch = 出库结果.lotNo；欧洲订单行.batch = 运单明细.lotNo;】【查到出库还要车运单明细吗？】
        // 	3.4.2、根据查到的总部运单出库结果或总部运单明细，获取对应运单的海运信息：提单号、订舱号、箱封号、船公司、船名、航次、中国港口、中国港口etd、中国港口ata等信息；【多个随机取】
        var shipmentBoxArray = $.queryService.select("tm_shipment_loadbox").eq("lot_no", import_data.lot_no).findAll(); // 查询数据
        common.getLogger("***日志示例***").info("shipmentBoxArray:" + common.toJson(shipmentBoxArray));
        if (shipmentBoxArray && shipmentBoxArray.size() > 0) {
            import_data.bl_no = shipmentBoxArray[0].bl_no;
            import_data.booking_no = shipmentBoxArray[0].booking_no;
            import_data.ship_line = shipmentBoxArray[0].ship_line;
            import_data.ship_name = shipmentBoxArray[0].ship_name;
            import_data.voyage_number = shipmentBoxArray[0].voyage_number;
            // import_data.container_type = shipmentBoxArray[0].container_type;
            import_data.container_no = shipmentBoxArray[0].container_no;
            import_data.seal_no = shipmentBoxArray[0].seal_no;
            import_data.original_eta = shipmentBoxArray[0].original_eta;
            import_data.latest_eta = shipmentBoxArray[0].latest_eta;
            import_data.cn_source_port_id = shipmentBoxArray[0].source_port_id;
            import_data.cn_source_port_name = shipmentBoxArray[0].source_port_name;
            import_data.cn_source_port_id = shipmentBoxArray[0].source_port_id;
            import_data.cn_source_port_name = shipmentBoxArray[0].cn_source_port_name;
        } else {
            var shipmentLineArray = $.queryService.select("tm_shipment_line").eq("lot_no", import_data.lot_no).findAll(); // 查询数据
            common.getLogger("***日志示例***").info("shipmentLineArray:" + common.toJson(shipmentLineArray));
            if (shipmentLineArray && shipmentLineArray.size() > 0) {
                import_data.bl_no = shipmentLineArray[0].bl_no;
                import_data.booking_no = shipmentLineArray[0].booking_no;
                import_data.ship_line = shipmentLineArray[0].ship_line;
                import_data.ship_name = shipmentLineArray[0].ship_name;
                import_data.voyage_number = shipmentLineArray[0].voyage_number;
                // import_data.container_type = shipmentLineArray[0].container_type;
                import_data.container_no = shipmentLineArray[0].container_no;
                import_data.seal_no = shipmentLineArray[0].seal_no;
                import_data.original_eta = shipmentLineArray[0].original_eta;
                import_data.latest_eta = shipmentLineArray[0].latest_eta;
                import_data.cn_source_port_id = shipmentLineArray[0].source_port_id;
                import_data.cn_source_port_name = shipmentLineArray[0].source_port_name;
                import_data.cn_source_port_id = shipmentLineArray[0].source_port_id;
                import_data.cn_source_port_id = shipmentLineArray[0].source_port_id;
            }
        }
    }
    return lineErrorMsg;
}

// 判断数量是否超SO合计数量
common.order_import_so_qty_check = function ($, outrow) {
    var lineErrorMsg = "";
    var arr1 = $.jdbcTemplate.queryForList("select sum(qty) qty from tri_in_order_line where product='" + outrow.product + "' and so_no='" + outrow.so_no + "'"); // 查询数据
    var so_interface_qty = common.so_total_qty($, outrow.so_no);
    if ((outrow.qty || 0) + (arr1[0].qty || 0) > (so_interface_qty || 0)) {
        lineErrorMsg += common.messageTransportArgs($, "message.order_import.so_no_qty_check", [arr1[0].qty || 0, outrow.rownumstr, outrow.qty || 0, so_interface_qty || 0], "已导入数量合计[{0}]与本次导入行[{1}]数量合计[{2}]之和大于在SO接口表汇总数量[{3}]；");
    }
    return lineErrorMsg;
}

// 判断是否存在SO
common.so_check_by_so = function ($, so_no) {
    var soList = $.queryService.select("tm_so_order").eq("order_number", so_no).findAll(); // 查询数据
    return soList.size() > 0;
}

// 获取SO合计数量
common.so_total_qty = function ($, so_no) {
    var sql = "select sum(ordered_quantity)qty from tri_tm_so_order_line where header_id in (select header_id from tri_tm_so_order where order_number='" + so_no + "')";
    var arr1 = $.jdbcTemplate.queryForList(sql); // 查询数据
    return arr1[0].qty;
}

// 完善订单信息、同时检验数据-根据各名称更新客户ID、货代ID、港口ID、发货地信息、收货地信息
common.complete_order_information = function ($, order_row) {
    var lineErrorMsg = "";
    if (order_row.channel != "Distribution" && order_row.channel != "Utility") {
        lineErrorMsg += "Chanel必须为Distribution或Utility；";
    }
    // 根据客户名称写入客户id，暂时不校验客户
    var customer_rows = $.queryService.select("md_party").eq("name", order_row.customer_name).findAll(); // 查询数据
    if (customer_rows.size() == 1) {
        order_row.customer_id = customer_rows[0].id;
    }
    else {
        // 暂时不校验客户
        // lineErrorMsg += "查找客户【" + order_row.customer_name + "】出错，未维护客户或维护了相同的客户。";
    }
    // 货代导入非Direct to site delivery需要校验货代，根据货代名称写入货代id
    if (order_row.agent_import != "Direct to site delivery") {
        var agent_rows = $.queryService.select("md_party").eq("name", order_row.agent_name).findAll(); // 查询数据
        if (agent_rows.size() == 1) {
            order_row.agent_id = agent_rows[0].id;
        }
        else {
            lineErrorMsg += "查找货代【" + order_row.agent_name + "】出错，未维护此货代；";
        }
    }
    // 根据港口名称写入港口id
    // var source_port_rows = $.queryService.select("md_port_query").eq("name", order_row.source_port_name).findAll(); // 查询数据
    // if (source_port_rows.size() == 1) {
    //     order_row.source_port_id = source_port_rows[0].id;
    // }
    // else {
    //     lineErrorMsg += "查找港口【" + order_row.source_port_name + "】出错，未维护港口或维护了相同的港口。";

    // }
    // 根据发货地址名称写入发货地相关信息
    // var sour_rows = $.queryService.select("md_location").eq("name", order_row.source_location_name).in("type", "location,transportation,warehouse").findAll(); // 查询数据
    // if (sour_rows.size() == 1) {
    //     order_row.source_location_id = sour_rows[0].id;
    //     order_row.sour_location_country = sour_rows[0].iso1;
    //     order_row.sour_location_postal = sour_rows[0].postal_code;
    //     order_row.sour_location_description = sour_rows[0].description;
    //     if (sour_rows[0].type == "warehouse") {
    //         order_row.sour_stock_code = sour_rows[0].code;
    //     }
    // }
    // else {
    //     lineErrorMsg += "查找发货地址【" + order_row.source_location_name + "】出错，未维护地址或维护了相同的地址。";
    // }
    // 根据收货地址名称写入收货地相关信息
    // var dest_rows = $.queryService.select("md_location").eq("name", order_row.dest_location_name).in("type", "location,transportation,warehouse").findAll(); // 查询数据
    // if (dest_rows.size() == 1) {
    //     order_row.dest_location_id = dest_rows[0].id;
    //     order_row.dest_location_country = dest_rows[0].iso1;
    //     order_row.dest_location_postal = dest_rows[0].postal_code;
    //     order_row.dest_location_description = dest_rows[0].description;
    //     if (dest_rows[0].type == "warehouse") {
    //         order_row.dest_stock_code = dest_rows[0].code;
    //     }
    // }
    // else {
    //     lineErrorMsg += "查找收货地址【" + order_row.dest_location_name + "】出错，未维护地址或维护了相同的地址。";
    // }
    return lineErrorMsg;
}

// 合计订单总数量、总体积、总重量、总功率
common.update_order_total = function ($, orderRow) {
    // 新增完订单和明细之后，在处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(pallets) pallets,sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn,listagg(DISTINCT location,',') within group(order by order_line_no) as locations,listagg(DISTINCT product,',') within group(order by order_line_no) as products,listagg(DISTINCT inter_company_po,',') within group(order by order_line_no) as inter_company_pos,listagg(DISTINCT lot_no,',') within group(order by order_line_no) as lot_nos from tri_in_order_line where order_id = " + orderRow.id + " group by order_id"); // 查询数据
    if (updateLists.size() > 0) {
        orderRow.total_pallets = updateLists[0].pallets;
        orderRow.total_qty = updateLists[0].qty;
        orderRow.total_weight = updateLists[0].weight;
        orderRow.total_mw = updateLists[0].line_mw;
        orderRow.total_volumn = updateLists[0].volumn;
        orderRow.locations = updateLists[0].locations ? updateLists[0].locations.substring(0, 1000) : "";
        orderRow.products = updateLists[0].products ? updateLists[0].products.substring(0, 1000) : "";
        orderRow.inter_company_pos = updateLists[0].inter_company_pos ? updateLists[0].inter_company_pos.substring(0, 1000) : "";
        orderRow.lot_nos = updateLists[0].lot_nos ? updateLists[0].lot_nos.substring(0, 1000) : "";
        $.queryService.update("in_order", orderRow);// 更新整行数据
    }
}

// 接收订单数据-通过adapter接收订单数据
actions.in_order_interface_import = function ($, namespace, request, response) {
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    bodys.forEach(function (row) {
        var rowOrderNew = common.hashMap();
        rowOrderNew.data_source = row.dataSource;
        rowOrderNew.last_update_date = $.now();
        rowOrderNew.agent_sys_status = "New";
        rowOrderNew.inco_term = row.incoTerm;
        // rowOrderNew.opi_no = row.opiNo;
        rowOrderNew.customer_pi_no = row.customerPiNo;
        rowOrderNew.customer_name = row.customerName;
        rowOrderNew.bu = row.executeBu;
        rowOrderNew.work_group = row.workGroup;
        rowOrderNew.order_type = row.orderType;
        rowOrderNew.business_type = row.businessType;
        rowOrderNew.lane_type = row.laneType;
        rowOrderNew.owner = row.owner;
        rowOrderNew.agent_name = row.agentName;
        rowOrderNew.channel = row.channel;
        rowOrderNew.total_qty = row.totalQty;
        rowOrderNew.total_volumn = row.totalVolumn;
        rowOrderNew.total_weight = row.totalWeight;
        rowOrderNew.total_mw = row.totalMw;
        rowOrderNew.ship_line = row.shipLine;
        rowOrderNew.ship_name = row.shipName;
        rowOrderNew.voyage_number = row.voyageNumber;
        rowOrderNew.bl_no = row.blNo;
        rowOrderNew.container_no = row.containerNo;
        rowOrderNew.seal_no = row.sealNo;
        rowOrderNew.original_eta = row.originalEta;
        rowOrderNew.latest_eta = row.latestEta;
        rowOrderNew.source_port_name = row.portOfSourceLocationName;
        rowOrderNew.source_port_code = row.portOfSourceLocationCode;
        rowOrderNew.source_location_id = row.sourceLocationId;
        rowOrderNew.source_location_name = row.sourceLocationName;
        rowOrderNew.sour_location_type = row.sourLocationType;
        rowOrderNew.sour_stock_code = row.sourStockCode;
        rowOrderNew.sour_location_country = row.sourLocationCountry;
        rowOrderNew.sour_location_postal = row.sourLocationPostal;
        rowOrderNew.sour_location_description = row.sourLocationDescription;
        rowOrderNew.dest_location_id = row.destLocationId;
        rowOrderNew.dest_location_name = row.destLocationName;
        rowOrderNew.dest_location_type = row.destLocationType;
        rowOrderNew.dest_stock_code = row.destStockCode;
        rowOrderNew.dest_location_country = row.destLocationCountry;
        rowOrderNew.dest_location_postal = row.destLocationPostal;
        rowOrderNew.dest_location_description = row.destLocationDescription;
        rowOrderNew.dest_location_contact = row.destLocationContact;
        rowOrderNew.dest_location_contact_tel = row.destLocationContactTel;
        rowOrderNew.dest_location_contact_email = row.destLocationContactEmail;
        rowOrderNew.owner_remark = row.ownerRemark;
        common.complete_order_information($, rowOrderNew);
        $.queryService.insert("in_order", rowOrderNew);
        var lines = common.arrayList();
        row.orderLineList.forEach(function (line) {
            var rowLineNew = common.hashMap();
            rowLineNew.order_id = rowOrderNew.id;
            rowLineNew.order_no = rowOrderNew.order_no;
            rowLineNew.data_source = row.dataSource;
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = line.releasesBatch;
            rowLineNew.lot_no = line.lotNo;
            rowLineNew.so_no = line.soNo;
            rowLineNew.so_line_no = line.soLineNo;
            rowLineNew.product = line.product;
            rowLineNew.product_category1 = line.productCategory1;
            rowLineNew.product_category2 = line.productCategory2;
            rowLineNew.product_category3 = line.productCategory3;
            rowLineNew.power = line.power;
            rowLineNew.pallets = line.pallets;
            rowLineNew.qty_per_pallet = line.qtyPerPallet;
            rowLineNew.qty = line.qty;
            rowLineNew.line_mw = line.lineMw;
            rowLineNew.weight = line.weight;
            rowLineNew.volumn = line.volumn;
            lines.add(rowLineNew);
        });
        $.queryService.batchInsert("in_order_line", lines);// 批量插入数据
    });
    response.code = '200';
    response.message = '推送成功';
}

//将字符串转换成二进制形式，中间用空格隔开
common.strToBinary = function (str) {
    var result = [];
    var list = str.split("");
    for (var i = 0; i < list.length; i++) {
        if (i != 0) {
            result.push(" ");
        }
        var item = list[i];
        var binaryStr = item.charCodeAt().toString(2);
        result.push(binaryStr);
    }
    return result.join("");
}

// 保存订单方法-新增和修改订单是保存
actions.save_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    /*
    page中按钮配置includeSubDatasets="true"，会将明细数据一并传后台，结构参考如下：
    {
        "attachments": {
            "rows": [{"id": ""}]
        },
        "header": {
            "id": ""
        },
        "lines": {
            "rows": [{}]
        }
    }
    */
    var order_id = "";
    rows.forEach(function (row) {
        // row.header.email_content = common.strToBinary(row.header.email_content);
        // row.header.email_content=new java.lang.String(row.header.email_content.getBytes("ISO-8859-1"), "UTF-8");
        if (row.header.id) {//如果已经有ID，则表示此单需要更新，如果没有，则需要新增
            order_id = row.header.id;
            row.header.last_update_date = $.now();
            row.lines.rows.forEach(function (line) {
                line.order_no = row.header.order_no;
                line.last_update_date = $.now();
            });
            $.queryService.update("in_order_query", row);// 更新整行数据
        }
        else {
            var rowOrderNew = row.header;
            $.queryService.insert("in_order", rowOrderNew);
            order_id = rowOrderNew.id;
            var lineList = common.arrayList();
            row.lines.rows.forEach(function (line) {
                var rowLineNew = line;
                rowLineNew.order_id = rowOrderNew.id;
                rowLineNew.order_no = rowOrderNew.order_no;
                rowLineNew.last_update_date = $.now();
                lineList.add(rowLineNew);
            });
            $.queryService.batchInsert("in_order_line", lineList);// 批量插入数据
            var attachmentList = common.arrayList();
            row.attachments.rows.forEach(function (attachment) {
                var rowAttachmentNew = attachment;
                rowAttachmentNew.order_id = rowOrderNew.id;
                rowAttachmentNew.order_no = rowOrderNew.order_no;
                attachmentList.add(rowAttachmentNew);
            });
            $.queryService.batchInsert("in_order_attachment", attachmentList);// 批量插入数据
        }
        common.update_order_total($, row.header);
    });

    var path;
    if (rows[0].header.lane_type == "Inbound" || rows[0].header.lane_type == "Outbound" || rows[0].header.lane_type == "direct") {
        path = "/l/in_order_page_" + rows[0].header.lane_type + "/edit?id=" + order_id;
    } else {
        path = "/l/in_order_page/edit?id=" + order_id;
    }
    var redirect = { path: path };
    response.code = "redirect";
    response.data = redirect;
    response.message = common.messageTransport($, "common.message.success", "操作完成");

}

// 新增订单附加方法-在新增时给业务最后更新时间默认为当前时间
actions.new_order_save_append = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-入仓
actions.new_order_defualt_inbound = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_Inbound",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "lane_type": "Inbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-入仓
actions.new_order_defualt_outbound = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_Outbound",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "lane_type": "Outbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增订单附加方法-入仓
actions.new_order_defualt_direct = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    response.setCode('dataset_set');
    response.appendData({
        name: "in_order_page_direct",
        value: {
            "data_source": "manual",
            "status": "New",
            "agent_sys_status": "New",
            "lane_type": "direct",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 设置订单发货仓库编码
actions.set_sour_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].source_type != "warehouse") {
        rows[0].sour_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_order_page',
            value: rows[0]
        });
    }
}

// 设置订单收货仓库编码
actions.set_dest_warehouse_code = function ($, namespace, request, reponse) {
    var actionData = request.body;
    var rows = actionData.selectedRows;//当前页面的数据
    if (rows[0].dest_type != "warehouse") {
        rows[0].dest_stock_code == null;
        reponse.setCode('dataset_set')
        reponse.appendData({
            name: 'in_order_page',
            value: rows[0]
        });
    }
}

// 批量修改SO
actions.batch_modify_so = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("order_id", rows[0].id).update();// 更新数据
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 修改SO
actions.batch_modify_line = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var aux = actionData.aux;
    if (aux.so_no || aux.so_tax) {
        var order_ids = common.arrayList();
        rows.forEach(function (row) {
            if (aux.so_no) {
                $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("id", row.id).update();// 更新so数据
            }
            if (aux.so_tax) {
                $.queryService.createUpdate("in_order_line").set("so_tax", aux.so_tax).set("last_update_date", $.now()).eq("id", row.id).update();// 更新tax数据
            }
            order_ids.add(row.order_id);
        });
        var orders = $.queryService.select("in_order").in("id", order_ids).findAll(); // 查询数据
        orders.forEach(function (order) {
            if (order.status == "New") {
                if (row.agent_name == "HIH") {//推送最新信息给承运商
                    common.order_push_hih($, row, response);
                }
            }
        });
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    }
    else {
        response.code = "none";
        response.message = common.messageTransport($, "message.order_modify.no_input", "未填写要修改的字段信息。");
    }
}


// 修改承运商
actions.modify_carrier = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;
    if (rows[0].agent_name != aux.agent_name) {
        $.queryService.createUpdate("in_order").set("agent_id", aux.agent_id).set("agent_name", aux.agent_name).set("last_update_date", $.now()).eq("id", rows[0].id).update();// 更新数据

        // 插入订单日志记录变更
        var logMap = common.hashMap();
        logMap.order_id = rows[0].id;
        logMap.order_no = rows[0].order_no;
        logMap.operator = $.getUserName();
        var user = $.queryService.select("user").eq("user_gid", $.getUserName()).find(); // 查询数据
        logMap.operator_name = user.common_name;
        logMap.operation_time = $.now();
        logMap.pre_operation_carrier = rows[0].agent_name;
        logMap.post_operation_carrier = aux.agent_name;
        logMap.operation_message = "承运商：修改前【" + rows[0].agent_name + "】修改后【" + aux.agent_name + "】";
        logMap.operation_mode = "Re-assign [EU Logistic]";
        $.queryService.insert("in_order_log", logMap); // 插入数据
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}


// 生成提单附件
actions.gen_bl_attachemnt = function ($, namespace, request, response) {
    common.cn_shipment_gen_bl_attachemnt($);
    response.code = 'refresh';
    response.message = '操作完成';
}
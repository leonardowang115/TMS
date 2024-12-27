// 欧洲订单发放方法集合

var HTTPREQUEST = Java.type("jodd.http.HttpRequest");
var ResponseData = Java.type("logwire.web.service.ResponseData");// 引用java的ResponseData类，创建响应【ResponseData】实例使用


//获取海航（HIH）的token：在推送订单给海航时需要的token
common.getHIHToken = function ($) {
    // 查询是否已经有token
    var token_row = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").and("update_date >sysdate-1").find(); // 查询token数据
    if (token_row) {
        return token_row.token;
    }
    else {
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "getHIHToken", common.hashMap());
        result = JSON.parse(result);
        var token = result.data.access_token;
        var token_row_update = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").find(); // 查询token数据
        if (token_row_update) {
            $.queryService.createUpdate("adapter_token").set("token", token).eq("id", token_row_update.id).update();// 更新token数据
        }
        else {
            var token_map = common.hashMap();
            token_map.title = "订单推送海航Token";
            token_map.token = token;
            $.queryService.insert("adapter_token", token_map); // 插入数据
        }
        return token;
    }
}

// 订单判断SO接口校验方法
common.order_so_interface_check = function ($, order_no) {
    // 1.先查询订单行所有的SO_NO
    // 2.通过SO_NO调用SO查询接口
    // 3.判断SO接口返回的数据中是否存在，不存在返回校验失败并返回错误信息，存在进行第3步
    // 4.通过SO接口返回的headID,调用SO数量查询接口
    // 5.获取SO数量查询接口中的数量和订单行的数量比较，前者小，则校验失败并返回错误信息，前者大于或等于后者，则校验成功

    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    var so_sql = "select  so_no,sum(qty) qty from tri_in_order_line where order_no='" + order_no + "' group by so_no";
    var soRows = $.jdbcTemplate.queryForList(so_sql); // 查询数据
    soRows.forEach(function (soRow) {
        var so_map = common.so_order_header_order_number($, soRow.so_no);
        // 如果so_mao为空则返回找不到SO提示
        if (!so_map) {
            resultMap.sucess = false;
            resultMap.message += common.messageTransport($, "message.so_interface_check.so_not_exists", [soRow.so_no], "SO[{0}]不存在。");
            return resultMap;
        }
        var headerIdList = [so_map.headerId];
        var so_qty_list = common.so_order_line_header_list($, headerIdList)

        if (so_qty_list[so_map.headerId] < soRow.qty) {
            resultMap.sucess = false;
            resultMap.message += common.messageTransport($, "message.so_qty_check.so_over", [soRow.so_no], "SO[{0}]数量超发。");
            return resultMap;
        }
    });
    return resultMap;
}

// 订单判断SO是否超量方法
common.order_so_qty_check = function ($, order_no) {
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    var so_sql = "select so_no, so_qty, order_qty from ( select ol.so_no, sum(ol.qty) order_qty from tri_in_order_line ol left join tri_in_order b1 on b1.id = ol.order_id where (b1.status in ( 'Loading', 'Loaded', 'Released' ) or b1.order_no = '" + order_no + "') and ol.so_no in( select b2_1.so_no from tri_in_order_line b2_1 where b2_1.order_no = '" + order_no + "' ) group by ol.so_no ) t1 left join ( select b2.order_number, sum(ordered_quantity) so_qty from tri_tm_so_order_line sol left join tri_tm_so_order b2 on b2.header_id = sol.header_id where b2.order_number in ( select b2_1.so_no from tri_in_order_line b2_1 where b2_1.order_no = '" + order_no + "' ) group by b2.order_number ) b3 on t1.so_no = b3.order_number";
    var soRows = $.jdbcTemplate.queryForList(so_sql); // 查询数据
    common.getLogger("***日志示例***").info("soRows:" + common.toJson(soRows));
    soRows.forEach(function (soRow) {
        if (!soRow.so_qty) {
            resultMap.sucess = false;
            resultMap.message += common.messageTransport($, "message.so_qty_check.so_exists", [soRow.so_no], "未找到SO[{0}]。");
        } else if (soRow.so_qty < soRow.order_qty) {
            resultMap.sucess = false;
            resultMap.message += common.messageTransport($, "message.so_qty_check.so_over", [soRow.so_no], "SO[{0}]数量超发。");
        }
    });
    return resultMap;
}


// 订单行batch是否重复
common.order_batch_check = function ($, order_no) {
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    var sql = "select line.lot_no,count(1) c1 from tri_in_order_line line left join tri_in_order head on head.id=line.order_id left join tri_md_product pd on line.product = pd.name where pd.category1 like '%组件%' and (head.status in ('Released','Loading','Loaded') and head.lane_type in('Outboud','direct') and line.lot_no in (select b1.lot_no from tri_in_order_line b1 where b1.order_no='" + order_no + "')) or line.order_no='" + order_no + "' group by line.lot_no having count(1)>1";
    common.getLogger("***日志***").info("sql:" + sql);
    var rows = $.jdbcTemplate.queryForList(sql); // 查询数据
    if (rows.size() > 0) {
        resultMap.sucess = false;
        resultMap.message = common.messageTransportArgs($, "message.in_order_release_common.db_batch_repeat_check", "batch[{0}]重复。", [rows[0].lot_no]);
    }
    return resultMap;
}

// 欧洲订单发放公共方法。1.已经配置了接口的将通过接口推送；2.所有发放的订单都会发送邮件
common.in_order_release_common = function ($, row, response) {
    if (!response) {
        response = new ResponseData();
    }
    if ((row.agent_name || "") == "") {
        throw common.messageTransport($, "message.in_order_release.agent_check", "未填写承运商，不能发放。")
    }
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    if (row.lane_type == "direct" || row.lane_type == "Outbound") {
        var batch_check_map = common.order_batch_check($, row.order_no);
        if (!batch_check_map.sucess) {
            return batch_check_map;
        }
    }
    if (row.lane_type == 'direct' || (row.channel != 'RMA' && row.lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
        var so_check_map = common.order_so_qty_check($, row.order_no);
        if (!so_check_map.sucess) {
            return so_check_map;
        }
    }
    // 根据承运商判断，该承运商是否进行了接口对接，目前仅海航进行了对接
    var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
    if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
        common.order_push_hih($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
        common.order_push_es($, row, response);
    } else {//TMS内发放
        var status = row.status == "New" ? "Released" : row.status;
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "NoNeedSync").set("agent_sys", "EUTMS").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
    }
    common.send_release_email_to_carrier($, row);
    return resultMap;
}

// 订单查询订单发放按钮点击方法。1.调用欧洲订单发放公共方法；2.出库订单会判断生成调拨订单并发放。
actions.in_order_release = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        var resultMap = common.in_order_release_common($, row, response);
        if (resultMap.sucess) {
            if (row.lane_type == "Outbound") {
                common.gen_transfer_order($, row, response);
            }
        }
        else {
            throw resultMap.message;
        }
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 订单详情页面订单发放按钮点击方法
actions.in_order_page_release = function ($, namespace, request, response) {
    actions.save_order($, namespace, request, response);
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row1) {
        var row = row1.header;
        if ((row.agent_name || "") == "") {
            throw common.messageTransport($, "message.in_order_release.agent_check", "未填写承运商，不能发放。")
        }
        var resultMap = common.order_so_qty_check($, row.order_no);
        if (!resultMap.sucess) {
            throw resultMap.message;
        }
        // 根据承运商判断，该承运商是否进行了接口对接，目前仅海航进行了对接
        var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
        if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
            common.order_push_hih($, row, response);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
            common.order_push_es($, row, response);
        }
        else {// 发放时不推送接口，直接修改订单状态
            var status = row.status == "New" ? "Released" : row.status;
            $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "NoNeedSync").set("agent_sys", "EUTMS").eq("id", row.id).update();//更新订单信息
        }
        common.send_release_email_to_carrier($, row);
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 推送订单给海航(HIH)-使用adapter
common.order_push_hih = function ($, row, response) {
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var httpRequestResult;
    var status = row.status == "New" ? "Released" : row.status;
    try {
        httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    }
    catch (e) {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败：" + e.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.push_interface_fail", "接口推送失败");
        return;
    }
    // var repData = httpRequestResult.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [jsonObj.message]);
        return;
    }
}

// 订单撤销发放
actions.in_order_cancel = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
        common.order_push_cancel_common($, row, response);
        if (row.lane_type == "Outbound") {
            common.cancel_transfer_order($, row, response);
        }
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 订单撤销发放公共方法
common.order_push_cancel_common = function ($, row, response) {
    if (row.agent_sys_status == "NoNeedSync" || row.agent_sys_status == "SyncFailed") {// 无需同步、同步失败 时不需要调用接口
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "").set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        common.send_cancel_release_email_to_carrier($, row);
    } else if (row.agent_sys_status == "Synchronized") {

        var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
        if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
            common.order_push_hih_revocation($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
            common.order_push_es_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else {
            // throw common.messageTransportArgs($, "message.order_push.revocation_docking_carrier", "未对接承运商{0}，不能撤销推送。", [row.agent_name]);
        }
    }
    else {
        throw common.messageTransport($, "message.in_order_cancel.agent_sys_status_check", "同步货代系统状态非已同步、同步失败、无需同步，不需要撤销发放。");
    }
}
// 推送撤销订单给海航(HIH)
common.order_push_hih_revocation = function ($, row, response) {
    row.isDelete = "1";//删除标志为1-删除
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    // 更新货代同步标志为未同步
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        // 更新订单行的已发货数量=0
        // lines.forEach(function (line) {
        //     $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("released_qty", 0).eq("id", line.id).update();//更新订单信息
        // });
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {//不管撤销同步接口失败与否，都标记为未发放
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        return;
    }
}

// 推送订单给海航(HIH)时将订单的map转换为json，在adapter接口配置中使用
common.order_data_toJson = function ($, request, data) {
    var token = "Bearer " + common.getHIHToken($);
    // var down_api = $.getStringPreference("Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // common.getLogger("***日志示例***").info("down_api:"+down_api);
    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = data.owner;
    row.agentName = data.agent_name;
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.source_port_code;
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;
    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets;
        line_row.qtyPerPallet = line.qty_per_pallet;
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight;
        line_row.volumn = line.volumn;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_id;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        line_row.Amount = line.rma_amount;
        lineArray.add(line_row);
    });
    row.tmsOrderDetailItemList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (data.blArr) {
        data.blArr.forEach(function (attachment) {
            if (attachment.attachment) {
                var file_list = attachment.attachment.split("|");
                file_list.forEach(function (file) {
                    var attachment_row = common.hashMap();
                    attachment_row.attachmentLineNo = attachment.bl_no;
                    attachment_row.attachmentType = attachment.attachment_type;
                    var file_split = file.split("=");
                    attachment_row.attachment = down_api + file_split[1];
                    attachmentArray.add(attachment_row);
                });
            }
        });
    }
    if (attachmentArray.size() > 0) {
        row.orderAttachmentList = attachmentArray;
    }
    if (attachmentArray.size() > 0) {
        row.tmsOrderAttachmentItemList = attachmentArray;
    }
    request.bodyText(common.toJson(row), "application/json").header("Authorization", token);
}

// 推送订单给ES
common.order_push_es = function ($, row, response) {
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_es").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "ESappKey", "aaaa");
    var appSecret = common.get_preference($, "ESappSecret", "aaaa");

    var dt = common.dateFormart((new Date()), "yyyy-mm-dd hh:mi:ss");
    var sign = common.getSignMD5(body_json + appSecret + dt);

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("appKey", appKey).header("requestDate", dt).header("signature", sign).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    // common.getLogger("***日志示例***").info("httpRequestResult:" + httpRequestResult);
    // var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release_es", row);
    // var repData = httpRequestResult.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);
    var status = row.status == "New" ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_es", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
}

// 推送撤销订单给ES
common.order_push_es_cancel = function ($, row, response) {
    row.isDelete = "1";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;

    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_es").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "ESappKey", "aaaa");
    var appSecret = common.get_preference($, "ESappSecret", "aaaa");

    var dt = common.dateFormart((new Date()), "yyyy-mm-dd hh:mi:ss");
    var sign = common.getSignMD5(body_json + appSecret + dt);

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("appKey", appKey).header("requestDate", dt).header("signature", sign).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);

    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_es", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
}

// 推送订单给ES时将订单的map转换为json,使用HTTPREQUEST推送
common.order_data_toJson_es_http = function ($, data) {
    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = "Trina";// 固定值Trina
    row.agentName = "EasySent";
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.source_port_code;
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;

    // row.workGroup = data.work_group;
    // row.executeBu = data.execute_bu;
    // row.portOfSourceLocationName = data.source_port_name;
    // row.sourceLocationId = data.source_location_id;
    // row.destLocationId = data.dest_location_id;
    // row.destLocationType = data.dest_location_type;
    // row.requestReleaseDate = common.dateFormart(data.request_release_date, "yyyy-mm-dd hh:mi:ss");
    // row.etd = common.dateFormart(data.etd, "yyyy-mm-dd hh:mi:ss");
    // row.atd = common.dateFormart(data.atd, "yyyy-mm-dd hh:mi:ss");
    // row.eta = common.dateFormart(data.eta, "yyyy-mm-dd hh:mi:ss");
    // row.ata = common.dateFormart(data.ata, "yyyy-mm-dd hh:mi:ss");
    // row.containerType = data.container_type;
    // row.totalPallets = data.total_pallets;
    // row.dischargeDate = common.dateFormart(data.discharge_date, "yyyy-mm-dd hh:mi:ss");
    // row.bu = data.bu;

    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets || 1;
        line_row.qtyPerPallet = Math.round(line.qty_per_pallet || (line_row.qty / line_row.pallets));
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight || 0;
        line_row.volumn = line.volumn || 0;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_id;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        lineArray.add(line_row);
    });
    row.orderLineList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (data.blArr) {
        data.blArr.forEach(function (attachment) {
            if (attachment.attachment) {
                var file_list = attachment.attachment.split("|");
                file_list.forEach(function (file) {
                    var attachment_row = common.hashMap();
                    attachment_row.attachmentLineNo = attachment.bl_no;
                    attachment_row.attachmentType = attachment.attachment_type;
                    var file_split = file.split("=");
                    attachment_row.attachment = down_api + file_split[1];
                    attachmentArray.add(attachment_row);
                });
            }
        });
    }
    if (attachmentArray.size() > 0) {
        row.orderAttachmentList = attachmentArray;
    }
    return common.toJson(row);
}

// 推送订单给ES时将订单的map转换为json，在adapter接口配置中使用使用Adapter
common.order_data_toJson_es = function ($, request, data) {
    var appKey = common.get_preference($, "ESappKey", "aaaa");
    var appSecret = common.get_preference($, "ESappSecret", "aaaa");

    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = "Trina";// 固定值Trina
    row.agentName = data.agent_name;
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.source_port_code;
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;
    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets;
        line_row.qtyPerPallet = line.qty_per_pallet;
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight;
        line_row.volumn = line.volumn;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_id;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        line_row.Amount = line.rma_amount;
        lineArray.add(line_row);
    });
    row.orderLineList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (attachmentArray.size() > 0) {
        row.orderAttachmentList = attachmentArray;
    }
    var body_json = common.toJson(row);
    var dt = common.dateFormart((new Date()), "yyyy-mm-dd hh:mi:ss");
    var sign = common.getSignMD5(body_json + appSecret + dt);
    request.bodyText(body_json, "application/json").header("appKey", appKey).header("requestDate", dt).header("signature", sign);
}

// 推送订单发放邮件给承运商
common.send_release_email_to_carrier = function ($, row) {
    if (row) {
        var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
        var tos = common.arrayList();//收件人邮箱列表
        agent_users.forEach(function (agent_user) {
            if (agent_user.email) {
                tos.add(agent_user.email);// 添加收件人邮箱
            }
        });
        if (tos.size() > 0) {
            var title = "天合光能订单【" + row.order_no + "】已发放";// 邮件标题
            var email_code = "eu_email_account";// 邮件发送配置
            var tms_url = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
            var content = '<p>' + row.agent_name + '：</p><p><br/></p><p>&nbsp; &nbsp; 您好！你公司的订单【' + row.order_no + '】已发放，可通过链接：【' + tms_url + '/#/l/in_order_search】，登录天合光能TMS系统，了解详情。</p><p><br/></p><p  style="text-align: right;">发件人：天合光能TMS团队</p><hr/><p/><span style="font-size: 14px; color: #0070C0;">温馨提示：此邮件为系统自动发出，请勿直接回复，如有问题可与您专属对接人联系。</span></p>';// 邮件内容设置
            messageEmailService.send(title, content, tos, null, email_code);//标题、内容、收件人、附件、消息配置代码
        }
    }
}

// 推送订单撤销邮件给承运商
common.send_cancel_release_email_to_carrier = function ($, row) {
    if (row) {
        var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
        var tos = common.arrayList();//收件人邮箱列表
        agent_users.forEach(function (agent_user) {
            if (agent_user.email) {
                tos.add(agent_user.email);// 添加收件人邮箱
            }
        });
        if (tos.size() > 0) {
            var title = "天合光能订单【" + row.order_no + "】已撤销";// 邮件标题
            var email_code = "eu_email_account";// 邮件发送配置
            var tms_url = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
            var content = '<p>' + row.agent_name + '：</p><p><br/></p><p>&nbsp; &nbsp; 您好！你公司的订单【' + row.order_no + '】已撤销，可通过链接：【' + tms_url + '/#/l/in_order_search】，登录天合光能TMS系统，了解详情。</p><p><br/></p><p  style="text-align: right;">发件人：天合光能TMS团队</p><hr/><p/><span style="font-size: 14px; color: #0070C0;">温馨提示：此邮件为系统自动发出，请勿直接回复，如有问题可与您专属对接人联系。</span></p>';// 邮件内容设置
            messageEmailService.send(title, content, tos, null, email_code);//标题、内容、收件人、附件、消息配置代码
        }
    }
}

function logmsg(msg) {
    common.getLogger("**********in_order_action.js**********").info(msg);
}
// 欧洲订单方法集合

// 导入方法引用包
var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

// 合计订单总数量、总体积、总重量、总功率
common.update_order_total = function ($, orderRow) {
    // 新增完订单和明细之后，再处理主表的总数量、总重量、总体积、总功率
    var updateLists = $.jdbcTemplate.queryForList("select sum(pallets) pallets,sum(qty) qty,sum(line_mw) line_mw,sum(weight) weight,sum(volumn) volumn from tri_in_order_line where order_id = " + orderRow.id + " group by order_id"); // 查询订单行总计数据
    if (updateLists.size() > 0) {
        orderRow.total_pallets = updateLists[0].pallets;
        orderRow.total_qty = updateLists[0].qty;
        orderRow.total_weight = updateLists[0].weight;
        orderRow.total_mw = updateLists[0].line_mw;
        orderRow.total_volumn = updateLists[0].volumn;
        $.queryService.update("in_order", orderRow);// 更新订单总计数据
    }
}

// 接收订单数据-通过adapter接收订单数据(暂未使用)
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
        rowOrderNew.customer_pi_real = common.get_customer_pi_real(row.customerPiNo);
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

// 保存订单方法-新增和修改订单时保存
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
        if (row.header.id) {//如果已经有ID，则表示此单需要更新，如果没有，则需要新增
            order_id = row.header.id;
            row.header.last_update_date = $.now();
            row.lines.rows.forEach(function (line) {
                line.order_no = row.header.order_no;
                line.last_update_date = $.now();
            });
            $.queryService.update("in_order_query", row);// 更新订单数据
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
            $.queryService.batchInsert("in_order_line", lineList);// 批量插入订单行数据
            var attachmentList = common.arrayList();
            row.attachments.rows.forEach(function (attachment) {
                var rowAttachmentNew = attachment;
                rowAttachmentNew.order_id = rowOrderNew.id;
                rowAttachmentNew.order_no = rowOrderNew.order_no;
                attachmentList.add(rowAttachmentNew);
            });
            $.queryService.batchInsert("in_order_attachment", attachmentList);// 批量插入附件行数据
        }
        common.update_order_total($, row.header);
    });
    // 该方法入库、出库、直发三种订单公用，再保存成功之后，更具不同的运输段类型，调整到不同的页面
    // ori_lane_type：原始运输段类型，分三种情况：入库、出库、直发。调拨单根据原订单的类型来确定
    // 扩展解释：在运单in_shipment中，有order_lane_type字段，会取订单的ori_lane_type的值，后续在运单相关的判断中，会使用到
    var pageurl;
    if (rows[0].header.ori_lane_type == "Inbound" || rows[0].header.ori_lane_type == "Outbound" || rows[0].header.ori_lane_type == "direct") {
        pageurl = "/l/in_order_page_" + rows[0].header.ori_lane_type + "/edit?id=" + order_id;
    } else {
        pageurl = "/l/in_order_page/edit?id=" + order_id;
    }
    var redirect = { path: pageurl };
    response.code = "redirect";
    response.data = redirect;
    response.message = common.messageTransport($, "common.message.success", "操作完成");

}

// 新增时赋默认值
actions.new_order_defualt = function ($, namespace, request, response) {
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

// 新增时赋默认值-入仓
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
            "ori_lane_type": "Inbound",
            "lane_type": "Inbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增时赋默认值-出仓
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
            "ori_lane_type": "Outbound",
            "lane_type": "Outbound",
            "bu": "EUMU",
            "last_update_date": $.now(),
            "order_type": "Module",
            "business_type": "Sales"
        }
    });
}

// 新增时赋默认值-直发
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
            "ori_lane_type": "direct",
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
    // 判断SO是否超量
    rows.forEach(function (row) {
        if (row.status == "Released" || row.status == "Loading" || row.status == "Loaded") {
            if (row.lane_type == 'transfer' || row.channel == 'RMA' || (row.data_source == 'TMS' && row.lane_type == 'Inbound')) {
                throw common.messageTransport($, "message.batch_modify_so.enable_checkenable_check", "调拨订单、RMA订单、备货订单不允许修改SO号。")
            }
        }
        $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).eq("order_id", row.id).update();// 更新数据
        if (row.status == "Released" || row.status == "Loading" || row.status == "Loaded") {
            var resultMap = common.in_order_release_common($, row, response);
            if (!resultMap.sucess) {
                throw resultMap.message;
            }
            common.send_release_email_to_carrier($, row);
        }
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 修改SO和tax
actions.batch_modify_line = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() <= 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }
    var aux = actionData.aux;
    if (aux.so_no || aux.so_tax) {
        var order_ids = common.arrayList();
        var line_str;
        var lineArray = common.arrayList();
        var current_qty = 0;
        rows.forEach(function (row) {
            if (row.order__status == "Released" || row.order__status == "Loading" || row.status == "Loaded") {
                if (row.order__lane_type == 'transfer' || row.order__channel == 'RMA' || (row.order__data_source == 'TMS' && row.order__lane_type == 'Inbound')) {
                    throw common.messageTransport($, "message.batch_modify_so.enable_checkenable_check", "调拨订单、RMA订单、备货订单不允许修改SO号。")
                }
            }
            lineArray.add(row.id);
            if (order_ids.indexOf(row.order_id) == -1) {
                order_ids.add(row.order_id);
            }
            if (!line_str) {
                line_str = row.id;
            } else {
                line_str += "," + row.id;
            }
            current_qty += row.qty;
        });
        if (aux.so_no) {
            $.queryService.createUpdate("in_order_line").set("so_no", aux.so_no).set("last_update_date", $.now()).in("id", lineArray).update();// 更新so数据
        }
        if (aux.so_tax) {
            $.queryService.createUpdate("in_order_line").set("so_tax", aux.so_tax).set("last_update_date", $.now()).in("id", lineArray).update();// 更新tax数据
        }
        var orders = $.queryService.select("in_order").in("id", order_ids).findAll(); // 查询数据
        orders.forEach(function (order) {
            if (order.status == "Released" || order.status == "Loading") {
                var resultMap = common.in_order_release_common($, order, response);
                if (!resultMap.sucess) {
                    throw resultMap.message;
                }
                common.send_release_email_to_carrier($, order);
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
    if (rows.length > 0) {
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i]
        if (row.agent_name != aux.agent_name) {
          $.queryService.createUpdate("in_order").set("agent_id", aux.agent_id).set("agent_name", aux.agent_name).set("last_update_date", $.now()).eq("id", row.id).update();// 更新订单承运商数据

          // 插入订单日志记录变更
          var logMap = common.hashMap();
          logMap.order_id = row.id;
          logMap.order_no = row.order_no;
          logMap.operator = $.getUserName();
          var user = $.queryService.select("user").eq("user_gid", $.getUserName()).find(); // 查询当前登录用户数据
          logMap.operator_name = user.common_name;
          logMap.operation_time = $.now();
          logMap.pre_operation_carrier = row.agent_name;
          logMap.post_operation_carrier = aux.agent_name;
          logMap.operation_message = "Carrier: Before Modification [" + row.agent_name + "], After Modification [" + aux.agent_name + "]";
          logMap.operation_mode = "Re-assign [EU Logistic]";
          $.queryService.insert("in_order_log", logMap); // 插入数据
        }
      }
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

//订单查询-查看运单信息--打开panel
actions.inShipmentCheckOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var bsList = common.getInBsFromInOrder($, rows, null)
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'inShipmentCheckPanel',
        'value': {
            rows: bsList
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'inShipmentCheckPanel.showDialog',
        'rawEventData': 'data'
    }))
}

//订单查询-查看运单信息--打开panel
actions.inOrlShipmentCheckOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0 || rows.length > 1) {
      throw '请勾选一条明细数据进行查看'
    }
    var in_order_list = $.queryService.select("in_order").eq("id", rows[0].order_id).findAll();
    var bsList = common.getInBsFromInOrder($, in_order_list, null)
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'inShipmentCheckPanel',
        'value': {
            rows: bsList
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'inShipmentCheckPanel.showDialog',
        'rawEventData': 'data'
    }))
}


//订单-上传附件
actions.inOrderUploadFiles = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  if (rows.length <= 0 || rows.length > 1) {
    throw '请勾选一条订单进行操作'
  }

  var attachment_type = aux.attachment_type;
  var attachment = aux.attachment;

  if (common.isNullOrEmpty(attachment_type)) {
    throw '请填写附件类型'
  }
  if (common.isNullOrEmpty(attachment)) {
    throw '请上传附件'
  }

  var isSysFlag = false;//是否已同步货代接口
  var isSendEmail = false;//是否发送统一邮件
  if (rows[0].agent_sys_status == 'Synchronized' || rows[0].agent_sys_status == 'SyncFailed' || rows[0].agent_sys_status == 'NoNeedSync') {
    isSysFlag = true;
  }
  if (rows[0].email_flag == '1') {
    isSendEmail = true;
  }

  //1、新增文件数据
  $.queryService.createUpdate("in_order_attachment").eq("order_id", rows[0].id).set("is_released_upoad", "0").update();
  var insertAttachmentMap = common.hashMap();
  insertAttachmentMap.put("attachment_type", attachment_type);
  insertAttachmentMap.put("attachment", attachment);
  insertAttachmentMap.put("order_id", rows[0].id);
  insertAttachmentMap.put("order_no", rows[0].order_no);

  insertAttachmentMap.put("is_released_upoad", '1');
  $.queryService.insert("in_order_attachment", insertAttachmentMap);

  //2、同步接口
  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  rows.forEach(function (row) {
    var emailD = userMap.get(row.owner);//获取邮箱
    //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
    if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  if (isSysFlag && rows[0].agent_sys_status != 'NoNeedSync') {
    var resultMap = common.in_order_release_common($, rows[0], response);
  }

  //3、邮件发送
  var appointEmailFiles = common.arrayList();
  var flag = false;
  if (isSysFlag && isSendEmail) {
    //3.1、接口同步过，成功发送过邮件，则邮件附件仅本次附件即可
    flag = true;
    var pairs = attachment.split('|')
    pairs.forEach(function(img) {
      var image = img.split('='); // 按照'='拆分
      appointEmailFiles.add(image[1]);//logwire文件code集合
    });
  }else if (isSysFlag) {
    //3.2、接口通不过，未成功发送过邮件，则发送全量邮件
    flag = true;
  }

  var message = '操作成功'
  if (flag) {
    var returnMap = common.hashMap();
    var emailD = userMap.get(rows[0].owner);//获取邮箱
    if(rows[0].lane_type=="Outbound" && rows[0].business_type=="Sales"){
      returnMap =  common.eu_order_send_email($, rows[0], emailD, workMap, 'N', null, appointEmailFiles, null, null, null);//调用发送邮件公共方法
      var emailFlag = returnMap.emailFlag
    }else if(rows[0].lane_type=="direct" && rows[0].business_type=="Sales"){
      //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
      if(rows[0].channel=="DISTRIBUTION" || rows[0].channel=="UTILITY"){
        returnMap = common.eu_order_send_email($, rows[0], emailD, workMap, 'N', null, appointEmailFiles, null, null, null);
        var emailFlag = returnMap.emailFlag
      }
    }
    if (returnMap.returnFlag != 'S') {
      message = '操作成功，订单['+ rows[0].order_no +']发送邮件失败';
    }
  }

  //返回信息
  response.code = "none";
  response.message = message
}

//订单-打开修改附件的panel
actions.inOrderFileChangeOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0 || rows.length > 1) {
      throw 'Please select an order to proceed.'
    }
    //构造panel的空数组数据
    var list=$.queryService.select("in_order_attachment").eq("order_id",rows[0].id).findAll();
    var count=1;
    list.forEach(function (item) {
        item.put("_TX_CODE","")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'inOrderFileChangePanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'inOrderFileChangePanel.showDialog',
        'rawEventData': 'data'
    }))
}


//订单-修改文件提交按钮
actions.inOrderFileChangePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var attachments=aux.inOrderFileChangePanel.rows
    var filesChangeComments=aux.filesChangeComments
    var rows=aux.rows

    var comments = filesChangeComments.comments;
    logmsg("====comments====="+comments)
    logmsg("====attachments为"+common.toJson(attachments))
    logmsg("====rows为"+common.toJson(rows))

    var order_id = '';
    var originAttachmentIdList= common.arrayList();
    var newAttachmentList= common.arrayList();
    for (var i = 0; i < attachments.length; i++) {
      // if (common.isNullOrEmpty(attachments[i].attachment_type)) {
      //   throw '请填写附件类型'
      // }
      if (common.isNullOrEmpty(attachments[i].attachment)) {
        throw 'Please upload the attachment.'
      }

      if (!common.isNullOrEmpty(attachments[i]._TX_CODE) && attachments[i]._TX_CODE == 'I') {
        newAttachmentList.add(attachments[i])
      }else {
        originAttachmentIdList.add(attachments[i].id)
      }
      if (!common.isNullOrEmpty(attachments[i].order_id)) {
        order_id =attachments[i].order_id;
      }
    }

    if (order_id == '') {
      for (var i = 0; i < rows.length; i++) {
        if (!common.isNullOrEmpty(rows[i].id)) {
          order_id =rows[i].id;
        }
      }
    }

    var orderDataList = $.queryService.select("in_order").eq("id", order_id).findAll();
    if (order_id == '' || orderDataList.length <= 0) {
      throw 'Error, order not found. Please refresh and try again.'
    }

    if (originAttachmentIdList.length <= 0) {
      $.queryService.delete("in_order_attachment").eq("order_id", order_id).execute();
    }else {
      $.queryService.delete("in_order_attachment").eq("order_id", order_id).notIn("id", originAttachmentIdList).execute();
    }

    //1、新增附件数据
    $.queryService.createUpdate("in_order_attachment").eq("order_id", orderDataList[0].id).set("is_released_upoad", "0").update();
    for (var i = 0; i < newAttachmentList.length; i++) {
      newAttachmentList[i].put("order_id", orderDataList[0].id);
      newAttachmentList[i].put("order_no", orderDataList[0].order_no);
      newAttachmentList[i].put("is_released_upoad", '1');
    }
    if (newAttachmentList.length > 0) {
      $.queryService.batchInsert("in_order_attachment", newAttachmentList);
    }

    //2、同步接口
    var isSysFlag = false;//是否已同步货代接口
    var isSendEmail = false;//是否发送统一邮件
    if (orderDataList[0].agent_sys_status == 'Synchronized' || orderDataList[0].agent_sys_status == 'SyncFailed' || orderDataList[0].agent_sys_status == 'NoNeedSync') {
      isSysFlag = true;
    }
    if (orderDataList[0].email_flag == '1') {
      isSendEmail = true;
    }
    //=======查询用户信息、邮箱=======
    var userMap = common.hashMap();
    var usetList = $.queryService.select("user").findAll()
    usetList.forEach(function(usr){
       userMap.put(usr.common_name,usr.email);
    })
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })

    orderDataList.forEach(function (row) {
      var emailD = userMap.get(row.owner);//获取邮箱
      //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        // throw "Owner["+ row.owner +"]对应邮箱不存在!";
        throw "The email corresponding to Owner["+ row.owner +"] does not exist.";
      }
    })

    if (isSysFlag && orderDataList[0].agent_sys_status != 'NoNeedSync') {
      var resultMap = common.in_order_release_common($, orderDataList[0], response);
    }

    //3、邮件发送
    // var appointEmailFiles = common.arrayList();
    // var flag = false;
    // if (isSysFlag && isSendEmail) {
    //   //3.1、接口同步过，成功发送过邮件，则邮件附件仅本次附件即可
    //   flag = true;
    //   var pairs = attachment.split('|')
    //   pairs.forEach(function(img) {
    //     var image = img.split('='); // 按照'='拆分
    //     appointEmailFiles.add(image[1]);//logwire文件code集合
    //   });
    // }else if (isSysFlag) {
    //   //3.2、接口通不过，未成功发送过邮件，则发送全量邮件
    //   flag = true;
    // }

    var message = '操作成功'
    if (isSysFlag) {
      var returnMap = common.hashMap();
      var emailD = userMap.get(orderDataList[0].owner);//获取邮箱
      if(orderDataList[0].lane_type=="Outbound" && orderDataList[0].business_type=="Sales"){
        returnMap =  common.eu_order_send_email($, orderDataList[0], emailD, workMap, 'N', null, null, null, null, comments);//调用发送邮件公共方法
        var emailFlag = returnMap.emailFlag
      }else if(orderDataList[0].lane_type=="direct" && orderDataList[0].business_type=="Sales"){
        //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
        if(orderDataList[0].channel=="DISTRIBUTION" || orderDataList[0].channel=="UTILITY"){
          returnMap = common.eu_order_send_email($, orderDataList[0], emailD, workMap, 'N', null, null, null, null, comments);
          var emailFlag = returnMap.emailFlag
        }
      }

      if (returnMap.returnFlag != 'S') {
        message = '操作成功，订单['+ orderDataList[0].order_no +']发送邮件失败';
      }
    }

    //返回信息
    response.code = "none";
    response.message = message
}

//订单明细-打开修改附件的panel
actions.inOrderLineFileChangeOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0 || rows.length > 1) {
      throw '请勾选一条订单进行操作'
    }
    //构造panel的空数组数据
    var list=$.queryService.select("in_order_attachment").eq("order_id",rows[0].order_id).findAll();
    var count=1;
    list.forEach(function (item) {
        item.put("_TX_CODE","")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'inOrderFileChangePanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'inOrderFileChangePanel.showDialog',
        'rawEventData': 'data'
    }))
}


//订单明细-修改文件提交按钮
actions.inOrderLineFileChangePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var attachments=aux.inOrderFileChangePanel.rows
    var rows=aux.rows
    logmsg("====attachments为"+common.toJson(attachments))
    logmsg("====rows为"+common.toJson(rows))

    var order_id = '';
    var originAttachmentIdList= common.arrayList();
    var newAttachmentList= common.arrayList();
    for (var i = 0; i < attachments.length; i++) {
      // if (common.isNullOrEmpty(attachments[i].attachment_type)) {
      //   throw '请填写附件类型'
      // }
      if (common.isNullOrEmpty(attachments[i].attachment)) {
        throw '请上传附件'
      }

      if (!common.isNullOrEmpty(attachments[i]._TX_CODE) && attachments[i]._TX_CODE == 'I') {
        newAttachmentList.add(attachments[i])
      }else {
        originAttachmentIdList.add(attachments[i].id)
      }
      if (!common.isNullOrEmpty(attachments[i].order_id)) {
        order_id =attachments[i].order_id;
      }
    }

    if (order_id == '') {
      for (var i = 0; i < rows.length; i++) {
        if (!common.isNullOrEmpty(rows[i].order_id)) {
          order_id =rows[i].order_id;
        }
      }
    }

    var orderDataList = $.queryService.select("in_order").eq("id", order_id).findAll();
    if (order_id == '' || orderDataList.length <= 0) {
      throw '出错，未找到订单，请刷新后重试'
    }

    if (originAttachmentIdList.length <= 0) {
      $.queryService.delete("in_order_attachment").eq("order_id", order_id).execute();
    }else {
      $.queryService.delete("in_order_attachment").eq("order_id", order_id).notIn("id", originAttachmentIdList).execute();
    }

    //1、新增附件数据
    $.queryService.createUpdate("in_order_attachment").eq("order_id", orderDataList[0].id).set("is_released_upoad", "0").update();
    for (var i = 0; i < newAttachmentList.length; i++) {
      newAttachmentList[i].put("order_id", orderDataList[0].id);
      newAttachmentList[i].put("order_no", orderDataList[0].order_no);
      newAttachmentList[i].put("is_released_upoad", '1');
    }
    if (newAttachmentList.length > 0) {
      $.queryService.batchInsert("in_order_attachment", newAttachmentList);
    }

    //2、同步接口
    var isSysFlag = false;//是否已同步货代接口
    var isSendEmail = false;//是否发送统一邮件
    if (orderDataList[0].agent_sys_status == 'Synchronized' || orderDataList[0].agent_sys_status == 'SyncFailed' || orderDataList[0].agent_sys_status == 'NoNeedSync') {
      isSysFlag = true;
    }
    if (orderDataList[0].email_flag == '1') {
      isSendEmail = true;
    }
    //=======查询用户信息、邮箱=======
    var userMap = common.hashMap();
    var usetList = $.queryService.select("user").findAll()
    usetList.forEach(function(usr){
       userMap.put(usr.common_name,usr.email);
    })
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })

    orderDataList.forEach(function (row) {
      var emailD = userMap.get(row.owner);//获取邮箱
      //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
    })

    if (isSysFlag && orderDataList[0].agent_sys_status != 'NoNeedSync') {
      var resultMap = common.in_order_release_common($, orderDataList[0], response);
    }

    //3、邮件发送
    // var appointEmailFiles = common.arrayList();
    // var flag = false;
    // if (isSysFlag && isSendEmail) {
    //   //3.1、接口同步过，成功发送过邮件，则邮件附件仅本次附件即可
    //   flag = true;
    //   var pairs = attachment.split('|')
    //   pairs.forEach(function(img) {
    //     var image = img.split('='); // 按照'='拆分
    //     appointEmailFiles.add(image[1]);//logwire文件code集合
    //   });
    // }else if (isSysFlag) {
    //   //3.2、接口通不过，未成功发送过邮件，则发送全量邮件
    //   flag = true;
    // }

    var message = '操作成功'
    if (isSysFlag) {
      var returnMap = common.hashMap();
      var emailD = userMap.get(orderDataList[0].owner);//获取邮箱
      if(orderDataList[0].lane_type=="Outbound" && orderDataList[0].business_type=="Sales"){
        returnMap =  common.eu_order_send_email($, orderDataList[0], emailD, workMap, 'N', null, null, null, null, null);//调用发送邮件公共方法
        var emailFlag = returnMap.emailFlag
      }else if(orderDataList[0].lane_type=="direct" && orderDataList[0].business_type=="Sales"){
        //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
        if(orderDataList[0].channel=="DISTRIBUTION" || orderDataList[0].channel=="UTILITY"){
          returnMap = common.eu_order_send_email($, orderDataList[0], emailD, workMap, 'N', null, null, null, null, null);
          var emailFlag = returnMap.emailFlag
        }
      }

      if (returnMap.returnFlag != 'S') {
        message = '操作成功，订单['+ orderDataList[0].order_no +']发送邮件失败';
      }
    }

    //返回信息
    response.code = "none";
    response.message = message
}

//订单明细-上传附件
actions.inOrderUploadFiles = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  if (rows.length <= 0 || rows.length > 1) {
    throw '请勾选一条订单进行操作'
  }

  var attachment_type = aux.attachment_type;
  var attachment = aux.attachment;

  if (common.isNullOrEmpty(attachment_type)) {
    throw '请填写附件类型'
  }
  if (common.isNullOrEmpty(attachment)) {
    throw '请上传附件'
  }

  var orderData = $.queryService.select("in_order").eq("id", rows[0].order_id).findAll();
  if (orderData.length <= 0) {
    throw '未查询到订单，请刷新后重试'
  }
  var isSysFlag = false;//是否已同步货代接口
  var isSendEmail = false;//是否发送统一邮件
  if (orderData[0].agent_sys_status == 'Synchronized' || orderData[0].agent_sys_status == 'SyncFailed' || orderData[0].agent_sys_status == 'NoNeedSync') {
    isSysFlag = true;
  }
  if (orderData[0].email_flag == '1') {
    isSendEmail = true;
  }

  //1、新增文件数据
  $.queryService.createUpdate("in_order_attachment").eq("order_id", orderData[0].id).set("is_released_upoad", "0").update();
  var insertAttachmentMap = common.hashMap();
  insertAttachmentMap.put("attachment_type", attachment_type);
  insertAttachmentMap.put("attachment", attachment);
  insertAttachmentMap.put("order_id", orderData[0].id);
  insertAttachmentMap.put("order_no", orderData[0].order_no);

  insertAttachmentMap.put("is_released_upoad", '1');
  $.queryService.insert("in_order_attachment", insertAttachmentMap);

  //2、同步接口
  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  orderData.forEach(function (row) {
    var emailD = userMap.get(row.owner);//获取邮箱
    //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
    if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  if (isSysFlag && orderData[0].agent_sys_status != 'NoNeedSync') {
    var resultMap = common.in_order_release_common($, orderData[0], response);
  }

  //3、邮件发送
  var appointEmailFiles = common.arrayList();
  var flag = false;
  if (isSysFlag && isSendEmail) {
    //3.1、接口同步过，成功发送过邮件，则邮件附件仅本次附件即可
    flag = true;
    var pairs = attachment.split('|')
    pairs.forEach(function(img) {
      var image = img.split('='); // 按照'='拆分
      appointEmailFiles.add(image[1]);//logwire文件code集合
    });
  }else if (isSysFlag) {
    //3.2、接口通不过，未成功发送过邮件，则发送全量邮件
    flag = true;
  }

  var message = '操作成功'
  if (flag) {
    var returnMap = common.hashMap();
    var emailD = userMap.get(orderData[0].owner);//获取邮箱
    if(orderData[0].lane_type=="Outbound" && orderData[0].business_type=="Sales"){
      returnMap =  common.eu_order_send_email($, orderData[0], emailD, workMap, 'N', null, appointEmailFiles, null, null, null);//调用发送邮件公共方法
      var emailFlag = returnMap.emailFlag
    }else if(orderData[0].lane_type=="direct" && orderData[0].business_type=="Sales"){
      //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
      if(orderData[0].channel=="DISTRIBUTION" || orderData[0].channel=="UTILITY"){
        returnMap = common.eu_order_send_email($, orderData[0], emailD, workMap, 'N', null, appointEmailFiles, null, null, null);
        var emailFlag = returnMap.emailFlag
      }
    }

    if (returnMap.returnFlag != 'S') {
      message = '操作成功，订单['+ rows[0].order_no +']发送邮件失败';
    }
  }

  //返回信息
  response.code = "none";
  response.message = message
}


// 保存订单方法-最新导入界面-新增和修改订单时保存
actions.save_new_import_order = function ($, namespace, request, response) {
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
        if (row.header.id) {//如果已经有ID，则表示此单需要更新，如果没有，则需要新增
            order_id = row.header.id;
            row.header.last_update_date = $.now();
            row.lines.rows.forEach(function (line) {
                line.order_no = row.header.order_no;
                line.last_update_date = $.now();
            });
            $.queryService.update("in_order_query", row);// 更新订单数据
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
            $.queryService.batchInsert("in_order_line", lineList);// 批量插入订单行数据
            var attachmentList = common.arrayList();
            row.attachments.rows.forEach(function (attachment) {
                var rowAttachmentNew = attachment;
                rowAttachmentNew.order_id = rowOrderNew.id;
                rowAttachmentNew.order_no = rowOrderNew.order_no;
                attachmentList.add(rowAttachmentNew);
            });
            $.queryService.batchInsert("in_order_attachment", attachmentList);// 批量插入附件行数据
        }
        common.update_order_total($, row.header);
    });
    // 该方法入库、出库、直发三种订单公用，再保存成功之后，更具不同的运输段类型，调整到不同的页面
    // ori_lane_type：原始运输段类型，分三种情况：入库、出库、直发。调拨单根据原订单的类型来确定
    // 扩展解释：在运单in_shipment中，有order_lane_type字段，会取订单的ori_lane_type的值，后续在运单相关的判断中，会使用到
    var pageurl;
    if (rows[0].header.ori_lane_type == "Inbound" || rows[0].header.ori_lane_type == "Outbound" || rows[0].header.ori_lane_type == "direct") {
        pageurl = "/l/in_order_import_page_" + rows[0].header.ori_lane_type + "/edit?id=" + order_id;
    } else {
        pageurl = "/l/in_order_page/edit?id=" + order_id;
    }
    var redirect = { path: pageurl };
    response.code = "redirect";
    response.data = redirect;
    response.message = common.messageTransport($, "common.message.success", "操作完成");

}


//订单-修改后提交
actions.inOrderModifyCommit = function($,namespace, request, response) {
  var otmHost = common.get_preference($, "Phase5Host", "");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var comments = aux.comments;
  if (rows.length <= 0) {
    throw '请勾选至少一条订单进行操作'
  }

  var inOrderIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if ((rows[i].lane_type == "Outbound" || rows[i].lane_type == "direct") && rows[i].channel == "DISTRIBUTION") {
      inOrderIdList.add(rows[i].id);
    }else {
      throw '不可操作非分销业务的订单['+ rows[i].order_no +']'
    }
  }
  if (inOrderIdList.length > 0) {
    var inOrderDataList = $.queryService.select("in_order").in("id", inOrderIdList).findAll();
    if (inOrderDataList.length <= 0) {
      throw '未查询到订单，请刷新后重试'
    }

    //=======查询用户信息、邮箱=======
    var userMap = common.hashMap();
    var usetList = $.queryService.select("user").findAll()
    usetList.forEach(function(usr){
       userMap.put(usr.common_name,usr.email);
    })
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })

    var successInOrderNoList = common.arrayList();
    var interfaceFailInOrderNoList = common.arrayList();
    var interfaceNoNeednOrderNoList = common.arrayList();
    var releaseInOrderList = common.arrayList();
    var noNeedCommitOrderNoByNoRelease = common.arrayList();
    var noNeedCommitOrderNoByNoModify = common.arrayList();
    var hasBsOrder = common.hashMap();
    for (var i = 0; i < inOrderDataList.length; i++) {
      var inOrderData = inOrderDataList[i];
      if (inOrderData.agent_sys_status == "Synchronized" || inOrderData.agent_sys_status == "SyncFailed" || inOrderData.agent_sys_status == "NoNeedSync") {
        //1、运单校验
        var in_order_list = common.arrayList();
        in_order_list.add(inOrderData);
        var bsList = common.getInBsFromInOrder($, in_order_list, null)
        if (bsList.length > 0) {
          var bsNoList = common.arrayList();
          for (var j = 0; j < bsList.length; j++) {
            bsNoList.add(bsList[j].agent_shipment_no)
          }
          // throw '订单['+ rows[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
          hasBsOrder.put(inOrderData.order_no, bsNoList);
        }

        //2、检查是否有更新
        var newInOrderLineList = $.queryService.select("in_order_line").eq("order_id", inOrderData.id).eq("is_delete", "2").findAll();
        var deleteInOrderLineList = $.queryService.select("in_order_line_delete").eq("order_id", inOrderData.id).findAll();
        if (newInOrderLineList.length <= 0 && deleteInOrderLineList.length <= 0) {
          noNeedCommitOrderNoByNoModify.add(inOrderData.order_no);
        }else {
          //3、接口调用前校验
          //3.1、根据订单查询运单信息
          var in_order_list = common.arrayList();
          in_order_list.add(inOrderData);
          var bsList = common.getInBsFromInOrder($, in_order_list, null)
          if (bsList.length > 0) {
            var bsNoList = common.arrayList();
            for (var j = 0; j < bsList.length; j++) {
              bsNoList.add(bsList[j].agent_shipment_no)
            }
            throw '订单['+ rows[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
          }
          //3.2、owner邮箱
          //owner邮箱校验
          var emailD = userMap.get(inOrderData.owner);//获取邮箱
          //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
          if(common.isNullOrEmpty(emailD) && rows[i].lane_type != 'Inbound'){
            throw "订单["+ inOrderData.order_no +"]的Owner["+ inOrderData.owner +"]对应邮箱不存在!";
          }
          //3.3、so校验
          if (otmHost.indexOf('otms.trinasolar')>=0) {
            //生产环境才调用
            if (rows[i].lane_type == 'direct' || (rows[i].channel != 'RMA' && rows[i].lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
              var so_check_map = common.order_so_qty_check($, rows[i].order_no);
              logmsg("==========so_check_map======1==========" + so_check_map)
              if (!so_check_map.sucess) {
                logmsg("==========so_check_map======2==========" + so_check_map)
                throw so_check_map.message;
              }
            }
          }
          //4、记录需要发放的运单信息
          releaseInOrderList.add(inOrderData);
        }
      }else {
        noNeedCommitOrderNoByNoRelease.add(inOrderData.order_no);
      }
    }

    //5、接口触发
    for (var i = 0; i < releaseInOrderList.length; i++) {
      var inOrderData = releaseInOrderList[i];
      if (inOrderData.agent_sys_status == "Synchronized" || inOrderData.agent_sys_status == "SyncFailed") {
        try {
          var resultMap = common.in_order_release_common($, inOrderData, response);
          if (resultMap.sucess) {
            inOrderData.put("sysFlag", "Y")
          }else {
            inOrderData.put("sysFlag", "N")
          }
        } catch (e) {
          inOrderData.put("sysFlag", "N")
        }
      }else if(inOrderData.agent_sys_status == "NoNeedSync"){
        inOrderData.put("sysFlag", "S")
      }
    }
    //6、邮件触发
    for (var i = 0; i < releaseInOrderList.length; i++) {
      var returnMap = common.hashMap();
      var inOrderData = releaseInOrderList[i];
      var sysFlag = inOrderData.sysFlag;
        //2.2.1、接口成功，则发送邮件、删除数据
        var emailFlag = '0';

        var emailD = userMap.get(inOrderData.owner);//获取邮箱
        if(inOrderData.lane_type=="Outbound" && inOrderData.business_type=="Sales"){
          //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
          // if(common.isNullOrEmpty(emailD) && inOrderData.lane_type=="Outbound"){
          //   throw "Owner对应邮箱不存在!";
          // }
          returnMap =  common.eu_order_send_email($, inOrderData, emailD, workMap, 'N', null, null, 'Y', null, comments);//调用发送邮件公共方法
          emailFlag = returnMap.emailFlag
        }else if(inOrderData.lane_type=="direct" && inOrderData.business_type=="Sales"){
          //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
          //渠道为分销、直销--hss 20250401
          if( inOrderData.channel=="DISTRIBUTION" || inOrderData.channel=="UTILITY"){
            returnMap = common.eu_order_send_email($, inOrderData, emailD, workMap, 'N', null, null, 'Y', null, comments);
            emailFlag = returnMap.emailFlag
          }
        }
        $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", inOrderData.id).update();
      if (sysFlag == 'Y') {
        successInOrderNoList.add(inOrderData.order_no);
      }else if (sysFlag == 'S') {
        interfaceNoNeednOrderNoList.add(inOrderData.order_no);
      }else {
        interfaceFailInOrderNoList.add(inOrderData.order_no)
      }

      //回调状态及删除明细记录表
      $.queryService.createUpdate("in_order_line").eq("order_id", inOrderData.id).set("is_delete", null).update();
      $.queryService.delete("in_order_line_delete").eq("order_id", inOrderData.id).execute();
    }
  }else {
    throw '出错，请刷新后重试'
  }

  //4、返回信息
  var message = '';
  response.code = "none";
  if (successInOrderNoList.length <= 0 || interfaceNoNeednOrderNoList.length > 0 || interfaceFailInOrderNoList.length > 0 || noNeedCommitOrderNoByNoRelease.length > 0 || noNeedCommitOrderNoByNoModify.length > 0 || hasBsOrder.size() > 0) {
    response.code = "error";
  }
  if (successInOrderNoList.length > 0) {
    message = '订单'+successInOrderNoList+'操作成功'
  }
  if (interfaceNoNeednOrderNoList.length > 0) {
    message = message + (message == '' ? '' : '；') + interfaceNoNeednOrderNoList +'操作成功，接口无需同步'
  }
  if (interfaceFailInOrderNoList.length > 0) {
    message = message + (message == '' ? '' : '；') + interfaceFailInOrderNoList +'操作成功，接口发送失败'
  }
  if (noNeedCommitOrderNoByNoRelease.length > 0) {
    message = message + (message == '' ? '' : '；') + noNeedCommitOrderNoByNoRelease +'未同步货代接口，无需提交'
  }
  if (noNeedCommitOrderNoByNoModify.length > 0) {
    message = message + (message == '' ? '' : '；') + noNeedCommitOrderNoByNoModify +'操作失败，无可提交信息'
  }

  response.message = message;
}

//订单-重推失败订单接口
actions.resend_in_order_interface = function($,namespace, request, response) {
  var otmHost = common.get_preference($, "Phase5Host", "");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  if (rows.length <= 0) {
    throw '请勾选至少一条订单进行操作'
  }

  var inOrderIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    inOrderIdList.add(rows[i].id);
  }

  var successInOrderNoList = common.arrayList();
  var interfaceFailInOrderNoList = common.arrayList();
  var interfaceNoNeednOrderNoList = common.arrayList();
  if (inOrderIdList.length > 0) {
    var inOrderDataList = $.queryService.select("in_order").in("id", inOrderIdList).findAll();
    if (inOrderDataList.length <= 0) {
      throw '未查询到订单，请刷新后重试'
    }

    //1、接口触发
    for (var i = 0; i < inOrderDataList.length; i++) {
      var inOrderData = inOrderDataList[i];
      if (inOrderData.agent_sys_status == "Synchronized" || inOrderData.agent_sys_status == "SyncFailed") {
        try {
          var resultMap = common.in_order_release_common($, inOrderData, response);
          if (resultMap.sucess) {
            successInOrderNoList.add(inOrderData.order_no);
          }else {
            interfaceFailInOrderNoList.add(inOrderData.order_no);
          }
        } catch (e) {
          interfaceFailInOrderNoList.add(inOrderData.order_no);
        }
      }else if(inOrderData.agent_sys_status == "NoNeedSync"){
        interfaceNoNeednOrderNoList.add(inOrderData.order_no);
      }
    }
  }else {
    throw '出错，请刷新后重试'
  }

  //4、返回信息
  var message = '';
  response.code = "none";
  if (successInOrderNoList.length <= 0 || interfaceNoNeednOrderNoList.length > 0 || interfaceFailInOrderNoList.length > 0) {
    response.code = "error";
  }
  if (successInOrderNoList.length > 0) {
    message = '订单'+successInOrderNoList+'操作成功'
  }
  if (interfaceNoNeednOrderNoList.length > 0) {
    message = message + (message == '' ? '' : '；') + interfaceNoNeednOrderNoList +'操作成功，接口无需同步'
  }
  if (interfaceFailInOrderNoList.length > 0) {
    message = message + (message == '' ? '' : '；') + interfaceFailInOrderNoList +'操作成功，接口发送失败'
  }

  response.message = message;
}

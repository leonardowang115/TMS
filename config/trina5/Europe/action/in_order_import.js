function logmsg(msg) {
    common.getLogger("**********in_order_import.js**********").info(msg);
}
// 导入订单和明细
actions.in_order_line_import = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;//获取从excel导入的数据
    var pageRows = request.body.aux.selectRows;//获取页面的数据
    var failCount = 0; //失败数量
    var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
    var importNew = common.import_head($, "inOrder", request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
    var importlines = common.arrayList();// 导入记录明细list

    // 如果没有数据，抛出异常
    if (rows.size() < 0) {
        throw common.messageTransport($, "common.message.no_data", "无数据");
    }

    //20250624 gaoyang 增加整文件数据校验
    var mapForCheckPIandProductSoNo = common.hashMap();
    // var errorMsgForCheckPIandProductSoNo = '';
    rows.forEach(function (rowHead) {
      var row = rowHead.header;
      if (row.order__agent_import != "Direct to site delivery" && !common.isNullOrEmpty(row.releases_batch)) {
        //出库订单校验-同一PI同一物料只会有一个SO
        var key = row.order__customer_pi_no + '-' + row.product
        if (!mapForCheckPIandProductSoNo[key]) {
          mapForCheckPIandProductSoNo.put(key, row.so_no)
        }else {
          if (row.so_no != mapForCheckPIandProductSoNo.get(key)) {
            //出错
            // errorMsgForCheckPIandProductSoNo =
            var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "Customer PI 【" + row.order__customer_pi_no + "】Type【"+ row.product +"】TSW SO【"+ row.so_no +"】", "TSW SO 信息重复");//导入记录明细map
            importlines.add(importLineNew);
          }
        }
      }
    })

    if (importlines.length > 0) {
      // 批量插入导入记录明细表数据
      $.doInNewTransactionWithoutResult(function (status) {
          $.queryService.batchInsert("in_import_line", importlines);
      }, 3000);

      response.code = 'refresh';
      response.message = common.messageTransportArgs($, "message.order_import.check_message2", "导入失败，重复SO。详细校验信息请进入“导入记录查询”页面中查看。");
      response.messageType = 'error';
      return;
    }

    // 先全部进行数据校验
    rows.forEach(function (rowHead) {
        var row = rowHead.header;
        var lineErrorMsg = common.order_import_check($, row);
        // 如果有错误提示则错误行数+1，并将错误提示显示
        if (lineErrorMsg && lineErrorMsg != "") {
            failCount++;
            errorMsg += "第" + row._row_num + 1 + "行 " + lineErrorMsg;
        }
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.order__customer_pi_no + "】", lineErrorMsg);//导入记录明细map
        importlines.add(importLineNew);
    });

    // 批量插入导入记录明细表数据
    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.batchInsert("in_import_line", importlines);
    }, 3000);

    // 如果有失败的数据，返回错误信息
    if (failCount > 0) {
        response.code = 'refresh';
        response.message = common.messageTransportArgs($, "message.order_import.check_message", "导入失败，共{0}条数据，其中{1}条校验失败。详细校验信息请进入“导入记录查询”页面中查看。", [rows.length, failCount]);
        response.messageType = 'error';
        return;
    }
   var lanyTypesSet = new java.util.HashSet();//去重参数
   //对数据分组
   var key1List = common.arrayList();
   var newSequenceDataMap = common.hashMap();
   rows.forEach(function (rowHead) {
     var row = rowHead.header;
     var key1 = row.order__channel + '-' + row.order__agent_import + '-' + row.order__customer_name + '-' + row.order__customer_pi_real + '-' + row.order__lane_type + '-' + row.order__release_count;
     logmsg("==========key1====11111======" + key1)
     if (!newSequenceDataMap[key1]) {
       key1List.add(key1);
       var listSeq = common.arrayList();
       listSeq.add(row);
       newSequenceDataMap.put(key1, listSeq)
     }else {
       newSequenceDataMap.get(key1).add(row);
     }
   })

   var newSequenceDataList = common.arrayList();
   for (var ii = 0; ii < key1List.length; ii++) {
     newSequenceDataList.add(newSequenceDataMap.get(key1List[ii]));
   }
    // 遍历每一行数据
    // rows.forEach(function (rowHead) {
    for (var jj = newSequenceDataList.length - 1; jj >= 0 ; jj--) {
      var newSequenceLineDataList = newSequenceDataList[jj]
      for (var kk = 0; kk < newSequenceLineDataList.length; kk++) {
        var row = newSequenceLineDataList[kk];
        logmsg("==========row.order__customer_pi_real==========" + row.order__customer_pi_real)
        // var row = rowHead.header;
        var rowNew = common.hashMap();
        var lanyType="";
        if(row.order__lane_type=="Outbound"){
            lanyType="出仓";
        }else if(row.order__lane_type=="Inbound"){
            lanyType="入仓";
        }else if(row.order__lane_type=="direct"){
            lanyType="港口直发客户";
        }
        lanyTypesSet.add(lanyType);
        // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。
        var orderRows;
        if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
          // 出库订单
          // 1.1、判断唯一订单头的字段为：[Channel][Agent][Customer][Customer PI][Number of Releases]
          // 1.2、判断唯一订单行的字段为：[Inter-Company PO][Release Batch][Batch][Customer][Date]
          // 限制仅合并新建出库订单
          orderRows = $.queryService.select("in_order").eq("status","New").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).eq("customer_pi_real", row.order__customer_pi_real).eq("lane_type", row.order__lane_type).eq("release_count", row.order__release_count).findAll(); //
          // 如果没有订单，新增订单
          if (orderRows.size() == 0) {
              rowNew.data_source = "input";
              rowNew.data_source_no = importNew.import_no;
              rowNew.last_update_date = $.now();
              rowNew.status = "New";
              rowNew.agent_sys_status = "New";
              rowNew.bu = "EUMU";//执行BU默认EUMU
              // rowNew.opi_no = row.order__opi_no;
              rowNew.customer_pi_no = row.order__customer_pi_no;
              rowNew.customer_pi_real = row.order__customer_pi_real;
              rowNew.inco_term = row.order__inco_term;
              rowNew.order_type = row.order__order_type;
              rowNew.business_type = row.order__business_type;
              rowNew.work_group = row.order__work_group;
              rowNew.rdd = row.order__rdd;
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
              rowNew.discharge_port_id = row.order__discharge_port_id;
              rowNew.discharge_port_name = row.order__discharge_port_name;
              rowNew.discharge_port_code = row.order__discharge_port_code;
              rowNew.owner_remark = row.order__owner_remark;
              rowNew.request_release_date = row.request_release_date;
              rowNew.agent_import = row.order__agent_import;
              rowNew.wms_stock = row.order__wms_stock;
              rowNew.release_count = row.order__release_count;
              rowNew.lane_type = row.order__lane_type;
              rowNew.ori_lane_type = rowNew.lane_type;
              rowNew.agent_id = row.order__agent_id;
              rowNew.agent_name = row.order__agent_name;
              rowNew.customer_id = row.order__customer_id;
              rowNew.customer_name = row.order__customer_name;
              //新增导入关联
              rowNew.import_log_id = importNew.id;//导入ID
              rowNew.import_log_no = importNew.import_no;//导入编码
              $.queryService.insert("in_order", rowNew);

          } else if (orderRows.size() > 1) {
            // 如果有多个订单，抛出异常
              throw common.messageTransport($, "message.order_import.check_order_repeat", "系统已经存在多个订单。");
          }else {
            // 如果有一个订单，更新订单
              rowNew = orderRows[0];
              if ((rowNew.status || "New") != "New") {
                  throw common.messageTransportArgs($, "message.order_import.check_order_new", "系统已经导入订单【{0}】且订单非新增状态，无法更新。", [rowNew.order_no]);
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
              rowNew.rdd = row.order__rdd;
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
              rowNew.discharge_port_id = rowNew.discharge_port_id || row.order__discharge_port_id;
              rowNew.discharge_port_name = rowNew.discharge_port_name || row.order__discharge_port_name;
              rowNew.discharge_port_code = rowNew.discharge_port_code || row.order__discharge_port_code;
              rowNew.customer_name = row.order__customer_name;
             //新增导入关联
              rowNew.import_log_id = importNew.id;//导入ID
              rowNew.import_log_no = importNew.import_no;//导入编码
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
          var orderLineRows = common.arrayList();
          if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
              // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
              orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("inter_company_po", row.inter_company_po).and(" to_char(request_release_date+1/3,'yyyy-mm-dd')='" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "' ").findAll();
          } else {
              // 根据lot_no判断明细是否已经导入，如果已导入，不允许再次导入
              if (row.lot_no) {
                  orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).findAll();
              }else {
                  orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("releases_batch", row.releases_batch).findAll();
              }
          }
          if (orderLineRows.size() > 0) {//更新数据
              rowLineNew = orderLineRows[0];
              rowLineNew.last_update_date = $.now();
              rowLineNew.releases_batch = row.releases_batch;
              // rowLineNew.lot_no = row.lot_no;
              rowLineNew.terminal_so = row.terminal_so;
              rowLineNew.terminal_po = row.terminal_po;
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
              rowLineNew.source_port_etd = row.source_port_etd;
              rowLineNew.source_port_atd = row.source_port_atd;
              rowLineNew.cn_source_port_id = row.cn_source_port_id;
              rowLineNew.cn_source_port_name = row.cn_source_port_name;
              rowLineNew.cn_source_port_code = row.cn_source_port_code;
              rowLineNew.customer_pi_no = row.order__customer_pi_no;
              rowLineNew.customer_name = row.order__customer_name;
              rowLineNew.comments = row.comments;
              rowLineNew.dr_id = row.dr_id;
              $.queryService.update("in_order_line", rowLineNew);// 更新整行数据
          } else {
              rowLineNew.order_id = rowNew.id;
              rowLineNew.order_no = rowNew.order_no;
              rowLineNew.last_update_date = $.now();
              rowLineNew.releases_batch = row.releases_batch;
              rowLineNew.request_release_date = row.request_release_date;
              rowLineNew.lot_no = row.lot_no;
              rowLineNew.terminal_so = row.terminal_so;
              rowLineNew.terminal_po = row.terminal_po;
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
              rowLineNew.booking_no = row.booking_no;
              rowLineNew.ship_line = row.ship_line;
              rowLineNew.ship_name = row.ship_name;
              rowLineNew.voyage_number = row.voyage_number;
              rowLineNew.container_no = row.container_no;
              rowLineNew.seal_no = row.seal_no;
              rowLineNew.original_eta = row.original_eta;
              rowLineNew.latest_eta = row.latest_eta;
              rowLineNew.source_port_etd = row.source_port_etd;
              rowLineNew.source_port_atd = row.source_port_atd;
              rowLineNew.cn_source_port_id = row.cn_source_port_id;
              rowLineNew.cn_source_port_name = row.cn_source_port_name;
              rowLineNew.cn_source_port_code = row.cn_source_port_code;
              rowLineNew.customer_pi_no = row.order__customer_pi_no;
              rowLineNew.customer_name = row.order__customer_name;
              rowLineNew.comments = row.comments;
              rowLineNew.dr_id = row.dr_id;
              $.queryService.insert("in_order_line", rowLineNew);
          }
          common.update_order_total($, rowNew);
      } else {
        //港口直发订单检查从WMS查询到的lot号与现存数据中是否相同，是则更新对应订单的releaseBatch和明细的so，否则报错
        var batchArray = row.batchArray;
        var searchReleasesBatch = row.releases_batch;
        var searchCustomerPiReal = row.order__customer_pi_real;
        if (batchArray.length > 0) {
          var batchArraySet = new java.util.HashSet();
          var batchArrayDataList = common.arrayList();
          for (var i = 0; i < batchArray.length; i++) {
            batchArraySet.add(batchArray[i].lotNo);
          }
          batchArraySet.forEach(function(setr){
            batchArrayDataList.add(setr)
          })
          logmsg("==========batchArrayDataList==========" + batchArrayDataList)

          var checkOrderLineExist = $.queryService.select("in_order_line_query").in("lot_no",batchArrayDataList).eq("order__lane_type","direct").findAll();
          if (checkOrderLineExist.length > 0) {
            var orderIdSet = new java.util.HashSet();
            var orderIdDataList = common.arrayList();
            var orderNoSet = new java.util.HashSet();
            var orderNoDataList = common.arrayList();
            for (var i = 0; i < checkOrderLineExist.length; i++) {
              orderIdSet.add(checkOrderLineExist[i].order_id)
              orderNoSet.add(checkOrderLineExist[i].order__order_no)
            }
            orderIdSet.forEach(function(setr){
              orderIdDataList.add(setr)
            })
            orderNoSet.forEach(function(setr){
              orderNoDataList.add(setr)
            })
            var checkOrderLineNotExist = $.queryService.select("in_order_line_query").in("order_id",orderIdDataList).notIn("lot_no",batchArrayDataList).in("product__category1","组件,组件类").eq("order__lane_type","direct").findAll();
            if (checkOrderLineNotExist.length > 0) {
              //有其他lot，则报错提示不匹配
              var otherLotSet = new java.util.HashSet();
              var otherLotList = common.arrayList();
              for (var i = 0; i < checkOrderLineNotExist.length; i++) {
                otherLotSet.add(checkOrderLineNotExist[i].lot_no);
              }
              otherLotSet.forEach(function(setr){
                otherLotList.add(setr)
              })
              var errorList = [(common.isNullOrEmpty(searchReleasesBatch) ? '' : searchReleasesBatch.toString()),(common.isNullOrEmpty(searchCustomerPiReal) ? '' : searchCustomerPiReal.toString()),(common.isNullOrEmpty(orderNoDataList) ? '' : orderNoDataList.toString()),(common.isNullOrEmpty(otherLotList) ? '' : otherLotList.toString())]
              throw common.messageTransportArgs($, "message.order_import.direct_check_wms_have_other_lot", "按releaseBatch[xxx]+PI号[xxx]查询WMS得到的lotNo的数据，和已有订单[xxx]不匹配，其中[xxx]不存在于WMS的查询结果", errorList);
            }else {
              //没有其他lot，则检查已有订单是否少lot、构造明细更新so等数据
              //检查已有订单是否少lot
              var noLotInTmsSet = new java.util.HashSet();
              var noLotInTms = common.arrayList();
              for (var i = 0; i < batchArrayDataList.length; i++) {
                var flag = true;
                for (var j = 0; j < checkOrderLineExist.length; j++) {
                  if(batchArrayDataList[i] == checkOrderLineExist[j].lot_no){
                    flag = false;
                    break;
                  }
                }
                if (flag) {
                  noLotInTmsSet.add(batchArrayDataList[i]);
                }
              }
              noLotInTmsSet.forEach(function(setr){
                noLotInTms.add(setr)
              })
              if (noLotInTms.length > 0) {
                var errorList = [(common.isNullOrEmpty(searchReleasesBatch) ? '' : searchReleasesBatch.toString()),(common.isNullOrEmpty(searchCustomerPiReal) ? '' : searchCustomerPiReal.toString()),(common.isNullOrEmpty(noLotInTms) ? '' : noLotInTms.toString())]
                throw common.messageTransportArgs($, "message.order_import.direct_check_tms_have_no_lot", "按releaseBatch[xxx]+PI号[xxx]查询WMS得到的batch信息，对比TMS已存在的港口直发订单，其中在WMS查询到的[xxx]不存在TMS中，请先检查WMS数据是否更新，若已更新请联系TMS管理员处理", errorList);
              }
              //构造明细更新so等数据
              var updateLineData = common.arrayList();
              var updateHeadList = common.arrayList();//头参数;hss
              var uniqueSet = new java.util.HashSet();//去重参数
              for (var i = 0; i < checkOrderLineExist.length; i++) {
                for (var j = 0; j < batchArray.length; j++) {
                  if(checkOrderLineExist[i].lot_no == batchArray[j].lotNo){
                    checkOrderLineExist[i].releases_batch = common.isNullOrEmpty(batchArray[j].releaseBatch) ? ((row.product == checkOrderLineExist[i].product && !common.isNullOrEmpty(row.releases_batch)) ? row.releases_batch : checkOrderLineExist[i].releases_batch) : batchArray[j].releaseBatch;
                    // common.isNullOrEmpty(row.releases_batch) ? checkOrderLineExist[i].releases_batch : row.releases_batch;
                    updateLineData.add(checkOrderLineExist[i]);
                  }
                }
                uniqueSet.add(checkOrderLineExist[i].order_id)
              }
              // $.queryService.batchUpdate("in_order_line", updateLineData, "so_no", "so_tax", "releases_batch");
              $.queryService.batchUpdate("in_order_line", updateLineData, "releases_batch");
              //更新头表导入参数数据:导入编码、导入ID
              updateHeadList.addAll(uniqueSet);
              $.queryService.createUpdate("in_order").in("id", updateHeadList).set("import_log_id", importNew.id)
                                        .set("import_log_no", importNew.import_no).set("customer_name", row.order__customer_name)
                                        .set("releases_batch", row.releases_batch)
                                        .set("release_count", row.order__release_count)
                                        .set("inco_term", row.order__inco_term)
                                        .set("owner", row.order__owner)
                                        .set("customer_pi_real", row.order__customer_pi_real)
                                        // .set("owner_remark", row.order__wms_stock)
                                        .set("customer_pi_no", row.order__customer_pi_no).update()
              //2025-05-26 gaoyang 根据导入文件的物料号字段更新对应明细的so号、customerPI信息
              if (row.product == 'MRH05104') {
                $.queryService.createUpdate("in_order_line").in("order_id",updateHeadList).eq("product", row.product)
                .set("customer_pi_no", row.order__customer_pi_no)
                .set("customer_name", row.order__customer_name)
                .set("so_no", row.so_no)
                .set("so_tax", row.so_tax)
                .set("terminal_so", row.terminal_so)
                .set("terminal_po", row.terminal_po)
                .set("location", row.location)
                .set("releases_batch", row.releases_batch)
                .set("request_release_date", row.request_release_date)
                .set("comments", row.comments)
                .set("dr_id", row.dr_id)
                .update();
              }else {
                $.queryService.createUpdate("in_order_line").in("order_id",updateHeadList).eq("product", row.product)
                .set("customer_pi_no", row.order__customer_pi_no)
                .set("customer_name", row.order__customer_name)
                .set("request_release_date", row.request_release_date)
                .set("so_no", row.so_no)
                .set("so_tax", row.so_tax)
                .set("terminal_so", row.terminal_so)
                .set("terminal_po", row.terminal_po)
                .set("location", row.location)
                .set("comments", row.comments)
                .set("dr_id", row.dr_id)
                // .set("releases_batch", row.releases_batch)
                .update();
              }

            }
            //校验通过，更新releaseBatch至订单上
          }else {
            var errorList = [(common.isNullOrEmpty(searchReleasesBatch) ? '' : searchReleasesBatch.toString()),(common.isNullOrEmpty(searchCustomerPiReal) ? '' : searchCustomerPiReal.toString())]
            throw common.messageTransportArgs($, "message.order_import.direct_check_tms_have_no_order", "按releaseBatch[xxx]+PI号[xxx]查询WMS得到的batch信息，找不到港口直发订单，请先检查WMS数据是否更新，若已更新请联系TMS管理员处理", errorList);
          }
        }else {
          var errorList = [(common.isNullOrEmpty(searchReleasesBatch) ? '' : searchReleasesBatch.toString()),(common.isNullOrEmpty(searchCustomerPiReal) ? '' : searchCustomerPiReal.toString())]
          throw common.messageTransportArgs($, "message.order_import.direct_check_wms_have_no_data", "按releaseBatch[xxx]+PI号[xxx]，未查询到WMS数据，请先检查WMS数据是否更新", errorList);
        }
          // // 港口直发订单
          // // 按customerPI分组，一个customerPI为一个欧洲港口直发订单；
          // // 如果没有订单则新增，如果未发放的订单则更新其中一个，如果只有已发放的订单则更新，所以只需要找状态新增的订单
          // orderRows = $.queryService.select("in_order").eq("status", "New").eq("customer_pi_real", row.order__customer_pi_real).eq("lane_type", row.order__lane_type).findAll(); //
      }
    }
  }
    // });
    //更新导入日志表类型
    var rawStr=lanyTypesSet.toString();
    var lanyTypeVolue =rawStr.substring(1, rawStr.length() - 1);;
    $.queryService.createUpdate("in_import").eq("id", importNew.id).set("lane_type", lanyTypeVolue).update();
    response.message = common.messageTransportArgs($, "message.order_import.success_message", "导入成功，共{0}条数据。", [rows.length]);
}

// 订单导入校验
common.order_import_check = function ($, import_data) {
    var lineErrorMsg = "";

    // 非空判断
    if (!import_data.order__channel) {
        lineErrorMsg += common.messageTransport($, "message.order_import.channel_check", "Channel不能为空；");
    }
    else {
        import_data.order__channel = import_data.order__channel.toUpperCase();
        if (import_data.order__channel != "DISTRIBUTION" && import_data.order__channel != "UTILITY") {
            lineErrorMsg += common.messageTransport($, "message.order_import.chanel_check", "CHANEL必须为DISTRIBUTION或UTILITY；");
        }
        // else if (import_data.order__channel == "UTILITY" && !import_data.releases_batch) {// channel为Utility时，Releases Batch 必填
        //     lineErrorMsg += common.messageTransport($, "message.order_import.releases_batch_check", "Releases Batch为空（Channel为UTILITY时，Releases Batch 必填）");
        // }
        // else if (import_data.order__channel == "DISTRIBUTION" && !import_data.lot_no) {// channel为DISTRIBUTION时，lot_no(Batch) 必填
        //     lineErrorMsg += common.messageTransport($, "message.order_import.batch_check", "Batch为空（Channel为DISTRIBUTION时，Batch必填）");
        // }
    }
    if (!import_data.request_release_date) {
        lineErrorMsg += common.messageTransport($, "message.order_import.request_release_date_check", "Date不能为空；");
    }
    if (!import_data.order__agent_import) {
        lineErrorMsg += common.messageTransport($, "message.order_import.agent_import_check", "Agent不能为空；");
    }
    else {
      if (!import_data.releases_batch && !import_data.lot_no) {// channel为Utility时，Releases Batch 必填
        var release_count_check = common.isNullOrEmpty(import_data.order__release_count) ? '' : import_data.order__release_count;
        if (import_data.order__release_count == 0) {
          release_count_check = '0'
        }
        if (import_data.order__agent_import != "Direct to site delivery" || release_count_check.toString().toUpperCase() != "0") {
          lineErrorMsg += common.messageTransport($, "message.order_import.releases_batch_batch_check", "Releases Batch 和 Batch不能同时为空。");
        }
      }

        if (import_data.order__agent_import == "Direct to site delivery") {// 导入时agent填的是Direct to site delivery，此时运输段类型lane_type为direct，货代需要通过releases_batch关联国内运单海运段的xxx字段
            import_data.order__lane_type = "direct";
            // 直发时，为始发港，校验location是否为港口基础数据。
            var location_rows = $.queryService.select("md_location").and("upper(name)='" + import_data.location.toUpperCase() + "'").eq("type", "port").findAll(); // 查询港口数据
            if (location_rows.size() != 1) {
                lineErrorMsg += common.messageTransportArgs($, "message.order_import.location_check", "Location【{0}】校验错误，未找到唯一的地址;", [import_data.location]);
            }
            else {
                import_data.location = location_rows[0].name;
            }
        }
        else {// 货代导入非Direct to site delivery需要校验货代，根据货代名称写入货代id
            import_data.order__lane_type = "Outbound";
            import_data.order__agent_name = import_data.order__agent_import.toUpperCase();
            // 1.Direct to site delivery，lane_type(运输段类型)为direct(港口直发)
            // 2.非Direct to site delivery，lane_type(运输段类型)为outbound(出仓)，货代+“ ”+仓库，空格拆分，前面货代做校验，后面仓库不校验
            // }

            var agent = common.get_agent_by_name($, import_data.order__agent_name);
            if (agent.sucess) {
                import_data.order__agent_id = agent.agent_id;
                import_data.order__agent_name = agent.agent_name;
            }
            else {
                lineErrorMsg += common.messageTransportArgs($, "message.order_import.agent_check", "查找货代【{0}】出错，未维护此货代；", [import_data.order__agent_name]);
            }
        }
    }
    // if (!import_data.inter_company_po) {
    //     lineErrorMsg += common.messageTransport($, "message.order_import.inter_company_po_check", "Inter-Company PO不能为空；");
    // }
    if (!import_data.order__customer_name) {
        lineErrorMsg += common.messageTransport($, "message.order_import.customer_check", "Customer不能为空；");
    }
    else {
        var customer_rows = $.queryService.select("md_customer_query").eq("name", import_data.order__customer_name).findAll(); // 查询数据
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
    } else {
        import_data.order__customer_pi_real = common.get_customer_pi_real(import_data.order__customer_pi_no);
    }
    // if ((!import_data.power) && import_data.power != 0) {// power为空（空但不为0）
    //     lineErrorMsg += common.messageTransport($, "message.order_import.power_check", "Power不能为空；");
    // }
    if (!import_data.qty) {
        lineErrorMsg += common.messageTransport($, "message.order_import.qty_check", "QTY不能为空；");
    }
    // if (!import_data.releases_batch && !import_data.lot_no) {
    //     lineErrorMsg += common.messageTransport($, "message.order_import.lot_no_check", "Releases Batch 和 Batch不能同时为空。");
    // }

    if (import_data.order__lane_type == "Outbound" || (import_data.order__lane_type == "direct" && import_data.order__channel == "DISTRIBUTION")) {
        // 24-12-19:非RMA的出库订单，订单类型=组件，业务类型=销售，渠道=Excel导入数据
        import_data.order__order_type = "Module";
        import_data.order__business_type = "Sales";
        // import_data.order__channel = "Excel";//250320取导入文件的Channel
    }
    else if (import_data.order__lane_type == "direct") {
        // 24-12-19:港口直发订单，订单类型=组件，业务类型=销售，渠道=Excel导入数据
        import_data.order__order_type = "Module";
        import_data.order__business_type = "Sales";
        // import_data.order__channel = "Excel";//250320取导入文件的Channel

        // 3.2、订单导入时校验release_batch和batch字段不能同时为空；
        // 3.3、按照订单导入的情况，去查询WMS接口【该接口待WMS确认，本周三前完成确认】：
        // 	3.3.1、有batch信息的，按照batch信息去查询WMS接口，按返回结果补充订单行信息，一个batch对应一个订单号；
        // 	3.3.2、无batch信息的，按照release_batch+customerPI去查询WMS接口，按返回结果补充订单行信息，一个release_batch+customerPI可能会有多个batch，查询到的信息，每个batch对应一个订单行。

        var batchArray;
        var release_count_check = common.isNullOrEmpty(import_data.order__release_count) ? '' : import_data.order__release_count;
        if (import_data.order__release_count == 0) {
          release_count_check = '0'
        }
        if (release_count_check.toString().toUpperCase() == '0') {
          var piMap = common.hashMap();
          piMap.put("pi", import_data.order__customer_pi_real);
          var piArray = common.arrayList();
          piArray.add(piMap)
          batchArray = common.eu_wms_search_interface($, null, null, piArray);
        }else if (import_data.lot_no) {
            var lotArray = common.arrayList();
            lotArray.add(import_data.lot_no)
            batchArray = common.eu_wms_search_interface($, null, lotArray, null);
        } else if (import_data.releases_batch) {
            var releaseBatchPI = common.hashMap();
            releaseBatchPI.releaseBatch = import_data.releases_batch;
            releaseBatchPI.pi = import_data.order__customer_pi_real;
            var releaseBatchPIArray = common.arrayList();
            releaseBatchPIArray.add(releaseBatchPI)
            batchArray = common.eu_wms_search_interface($, releaseBatchPIArray, null, null);
        }
        if (batchArray && batchArray.size() > 0) {
            if (import_data.product != 'MRH05104') {
              import_data.product = batchArray[0].type;
              import_data.customer_pi_no = batchArray[0].pi;
            }
            import_data.releases_batch = batchArray[0].releaseBatch;
            import_data.lot_no = batchArray[0].lotNo;
            // import_data.location = batchArray[0].loc;
            var power = batchArray[0].power.trim();
            import_data.power = power.substring(0, power.length - 1)
            import_data.qty = batchArray[0].qty;
            import_data.watts = batchArray[0].wattage;
            import_data.batchArray = batchArray;
        }
        else {
            lineErrorMsg += common.messageTransport($, "message.order_import.wms_interface_check", "未找到WMS接口数据；");
        }

        // 3.4、获取总部运单的航运信息：
        // 	3.4.1、在获取到所有订单行的信息后，依次使用batch字段去查询总部运单的出库数据、运单明细数据(先查出库，查不到查运单明细)【欧洲订单行.batch = 出库结果.lotNo；欧洲订单行.batch = 运单明细.lotNo;】【查到出库还要车运单明细吗？】
        // 	3.4.2、根据查到的总部运单出库结果或总部运单明细，获取对应运单的海运信息：提单号、订舱号、箱封号、船公司、船名、航次、中国港口、中国港口etd、中国港口ata等信息；【多个随机取】
        if (import_data.lot_no) {
          var shipmentBoxArray = $.queryService.select("tm_shipment_loadbox").eq("lot_no", import_data.lot_no).findAll(); // 查询数据
          var shipment_no;
          if (shipmentBoxArray && shipmentBoxArray.size() > 0) {
            shipment_no = shipmentBoxArray[0].shipment_no;
          } else {
            var shipmentLineArray = $.queryService.select("tm_shipment_line").eq("lot_no", import_data.lot_no).findAll(); // 查询数据
            if (shipmentLineArray && shipmentLineArray.size() > 0) {
              shipment_no = shipmentLineArray[0].shipment_no;
            }
          }
          if (shipment_no) {
            var shipmentrow = $.queryService.select("tm_shipment").eq("shipment_no", shipment_no).find(); // 查询数据
            if (shipmentrow) {
              import_data.bl_no = shipmentrow.bl_no;
              import_data.booking_no = shipmentrow.booking_no;

              var m_vsl_voy = shipmentrow.m_vsl_voy.trim();
              var lo = m_vsl_voy.lastIndexOf("/");
              if (lo == -1) {
                lo = m_vsl_voy.lastIndexOf(" ");
                if (lo == -1) {
                  import_data.ship_name = m_vsl_voy.trim();
                } else {
                  import_data.ship_name = m_vsl_voy.substring(0, lo).trim();
                  import_data.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                }
              } else {
                import_data.ship_name = m_vsl_voy.substring(0, lo).trim();
                import_data.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
              }
              import_data.ship_line = shipmentrow.shipowner.replace("TRINA.", "");
              import_data.container_type = shipmentrow.container_no;
              import_data.container_no = shipmentrow.container_no;
              import_data.seal_no = shipmentrow.seal_no;
              import_data.original_eta = shipmentrow.m_eta;
              import_data.latest_eta = shipmentrow.m_eta;
              import_data.source_port_etd = shipmentrow.m_etd;
              import_data.source_port_atd = shipmentrow.m_atd;
              import_data.cn_source_port_id = shipmentrow.source_location_id;
              import_data.cn_source_port_name = shipmentrow.source_location_name.replace("TRINA.", "");// 国内发货港
              var source_port = common.get_port_by_name($, import_data.cn_source_port_name, import_data.cn_source_port_id);
              if (!common.isNullOrEmpty(source_port)) {
                import_data.cn_source_port_code= source_port.code;
              }
              import_data.order__discharge_port_id = shipmentrow.dest_location_id;
              import_data.order__discharge_port_name = shipmentrow.dest_location_name;
              var discharge_port = common.get_port_by_name($, shipmentrow.dest_location_name, shipmentrow.dest_location_id);
              if (!common.isNullOrEmpty(discharge_port)) {
                import_data.order__discharge_port_code= discharge_port.code;
              }
            }
          }
        }
    }
    return lineErrorMsg;
}

// 发放后的出库订单新增行直接推送接口-弃用
actions.in_order_released_line_import = function ($, namespace, request, response) {
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var pageRows = request.body.aux.selectRows;//获取页面的数据
  var failCount = 0; //失败数量
  var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
  var importNew = common.import_head($, "inOrder", request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
  var importlines = common.arrayList();// 导入记录明细list

  // 如果没有数据，抛出异常
  if (rows.size() < 0) {
      throw common.messageTransport($, "common.message.no_data", "无数据");
  }

  //20250624 gaoyang 增加整文件数据校验
  var mapForCheckPIandProductSoNo = common.hashMap();
  // var errorMsgForCheckPIandProductSoNo = '';
  rows.forEach(function (rowHead) {
    var row = rowHead.header;
    if (row.order__agent_import != "Direct to site delivery" && !common.isNullOrEmpty(row.releases_batch)) {
      //出库订单校验-同一PI同一物料只会有一个SO
      var key = row.order__customer_pi_no + '-' + row.product
      if (!mapForCheckPIandProductSoNo[key]) {
        mapForCheckPIandProductSoNo.put(key, row.so_no)
      }else {
        if (row.so_no != mapForCheckPIandProductSoNo.get(key)) {
          //出错
          // errorMsgForCheckPIandProductSoNo =
          var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "Customer PI 【" + row.order__customer_pi_no + "】Type【"+ row.product +"】TSW SO【"+ row.so_no +"】", "TSW SO 信息重复");//导入记录明细map
          importlines.add(importLineNew);
        }
      }
    }else {
      //不可以导入非分销订单
      if (row.order__agent_import == "Direct to site delivery" && row.order__channel != 'DISTRIBUTION') {
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "Customer PI 【" + row.order__customer_pi_no + "】Type【"+ row.product +"】TSW SO【"+ row.so_no +"】", "不可导入非分销业务的订单柜明细");//导入记录明细map
        importlines.add(importLineNew);
      }
    }
  })

  if (importlines.length > 0) {
    // 批量插入导入记录明细表数据
    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.batchInsert("in_import_line", importlines);
    }, 3000);

    response.code = 'refresh';
    response.message = common.messageTransportArgs($, "message.order_import.check_message2", "导入失败，重复SO。详细校验信息请进入“导入记录查询”页面中查看。");
    response.messageType = 'error';
    return;
  }

  // 先全部进行数据校验
  rows.forEach(function (rowHead) {
      var row = rowHead.header;
      var lineErrorMsg = common.order_import_check($, row);
      // 如果有错误提示则错误行数+1，并将错误提示显示
      if (lineErrorMsg && lineErrorMsg != "") {
          failCount++;
          errorMsg += "第" + row._row_num + 1 + "行 " + lineErrorMsg;
      }
      var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.order__customer_pi_no + "】", lineErrorMsg);//导入记录明细map
      importlines.add(importLineNew);
  });

  // 批量插入导入记录明细表数据
  $.doInNewTransactionWithoutResult(function (status) {
      $.queryService.batchInsert("in_import_line", importlines);
  }, 3000);

  // 如果有失败的数据，返回错误信息
  if (failCount > 0) {
      response.code = 'refresh';
      response.message = common.messageTransportArgs($, "message.order_import.check_message", "导入失败，共{0}条数据，其中{1}条校验失败。详细校验信息请进入“导入记录查询”页面中查看。", [rows.length, failCount]);
      response.messageType = 'error';
      return;
  }
 var lanyTypesSet = new java.util.HashSet();//去重参数
 //对数据分组
 var key1List = common.arrayList();
 var newSequenceDataMap = common.hashMap();
 rows.forEach(function (rowHead) {
   var row = rowHead.header;
   var key1 = row.order__channel + '-' + row.order__agent_import + '-' + row.order__customer_name + '-' + row.order__customer_pi_real + '-' + row.order__lane_type + '-' + row.order__release_count;
   logmsg("==========key1====11111======" + key1)
   if (!newSequenceDataMap[key1]) {
     key1List.add(key1);
     var listSeq = common.arrayList();
     listSeq.add(row);
     newSequenceDataMap.put(key1, listSeq)
   }else {
     newSequenceDataMap.get(key1).add(row);
   }
 })

 var newSequenceDataList = common.arrayList();
 for (var ii = 0; ii < key1List.length; ii++) {
   newSequenceDataList.add(newSequenceDataMap.get(key1List[ii]));
 }
  // 遍历每一行数据
  // rows.forEach(function (rowHead) {
  var orderDataIdSet = new java.util.HashSet();
  for (var jj = newSequenceDataList.length - 1; jj >= 0 ; jj--) {
    var newSequenceLineDataList = newSequenceDataList[jj]
    for (var kk = 0; kk < newSequenceLineDataList.length; kk++) {
      var row = newSequenceLineDataList[kk];
      logmsg("==========row.order__customer_pi_real==========" + row.order__customer_pi_real)
      // var row = rowHead.header;
      var rowNew = common.hashMap();
      var lanyType="";
      if(row.order__lane_type=="Outbound"){
          lanyType="出仓";
      }else if(row.order__lane_type=="Inbound"){
          lanyType="入仓";
      }else if(row.order__lane_type=="direct"){
          lanyType="港口直发客户";
      }
      lanyTypesSet.add(lanyType);
      // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。
      var orderRows;
      if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
        // 出库订单
        // 1.1、判断唯一订单头的字段为：[Channel][Agent][Customer][Customer PI][Number of Releases]
        // 1.2、判断唯一订单行的字段为：[Inter-Company PO][Release Batch][Batch][Customer][Date]
        // 限制仅合并新建出库订单
        orderRows = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).eq("customer_pi_real", row.order__customer_pi_real).eq("lane_type", row.order__lane_type).eq("release_count", row.order__release_count).findAll(); //
        // 如果没有订单，新增订单
        if (orderRows.size() == 0) {
          throw '根据信息未找到对应订单，无法新增柜明细'
        } else if (orderRows.size() > 1) {
          // 如果有多个订单，抛出异常
            throw common.messageTransport($, "message.order_import.check_order_repeat", "系统已经存在多个订单。");
        }else {
          // 如果有一个订单，若订单为新增状态，则更新
          rowNew = orderRows[0];
          orderDataIdSet.add(rowNew.id);
          if ((rowNew.status || "New") == "New") {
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
            rowNew.discharge_port_id = rowNew.discharge_port_id || row.order__discharge_port_id;
            rowNew.discharge_port_name = rowNew.discharge_port_name || row.order__discharge_port_name;
            rowNew.discharge_port_code = rowNew.discharge_port_code || row.order__discharge_port_code;
            rowNew.customer_name = row.order__customer_name;
            //新增导入关联
            rowNew.import_log_id = importNew.id;//导入ID
            rowNew.import_log_no = importNew.import_no;//导入编码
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
        }

        var rowLineNew = common.hashMap();
        var orderLineRows = common.arrayList();
        if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
            // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
            orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("inter_company_po", row.inter_company_po).and(" to_char(request_release_date+1/3,'yyyy-mm-dd')='" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "' ").findAll();
        } else {
          throw '不可导入非分销业务的订单柜明细'
        }
        if (orderLineRows.size() > 0) {//更新数据
            throw '柜明细['+ row.lot_no +']已存在订单['+ rowNew.order_no +']，不可重复导入'
        } else {
            rowLineNew.order_id = rowNew.id;
            rowLineNew.order_no = rowNew.order_no;
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = row.releases_batch;
            rowLineNew.request_release_date = row.request_release_date;
            rowLineNew.lot_no = row.lot_no;
            rowLineNew.terminal_so = row.terminal_so;
            rowLineNew.terminal_po = row.terminal_po;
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
            rowLineNew.booking_no = row.booking_no;
            rowLineNew.ship_line = row.ship_line;
            rowLineNew.ship_name = row.ship_name;
            rowLineNew.voyage_number = row.voyage_number;
            rowLineNew.container_no = row.container_no;
            rowLineNew.seal_no = row.seal_no;
            rowLineNew.original_eta = row.original_eta;
            rowLineNew.latest_eta = row.latest_eta;
            rowLineNew.source_port_etd = row.source_port_etd;
            rowLineNew.source_port_atd = row.source_port_atd;
            rowLineNew.cn_source_port_id = row.cn_source_port_id;
            rowLineNew.cn_source_port_name = row.cn_source_port_name;
            rowLineNew.cn_source_port_code = row.cn_source_port_code;
            rowLineNew.customer_pi_no = row.order__customer_pi_no;
            rowLineNew.customer_name = row.order__customer_name;
            rowLineNew.comments = row.comments;
            rowLineNew.dr_id = row.dr_id;
            if (rowNew.agent_sys_status == "Synchronized" || rowNew.agent_sys_status == "SyncFailed" || rowNew.agent_sys_status == "NoNeedSync") {
              rowLineNew.is_delete = '2';//新增
            }
            $.queryService.insert("in_order_line", rowLineNew);
        }
        common.update_order_total($, rowNew);
      } else {
        //仅可导入出库订单
        throw '不可导入非分销业务的订单柜明细'
      }
    }
  }

  var orderDataIdList = common.arrayList();
  orderDataIdSet.forEach(function (orderDataId) {
    orderDataIdList.add(orderDataId)
  })
  if (orderDataIdList.length > 0) {
    var orderDataList = $.queryService.select("in_order").in("id", orderDataIdList).findAll();
    var otmHost = common.get_preference($, "Phase5Host", "");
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

    for (var i = 0; i < orderDataList.length; i++) {
      if (orderDataList[i].agent_sys_status == "Synchronized" || orderDataList[i].agent_sys_status == "SyncFailed" || orderDataList[i].agent_sys_status == "NoNeedSync") {
        //本订单有新增，则发送接口及发送邮件
        //owner邮箱校验
        var emailD = userMap.get(orderDataList[i].owner);//获取邮箱
        //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
        if(common.isNullOrEmpty(emailD) && orderDataList[i].lane_type != 'Inbound'){
          throw "订单["+ orderDataList[i].order_no +"]的Owner["+ orderDataList[i].owner +"]对应邮箱不存在!";
        }
        //so校验
        if (otmHost.indexOf('otms.trinasolar')>=0) {
          //生产环境才调用
          if (orderDataList[i].lane_type == 'direct' || (orderDataList[i].channel != 'RMA' && orderDataList[i].lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
            var so_check_map = common.order_so_qty_check($, orderDataList[i].order_no);
            logmsg("==========so_check_map======1==========" + so_check_map)
            if (!so_check_map.sucess) {
              logmsg("==========so_check_map======2==========" + so_check_map)
              throw so_check_map.message;
            }
          }
        }
        //1.2、根据订单查询运单信息
        var in_order_list = common.arrayList();
        in_order_list.add(orderDataList[i]);
        var bsList = common.getInBsFromInOrder($, in_order_list, null)
        if (bsList.length > 0) {
          var bsNoList = common.arrayList();
          for (var j = 0; j < bsList.length; j++) {
            bsNoList.add(bsList[j].agent_shipment_no)
          }
          throw '订单['+ orderDataList[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
        }

        try {
          var resultMap = common.in_order_release_common($, orderDataList[i], response);
        } catch (e) {
          logmsg('===========e=============' + e)
        }

        //发送邮件
        var emailFlag = '0';

        var emailD = userMap.get(orderDataList[i].owner);//获取邮箱
        if(orderDataList[i].lane_type=="Outbound" && orderDataList[i].business_type=="Sales"){
          //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
          // if(common.isNullOrEmpty(emailD) && orderDataList[i].lane_type=="Outbound"){
          //   throw "Owner对应邮箱不存在!";
          // }
          emailFlag =  common.eu_order_send_email($, orderDataList[i], emailD, workMap, 'N', null, null, null, null, null);//调用发送邮件公共方法
        }else if(orderDataList[i].lane_type=="direct" && orderDataList[i].business_type=="Sales"){
          //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
          //渠道为分销、直销--hss 20250401
          if( orderDataList[i].channel=="DISTRIBUTION" || orderDataList[i].channel=="UTILITY"){
            emailFlag = common.eu_order_send_email($, orderDataList[i], emailD, workMap, 'N', null, null, null, null, null);
          }
        }
        $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", orderDataList[i].id).update();
        $.queryService.createUpdate("in_order_line").set("is_delete", null).eq("order_id", orderDataList[i].id).update();
      }
    }
  }

  // });
  //更新导入日志表类型
  var rawStr=lanyTypesSet.toString();
  var lanyTypeVolue =rawStr.substring(1, rawStr.length() - 1);;
  $.queryService.createUpdate("in_import").eq("id", importNew.id).set("lane_type", lanyTypeVolue).update();
  response.message = common.messageTransportArgs($, "message.order_import.success_message", "导入成功，共{0}条数据。", [rows.length]);
}


// 发放后的出库订单新增行
actions.in_order_released_line_import_no_interface = function ($, namespace, request, response) {
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var pageRows = request.body.aux.selectRows;//获取页面的数据
  var failCount = 0; //失败数量
  var errorMsg = ""; //错误信息，将所有错误提示归集到一条信息显示给用户
  var importNew = common.import_head($, "inOrder", request.body.aux.fileNames[0].code, request.body.aux.fileNames[0].fileName);
  var importlines = common.arrayList();// 导入记录明细list

  // 如果没有数据，抛出异常
  if (rows.size() < 0) {
      throw common.messageTransport($, "common.message.no_data", "无数据");
  }

  //20250624 gaoyang 增加整文件数据校验
  var mapForCheckPIandProductSoNo = common.hashMap();
  // var errorMsgForCheckPIandProductSoNo = '';
  rows.forEach(function (rowHead) {
    var row = rowHead.header;
    if (row.order__agent_import != "Direct to site delivery" && !common.isNullOrEmpty(row.releases_batch)) {
      //出库订单校验-同一PI同一物料只会有一个SO
      var key = row.order__customer_pi_no + '-' + row.product
      if (!mapForCheckPIandProductSoNo[key]) {
        mapForCheckPIandProductSoNo.put(key, row.so_no)
      }else {
        if (row.so_no != mapForCheckPIandProductSoNo.get(key)) {
          //出错
          // errorMsgForCheckPIandProductSoNo =
          var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "Customer PI 【" + row.order__customer_pi_no + "】Type【"+ row.product +"】TSW SO【"+ row.so_no +"】", "TSW SO 信息重复");//导入记录明细map
          importlines.add(importLineNew);
        }
      }
    }else {
      //不可以导入非分销订单
      if (row.order__agent_import == "Direct to site delivery" && row.order__channel != 'DISTRIBUTION') {
        var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "Customer PI 【" + row.order__customer_pi_no + "】Type【"+ row.product +"】TSW SO【"+ row.so_no +"】", "不可导入非分销业务的订单柜明细");//导入记录明细map
        importlines.add(importLineNew);
      }
    }
  })

  if (importlines.length > 0) {
    // 批量插入导入记录明细表数据
    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.batchInsert("in_import_line", importlines);
    }, 3000);

    response.code = 'refresh';
    response.message = common.messageTransportArgs($, "message.order_import.check_message2", "导入失败，重复SO。详细校验信息请进入“导入记录查询”页面中查看。");
    response.messageType = 'error';
    return;
  }

  // 先全部进行数据校验
  rows.forEach(function (rowHead) {
      var row = rowHead.header;
      var lineErrorMsg = common.order_import_check($, row);
      // 如果有错误提示则错误行数+1，并将错误提示显示
      if (lineErrorMsg && lineErrorMsg != "") {
          failCount++;
          errorMsg += "第" + row._row_num + 1 + "行 " + lineErrorMsg;
      }
      var importLineNew = common.import_line($, importNew.id, row._row_num + 1, "CHANNEL【" + row.order__channel + "】DATE【" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "】AGENT【" + row.order__agent_import + "】CUSTOMER【" + row.order__customer_name + "】Inter-Company PO【" + row.inter_company_po + "】Release Batch【" + row.releases_batch + "】Batch【" + row.lot_no + "】Customer PI 【" + row.order__customer_pi_no + "】", lineErrorMsg);//导入记录明细map
      importlines.add(importLineNew);
  });

  // 批量插入导入记录明细表数据
  $.doInNewTransactionWithoutResult(function (status) {
      $.queryService.batchInsert("in_import_line", importlines);
  }, 3000);

  // 如果有失败的数据，返回错误信息
  if (failCount > 0) {
      response.code = 'refresh';
      response.message = common.messageTransportArgs($, "message.order_import.check_message", "导入失败，共{0}条数据，其中{1}条校验失败。详细校验信息请进入“导入记录查询”页面中查看。", [rows.length, failCount]);
      response.messageType = 'error';
      return;
  }
 var lanyTypesSet = new java.util.HashSet();//去重参数
 //对数据分组
 var key1List = common.arrayList();
 var newSequenceDataMap = common.hashMap();
 rows.forEach(function (rowHead) {
   var row = rowHead.header;
   var key1 = row.order__channel + '-' + row.order__agent_import + '-' + row.order__customer_name + '-' + row.order__customer_pi_real + '-' + row.order__lane_type + '-' + row.order__release_count;
   logmsg("==========key1====11111======" + key1)
   if (!newSequenceDataMap[key1]) {
     key1List.add(key1);
     var listSeq = common.arrayList();
     listSeq.add(row);
     newSequenceDataMap.put(key1, listSeq)
   }else {
     newSequenceDataMap.get(key1).add(row);
   }
 })

 var newSequenceDataList = common.arrayList();
 for (var ii = 0; ii < key1List.length; ii++) {
   newSequenceDataList.add(newSequenceDataMap.get(key1List[ii]));
 }
  // 遍历每一行数据
  // rows.forEach(function (rowHead) {
  var orderDataIdSet = new java.util.HashSet();
  for (var jj = newSequenceDataList.length - 1; jj >= 0 ; jj--) {
    var newSequenceLineDataList = newSequenceDataList[jj]
    for (var kk = 0; kk < newSequenceLineDataList.length; kk++) {
      var row = newSequenceLineDataList[kk];
      logmsg("==========row.order__customer_pi_real==========" + row.order__customer_pi_real)
      // var row = rowHead.header;
      var rowNew = common.hashMap();
      var lanyType="";
      if(row.order__lane_type=="Outbound"){
          lanyType="出仓";
      }else if(row.order__lane_type=="Inbound"){
          lanyType="入仓";
      }else if(row.order__lane_type=="direct"){
          lanyType="港口直发客户";
      }
      lanyTypesSet.add(lanyType);
      // 判断是否已经有订单，如果没有订单，则先新增订单。再新增明细数据。
      var orderRows;
      if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
        // 出库订单
        // 1.1、判断唯一订单头的字段为：[Channel][Agent][Customer][Customer PI][Number of Releases]
        // 1.2、判断唯一订单行的字段为：[Inter-Company PO][Release Batch][Batch][Customer][Date]
        // 限制仅合并新建出库订单
        orderRows = $.queryService.select("in_order").eq("channel", row.order__channel).eq("agent_import", row.order__agent_import).eq("customer_name", row.order__customer_name).eq("customer_pi_real", row.order__customer_pi_real).eq("lane_type", row.order__lane_type).eq("release_count", row.order__release_count).findAll(); //
        // 如果没有订单，新增订单
        if (orderRows.size() == 0) {
          throw '根据信息未找到对应订单，无法新增柜明细'
        } else if (orderRows.size() > 1) {
          // 如果有多个订单，抛出异常
            throw common.messageTransport($, "message.order_import.check_order_repeat", "系统已经存在多个订单。");
        }else {
          // 如果有一个订单，若订单为新增状态，则更新
          rowNew = orderRows[0];
          orderDataIdSet.add(rowNew.id);
          if ((rowNew.status || "New") == "New") {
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
            rowNew.discharge_port_id = rowNew.discharge_port_id || row.order__discharge_port_id;
            rowNew.discharge_port_name = rowNew.discharge_port_name || row.order__discharge_port_name;
            rowNew.discharge_port_code = rowNew.discharge_port_code || row.order__discharge_port_code;
            rowNew.customer_name = row.order__customer_name;
            //新增导入关联
            rowNew.import_log_id = importNew.id;//导入ID
            rowNew.import_log_no = importNew.import_no;//导入编码
            // rowNew.agent_sys_status = "New";
            // rowNew.bu = "EUMU";
            // orderRow.channel = row.order__channel;
            // orderRow.request_release_date = row.order__request_release_date;
            // orderRow.agent_import = row.order__agent_import;
            // orderRow.agent_id = row.order__agent_id;
            // orderRow.agent_name = row.order__agent_name;
            // orderRow.customer_id = row.order__customer_id;
            $.queryService.update("in_order", rowNew);// 更新整行数据
          }else {
            rowNew.import_log_id = importNew.id;//导入ID
            rowNew.import_log_no = importNew.import_no;//导入编码
            $.queryService.update("in_order", rowNew, "import_log_id", "import_log_no");// 更新整行数据
          }
        }

        var rowLineNew = common.hashMap();
        var orderLineRows = common.arrayList();
        if (row.order__lane_type == "Outbound" || (row.order__lane_type == "direct" && row.order__channel == "DISTRIBUTION")) {
            // 根据lot_no，customer_pi_no，inter_company_po判断明细是否已经导入，如果已导入，不允许再次导入
            orderLineRows = $.queryService.select("in_order_line").eq("order_id", rowNew.id).eq("lot_no", row.lot_no).eq("releases_batch", row.releases_batch).eq("inter_company_po", row.inter_company_po).and(" to_char(request_release_date+1/3,'yyyy-mm-dd')='" + common.dateFormart(row.request_release_date, "yyyy-mm-dd") + "' ").findAll();
        } else {
          throw '不可导入非分销业务的订单柜明细'
        }
        if (orderLineRows.size() > 0) {//更新数据
            throw '柜明细['+ row.lot_no +']已存在订单['+ rowNew.order_no +']，不可重复导入'
        } else {
            rowLineNew.order_id = rowNew.id;
            rowLineNew.order_no = rowNew.order_no;
            rowLineNew.last_update_date = $.now();
            rowLineNew.releases_batch = row.releases_batch;
            rowLineNew.request_release_date = row.request_release_date;
            rowLineNew.lot_no = row.lot_no;
            rowLineNew.terminal_so = row.terminal_so;
            rowLineNew.terminal_po = row.terminal_po;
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
            rowLineNew.booking_no = row.booking_no;
            rowLineNew.ship_line = row.ship_line;
            rowLineNew.ship_name = row.ship_name;
            rowLineNew.voyage_number = row.voyage_number;
            rowLineNew.container_no = row.container_no;
            rowLineNew.seal_no = row.seal_no;
            rowLineNew.original_eta = row.original_eta;
            rowLineNew.latest_eta = row.latest_eta;
            rowLineNew.source_port_etd = row.source_port_etd;
            rowLineNew.source_port_atd = row.source_port_atd;
            rowLineNew.cn_source_port_id = row.cn_source_port_id;
            rowLineNew.cn_source_port_name = row.cn_source_port_name;
            rowLineNew.cn_source_port_code = row.cn_source_port_code;
            rowLineNew.customer_pi_no = row.order__customer_pi_no;
            rowLineNew.customer_name = row.order__customer_name;
            rowLineNew.comments = row.comments;
            rowLineNew.dr_id = row.dr_id;
            if (rowNew.agent_sys_status == "Synchronized" || rowNew.agent_sys_status == "SyncFailed" || rowNew.agent_sys_status == "NoNeedSync") {
              rowLineNew.is_delete = '2';//新增
            }
            $.queryService.insert("in_order_line", rowLineNew);
        }
        common.update_order_total($, rowNew);
      } else {
        //仅可导入出库订单
        throw '不可导入非分销业务的订单柜明细'
      }
    }
  }

  var orderDataIdList = common.arrayList();
  orderDataIdSet.forEach(function (orderDataId) {
    orderDataIdList.add(orderDataId)
  })
  if (orderDataIdList.length > 0) {
    var orderDataList = $.queryService.select("in_order").in("id", orderDataIdList).findAll();

    for (var i = 0; i < orderDataList.length; i++) {
      if (orderDataList[i].agent_sys_status == "Synchronized" || orderDataList[i].agent_sys_status == "SyncFailed" || orderDataList[i].agent_sys_status == "NoNeedSync") {
        //本订单有新增，则根据订单查询运单信息
        var in_order_list = common.arrayList();
        in_order_list.add(orderDataList[i]);
        var bsList = common.getInBsFromInOrder($, in_order_list, null)
        if (bsList.length > 0) {
          var bsNoList = common.arrayList();
          for (var j = 0; j < bsList.length; j++) {
            bsNoList.add(bsList[j].agent_shipment_no)
          }
          throw '订单['+ orderDataList[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
        }
      }
    }
  }

  // });
  //更新导入日志表类型
  var rawStr=lanyTypesSet.toString();
  var lanyTypeVolue =rawStr.substring(1, rawStr.length() - 1);;
  $.queryService.createUpdate("in_import").eq("id", importNew.id).set("lane_type", lanyTypeVolue).update();
  response.message = common.messageTransportArgs($, "message.order_import.success_message", "导入成功，共{0}条数据。", [rows.length]);
}

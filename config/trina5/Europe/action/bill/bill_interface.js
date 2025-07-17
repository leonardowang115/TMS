function logmsg(msg) {
    common.getLogger("**********bill_interface.js**********").info(msg);
}

// 接口接收运单事件更新-adapter
actions.in_bill_save_action = function ($, namespace, request, response) {
  logmsg("===============in_bill_save_action=========start========")
  var url = "/interface/adapter/in_bill_save"; //请求地址，com后面部分
  var sys_cfg = common.interface_sign_check($, request, url, "in_bill_save");
  var data_source = sys_cfg.code;

  var actionData = request.body;
  var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
  response.code == "200";
  var message = "";
  bodys.forEach(function (row) {
    var dataCreateMap = common.createBillMap($, row);
    var billHeadMap = dataCreateMap.head;
    var billLineList = dataCreateMap.line;
    var billCheckList = $.queryService.select("eu_bill").eq("bill_type", billHeadMap.bill_type).eq("bill_no", billHeadMap.bill_no).eq("agent_id", billHeadMap.agent_id).findAll();
    if (billHeadMap.is_delete == '1') {
      //一、删除
      if (billCheckList.length <= 0) {
        throw '根据账单号['+ billHeadMap.bill_no +']未查询到有效账单数据，无法删除'
      }else if (billCheckList.length > 1) {
        throw '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法删除，请联系管理员处理'
      }else {
        $.queryService.delete("eu_bill").eq("id", billCheckList[0].id).execute();
        $.queryService.delete("eu_bill_line").eq("bill_id", billCheckList[0].id).execute();
      }
    }else if (billHeadMap.is_delete == '0') {
      //二、新增或更新
      if (billCheckList.length <= 0) {
        //1、无数据则新增
        $.queryService.insert("eu_bill", billHeadMap);
        for (var i = 0; i < billLineList.length; i++) {
          billLineList[i].bill_id = billHeadMap.id;
          billLineList[i].bill_no = billHeadMap.bill_no;
        }
        $.queryService.batchInsert("eu_bill_line", billLineList);
      }else if (billCheckList.length > 1) {
        //2、有多条数据，则报错
        throw '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法更新，请联系管理员处理'
      }else {
        //3、有一条数据，则更新
        var updateMap = billCheckList[0];
        for (var key in billHeadMap) {
          updateMap.put(key, billHeadMap.get(key))
        }
        $.queryService.update("eu_bill", updateMap);
        for (var i = 0; i < billLineList.length; i++) {
          billLineList[i].bill_id = updateMap.id;
          billLineList[i].bill_no = updateMap.bill_no;
        }
        $.queryService.delete("eu_bill_line").eq("bill_id", updateMap.id).execute();
        $.queryService.batchInsert("eu_bill_line", billLineList);
      }
    }else {
      response.code = "data";
      var data = common.hashMap();
      data.code = "400";
      data.success = false;
      data.put("message", "错误的删除标识");
      response.setData(data);
    }
  });
  if (response.code == "200") {
    response.message = "接口处理数据成功";
  }else {
    response.code = "data";
    var data = common.hashMap();
    data.code = "200";
    data.success = true;
    data.put("message", "请求成功");
    response.setData(data);
  }
  logmsg("===============in_bill_save_action==========end=========")
}

common.createBillMap = function($, row) {
  var returnMap = common.hashMap();
  var billHeadMap = common.hashMap();
  var billLineList = common.arrayList();
  //1、头信息处理
  billHeadMap.put("is_delete", row.isDelete);
  if (row.billType != 'Inbound' && row.billType != 'direct' && row.billType != 'Outbound' && row.billType != 'Storage') {
    throw '账单类型错误['+ row.billType +']';
  }
  billHeadMap.put("bill_type", row.billType);
  billHeadMap.put("bill_no", row.billNo);
  billHeadMap.put("order_no", row.orderNo);
  billHeadMap.put("data_source", row.agentName);

  var agent_name = row.agentName
  if (row.agentName == "HIH") {
    agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
  }else if (row.agentName == "VMR") {
    agent_name = "Van Moer";
  }else if (row.agentName == "OOCL") {
    agent_name = "OOCL Lo";
  }

  var agent = common.get_agent_by_name($, agent_name);
  if (agent.sucess) {
    billHeadMap.put("agent_id", agent.agent_id);
    billHeadMap.put("agent_name", agent.agent_name);
  }else {
    throw '未查询到有效的承运商信息['+ row.agent_name +']'
  }

  billHeadMap.put("bl_no", row.blNo);
  billHeadMap.put("booking_no", row.bookingNo);
  billHeadMap.put("container_no", row.containerNo);
  billHeadMap.put("batch_no", row.batchNo);

  //2、明细信息处理
  //2.1、获取费用明细基础数据
  var euCostTypeList = $.queryService.select("eu_cost_type").findAll();
  if (euCostTypeList.length <= 0) {
    throw 'TMS未维护费用项基础数据，请先联系管理员处理'
  }
  var euCostTypeMap = common.hashMap();
  for (var i = 0; i < euCostTypeList.length; i++) {
    euCostTypeMap.put(euCostTypeList[i].rate_item, euCostTypeList[i]);
  }
  //2.2、循环处理费用明细
  var lineData = row.line;
  if (!common.isNullOrEmpty(lineData)) {
    throw '未检查到有效的费用明细信息'
  }
  lineData.forEach(function (line) {
    var billLineMap = common.hashMap();
    var rate_item = line.rate_item;//费用项
    var cost = line.cost;//金额
    var currency = line.currency;//币种
    var description = line.description;//备注
    var exchange_rate = line.exchange_rate;//汇率
    var files = line.files;//附件

    if (!euCostTypeMap.get(rate_item)) {
      throw '费用项错误['+ rate_item +']'
    }
    billLineMap.put("rate_item", rate_item);//费用项
    billLineMap.put("cost", cost);//金额
    billLineMap.put("currency", currency);//币种
    billLineMap.put("description", description);//备注
    billLineMap.put("exchange_rate", exchange_rate);//汇率
    billLineMap.put("files", files);//附件
    billLineList.add(billLineMap);

    //2.3、处理账单头信息汇总
    billHeadMap.put(euCostTypeMap.get(rate_item).field_name, common.isNullOrEmpty(cost)? 0 : cost);
  })
  // billHeadMap.put("cc", common.isNullOrEmpty(row.cc)? 0 : row.cc);
  // billHeadMap.put("bl_port_fee", common.isNullOrEmpty(row.blPortFee)? 0 : row.blPortFee);
  // billHeadMap.put("container_port_fee", common.isNullOrEmpty(row.containerPortFee)? 0 : row.containerPortFee);
  // billHeadMap.put("container_port_direct_fee", common.isNullOrEmpty(row.containerPortDirectFee)? 0 : row.containerPortDirectFee);
  // billHeadMap.put("container_crossdock_inbound", common.isNullOrEmpty(row.containerCrossdockInbound)? 0 : row.containerCrossdockInbound);
  // billHeadMap.put("truck_crossdock_direct_fee", common.isNullOrEmpty(row.truckCrossdockDirectFee)? 0 : row.truckCrossdockDirectFee);
  // billHeadMap.put("container_yard_inbound", common.isNullOrEmpty(row.containerYardInbound)? 0 : row.containerYardInbound);
  // billHeadMap.put("container_yard_handling", common.isNullOrEmpty(row.containerYardHandling)? 0 : row.containerYardHandling);
  // billHeadMap.put("container_yard_storage", common.isNullOrEmpty(row.containerYardStorage)? 0 : row.containerYardStorage);
  // billHeadMap.put("container_yard_outbound", common.isNullOrEmpty(row.containerYardOutbound)? 0 : row.containerYardOutbound);
  // billHeadMap.put("container_whs_inbound", common.isNullOrEmpty(row.containerWhsInbound)? 0 : row.containerWhsInbound);
  // billHeadMap.put("container_whs_handling", common.isNullOrEmpty(row.containerWhsHandling)? 0 : row.containerWhsHandling);
  // billHeadMap.put("pallet_whs_storage", common.isNullOrEmpty(row.palletWhsStorage)? 0 : row.palletWhsStorage);
  // billHeadMap.put("truck_whs_outbound", common.isNullOrEmpty(row.truckWhsOutbound)? 0 : row.truckWhsOutbound);
  // billHeadMap.put("financial_service_fee", common.isNullOrEmpty(row.financialServiceFee)? 0 : row.financialServiceFee);
  // billHeadMap.put("others", common.isNullOrEmpty(row.others)? 0 : row.others);
  // billHeadMap.put("others_description", row.othersDescription);
  // billHeadMap.put("total_cost", common.isNullOrEmpty(row.totalCost)? 0 : row.totalCost);
  // billHeadMap.put("thc", common.isNullOrEmpty(row.thc)? 0 : row.thc);
  // billHeadMap.put("isps", common.isNullOrEmpty(row.isps)? 0 : row.isps);
  // billHeadMap.put("scan_or_gas_measuring", common.isNullOrEmpty(row.scanOrGasMeasuring)? 0 : row.scanOrGasMeasuring);
  // billHeadMap.put("physical_check", common.isNullOrEmpty(row.physicalCheck)? 0 : row.physicalCheck);
  // billHeadMap.put("administration", common.isNullOrEmpty(row.administration)? 0 : row.administration);
  // billHeadMap.put("air_port_handling", common.isNullOrEmpty(row.airPortHandling)? 0 : row.airPortHandling);
  // billHeadMap.put("transit", common.isNullOrEmpty(row.transit)? 0 : row.transit);
  // billHeadMap.put("euromax_fee", common.isNullOrEmpty(row.euromaxFee)? 0 : row.euromaxFee);
  // billHeadMap.put("haulage", common.isNullOrEmpty(row.haulage)? 0 : row.haulage);
  // billHeadMap.put("demurrage", common.isNullOrEmpty(row.demurrage)? 0 : row.demurrage);
  // billHeadMap.put("detention", common.isNullOrEmpty(row.detention)? 0 : row.detention);
  // billHeadMap.put("port_storage", common.isNullOrEmpty(row.portStorage)? 0 : row.portStorage);
  // billHeadMap.put("cargo_value_eur", common.isNullOrEmpty(row.cargoValueEur)? 0 : row.cargoValueEur);
  // billHeadMap.put("ftl_unit_trucking_rate", common.isNullOrEmpty(row.ftlUnitTruckingRate)? 0 : row.ftlUnitTruckingRate);
  // billHeadMap.put("ftl_total_trucking_rate", common.isNullOrEmpty(row.ftlTotalTruckingRate)? 0 : row.ftlTotalTruckingRate);
  // billHeadMap.put("ltl_trucking_rate", common.isNullOrEmpty(row.ltlTruckingRate)? 0 : row.ltlTruckingRate);
  // billHeadMap.put("total_trucking", common.isNullOrEmpty(row.totalTrucking)? 0 : row.totalTrucking);
  // billHeadMap.put("t1_cc", common.isNullOrEmpty(row.t1Cc)? 0 : row.t1Cc);
  // billHeadMap.put("extra_loading_address", common.isNullOrEmpty(row.extraLoadingAddress)? 0 : row.extraLoadingAddress);
  // billHeadMap.put("different_delivery_address", common.isNullOrEmpty(row.differentDeliveryAddress)? 0 : row.differentDeliveryAddress);
  // billHeadMap.put("tail_lift", common.isNullOrEmpty(row.tailLift)? 0 : row.tailLift);
  // billHeadMap.put("waiting_hour", common.isNullOrEmpty(row.waitingHour)? 0 : row.waitingHour);
  // billHeadMap.put("dead_freight", common.isNullOrEmpty(row.deadFreight)? 0 : row.deadFreight);
  // billHeadMap.put("administration", common.isNullOrEmpty(row.administration)? 0 : row.administration);
  // billHeadMap.put("storage", common.isNullOrEmpty(row.storage)? 0 : row.storage);
  // billHeadMap.put("packing", common.isNullOrEmpty(row.packing)? 0 : row.packing);
  // billHeadMap.put("courier", common.isNullOrEmpty(row.courier)? 0 : row.courier);
  // billHeadMap.put("insurance", common.isNullOrEmpty(row.insurance)? 0 : row.insurance);
  // billHeadMap.put("xb_insurance_by_formular", common.isNullOrEmpty(row.xbInsuranceByFormular)? 0 : row.xbInsuranceByFormular);
  // billHeadMap.put("line_doc_fee", common.isNullOrEmpty(row.lineDocFee)? 0 : row.lineDocFee);
  // billHeadMap.put("whs_handling", common.isNullOrEmpty(row.whsHandling)? 0 : row.whsHandling);
  // billHeadMap.put("cost_per_watt", common.isNullOrEmpty(row.costPerWatt)? 0 : row.costPerWatt);
  // billHeadMap.put("others_charge", common.isNullOrEmpty(row.othersCharge)? 0 : row.othersCharge);
  // billHeadMap.put("other_charge1", common.isNullOrEmpty(row.otherCharge1)? 0 : row.otherCharge1);
  // billHeadMap.put("other_charge2", common.isNullOrEmpty(row.otherCharge2)? 0 : row.otherCharge2);

  returnMap.put("head", billHeadMap);
  returnMap.put("line", billLineList);
  return returnMap;
}

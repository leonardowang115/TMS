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
    var dataCreateMap = createBillMap($, row);
    var billHeadMap = dataCreateMap.head;
    var billLineList = dataCreateMap.line;
    var billCheckList = $.queryService.select("eu_bill").eq("bill_type", billHeadMap.bill_type).eq("bill_no", billHeadMap.bill_no).eq("agent_id", billHeadMap.agent_id).findAll();
    if (billHeadMap.is_delete == '1') {
      //一、删除
      if (billCheckList.length < = 0) {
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
      }else if (billCheckList.length > 1) {
        //2、有多条数据，则报错
        throw '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法更新，请联系管理员处理'
      }else {
        //3、有一条数据，则更新
        var updateMap = billCheckList[0];
        for (var key in billHeadMap) {
          updateMap.put(key, billHeadMap.get(key))
        }
        $.queryService.update("eu_bill", billHeadMap);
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
  billHeadMap.put("is_delete", row.isDelete);
  if (row.billType != 'Inbound' && row.billType != 'direct' && row.billType != 'Outbound') {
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
  billHeadMap.put("cc", row.cc);
  billHeadMap.put("bl_port_fee", row.blPortFee);
  billHeadMap.put("container_port_fee", row.containerPortFee);
  billHeadMap.put("container_port_direct_fee", row.containerPortDirectFee);
  billHeadMap.put("container_crossdock_inbound", row.containerCrossdockInbound);
  billHeadMap.put("truck_crossdock_direct_fee", row.truckCrossdockDirectFee);
  billHeadMap.put("container_yard_inbound", row.containerYardInbound);
  billHeadMap.put("container_yard_handling", row.containerYardHandling);
  billHeadMap.put("container_yard_storage", row.containerYardStorage);
  billHeadMap.put("container_yard_outbound", row.containerYardOutbound);
  billHeadMap.put("container_whs_inbound", row.containerWhsInbound);
  billHeadMap.put("container_whs_handling", row.containerWhsHandling);
  billHeadMap.put("pallet_whs_storage", row.palletWhsStorage);
  billHeadMap.put("truck_whs_outbound", row.truckWhsOutbound);
  billHeadMap.put("financial_service_fee", row.financialServiceFee);
  billHeadMap.put("others", row.others);
  billHeadMap.put("Others Description", row.othersDescription);
  billHeadMap.put("total_cost", row.totalCost);
  billHeadMap.put("thc", row.thc);
  billHeadMap.put("isps", row.isps);
  billHeadMap.put("scan_or_gas_measuring", row.scanOrGasMeasuring);
  billHeadMap.put("physical_check", row.physicalCheck);
  billHeadMap.put("administration", row.administration);
  billHeadMap.put("air_port_handling", row.airPortHandling);
  billHeadMap.put("transit", row.transit);
  billHeadMap.put("euromax_fee", row.euromaxFee);
  billHeadMap.put("haulage", row.haulage);
  billHeadMap.put("demurrage", row.demurrage);
  billHeadMap.put("detention", row.detention);
  billHeadMap.put("port_storage", row.portStorage);
  billHeadMap.put("cargo_value_eur", row.cargoValueEur);
  billHeadMap.put("ftl_unit_trucking_rate", row.ftlUnitTruckingRate);
  billHeadMap.put("ftl_total_trucking_rate", row.ftlTotalTruckingRate);
  billHeadMap.put("ltl_trucking_rate", row.ltlTruckingRate);
  billHeadMap.put("total_trucking", row.totalTrucking);
  billHeadMap.put("t1_cc", row.t1Cc);
  billHeadMap.put("extra_loading_address", row.extraLoadingAddress);
  billHeadMap.put("different_delivery_address", row.differentDeliveryAddress);
  billHeadMap.put("tail_lift", row.tailLift);
  billHeadMap.put("waiting_hour", row.waitingHour);
  billHeadMap.put("dead_freight", row.deadFreight);
  billHeadMap.put("administration", row.administration);
  billHeadMap.put("storage", row.storage);
  billHeadMap.put("packing", row.packing);
  billHeadMap.put("courier", row.courier);
  billHeadMap.put("insurance", row.insurance);
  billHeadMap.put("xb_insurance_by_formular", row.xbInsuranceByFormular);
  billHeadMap.put("line_doc_fee", row.lineDocFee);
  billHeadMap.put("whs_handling", row.whsHandling);
  billHeadMap.put("cost_per_watt", row.costPerWatt);
  billHeadMap.put("others_charge", row.othersCharge);
  billHeadMap.put("other_charge1", row.otherCharge1);
  billHeadMap.put("other_charge2", row.otherCharge2);

  returnMap.put("head", billHeadMap);
  returnMap.put("line", billLineList);
  return returnMap;
}

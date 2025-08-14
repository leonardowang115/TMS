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

  //零、获取初始配置数据：
  var checkMap = common.hashMap();
  //1、账单类型枚举
  var billTypeChoiceList = $.queryService.select("choice").eq("category", bill_type_eumu).findAll();
  var billTypeChoiceMap = common.hashMap();
  for (var i = 0; i < billTypeChoiceList.length; i++) {
    if (!common.isNullOrEmpty(billTypeChoiceList[i].value) && !common.isNullOrEmpty(billTypeChoiceList[i].label)) {
      billTypeChoiceMap.put(billTypeChoiceList[i].value, billTypeChoiceList[i].label);
    }
  }
  checkMap.put("billTypeChoice", billTypeChoiceMap);
  //2、结算公司
  var acSetList = $.queryService.select("md_clearing_company").findAll();
  var acSetMap = common.hashMap();
  for (var i = 0; i < acSetList.length; i++) {
    if (!common.isNullOrEmpty(acSetList[i].code)) {
      var map = common.hashMap();
      map.put("code", acSetList[i].code)
      map.put("name", acSetList[i].name)
      map.put("erp_id", acSetList[i].erp_id)
      acSetMap.put(acSetList[i].code, map);
    }
  }
  checkMap.put("acSet", acSetMap);
  //3、获取费用明细基础数据
  var euCostTypeList = $.queryService.select("eu_cost_type").findAll();
  if (euCostTypeList.length <= 0) {
    var responseErrorMessage = 'TMS未维护费用项基础数据，请先联系管理员处理';
    response.code = "data";
    var data = common.hashMap();
    data.code = "400";
    data.success = false;
    data.put("message", responseErrorMessage);
    response.setData(data);
  }
  var euCostTypeMap = common.hashMap();
  for (var i = 0; i < euCostTypeList.length; i++) {
    var euCostTypeListAgentName = 'null'
    if (!common.isNullOrEmpty(euCostTypeList[i].agent_name)) {
      euCostTypeListAgentName = euCostTypeList[i].agent_name;
    }


    var map = common.hashMap();
    if (euCostTypeMap[euCostTypeListAgentName]) {
      map = euCostTypeMap.get(euCostTypeListAgentName);
    }
    map.put(euCostTypeList[i].rate_item, euCostTypeList[i]);
    euCostTypeMap.put(euCostTypeListAgentName, map);
  }
  checkMap.put("euCostTypeMap", euCostTypeMap);
  bodys.forEach(function (row) {
    var dataCreateMap = common.createBillMap($, row, checkMap);
    if (dataCreateMap.failFlag == 'F') {
      response.code = "data";
      var data = common.hashMap();
      data.code = "400";
      data.success = false;
      data.put("message", dataCreateMap.failMessage);
      response.setData(data);
    }
    var billHeadMap = dataCreateMap.head;
    var billLineList = dataCreateMap.line;
    var billCheckList = $.queryService.select("eu_bill").eq("bill_no", billHeadMap.bill_no).eq("agent_id", billHeadMap.agent_id).findAll();
    var billPeriodCheckList = $.queryService.select("eu_bill_period").eq("bill_type", billHeadMap.bill_type).eq("bill_period", billHeadMap.bill_period).eq("agent_id", billHeadMap.agent_id).findAll();
    if (billHeadMap.is_delete == '1') {
      //一、删除
      if (billCheckList.length <= 0) {
        var responseErrorMessage = '根据账单号['+ billHeadMap.bill_no +']未查询到有效账单数据，无法删除';
        response.code = "data";
        var data = common.hashMap();
        data.code = "400";
        data.success = false;
        data.put("message", responseErrorMessage);
        response.setData(data);
      }else if (billCheckList.length > 1) {
        var responseErrorMessage = '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法删除，请联系管理员处理';
        response.code = "data";
        var data = common.hashMap();
        data.code = "400";
        data.success = false;
        data.put("message", responseErrorMessage);
        response.setData(data);
      }else {
        $.queryService.delete("eu_bill").eq("id", billCheckList[0].id).execute();
        $.queryService.delete("eu_bill_line").eq("bill_id", billCheckList[0].id).execute();
      }
    }else if (billHeadMap.is_delete == '0') {
      //二、新增或更新
      var billPeriodInsertMap = common.hashMap();
      if (billPeriodCheckList.length <= 0) {
        billPeriodInsertMap.put("bill_period", billHeadMap.bill_period);
        billPeriodInsertMap.put("bill_type", billHeadMap.bill_type);
        billPeriodInsertMap.put("data_source", billHeadMap.data_source);
        billPeriodInsertMap.put("agent_id", billHeadMap.agent_id);
        billPeriodInsertMap.put("agent_name", billHeadMap.agent_name);
        $.queryService.insert("eu_bill_period", billPeriodInsertMap);
      }else if (billPeriodCheckList.length > 1) {
        var responseErrorMessage = '出错，根据账期['+ billHeadMap.bill_period +']和账单类型['+ billHeadMap.bill_type +']查询到多条有效账期数据，请联系管理员处理';
        response.code = "data";
        var data = common.hashMap();
        data.code = "400";
        data.success = false;
        data.put("message", responseErrorMessage);
        response.setData(data);
      }else {
        billPeriodInsertMap = billPeriodCheckList[0]
      }
      billHeadMap.period_id = billPeriodInsertMap.id;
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
        var responseErrorMessage = '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法更新，请联系管理员处理';
        response.code = "data";
        var data = common.hashMap();
        data.code = "400";
        data.success = false;
        data.put("message", responseErrorMessage);
        response.setData(data);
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

common.createBillMap = function($, row, checkMap) {
  var returnMap = common.hashMap();
  var billHeadMap = common.hashMap();
  var billLineList = common.arrayList();
  var billDeleteLineList = common.arrayList();
  //1、头信息处理
  //1.1、必填及基础数据校验、数据处理
  var returnCheckDataMap = checkEuBillHeadData($, row, checkMap)
  if (returnCheckDataMap.failFlag == 'F') {
    returnMap.put("failFlag", "F");
    returnMap.put("failMessage", returnCheckDataMap.failMessage);
    return returnMap;
  }
  //1.2、数据处理
  billHeadMap.put("is_delete", row.isDelete);//更新标识
  billHeadMap.put("bill_type", row.billType);//账单类型
  billHeadMap.put("bill_period", row.billPeriod);//账期
  billHeadMap.put("bill_no", row.billNo);//账单号
  billHeadMap.put("order_no", row.orderNo);//订单号
  billHeadMap.put("data_source", row.agentName);//数据来源
  var agent = common.get_agent_by_name($, row.agent_name);
  if (agent.sucess) {
    billHeadMap.put("agent_id", agent.agent_id);//货代ID
    billHeadMap.put("agent_name", agent.agent_name);//货代简称
  }else {
    var failMessage = '账单['+ row.billNo +']未查询到有效的承运商信息['+ row.agentName +']';
    returnMap.put("failFlag", "F");
    returnMap.put("failMessage", failMessage);
    return returnMap;
  }

  billHeadMap.put("clearing_company", row.acSet);//账套
  billHeadMap.put("clearing_company_erpid", row.acSetErpId);//账套
  billHeadMap.put("clearing_company_name", row.acSetName);//账套
  billHeadMap.put("bl_no", row.blNo);//提单号
  billHeadMap.put("booking_no", row.bookingNo);//订舱号
  billHeadMap.put("container_no", row.containerNo);//集装箱号
  billHeadMap.put("batch_no", row.batchNo);//柜号
  billHeadMap.put("shippingLine", row.shippingLine);//船司
  billHeadMap.put("channel", row.channel);//渠道
  billHeadMap.put("type", row.type);//详细产品型号
  billHeadMap.put("power", row.power);//功率
  billHeadMap.put("pallets", row.pallets);//托盘数
  billHeadMap.put("pcs", row.pcs);//件数
  billHeadMap.put("ttl_wp", row.ttlWp);//总瓦数
  billHeadMap.put("warehouse", row.warehouse);//仓库
  billHeadMap.put("ata", row.ata);//实际到达时间
  billHeadMap.put("date_in_whs", row.dateInWhs);//入库日期
  billHeadMap.put("date_out_whs", row.dateOutWhs);//出库日期
  billHeadMap.put("storage_from", row.storageFrom);//仓储计费起始日期
  billHeadMap.put("storage_to", row.storageTo);//仓储计费结束日期
  billHeadMap.put("erp_per_pal", row.storageCostEURPerPal);//每托盘仓储费率(欧元)
  billHeadMap.put("storage_weeks", row.storageWeeks);//仓储周数
  billHeadMap.put("volume", row.volume);//体积
  billHeadMap.put("consignee", row.consignee);//收货人
  billHeadMap.put("inco_terms", row.incoTerms);//贸易条款
  billHeadMap.put("country", row.country);//国家
  billHeadMap.put("zip_code_delivery", row.zipCodeDelivery);//货物送达地的邮政编码
  billHeadMap.put("exchange_rate", row.exchangeRate);//汇率
  billHeadMap.put("files", row.headFiles);//文件


  //2、明细信息处理
  //2.1、获取费用明细基础数据
  var euCostTypeMap = checkMap.euCostTypeMap;
  //2.2、循环处理费用明细
  var lineData = row.line;
  if (common.isNullOrEmpty(lineData) || lineData.length <= 0) {
    var failMessage = '账单['+ row.billNo +']未检查到有效的费用明细信息'
    returnMap.put("failFlag", "F");
    returnMap.put("failMessage", failMessage);
    return returnMap;
  }
  var rateItemCheckRepeat = common.hashMap();//检查是否有重复
  lineData.forEach(function (line) {
    var billLineMap = common.hashMap();
    var isLineDelete = line.isLineDelete;//删除标识
    var rate_item = line.rateItem;//费用项
    var cost = line.cost;//金额
    var currency = line.currency;//币种
    var description = line.description;//备注
    var exchange_rate = line.exchangeRate;//汇率
    var files = line.lineFiles;//附件

    var billHeadMapAgentName = billHeadMap.agent_name;
    var euCostTypeMapCheck1 = euCostTypeMap.get(billHeadMapAgentName);
    var euCostTypeMapCheck2 = euCostTypeMap.get('null');
    var euCostTypeMapCheckFlag = true;
    var billHeadMapFieldName = '';
    if (euCostTypeMapCheck1[rate_item]) {
      euCostTypeMapCheckFlag = false;
      billHeadMapFieldName = euCostTypeMapCheck1[rate_item]
    }
    if (euCostTypeMapCheckFlag && euCostTypeMapCheck2[rate_item]) {
      euCostTypeMapCheckFlag = false;
      billHeadMapFieldName = euCostTypeMapCheck2[rate_item]
    }
    if (!euCostTypeMapCheckFlag) {
      var failMessage = '账单['+ row.billNo +']的费用项['+ rate_item +']填写错误';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    if (!rateItemCheckRepeat[rate_item]) {
      rateItemCheckRepeat.put(rate_item, 1)
    }else {
      var failMessage = '账单['+ row.billNo +']的费用项['+ rate_item +']重复';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    billLineMap.put("rate_item", rate_item);//费用项
    billLineMap.put("cost", cost);//金额
    billLineMap.put("currency", currency);//币种
    billLineMap.put("description", description);//备注
    billLineMap.put("exchange_rate", exchange_rate);//汇率
    billLineMap.put("files", files);//附件

    if (common.isNullOrEmpty(isLineDelete) || isLineDelete == '0') {
      billLineList.add(billLineMap);
    }else if (isLineDelete == '1') {
      billDeleteLineList.add(billLineMap);
    }else {
      var failMessage = '账单['+ row.billNo +']的明细删除标识填写错误['+ isLineDelete +']';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }

    //2.3、处理账单头信息汇总
    if (billHeadMapFieldName != '' && !common.isNullOrEmpty(billHeadMapFieldName)) {
      billHeadMap.put(billHeadMapFieldName, common.isNullOrEmpty(cost)? 0 : cost);
    }
  })

  returnMap.put("head", billHeadMap);
  returnMap.put("line", billLineList);
  returnMap.put("deleteLine", billDeleteLineList);
  return returnMap;
}

common.checkEuBillHeadData = function($, row, checkMap){
  var returnCheckDataMap = common.hashMap();
  //获取信息校验基础数据
  var billTypeChoice = checkMap.billTypeChoice;//账单类型枚举
  var acSet = checkMap.acSet;//账单类型枚举

  //1.1.1、账单类型
  if (common.isNullOrEmpty(row.billType)) {
    var failMessage = '账单['+ row.billNo +']的账单类型不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
  }else {
    if (!billTypeChoice.get(row.billType)) {
      var failMessage = '账单['+ row.billNo +']的账单类型错误['+ row.billType +']';
      returnCheckDataMap.put("failFlag", "F");
      returnCheckDataMap.put("failMessage", failMessage);
    }
  }
  //1.1.2、账期
  if (common.isNullOrEmpty(row.billPeriod)) {
    var failMessage = '账单['+ row.billNo +']的账期不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
  }
  //1.1.3、账单号
  if (common.isNullOrEmpty(row.billNo)) {
    var failMessage = '账单['+ row.billNo +']的账单号不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
  }
  //1.1.4、承运商
  row.agent_name = row.agentName
  if (common.isNullOrEmpty(row.agentName)) {
    var failMessage = '账单['+ row.billNo +']的货代不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
  }
  if (row.agentName == "HIH") {
    row.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
  }else if (row.agentName == "VMR") {
    row.agent_name = "Van Moer";
  }else if (row.agentName == "OOCL") {
    row.agent_name = "OOCL Lo";
  }else if (row.agentName == "EASYSENT") {
      row.agent_name = "EASYSENT";
  }else {
    var failMessage = '暂不支持接收['+ row.agentName +']的账单['+ row.billNo +']'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
  }
  //1.1.5、账套
  if (!acSet[row.acSet]) {
    row.acSetErpId = acSet[row.acSet].erp_id;
    row.acSetName = acSet[row.acSet].name;
  }

  return returnCheckDataMap;
}

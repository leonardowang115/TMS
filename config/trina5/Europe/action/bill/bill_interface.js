function logmsg(msg) {
    common.getLogger("**********bill_interface.js**********").info(msg);
}

// 接口接收运单事件更新-adapter
actions.in_bill_save_action = function ($, namespace, request, response) {
  logmsg("===============in_bill_save_action=========start========")
  var url = "/interface/adapter/in_bill_save"; //请求地址，com后面部分
  var interface_log_map = common.hashMap();
  try {
    var sys_cfg = common.interface_sign_check($, request, url, "in_bill_save");
    var data_source = sys_cfg.code;

    var responseErrorMessage = "";

    var actionData = request.body;
    // logmsg("================actionData=================" + common.toJson(actionData));
    var bodys = JSON.parse(actionData.selectedRows[0].body);// json转MAP对象
    // logmsg("================bodys=================" + common.toJson(bodys));
    $.doInNewTransaction(function (status) {
      response.code == "200";
      var message = "";

      if (common.isNullOrEmpty(bodys)) {
        throw 'No data read'
      }
      var bodysCount = 0;

      //零、获取初始配置数据：
      var checkMap = common.hashMap();
      common.getInBillSaveCheckMap($, checkMap, null)
      bodys.forEach(function (row) {
        bodysCount++
        // logmsg("================row=================" + row);
        // logmsg("================checkMap=================" + checkMap);
        var dataCreateMap = common.createBillMap($, row, checkMap);
        // logmsg("================dataCreateMap=================" + dataCreateMap);
        if (dataCreateMap.failFlag == 'F') {
          // logmsg("================dataCreateMap.failFlag============1=====" + dataCreateMap.failFlag);
          throw dataCreateMap.failMessage;
        }
        // logmsg("================dataCreateMap.failFlag============2=====" + dataCreateMap.failFlag);
        common.handEuBillData($, dataCreateMap, data_source)
      });
      if (bodysCount == 0) {
        throw 'No data read'
      }
    })

    var resultDataMap = common.hashMap();
    response.code = '200';
    response.message = 'success';
    response.data = resultDataMap;
  } catch (e) {
    // logmsg("=======e.toString().indexOf('java.net.MalformedURLException: no protocol: ')===="+e.toString().indexOf('java.net.MalformedURLException: no protocol: '))
    // logmsg("=======e.toString().indexOf('java.io.FileNotFoundException')===="+e.toString().indexOf('java.io.FileNotFoundException'))
    if (e.toString().indexOf('java.net.MalformedURLException: no protocol: ') >= 0) {
      e = 'Unable to download file from link ['+ e.toString().substring(e.toString().indexOf('java.net.MalformedURLException: no protocol: ')+45, e.length) +']. Please check if the download link is correct.'
      // e = '根据文件链接['+ e.toString().substring(e.toString().indexOf('java.net.MalformedURLException: no protocol: ')+45, e.length) +']无法下载文件，请检查文件下载链接是否正确'
    }else if (e.toString().indexOf('java.io.FileNotFoundException') >= 0) {
      e = 'Unable to download file from link ['+ e.toString().substring(e.toString().indexOf('java.io.FileNotFoundException: ')+31, e.length) +']. Please check if the download link is correct.'
      // e = '根据文件链接['+ e.toString().substring(e.toString().indexOf('java.io.FileNotFoundException: ')+31, e.length) +']无法下载文件，请检查文件下载链接是否正确'
    }
    interface_log_map.put("error_message",e);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
    response.code = '400';
    response.message = e;
    response.data = resultDataMap;
    responseErrorMessage=e
  }
  logmsg("=======error信息为"+responseErrorMessage)
  logmsg("=======common.toJson(response)信息为==========="+common.toJson(response))
  //插入日志表2
  try {
    common.insertInterfaceLogCommon($,"tm_interface_log","euBillInterface","欧洲账单接入接口",common.toJson(bodys),response,data_source)
  } catch (e) {
    logmsg("==========euBillInterface====日志表插入失败，请稍后重试====" + e)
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
  var returnCheckDataMap = common.checkEuBillHeadData($, row, checkMap)
  if (returnCheckDataMap.failFlag == 'F') {
    returnMap.put("failFlag", "F");
    returnMap.put("failMessage", returnCheckDataMap.failMessage);
    return returnMap;
  }
  //1.2、数据处理
  billHeadMap.put("is_delete", (common.isNullOrEmpty(row.isDelete) ? null : row.isDelete));//更新标识
  billHeadMap.put("bill_type",(common.isNullOrEmpty(row.billType) ? null : row.billType));//账单类型
  billHeadMap.put("bill_period",(common.isNullOrEmpty(row.billPeriod) ? null : row.billPeriod));//账期
  billHeadMap.put("bill_no",(common.isNullOrEmpty(row.billNo) ? null : row.billNo));//账单号
  billHeadMap.put("order_no",(common.isNullOrEmpty(row.orderNo) ? null : row.orderNo));//订单号
  billHeadMap.put("order_line_no",(common.isNullOrEmpty(row.orderLineNo) ? null : row.orderLineNo));//订单行号
  billHeadMap.put("shipment_no",(common.isNullOrEmpty(row.shipmentNo) ? null : row.shipmentNo));//运单号
  billHeadMap.put("shipment_line_no",(common.isNullOrEmpty(row.shipmentLineNo) ? null : row.shipmentLineNo));//运单行号
  // billHeadMap.put("data_source",(common.isNullOrEmpty(row.agentName) ? null : row.agentName));//数据来源
  billHeadMap.put("agent_id", (common.isNullOrEmpty(row.agent_id) ? null : row.agent_id));//货代ID
  billHeadMap.put("agent_name", (common.isNullOrEmpty(row.agent_name) ? null : row.agent_name));//货代简称

  // var agent = common.get_agent_by_name($, row.agent_name);
  // if (agent.sucess) {
  //   if (!common.isNullOrEmpty(agent.agent_id) && !common.isNullOrEmpty(agent.agent_id)) {
  //     billHeadMap.put("agent_id", (common.isNullOrEmpty(agent.agent_id) ? null : agent.agent_id));//货代ID
  //     billHeadMap.put("agent_name", (common.isNullOrEmpty(agent.agent_name) ? null : agent.agent_name));//货代简称
  //   }else {
  //     var failMessage = 'No valid carrier information ['+ row.agentName +'] found for bill number ['+ row.billNo +'].';
  //     // var failMessage = '账单['+ row.billNo +']未查询到有效的承运商信息['+ row.agentName +']';
  //     returnMap.put("failFlag", "F");
  //     returnMap.put("failMessage", failMessage);
  //     return returnMap;
  //   }
  // }else {
  //   var failMessage = 'No valid carrier information ['+ row.agentName +'] found for bill number ['+ row.billNo +'].';
  //   // var failMessage = '账单['+ row.billNo +']未查询到有效的承运商信息['+ row.agentName +']';
  //   returnMap.put("failFlag", "F");
  //   returnMap.put("failMessage", failMessage);
  //   return returnMap;
  // }

  billHeadMap.put("inter_company_po_number",(common.isNullOrEmpty(row.InterCompanyPoNumber) ? null : row.InterCompanyPoNumber));//销售PI
  billHeadMap.put("customer_pi_number",(common.isNullOrEmpty(row.customerPiNumber) ? null : row.customerPiNumber));//合同号
  billHeadMap.put("unloading_pal",(common.isNullOrEmpty(row.unloadingPal) ? null : row.unloadingPal));//卸货托盘数量
  billHeadMap.put("total_handling",(common.isNullOrEmpty(row.totalHandling) ? null : row.totalHandling));//操作费总计
  billHeadMap.put("total_amount",(common.isNullOrEmpty(row.totalAmount) ? null : row.totalAmount));//金额总计
  billHeadMap.put("total_storage",(common.isNullOrEmpty(row.totalStorage) ? null : row.totalStorage));//存储费总计
  billHeadMap.put("total_cumulated",(common.isNullOrEmpty(row.totalCumulated) ? null : row.totalCumulated));//截至当前的累计金额
  billHeadMap.put("total_trucking",(common.isNullOrEmpty(row.totalTrucking) ? null : row.totalTrucking));//总运输费用
  billHeadMap.put("cost_per_watt",(common.isNullOrEmpty(row.costPerWatt) ? null : row.costPerWatt));//每瓦计费
  billHeadMap.put("total_eur_wp",(common.isNullOrEmpty(row.totalEurWp) ? null : row.totalEurWp));//每瓦计费-总欧元
  billHeadMap.put("remarks",(common.isNullOrEmpty(row.remarks) ? null : row.remarks));//备注
  billHeadMap.put("pick_up_month",(common.isNullOrEmpty(row.pickUpMonth) ? null : row.pickUpMonth));//提货月份 / 取货月份
  billHeadMap.put("doc_container",(common.isNullOrEmpty(row.docContainer) ? null : row.docContainer));//单证/集装箱
  billHeadMap.put("nr_of_containers",(common.isNullOrEmpty(row.nrOfContainers) ? null : row.nrOfContainers));//集装箱数量
  billHeadMap.put("doc_number",(common.isNullOrEmpty(row.docNumber) ? null : row.docNumber));//单据编号，贷项通知单的唯一识别号
  billHeadMap.put("center_cost",(common.isNullOrEmpty(row.centerCost) ? null : row.centerCost));//成本中心
  billHeadMap.put("clearing_company",(common.isNullOrEmpty(row.acSet) ? null : row.acSet));//账套
  billHeadMap.put("budget_number",(common.isNullOrEmpty(row.acSet) ? null : row.acSet+'_RLG_F'));//预算号
  billHeadMap.put("clearing_company_erpid",(common.isNullOrEmpty(row.acSetErpId) ? null : row.acSetErpId));//账套
  billHeadMap.put("clearing_company_name",(common.isNullOrEmpty(row.acSetName) ? null : row.acSetName));//账套
  billHeadMap.put("bl_no",(common.isNullOrEmpty(row.blNo) ? null : row.blNo));//提单号
  billHeadMap.put("booking_no",(common.isNullOrEmpty(row.bookingNo) ? null : row.bookingNo));//订舱号
  billHeadMap.put("container_no",(common.isNullOrEmpty(row.containerNo) ? null : row.containerNo));//集装箱号
  billHeadMap.put("batch_no",(common.isNullOrEmpty(row.batchNo) ? null : row.batchNo));//柜号
  billHeadMap.put("shipping_line",(common.isNullOrEmpty(row.shippingLine) ? null : row.shippingLine));//船司
  billHeadMap.put("channel",(common.isNullOrEmpty(row.channel) ? null : row.channel));//渠道
  billHeadMap.put("type",(common.isNullOrEmpty(row.type) ? null : row.type));//详细产品型号
  billHeadMap.put("power",(common.isNullOrEmpty(row.power) ? null : row.power));//功率
  billHeadMap.put("pallets",(common.isNullOrEmpty(row.pallets) ? null : row.pallets));//托盘数
  billHeadMap.put("pcs",(common.isNullOrEmpty(row.pcs) ? null : row.pcs));//件数
  billHeadMap.put("ttl_wp",(common.isNullOrEmpty(row.ttlWp) ? null : row.ttlWp));//总瓦数
  billHeadMap.put("warehouse",(common.isNullOrEmpty(row.warehouse) ? null : row.warehouse));//仓库
  billHeadMap.put("wh_code",(common.isNullOrEmpty(row.whCode) ? null : row.whCode));//仓库代码
  billHeadMap.put("location",(common.isNullOrEmpty(row.location) ? null : row.location));//位置
  billHeadMap.put("final_so",(common.isNullOrEmpty(row.finalSo) ? null : row.finalSo));//终端SO
  billHeadMap.put("ata",(common.isNullOrEmpty(row.ata) ? null : row.ata));//实际到达时间
  billHeadMap.put("date_in_whs",(common.isNullOrEmpty(row.dateInWhs) ? null : row.dateInWhs));//入库日期
  billHeadMap.put("date_out_whs",(common.isNullOrEmpty(row.dateOutWhs) ? null : row.dateOutWhs));//出库日期
  billHeadMap.put("storage_from",(common.isNullOrEmpty(row.storageFrom) ? null : row.storageFrom));//仓储计费起始日期
  billHeadMap.put("storage_to",(common.isNullOrEmpty(row.storageTo) ? null : row.storageTo));//仓储计费结束日期
  billHeadMap.put("eur_per_pal",(common.isNullOrEmpty(row.storageCostEURPerPal) ? null : row.storageCostEURPerPal));//每托盘仓储费率(欧元)
  billHeadMap.put("storage_weeks",(common.isNullOrEmpty(row.storageWeeks) ? null : row.storageWeeks));//仓储周数
  billHeadMap.put("volume",(common.isNullOrEmpty(row.volume) ? null : row.volume));//体积
  billHeadMap.put("consignee",(common.isNullOrEmpty(row.consignee) ? null : row.consignee));//收货人
  billHeadMap.put("inco_terms",(common.isNullOrEmpty(row.incoTerms) ? null : row.incoTerms));//贸易条款
  billHeadMap.put("country",(common.isNullOrEmpty(row.country) ? null : row.country));//国家
  billHeadMap.put("zip_code_delivery",(common.isNullOrEmpty(row.zipCodeDelivery) ? null : row.zipCodeDelivery));//货物送达地的邮政编码
  billHeadMap.put("exchange_rate",(common.isNullOrEmpty(row.exchangeRate) ? null : row.exchangeRate));//汇率
  billHeadMap.put("waiting_hour",(common.isNullOrEmpty(row.waitingHour) ? null : row.waitingHour));//Waiting hour
  billHeadMap.put("extra_loading_address",(common.isNullOrEmpty(row.extraLoadingAddress) ? null : row.extraLoadingAddress));//Extra loading address
  billHeadMap.put("different_delivery_address",(common.isNullOrEmpty(row.differentDeliveryAddress) ? null : row.differentDeliveryAddress));//Different delivery address
  billHeadMap.put("cargo_value_eur",(common.isNullOrEmpty(row.cargoValueEur) ? null : row.cargoValueEur));//Cargo Value/ EUR
  // billHeadMap.put("files",(common.isNullOrEmpty(row.headFiles) ? null : row.headFiles));//文件
  billHeadMap.put("files_url", (common.isNullOrEmpty(row.headFiles) ? null : row.headFiles));//附件链接
  billHeadMap.put("files", null);//附件
  //明细附件下载
  if (common.isNullOrEmpty(row.isDelete) || row.isDelete == '0') {
    if (!common.isNullOrEmpty(row.headFiles)) {
      var headFilesCode = '';
      var headFilesUrlList = row.headFiles.toString().split('|');
      for (var ii = 0; ii < headFilesUrlList.length; ii++) {
        if (!common.isNullOrEmpty(headFilesUrlList[ii])) {
          var fileDownloadCode = common.downloadFileByUrlCommon($,headFilesUrlList[ii]);
          if (!common.isNullOrEmpty(fileDownloadCode)) {
            headFilesCode = headFilesCode + fileDownloadCode + '|';
          }
        }
      }
      if (headFilesCode != '') {
        billHeadMap.put("files", headFilesCode.substring(0,headFilesCode.lastIndexOf("|")));//附件
      }else {
        billHeadMap.put("files", null);//附件
      }
    }
  }

  //2、明细信息处理
  //2.1、获取费用明细基础数据
  var euCostTypeMap = checkMap.euCostTypeMap;
  //2.2、循环处理费用明细
  var lineData = row.line;
  if (common.isNullOrEmpty(lineData) || lineData.length <= 0) {
    var failMessage = 'No valid cost detail information found for bill number ['+ row.billNo +'].'
    // var failMessage = '账单['+ row.billNo +']未检查到有效的费用明细信息'
    returnMap.put("failFlag", "F");
    returnMap.put("failMessage", failMessage);
    return returnMap;
  }
  var rateItemCheckRepeat = common.hashMap();//检查是否有重复
  var currencyCheckRepeat = '';//检查是否有不同币种
  lineData.forEach(function (line) {
    var billLineMap = common.hashMap();
    var isLineDelete = line.isLineDelete;//删除标识

    if (common.isNullOrEmpty(line.rateItem)) {
      var failMessage = 'Cost item cannot be empty for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的费用项不能为空';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    var rate_item = line.rateItem.toUpperCase();//费用项
    var rate_item_basic = '';
    var cost = line.cost;//金额

    if (common.isNullOrEmpty(line.currency)) {
      var failMessage = 'Currency cannot be empty for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的币种不能为空';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }else {
      if (currencyCheckRepeat == '') {
        currencyCheckRepeat = line.currency.toUpperCase();
      }else {
        if (currencyCheckRepeat != line.currency.toUpperCase()) {
          var failMessage = 'The bill ['+ row.billNo +'] cannot contain multiple currencies.';
          // var failMessage = '账单['+ row.billNo +']不能存在多种币种';
          returnMap.put("failFlag", "F");
          returnMap.put("failMessage", failMessage);
          return returnMap;
        }
      }
    }
    var currency = line.currency.toUpperCase();//币种
    billHeadMap.put("currency", currency);//账单头币种
    var description = line.description;//备注
    var exchange_rate = line.exchangeRate;//汇率
    var filesUrl = line.lineFiles;//附件

    var billHeadMapAgentName = billHeadMap.agent_name;
    var euCostTypeMapCheck1 = euCostTypeMap.get(billHeadMapAgentName);
    var euCostTypeMapCheck2 = euCostTypeMap.get('null');
    var euCostTypeMapCheckFlag = true;
    var billHeadMapFieldName = '';
    var accessorialCode = '';
    var euCostTypeMapCheckKey = rate_item + '_' + billHeadMap.bill_type.toUpperCase();
    if (!common.isNullOrEmpty(euCostTypeMapCheck1) && euCostTypeMapCheck1[euCostTypeMapCheckKey]) {
      euCostTypeMapCheckFlag = false;
      billHeadMapFieldName = euCostTypeMapCheck1[euCostTypeMapCheckKey].field_name;
      rate_item_basic = euCostTypeMapCheck1[euCostTypeMapCheckKey].rate_item;
      accessorialCode = euCostTypeMapCheck1[euCostTypeMapCheckKey].accessorial_code;
    }
    if (!common.isNullOrEmpty(euCostTypeMapCheck2) && euCostTypeMapCheckFlag && euCostTypeMapCheck2[euCostTypeMapCheckKey]) {
      euCostTypeMapCheckFlag = false;
      billHeadMapFieldName = euCostTypeMapCheck2[euCostTypeMapCheckKey].field_name;
      rate_item_basic = euCostTypeMapCheck2[euCostTypeMapCheckKey].rate_item;
      accessorialCode = euCostTypeMapCheck2[euCostTypeMapCheckKey].accessorial_code;
    }
    // logmsg("===========euCostTypeMapCheckFlag============" + euCostTypeMapCheckFlag);
    if (euCostTypeMapCheckFlag) {
      var failMessage = 'Cost item ['+ rate_item +'] is filled incorrectly for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的费用项['+ rate_item +']填写错误';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    if (!rateItemCheckRepeat[euCostTypeMapCheckKey]) {
      rateItemCheckRepeat.put(euCostTypeMapCheckKey, 1)
    }else {
      var failMessage = 'Cost item ['+ rate_item +'] is duplicated for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的费用项['+ rate_item +']重复';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    if (accessorialCode == '' || common.isNullOrEmpty(accessorialCode)) {
      var failMessage = '账单['+ row.billNo +']的费用项['+ rate_item +']未在基础数据中维护会计科目等信息，请维护后再录入账单';
      returnMap.put("failFlag", "F");
      returnMap.put("failMessage", failMessage);
      return returnMap;
    }
    billLineMap.put("rate_item", (common.isNullOrEmpty(rate_item_basic) ? null : rate_item_basic));//费用项
    billLineMap.put("cost", (common.isNullOrEmpty(cost) ? null : cost));//金额
    billLineMap.put("currency", (common.isNullOrEmpty(currency) ? null : currency));//币种
    billLineMap.put("accessorial_code", (common.isNullOrEmpty(accessorialCode) ? null : accessorialCode));//会计科目
    billLineMap.put("description", (common.isNullOrEmpty(description) ? null : description));//备注
    billLineMap.put("exchange_rate", (common.isNullOrEmpty(exchange_rate) ? null : exchange_rate));//汇率
    billLineMap.put("files_url", (common.isNullOrEmpty(filesUrl) ? null : filesUrl));//附件链接
    billLineMap.put("files", null);//附件
    if ((common.isNullOrEmpty(row.isDelete) || row.isDelete == '0') && (common.isNullOrEmpty(isLineDelete) || isLineDelete == '0')) {
      //明细附件下载
      if (!common.isNullOrEmpty(filesUrl)) {
        var lineFilesCode = '';
        var lineFilesUrlList = filesUrl.toString().split('|');
        for (var ii = 0; ii < lineFilesUrlList.length; ii++) {
          if (!common.isNullOrEmpty(lineFilesUrlList[ii])) {
            var fileDownloadCode = common.downloadFileByUrlCommon($,lineFilesUrlList[ii]);
            if (!common.isNullOrEmpty(fileDownloadCode)) {
              lineFilesCode = lineFilesCode + fileDownloadCode + '|';
            }
          }
        }
        if (lineFilesCode != '') {
          billLineMap.put("files", lineFilesCode.substring(0,lineFilesCode.lastIndexOf("|")));//附件
        }else {
          billLineMap.put("files", null);//附件
        }
      }
    }

    if (common.isNullOrEmpty(isLineDelete) || isLineDelete == '0') {
      billLineList.add(billLineMap);
    }else if (isLineDelete == '1') {
      billDeleteLineList.add(billLineMap);
    }else {
      var failMessage = 'Line deletion flag ['+ isLineDelete +'] is filled incorrectly for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的明细删除标识填写错误['+ isLineDelete +']';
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

  //1.1.1、账单号
  if (common.isNullOrEmpty(row.billNo)) {
    var failMessage = 'Bill number cannot be empty.'
    // var failMessage = '账单['+ row.billNo +']的账单号不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
    return returnCheckDataMap;
  }
  //1.1.2、账单类型
  if (common.isNullOrEmpty(row.billType)) {
    var failMessage = 'Bill type cannot be empty for bill number ['+ row.billNo +'].'
    // var failMessage = '账单['+ row.billNo +']的账单类型不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
    return returnCheckDataMap;
  }else {
    if (!billTypeChoice.get(row.billType.toString().toUpperCase())) {
      var failMessage = 'Incorrect bill type ['+ row.billType +'] for bill number ['+ row.billNo +'].';
      // var failMessage = '账单['+ row.billNo +']的账单类型错误['+ row.billType +']';
      returnCheckDataMap.put("failFlag", "F");
      returnCheckDataMap.put("failMessage", failMessage);
      return returnCheckDataMap;
    }else {
      row.billType = billTypeChoice.get(row.billType.toString().toUpperCase())
    }
  }
  //1.1.3、账期
  if (common.isNullOrEmpty(row.billPeriod)) {
    var failMessage = 'Billing period cannot be empty for bill number ['+ row.billNo +'].'
    // var failMessage = '账单['+ row.billNo +']的账期不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
    return returnCheckDataMap;
  }else {
    var billPeriodCheck = new Date(row.billPeriod);
    // logmsg("row.billPeriod=======111====" + row.billPeriod);
    // logmsg("billPeriodCheck===========" + billPeriodCheck);
    if (!common.isNullOrEmpty(billPeriodCheck) && billPeriodCheck != 'Invalid Date') {
      var billPeriodConvert = billPeriodCheck.getFullYear().toString().substring(2) + common.getMonthToMon(billPeriodCheck.getMonth())
      // logmsg("billPeriodConvert===========" + billPeriodConvert);
      // logmsg("billPeriodConvert.toString().indexOf('2')===========" + billPeriodConvert.toString().indexOf('2'));
      if (billPeriodConvert.toString().indexOf('2') != 0) {
        var failMessage = 'The data format of the billing period field in bill ['+ row.billNo +'] cannot be recognized. Please adjust it to text or a correct date format (e.g., [2025/6/1]).'
        // var failMessage = '账单['+ row.billNo +']的账期字段的数据格式无法识别，请调整为文本或正确的时间格式(例如:[2025/6/1])'
        returnCheckDataMap.put("failFlag", "F");
        returnCheckDataMap.put("failMessage", failMessage);
        return returnCheckDataMap;
      }else {
        row.billPeriod = billPeriodConvert;
      }
    }
    logmsg("row.billPeriod=======222====" + row.billPeriod);
  }
  //1.1.4、承运商
  var agentCheckMap = checkMap.agentName.get(row.agentName.toUpperCase());
  if (common.isNullOrEmpty(agentCheckMap)) {
    var failMessage = 'Receiving bill number ['+ row.billNo +'] from ['+ row.agentName +'] is not supported yet.'
    // var failMessage = '暂不支持接收['+ row.agentName +']的账单['+ row.billNo +']'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
    return returnCheckDataMap;
  }else {
    row.agent_name = agentCheckMap.agent_name;
    row.agent_id = agentCheckMap.agent_id;
  }
  // row.agent_name = row.agentName
  // if (common.isNullOrEmpty(row.agentName)) {
  //   var failMessage = 'Carrier cannot be empty for bill number ['+ row.billNo +'].'
  //   // var failMessage = '账单['+ row.billNo +']的货代不能为空'
  //   returnCheckDataMap.put("failFlag", "F");
  //   returnCheckDataMap.put("failMessage", failMessage);
  //   return returnCheckDataMap;
  // }
  // if (row.agentName.toUpperCase().indexOf("HIH") >= 0) {
  //   row.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
  // }else if (row.agentName.toUpperCase().indexOf("VMR") >= 0 || row.agentName.toUpperCase().indexOf('VAN MOER') >= 0) {
  //   row.agent_name = "Van Moer";
  // }else if (row.agentName.toUpperCase().indexOf("OOCL") >= 0) {
  //   row.agent_name = "OOCL Lo";
  // }else if (row.agentName.toUpperCase().indexOf("EASYSENT") >= 0) {
  //     row.agent_name = "EASYSENT";
  // }else {
  //   var failMessage = 'Receiving bill number ['+ row.billNo +'] from ['+ row.agentName +'] is not supported yet.'
  //   // var failMessage = '暂不支持接收['+ row.agentName +']的账单['+ row.billNo +']'
  //   returnCheckDataMap.put("failFlag", "F");
  //   returnCheckDataMap.put("failMessage", failMessage);
  //   return returnCheckDataMap;
  // }
  //1.1.5、账套
  if (common.isNullOrEmpty(row.acSet)) {
    row.acSet = checkMap.get("DEFAULT_AC_SET");
  }
  if (acSet[row.acSet]) {
    row.acSetErpId = acSet[row.acSet].erp_id;
    row.acSetName = acSet[row.acSet].name;
  }
  //1.1.6、渠道
  if (common.isNullOrEmpty(row.channel)) {
    var failMessage = 'Channel cannot be empty for bill number ['+ row.billNo +'].'
    // var failMessage = '账单['+ row.billNo +']的渠道不能为空'
    returnCheckDataMap.put("failFlag", "F");
    returnCheckDataMap.put("failMessage", failMessage);
    return returnCheckDataMap;
  }else {
    if (row.channel.toUpperCase().indexOf('DISTRIBUTION') >= 0) {
      row.channel = 'DISTRIBUTION'
    }else if (row.channel.toUpperCase().indexOf('UTILITY') >= 0) {
      row.channel = 'UTILITY'
    }else if (row.channel.toUpperCase().indexOf('COMMON') >= 0) {
      row.channel = 'COMMON'
    }else if (row.channel.toUpperCase().indexOf('RMA') >= 0) {
      row.channel = 'RMA'
    }else {
      var failMessage = 'Channel ['+ row.channel +'] is filled incorrectly for bill number ['+ row.billNo +'].'
      // var failMessage = '账单['+ row.billNo +']的渠道['+ row.channel +']填写错误'
      returnCheckDataMap.put("failFlag", "F");
      returnCheckDataMap.put("failMessage", failMessage);
      return returnCheckDataMap;
    }
  }
  // //1.1.7、合同号-250910-GAOYANG-客户PI不再校验必填
  // if (common.isNullOrEmpty(row.customerPiNumber)) {
  //   var failMessage = 'PI number cannot be empty for bill number ['+ row.billNo +'].'
  //   // var failMessage = '账单['+ row.billNo +']的合同号不能为空'
  //   returnCheckDataMap.put("failFlag", "F");
  //   returnCheckDataMap.put("failMessage", failMessage);
  //   return returnCheckDataMap;
  // }
  //1.1.8、成本中心
  if (common.isNullOrEmpty(row.centerCost)) {
    row.centerCost = checkMap.get("DEFAULT_CENTER_COST");
  }


  return returnCheckDataMap;
}

common.getInBillSaveCheckMap = function($, checkMap, queryServiceObject){
  //1、账单类型枚举
  var billTypeChoiceList = common.isNullOrEmpty(queryServiceObject) ? $.queryService.select("choice").eq("category", "bill_type_eumu").findAll() : queryServiceObject.select("choice").eq("category", "bill_type_eumu").findAll();
  var billTypeChoiceMap = common.hashMap();
  for (var i = 0; i < billTypeChoiceList.length; i++) {
    if (!common.isNullOrEmpty(billTypeChoiceList[i].value) && !common.isNullOrEmpty(billTypeChoiceList[i].label)) {
      billTypeChoiceMap.put(billTypeChoiceList[i].value.toString().toUpperCase(), billTypeChoiceList[i].value);
    }
  }
  checkMap.put("billTypeChoice", billTypeChoiceMap);
  //2、结算公司
  var acSetList = common.isNullOrEmpty(queryServiceObject) ? $.queryService.select("md_clearing_company").findAll() : queryServiceObject.select("md_clearing_company").findAll();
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
  var euCostTypeList = common.isNullOrEmpty(queryServiceObject) ? $.queryService.select("eu_cost_type").findAll() : queryServiceObject.select("eu_cost_type").findAll();
  if (euCostTypeList.length <= 0) {
    throw 'TMS has not maintained the basic data for the cost item. Please contact the administrator first.';
    // throw 'TMS未维护费用项基础数据，请先联系管理员处理';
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
    map.put(euCostTypeList[i].rate_item.toUpperCase()+'_'+euCostTypeList[i].bill_type.toUpperCase(), euCostTypeList[i]);
    euCostTypeMap.put(euCostTypeListAgentName, map);
  }
  checkMap.put("euCostTypeMap", euCostTypeMap);

  //4、参数配置-默认成本中心、默认结算公司
  var mdEuBaseDataList = $.queryService.select("md_eu_base_data").in("query_type", "DEFAULT_AC_SET,DEFAULT_CENTER_COST").findAll();
  for (var i = 0; i < mdEuBaseDataList.length; i++) {
    checkMap.put(mdEuBaseDataList[i].query_type, mdEuBaseDataList[i].des);
  }

  //5、参数配置-承运商代号和信息
  var mdEuAgentNameSql = "select t.sou1,t.des,a.code,a.id,a.name from tri_md_eu_base_data t left join tri_md_party a on t.des = a.code where t.query_type = 'AGENT_NAME'"
  var mdEuAgentNameList = $.queryService.jdbcTemplate.queryForList(mdEuAgentNameSql);
  var agentNameMap = common.hashMap();
  for (var i = 0; i < mdEuAgentNameList.length; i++) {
    if (!common.isNullOrEmpty(mdEuAgentNameList[i].id)) {
      var agentNameMap2 = common.hashMap();
      agentNameMap2.put("agent_id", mdEuAgentNameList[i].id)
      agentNameMap2.put("agent_code", mdEuAgentNameList[i].code)
      agentNameMap2.put("agent_name", mdEuAgentNameList[i].name)
      agentNameMap.put(mdEuAgentNameList[i].sou1, agentNameMap2)
    }
  }
  checkMap.put("agentName", agentNameMap);
}

common.handEuBillData = function($, dataCreateMap, data_source){
  var billHeadMap = dataCreateMap.head;
  var billLineList = dataCreateMap.line;
  var billCheckList = $.queryService.select("eu_bill").eq("bill_no", billHeadMap.bill_no).eq("agent_id", billHeadMap.agent_id).findAll();
  var billCheckList2 = $.queryService.select("eu_bill").eq("bill_no", billHeadMap.bill_no).ne("agent_id", billHeadMap.agent_id).findAll();
  if (billCheckList2.length > 0) {
    throw 'Bills not belonging to ['+ billHeadMap.agent_name +'] were found for bill number ['+ billHeadMap.bill_no +']. Please contact the administrator.';
    // throw '根据账单号['+ billHeadMap.bill_no +']查询到非['+ billHeadMap.agent_name +']的账单，请联系管理员处理';
  }
  var billPeriodCheckList = $.queryService.select("eu_bill_period").eq("bill_type", billHeadMap.bill_type).eq("bill_period", billHeadMap.bill_period).eq("currency", billHeadMap.currency).eq("channel", billHeadMap.channel).eq("agent_id", billHeadMap.agent_id).findAll();
  var billPeriodAgentCheckList = $.queryService.select("eu_bill_period_agent").eq("bill_period", billHeadMap.bill_period).eq("agent_id", billHeadMap.agent_id).findAll();
  if (billHeadMap.is_delete == '1') {
    //一、删除
    if (billCheckList.length <= 0) {
      throw 'No valid bill data found for bill number ['+ billHeadMap.bill_no +']. Deletion is not possible.';
      // throw '根据账单号['+ billHeadMap.bill_no +']未查询到有效账单数据，无法删除';
    }else if (billCheckList.length > 1) {
      throw 'Multiple valid bills found for bill number ['+ billHeadMap.bill_no +']. Deletion is not possible. Please contact the administrator.';
      // throw '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法删除，请联系管理员处理';
    }else {
      if (billCheckList[0].bill_settlement_stage == 'LOG_AUDIT') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has been confirmed by the carrier and cannot be deleted.';
        // throw '账单['+ billHeadMap.bill_no +']已被承运商确认，无法删除本账单';
      }else if (billCheckList[0].bill_settlement_stage == 'APPROVED') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has been confirmed by logistics and cannot be deleted.';
        // throw '账单['+ billHeadMap.bill_no +']已被物流确认，无法删除本账单';
      }else if (billCheckList[0].bill_settlement_stage == 'PO_CREATED') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has generated a PO and cannot be deleted.';
        // throw '账单['+ billHeadMap.bill_no +']已生成PO，无法删除本账单';
      }
      $.queryService.delete("eu_bill").eq("id", billCheckList[0].id).execute();
      $.queryService.delete("eu_bill_line").eq("bill_id", billCheckList[0].id).execute();
      //检查所属账期(账期+账单类型+承运商)下，是否所有账单数据全部清空，是则删除账期数据
      var periodBillCount = $.queryService.select("eu_bill").eq("bill_type", billHeadMap.bill_type).eq("bill_period", billHeadMap.bill_period).eq("currency", billHeadMap.currency).eq("channel", billHeadMap.channel).eq("agent_id", billHeadMap.agent_id).count();
      if (periodBillCount == 0) {
        $.queryService.delete("eu_bill_period").eq("bill_type", billHeadMap.bill_type).eq("bill_period", billHeadMap.bill_period).eq("currency", billHeadMap.currency).eq("channel", billHeadMap.channel).eq("agent_id", billHeadMap.agent_id).execute();
      }else {
        if (billPeriodCheckList.length > 0) {
          var periodIdSet = new java.util.HashSet();
          periodIdSet.add(billPeriodCheckList[0].id);
          common.updateEuPeriodStatus($, periodIdSet);
        }
      }

      var periodAgentBillCount = $.queryService.select("eu_bill").eq("bill_period", billHeadMap.bill_period).eq("agent_id", billHeadMap.agent_id).count();
      if (periodAgentBillCount == 0) {
        $.queryService.delete("eu_bill_period_agent").eq("bill_period", billHeadMap.bill_period).eq("agent_id", billHeadMap.agent_id).execute();
      }else {
        if (billPeriodAgentCheckList.length > 0) {
          var periodAgentIdSet = new java.util.HashSet();
          periodAgentIdSet.add(billPeriodAgentCheckList[0].id);
          common.updateEuPeriodAgentStatus($, periodAgentIdSet);
        }
      }
    }
  }else if (billHeadMap.is_delete == '0') {
    //二、新增或更新
    var billPeriodAgentInsertMap = common.hashMap();
    if (billPeriodAgentCheckList.length <= 0) {
      billPeriodAgentInsertMap.put("bill_period", billHeadMap.bill_period);
      billPeriodAgentInsertMap.put("data_source", data_source);
      billPeriodAgentInsertMap.put("agent_id", billHeadMap.agent_id);
      billPeriodAgentInsertMap.put("agent_name", billHeadMap.agent_name);
      $.queryService.insert("eu_bill_period_agent", billPeriodAgentInsertMap);
    }else if (billPeriodAgentCheckList.length > 1) {
      throw 'Error: Multiple valid billing periods found for billing period ['+ billHeadMap.bill_period +'], bill type ['+ billHeadMap.bill_type +'], Channel ['+ billHeadMap.channel +'] and currency ['+ billHeadMap.currency +']. Please contact the administrator.';
      // throw '出错，根据账期['+ billHeadMap.bill_period +']、账单类型['+ billHeadMap.bill_type +']、渠道['+ billHeadMap.channel +']和币种['+ billHeadMap.currency +']查询到多条有效账期数据，请联系管理员处理';
    }else {
      billPeriodAgentInsertMap = billPeriodAgentCheckList[0]
    }

    var billPeriodInsertMap = common.hashMap();
    if (billPeriodCheckList.length <= 0) {
      billPeriodInsertMap.put("bill_period", billHeadMap.bill_period);
      billPeriodInsertMap.put("bill_type", billHeadMap.bill_type);
      billPeriodInsertMap.put("currency", billHeadMap.currency);
      billPeriodInsertMap.put("channel", billHeadMap.channel);
      billPeriodInsertMap.put("data_source", data_source);
      billPeriodInsertMap.put("agent_id", billHeadMap.agent_id);
      billPeriodInsertMap.put("agent_name", billHeadMap.agent_name);
      billPeriodInsertMap.put("period_agent_id", billPeriodAgentInsertMap.id);
      $.queryService.insert("eu_bill_period", billPeriodInsertMap);
    }else if (billPeriodCheckList.length > 1) {
      throw 'Error: Multiple valid billing periods found for billing period ['+ billHeadMap.bill_period +'], bill type ['+ billHeadMap.bill_type +'], Channel ['+ billHeadMap.channel +'] and currency ['+ billHeadMap.currency +']. Please contact the administrator.';
      // throw '出错，根据账期['+ billHeadMap.bill_period +']、账单类型['+ billHeadMap.bill_type +']、渠道['+ billHeadMap.channel +']和币种['+ billHeadMap.currency +']查询到多条有效账期数据，请联系管理员处理';
    }else {
      billPeriodInsertMap = billPeriodCheckList[0]
      billPeriodInsertMap.period_agent_id = billPeriodAgentInsertMap.id;
      $.queryService.update("eu_bill_period", billPeriodInsertMap, "period_agent_id");
    }

    billHeadMap.period_id = billPeriodInsertMap.id;
    billHeadMap.period_agent_id = billPeriodAgentInsertMap.id;
    billHeadMap.put("data_source", data_source)
    if (billCheckList.length <= 0) {
      //1、无数据、且有账单费用明细则新增
      //先检查所属账期是否已生成PO，是则报错
      if (billPeriodInsertMap.settlement_stage == 'PO_CREATED') {
        throw 'Bill ['+ billHeadMap.bill_no +'] under billing period ['+ billHeadMap.bill_period +'] has generated a PO and cannot be added.'
        // throw '账单['+ billHeadMap.bill_no +']所属账期['+billHeadMap.bill_period +']已生成PO，无法新增本账单';
      }
      if (billLineList.length > 0) {
        $.queryService.insert("eu_bill", billHeadMap);
        for (var i = 0; i < billLineList.length; i++) {
          billLineList[i].bill_id = billHeadMap.id;
          billLineList[i].bill_no = billHeadMap.bill_no;
        }
        $.queryService.batchInsert("eu_bill_line", billLineList);
      }
    }else if (billCheckList.length > 1) {
      //2、有多条数据，则报错
      throw 'Multiple valid bills found for bill number ['+ billHeadMap.bill_no +']. Update is not possible. Please contact the administrator.';
      // throw '根据账单号['+ billHeadMap.bill_no +']查询到多条有效账单数据，无法更新，请联系管理员处理';
    }else {
      //3、有一条数据、且有账单费用明细则更新
      if (billCheckList[0].bill_settlement_stage == 'LOG_AUDIT') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has been confirmed by the carrier and cannot be updated.';
        // throw '账单['+ billHeadMap.bill_no +']已被承运商确认，无法更新本账单';
      }else if (billCheckList[0].bill_settlement_stage == 'APPROVED') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has been confirmed by logistics and cannot be updated.';
        // throw '账单['+ billHeadMap.bill_no +']已被物流确认，无法更新本账单';
      }else if (billCheckList[0].bill_settlement_stage == 'PO_CREATED') {
        throw 'Bill ['+ billHeadMap.bill_no +'] has generated a PO and cannot be updated.';
        // throw '账单['+ billHeadMap.bill_no +']已生成PO，无法更新本账单';
      }

      var updateMap = billCheckList[0];
      if (updateMap.bill_type != billHeadMap.bill_type) {
        throw 'The bill type ['+ updateMap.bill_type +'] of the existing bill found by bill number ['+ billHeadMap.bill_no +'] does not match the imported bill type ['+ billHeadMap.bill_type +'].'
        // throw '根据账单号['+ billHeadMap.bill_no +']查到的已有账单的账单类型['+ updateMap.bill_type +']，和导入的账单类型['+ billHeadMap.bill_type +']不一致'
      }
      if (updateMap.period_id.toString() != billHeadMap.period_id.toString()) {
        throw 'The existing bill found by bill number ['+ billHeadMap.bill_no +'] already belongs to billing period ['+ updateMap.bill_period +'], which is inconsistent with the imported billing period ['+ billHeadMap.bill_period +'].'
        // throw '根据账单号['+ billHeadMap.bill_no +']查到的已有账单的已存在于账期['+ updateMap.bill_period +']，和导入的账期['+ billHeadMap.bill_period +']不一致'
      }
      if (billLineList.length > 0) {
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
      }else {
        //无费用明细则删除账单
        $.queryService.delete("eu_bill_line").eq("bill_id", updateMap.id).execute();
        $.queryService.delete("eu_bill").eq("id", updateMap.id).execute();
      }
    }
    //检查所属账期(账期+账单类型+承运商)下，是否所有账单数据全部清空，是则删除账期数据
    var periodBillCount = $.queryService.select("eu_bill").eq("period_id", billPeriodInsertMap.id).count();
    if (periodBillCount == 0) {
      $.queryService.delete("eu_bill_period").eq("id", billPeriodInsertMap.id).execute();
    }else {
      var periodIdSet = new java.util.HashSet();
      periodIdSet.add(billPeriodInsertMap.id);
      common.updateEuPeriodStatus($, periodIdSet);
    }

    var periodAgentBillCount = $.queryService.select("eu_bill").eq("period_agent_id", billPeriodAgentInsertMap.id).count();
    if (periodAgentBillCount == 0) {
      $.queryService.delete("eu_bill_period_agent").eq("id", billPeriodAgentInsertMap.id).execute();
    }else {
      var periodAgentIdSet = new java.util.HashSet();
      periodAgentIdSet.add(billPeriodAgentInsertMap.id);
      common.updateEuPeriodAgentStatus($, periodAgentIdSet);
    }
  }else {
    throw 'Invalid deletion flag ['+ billHeadMap.is_delete +']'
    // throw '错误的删除标识['+ billHeadMap.is_delete +']'
  }
}

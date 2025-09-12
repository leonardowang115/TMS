function logmsg(msg) {
    common.getLogger("**********bill_actions.js**********").info(msg);
}

var StringBuilder = Java.type("java.lang.StringBuilder");
var HSSFSheet = Java.type("org.apache.poi.hssf.usermodel.HSSFSheet");
var HSSFRow =Java.type("org.apache.poi.hssf.usermodel.HSSFRow");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var HSSFFont =Java.type("org.apache.poi.hssf.usermodel.HSSFFont");
var HSSFDataFormat =Java.type("org.apache.poi.hssf.usermodel.HSSFDataFormat");
var HSSFCellStyle =Java.type("org.apache.poi.hssf.usermodel.HSSFCellStyle");
var HSSFCell =Java.type("org.apache.poi.hssf.usermodel.HSSFCell");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var CellRangeAddress =Java.type("org.apache.poi.ss.util.CellRangeAddress");
var RegionUtil = Java.type("org.apache.poi.ss.util.RegionUtil");
var CellRangeAddressList = Java.type("org.apache.poi.ss.util.CellRangeAddressList");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");
var HSSFPalette=Java.type("org.apache.poi.hssf.usermodel.HSSFPalette");
var HSSFColor =Java.type("org.apache.poi.hssf.util.HSSFColor");

// 欧洲费用项基础数据导入
actions.eu_cost_type_import_action = function ($, namespace, request, response) {
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var responseMessage = '';
  var wrongCount = 0;
  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    // throw 'No data read'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noDataRead");
  }
  logmsg("==================rows=============" + rows);

  //一、获取用于下文校验的基础数据和声明必要变量
  //1、获取现有费用项基础数据
  var sysDataList = $.queryService.select("eu_cost_type").findAll();
  var sysDataMap = common.hashMap();//系统数据重复校验变量
  var fieldNameCheckMap = common.hashMap();//账单字段名校验
  var fileFieldNameCheckMap = common.hashMap();//导入文件的账单字段名校验
  var fieldNameCreateMap = common.hashMap();//账单字段名更新
  var agentDataMap = common.hashMap();
  var billTypeChoiceList = $.queryService.select("choice").eq("category", "bill_type_eumu").findAll();
  var billTypeChoiceMap = common.hashMap();
  for (var i = 0; i < billTypeChoiceList.length; i++) {
    billTypeChoiceMap.put(billTypeChoiceList[i].value.toString().toUpperCase(), billTypeChoiceList[i].value)
  }
  for (var i = 0; i < sysDataList.length; i++) {
    var sysData = sysDataList[i]
    var sysDataKey = sysData.rate_item + '-' + sysData.bill_type.toString().toUpperCase() + '-' + (common.isNullOrEmpty(sysData.agent_username) ? 'null' : sysData.agent_username);
    sysDataMap.put(sysDataKey, sysData);

    if (!common.isNullOrEmpty(sysData.field_name)) {
      fieldNameCheckMap.put(sysData.rate_item, sysData.field_name)
    }
  }
  //2、声明变量
  var rateItemCheckRepeat = common.hashMap();//检查文件中是否有重复数据：费用名称(英文名)+账单类型+货代名称
  var insertList = common.arrayList();
  //二、循环导入的数据分批处理
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i].header
    var rowNum = row._row_num + 1;
    var rowMessage = ''
    //1、导入数据检查
    var rate_item = row.rate_item;
    var rate_item_name = row.rate_item_name;
    var field_name = row.field_name;
    var cost_categories = row.cost_categories;
    var accessorial_code = row.accessorial_code;
    var erp_cost_categories = row.erp_cost_categories;
    var agent_username = row.agent_username;
    var bill_type_label = row.bill_type_label;
    var bill_type = row.bill_type;


    //1.1、非空数据检查
    if (common.isNullOrEmpty(row.rate_item)) {
      // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '费用项名称不能为空'
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.rateItemCannotBeEmpty");
    }
    if (common.isNullOrEmpty(row.bill_type)) {
      // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单类型不能为空'
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.billTypeCannotBeEmpty");
    }else {
      if (!billTypeChoiceMap[row.bill_type.toString().toUpperCase()]) {
        // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单类型['+ row.bill_type +']填写错误'
        var args =[row.bill_type];
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.billTypeWrong", args, "默认内容");
      }else {
        row.bill_type = billTypeChoiceMap.get(row.bill_type.toString().toUpperCase());
      }
    }

    //1.2、账单字段名校验
    if (common.isNullOrEmpty(row.field_name)) {
      //1.2.1、导入文件中未填写字段名，则使用系统已维护的信息
      row.field_name = fieldNameCheckMap.get(row.rate_item)
    }else {
      var sysFieldName = fieldNameCheckMap.get(row.rate_item)
      if (!common.isNullOrEmpty(sysFieldName) && sysFieldName != row.field_name) {
        //1.2.2、导入文件中填写的字段名，和系统不一致
        // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单字段名['+ row.field_name +']同系统中维护的字段名['+ sysFieldName +']不一致，请以系统数据为准'
        var args =[row.field_name, sysFieldName];
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.fieldNameWrong1", args, "默认内容");
      }else {
        if (common.isNullOrEmpty(sysFieldName)) {
          //1.2.3、导入文件填写了字段名，但系统中不存在，则记录，后续统一更新
          if (!fieldNameCreateMap[row.rate_item]) {
            fieldNameCreateMap.put(row.rate_item, row.field_name)
            fileFieldNameCheckMap.put(row.rate_item, rowNum)
          }else {
            //继续校验导入文件中是否存在不一致的情况
            if (row.field_name != fieldNameCreateMap.get(row.rate_item)) {
              // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单字段名['+ row.field_name +']同导入文件第['+ fileFieldNameCheckMap.get(row.rate_item) +']行的同名费用项填写的信息不一致'
              var args =[row.field_name, fileFieldNameCheckMap.get(row.rate_item)];
              rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.fieldNameWrong2", args, "默认内容")
            }
          }
        }
      }
    }

    //1.3、承运商信息
    if (!common.isNullOrEmpty(row.agent_username)) {
      row.agentName = row.agent_username
      if (row.agent_username.indexOf("HIH") >= 0) {
        row.agentName = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
        row.agent_username = "HIH";
      }else if (row.agent_username.indexOf("VMR") >= 0) {
        row.agentName = "Van Moer";
        row.agent_username = "VMR";
      }else if (row.agent_username.indexOf("OOCL") >= 0) {
        row.agentName = "OOCL Lo";
        row.agent_username = "OOCL";
      }else if (row.agent_username.indexOf("EASYSENT") >= 0) {
          row.agentName = "EASYSENT";
          row.agent_username = "EASYSENT";
      }else {
        // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '暂不支持接收['+ row.agent_username +']的费用项数据';
        var args =[row.agent_username];
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToHand", args, "默认内容");
      }
      if (!agentDataMap[row.agentName]) {
        var agent = common.get_agent_by_name($, row.agentName);
        if (agent.sucess) {
          var map = common.hashMap();
          map.put("agent_id", agent.agent_id);//货代ID
          map.put("agent_name", agent.agent_name);//货代简称
          row.agent_id = agent.agent_id
          row.agent_name = agent.agent_name
          agentDataMap.put(row.agentName, map);
        }else {
          // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '未查询到有效的承运商信息['+ row.agent_username +']';
          var args =[row.agent_username];
          rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noActiveAgent", args, "默认内容");
        }
      }else {
        row.agent_id = agentDataMap.get(row.agentName).agent_id
        row.agent_name = agentDataMap.get(row.agentName).agent_name
      }
    }

    //1.4、检查是否存在重复数据
    if (!common.isNullOrEmpty(row.rate_item) && !common.isNullOrEmpty(row.bill_type)) {
      var fileDataKey = row.rate_item + '-' + row.bill_type.toString().toUpperCase() + '-' + (common.isNullOrEmpty(row.agent_username) ? 'null' : row.agent_username);
      if (!rateItemCheckRepeat[fileDataKey]) {
        rateItemCheckRepeat.put(fileDataKey, rowNum);
        //a、检查系统中是否有重复费用项数据
        if (sysDataMap[fileDataKey]) {
          // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '数据【费用名称['+ row.rate_item+ ']+账单类型['+ row.bill_type +']'+ (common.isNullOrEmpty(row.agent_id) ? '' : (' + Carrier ['+ row.agent_name +']')) +'】已存在系统中，请在系统中编辑信息'

          var args =[row.rate_item, row.bill_type, (common.isNullOrEmpty(row.agent_id) ? '' : (' + Carrier ['+ row.agent_name +']'))];
          rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatEuRateItemBillData", args, "默认内容");
        }
      }else {
        //b、文件中有重复费用项数据
        // rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '数据同第['+ rateItemCheckRepeat[fileDataKey] +']行的业务数据重复'

        var args =[rateItemCheckRepeat[fileDataKey]];
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatDataByRow", args, "默认内容")
      }
    }

    //2、其他数据处理
    row.put("data_source", "input");

    //3、信息拼接
    if (rowMessage == '') {
      insertList.add(row)
    }else {
      // responseMessage = responseMessage + '第['+ rowNum +']行的' + rowMessage + ';';
      var args =[rowNum];
      responseMessage = responseMessage + $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.euBillRow", args, "默认内容") + rowMessage + ';';
      wrongCount++;
    }
  }


  //三、插入数据及账单字段名更新
  if (insertList.length > 0) {
    $.queryService.batchInsert("eu_cost_type", insertList);
  }
  for (var key in fieldNameCreateMap) {
    $.queryService.create("eu_cost_type").eq("rate_item", key).set("rate_item", fieldNameCreateMap.get(key)).update();
  }

  // responseMessage = (responseMessage=='') ? '导入成功' : responseMessage;
  responseMessage = (responseMessage=='') ? $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.importSuccess") : responseMessage;
  var responseCode = (responseMessage=='') ? 'none' : 'error';
  response.code = responseCode;
  response.message = responseMessage;
}

//欧洲账期跳转欧洲账单界面
actions.euPeriodViewBillSearch = function($,namespace, request, response) {
  var aux = request.body.aux;
  var rows = request.body.selectedRows;

  if (rows.length <= 0) {
    // throw '出错，请刷新后重试'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorForRefresh");
  }
  if (rows.length > 0) {
    common.openEuBillSearch($, request, response, rows)
  }
}

//按条件跳转欧洲账单界面
common.openEuBillSearch = function($, request, response, euPeriodList){
  logmsg("=========openEuBillSearch=====start=====")
  //1、数据不能为空校验
  if (euPeriodList.length <= 0) {
    // throw '无账期数据，无法查看'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noPeriodView");
  }
  //2、构造跳转url
  var logwireHost = common.get_preference($,'LogwireHost', '');
  var otmHost = common.get_preference($, "Phase5Host", "");
  var url_list = common.arrayList();
  for (var i = 0; i < euPeriodList.length; i++) {
    var url = "https://otms.trinasolar.com/#/l/eu_bill_search?periodId="+ euPeriodList[i].id;
    if (otmHost.indexOf('otms.trinasolar')<0) {
      var url = "https://otmuat.trinasolar.com/#/l/eu_bill_search?periodId="+ euPeriodList[i].id;
    }
    var url_map = common.hashMap();
    url_map.put("url",url);
    url_list.add(url_map);
  }
  logmsg("============url_list============" + url_list);
  response.setCode('open')
  if (url_list.length ==1) {
      response.appendData(url_list[0])
  }else if (url_list.length > 1) {
      response.appendData(url_list)
      for (var i = 0; i < url_list.length-1; i++) {
          response.appendCode('open')
      }
  }
  logmsg("=========openEuBillSearch======end======")
}

// 欧洲账单导入
actions.eu_bill_import_action = function ($, namespace, request, response) {
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var aux = request.body.aux;//获取从excel导入的数据
  logmsg("==================rows=====2========" + rows);
  logmsg("==================aux=====2========" + aux);
  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    // throw 'No data read'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noDataRead");
  }

  //一、获取初始配置数据：
  var checkMap = common.hashMap();
  common.getInBillSaveCheckMap($, checkMap)

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    //导入数据处理为接口数据
    var newDataRow = common.importDataToInterfaceData($, row);
    logmsg("================newDataRow=================" + newDataRow);
    var dataCreateMap = common.createBillMap($, newDataRow, checkMap);
    logmsg("================dataCreateMap=================" + dataCreateMap);
    if (dataCreateMap.failFlag == 'F') {
      logmsg("================dataCreateMap.failFlag============1=====" + dataCreateMap.failFlag);
      throw dataCreateMap.failMessage;
    }
    logmsg("================dataCreateMap.failFlag============2=====" + dataCreateMap.failFlag);
    common.handEuBillData($, dataCreateMap, 'input')
  }

  response.message = 'success';
  response.code = 'none';
}

common.importDataToInterfaceData = function($, row) {
  var headTitleMap = common.getEuBillHeadTitleMap($);
  var newDataRow = common.hashMap();
  newDataRow.put("isDelete", '0')

  var lineList = common.arrayList();
  for (var key in row) {
    if (!common.isNullOrEmpty(key)) {
      var rowValue = row.get(key)
      if (headTitleMap[key.toUpperCase()]) {
        newDataRow.put(headTitleMap[key.toUpperCase()], rowValue)
      }else {
        if (key != '_file_Name' && key != '_row_data' && key != '_row_num') {
          var lineMap = common.hashMap();
          lineMap.put("isLineDelete", "0");
          lineMap.put("rateItem", key);
          lineMap.put("cost", rowValue);
          lineMap.put("currency", row.get("currency"));
          lineMap.put("lineFiles", null);
          lineList.add(lineMap);
        }
      }
    }
  }

  newDataRow.put("line", lineList);

  return newDataRow;
}

common.getEuBillHeadTitleMap = function($){
  var headTitleMap = common.hashMap();
  // headTitleMap.put("isDelete", '1')
  headTitleMap.put("Inter-Company PO Number".toUpperCase(), "InterCompanyPoNumber");//销售PI
  headTitleMap.put("HIH NO. - PI NO".toUpperCase(), "InterCompanyPoNumber");//销售PI
  headTitleMap.put("HIH NO. - PI NO ".toUpperCase(), "InterCompanyPoNumber");//销售PI
  headTitleMap.put("PI number".toUpperCase(), "customerPiNumber");//合同号
  headTitleMap.put("TSW Order No. - CUST PI NO".toUpperCase(), "customerPiNumber");//合同号
  headTitleMap.put("TSW Order No. - CUST PI NO ".toUpperCase(), "customerPiNumber");//合同号
  headTitleMap.put("Unloading pal".toUpperCase(), "unloadingPal");//卸货托盘数量
  headTitleMap.put("Total handling".toUpperCase(), "totalHandling");//操作费总计
  headTitleMap.put("Total EUR".toUpperCase(), "totalAmount");//金额总计
  headTitleMap.put("Total".toUpperCase(), "totalAmount");//金额总计
  headTitleMap.put("Amount".toUpperCase(), "totalAmount");//金额总计
  headTitleMap.put("Total Storage".toUpperCase(), "totalStorage");//存储费总计
  headTitleMap.put("Total cumulated".toUpperCase(), "totalCumulated");//截至当前的累计金额
  headTitleMap.put("Total Trucking".toUpperCase(), "totalTrucking");//总运输费用
  headTitleMap.put("Total EUR/Wp".toUpperCase(), "totalEurWp");//每瓦计费
  headTitleMap.put("Cost per watt".toUpperCase(), "costPerWatt");//每瓦计费
  headTitleMap.put("Remarks".toUpperCase(), "remarks");//备注
  headTitleMap.put("Pick-up Month".toUpperCase(), "pickUpMonth");//提货月份 / 取货月份
  headTitleMap.put("doc/container".toUpperCase(), "docContainer");//单证/集装箱
  headTitleMap.put("nr of containers".toUpperCase(), "nrOfContainers");//集装箱数量
  headTitleMap.put("nr of containers ".toUpperCase(), "nrOfContainers");//集装箱数量
  headTitleMap.put("Doc number".toUpperCase(), "docNumber");//单据编号，贷项通知单的唯一识别号
  headTitleMap.put("Bill Type".toUpperCase(), "billType");//账单类型
  headTitleMap.put("Month invoice".toUpperCase(), "billPeriod");//账期
  headTitleMap.put("Invoice month".toUpperCase(), "billPeriod");//账期
  headTitleMap.put("Bill No".toUpperCase(), "billNo");//账单号
  headTitleMap.put("Order No".toUpperCase(), "orderNo");//订单号
  headTitleMap.put("Order Line No".toUpperCase(), "orderLineNo");//订单行号
  headTitleMap.put("Shipment No".toUpperCase(), "shipmentNo");//运单号
  headTitleMap.put("Shipment Line No".toUpperCase(), "shipmentLineNo");//运单行号
  headTitleMap.put("Agent Name".toUpperCase(), "agentName");//货代
  headTitleMap.put("Clearing Company".toUpperCase(), "acSet");
  headTitleMap.put("B/L".toUpperCase(), "blNo");
  headTitleMap.put("B/LNumber".toUpperCase(), "blNo");
  headTitleMap.put("B/L Number".toUpperCase(), "blNo");
  headTitleMap.put("Booking No".toUpperCase(), "bookingNo");
  headTitleMap.put("container nb".toUpperCase(), "containerNo");
  headTitleMap.put("Container No".toUpperCase(), "containerNo");
  headTitleMap.put("batch".toUpperCase(), "batchNo");
  headTitleMap.put("Batch".toUpperCase(), "batchNo");
  headTitleMap.put("Batch Number".toUpperCase(), "batchNo");
  headTitleMap.put("Batch No.".toUpperCase(), "batchNo");
  headTitleMap.put("Shipping Line".toUpperCase(), "shippingLine");
  headTitleMap.put("Channel".toUpperCase(), "channel");
  headTitleMap.put("Product Type".toUpperCase(), "type");
  headTitleMap.put("Power Class".toUpperCase(), "power");
  headTitleMap.put("# of Pallets".toUpperCase(), "pallets");
  headTitleMap.put("Plt Quantity".toUpperCase(), "pallets");
  headTitleMap.put("Pieces Quantity".toUpperCase(), "pcs");
  headTitleMap.put("Pcs".toUpperCase(), "pcs");
  headTitleMap.put("# of pieces".toUpperCase(), "pcs");
  headTitleMap.put("Wattage".toUpperCase(), "ttlWp");
  headTitleMap.put("Watt".toUpperCase(), "ttlWp");
  headTitleMap.put("Warehouse".toUpperCase(), "warehouse");
  headTitleMap.put("WH Code".toUpperCase(), "whCode");
  headTitleMap.put("Location".toUpperCase(), "location");
  headTitleMap.put("Final SO".toUpperCase(), "finalSo");
  headTitleMap.put("ATA".toUpperCase(), "ata");
  headTitleMap.put("Date In WHS".toUpperCase(), "dateInWhs");
  headTitleMap.put("Date Out WHS".toUpperCase(), "dateOutWhs");
  headTitleMap.put("Storage From".toUpperCase(), "storageFrom");
  headTitleMap.put("Storage To".toUpperCase(), "storageTo");
  headTitleMap.put("Storage Cost EUR per pal".toUpperCase(), "storageCostEURPerPal");
  headTitleMap.put("Storage Weeks".toUpperCase(), "storageWeeks");
  headTitleMap.put("Volume".toUpperCase(), "volume");
  headTitleMap.put("Consignee".toUpperCase(), "consignee");
  headTitleMap.put("incoterm".toUpperCase(), "incoTerms");
  headTitleMap.put("Country".toUpperCase(), "country");
  headTitleMap.put("Zip Code".toUpperCase(), "zipCodeDelivery");
  headTitleMap.put("Exchange Rate".toUpperCase(), "exchangeRate");
  headTitleMap.put("Files Download Url".toUpperCase(), "headFiles");
  headTitleMap.put("Currency".toUpperCase(), "currency");
  headTitleMap.put("Waiting hour".toUpperCase(), "waitingHour");
  headTitleMap.put("Extra loading address".toUpperCase(), "extraLoadingAddress");
  headTitleMap.put("Different delivery address".toUpperCase(), "differentDeliveryAddress");
  headTitleMap.put("Cargo Value/ EUR".toUpperCase(), "cargoValueEur");
  return headTitleMap;
}

//适配横排明细信息的方式-暂不使用
common.euBillImportBeforeFuc = function(datas, aux){
  logmsg("===============euBillImportBeforeFuc=========start========")

  logmsg("================datas=================" + common.toJson(datas));
  logmsg("================aux=================" + common.toJson(aux));


	var QueryService = Java.type('logwire.web.service.query.QueryService')
	var applicationContext = Java.type("logwire.core.support.ApplicationContextHelper").getApplicationContext();
	var queryServiceObject =  applicationContext.getBean(QueryService.class);

  //一、原始Excel数据预处理
  if (common.isNullOrEmpty(datas) || datas.length <= 1) {
    // throw '未读取到数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noDataRead");
  }

  var titleRow = datas[0]
  var newDatas = common.arrayList();
  for (var i = 1; i < datas.length; i++) {
    var dataRow = datas[i];
    var map = common.hashMap();
    for (var j = 0; j < dataRow.length; j++) {
      var title = titleRow[j];
      var value = dataRow[j]
      map.put(title, value);
    }
    newDatas.add(map);
  }
  logmsg("================newDatas=================" + newDatas);
  logmsg("================datas.length=================" + datas.length);
  logmsg("================newDatas.length=================" + newDatas.length);

  //二、获取初始配置数据
  var checkMap = common.hashMap();
  common.getInBillSaveCheckMap(null, checkMap, queryServiceObject)
  logmsg("================checkMap=================" + checkMap);

  //三、整理数据结构，调整至接口模式

  logmsg("===============euBillImportBeforeFuc==========end=========")
}

//欧洲账单模板模板下载
servletActions.euBillImportTemplateDownload = function($, queryName, request, httpResponse){
  logger.info("======euBillImportTemplateDownload======开始======")
  //一、数据查询
  var userName = $.userName;
  var userData = $.queryService.select("user").eq("user_gid", userName).findAll();
  var carrierId = null;
  if (!common.isNullOrEmpty(userData) && userData.length > 0) {
    carrierId = userData[0].carrier;
  }
  var euCostTypeDataSelect = $.queryService.select("eu_cost_type");
  if (carrierId) {
    euCostTypeDataSelect.eq("agent_id", carrierId);
  }
  var euCostTypeData = euCostTypeDataSelect.orderBy("agent_name", "DESC").orderBy("bill_type", "DESC").findAll();

  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("导入模板"); //创建sheet1页-总模板
  var sheet2 = workbook.createSheet("费用项清单"); //创建sheet2页-费用项
  var sheet3 = workbook.createSheet("Inbound"); //创建sheet3页-Inbound
  var sheet4 = workbook.createSheet("Outbound"); //创建sheet4页-Outbound
  var sheet5 = workbook.createSheet("Clearance"); //创建sheet5页-Clearance
  var sheet6 = workbook.createSheet("Storage"); //创建sheet6页-Storage
  var sheet7 = workbook.createSheet("Direct"); //创建sheet7页-Direct
  var sheet8 = workbook.createSheet("DDS"); //创建sheet8页-DDS
  var sheet9 = workbook.createSheet("Credit note"); //创建sheet8页-Credit note
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---billPeriod
  sheet1.setColumnWidth(1, 12*256);//列宽---billType
  sheet1.setColumnWidth(2, 12*256);//列宽---billNo
  sheet1.setColumnWidth(3, 12*256);//列宽---agentName
  sheet1.setColumnWidth(4, 12*256);//列宽---channel
  sheet1.setColumnWidth(5, 12*256);//列宽---acSet
  sheet1.setColumnWidth(6, 12*256);//列宽---currency
  sheet1.setColumnWidth(7, 12*256);//列宽---customerPiNumber
  sheet1.setColumnWidth(8, 12*256);//列宽---InterCompanyPoNumber
  sheet1.setColumnWidth(9, 12*256);//列宽---orderNo
  sheet1.setColumnWidth(10, 12*256);//列宽---orderLineNo
  sheet1.setColumnWidth(11, 12*256);//列宽---shipmentNo
  sheet1.setColumnWidth(12, 12*256);//列宽---shipmentLineNo
  sheet1.setColumnWidth(13, 12*256);//列宽---blNo
  sheet1.setColumnWidth(14, 12*256);//列宽---bookingNo
  sheet1.setColumnWidth(15, 12*256);//列宽---containerNo
  sheet1.setColumnWidth(16, 12*256);//列宽---batchNo
  sheet1.setColumnWidth(17, 12*256);//列宽---shippingLine
  sheet1.setColumnWidth(18, 12*256);//列宽---type
  sheet1.setColumnWidth(19, 12*256);//列宽---power
  sheet1.setColumnWidth(20, 12*256);//列宽---pallets
  sheet1.setColumnWidth(21, 12*256);//列宽---pcs
  sheet1.setColumnWidth(22, 12*256);//列宽---ttlWp
  sheet1.setColumnWidth(23, 12*256);//列宽---warehouse
  sheet1.setColumnWidth(24, 12*256);//列宽---ata
  sheet1.setColumnWidth(25, 12*256);//列宽---dateInWhs
  sheet1.setColumnWidth(26, 12*256);//列宽---dateOutWhs
  sheet1.setColumnWidth(27, 12*256);//列宽---storageFrom
  sheet1.setColumnWidth(28, 12*256);//列宽---storageTo
  sheet1.setColumnWidth(29, 12*256);//列宽---storageCostEURPerPal
  sheet1.setColumnWidth(30, 12*256);//列宽---storageWeeks
  sheet1.setColumnWidth(31, 12*256);//列宽---volume
  sheet1.setColumnWidth(32, 12*256);//列宽---consignee
  sheet1.setColumnWidth(33, 12*256);//列宽---incoTerms
  sheet1.setColumnWidth(34, 12*256);//列宽---country
  sheet1.setColumnWidth(35, 12*256);//列宽---zipCodeDelivery
  sheet1.setColumnWidth(36, 12*256);//列宽---exchangeRate
  sheet1.setColumnWidth(37, 12*256);//列宽---headFiles
  sheet1.setColumnWidth(38, 12*256);//列宽---remarks
  sheet1.setColumnWidth(39, 12*256);//列宽---pickUpMonth
  sheet1.setColumnWidth(40, 12*256);//列宽---docNumber
  sheet1.setColumnWidth(41, 12*256);//列宽---docContainer
  sheet1.setColumnWidth(42, 12*256);//列宽---nrOfContainers
  sheet1.setColumnWidth(43, 12*256);//列宽---WaitingHour
  sheet1.setColumnWidth(44, 12*256);//列宽---totalHandling
  sheet1.setColumnWidth(45, 12*256);//列宽---totalAmount
  sheet1.setColumnWidth(46, 12*256);//列宽---totalStorage
  sheet1.setColumnWidth(47, 12*256);//列宽---totalCumulated
  sheet1.setColumnWidth(48, 12*256);//列宽---totalTrucking
  sheet1.setColumnWidth(49, 12*256);//列宽---costPerWatt
  sheet1.setColumnWidth(50, 12*256);//列宽---totalEurWp
  sheet1.setColumnWidth(51, 12*256);//列宽---WH Code
  sheet1.setColumnWidth(52, 12*256);//列宽---Location
  sheet1.setColumnWidth(53, 12*256);//列宽---Final So
  sheet1.setColumnWidth(54, 12*256);//列宽---extraLoadingAddress
  sheet1.setColumnWidth(55, 12*256);//列宽---differentDeliveryAddress
  sheet1.setColumnWidth(56, 12*256);//列宽---cargoValueEur

  sheet2.setColumnWidth(0, 12*256);//列宽---费用名称
  sheet2.setColumnWidth(1, 12*256);//列宽---账单类型
  sheet2.setColumnWidth(2, 12*256);//列宽---承运商

  sheet3.setColumnWidth(0, 12*256);//列宽---Invoice month
  sheet3.setColumnWidth(1, 12*256);//列宽---Bill Type
  sheet3.setColumnWidth(2, 12*256);//列宽---Bill No
  sheet3.setColumnWidth(3, 12*256);//列宽---Agent Name
  sheet3.setColumnWidth(4, 12*256);//列宽---Channel
  sheet3.setColumnWidth(5, 12*256);//列宽---Clearing Company
  sheet3.setColumnWidth(6, 12*256);//列宽---Currency
  sheet3.setColumnWidth(7, 12*256);//列宽---PI number
  sheet3.setColumnWidth(8, 12*256);//列宽---Inter-Company PO Number
  sheet3.setColumnWidth(9, 12*256);//列宽---Shipping Line
  sheet3.setColumnWidth(10, 12*256);//列宽---B/LNumber
  sheet3.setColumnWidth(11, 12*256);//列宽---Date In WHS
  sheet3.setColumnWidth(12, 12*256);//列宽---WH Code
  sheet3.setColumnWidth(13, 12*256);//列宽---Location
  sheet3.setColumnWidth(14, 12*256);//列宽---Power Class
  sheet3.setColumnWidth(15, 12*256);//列宽---container nb
  sheet3.setColumnWidth(16, 12*256);//列宽---# of Pallets
  sheet3.setColumnWidth(17, 12*256);//列宽---Pcs
  sheet3.setColumnWidth(18, 12*256);//列宽---Wattage
  sheet3.setColumnWidth(19, 12*256);//列宽---Batch Number
  sheet3.setColumnWidth(20, 12*256);//列宽---Product Type
  sheet3.setColumnWidth(21, 12*256);//列宽---Haulage
  sheet3.setColumnWidth(22, 12*256);//列宽---ADMIN
  sheet3.setColumnWidth(23, 12*256);//列宽---Scanning
  sheet3.setColumnWidth(24, 12*256);//列宽---Unloading pal
  sheet3.setColumnWidth(25, 12*256);//列宽---Total handling
  sheet3.setColumnWidth(26, 12*256);//列宽---Demurrage
  sheet3.setColumnWidth(27, 12*256);//列宽---Detention
  sheet3.setColumnWidth(28, 12*256);//列宽---Total
  sheet3.setColumnWidth(29, 12*256);//列宽---Cost per watt
  sheet3.setColumnWidth(30, 12*256);//列宽---Remarks

  sheet4.setColumnWidth(0, 12*256);//列宽---Month invoice
  sheet4.setColumnWidth(1, 12*256);//列宽---Bill Type
  sheet4.setColumnWidth(2, 12*256);//列宽---Bill No
  sheet4.setColumnWidth(3, 12*256);//列宽---Agent Name
  sheet4.setColumnWidth(4, 12*256);//列宽---Channel
  sheet4.setColumnWidth(5, 12*256);//列宽---Clearing Company
  sheet4.setColumnWidth(6, 12*256);//列宽---Currency
  sheet4.setColumnWidth(7, 12*256);//列宽---TSW Order No. - CUST PI NO
  sheet4.setColumnWidth(8, 12*256);//列宽---HIH NO. - PI NO
  sheet4.setColumnWidth(9, 12*256);//列宽---batch
  sheet4.setColumnWidth(10, 12*256);//列宽---Power Class
  sheet4.setColumnWidth(11, 12*256);//列宽---Consignee
  sheet4.setColumnWidth(12, 12*256);//列宽---Pieces Quantity
  sheet4.setColumnWidth(13, 12*256);//列宽---Plt Quantity
  sheet4.setColumnWidth(14, 12*256);//列宽---Pick-up Month
  sheet4.setColumnWidth(15, 12*256);//列宽---Watt
  sheet4.setColumnWidth(16, 12*256);//列宽---Country
  sheet4.setColumnWidth(17, 12*256);//列宽---Zip Code
  sheet4.setColumnWidth(18, 12*256);//列宽---WH Code
  sheet4.setColumnWidth(19, 12*256);//列宽---Location
  sheet4.setColumnWidth(20, 12*256);//列宽---Incoterm
  sheet4.setColumnWidth(21, 12*256);//列宽---Total Trucking
  sheet4.setColumnWidth(22, 12*256);//列宽---Total Storage
  sheet4.setColumnWidth(23, 12*256);//列宽---Total
  sheet4.setColumnWidth(24, 12*256);//列宽---Cost per watt
  sheet4.setColumnWidth(25, 12*256);//列宽---Remarks

  sheet5.setColumnWidth(0	, 12*256);//列宽---	Invoice Month
  sheet5.setColumnWidth(1	, 12*256);//列宽---	Bill Type
  sheet5.setColumnWidth(2	, 12*256);//列宽---	Bill No
  sheet5.setColumnWidth(3	, 12*256);//列宽---	Agent Name
  sheet5.setColumnWidth(4	, 12*256);//列宽---	Channel
  sheet5.setColumnWidth(5	, 12*256);//列宽---	Clearing Company
  sheet5.setColumnWidth(6	, 12*256);//列宽---	Currency
  sheet5.setColumnWidth(7	, 12*256);//列宽---	PI number
  sheet5.setColumnWidth(8	, 12*256);//列宽---	B/L Number
  sheet5.setColumnWidth(9	, 12*256);//列宽---	doc/container
  sheet5.setColumnWidth(10	, 12*256);//列宽---	nr of containers
  sheet5.setColumnWidth(11	, 12*256);//列宽---	price
  sheet5.setColumnWidth(12	, 12*256);//列宽---	Remarks

  sheet6.setColumnWidth(0, 12*256);//列宽---Invoice Month
  sheet6.setColumnWidth(1, 12*256);//列宽---Bill Type
  sheet6.setColumnWidth(2, 12*256);//列宽---Bill No
  sheet6.setColumnWidth(3, 12*256);//列宽---Agent Name
  sheet6.setColumnWidth(4, 12*256);//列宽---Channel
  sheet6.setColumnWidth(5, 12*256);//列宽---Clearing Company
  sheet6.setColumnWidth(6, 12*256);//列宽---Currency
  sheet6.setColumnWidth(7, 12*256);//列宽---PI number
  sheet6.setColumnWidth(8, 12*256);//列宽---B/L
  sheet6.setColumnWidth(9, 12*256);//列宽---Container No
  sheet6.setColumnWidth(10, 12*256);//列宽---Batch No.
  sheet6.setColumnWidth(11, 12*256);//列宽---Product Type
  sheet6.setColumnWidth(12, 12*256);//列宽---Power Class
  sheet6.setColumnWidth(13, 12*256);//列宽---# of Pallets
  sheet6.setColumnWidth(14, 12*256);//列宽---# of pieces
  sheet6.setColumnWidth(15, 12*256);//列宽---Wattage
  sheet6.setColumnWidth(16, 12*256);//列宽---Warehouse
  sheet6.setColumnWidth(17, 12*256);//列宽---Date in WHS
  sheet6.setColumnWidth(18, 12*256);//列宽---Date Out WHS
  sheet6.setColumnWidth(19, 12*256);//列宽---Location
  sheet6.setColumnWidth(20, 12*256);//列宽---WH Code
  sheet6.setColumnWidth(21, 12*256);//列宽---Storage From
  sheet6.setColumnWidth(22, 12*256);//列宽---Storage To
  sheet6.setColumnWidth(23, 12*256);//列宽---Storage Cost EUR per pal
  sheet6.setColumnWidth(24, 12*256);//列宽---Storage Weeks
  sheet6.setColumnWidth(25, 12*256);//列宽---Volume
  sheet6.setColumnWidth(26, 12*256);//列宽---Total EUR
  sheet6.setColumnWidth(27, 12*256);//列宽---Total EUR/Wp
  sheet6.setColumnWidth(28, 12*256);//列宽---Remarks
  sheet6.setColumnWidth(29, 12*256);//列宽---Total cumulated



  sheet9.setColumnWidth(0, 12*256);//列宽---Invoice Month
  sheet9.setColumnWidth(1, 12*256);//列宽---Bill Type
  sheet9.setColumnWidth(2, 12*256);//列宽---Bill No
  sheet9.setColumnWidth(3, 12*256);//列宽---Agent Name
  sheet9.setColumnWidth(4, 12*256);//列宽---Channel
  sheet9.setColumnWidth(5, 12*256);//列宽---Clearing Company
  sheet9.setColumnWidth(6, 12*256);//列宽---Currency
  sheet9.setColumnWidth(7, 12*256);//列宽---PI number

  sheet9.setColumnWidth(8, 12*256);//列宽---Doc number
  sheet9.setColumnWidth(9, 12*256);//列宽---Amount
  sheet9.setColumnWidth(10, 12*256);//列宽---Batch
  sheet9.setColumnWidth(11, 12*256);//列宽---Remarks

  //三、设置style
  //四、填充数据
    // a、首行数据标题
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["Invoice month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", "PI number", "Inter-Company PO Number", "Order No", "Order Line No", "Shipment No", "Shipment Line No", "B/L Number", "Booking No", "Container No", "Batch No.", "Shipping Line", "Product Type", "Power Class", "Plt Quantity", "Pcs", "Watt", "Warehouse", "ATA", "Date In WHS", "Date Out WHS", "Storage From", "Storage To", "Storage Cost EUR per pal", "Storage Weeks", "Volume", "Consignee", "incoterm", "Country", "Zip Code", "Exchange Rate", "Files Download Url", "Remarks", "Pick-up Month", "Doc number", "doc/container", "nr of containers ", "Waiting hour", "Total handling", "Total", "Total Storage", "Total cumulated", "Total Trucking", "Cost per watt", "Total EUR/Wp", "WH Code", "Location", "Final So", "Cargo Value/ EUR", "Extra loading address", "Different delivery address"];
  var cell0Value_count = 0;
  var cell0Style1 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = common.createCellStyleCommonFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if (cell0Value == 'Invoice month' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'PI number') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })

  // b、sheet2首行标题数据
  var sheet2row0 = sheet2.createRow(0);  //第一行
  var sheet2cell0Value_list = ["Rate Item", "Bill Type", "Agent Name"];
  var sheet2cell0Value_count = 0;
  sheet2cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet2row0.createCell(sheet2cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style2);
    row0_cell.setCellValue(cell0Value);
    sheet2cell0Value_count++;
  })
  // c、sheet2填充数据
  if (euCostTypeData.length > 0) {
    var value_title_list = ["rate_item", "bill_type", "agent_name"];
    var rowNum = 1;
    for (var i = 0; i < euCostTypeData.length; i++) {
      // 创建数据行对象
      var rown = sheet2.createRow(rowNum);
      // 根据顺序设置style及填写数据
      for (var k = 0; k < value_title_list.length; k++) {
        var rown_cellk = rown.createCell(k);
        rown_cellk.setCellStyle(cell0Style1);
        var value = common.isNullOrEmpty(euCostTypeData[i].get(value_title_list[k])) ? '' : euCostTypeData[i].get(value_title_list[k]).toString();
        rown_cellk.setCellValue(value);
      }
      rowNum++;
    }
  }

    // c、sheet3数据标题
  var sheet3row0 = sheet3.createRow(0);  //第一行
  var sheet3cell0Value_list = ["Invoice month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", 'PI number', "Inter-Company PO Number", "Shipping Line", "B/LNumber", "Date In WHS", "WH Code", "Location", "Power Class", "container nb", "# of Pallets", "Pcs", "Wattage", "Batch Number", "Product Type", " Haulage ", "ADMIN", "Scanning", "Unloading pal", "Total handling", "Demurrage", "Detention", "Total", "Cost per watt", "Remarks"];
  var sheet3cell0Value_count = 0;
  sheet3cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet3row0.createCell(sheet3cell0Value_count);  //第一行-列
    if (cell0Value == 'Invoice month' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'PI number') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    sheet3cell0Value_count++;
  })

    // d、sheet4数据标题
  var sheet4row0 = sheet4.createRow(0);  //第一行
  var sheet4cell0Value_list = ["Month invoice", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", "TSW Order No. - CUST PI NO ", "HIH NO. - PI NO ", "batch", "Power Class", "Consignee", "Pieces Quantity", "Plt Quantity", "Pick-up Month", "Watt", "Country", "Zip Code", "WH Code", "Location", "Incoterm", "Total Trucking", "Total Storage", "Total", "Cost per watt", "Remarks"];
  var sheet4cell0Value_count = 0;
  sheet4cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet4row0.createCell(sheet4cell0Value_count);  //第一行-列
    if (cell0Value == 'Month invoice' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'TSW Order No. - CUST PI NO ') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    sheet4cell0Value_count++;
  })

    // e、sheet5数据标题
  var sheet5row0 = sheet5.createRow(0);  //第一行
  var sheet5cell0Value_list = ["Invoice Month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", "PI number", "B/L Number", "doc/container", "nr of containers ", "price", "Remarks"];
  var sheet5cell0Value_count = 0;
  sheet5cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet5row0.createCell(sheet5cell0Value_count);  //第一行-列
    if (cell0Value == 'Invoice Month' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'PI number') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    sheet5cell0Value_count++;
  })

    // e、sheet6数据标题
  var sheet6row0 = sheet6.createRow(0);  //第一行
  var sheet6cell0Value_list = ["Invoice Month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", "PI number", "B/L", "Container No", "Batch No.", "Product Type", "Power Class", "# of Pallets", "# of pieces", "Wattage", "Warehouse", "Date in WHS", "Date Out WHS", "Location", "WH Code", "Storage From", "Storage To", "Storage Cost EUR per pal", "Storage Weeks", "Volume", "Total EUR", "Total EUR/Wp", "Remarks", "Total cumulated"];
  var sheet6cell0Value_count = 0;
  sheet6cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet6row0.createCell(sheet6cell0Value_count);  //第一行-列
    if (cell0Value == 'Invoice Month' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'PI number') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    sheet6cell0Value_count++;
  })

    // f、sheet9数据标题
  var sheet9row0 = sheet9.createRow(0);  //第一行
  var sheet9cell0Value_list = ["Invoice Month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", "PI number", "Doc number", "Amount", "Batch", "Remarks"];
  var sheet9cell0Value_count = 0;
  sheet9cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet9row0.createCell(sheet9cell0Value_count);  //第一行-列
    if (cell0Value == 'Invoice Month' || cell0Value == 'Bill Type' || cell0Value == 'Bill No' || cell0Value == 'Agent Name' || cell0Value == 'Channel' || cell0Value == 'Clearing Company' || cell0Value == 'Currency' || cell0Value == 'PI number') {
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    sheet9cell0Value_count++;
  })

  //冻结第一行
  sheet1.createFreezePane(0, 0);
  sheet2.createFreezePane(0, 0);
  sheet3.createFreezePane(0, 0);
  sheet4.createFreezePane(0, 0);
  sheet5.createFreezePane(0, 0);
  sheet6.createFreezePane(0, 0);
  // sheet7.createFreezePane(0, 0);
  // sheet8.createFreezePane(0, 0);
  sheet9.createFreezePane(0, 0);

  //五、导出
  // var nowDate = new Date()
  // var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
  // var nowDateTime = nowDate.getTime()

  var fileName = "euBillImportTemplate.xls"
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======euBillImportTemplateDownload======结束======")
}
servletActions.euBillImportTemplateDownload.action="euBillImportTemplateDownload"
servletActions.euBillImportTemplateDownload.transaction = true
servletActions.euBillImportTemplateDownload.transactionTimeout = 30000


//欧洲账期agent跳转欧洲账期界面
actions.euPeriodAgentViewPeriodSearch = function($,namespace, request, response) {
  var aux = request.body.aux;
  var rows = request.body.selectedRows;

  if (rows.length <= 0) {
    // throw '出错，请刷新后重试'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorForRefresh");
  }
  if (rows.length > 0) {
    common.openEuPeriodSearch($, request, response, rows)
  }
}

//按条件跳转欧洲账期界面
common.openEuPeriodSearch = function($, request, response, euPeriodAgentList){
  logmsg("=========openEuPeriodSearch=====start=====")
  //1、数据不能为空校验
  if (euPeriodAgentList.length <= 0) {
    // throw '无账期数据，无法查看'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noPeriodView");
  }
  //2、构造跳转url
  var logwireHost = common.get_preference($,'LogwireHost', '');
  var otmHost = common.get_preference($, "Phase5Host", "");
  var url_list = common.arrayList();
  for (var i = 0; i < euPeriodAgentList.length; i++) {
    var url = "https://otms.trinasolar.com/#/l/eu_period_search?periodAgentId="+ euPeriodAgentList[i].id;
    if (otmHost.indexOf('otms.trinasolar')<0) {
      var url = "https://otmuat.trinasolar.com/#/l/eu_period_search?periodAgentId="+ euPeriodAgentList[i].id;
    }
    var url_map = common.hashMap();
    url_map.put("url",url);
    url_list.add(url_map);
  }
  logmsg("============url_list============" + url_list);
  response.setCode('open')
  if (url_list.length ==1) {
      response.appendData(url_list[0])
  }else if (url_list.length > 1) {
      response.appendData(url_list)
      for (var i = 0; i < url_list.length-1; i++) {
          response.appendCode('open')
      }
  }
  logmsg("=========openEuPeriodSearch======end======")
}

//欧洲账期agent纬度-打开修改附件的panel
actions.euPeriodAgentFilesChangeOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length <= 0 || rows.length > 1) {
      // throw '请选择一条账期数据进行操作'
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToHand");
    }
    //构造panel的空数组数据
    var list=$.queryService.select("eu_period_agent_files").eq("period_agent_id",rows[0].id).findAll();
    var count=1;
    list.forEach(function (item) {
        item.put("_TX_CODE","")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'euPeriodAgentFileChangePanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'euPeriodAgentFileChangePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//订单-修改文件提交按钮
actions.euPeriodAgentFileChangePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var attachments=aux.euPeriodAgentFileChangePanel.rows
    var rows=aux.rows

    logmsg("====attachments为"+common.toJson(attachments))
    logmsg("====rows为"+common.toJson(rows))

    var period_agent_id = '';
    var originAttachmentIdList= common.arrayList();
    var newAttachmentList= common.arrayList();
    var filesCount = 0
    for (var i = 0; i < attachments.length; i++) {
      if (common.isNullOrEmpty(attachments[i].attachment)) {
        // throw '请上传附件'
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.pleaseUploadEuBillFile");
      }

      if (!common.isNullOrEmpty(attachments[i]._TX_CODE) && attachments[i]._TX_CODE == 'I') {
        newAttachmentList.add(attachments[i]);
      }else {
        originAttachmentIdList.add(attachments[i].id);
      }
      filesCount++;

      if (!common.isNullOrEmpty(attachments[i].period_agent_id)) {
        period_agent_id =attachments[i].period_agent_id;
      }
    }

    if (period_agent_id == '') {
      for (var i = 0; i < rows.length; i++) {
        if (!common.isNullOrEmpty(rows[i].id)) {
          period_agent_id =rows[i].id;
        }
      }
    }

    var euPeriodAgentList = $.queryService.select("eu_bill_period_agent").eq("id", period_agent_id).findAll();
    if (period_agent_id == '' || euPeriodAgentList.length <= 0) {
      throw 'Error, order not found. Please refresh and try again.'
    }

    if (originAttachmentIdList.length <= 0) {
      $.queryService.delete("eu_period_agent_files").eq("period_agent_id", period_agent_id).execute();
    }else {
      $.queryService.delete("eu_period_agent_files").eq("period_agent_id", period_agent_id).notIn("id", originAttachmentIdList).execute();
    }

    //1、新增附件数据
    for (var i = 0; i < newAttachmentList.length; i++) {
      newAttachmentList[i].put("period_agent_id", euPeriodAgentList[0].id);
    }
    if (newAttachmentList.length > 0) {
      $.queryService.batchInsert("eu_period_agent_files", newAttachmentList);
    }

    //2、更新附件数
    euPeriodAgentList[0].put("files_count", filesCount.toString());
    $.queryService.update("eu_bill_period_agent", euPeriodAgentList[0], "files_count");

    //3、返回信息
    response.code = "none";
    response.message = 'Successfully modified the attachment'
}

// 欧洲账单参数配置-失效启用
actions.active_md_eu_base_data = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        // throw 'pleaseSelectData';
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToHand");
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (!common.isNullOrEmpty(rows[0].is_active)) {
        // 启用
        $.queryService.createUpdate("md_eu_base_data").in("id",ids_list).set("is_active",null).update();
    }else {
        // 失效
        $.queryService.createUpdate("md_eu_base_data").in("id",ids_list).set("is_active","失效").update();
    }
    response.code = 'none';
    response.message = 'success'
}

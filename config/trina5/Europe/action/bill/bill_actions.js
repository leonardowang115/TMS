function logmsg(msg) {
    common.getLogger("**********bill_actions.js**********").info(msg);
}

// 欧洲费用项基础数据导入
actions.eu_cost_type_import_action = function ($, namespace, request, response) {
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var responseMessage = '';
  var wrongCount = 0;
  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    throw '未读取到数据'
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
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '费用项名称不能为空'
    }
    if (common.isNullOrEmpty(row.bill_type)) {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单类型不能为空'
    }else {
      if (!billTypeChoiceMap[row.bill_type.toString().toUpperCase()]) {
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单类型['+ row.bill_type +']填写错误'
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
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单字段名['+ row.field_name +']同系统中维护的字段名['+ sysFieldName +']不一致，请以系统数据为准'
      }else {
        if (common.isNullOrEmpty(sysFieldName)) {
          //1.2.3、导入文件填写了字段名，但系统中不存在，则记录，后续统一更新
          if (!fieldNameCreateMap[row.rate_item]) {
            fieldNameCreateMap.put(row.rate_item, row.field_name)
            fileFieldNameCheckMap.put(row.rate_item, rowNum)
          }else {
            //继续校验导入文件中是否存在不一致的情况
            if (row.field_name != fieldNameCreateMap.get(row.rate_item)) {
              rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '账单字段名['+ row.field_name +']同导入文件第['+ fileFieldNameCheckMap.get(row.rate_item) +']行的同名费用项填写的信息不一致'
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
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '暂不支持接收['+ row.agent_username +']的费用项数据';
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
          rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '未查询到有效的承运商信息['+ row.agent_username +']';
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
          rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '数据【费用名称['+ row.rate_item+ ']+账单类型['+ row.bill_type +']'+ (common.isNullOrEmpty(row.agent_id) ? '' : ('+承运商['+ row.agent_name +']')) +'】已存在系统中，请在系统中编辑信息'
        }
      }else {
        //b、文件中有重复费用项数据
        rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '数据同第['+ rateItemCheckRepeat[fileDataKey] +']行的业务数据重复'
      }
    }

    //2、其他数据处理
    row.put("data_source", "input");

    //3、信息拼接
    if (rowMessage == '') {
      insertList.add(row)
    }else {
      responseMessage = responseMessage + '第['+ rowNum +']行的' + rowMessage + ';';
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

  responseMessage = (responseMessage=='') ? '导入成功' : responseMessage;
  var responseCode = (responseMessage=='') ? 'none' : 'error';
  response.code = responseCode;
  response.message = responseMessage;
}

//欧洲账期跳转欧洲账单界面
actions.euPeriodViewBillSearch = function($,namespace, request, response) {
  var aux = request.body.aux;
  var rows = request.body.selectedRows;

  if (rows.length <= 0) {
    throw '出错，请刷新后重试'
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
    throw '无账期数据，无法查看'
  }
  //2、构造跳转url
  var logwireHost = common.get_preference($,'LogwireHost', '');
  var otmHost = common.get_preference($, "Phase5Host", "");
  var url_list = common.arrayList();
  for (var i = 0; i < euPeriodList.length; i++) {
    var url = "https://otms.trinasolar.com/#/l/eu_bill_search?billPeriod="+ euPeriodList[i].bill_period + "&billType="+ euPeriodList[i].bill_type + "&agentId="+ euPeriodList[i].agent_id
    if (otmHost.indexOf('otms.trinasolar')<0) {
      var url = "https://otmuat.trinasolar.com/#/l/eu_bill_search?billPeriod="+ euPeriodList[i].bill_period + "&billType="+ euPeriodList[i].bill_type + "&agentId="+ euPeriodList[i].agent_id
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
    throw '未读取到数据'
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
  headTitleMap.put("billType".toUpperCase(), "billType");
  headTitleMap.put("billPeriod".toUpperCase(), "billPeriod");
  headTitleMap.put("billNo".toUpperCase(), "billNo");
  headTitleMap.put("orderNo".toUpperCase(), "orderNo");
  headTitleMap.put("agentName".toUpperCase(), "agentName");
  headTitleMap.put("acSet".toUpperCase(), "acSet");
  headTitleMap.put("blNo".toUpperCase(), "blNo");
  headTitleMap.put("bookingNo".toUpperCase(), "bookingNo");
  headTitleMap.put("containerNo".toUpperCase(), "containerNo");
  headTitleMap.put("batchNo".toUpperCase(), "batchNo");
  headTitleMap.put("shippingLine".toUpperCase(), "shippingLine");
  headTitleMap.put("channel".toUpperCase(), "channel");
  headTitleMap.put("type".toUpperCase(), "type");
  headTitleMap.put("power".toUpperCase(), "power");
  headTitleMap.put("pallets".toUpperCase(), "pallets");
  headTitleMap.put("pcs".toUpperCase(), "pcs");
  headTitleMap.put("ttlWp".toUpperCase(), "ttlWp");
  headTitleMap.put("warehouse".toUpperCase(), "warehouse");
  headTitleMap.put("ata".toUpperCase(), "ata");
  headTitleMap.put("dateInWhs".toUpperCase(), "dateInWhs");
  headTitleMap.put("dateOutWhs".toUpperCase(), "dateOutWhs");
  headTitleMap.put("storageFrom".toUpperCase(), "storageFrom");
  headTitleMap.put("storageTo".toUpperCase(), "storageTo");
  headTitleMap.put("storageCostEURPerPal".toUpperCase(), "storageCostEURPerPal");
  headTitleMap.put("storageWeeks".toUpperCase(), "storageWeeks");
  headTitleMap.put("volume".toUpperCase(), "volume");
  headTitleMap.put("consignee".toUpperCase(), "consignee");
  headTitleMap.put("incoTerms".toUpperCase(), "incoTerms");
  headTitleMap.put("country".toUpperCase(), "country");
  headTitleMap.put("zipCodeDelivery".toUpperCase(), "zipCodeDelivery");
  headTitleMap.put("exchangeRate".toUpperCase(), "exchangeRate");
  headTitleMap.put("headFiles".toUpperCase(), "headFiles");
  headTitleMap.put("currency".toUpperCase(), "currency");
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
    throw '未读取到数据'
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

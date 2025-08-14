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

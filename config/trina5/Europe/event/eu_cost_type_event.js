function logmsg(msg) {
    common.getLogger("**********eu_cost_type_event.js**********").info(msg);
}

// 费项基础数据新增前事件
eventHandlers.eu_cost_type_insert_before = function ($, event) {
  var header = event.data.data;
  logmsg("==========header==========" + header)

  var checkDataQuery = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).eq("bill_type", header.bill_type)
  if (common.isNullOrEmpty(header.agent_id)) {
    checkDataQuery.isNull("agent_id");
  }else {
    checkDataQuery.eq("agent_id", header.agent_id);
  }
  var checkDataList = checkDataQuery.findAll();
  if (checkDataList.length > 0) {
    // throw '费用名称['+ header.rate_item+ ']+账单类型['+ header.bill_type +']'+ (common.isNullOrEmpty(header.agent_id) ? '' : (' + Carrier ['+ header.agent_name +']')) +'的数据已存在，请在已有数据中更新信息'

    var args =[header.rate_item,header.bill_type,(common.isNullOrEmpty(header.agent_id) ? '' : (' + Carrier ['+ header.agent_name +']'))];
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatEuRateItemBaseData", args, "默认内容");
  }

  var checkData1 = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).isNotNull("field_name").findAll();
  if (checkData1.length > 0) {
    if (common.isNullOrEmpty(header.field_name)) {
      header.field_name = checkData1[0].field_name
    }else if (header.field_name != checkData1[0].field_name) {
      // throw '费用名称['+ header.rate_item+ ']的对账单字段名已在系统维护['+ checkData1[0].field_name +']，无法新增['+ header.field_name +']的数据'

      var args =[header.rate_item,checkData1[0].field_name,header.field_name];
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatEuRateItemBaseDataCannotInsert", args, "默认内容");
    }
  }
}


// 费项基础数据更新前事件
eventHandlers.eu_cost_type_update_before = function ($, event) {
  var header = event.data.data;
  logmsg("==========header==========" + header)

  var checkDataQuery = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).eq("bill_type", header.bill_type).ne("id", header.id)
  if (common.isNullOrEmpty(header.agent_id)) {
    checkDataQuery.isNull("agent_id");
  }else {
    checkDataQuery.eq("agent_id", header.agent_id);
  }
  var checkDataList = checkDataQuery.findAll();
  if (checkDataList.length > 0) {
    // throw '费用名称['+ header.rate_item+ ']+账单类型['+ header.bill_type +']'+ (common.isNullOrEmpty(header.agent_id) ? '' : (' + Carrier ['+ header.agent_name +']')) +'的数据已存在，请在已有数据中更新信息'

    var args =[header.rate_item,header.bill_type,(common.isNullOrEmpty(header.agent_id) ? '' : (' + Carrier ['+ header.agent_name +']'))];
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatEuRateItemBaseData", args, "默认内容");
  }

  var checkData1 = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).ne("id",header.id).isNotNull("field_name").findAll();
  if (checkData1.length > 0) {
    if (common.isNullOrEmpty(header.field_name)) {
      header.field_name = checkData1[0].field_name
    }else if (header.field_name != checkData1[0].field_name) {
      // throw '费用名称['+ header.rate_item+ ']的对账单字段名已在系统维护['+ checkData1[0].field_name +']，无法更新['+ header.field_name +']的数据'

      var args =[header.rate_item,checkData1[0].field_name,header.field_name];
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.repeatEuRateItemBaseDataCannotUpdate", args, "默认内容");
    }
  }
}

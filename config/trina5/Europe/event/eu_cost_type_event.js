function logmsg(msg) {
    common.getLogger("**********eu_cost_type_event.js**********").info(msg);
}

// 费项基础数据新增前事件
eventHandlers.eu_cost_type_insert_before = function ($, event) {
  var header = event.data.data;
  logmsg("==========header==========" + header)

  var checkData1 = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).findAll();
  var checkData2 = $.queryService.select("eu_cost_type").eq("field_name", header.field_name).findAll();

  if (checkData1.length > 0) {
    throw '费用名称['+ header.rate_item+ ']已存在，请在已有数据中更新信息'
  }
  if (checkData2.length > 0) {
    throw '费用对应账单头字段名['+ header.field_name+ ']已存在，请在已有数据中更新信息'
  }
}


// 费项基础数据更新前事件
eventHandlers.eu_cost_type_update_before = function ($, event) {
  var header = event.data.data;
  logmsg("==========header==========" + header)

  var checkData1 = $.queryService.select("eu_cost_type").eq("rate_item", header.rate_item).ne("id",header.id).findAll();
  var checkData2 = $.queryService.select("eu_cost_type").eq("field_name", header.field_name).ne("id",header.id).findAll();

  if (checkData1.length > 0) {
    throw '费用名称['+ header.rate_item+ ']已存在，请在已有数据中更新信息'
  }
  if (checkData2.length > 0) {
    throw '费用对应账单头字段名['+ header.field_name+ ']已存在，请在已有数据中更新信息'
  }
}

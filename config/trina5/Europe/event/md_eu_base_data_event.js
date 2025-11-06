function logmsg(msg) {
    common.getLogger("**********md_eu_base_data_event.js**********").info(msg);
}

// 欧洲账单系统参数新增前事件
eventHandlers.md_eu_base_data_insert_before = function ($, event) {
  var header = event.data.data.header;
  logmsg("==========header==========" + header)

  if (header.query_type.toString().toUpperCase() == 'AGENT_NAME') {
    header.query_type = 'AGENT_NAME'
    if (common.isNullOrEmpty(header.sou1)) {
      throw '[AGENT_NAME]类型的【源字段A】字段不能为空';
    }

    header.sou1 = header.sou1.toString().toUpperCase();

    var checkDataList = $.queryService.select("md_eu_base_data").eq("query_type", 'AGENT_NAME').eq("sou1", header.sou1).findAll();
    if (checkDataList.length > 0) {
      throw '源字段A为['+ header.sou1 +']的数据已存在，请在已有数据中更新信息'
    }
    //承运商代码正确性检查
    var checkAgentCodeList = $.queryService.select("md_party").eq("code", header.des).findAll();
    if (checkAgentCodeList.length <= 0) {
      throw '根据代码['+ header.des +']未查询到有效的承运商信息'
    }
  }
}

// 欧洲账单系统参数更新前事件
eventHandlers.md_eu_base_data_update_before = function ($, event) {
  var header = event.data.data.header;
  logmsg("==========header==========" + header)

  if (header.query_type.toString().toUpperCase() == 'AGENT_NAME') {
    header.query_type = 'AGENT_NAME'
    if (common.isNullOrEmpty(header.sou1)) {
      throw '[AGENT_NAME]类型的【源字段A】字段不能为空';
    }

    header.sou1 = header.sou1.toString().toUpperCase();

    var checkDataList = $.queryService.select("md_eu_base_data").eq("query_type", 'AGENT_NAME').eq("sou1", header.sou1).ne("id", header.id).findAll();
    if (checkDataList.length > 0) {
      throw '源字段A为['+ header.sou1 +']的数据已存在，请在已有数据中更新信息'
    }
    //承运商代码正确性检查
    var checkAgentCodeList = $.queryService.select("md_party").eq("code", header.des).findAll();
    if (checkAgentCodeList.length <= 0) {
      throw '根据代码['+ header.des +']未查询到有效的承运商信息'
    }
  }
}

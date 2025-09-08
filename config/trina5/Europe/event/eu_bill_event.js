function logmsg(msg) {
    common.getLogger("**********eu_bill_event.js**********").info(msg);
}

// 费项基础数据新增前事件
eventHandlers.eu_bill_delete_before = function ($, event) {
  logmsg("==========eu_bill_delete_before=====start=====")
  var header = event.data.data;
  logmsg("==========header==========" + header)

  var periodBillCount = $.queryService.select("eu_bill").eq("period_id", header.period_id).count();
  if (periodBillCount == 0) {
    $.queryService.delete("eu_bill_period").eq("id", header.period_id).execute();
  }else {
    var periodIdSet = new java.util.HashSet();
    periodIdSet.add(header.period_id);
    common.updateEuPeriodStatus($, periodIdSet);
  }

  var periodAgentBillCount = $.queryService.select("eu_bill").eq("period_agent_id", header.period_agent_id).count();
  if (periodAgentBillCount == 0) {
    $.queryService.delete("eu_bill_period_agent").eq("id", header.period_agent_id).execute();
  }else {
    var periodAgentIdSet = new java.util.HashSet();
    periodAgentIdSet.add(header.period_agent_id);
    common.updateEuPeriodAgentStatus($, periodAgentIdSet);
  }
  logmsg("==========eu_bill_delete_before======end======")
}

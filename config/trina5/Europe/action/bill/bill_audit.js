function logmsg(msg) {
    common.getLogger("**********bill_audit.js**********").info(msg);
}

//欧洲账单-承运商确认
actions.euBillServConfirm = function($,namespace, request, response) {
  logmsg("=============euBillServConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选至少一条账单数据进行确认'
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    periodAgentIdSet.add(rows[i].period_agent_id)
    rows[i].bill_audit_status = 'SERV_APPROVED';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBillServConfirm========end=======")
}

//欧洲账单-物流审批
actions.euBillLogAudit = function($,namespace, request, response) {
  logmsg("=============euBillLogAudit=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var status = aux.status;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账单数据进行确认'
  }
  if (status!=1 && common.isNullOrEmpty(remark)){
    throw '驳回时，请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    periodAgentIdSet.add(rows[i].period_agent_id)
    var bill_audit_status = 'LOG_APPROVED';
    var bill_settlement_stage = 'APPROVED';
    if (status != 1) {
      bill_audit_status = 'LOG_REJECT';
      bill_settlement_stage = 'SER_AUDIT';
    }
    rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
    rows[i].bill_audit_status = bill_audit_status;
    rows[i].bill_settlement_stage = bill_settlement_stage;
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBillLogAudit========end=======")
}

//欧洲账单-反审核
actions.euBillLogAuditBack = function($,namespace, request, response) {
  logmsg("=============euBillLogAuditBack=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账单数据进行确认'
  }
  if (common.isNullOrEmpty(remark)){
    throw '请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    periodAgentIdSet.add(rows[i].period_agent_id)
    rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
    rows[i].bill_audit_status = 'SERV_APPROVED';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBillLogAuditBack========end=======")
}

//欧洲账单/账期-审批后更新账期分类状态公共方法
common.updateEuPeriodStatus = function($, periodIdSet){
  var periodIdList = common.arrayList();
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });

  if (periodIdList.length <= 0) {
    throw '出错，请联系管理员'
  }else {
    var checkPeriodSql = "select t.period_id, sum(case when t.bill_settlement_stage = 'SER_AUDIT' then 1 else 0 end) as serv_count, sum(case when t.bill_settlement_stage = 'LOG_AUDIT' then 1 else 0 end) as log_count, sum(case when t.bill_settlement_stage = 'APPROVED' then 1 else 0 end) as app_count, sum(case when t.bill_settlement_stage = 'PO_CREATED' then 1 else 0 end) as po_count, count(1) as countt from tri_eu_bill t where t.period_id in "+periodIdList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','") + " group by t.period_id";
    logmsg("========checkPeriodSql=======" + checkPeriodSql);
    var checkPeriodList = $.queryService.jdbcTemplate.queryForList(checkPeriodSql)
    logmsg("========checkPeriodList=======" + checkPeriodList);
    var periodUpdateNEW1 = common.arrayList();//未审批-承运商阶段
    var periodUpdateNEW2 = common.arrayList();//未审批-物流阶段
    var periodUpdateNEW3 = common.arrayList();//未审批-承运商/物流阶段
    var periodUpdatePARTIAL1 = common.arrayList();//部分审批-承运商阶段
    var periodUpdatePARTIAL2 = common.arrayList();//部分审批-承运商/物流阶段
    var periodUpdatePARTIAL3 = common.arrayList();//部分审批-物流阶段
    var periodUpdateAPPROVED = common.arrayList();
    var periodUpdatePO = common.arrayList();
    for (var i = 0; i < checkPeriodList.length; i++) {
      var checkPeriod = checkPeriodList[i];
      var serv_count = checkPeriod.serv_count;//承运商审批阶段账单数
      var log_count = checkPeriod.log_count;//物流审批阶段账单数
      var app_count = checkPeriod.app_count;//物流通过账单数
      var po_count = checkPeriod.po_count;//生成PO账单数
      var countt = checkPeriod.countt;//总账单数

      if (serv_count.toString() == countt.toString()) {
        //承运商阶段=总量：未审批-承运商阶段
        periodUpdateNEW1.add(checkPeriod.period_id);
      }else if (log_count.toString() == countt.toString()) {
        //物流阶段=总量：未审批-物流阶段
        periodUpdateNEW2.add(checkPeriod.period_id);
      }else if (app_count.toString() <= 0) {
        //无物流确认通过的、承运商/物流阶段均不等于总量：未审批-承运商/物流阶段
        periodUpdateNEW3.add(checkPeriod.period_id);
      }else if (app_count.toString() > 0 && app_count.toString() != countt.toString()) {
        //有物流确认通过的但不是全部通过
        if (serv_count.toString() > 0 && log_count.toString() <= 0) {
          //有承运商阶段、无物流阶段：部分审批-承运商阶段
          periodUpdatePARTIAL1.add(checkPeriod.period_id);
        }else if (serv_count.toString() > 0 && log_count.toString() > 0) {
          //有承运商阶段、物流阶段：部分审批-承运商/物流阶段
          periodUpdatePARTIAL2.add(checkPeriod.period_id);
        }else if (serv_count.toString() <= 0 && log_count.toString() > 0) {
          //无承运商阶段、有物流阶段：部分审批-物流阶段
          periodUpdatePARTIAL3.add(checkPeriod.period_id);
        }else {
          //无承运商阶段/物流阶段，其他是生成PO的：不可能-报错
          throw 'error. Please contact the administrator.'
        }
      }else if(app_count.toString() == countt.toString()){
        //全部物流通过-已审批
        periodUpdateAPPROVED.add(checkPeriod.period_id);
      }else {
        //全部生成PO-生成PO
        periodUpdatePO.add(checkPeriod.period_id);
      }
    }
    if (periodUpdateNEW1.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateNEW1).set("audit_status", "NEW").set("settlement_stage", "SER_AUDIT").update();
    }
    if (periodUpdateNEW2.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateNEW2).set("audit_status", "NEW").set("settlement_stage", "LOG_AUDIT").update();
    }
    if (periodUpdateNEW3.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateNEW3).set("audit_status", "NEW").set("settlement_stage", "SER_LOG_AUDIT").update();
    }
    if (periodUpdatePARTIAL1.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePARTIAL1).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "SER_AUDIT").update();
    }
    if (periodUpdatePARTIAL2.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePARTIAL2).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "SER_LOG_AUDIT").update();
    }
    if (periodUpdatePARTIAL3.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePARTIAL3).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "LOG_AUDIT").update();
    }
    if (periodUpdateAPPROVED.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateAPPROVED).set("audit_status", "APPROVED").set("settlement_stage", "APPROVED").update();
    }
    if (periodUpdatePO.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePO).set("audit_status", "PO_CREATED").set("settlement_stage", "PO_CREATED").update();
    }
  }
}

//欧洲账单/账期-审批后更新账期状态公共方法
common.updateEuPeriodAgentStatus = function($, periodAgentIdSet){
  var periodAgentIdList = common.arrayList();
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });

  if (periodAgentIdList.length <= 0) {
    throw '出错，请联系管理员'
  }else {
    var checkAgentPeriodSql = "select t.period_agent_id, sum(case when t.bill_settlement_stage = 'SER_AUDIT' then 1 else 0 end) as serv_count, sum(case when t.bill_settlement_stage = 'LOG_AUDIT' then 1 else 0 end) as log_count, sum(case when t.bill_settlement_stage = 'APPROVED' then 1 else 0 end) as app_count, sum(case when t.bill_settlement_stage = 'PO_CREATED' then 1 else 0 end) as po_count, count(1) as countt from tri_eu_bill t where t.period_agent_id in "+periodAgentIdList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','") + " group by t.period_agent_id";
    logmsg("========checkAgentPeriodSql=======" + checkAgentPeriodSql);
    var checkAgentPeriodList = $.queryService.jdbcTemplate.queryForList(checkAgentPeriodSql)
    logmsg("========checkAgentPeriodList=======" + checkAgentPeriodList);
    var periodUpdateNEW1 = common.arrayList();//未审批-承运商阶段
    var periodUpdateNEW2 = common.arrayList();//未审批-物流阶段
    var periodUpdateNEW3 = common.arrayList();//未审批-承运商/物流阶段
    var periodUpdatePARTIAL1 = common.arrayList();//部分审批-承运商阶段
    var periodUpdatePARTIAL2 = common.arrayList();//部分审批-承运商/物流阶段
    var periodUpdatePARTIAL3 = common.arrayList();//部分审批-物流阶段
    var periodUpdateAPPROVED = common.arrayList();
    var periodUpdatePO = common.arrayList();
    for (var i = 0; i < checkAgentPeriodList.length; i++) {
      var checkAgentPeriod = checkAgentPeriodList[i];
      var serv_count = checkAgentPeriod.serv_count;//承运商审批阶段账单数
      var log_count = checkAgentPeriod.log_count;//物流审批阶段账单数
      var app_count = checkAgentPeriod.app_count;//物流通过账单数
      var po_count = checkAgentPeriod.po_count;//生成PO账单数
      var countt = checkAgentPeriod.countt;//总账单数

      if (serv_count.toString() == countt.toString()) {
        //承运商阶段=总量：未审批-承运商阶段
        periodUpdateNEW1.add(checkAgentPeriod.period_agent_id);
      }else if (log_count.toString() == countt.toString()) {
        //物流阶段=总量：未审批-物流阶段
        periodUpdateNEW2.add(checkAgentPeriod.period_agent_id);
      }else if (app_count.toString() <= 0) {
        //无物流确认通过的、承运商/物流阶段均不等于总量：未审批-承运商/物流阶段
        periodUpdateNEW3.add(checkAgentPeriod.period_agent_id);
      }else if (app_count.toString() > 0 && app_count.toString() != countt.toString()) {
        //有物流确认通过的但不是全部通过
        if (serv_count.toString() > 0 && log_count.toString() <= 0) {
          //有承运商阶段、无物流阶段：部分审批-承运商阶段
          periodUpdatePARTIAL1.add(checkAgentPeriod.period_agent_id);
        }else if (serv_count.toString() > 0 && log_count.toString() > 0) {
          //有承运商阶段、物流阶段：部分审批-承运商/物流阶段
          periodUpdatePARTIAL2.add(checkAgentPeriod.period_agent_id);
        }else if (serv_count.toString() <= 0 && log_count.toString() > 0) {
          //无承运商阶段、有物流阶段：部分审批-物流阶段
          periodUpdatePARTIAL3.add(checkAgentPeriod.period_agent_id);
        }else {
          //无承运商阶段/物流阶段，其他是生成PO的：不可能-报错
          throw 'error. Please contact the administrator.'
        }
      }else if(app_count.toString() == countt.toString()){
        //全部物流通过-已审批
        periodUpdateAPPROVED.add(checkAgentPeriod.period_agent_id);
      }else {
        //全部生成PO-生成PO
        periodUpdatePO.add(checkAgentPeriod.period_agent_id);
      }
    }
    if (periodUpdateNEW1.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdateNEW1).set("audit_status", "NEW").set("settlement_stage", "SER_AUDIT").update();
    }
    if (periodUpdateNEW2.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdateNEW2).set("audit_status", "NEW").set("settlement_stage", "LOG_AUDIT").update();
    }
    if (periodUpdateNEW3.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdateNEW3).set("audit_status", "NEW").set("settlement_stage", "SER_LOG_AUDIT").update();
    }
    if (periodUpdatePARTIAL1.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdatePARTIAL1).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "SER_AUDIT").update();
    }
    if (periodUpdatePARTIAL2.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdatePARTIAL2).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "SER_LOG_AUDIT").update();
    }
    if (periodUpdatePARTIAL3.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdatePARTIAL3).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "LOG_AUDIT").update();
    }
    if (periodUpdateAPPROVED.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdateAPPROVED).set("audit_status", "APPROVED").set("settlement_stage", "APPROVED").update();
    }
    if (periodUpdatePO.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdatePO).set("audit_status", "PO_CREATED").set("settlement_stage", "PO_CREATED").update();
    }
  }
}

//欧洲账期分类-承运商确认
actions.euBilPeriodServConfirm = function($,namespace, request, response) {
  logmsg("=============euBilPeriodServConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期分类数据进行确认'
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "SER_AUDIT").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待承运商处理的账单数据'
  }
  for (var i = 0; i < euBillList.length; i++) {
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBilPeriodServConfirm========end=======")
}

//欧洲账期分类-物流审批
actions.euPeriodLogAudit = function($,namespace, request, response) {
  logmsg("=============euPeriodLogAudit=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var status = aux.status;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期分类数据进行审批'
  }
  if (status!=1 && common.isNullOrEmpty(remark)){
    throw '驳回时，请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "LOG_AUDIT").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待物流处理的账单数据'
  }
  for (var i = 0; i < euBillList.length; i++) {
    var bill_audit_status = 'LOG_APPROVED';
    var bill_settlement_stage = 'APPROVED';
    if (status != 1) {
      bill_audit_status = 'LOG_REJECT';
      bill_settlement_stage = 'SER_AUDIT';
    }
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = bill_audit_status;
    euBillList[i].bill_settlement_stage = bill_settlement_stage;
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodLogAudit========end=======")
}

//欧洲账期分类-反审核
actions.euPeriodLogAuditBack = function($,namespace, request, response) {
  logmsg("=============euPeriodLogAuditBack=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期分类数据进行反审核'
  }
  if (common.isNullOrEmpty(remark)){
    throw '请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "APPROVED").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待物流处理的账单数据'
  }

  for (var i = 0; i < euBillList.length; i++) {
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodLogAuditBack========end=======")
}

/**
* 欧洲账单邮件
* emailDataList                     邮件初始数据-附件codeList、agentName、账期
*/
common.euBillEmail = function ($, emailDataList) {
  logmsg("=============euBillEmail=======start=====")
 	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logmsg("======otmHost=====" + otmHost);

  for (var i = 0; i < emailDataList.length; i++) {
    var row = emailDataList[i]
    var agentName = row.agent_name;
    var billPeriod = row.bill_period;
    var filesList = $.queryService.select("eu_period_agent_files").eq("period_agent_id", row.id).findAll();
    var docs = common.arrayList();

    if (filesList.length > 0) {
      for (var j = 0; j < filesList.length; j++) {
        var files = filesList[j]
        logmsg("files.attachment===="+files.attachment)
        var pairs = files.attachment.split('|'); // 按照'|'拆分
        logmsg("pairs===="+pairs)
        pairs.forEach(function(img) {
          var image = img.split('='); // 按照'='拆分
          docs.add(image[1]);//logwire文件code集合
        });
      }
    }

    //标题
    var title = 'TRINA--'+ agentName + '--' + billPeriod + '--INVOICE';
    if (otmHost.indexOf('otms.trinasolar')<0) {
      title = "【测试】" + title;
    }

    //正文
    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>";
    content += "<h4>Dear TRINA team，</h4>";
    // content += "<h4>Please find attached TRINA--"+ agentName + '--' + billPeriod + "--INVOICE.</h4>";
    if (otmHost.indexOf('otms.trinasolar')<0) {
      content += "<h4>Please find attached TRINA--"+ agentName + "--<a href='https://otmuat.trinasolar.com/#/l/eu_period_agent_search?ID="+ row.id +"'>"+ billPeriod +"</a>--INVOICE.</h4>";
    }else {
      content += "<h4>Please find attached TRINA--"+ agentName + "--<a href='https://otm.trinasolar.com/#/l/eu_period_agent_search?ID="+ row.id +"'>"+ billPeriod +"</a>--INVOICE.</h4>";
    }
    content += "<h4>Thanks！</h4>";
    // content = content + "</table>"
    content = content + "</body></html>";

    //收件人+抄送人
    var emailList = common.arrayList();
    var emailCopyList = common.arrayList();
    if (otmHost.indexOf('otms.trinasolar')<0) {
      emailList.clear()
      emailList.add("ian.gao@logwirecloud.com");//GAOYANG测试账号
      emailCopyList.clear()
      emailCopyList.add("colby.cao@logwirecloud.com");//CAOLONG测试账号
      emailCopyList.add("zhijian.wang@trinasolar.com");//WANGZHIJIAN测试账号
    }

    //邮件发送
    messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
  }
  logmsg("=============euBillEmail========end======")
}

//欧洲账单-邮件发送测试按钮
actions.sendEuBillEmailTestButton = function($,namespace, request, response) {
  logmsg("=============sendEuBillEmailTestButton=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选至少一条账单数据进行确认'
  }

  common.euBillEmail($, rows);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============sendEuBillEmailTestButton========end=======")
}

//欧洲账期-承运商确认
actions.euBilPeriodAgentServConfirm = function($,namespace, request, response) {
  logmsg("=============euBilPeriodAgentServConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期数据进行确认'
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "SER_AUDIT").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待承运商处理的账单数据'
  }
  for (var i = 0; i < euBillList.length; i++) {
    periodIdSet.add(euBillList[i].period_id)
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBilPeriodAgentServConfirm========end=======")
}

//欧洲账期-物流审批
actions.euPeriodAgentLogAudit = function($,namespace, request, response) {
  logmsg("=============euPeriodAgentLogAudit=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var status = aux.status;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账单数据进行审批'
  }
  if (status!=1 && common.isNullOrEmpty(remark)){
    throw '驳回时，请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "LOG_AUDIT").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待物流处理的账单数据'
  }
  for (var i = 0; i < euBillList.length; i++) {
    periodIdSet.add(euBillList[i].period_id)
    var bill_audit_status = 'LOG_APPROVED';
    var bill_settlement_stage = 'APPROVED';
    if (status != 1) {
      bill_audit_status = 'LOG_REJECT';
      bill_settlement_stage = 'SER_AUDIT';
    }
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = bill_audit_status;
    euBillList[i].bill_settlement_stage = bill_settlement_stage;
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodAgentLogAudit========end=======")
}

//欧洲账期-反审核
actions.euPeriodAgentLogAuditBack = function($,namespace, request, response) {
  logmsg("=============euPeriodAgentLogAuditBack=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期进行反审核'
  }
  if (common.isNullOrEmpty(remark)){
    throw '请填写审批意见'
  }

  //1、获取账期id信息、组装账单更新数据
  var userGid = $.userName;
  var userName = userGid;
  var userChoiceData = $.queryService.select("choice").eq("category","user_id").eq("value",userGid).findAll()
  if(userChoiceData.size()>0){
    userName = userChoiceData[0].label
  }
  remark = common.isNullOrEmpty(remark) ? remark : (userName+':'+remark+';');

  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    throw '出错，请联系管理员';
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "APPROVED").findAll();
  if (euBillList.length <= 0) {
    throw '未查询到有效的待物流处理的账单数据'
  }

  for (var i = 0; i < euBillList.length; i++) {
    periodIdSet.add(euBillList[i].period_id)
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodAgentLogAuditBack========end=======")
}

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
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    rows[i].bill_audit_status = 'SERV_APPROVED';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);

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
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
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
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
    rows[i].bill_audit_status = 'SERV_APPROVED';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBillLogAuditBack========end=======")
}

//欧洲账单/账期-审批后更新账期状态公共方法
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
    var periodUpdateNEW = common.arrayList();
    var periodUpdatePARTIAL1 = common.arrayList();
    var periodUpdatePARTIAL2 = common.arrayList();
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
        //承运商阶段=总量
        periodUpdateNEW.add(checkPeriod.period_id);
      }else if (log_count.toString() > 0 && serv_count.toString() > 0) {
        //物流处理阶段有账单
        periodUpdatePARTIAL1.add(checkPeriod.period_id)
      }else if (log_count.toString() > 0 && serv_count.toString() <= 0) {
        //物流处理阶段有账单
        periodUpdatePARTIAL2.add(checkPeriod.period_id)
      }else if (serv_count.toString()<=0 && log_count.toString()<=0) {
        //没有承运商、物流审批阶段
        periodUpdateAPPROVED.add(checkPeriod.period_id)
      }else if (po_count.toString() == countt.toString()) {
        //生成PO数 = 总量
        periodUpdatePO.add(checkPeriod.period_id)
      }
    }
    if (periodUpdateNEW.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateNEW).set("audit_status", "NEW").set("settlement_stage", "SER_AUDIT").update();
    }
    if (periodUpdatePARTIAL1.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePARTIAL1).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "SER_LOG_AUDIT").update();
    }
    if (periodUpdatePARTIAL2.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePARTIAL2).set("audit_status", "PARTIAL_AUDIT").set("settlement_stage", "LOG_AUDIT").update();
    }
    if (periodUpdateAPPROVED.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdateAPPROVED).set("audit_status", "APPROVED").set("settlement_stage", "APPROVED").update();
    }
    if (periodUpdatePO.length > 0) {
      $.queryService.createUpdate("eu_bill_period").in("id", periodUpdatePO).set("audit_status", "PO_CREATED").set("settlement_stage", "PO_CREATED").update();
    }
  }
}


//欧洲账期-承运商确认
actions.euBilPeriodvConfirm = function($,namespace, request, response) {
  logmsg("=============euBilPeriodvConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    throw '请勾选至少一条账期数据进行确认'
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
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

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euBilPeriodvConfirm========end=======")
}

//欧洲账期-物流审批
actions.euPeriodLogAudit = function($,namespace, request, response) {
  logmsg("=============euPeriodLogAudit=======start======")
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
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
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

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodLogAudit========end=======")
}

//欧洲账期-反审核
actions.euPeriodLogAuditBack = function($,namespace, request, response) {
  logmsg("=============euPeriodLogAuditBack=======start======")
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
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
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
  logger.info("======otmHost=====" + otmHost);

  for (var i = 0; i < emailDataList.length; i++) {
    var row = emailDataList[i]
    var agentName = row.agent_name;
    var billPeriod = row.bill_period;
    var docs = common.isNullOrEmpty(row.fileCodes) ? common.arrayList() : row.fileCodes;

    //标题
    var title = 'TRINA--'+ agentName + '--' + billPeriod + '--INVOICE';
    if (otmHost.indexOf('otms.trinasolar')<0) {
      title = "【测试】" + title;
    }

    //正文
    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>";
    content += "<h4>Dear TRINA team，</h4>";
    content += "<h4>Please find attached TRINA--"+ agentName + '--' + billPeriod + "--INVOICE.</h4>";
    content += "<h4>Thanks！</h4>";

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

function logmsg(msg) {
    common.getLogger("**********bill_audit.js**********").info(msg);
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
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream");
var Document = Java.type("logwire.web.service.document.Document");

common.createEuBillAuditLogMap = function($, euBill, bill_audit_status, bill_settlement_stage, remark){
  var euBillAuditLogMap = common.hashMap();
  euBillAuditLogMap.put("bill_id", euBill.id);
  euBillAuditLogMap.put("bill_no", euBill.bill_no);
  euBillAuditLogMap.put("agent_id", euBill.agent_id);
  euBillAuditLogMap.put("agent_name", euBill.agent_name);
  euBillAuditLogMap.put("status", bill_audit_status);
  euBillAuditLogMap.put("stage1", euBill.bill_settlement_stage);
  euBillAuditLogMap.put("stage2", bill_settlement_stage);
  euBillAuditLogMap.put("approval_opinion", remark);
  euBillAuditLogMap.put("audit_user", $.userName);
  euBillAuditLogMap.put("audit_date", common.now());
  euBillAuditLogMap.put("execute_bu", "EUMU");
  return euBillAuditLogMap;
}

//欧洲账单-承运商确认
actions.euBillServConfirm = function($,namespace, request, response) {
  logmsg("=============euBillServConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    // throw '请勾选至少一条账单数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillToConfirm")
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var euBillAuditLogList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    periodAgentIdSet.add(rows[i].period_agent_id)
    rows[i].bill_audit_status = 'SERV_APPROVED';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, rows[i], 'SERV_APPROVED', 'LOG_AUDIT', null);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  var isSendEmailDataIdList = common.updateEuPeriodAgentStatus($, periodAgentIdSet, true);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

  //5、发送邮件
  if (!common.isNullOrEmpty(isSendEmailDataIdList) && isSendEmailDataIdList.length > 0) {
    var sendEmailDataList = $.queryService.select("eu_bill_period_agent").in("id", isSendEmailDataIdList).findAll();
    if (sendEmailDataList.length > 0) {
      common.euBillEmail($, sendEmailDataList);
    }
  }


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
    // throw '请勾选至少一条账单数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillToConfirm")
  }
  if (status!=1 && common.isNullOrEmpty(remark)){
    // throw '驳回时，请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmptyByReject");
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
  var euBillAuditLogList = common.arrayList();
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

    if (status == '1') {
      if (common.isNullOrEmpty(rows[i].clearing_company) || common.isNullOrEmpty(rows[i].clearing_company_erpid)) {
        // throw '账单['+ rows[i].bill_no +']的结算公司不能为空'
        var args =[rows[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.acSetCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(rows[i].budget_number)) {
        // throw '账单['+ rows[i].bill_no +']的预算号不能为空'
        var args =[rows[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.budgetNumberCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(rows[i].center_cost)) {
        // throw '账单['+ rows[i].bill_no +']的成本中心不能为空'
        var args =[rows[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.costCenterCannotBeEmpty", args, "默认内容");
      }
    }

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, rows[i], bill_audit_status, bill_settlement_stage, remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、通过则匹配明细会计科目等信息
  if (status == '1') {
    var euBillLine = common.getEuCostAccessorialAndTypeData($, rows);
    if (euBillLine.length > 0) {
      $.queryService.batchUpdate("eu_bill_line", euBillLine, "accessorial_code", "erp_type");
    }
  }

  //3、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //4、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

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
    // throw '请勾选至少一条账单数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillToConfirm")
  }
  if (common.isNullOrEmpty(remark)){
    // throw '请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmpty");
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
  var euBillAuditLogList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].period_id)
    periodAgentIdSet.add(rows[i].period_agent_id)
    rows[i].approval_opinion = common.isNullOrEmpty(rows[i].approval_opinion) ? remark : (rows[i].approval_opinion + '\n' +remark);
    rows[i].bill_audit_status = 'AUDIT_BACK';
    rows[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, rows[i], 'AUDIT_BACK', 'LOG_AUDIT', remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", rows, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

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
    // throw '出错，请联系管理员'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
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
      }else if (app_count.toString() <= 0 && po_count.toString() <= 0) {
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
common.updateEuPeriodAgentStatus = function($, periodAgentIdSet, isServConfirm){
  var isSendEmailDataIdList = common.arrayList();
  var isSendEmailDataIdList1 = common.arrayList();
  var periodAgentIdList = common.arrayList();
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });

  if (periodAgentIdList.length <= 0) {
    // throw '出错，请联系管理员'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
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
      }else if (app_count.toString() <= 0 && po_count.toString() <= 0) {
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
      isSendEmailDataIdList.addAll(periodUpdateNEW2);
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
      isSendEmailDataIdList.addAll(periodUpdateNEW2);
    }
    if (periodUpdateAPPROVED.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdateAPPROVED).set("audit_status", "APPROVED").set("settlement_stage", "APPROVED").update();
    }
    if (periodUpdatePO.length > 0) {
      $.queryService.createUpdate("eu_bill_period_agent").in("id", periodUpdatePO).set("audit_status", "PO_CREATED").set("settlement_stage", "PO_CREATED").update();
    }
  }
  if (isServConfirm) {
    return isSendEmailDataIdList;
  }else {
    return isSendEmailDataIdList1;
  }
}

//欧洲账期分类-承运商确认
actions.euBilPeriodServConfirm = function($,namespace, request, response) {
  logmsg("=============euBilPeriodServConfirm=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    // throw '请勾选至少一条账期分类数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodToConfirm");
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var euBillAuditLogList = common.arrayList();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "SER_AUDIT").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待承运商处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForAgent");
  }
  for (var i = 0; i < euBillList.length; i++) {
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], 'SERV_APPROVED', 'LOG_AUDIT', null);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  var isSendEmailDataIdList = common.updateEuPeriodAgentStatus($, periodAgentIdSet, true);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

  //5、发送邮件
  if (!common.isNullOrEmpty(isSendEmailDataIdList) && isSendEmailDataIdList.length > 0) {
    var sendEmailDataList = $.queryService.select("eu_bill_period_agent").in("id", isSendEmailDataIdList).findAll();
    if (sendEmailDataList.length > 0) {
      common.euBillEmail($, sendEmailDataList);
    }
  }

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
    // throw '驳回时，请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmptyByReject");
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
  var euBillAuditLogList = common.arrayList();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "LOG_AUDIT").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待物流处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForLog");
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

    if (status == '1') {
      if (common.isNullOrEmpty(euBillList[i].clearing_company) || common.isNullOrEmpty(euBillList[i].clearing_company_erpid)) {
        // throw '账单['+ euBillList[i].bill_no +']的结算公司不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.acSetCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(euBillList[i].budget_number)) {
        // throw '账单['+ euBillList[i].bill_no +']的预算号不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.budgetNumberCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(euBillList[i].center_cost)) {
        // throw '账单['+ euBillList[i].bill_no +']的成本中心不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.costCenterCannotBeEmpty", args, "默认内容");
      }
    }

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], bill_audit_status, bill_settlement_stage, remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、通过则匹配明细会计科目等信息
  if (status == '1') {
    var euBillLine = common.getEuCostAccessorialAndTypeData($, euBillList);
    if (euBillLine.length > 0) {
      $.queryService.batchUpdate("eu_bill_line", euBillLine, "accessorial_code", "erp_type");
    }
  }

  //3、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //4、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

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
    // throw '请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmpty");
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
  var euBillAuditLogList = common.arrayList();
  var periodIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodIdSet.add(rows[i].id)
    periodAgentIdSet.add(rows[i].period_agent_id)
  }
  periodIdSet.forEach(function (periodId) {
    periodIdList.add(periodId)
  });
  if (periodIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_id", periodIdList).eq("bill_settlement_stage", "APPROVED").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待物流处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForLog");
  }

  for (var i = 0; i < euBillList.length; i++) {
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = 'AUDIT_BACK';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], 'AUDIT_BACK', 'LOG_AUDIT', remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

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
      // emailCopyList.add("colby.cao@logwirecloud.com");//CAOLONG测试账号
      emailCopyList.add("zhijian.wang@trinasolar.com");//WANGZHIJIAN测试账号
    }

    var workbook = new HSSFWorkbook();//创建工作簿
    var file_return = common.euPeriodDataForEmailFileSheet($, workbook, row);
    var file_list=common.arrayList()
    var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    docs.add(code1)
    //邮件发送
    messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
  }
  logmsg("=============euBillEmail========end======")
}

//欧洲账期-邮件发送测试按钮
actions.sendEuBillEmailTestButton = function($,namespace, request, response) {
  logmsg("=============sendEuBillEmailTestButton=======start======")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  if (rows.length <= 0) {
    // throw '请勾选至少一条账期数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToConfirm");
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
    // throw '请勾选至少一条账期数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToConfirm");
  }

  //1、获取账期id信息、组装账单更新数据
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  var euBillAuditLogList = common.arrayList();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "SER_AUDIT").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待承运商处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForAgent");
  }
  for (var i = 0; i < euBillList.length; i++) {
    periodIdSet.add(euBillList[i].period_id)
    euBillList[i].bill_audit_status = 'SERV_APPROVED';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], 'SERV_APPROVED', 'LOG_AUDIT', null);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  var isSendEmailDataIdList = common.updateEuPeriodAgentStatus($, periodAgentIdSet, true);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

  //5、发送邮件
  if (!common.isNullOrEmpty(isSendEmailDataIdList) && isSendEmailDataIdList.length > 0) {
    var sendEmailDataList = $.queryService.select("eu_bill_period_agent").in("id", isSendEmailDataIdList).findAll();
    if (sendEmailDataList.length > 0) {
      common.euBillEmail($, sendEmailDataList);
    }
  }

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
    // throw '驳回时，请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmptyByReject");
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
  var euBillAuditLogList = common.arrayList();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "LOG_AUDIT").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待物流处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForLog");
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

    if (status == '1') {
      if (common.isNullOrEmpty(euBillList[i].clearing_company) || common.isNullOrEmpty(euBillList[i].clearing_company_erpid)) {
        // throw '账单['+ euBillList[i].bill_no +']的结算公司不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.acSetCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(euBillList[i].budget_number)) {
        // throw '账单['+ euBillList[i].bill_no +']的预算号不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.budgetNumberCannotBeEmpty", args, "默认内容");
      }
      if (common.isNullOrEmpty(euBillList[i].center_cost)) {
        // throw '账单['+ euBillList[i].bill_no +']的成本中心不能为空'
        var args =[euBillList[i].bill_no];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.costCenterCannotBeEmpty", args, "默认内容");
      }
    }

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], bill_audit_status, bill_settlement_stage, remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、通过则匹配明细会计科目等信息
  if (status == '1') {
    var euBillLine = common.getEuCostAccessorialAndTypeData($, euBillList);
    if (euBillLine.length > 0) {
      $.queryService.batchUpdate("eu_bill_line", euBillLine, "accessorial_code", "erp_type");
    }
  }

  //3、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //4、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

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
    // throw '请勾选至少一条账期进行反审核'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToBack");
  }
  if (common.isNullOrEmpty(remark)){
    // throw '请填写审批意见'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.approvalOpinionCannotBeEmpty");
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
  var euBillAuditLogList = common.arrayList();
  var periodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    periodAgentIdSet.add(rows[i].id)
  }
  periodAgentIdSet.forEach(function (periodAgentId) {
    periodAgentIdList.add(periodAgentId)
  });
  if (periodAgentIdList.length <= 0) {
    // throw '出错，请联系管理员';
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.errorFindAdmin");
  }
  var euBillList = $.queryService.select("eu_bill").in("period_agent_id", periodAgentIdList).eq("bill_settlement_stage", "APPROVED").findAll();
  if (euBillList.length <= 0) {
    // throw '未查询到有效的待物流处理的账单数据'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForLog");
  }

  for (var i = 0; i < euBillList.length; i++) {
    periodIdSet.add(euBillList[i].period_id)
    euBillList[i].approval_opinion = common.isNullOrEmpty(euBillList[i].approval_opinion) ? remark : (euBillList[i].approval_opinion + '\n' +remark);
    euBillList[i].bill_audit_status = 'AUDIT_BACK';
    euBillList[i].bill_settlement_stage = 'LOG_AUDIT';

    var euBillAuditLogMap = common.createEuBillAuditLogMap($, euBillList[i], 'AUDIT_BACK', 'LOG_AUDIT', remark);
    euBillAuditLogList.add(euBillAuditLogMap);
  }

  //2、更新账单数据
  $.queryService.batchUpdate("eu_bill", euBillList, "bill_audit_status", "bill_settlement_stage", "approval_opinion");

  //3、查询获取账期数据审批情况并更新
  common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);

  //4、插入审批记录表
  if (euBillAuditLogList.length > 0) {
    $.queryService.batchInsert("eu_bill_audit_log", euBillAuditLogList);
  }

  response.message = 'success';
  response.code = 'none';
  logmsg("=============euPeriodAgentLogAuditBack========end=======")
}

//欧洲agent常规账单附件sheet页配置公共方法
common.euPeriodDataForEmailFileSheet = function($, workbook, euPeriodAgent){
  var inboundDataList = common.arrayList();
  var outboundDataList = common.arrayList();
  var clearanceDataList = common.arrayList();
  var storageDataList = common.arrayList();
  var directDataList = common.arrayList();
  var ddsDataList = common.arrayList();
  var creditNoteDataList = common.arrayList();
  var summaryDataList = common.arrayList();
  var summaryDataMap = common.hashMap();
  if (!common.isNullOrEmpty(euPeriodAgent)) {
    // inboundDataList = $.queryService.select("eu_bill").eq("bill_type", "Inbound").eq("period_agent_id", euPeriodAgent.id).orderBy("inter_company_po_number", "ASC").findAll();
    var inboundDataSql = "select (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Haulage')) as haulage_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('ADMIN')) as admin_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Scanning')) as scanning_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Demurrage')) as demurrage_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Detention')) as detention_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Unloading pal')) as unloading_pal_cost, t.* from tri_eu_bill t where t.bill_type = 'Inbound' and t.period_agent_id = '"+ euPeriodAgent.id +"' and t.agent_id = '"+ euPeriodAgent.agent_id +"' order by t.inter_company_po_number asc"
    var inboundDataList = $.queryService.jdbcTemplate.queryForList(inboundDataSql);

    // outboundDataList = $.queryService.select("eu_bill").eq("bill_type", "Outbound").eq("period_agent_id", euPeriodAgent.id).orderBy("customer_pi_number", "ASC").findAll();
    var outboundDDataSql = "select (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('FTL-Unit trucking rate')) as ftl_unit_truck_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('FTL-Trucking Load')) as ftl_truck_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('FTL-Total Trucking rate')) as ftl_total_truck_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('LTL-Trucking rate')) as ltl_trucking_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('T1/CC')) as t_cc_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Tail lift')) as tail_lift_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Dead freight')) as dead_freight_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Trailer Rent')) as trailer_rent_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('ADMIN (STO')) as admin_sto_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Scanning')) as scanning_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('loading pal')) as loading_pal_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Packing')) as packing_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Courier')) as courier_cost, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Other charge-1')) as other_cost1, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Other charge-2')) as other_cost2, (select sum(cost) from tri_eu_bill_line line where line.bill_id = t.id and upper(line.rate_item) = upper('Insurance')) as insurance_cost, t.* from tri_eu_bill t where t.bill_type = 'Outbound' and t.period_agent_id = '"+ euPeriodAgent.id +"' and t.agent_id = '"+ euPeriodAgent.agent_id +"' order by t.customer_pi_number asc"
    var outboundDataList = $.queryService.jdbcTemplate.queryForList(outboundDDataSql);

    clearanceDataList = $.queryService.select("eu_bill").eq("bill_type", "Clearance").eq("period_agent_id", euPeriodAgent.id).orderBy("bl_no", "ASC").findAll();
    storageDataList = $.queryService.select("eu_bill").eq("bill_type", "Storage").eq("period_agent_id", euPeriodAgent.id).orderBy("bl_no", "ASC").findAll();
    directDataList = $.queryService.select("eu_bill").eq("bill_type", "direct").eq("period_agent_id", euPeriodAgent.id).orderBy("customer_pi_number", "ASC").findAll();
    ddsDataList = $.queryService.select("eu_bill").eq("bill_type", "DDS").eq("period_agent_id", euPeriodAgent.id).orderBy("customer_pi_number", "ASC").findAll();
    creditNoteDataList = $.queryService.select("eu_bill").eq("bill_type", "Credit note").eq("period_agent_id", euPeriodAgent.id).orderBy("customer_pi_number", "ASC").findAll();

    var summaryDataSql = "SELECT bill.bill_period,bill.agent_name,line.accessorial_code,line.currency,sum(line.cost) as cost_sum from tri_eu_bill_line line left join tri_eu_bill bill on bill.id = line.bill_id where bill.period_agent_id = '"+ euPeriodAgent.id +"' and bill.agent_id = '"+ euPeriodAgent.agent_id +"' group by bill.bill_period,bill.agent_name,line.accessorial_code,line.currency";
    logmsg("======summaryDataSql=====" + summaryDataSql);
    var summaryDataList = $.queryService.jdbcTemplate.queryForList(summaryDataSql);
    logmsg("======summaryDataList=====" + summaryDataList);
    if (summaryDataList.length > 0) {
      var sumCost = 0;
      for (var sumi = 0; sumi < summaryDataList.length; sumi++) {
        summaryDataMap.put("bill_period", summaryDataList[sumi].bill_period);
        summaryDataMap.put("agent_name", summaryDataList[sumi].agent_name);
        summaryDataMap.put("currency", summaryDataList[sumi].currency);
        sumCost = sumCost + summaryDataList[sumi].cost_sum;
        if (summaryDataList[sumi].accessorial_code == '6102020000') {
          summaryDataMap.put("6102020000", summaryDataList[sumi].cost_sum);
        }else if (summaryDataList[sumi].accessorial_code == '6102030000') {
          summaryDataMap.put("6102030000", summaryDataList[sumi].cost_sum);
        }else if (summaryDataList[sumi].accessorial_code == '6102040000') {
          summaryDataMap.put("6102040000", summaryDataList[sumi].cost_sum);
        }else if (summaryDataList[sumi].accessorial_code == '6102050000') {
          summaryDataMap.put("6102050000", summaryDataList[sumi].cost_sum);
        }else if (summaryDataList[sumi].accessorial_code == '6116010000') {
          summaryDataMap.put("6116010000", summaryDataList[sumi].cost_sum);
        }
      }
      summaryDataMap.put("sumCost", sumCost);
    }
    logmsg("======summaryDataMap=====" + summaryDataMap);
  }

  var sheet10 = workbook.createSheet("Total Summary"); //创建sheet10页-Total Summary
  var sheet3 = workbook.createSheet("Inbound"); //创建sheet3页-Inbound
  var sheet4 = workbook.createSheet("Outbound"); //创建sheet4页-Outbound
  var sheet5 = workbook.createSheet("Clearance"); //创建sheet5页-Clearance
  var sheet6 = workbook.createSheet("Storage"); //创建sheet6页-Storage
  var sheet7 = workbook.createSheet("Direct"); //创建sheet7页-Direct
  var sheet8 = workbook.createSheet("DDS"); //创建sheet8页-DDS
  var sheet9 = workbook.createSheet("Credit note"); //创建sheet8页-Credit note
  //一个字符256列宽-一个汉字占两个字符
  sheet10.setColumnWidth(0, 36*256);//列宽---Invoice Number
  sheet10.setColumnWidth(1, 24*256);//列宽---Invoice Date
  sheet10.setColumnWidth(2, 24*256);//列宽---Stock Type
  sheet10.setColumnWidth(3, 36*256);//列宽---Period/description
  sheet10.setColumnWidth(4, 24*256);//列宽---Domestic Freight--6102020000
  sheet10.setColumnWidth(5, 24*256);//列宽---Freight by Sea--6102030000
  sheet10.setColumnWidth(6, 24*256);//列宽---Freight by Air--6102040000
  sheet10.setColumnWidth(7, 24*256);//列宽---Storage--6102050000
  sheet10.setColumnWidth(8, 24*256);//列宽---Clearance--6116010000
  sheet10.setColumnWidth(9, 24*256);//列宽---Insurance--Total

  //Summary 数据单独处理
  var sheet10Cell0Style4 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',false,true,false,true,'等线',220); //普通文本单元格-上下黑色变宽
  var sheet10Cell0Style5 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通文本单元格-四周黑色变宽
  var sheet10Cell0Style6 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通数字两位小数单元格
  var dataFormat = workbook.createDataFormat();
  sheet10Cell0Style6.setDataFormat(dataFormat.getFormat("0.00"));
  //第二行
  var sheet10row1 = sheet10.createRow(1);
  var sheet10cell1Value_list = ["", "", "", "", "Domestic Freight", "Freight by Sea", "Freight by Air", "Storage", "Clearance", "Insurance"];
  var sheet10cell1Value_count = 0;
  sheet10cell1Value_list.forEach(function(cell1Value){
    var row1_cell = sheet10row1.createCell(sheet10cell1Value_count);  //第一行-列
    if (sheet10cell1Value_count <= 3) {
      row1_cell.setCellStyle(sheet10Cell0Style4);//普通文本单元格-上下黑色变宽
    }else {
      row1_cell.setCellStyle(sheet10Cell0Style5);//普通文本单元格-四周黑色变宽
    }
    row1_cell.setCellValue(cell1Value);
    sheet10cell1Value_count++;
  })
  //第三行
  var sheet10row2 = sheet10.createRow(2);
  var sheet10cell2Value_list = ["Invoice Number", "Invoice Date", "Stock Type", "Period/description", "6102020000", "6102030000", "6102040000", "6102050000", "6116010000", "Total"];
  var sheet10cell2Value_count = 0;
  sheet10cell2Value_list.forEach(function(cell2Value){
    var row2_cell = sheet10row2.createCell(sheet10cell2Value_count);  //第一行-列
    row2_cell.setCellStyle(sheet10Cell0Style5);//普通文本单元格-四周黑色变宽
    row2_cell.setCellValue(cell2Value);
    sheet10cell2Value_count++;
  })
  //第四行
  var sheet10row3 = sheet10.createRow(3);
  var sheet10cell3Value_list = ["bill_period", "Invoice Date", "Stock Type", "Period/description", "6102020000", "6102030000", "6102040000", "6102050000", "6116010000", "sumCost"];
  var sheet10cell3Value_count = 0;
  sheet10cell3Value_list.forEach(function(cell3Value){
    var row3_cell = sheet10row3.createCell(sheet10cell3Value_count);  //第一行-列
    var value = summaryDataMap.get(cell3Value.toString());

    row3_cell.setCellStyle(sheet10Cell0Style5);//普通文本单元格-四周黑色变宽
    row3_cell.setCellValue((common.isNullOrEmpty(value) ? '' : value));
    sheet10cell3Value_count++;
  })

  sheet3.setColumnWidth(0, 12*256);//列宽---Inter-Company PO Number
  sheet3.setColumnWidth(1, 12*256);//列宽---Shipping Line
  sheet3.setColumnWidth(2, 12*256);//列宽---B/LNumber
  sheet3.setColumnWidth(3, 12*256);//列宽---Date In WHS
  sheet3.setColumnWidth(4, 12*256);//列宽---WH Code
  sheet3.setColumnWidth(5, 12*256);//列宽---Location
  sheet3.setColumnWidth(6, 12*256);//列宽---Power Class
  sheet3.setColumnWidth(7, 12*256);//列宽---Channel
  sheet3.setColumnWidth(8, 12*256);//列宽---container nb
  sheet3.setColumnWidth(9, 12*256);//列宽---# of Pallets
  sheet3.setColumnWidth(10, 12*256);//列宽---Pcs
  sheet3.setColumnWidth(11, 12*256);//列宽---Wattage
  sheet3.setColumnWidth(12, 12*256);//列宽---Batch Number
  sheet3.setColumnWidth(13, 12*256);//列宽---Product Type
  sheet3.setColumnWidth(14, 12*256);//列宽--- Haulage
  sheet3.setColumnWidth(15, 12*256);//列宽---ADMIN
  sheet3.setColumnWidth(16, 12*256);//列宽---Scanning
  sheet3.setColumnWidth(17, 12*256);//列宽---Unloading pal
  sheet3.setColumnWidth(18, 12*256);//列宽---Total handling
  sheet3.setColumnWidth(19, 12*256);//列宽---Demurrage
  sheet3.setColumnWidth(20, 12*256);//列宽---Detention
  sheet3.setColumnWidth(21, 12*256);//列宽---Total
  sheet3.setColumnWidth(22, 12*256);//列宽---Cost per watt
  sheet3.setColumnWidth(23, 12*256);//列宽---Remarks
  sheet3.setColumnWidth(24, 12*256);//列宽---Invoice month

  sheet4.setColumnWidth(0, 12*256);//列宽---TSW Order No. - CUST PI NO
  sheet4.setColumnWidth(1, 12*256);//列宽---HIH NO. - PI NO
  sheet4.setColumnWidth(2, 12*256);//列宽---batch
  sheet4.setColumnWidth(3, 12*256);//列宽---Power Class
  sheet4.setColumnWidth(4, 12*256);//列宽---Consignee
  sheet4.setColumnWidth(5, 12*256);//列宽---Pieces Quantity
  sheet4.setColumnWidth(6, 12*256);//列宽---Plt Quantity
  sheet4.setColumnWidth(7, 12*256);//列宽---Pick-up Month
  sheet4.setColumnWidth(8, 12*256);//列宽---Watt
  sheet4.setColumnWidth(9, 12*256);//列宽---Channel
  sheet4.setColumnWidth(10, 12*256);//列宽---Country
  sheet4.setColumnWidth(11, 12*256);//列宽---Zip Code
  sheet4.setColumnWidth(12, 12*256);//列宽---WH Code
  sheet4.setColumnWidth(13, 12*256);//列宽---Location
  sheet4.setColumnWidth(14, 12*256);//列宽---Incoterm
  sheet4.setColumnWidth(15, 12*256);//列宽---Cargo Value/ EUR
  sheet4.setColumnWidth(16, 12*256);//列宽---FTL-Unit trucking rate
  sheet4.setColumnWidth(17, 12*256);//列宽---FTL-Trucking Load
  sheet4.setColumnWidth(18, 12*256);//列宽---FTL-Total Trucking rate
  sheet4.setColumnWidth(19, 12*256);//列宽---LTL-Trucking rate
  sheet4.setColumnWidth(20, 12*256);//列宽---Total Trucking
  sheet4.setColumnWidth(21, 12*256);//列宽---T1/CC
  sheet4.setColumnWidth(22, 12*256);//列宽---Extra loading address
  sheet4.setColumnWidth(23, 12*256);//列宽---Different delivery address
  sheet4.setColumnWidth(24, 12*256);//列宽---Tail lift
  sheet4.setColumnWidth(25, 12*256);//列宽---Waiting hour
  sheet4.setColumnWidth(26, 12*256);//列宽---Dead freight
  sheet4.setColumnWidth(27, 12*256);//列宽---Trailer Rent
  sheet4.setColumnWidth(28, 12*256);//列宽---ADMIN (STO
  sheet4.setColumnWidth(29, 12*256);//列宽---Scanning
  sheet4.setColumnWidth(30, 12*256);//列宽---loading pal
  sheet4.setColumnWidth(31, 12*256);//列宽---Total Storage
  sheet4.setColumnWidth(32, 12*256);//列宽---Packing
  sheet4.setColumnWidth(33, 12*256);//列宽---Courier
  sheet4.setColumnWidth(34, 12*256);//列宽---Other charge-1
  sheet4.setColumnWidth(35, 12*256);//列宽---Other charge-2
  sheet4.setColumnWidth(36, 12*256);//列宽---Insurance
  sheet4.setColumnWidth(37, 12*256);//列宽---Total
  sheet4.setColumnWidth(38, 12*256);//列宽---Cost per watt
  sheet4.setColumnWidth(39, 12*256);//列宽---Remarks
  sheet4.setColumnWidth(40, 12*256);//列宽---Month invoice

  sheet5.setColumnWidth(0, 12*256);//列宽---B/L Number
  sheet5.setColumnWidth(1, 12*256);//列宽---doc/container
  sheet5.setColumnWidth(2, 12*256);//列宽---nr of containers
  sheet5.setColumnWidth(3, 12*256);//列宽---price
  sheet5.setColumnWidth(4, 12*256);//列宽---Invoice Month
  sheet5.setColumnWidth(5, 12*256);//列宽---Remarks


  sheet6.setColumnWidth(0, 12*256);//列宽---B/L
  sheet6.setColumnWidth(1, 12*256);//列宽---Container No
  sheet6.setColumnWidth(2, 12*256);//列宽---Batch No.
  sheet6.setColumnWidth(3, 12*256);//列宽---Product Type
  sheet6.setColumnWidth(4, 12*256);//列宽---Power Class
  sheet6.setColumnWidth(5, 12*256);//列宽---Channel
  sheet6.setColumnWidth(6, 12*256);//列宽---# of Pallets
  sheet6.setColumnWidth(7, 12*256);//列宽---# of pieces
  sheet6.setColumnWidth(8, 12*256);//列宽---Wattage
  sheet6.setColumnWidth(9, 12*256);//列宽---Warehouse
  sheet6.setColumnWidth(10, 12*256);//列宽---Date in WHS
  sheet6.setColumnWidth(11, 12*256);//列宽---Date Out WHS
  sheet6.setColumnWidth(12, 12*256);//列宽---Location
  sheet6.setColumnWidth(13, 12*256);//列宽---WH Code
  sheet6.setColumnWidth(14, 12*256);//列宽---Storage From
  sheet6.setColumnWidth(15, 12*256);//列宽---Storage To
  sheet6.setColumnWidth(16, 12*256);//列宽---Storage Cost EUR per pal
  sheet6.setColumnWidth(17, 12*256);//列宽---Storage Weeks
  sheet6.setColumnWidth(18, 12*256);//列宽---Volume
  sheet6.setColumnWidth(19, 12*256);//列宽---Total EUR
  sheet6.setColumnWidth(20, 12*256);//列宽---Total EUR/Wp
  sheet6.setColumnWidth(21, 12*256);//列宽---Remarks
  sheet6.setColumnWidth(22, 12*256);//列宽---Total cumulated
  sheet6.setColumnWidth(23, 12*256);//列宽---Invoice Month


  sheet9.setColumnWidth(0, 12*256);//列宽---Doc number
  sheet9.setColumnWidth(1, 12*256);//列宽---Amount
  sheet9.setColumnWidth(2, 12*256);//列宽---PI number
  sheet9.setColumnWidth(3, 12*256);//列宽---Batch
  sheet9.setColumnWidth(4, 12*256);//列宽---Remarks
  sheet9.setColumnWidth(5, 12*256);//列宽---Invoice Month


  //三、设置style
  //四、填充数据
  var cell0Style1 = common.createCellStyleCommonFun(workbook,true,'pale_blue','字体颜色',true,true,true,true,'Calibri',220); //蓝色背景-加粗
  var cell0Style2 = common.createCellStyleCommonFun(workbook,true,'pale_blue','red',true,true,true,true,'Calibri',220); //蓝色背景-红色字体-加粗
  var cell0Style3 = common.createCellStyleCommonFun(workbook,true,'yellow','字体颜色',true,true,true,true,'Calibri',220); //黄色背景-加粗
  var cell0Style4 = common.createCellStyleCommonFun(workbook,true,'light_orange','字体颜色',true,true,true,true,'Calibri',220); //橙色背景-加粗
  var cell0Style5 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通文本单元格
  var cell0Style6 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通数字两位小数单元格
  var cell0Style13 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通数字六位小数单元格
  cell0Style6.setDataFormat(dataFormat.getFormat("0.00"));
  cell0Style13.setDataFormat(dataFormat.getFormat("0.00000000"));

  var cell0Style7 = common.createCellStyleCommonFun(workbook,true,'sea_green','white',true,true,true,true,'Calibri',220); //绿色背景-白色字体-加粗
  var cell0Style8 = common.createCellStyleCommonFun(workbook,true,'light_turquoise','字体颜色',true,true,true,true,'Calibri',220); //浅蓝色背景-加粗
  var cell0Style9 = common.createCellStyleCommonFun(workbook,true,'grey_25_percent','字体颜色',true,true,true,true,'Calibri',220); //灰色背景-加粗
  var cell0Style10 = common.createCellStyleCommonFun(workbook,true,'yellow','white',true,true,true,true,'Calibri',220); //黄色背景-白色字体-加粗
  var cell0Style11 = common.createCellStyleCommonFun(workbook,true,'pale_blue','white',true,true,true,true,'Calibri',220); //蓝色背景-白色字体-加粗
  var cell0Style12 = common.createCellStyleCommonFun(workbook,true,'red','字体颜色',true,true,true,true,'Calibri',220); //红色背景-加粗

    // c、sheet3数据标题
  var sheet3row0 = sheet3.createRow(0);  //第一行
  // var sheet3cell0Value_list = ["Invoice month", "Bill Type", "Bill No", "Agent Name", "Channel", "Clearing Company", "Currency", 'PI number', "Inter-Company PO Number", "Shipping Line", "B/LNumber", "Date In WHS", "WH Code", "Location", "Power Class", "container nb", "# of Pallets", "Pcs", "Wattage", "Batch Number", "Product Type", " Haulage ", "ADMIN", "Scanning", "Unloading pal", "Total handling", "Demurrage", "Detention", "Total", "Cost per watt", "Remarks"];
  var sheet3cell0Value_list = ["Inter-Company PO Number", "Shipping Line", "B/LNumber", "Date In WHS", "WH Code", "Location", "Power Class", "Channel", "container nb", "# of Pallets", "Pcs", "Wattage", "Batch Number", "Product Type", "Haulage ", "ADMIN", "Scanning", "Unloading pal", "Total handling", "Demurrage", "Detention", "Total", "Cost per watt", "Remarks", "Invoice month"];
  var sheet3cell0Value_count = 0;
  sheet3cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet3row0.createCell(sheet3cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);//蓝色背景-加粗
    if (cell0Value == 'B/LNumber' || cell0Value == 'Date In WHS') {
      row0_cell.setCellStyle(cell0Style2);//蓝色背景-红色字体-加粗
    }else if(cell0Value == 'Product Type' || cell0Value == 'Demurrage' || cell0Value == 'Detention') {
      row0_cell.setCellStyle(cell0Style3); //黄色背景-加粗
    }else if (cell0Value == 'Remarks') {
      row0_cell.setCellStyle(cell0Style4); //橙色背景-加粗
    }
    row0_cell.setCellValue(cell0Value);
    sheet3cell0Value_count++;
  })
  //sheet3数据行
  var sheet3ValueTitleList = ["inter_company_po_number", "shipping_line", "bl_no", "date_in_whs", "wh_code", "location", "power", "channel", "container_no", "pallets", "pcs", "ttl_wp", "batch_no", "type", "haulage_cost", "admin_cost", "scanning_cost", "unloading_pal_cost", "total_handling", "demurrage_cost", "detention_cost", "total_amount", "cost_per_watt", "remarks", "bill_period"];
  var sheet3RowNum = 1;
  for (var i = 0; i < inboundDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet3.createRow(sheet3RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet3ValueTitleList.length; k++) {
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(inboundDataList[i].get(sheet3ValueTitleList[k])) ? '' : inboundDataList[i].get(sheet3ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet3ValueTitleList[k]==========" + sheet3ValueTitleList[k]);
      // logmsg("============value==========" + value);
      if(k==14 || k==15 || k==16 || k==17 || k==18 || k==19 || k==20 || k==21 || k==22){
        //数字单元格
        rown_cellk.setCellStyle(cell0Style6);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        if (sheet3ValueTitleList[k] == 'cost_per_watt') {
          rown_cellk.setCellStyle(cell0Style13);
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        }
      }else{
        rown_cellk.setCellStyle(cell0Style5);
        if (k==3) {
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));
        }else {
          rown_cellk.setCellValue(value);
        }
      }
    }
    sheet3RowNum++;
  }


    // d、sheet4数据标题
  var sheet4row0 = sheet4.createRow(0);  //第一行
  var sheet4cell0Value_list = ["TSW Order No. - CUST PI NO", "HIH NO. - PI NO ", "batch", "Power Class", "Consignee", "Pieces Quantity", "Plt Quantity", "Pick-up Month", "Watt", "Channel", "Country", "Zip Code", "WH Code", "Location", "Incoterm", "Cargo Value/ EUR", "FTL-Unit trucking rate", "FTL-Trucking Load", "FTL-Total Trucking rate", "LTL-Trucking rate", "Total Trucking", " T1/CC ", "Extra loading address", "Different delivery address", "Tail lift", "Waiting hour", " Dead freight ", "Trailer Rent", "ADMIN (STO", "Scanning", "loading pal", "Total Storage", "Packing", "Courier", "Other charge-1", "Other charge-2", "Insurance", "Total", "Cost per watt", "Remarks", "Month invoice"];
  var sheet4cell0Value_count = 0;
  sheet4cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet4row0.createCell(sheet4cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);//蓝色背景-加粗
    if(cell0Value == 'Country' || cell0Value == 'Zip Code' || cell0Value == 'WH Code' || cell0Value == 'Location' || cell0Value == 'Incoterm' || cell0Value == 'Cost per watt' || cell0Value == 'Month invoice') {
      row0_cell.setCellStyle(cell0Style3); //黄色背景-加粗
    }
    row0_cell.setCellValue(cell0Value);
    sheet4cell0Value_count++;
  })
  //sheet4数据行
  var sheet4ValueTitleList = ["customer_pi_number", "inter_company_po_number", "batch_no", "power", "consignee", "pcs", "pallets", "pick_up_month", "ttl_wp", "channel", "country", "zip_code_delivery", "wh_code", "location", "inco_terms", "cargo_value_eur", "ftl_unit_truck_cost", "ftl_truck_cost", "ftl_total_truck_cost", "ltl_trucking_cost", "total_trucking", "t_cc_cost", "extra_loading_address", "different_delivery_address", "tail_lift_cost", "waiting_hour", "dead_freight_cost", "trailer_rent_cost", "admin_sto_cost", "scanning_cost", "loading_pal_cost", "total_storage", "packing_cost", "courier_cost", "other_cost1", "other_cost2", "insurance_cost", "total_amount", "cost_per_watt", "remarks", "bill_period"];
  var sheet4RowNum = 1;
  for (var i = 0; i < outboundDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet4.createRow(sheet4RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet4ValueTitleList.length; k++) {
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(outboundDataList[i].get(sheet4ValueTitleList[k])) ? '' : outboundDataList[i].get(sheet4ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet4ValueTitleList[k]==========" + sheet4ValueTitleList[k]);
      // logmsg("============value==========" + value);
      if(k==15 || k==16 || k==17 || k==18 || k==19 || k==20 || k==21 || k==24 || k==25 || k==26 || k==27 || k==28 || k==29 || k==30 || k==31 || k==32 || k==33 || k==34 || k==35 || k==36 || k==37 || k==38){
        //数字单元格
        rown_cellk.setCellStyle(cell0Style6);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        if (sheet4ValueTitleList[k] == 'cost_per_watt') {
          rown_cellk.setCellStyle(cell0Style13);
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        }
      }else{
        rown_cellk.setCellStyle(cell0Style5);
        rown_cellk.setCellValue(value);
      }
    }
    sheet4RowNum++;
  }

    // e、sheet5数据标题
  var sheet5row0 = sheet5.createRow(0);  //第一行
  var sheet5cell0Value_list = ["B/L Number", "doc/container", "nr of containers", "price", "Invoice Month", "Remarks"];
  var sheet5cell0Value_count = 0;
  sheet5cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet5row0.createCell(sheet5cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);//蓝色背景-加粗
    if (cell0Value == 'B/L Number') {
      row0_cell.setCellStyle(cell0Style2);//蓝色背景-红色字体-加粗
    }
    row0_cell.setCellValue(cell0Value);
    sheet5cell0Value_count++;
  })
  //sheet5数据行
  var sheet5ValueTitleList = ["bl_no", "doc_container", "nr_of_containers", "total_amount", "bill_period", "remarks"];
  var sheet5RowNum = 1;
  for (var i = 0; i < clearanceDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet5.createRow(sheet5RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet5ValueTitleList.length; k++) {
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(clearanceDataList[i].get(sheet5ValueTitleList[k])) ? '' : clearanceDataList[i].get(sheet5ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet5ValueTitleList[k]==========" + sheet5ValueTitleList[k]);
      // logmsg("============value==========" + value);
      if(k==3){
        //数字单元格
        rown_cellk.setCellStyle(cell0Style6);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else{
        rown_cellk.setCellStyle(cell0Style5);
        rown_cellk.setCellValue(value);
      }
    }
    sheet5RowNum++;
  }

    // e、sheet6数据标题
  var sheet6row0 = sheet6.createRow(0);  //第一行
  var sheet6cell0Value_list = ["B/L", "Container No", "Batch No.", "Product Type", "Power Class", "Channel", "# of Pallets", "# of pieces", "Wattage", "Warehouse", "Date in WHS", "Date Out WHS", "Location", "WH Code", "Storage From", "Storage To", "Storage Cost EUR per pal", "Storage Weeks", "Volume", "Total EUR", "Total EUR/Wp", "Remarks", "Total cumulated", "Invoice Month"];
  var sheet6cell0Value_count = 0;
  sheet6cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet6row0.createCell(sheet6cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style7);//绿色背景-白色字体-加粗
    if(cell0Value == 'Storage From' || cell0Value == 'Storage To') {
      row0_cell.setCellStyle(cell0Style3); //黄色背景-加粗
    }else if (cell0Value == 'Storage Cost EUR per pal' || cell0Value == 'Storage Weeks' || cell0Value == 'Volume') {
      row0_cell.setCellStyle(cell0Style8); //浅蓝色背景-加粗
    }else if (cell0Value == 'Total EUR' || cell0Value == 'Total EUR/Wp') {
      row0_cell.setCellStyle(cell0Style11); //蓝色背景-白色字体-加粗
    }else if (cell0Value == 'Remarks') {
      row0_cell.setCellStyle(cell0Style12); //红色背景-加粗
    }else if (cell0Value == 'Total cumulated') {
      row0_cell.setCellStyle(cell0Style9); //灰色背景-加粗
    }else if (cell0Value == 'Invoice Month') {
      row0_cell.setCellStyle(cell0Style10); //黄色背景-白色字体-加粗
    }
    row0_cell.setCellValue(cell0Value);
    sheet6cell0Value_count++;
  })
  //sheet6数据行
  var sheet6ValueTitleList = ["bl_no", "container_no", "batch_no", "type", "power", "channel", "pallets", "pcs", "ttl_wp", "warehouse", "date_in_whs", "date_out_whs", "location", "wh_code", "storage_from", "storage_to", "erp_per_pal", "storage_weeks", "volume", "total_amount", "total_eur_wp", "remarks", "total_cumulated", "bill_period"];
  var sheet6RowNum = 1;
  for (var i = 0; i < storageDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet6.createRow(sheet6RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet6ValueTitleList.length; k++) {
      logmsg("=============storageDataList[i]=========" + storageDataList[i]);
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(storageDataList[i].get(sheet6ValueTitleList[k])) ? '' : storageDataList[i].get(sheet6ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet6ValueTitleList[k]==========" + sheet6ValueTitleList[k]);
      // logmsg("============value==========" + value);
      // logmsg("============parseFloat(value)==========" + parseFloat(value));
      if(k==16 || k==18 || k==19 || k==20 || k==22){
        //数字单元格
        rown_cellk.setCellStyle(cell0Style6);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        if (sheet6ValueTitleList[k] == 'total_eur_wp') {
          rown_cellk.setCellStyle(cell0Style13);
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        }
      }else{
        rown_cellk.setCellStyle(cell0Style5);
        if (k==10 || k==11 || k==14 || k==15) {
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));//日期
        }else {
          rown_cellk.setCellValue(value);
        }
      }
    }
    sheet6RowNum++;
  }

    // f、sheet9数据标题
  var sheet9row0 = sheet9.createRow(0);  //第一行
  var sheet9cell0Value_list = ["Doc number", "Amount", "PI number", "Batch", "Remarks", "Invoice Month"];
  var sheet9cell0Value_count = 0;
  sheet9cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet9row0.createCell(sheet9cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);//蓝色背景-加粗
    row0_cell.setCellValue(cell0Value);
    sheet9cell0Value_count++;
  })
  //sheet9数据行
  var sheet9ValueTitleList = ["doc_number", "total_amount", "customer_pi_number", "batch_no", "remarks", "bill_period"];
  var sheet9RowNum = 1;
  for (var i = 0; i < creditNoteDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet9.createRow(sheet9RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet9ValueTitleList.length; k++) {
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(creditNoteDataList[i].get(sheet9ValueTitleList[k])) ? '' : creditNoteDataList[i].get(sheet9ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet9ValueTitleList[k]==========" + sheet9ValueTitleList[k]);
      // logmsg("============value==========" + value);
      if(k==1){
        //数字单元格
        rown_cellk.setCellStyle(cell0Style6);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else{
        rown_cellk.setCellStyle(cell0Style5);
        rown_cellk.setCellValue(value);
      }
    }
    sheet9RowNum++;
  }

  //冻结第一行
  sheet3.createFreezePane(0, 0);
  sheet4.createFreezePane(0, 0);
  sheet5.createFreezePane(0, 0);
  sheet6.createFreezePane(0, 0);
  // sheet7.createFreezePane(0, 0);
  // sheet8.createFreezePane(0, 0);
  sheet9.createFreezePane(0, 0);

  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","Trina_Invoicing_"+ euPeriodAgent.bill_period +"数据.xls");
  file_return.put("outstream",outstream);
  return file_return;
}

//获取欧洲账单费用明细的会计科目等数据
common.getEuCostAccessorialAndTypeData = function($, euBillList){
  logmsg("==============getEuCostAccessorialAndTypeData========start=======")
  var euCostTypeList = $.queryService.select("eu_cost_type").findAll();
  var defaultCategoryList = $.queryService.select("md_eu_base_data").eq("query_type", "DEFAULT_CATEGORY").findAll();
  var defaultCategoryMap = common.hashMap();
  for (var i = 0; i < defaultCategoryList.length; i++) {
    defaultCategoryMap.put(defaultCategoryList[i].sou1, defaultCategoryList[i].des)
  }

  var euCostTypeWithAgentMap = common.hashMap();
  var euCostTypeWithoutAgentMap = common.hashMap();
  for (var i = 0; i < euCostTypeList.length; i++) {
    if (!common.isNullOrEmpty(euCostTypeList[i].agent_id)) {
      var key = euCostTypeList[i].rate_item + '_' + euCostTypeList[i].agent_id + '_' + euCostTypeList[i].bill_type;
      euCostTypeWithAgentMap.put(key, euCostTypeList[i]);
    }else {
      var key = euCostTypeList[i].rate_item + '_' + euCostTypeList[i].bill_type;
      euCostTypeWithoutAgentMap.put(key, euCostTypeList[i]);
    }
  }

  var euBillLine = common.getEuBillLineByEuBillList($, euBillList);
  for (var i = 0; i < euBillLine.length; i++) {
    var key = euBillLine[i].rate_item + '_' + euBillLine[i].bill__agent_id + '_' + euBillLine[i].bill__bill_type;
    var euCostTypeData = euCostTypeWithAgentMap.get(key);
    if (common.isNullOrEmpty(euCostTypeData)) {
      key = euBillLine[i].rate_item + '_' + euBillLine[i].bill__bill_type;
      euCostTypeData = euCostTypeWithoutAgentMap.get(key);;
    }

    if (common.isNullOrEmpty(euCostTypeData)) {
      // throw '承运商['+ euBillLine[i].bill__agent_name +']未维护费用项基础数据['+ euBillLine[i].rate_item +']'
      var args =[euBillLine[i].bill__agent_name,euBillLine[i].rate_item];
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noRateItemForAgent", args, "默认内容");
    }else {
      if (!defaultCategoryMap[euBillLine[i].bill__channel]) {
        // throw '系统未维护['+ euBillLine[i].bill__channel +']对应的物料大类基础数据'
        var args =[euBillLine[i].bill__channel];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noCategoryForRateItem", args, "默认内容");
      }
      var accessorial_code = euCostTypeData.accessorial_code;//会计科目
      var erp_type = euCostTypeData.erp_cost_categories;//ERP费用大类
      if (common.isNullOrEmpty(accessorial_code)) {
        // throw '费用项基础数据['+ euBillLine[i].rate_item +']未维护会计科目信息'
        var args =[euBillLine[i].rate_item];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noAccessorialCodeForRateItem", args, "默认内容");
      }
      if (common.isNullOrEmpty(erp_type)) {
        // throw '费用项基础数据['+ euBillLine[i].rate_item +']未维护物料小类信息'
        var args =[euBillLine[i].rate_item];
        throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noSmallCategoryForRateItem", args, "默认内容");
      }
      euBillLine[i].accessorial_code = accessorial_code;
      euBillLine[i].erp_type = defaultCategoryMap[euBillLine[i].bill__channel]+erp_type;
    }
  }

  return euBillLine;
  // $.queryService.batchUpdate("eu_bill_line", euBillLine, "accessorial_code", "erp_type");
  logmsg("==============getEuCostAccessorialAndTypeData=========end========")
}

common.getEuBillLineByEuBillList = function($, euBillList){
  logmsg("==============getEuBillLineByEuBillList========start=======")
  var euBillLine = common.arrayList();
  var count1 = 0;
  var count2 = 0;
  var euBillIdList=common.arrayList()
  for (var i = 0; i < euBillList.length; i++) {
    count1++;
    count2++;
    if (count1 <= 999) {
      euBillIdList.add(euBillList[i].id)
    }else {
      var euBillSelectList = $.queryService.select("eu_bill_line_query").in("bill_id",euBillIdList).findAll();
      euBillLine.addAll(euBillSelectList);
      count1 = 0;
      euBillIdList.clear()
      euBillIdList.add(euBillList[i].id)
    }

    if (count2 == euBillList.length && euBillIdList.size()>0) {
      var euBillSelectList2 = $.queryService.select("eu_bill_line_query").in("bill_id",euBillIdList).findAll();
      euBillLine.addAll(euBillSelectList2);
      count1 = 0;
      euBillIdList.clear()
    }
  }

  return euBillLine;
  logmsg("==============getEuBillLineByEuBillList=========end========")
}


//欧洲账期分类-生成PO
actions.euBilPeriodCreatedPo= function($,namespace,request,response){
  logmsg("=============euBilPeriodCreatedPo=======start======")
  var query = $.query(namespace);
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux

  if (rows.length <= 0) {
    // throw '请勾选至少一条账期分类数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodToConfirm");
  }

  var execute_bu='eumu'
  var TaskContext = Java.type("logwire.web.service.task.TaskContext");
  var user = $.userName;
  var ctx = new TaskContext($.user.tenant,"DEFAULT.EDI","eu_erp_po_task")

  var sendingIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].audit_status == "SENDING") {
      var addStr = '供应商['+ rows[i].agent_name +']账期['+ rows[i].bill_period +']账单类型['+ rows[i].bill_type_label +']'
      sendingIdList.add(addStr);
    }

    rows[i].put("checkbook_end_user",user)
    rows[i].put("checkbook_end_date",common.now())
    rows[i].put("audit_status","SENDING")
    rows[i].put("erp_return","")
  }

  if (sendingIdList.length > 0) {
      // throw sendingIdList+'正在处理，无需重复操作，请刷新后重试'
      var args =[sendingIdList.toString()];
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.euBillSendingNoHand", args, "默认内容");

  }
  $.queryService.batchUpdate("eu_bill_period",rows,"audit_status","erp_return","checkbook_end_user","checkbook_end_date")
  $.task(ctx, [rows,namespace,execute_bu,auxValues,user])
  // response.message = "已交后台处理，请稍后查询发送结果"
  response.message = $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.euBillSending")
  logmsg("=============euBilPeriodCreatedPo========end=======")
}
tasks.eu_erp_po_task = function ($, taskContext, args) {
  logmsg("====================_tms_eu_erp_po_task==========start====================")
  var rows = args[0]
  var namespace = args[1]
  var execute_bu = args[2]
  var aux = args[3]
  var user = args[4]
  user = user.substr(8)
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  // if(user_num.size()>0){
  //     user = user_num[0].label
  // }
  var execute_bu=rows[0].execute_bu
  // 预查询视图数据
  var periodIdList = common.arrayList();
  var periodIdSet = new java.util.HashSet();
  var periodAgentIdSet = new java.util.HashSet();
  for (var i = 0; i < rows.length; i++) {
      periodIdList.add(rows[i].id)
      periodIdSet.add(rows[i].id)
      periodAgentIdSet.add(rows[i].period_agent_id)
  }
  logmsg("===============periodIdList===============" + periodIdList)
  var view_datas=$.queryService.select("tm_checkbook_api_view_eu").in("period_id",periodIdList).findAll();
  $.queryService.delete("tm_checkbook_eu_po").in("period_id",periodIdList).execute();
  $.queryService.batchInsert("tm_checkbook_eu_po",view_datas);

  var po_datas = $.queryService.select("tm_checkbook_eu_po").in("period_id",periodIdList).findAll();
  logmsg("===============po_datas===============" + po_datas)
  $.queryService.batchInsert("tm_checkbook_eu_po_check",po_datas);
  var periodIdMap = common.hashMap();
  for (var i = 0; i < po_datas.length; i++) {
    if (!periodIdMap[po_datas[i].period_id]) {
      var list = common.arrayList();
      list.add(po_datas[i]);
      periodIdMap.put(po_datas[i].period_id,list)
    }else {
      periodIdMap[po_datas[i].period_id].add(po_datas[i])
    }
  }
  logmsg("===============periodIdMap===============" + periodIdMap)

  for (var key in periodIdMap) {
    var unknowErrorFlag = false;
    logmsg("===============key===============" + key)
    var senddata = periodIdMap.get(key);
    logmsg("===============senddata===============" + senddata)
    if (!common.isNullOrEmpty(senddata) && senddata.length > 0) {
      var period_id = senddata[0].period_id
      var checkbook_no = senddata[0].checkbook_no
      var clearing_company = senddata[0].clearing_company
      var currency = senddata[0].currency
      if(currency == "CNY"){
        currency = "RMB"
      }
      //checkbook_api_view.servprov_id是erp接口发来的，在locat.attribute20
      var servprov_id = senddata[0].code
      logmsg("=====承运商code为"+servprov_id)
      var pur_audit_user = senddata[0].pur_audit_user.substr(8)
      var cmments = senddata[0].cmments
      var create_date = senddata[0].create_date
      //明细
      var lineData = common.arrayList();
      for(var j=0;j<senddata.length;j++){
        var pk = senddata[j].id
        var erp_type = senddata[j].erp_type
        var accessorial_code_gid = senddata[j].accessorial_code_gid
        var quantity = senddata[j].quantity
        var cost = senddata[j].cost
        var charge_account = senddata[j].charge_account
        var center_cost = senddata[j].center_cost
        var budget_id = senddata[j].budget_number
        var sale_type = senddata[j].channel
        var project_id = senddata[j].project_id
        var tax_rate = senddata[j].tax_rate //税率
        var lii={
          "OTM_LINE_ID":parseInt(pk),
          "ITEM_CATEGORY":erp_type,
          "ITEM_DESCRIPTION":"TRINA."+accessorial_code_gid,
          "QUANTITY":parseInt(quantity),
          "UNIT_PRICE":parseFloat(cost),
          "CHARGE_ACCOUNT":charge_account,
          "COST_CENTER":center_cost,
          "BUDGET_NUM":budget_id,
          "TAX_VAT_CODE":tax_rate==0?null:tax_rate,
          "CHANNEL":sale_type,
          "ORG_ID":parseInt(clearing_company),
          "ORIGINAL_ORG_ID":null
        }
        lineData.add(lii);
      }
      var new_otmData = common.hashMap();
      var otmDat1 = common.hashMap(
        "OTM_ID",checkbook_no,
        "ORG_ID",parseInt(clearing_company),
        "CURRENCY_CODE",currency,
        "VENDOR_ID",parseInt(servprov_id),
        "VENDOR_SITE_ID","",
        "AGENT_NUMBER",pur_audit_user,
        "COMMENTS",cmments,
        "CREATE_DATE",create_date,
        "Line_Data",lineData
      );

      new_otmData.put("Data",otmDat1)
      logmsg("========json========"+new_otmData)
      try {
        // 发送数据
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp',new_otmData);
        logmsg("【po_order_2_erp】=>接口返回参数为 " + returnToken);
        var json = JSON.parse(returnToken);
        var status=json.bizcode === 10000?"S":"E"
        var P_MSG_DATA=null
        if(status=="S"){
          //返回成功,更新对账单的po号
          P_MSG_DATA=json.data.x_return_mesg
          $.queryService.createUpdate("eu_bill_period").eq("id",period_id).set("audit_status","PO_CREATED").set("settlement_stage","PO_CREATED").set("erp_return",P_MSG_DATA).update()
          $.queryService.createUpdate("eu_bill").eq("period_id",period_id).set("bill_audit_status","PO_CREATED").set("bill_settlement_stage","PO_CREATED").update()
        }else{
          P_MSG_DATA=json.bizmsg
          $.queryService.createUpdate("eu_bill_period").eq("id",period_id).set("audit_status","SEND_FAILED").set("erp_return",P_MSG_DATA).update()
          $.queryService.createUpdate("eu_bill").eq("period_id",period_id).set("bill_audit_status","SEND_FAILED").update()
        }
      } catch (e) {
        logmsg("========unknowError========"+e)
        unknowErrorFlag = true
      }

      if (unknowErrorFlag) {
        $.queryService.createUpdate("eu_bill_period").eq("id",period_id).set("audit_status","SEND_FAILED").set("erp_return","未知错误，请重试").update()
        $.queryService.createUpdate("eu_bill").eq("period_id",period_id).set("bill_audit_status","SEND_FAILED").update()
      }else {
        // $.queryService.createUpdate("eu_bill_period").eq("id",period_id).update()
      }
    }
  }

  //3、查询获取账期数据审批情况并更新
  // common.updateEuPeriodStatus($, periodIdSet);
  common.updateEuPeriodAgentStatus($, periodAgentIdSet, false);
}

//欧洲账期-生成PO
actions.euBilPeriodAgentCreatedPo= function($,namespace,request,response){
  logmsg("=============euBilPeriodAgentCreatedPo=======start======")
  var query = $.query(namespace);
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux

  if (rows.length <= 0) {
    // throw '请勾选至少一条账期数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToConfirm");
  }
  var euPeriodAgentIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    euPeriodAgentIdList.add(rows[i].id)
  }
  if (euPeriodAgentIdList.length <= 0) {
    // throw '请勾选至少一条账期数据进行确认'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.selectOneBillPeriodAgentToConfirm");
  }
  var euBillPeriodList = $.queryService.select("eu_bill_period").in("period_agent_id", euPeriodAgentIdList).eq("settlement_stage", "APPROVED").ne("audit_status", "PO_CREATED").ne("bill_type", "Credit note").findAll();
  if (euBillPeriodList.length <= 0) {
    // throw '勾选的数据中没有可以生成PO的信息'
    throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.noBillForPO");
  }

  var execute_bu='eumu'
  var TaskContext = Java.type("logwire.web.service.task.TaskContext");
  var user = $.userName;
  var ctx = new TaskContext($.user.tenant,"DEFAULT.EDI","eu_erp_po_task")

  var sendingIdList = common.arrayList();
  for (var i = 0; i < euBillPeriodList.length; i++) {
    if (euBillPeriodList[i].audit_status == "SENDING") {
      var addStr = '供应商['+ euBillPeriodList[i].agent_name +']账期['+ euBillPeriodList[i].bill_period +']账单类型['+ euBillPeriodList[i].bill_type_label +']'
      sendingIdList.add(addStr);
    }

    euBillPeriodList[i].put("checkbook_end_user",user)
    euBillPeriodList[i].put("checkbook_end_date",common.now())
    euBillPeriodList[i].put("audit_status","SENDING")
    euBillPeriodList[i].put("erp_return","")
  }

  if (sendingIdList.length > 0) {
      // throw sendingIdList+'正在处理，无需重复操作，请刷新后重试'
      var args =[sendingIdList.toString()];
      throw $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.euBillSendingNoHand", args, "默认内容");

  }
  $.queryService.batchUpdate("eu_bill_period",euBillPeriodList,"audit_status","erp_return","checkbook_end_user","checkbook_end_date")
  $.task(ctx, [euBillPeriodList,namespace,execute_bu,auxValues,user])
  // response.message = "已交后台处理，请稍后查询发送结果"
  response.message = $.getProject().getMessageSourceAccessor().getMessage("message.eu_bill.euBillSending")
  logmsg("=============euBilPeriodAgentCreatedPo========end=======")
}

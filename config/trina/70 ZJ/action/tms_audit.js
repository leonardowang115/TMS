function logmsg(msg){
    common.getLogger("********tms_audit.js********").info(msg)
}
//承运商审批
actions.tms_ser_audit = function($,namespace,request,response){
  logmsg("========tms_ser_audit============start=========")
  var rows = request.body.selectedRows;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  var nowdate = $.now();
  var user=$.userName

  // 1、按订单类型分类，并记录gid
  var idList = common.arrayList();
  var inlandIdList = common.arrayList();
  var overseaIdList = common.arrayList();
  for(var i=0;i<rows.length;i++) {
    idList.add(rows[i].shipment_gid);
    if (rows[i].order_type == '国内支架') {
      inlandIdList.add(rows[i].shipment_gid)
    }else {
      overseaIdList.add(rows[i].shipment_gid)
    }
  }

  // 1.1、国内业务，校验POD是否上传
  if (inlandIdList.length > 0) {
    var inlandPodCheckList = $.queryService.select("tms_shipment").in("shipment_gid",inlandIdList).isNull("pod_file").ne("user_defined3_icon_gid","TRINA.BS_CLOSED").findAll("shipment_xid");
    if (inlandPodCheckList.length > 0) {
      var inlandErrorXidList = common.arrayList();
      for (var i = 0; i < inlandPodCheckList.length; i++) {
        inlandErrorXidList.add(inlandPodCheckList[i].shipment_xid);
      }
      throw '国内支架业务的运单'+ inlandErrorXidList +'未上传POD，无法发起结算审批'
    }
  }
  // 1.2、国际业务、D条款，校验POD是否上传
  if (overseaIdList.length > 0) {
    var overseaPodCheckList = $.queryService.select("tms_shipment").in("shipment_gid",overseaIdList).isNull("pod_file").ne("user_defined3_icon_gid","TRINA.BS_CLOSED").llike("inco_term_gid","D").findAll("shipment_xid");
    if (overseaPodCheckList.length > 0) {
      var overseaErrorXidList = common.arrayList();
      for (var i = 0; i < overseaPodCheckList.length; i++) {
        overseaErrorXidList.add(overseaPodCheckList[i].shipment_xid);
      }
      throw '国际支架业务的运单'+ overseaErrorXidList +'未上传POD，无法发起结算审批'
    }
  }

  // 2、更新数据
  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.SER_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    $.queryService.createUpdate("tms_settlement").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT")
        .set("serv_audit_user",user)
        .set("serv_audit_time",nowdate)
        .update()
    $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT")
        .set("serv_audit_user",user)
        .set("serv_audit_time",nowdate)
        .update()
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_ser_audit=============end==========")
  settlementRecord($,idList,"TRINA.SH_SERV_APPROVED","TRINA.SER_AUDIT","TRINA.LOG_AUDIT",user,null);
  response.code = 'none'
  response.message = '审核通过'
}
//物流审核
actions.tms_log_audit = function($,namespace,request,response){
  logmsg("========tms_log_audit============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user=$.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }else{
    var user1 = user
  }
  var status = aux.status
  var remark= aux.remark;
  var updateFin1IdList = common.arrayList();
  var updateCusIdList = common.arrayList();

  // 1、数据状态校验--是否为物流处理阶段
  var idList = common.arrayList();
  var inlandIdList = common.arrayList();
  var overseaIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].shipment_gid);
    if (rows[i].order_type == '国内支架') {
      inlandIdList.add(rows[i].shipment_gid)
    }else {
      overseaIdList.add(rows[i].shipment_gid)
    }
  }

  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    if (status==1) {
      // 2、审批通过
      // 2.1、物流审批，国际支架业务，判断是否进入单证关务审批--基础数据校验
      var tmsBasemodelList=$.queryService.select("tms_base_model").isNull("is_active").eq("query_type","expense_details").eq("execute_bu","支架").findAll();
      var checkList = common.arrayList();
      for (var i = 0; i < tmsBasemodelList.length; i++) {
        checkList.add(tmsBasemodelList[i].des)
      }
      var customsUpdateIdList = common.arrayList();
      if (overseaIdList.length > 0) {
        customsUpdateIdList = $.queryService.select("tms_settlement_cost").in("shipment_gid",overseaIdList).in("rate_item",checkList).eq("execute_bu","支架").findAll("shipment_gid");
      }
      // 2.2、根据查询到的需要关务单证审批的shipment_gid，分别处理勾选数据
      for (var i = 0; i < rows.length; i++) {
        var flag = false;
        for (var j = 0; j < customsUpdateIdList.length; j++) {
          if (rows[i].shipment_gid == customsUpdateIdList[j].shipment_gid) {
            flag = true;
            break;
          }
        }
        if (flag) {
          rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_APPROVED";
          rows[i].user_defined6_icon_gid = "TRINA.CUSTOMOS_AUDIT";
          rows[i].log_audit_user = user;
          rows[i].log_audit_time = nowdate;
          updateCusIdList.add(rows[i].shipment_gid);
        }else {
          rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_APPROVED";
          rows[i].user_defined6_icon_gid = "TRINA.FIN1_AUDIT";
          rows[i].log_audit_user = user;
          rows[i].log_audit_time = nowdate;
          updateFin1IdList.add(rows[i].shipment_gid);
        }
      }
      // 2.3、更新
      $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","log_audit_user","log_audit_time")
      if (updateCusIdList.length > 0) {
        $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",updateCusIdList)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.CUSTOMOS_AUDIT")
        .set("log_audit_user",user)
        .set("log_audit_time",nowdate)
        .update()
      }
      if (updateFin1IdList.length > 0) {
        $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",updateFin1IdList)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("log_audit_user",user)
        .set("log_audit_time",nowdate)
        .update()
      }
    }else {
      // 3、审批驳回
      if (remark == null || remark == '' || remark == undefined) {
          throw '驳回时，请填写备注'
      }
      for (var i = 0; i < rows.length; i++) {
        rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_REJECT";
        rows[i].user_defined6_icon_gid = "TRINA.SER_AUDIT";
        rows[i].log_audit_user = user;
        rows[i].log_audit_time = nowdate;
      }
      $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","log_audit_user","log_audit_time")
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
          .set("user_defined6_icon_gid", "TRINA.SER_AUDIT")
          .set("log_audit_user",user)
          .set("log_audit_time",nowdate)
          .update()
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_log_audit=============end==========")
  if (status == '1') {
    settlementRecord($,updateCusIdList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.CUSTOMOS_AUDIT",user,aux.remark);
    settlementRecord($,updateFin1IdList,"TRINA.SH_LOG_APPROVED","TRINA.LOG_AUDIT","TRINA.FIN1_AUDIT",user,aux.remark);
    response.code = 'none'
    response.message = '审核通过'
  }else {
    settlementRecord($,idList,"TRINA.SH_LOG_REJECT","TRINA.LOG_AUDIT","TRINA.SER_AUDIT",user,aux.remark);
    response.code = 'none'
    response.message = '驳回成功'
  }
}
//一级财务审核
actions.tms_fin1_audit = function($,namespace,request,response){
  logmsg("========tms_fin1_audit============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user=$.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
  if(user_num.size()>0){
    var user1 = user_num[0].label
  }else{
    var user1 = user
  }
  var status = aux.status
  var remark = aux.remark;
  var reject = aux.reject;

  // 1、数据状态校验
  var idList = common.arrayList();
  // 查询结算公司ID，用于更新结算单数据
  var erpIdDatas = $.queryService.select("erp_id").findAll();
  var erpIdCheckMap = common.hashMap();
  if (erpIdDatas.length <= 0) {
    throw '结算公司基础数据丢失，请联系管理员处理'
  }else {
    for (var i = 0; i < erpIdDatas.length; i++) {
      erpIdCheckMap.put(erpIdDatas[i].code,erpIdDatas[i].id);
    }
  }
  for (var i = 0; i < rows.length; i++) {
    if (status==1) {
      // 1.1、审批通过时构造通过数据
      rows[i].user_defined4_icon_gid = "TRINA.SH_FIN1_APPROVED";
      rows[i].user_defined6_icon_gid = "TRINA.PUR_AUDIT";
      rows[i].fin1_audit_user = user;
      rows[i].fin1_audit_time = nowdate;
      if (_isNullOrEmpty(rows[i].budget_number)) {
        throw '运单['+ rows[i].shipment_xid +']的预算号为空，请先更新后再审批'
      }
      if (_isNullOrEmpty(rows[i].cost_center)) {
        throw '运单['+ rows[i].shipment_xid +']的成本中心为空，请先更新后再审批'
      }
      // 获取结算公司Id
      if (_isNullOrEmpty(rows[i].clearing_company)) {
        throw '运单['+ rows[i].shipment_xid +']的结算公司为空，请先更新后再审批'
      }else {
        if (rows[i].clearing_company == 'TCZ[N]') {
          rows[i].clearing_company_erp_id = erpIdCheckMap.get('TCZ');
        }else if (rows[i].clearing_company == 'TST[N]') {
          rows[i].clearing_company_erp_id = erpIdCheckMap.get('TST');
        }else {
          rows[i].clearing_company_erp_id = erpIdCheckMap.get(rows[i].clearing_company);
        }
      }
      if (_isNullOrEmpty(rows[i].clearing_company_erp_id)) {
        throw '根据运单['+ rows[i].shipment_xid +']的结算公司['+ rows[i].clearing_company +']，查询不到结算公司ERPID，请联系系统管理员处理'
      }
    }else {
      // 1.2、驳回时校验aux数据，并构造驳回数据
      if (reject == null || reject == '' || reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      if (remark == null || remark == '' || remark == undefined) {
        throw '驳回时，请填写备注'
      }
      rows[i].user_defined4_icon_gid = "TRINA.SH_REJECT";
      rows[i].user_defined6_icon_gid = reject;
      rows[i].fin1_audit_user = user;
      rows[i].fin1_audit_time = nowdate;
    }
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].shipment_gid);
  }
  // 1.3、校验勾选数据是否全部为一级财务处理阶段
  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.FIN1_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","fin1_audit_user","fin1_audit_time","clearing_company_erp_id")
    if (status==1) {
      // 3、校验费用明细的会计科目、ERP费用类型是否全部不为空
      var checkCostList = $.queryService.select("tms_settlement_cost").in("shipment_gid",idList).and("accounting_subject is null or erp_cost_type is null or tax_rate is null").findAll();
      if (checkCostList.length > 0) {
        // 有为空的情况，则循环按结算单分组，分别查询会计科目和ERP费用类型，查询不到则报错
        var cost_attribute_basemodel_map = common.get_cost_attribute($)
        var checkCostMap = common.hashMap();
        for (var i = 0; i < checkCostList.length; i++) {
          if (!checkCostMap.get(checkCostList[i].shipment_gid)) {
            // 循环取成本中心
            for (var j = 0; j < checkList.length; j++) {
              if (checkList[j].shipment_gid == checkCostList[i].shipment_gid) {
                checkCostMap.put(checkCostList[i].shipment_gid,checkList[j].cost_center);
                break;
              }
            }
          }
          var cost_center = checkCostMap.get(checkCostList[i].shipment_gid);
          // 取成本中心属性
          var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(cost_center);
          logmsg(checkCostList[i].shipment_gid+"====成本中心属性为====="+cost_attribute);
          // 获取税率、会计科目、ERP费用类型
          var map=common.get_cost_erp_type(checkCostList[i].rate_item,cost_attribute,cost_attribute_basemodel_map,checkCostList[i].cost_gid)
          logmsg("====map为"+common.toJson(map))
          if (_isNullOrEmpty(map.accounting_subject)) {
            throw '根据运单['+ checkCostList[i].shipment_gid +']的成本中心['+ cost_center +']，查询不到费用类型['+ checkCostList[i].rate_item +']的会计科目，请维护参数配置或更换费用类型或更换成本中心'
          }
          if (_isNullOrEmpty(map.erp_cost_type)) {
            throw '根据运单['+ checkCostList[i].shipment_gid +']的成本中心['+ cost_center +']，查询不到费用类型['+ checkCostList[i].rate_item +']的erp费用类型，请维护参数配置或更换费用类型或更换成本中心'
          }
          if (_isNullOrEmpty(map.tax_rate)) {
            throw '根据运单['+ checkCostList[i].shipment_gid +']的费用类型['+ checkCostList[i].rate_item +']的查询不到税率，请维护参数配置'
          }
          checkCostList[i].put("accounting_subject",map.accounting_subject)
          checkCostList[i].put("erp_cost_type",map.erp_cost_type)
          checkCostList[i].put("tax_rate",map.tax_rate)
        }
        $.queryService.batchUpdate("tms_settlement_cost",checkCostList);
      }
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
        .set("fin1_audit_user",user)
        .set("fin1_audit_time",nowdate)
        .update()
    }else {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", reject)
        .set("fin1_audit_user",user)
        .set("fin1_audit_time",nowdate)
        .update()
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_fin1_audit=============end==========")
  if (status == '1') {
    settlementRecord($,idList,"TRINA.SH_FIN1_APPROVED","TRINA.FIN1_AUDIT","TRINA.PUR_AUDIT",user,aux.remark);
    response.code = 'none'
    response.message = '审核通过'
  }else {
    settlementRecord($,idList,"TRINA.SH_REJECT","TRINA.LOG_AUDIT",reject,user,aux.remark);
    response.code = 'none'
    response.message = '驳回成功'
  }
}
//采购审核
actions.tms_pur_audit = function($,namespace,request,response){
  logmsg("========tms_pur_audit============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user=$.userName;
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }else{
    var user1 = user
  }
  var status = aux.status;
  var remark = aux.remark;
  var reject = aux.reject;

  // 1、数据状态校验
  var idList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (status==1) {
      // 1.1、审批通过时构造通过数据
      rows[i].user_defined4_icon_gid = "TRINA.SH_PUR_APPROVED";
      rows[i].user_defined6_icon_gid = "TRINA.FIN_AUDIT";
      rows[i].pur_audit_user = user;
      rows[i].pur_audit_time = nowdate;
    }else {
      // 1.2、驳回时校验aux数据，并构造驳回数据
      if (reject == null || reject == '' || reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      if (remark == null || remark == '' || remark == undefined) {
        throw '驳回时，请填写备注'
      }
      rows[i].user_defined4_icon_gid = "TRINA.SH_PUR_REJECT";
      rows[i].user_defined6_icon_gid = reject;
      rows[i].pur_audit_user = user;
      rows[i].pur_audit_time = nowdate;
    }
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].shipment_gid);
  }
  // 1.3、校验勾选数据是否全部为采购处理阶段
  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.PUR_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","pur_audit_user","pur_audit_time");
    if (status==1) {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN_AUDIT")
        .set("pur_audit_user",user)
        .set("pur_audit_time",nowdate)
        .update()
    }else {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT")
        .set("user_defined6_icon_gid", reject)
        .set("pur_audit_user",user)
        .set("pur_audit_time",nowdate)
        .update()
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_pur_audit=============end==========")
  if (status == '1') {
    settlementRecord($,idList,"TRINA.SH_PUR_APPROVED","TRINA.PUR_AUDIT","TRINA.FIN_AUDIT",user,aux.remark);
    response.code = 'none'
    response.message = '审核通过'
  }else {
    settlementRecord($,idList,"TRINA.SH_PUR_REJECT","TRINA.PUR_AUDIT",reject,user,aux.remark);
    response.code = 'none'
    response.message = '驳回成功'
  }
}
//二级财务审核
actions.tms_fin_audit = function($,namespace,request,response){
  logmsg("========tms_fin_audit============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user = $.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
  if(user_num.size()>0){
    var user1 = user_num[0].label
  }else{
    var user1 = user
  }
  var status = aux.status;
  var remark = aux.remark;
  var reject = aux.reject;

  // 1、数据状态校验
  var idList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (status==1) {
      // 1.1、审批通过时构造通过数据
      rows[i].user_defined4_icon_gid = "TRINA.SH_FIN_APPROVED";
      rows[i].user_defined6_icon_gid = "TRINA.SH_FIN_APPROVED";
      rows[i].fin2_audit_user = user;
      rows[i].fin2_audit_time = nowdate;
    }else {
      // 1.2、驳回时校验aux数据，并构造驳回数据
      if (reject == null || reject == '' || reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      if (remark == null || remark == '' || remark == undefined) {
        throw '驳回时，请填写备注'
      }
      rows[i].user_defined4_icon_gid = "TRINA.SH_REJECT";
      rows[i].user_defined6_icon_gid = reject;
      rows[i].fin2_audit_user = user;
      rows[i].fin2_audit_time = nowdate;
    }
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].shipment_gid);
  }
  // 1.3、校验勾选数据是否全部为二级财务处理阶段
  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.FIN_AUDIT").eq("execute_bu","支架").findAll();

  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","fin2_audit_user","fin2_audit_time");
    if (status==1) {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("fin2_audit_user",user)
        .set("fin2_audit_time",nowdate)
        .update()
    }else {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", reject)
        .set("fin2_audit_user",user)
        .set("fin2_audit_time",nowdate)
        .update()
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_fin_audit=============end==========")
  if (status == '1') {
    settlementRecord($,idList,"TRINA.SH_FIN_APPROVED","TRINA.FIN_AUDIT","TRINA.SH_FIN_APPROVED",user,aux.remark);
    response.code = 'none'
    response.message = '审核通过'
  }else {
    settlementRecord($,idList,"TRINA.SH_REJECT","TRINA.FIN_AUDIT",reject,user,aux.remark);
    response.code = 'none'
    response.message = '驳回成功'
  }
}
//单证/关务审核
actions.tms_cus_audit = function($,namespace,request,response){
  logmsg("========tms_cus_audit============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user = $.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }else{
    var user1 = user
  }
  var status = aux.status
  var remark= aux.remark;
  var reject=aux.reject;

  // 1、数据状态校验
  var idList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    // 1.1、审批通过时构造通过数据
    if (status==1) {
      rows[i].user_defined4_icon_gid = "TRINA.SH_CUSTOMOS_APPROVED";
      rows[i].user_defined6_icon_gid = "TRINA.FIN1_AUDIT";
      rows[i].customs_audit_user = user;
      rows[i].customs_audit_time = nowdate;
    }else {
      // 1.2、驳回时校验aux数据，并构造驳回数据
      if (reject == null || reject == '' || reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      if (remark == null || remark == '' || remark == undefined) {
        throw '驳回时，请填写备注'
      }
      rows[i].user_defined4_icon_gid = "TRINA.SH_CUSTOMOS_REJECT";
      rows[i].user_defined6_icon_gid = reject;
      rows[i].customs_audit_user = user;
      rows[i].customs_audit_time = nowdate;
    }
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].shipment_gid);
  }
  // 1.3、校验勾选数据是否全部为单证关务处理阶段
  var checkList = $.queryService.select("tms_settlement").in("shipment_gid",idList).eq("user_defined6_icon_gid","TRINA.CUSTOMOS_AUDIT").eq("execute_bu","支架").findAll();

  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","customs_audit_user","customs_audit_time");
    if (status==1) {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_CUSTOMOS_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("customs_audit_user",user)
        .set("customs_audit_time",nowdate)
        .update()
    }else {
      $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid",idList)
        .set("user_defined4_icon_gid", "TRINA.SH_CUSTOMOS_REJECT")
        .set("user_defined6_icon_gid", reject)
        .set("customs_audit_user",user)
        .set("customs_audit_time",nowdate)
        .update()
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_cus_audit=============end==========")
  if (status == '1') {
    settlementRecord($,idList,"TRINA.SH_FIN_APPROVED","TRINA.CUSTOMOS_AUDIT","TRINA.FIN1_AUDIT",user,aux.remark);
    response.code = 'none'
    response.message = '审核通过'
  }else {
    settlementRecord($,idList,"TRINA.SH_CUSTOMOS_REJECT","TRINA.CUSTOMOS_AUDIT",reject,user,aux.remark);
    response.code = 'none'
    response.message = '驳回成功'
  }
}

function settlementRecord($,shipment_gid_list,settlement_status,stage1,stage2,user_name,remark){
  var settlementRecordList = common.arrayList();
  for (var i = 0; i < shipment_gid_list.length; i++) {
    var settlementRecordMap = common.hashMap();
    settlementRecordMap.put("shipment_gid",shipment_gid_list[i]);
    settlementRecordMap.put("status",settlement_status);
    settlementRecordMap.put("stage1",stage1);
    settlementRecordMap.put("stage2",stage2);
    settlementRecordMap.put("remark",remark);
    settlementRecordMap.put("audit_user",user_name);
    settlementRecordMap.put("audit_date",common.now());
    settlementRecordList.add(settlementRecordMap);
  }
  if (settlementRecordList.length > 0) {
    $.queryService.batchInsert("tms_settlement_log",settlementRecordList);
  }
}

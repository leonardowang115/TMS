function logmsg(msg){
    common.getLogger("********tms_audit.js********").info(msg)
}

//承运商补差审批
actions.tms_ser_audit_c = function($,namespace,request,response){
  logmsg("========tms_ser_audit_c============start=========")
  var rows = request.body.selectedRows;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  var nowdate = $.now();
  var user = $.userName
  var idList = common.arrayList();
  for(var i=0;i<rows.length;i++) {
    idList.add(rows[i].id);
  }
  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.SER_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    $.queryService.createUpdate("tms_settlement_cost").in("id",idList)
    .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
    .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT")
    .set("serv_audit_user",user)
    .set("serv_audit_time",nowdate)
    .update()
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  response.code = 'none'
  response.message = '审核通过'
  logmsg("========tms_ser_audit_c=============end==========")
}

//物流补差审批
actions.tms_log_audit_c = function($,namespace,request,response){
  logmsg("========tms_log_audit_c============start=========")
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
  var status = aux.status
  var remark = aux.remark;
  var checkMap = common.hashMap(); //单证关务审批基础数据校验map

  // 1、数据状态校验--是否为物流处理阶段
  var idList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    remark = _isNullOrEmpty(remark) ? remark : (user1+':'+remark);
    rows[i].remark = _isNullOrEmpty(rows[i].remark) ? remark : (rows[i].remark + '\n' +remark);
    idList.add(rows[i].id);
  }

  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    if (status==1) {
      // 2、审批通过
      // 2.1、物流审批，国际支架业务，判断是否进入单证关务审批--基础数据校验
      var tmsBasemodelList=$.queryService.select("tms_base_model").isNull("is_active").eq("query_type","expense_details").eq("execute_bu","支架").findAll();
      for (var i = 0; i < tmsBasemodelList.length; i++) {
        if (!checkMap.get(tmsBasemodelList[i].des)) {
          checkMap.put(tmsBasemodelList[i].des,1);
        }
      }
      // 2.2、数据分类
      var updateFin1IdList = common.arrayList();
      var updateCusIdList = common.arrayList();
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].bs__order_type == '国内支架') {
          rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_APPROVED";
          rows[i].user_defined6_icon_gid = "TRINA.FIN1_AUDIT";
          rows[i].log_audit_user = user;
          rows[i].log_audit_time = nowdate;
          updateFin1IdList.add(rows[i]);
        }else {
          if (checkMap.get(rows[i].rate_item)) {
            rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_APPROVED";
            rows[i].user_defined6_icon_gid = "TRINA.CUSTOMOS_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_time = nowdate;
            updateCusIdList.add(rows[i]);
          }else {
            rows[i].user_defined4_icon_gid = "TRINA.SH_LOG_APPROVED";
            rows[i].user_defined6_icon_gid = "TRINA.FIN1_AUDIT";
            rows[i].log_audit_user = user;
            rows[i].log_audit_time = nowdate;
            updateFin1IdList.add(rows[i]);
          }
        }
      }
      // 2.3、分别更新数据
      $.queryService.batchUpdate("tms_settlement_cost",updateFin1IdList,"user_defined4_icon_gid","user_defined6_icon_gid","remark","log_audit_user","log_audit_time")
      $.queryService.batchUpdate("tms_settlement_cost",updateCusIdList,"user_defined4_icon_gid","user_defined6_icon_gid","remark","log_audit_user","log_audit_time")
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
      $.queryService.batchUpdate("tms_settlement_cost",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","log_audit_user","log_audit_time")
    }
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  response.code = 'none'
  response.message = '审核通过'
  logmsg("========tms_log_audit_c=============end==========")
}

//一级财务补差审批
actions.tms_fin1_audit_c = function($,namespace,request,response){
  logmsg("========tms_fin1_audit_c============start=========")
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
  var status = aux.status
  var remark = aux.remark;
  var reject = aux.reject;

  // 1、数据状态校验
  var idList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (status==1) {
      // 1.1、审批通过时构造通过数据
      rows[i].user_defined4_icon_gid = "TRINA.SH_FIN1_APPROVED";
      rows[i].user_defined6_icon_gid = "TRINA.PUR_AUDIT";
      rows[i].fin1_audit_user = user;
      rows[i].fin1_audit_time = nowdate;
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
    idList.add(rows[i].id);
  }
  // 1.3、校验勾选数据是否全部为一级财务处理阶段
  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.FIN1_AUDIT").eq("execute_bu","支架").findAll();
  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement_cost",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","fin1_audit_user","fin1_audit_time");
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_fin1_audit_c=============end==========")
  response.code = 'none'
  response.message = '审核通过'
}

//采购补差审批
actions.tms_pur_audit_c = function($,namespace,request,response){
  logmsg("========tms_pur_audit_c============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user = $.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll();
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
    idList.add(rows[i].id);
  }
  // 1.3、校验勾选数据是否全部为采购处理阶段
  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.PUR_AUDIT").eq("execute_bu","支架").findAll();

  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement_cost",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","pur_audit_user","pur_audit_time");
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_pur_audit_c=============end==========")
  response.code = 'none'
  response.message = '审核通过'
}

//二级财务补差审批
actions.tms_fin_audit_c = function($,namespace,request,response){
  logmsg("========tms_fin_audit_c============start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg('========选中的数据为=============' +common.toJson(rows))
  logmsg('========aux=============' + aux)
  var nowdate = $.now();
  var user = $.userName
  var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll();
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
    idList.add(rows[i].id);
  }
  // 1.3、校验勾选数据是否全部为二级财务处理阶段
  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.FIN_AUDIT").eq("execute_bu","支架").findAll();

  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement_cost",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","fin2_audit_user","fin2_audit_time");
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_fin_audit_c=============end==========")
  response.code = 'none'
  response.message = '审核通过'
}

//单证关务补差审批
actions.tms_cus_audit_c = function($,namespace,request,response){
  logmsg("========tms_cus_audit_c============start=========")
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
  var status = aux.status
  var remark = aux.remark;
  var reject = aux.reject;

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
    idList.add(rows[i].id);
  }
  // 1.3、校验勾选数据是否全部为单证关务处理阶段
  var checkList = $.queryService.select("tms_settlement_cost").in("id",idList).eq("user_defined6_icon_gid","TRINA.CUSTOMOS_AUDIT").eq("execute_bu","支架").findAll();

  if (checkList.length == idList.length) {
    // 2、批量更新
    $.queryService.batchUpdate("tms_settlement_cost",rows,"user_defined4_icon_gid","user_defined6_icon_gid","remark","customs_audit_user","customs_audit_time");
  }else {
    throw '勾选的数据中，已被他人更新，请刷新后重试'
  }
  logmsg("========tms_cus_audit_c=============end==========")
  response.code = 'none'
  response.message = '审核通过'
}

function logmsg(msg){
  common.getLogger("**********audit_sum********").info(msg);
}
//承运商审批
actions.ser_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_ser') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_ser') {
    flag = '国内'
  }
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var user = $.userName;
  var flag = aux.flag;
  logmsg("=========aux=========" + aux);
  var user = $.userName;
  var nowdate = $.now();
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  for(var i =0 ;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.SER_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.SER_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    logmsg("=========shipments=========" + shipments);
    for (var j = 0; j < shipments.length; j++) {
      // 2023-06-16 物流审批通过时，更新预算号
      logmsg("--------rows[i].attribute18-----"+shipments[j].attribute18)
      if (_isNullOrEmpty(shipments[j].attribute18)) {
        var return_map = getBudgetId($,shipments[j].attribute3,shipments[j].attribute4,shipments[j].parcel_zone,check_map1,check_map2)
        check_map1 = return_map.check_map1;
        check_map2 = return_map.check_map2;
        shipments[j].attribute18 = return_map.budget_id;
      }
      // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核
      // 2021-04-22 gaoyang 国内承运商确认不再跳过物流审核 海外仍跳过
      var shipment_defined3 = $.queryService.select("shipment").eq("shipment_gid",shipments[j].shipment_gid).findAll()
      var user_defined3_icon_gid = shipment_defined3[0].user_defined3_icon_gid
      var cost_type_n = $.queryService.select("shipment_cost").eq("shipment_gid", shipments[j].shipment_gid).eq("cost_type","A").findAll()
      logmsg("--------ddd-----"+cost_type_n.size())
      logmsg("--------user_defined3_icon_gid-----"+user_defined3_icon_gid)
      if (flag == "国内") {
        //2021-04-27 GAOYANG 国内新增校验是否有POD图片，无则承运商不能审核
        if (shipments[j].ship_pod_count <= 0 && shipments[j].user_defined1_icon_gid != 'TRINA.BS_CANCEL') {
          throw "运单：【" + shipments[j].shipment_gid + "】尚未上传POD图片，不能审核！";
        }
        // 2021-06-28 颜琳要求，国内承运商通过，仍需自动通过物流
        if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("attribute18", shipments[j].attribute18)
          .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
        }else {
          //2021-04-22 gaoyang 国内承运商确认不再跳过物流审核，更新下一个处理人字段
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT")
          .set("attribute18", shipments[j].attribute18).update()
        }
      }else {
        //2021-04-22 gaoyang 海外承运商确认，跳过物流审核，更新下一个处理人字段，并将物流审核人和审核时间同步承运商确认信息
        var remark = shipment_defined3[0].remark;
        if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
          hwAutoApproved($,shipments[j],shipments[j].shipment_gid,aux,nowdate,user,remark,"承运商");
        }else {
          // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核,否则不跳过
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipments[j].shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT")
          .set("attribute18", shipments[j].attribute18).update()
        }
      }
    }
  }
}

//物流审批
actions.log_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_log') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_log') {
    flag = '国内'
  }
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("===========aux=========" + aux)
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList();
  for(var i=0;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    logmsg("===========flag=========" + flag)
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    logmsg("==========shipments===========" + shipments);
    reject_list_shipment.addAll(shipments)
    for (var j = 0; j < shipments.length; j++) {
      var remark = aux.Remark;
      var shipment_gid  = shipments[j].shipment_gid;
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[j].remark;
      if(remark != null && remark != ""){
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark+'\n'+user1+":"+remark
        }else {
          remark = user1+":"+remark
        }
      }else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        // 2023-06-14 物流审批通过时，更新预算号
        if (_isNullOrEmpty(shipments[j].attribute18)) {
          var return_map = getBudgetId($,shipments[j].attribute3,shipments[j].attribute4,shipments[j].parcel_zone,check_map1,check_map2)
          check_map1 = return_map.check_map1;
          check_map2 = return_map.check_map2;
          shipments[j].attribute18 = return_map.budget_id;
        }
        //2021-04-26 gaoyang 海外物流审核新增关务审核和单证审核
        if (flag == '海外') {
          hwAutoApproved($,shipments[j],shipment_gid,aux,nowdate,user,remark,"物流");
        }else {
          //国内
          //2021-04-22 gaoyang 物流审核确认，更新下一个处理人字段--一级财务
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("attribute18", shipments[j].attribute18)
          .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        }
      }else{
        //2021-04-22 gaoyang 物流审核驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
        .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",aux.Remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
        .set("user_defined6_icon_gid", "TRINA.SER_AUDIT")
        .set("attribute18", shipments[j].attribute18).set("remark",aux.Remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 物流驳回时发送邮件通知承运商
    msg = rejectSendEmail($,reject_list_shipment,"TRINA.SER_AUDIT","物流");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}
//采购审批
actions.pur_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_pur') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_pur') {
    flag = '国内'
  }
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }else {
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList()
  for(var i=0;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.PUR_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.PUR_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    reject_list_shipment.addAll(shipments);
    for (var j = 0; j < shipments.length; j++) {
      var remark = aux.Remark
      var shipment_gid  = shipments[j].shipment_gid
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[j].remark;
      if(remark != null && remark != ""){
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark+'\n'+user1+":"+remark
        }else {
          remark = user1+":"+remark
        }
      }else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        // 2023-06-15 gaoyang 物流计划审批时校验成本中心是否为N，是则报错，提示同财务线下沟通
        if (shipments[j].attribute4 == 'N') {
          throw '运单['+ shipments[j].shipment_xid +']的成本中心为N，不能审批通过，请同财务线下沟通'
        }
        //2021-04-22 gaoyang 采购确认，更新下一个处理人字段
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()

      }else{
        //2021-04-22 gaoyang 采购驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()

      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 采购驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,reject_list_shipment,aux.reject,"采购");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

//一级财务审批
actions.fin1_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_fin1') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_fin1') {
    flag = '国内'
  }
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  var rows =actionData.selectedRows;
  logmsg("============rows============"+rows)
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList();
  for(var i=0;i<rows.length;i++){
    logmsg("=========rows[i]==========" + rows[i])
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.FIN1_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.FIN1_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    logmsg("=========shipments==========" + shipments)
    reject_list_shipment.addAll(shipments);
    for (var k = 0; k < shipments.length; k++) {
      var remark = aux.Remark
      var shipment_gid  = shipments[k].shipment_gid
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[k].remark;
      if(remark != null && remark != ""){
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark+'\n'+user1+":"+remark
        }
        else {
          remark = user1+":"+remark
        }
      }
      else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        //2021-04-28 gaoyang 新增校验[成本中心，预算号，明细的ERP类别，会计科目]
        var attribute4 = shipments[k].attribute4;
        var budget_id = shipments[k].budget_id;
        // 2023-06-14 gaoyang 物流审批通过时，更新预算号--一级财务检查物流是否成功更新，否则再次查询基础数据
        if (_isNullOrEmpty(budget_id)) {
          var return_map = getBudgetId($,shipments[k].attribute3,shipments[k].attribute4,shipments[k].parcel_zone,check_map1,check_map2)
          check_map1 = return_map.check_map1;
          check_map2 = return_map.check_map2;
          shipments[k].attribute18 = return_map.budget_id;
          budget_id = return_map.budget_id;
        }
        var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipments[k].shipment_gid).findAll();
        logmsg("============shipment_costQuery============"+shipment_costQuery)
        //校验成本中心和预算号
        if (attribute4 == null || attribute4 == '' || attribute4 == undefined) {
          throw "运单：【" + shipments[k].shipment_gid + "】成本中心不能为空"
        }
        if (budget_id == null || budget_id == '' || budget_id == undefined) {
          throw "运单：【" + shipments[k].shipment_gid + "】预算号不能为空"
        }
        for (var j = 0; j < shipment_costQuery.length; j++) {
          if (shipment_costQuery[j].accessorial == null || shipment_costQuery[j].accessorial == '' || shipment_costQuery[j].accessorial == undefined) {
            throw "运单：【" + shipments[k].shipment_gid + "】的明细的会计科目不能为空"
          }
          if (shipment_costQuery[j].erp_type1 == null || shipment_costQuery[j].erp_type1 == '' || shipment_costQuery[j].erp_type1 == undefined) {
            throw "运单：【" + shipments[k].shipment_gid + "】的明细的ERP类别不能为空"
          }
        }
        //2021-04-22 gaoyang 一级财务确认，更新下一个处理人字段
        var clear_company = shipments[k].attribute3
        if (clear_company =='TCZ[N]'){
          clear_company = "TCZ"
        }
        if(clear_company =='TST[N]'){
          clear_company = "TST"
        }
        var check_num_list = $.jdbcTemplate.queryForList("select count(1) num from tri_erp_id where code='" + clear_company + "'")
        //2021-09-29 gaoyang 一级财务确认，更新内部结算公司代码
        var attribute3_inner = shipments[k].attribute3_inner;
        var check_num_list_inner = common.arrayList();
        if (attribute3_inner != null && attribute3_inner != undefined && attribute3_inner != '') {
          check_num_list_inner = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='" + attribute3_inner + "'")
  			  logmsg("=====check_num_list_inner=====" + check_num_list_inner)
        }
        if(check_num_list[0].num > 0){
          var erp_id_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='"+clear_company+"'")
          logmsg("===="+"select id from tri_erp_id where code='"+clear_company+"'"+"=====")
          var erp_id = erp_id_list[0].id
          logmsg("======="+erp_id+"======")
          if (shipments[k].inco_term_gid == 'FOB' && shipments[k].attribute_number5 == 1) {
            //如果是FOB陆运业务，则更新shipment_cost的内部结算公司代码
            var update_shipment_cost_sql = "update shipment_cost sc set sc.internal_erpid = (select id from tri_erp_id where code = sc.clearing_company_internal), sc.user_defined4_icon_gid='TRINA.SH_FIN1_APPROVED', sc.user_defined6_icon_gid = 'TRINA.PUR_AUDIT', sc.remark = '"+ remark +"', sc.fin1_audit_user = '"+ user +"', sc.fin1_audit_date = sysdate - 1/3 where sc.shipment_gid = '"+ shipment_gid +"'"
    			  logmsg("=====update_shipment_cost_sql=====" + update_shipment_cost_sql)
            $.queryService.jdbcTemplate.update(update_shipment_cost_sql)
          }else {
            $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
            .set("remark",remark)
            .set("fin1_audit_user",user)
            .set("fin1_audit_date",nowdate)
            .update()
          }
          if (check_num_list_inner.size() > 0) {
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
            .set("remark",remark)
            .set("fin1_audit_user",user)
            .set("fin1_audit_date",nowdate)
            .set("attribute_number9",erp_id)
            .set("attribute18",budget_id) //预算号
            .set("attribute3_inner_erpid",check_num_list_inner[0].id)
            .update()
          }else {
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
            .set("remark",remark)
            .set("fin1_audit_user",user)
            .set("fin1_audit_date",nowdate)
            .set("attribute_number9",erp_id)
            .set("attribute18",budget_id) //预算号
            .update()
          }
        }else{
          throw("结算公司"+clear_company+"找不到对应的ERP ID ，请联系IT人员")
        }
      }else{
        //2021-04-22 gaoyang 一级财务驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()

      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 一级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,reject_list_shipment,aux.reject,"财务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

//二级财务审批
actions.fin_audit_sum = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_fin') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_fin') {
    flag = '国内'
  }
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList()
  for(var i=0;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.FIN_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.FIN_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    reject_list_shipment.addAll(shipments)
    //2021-04-22 gaoyang 二级财务确认，更新下一个处理人字段
    for (var k = 0; k < shipments.length; k++) {
      var remark = aux.Remark

      var shipment_gid  = shipments[k].shipment_gid
      var erpbudget  = shipments[k].budget_id
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[k].remark;
      if(remark != null && remark != ""){
        if(shipment_remark != null ){
          remark = shipment_remark+'\n'+user1+":"+remark
        }
        else {
          remark = user1+":"+remark
        }
      }
      else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        logmsg("=====erpbudget=="+erpbudget)
        logmsg("=====remark=="+remark)
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED").set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED").set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
        //更新会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
        var shipment_cost_data = $.queryService.select("shipment_costQuery").eq("shipment_gid", shipment_gid).findAll()
        if(shipment_cost_data.length>0){
          for(var j=0 ;j<shipment_cost_data.length; j++){
            var shipment_cost_seqno = shipment_cost_data[j].shipment_cost_seqno
            var accessorial = shipment_cost_data[j].accessorial
            var erp_type1 = shipment_cost_data[j].erp_type1
            var tax_rate1 =shipment_cost_data[j].tax_rate1

            if(accessorial != null){
              $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
              .set("accessorial_code", accessorial).update()
            }
            if(erp_type1 != null){
              $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
              .set("erp_type",erp_type1).update()
            }
            if(tax_rate1 != null){
              $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
                  .set("tax_rate",tax_rate1).update()
            }
          }
        }
        //把当前预算号更新到sp.att18.//测试案例TRINA.S18041800039
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("remark",remark).set("fin_audit_user",user)
        .set("fin_audit_date",nowdate)
        .update()
        if(erpbudget != null){
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("attribute18",erpbudget)
          .update()
        }
      }else{
        //2021-04-22 gaoyang 二级财务驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()

      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 二级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,reject_list_shipment,aux.reject,"财务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

//海外关务审批
actions.cus_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_cus') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_cus') {
    flag = '国内'
  }
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var status = aux.status
  var user = $.userName;
  logmsg("=========aux=========" + aux);
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList();
  for(var i =0 ;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.CUS_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.CUS_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    reject_list_shipment.addAll(shipments)
    for (var k = 0; k < shipments.length; k++) {
      var remark = aux.Remark
      var shipment_gid  = shipments[k].shipment_gid
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[k].remark
      if(remark != null && remark != ""){
        if(shipment_remark != null ){
          remark = shipment_remark+'\n'+user1+":"+remark
        }else {
          remark = user1+":"+remark
        }
      }else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        //2021-04-28 gaoyang 海外关务确认，更新下一个处理人
        var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
        var doc = true;
        for (var j = 0; j < shipment_costQuery.length; j++) {
          if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '电放费') {
            if (shipments[k].orr__attribute14.toString().match("备货") == null && shipments[k].orr__attribute14.toString().match("TJP") == null && shipments[k].orr__attribute14.toString().match("TAU") == null && shipments[k].orr__attribute14.toString().match("TSW") == null && shipments[k].orr__attribute14.toString().match("TUS") == null && shipments[k].orr__attribute14.toString().match("TSA") == null && shipments[k].orr__attribute14.toString().match("TEDC") == null && shipments[k].orr__attribute14.toString().match("TVN") == null && shipments[k].orr__attribute14.toString().match("TTL") == null && shipments[k].orr__attribute14.toString().match("TIGER") == null && shipments[k].orr__attribute14.toString().match("泰国") == null && shipments[k].orr__attribute14.toString().match("越南") == null) {
              // 收货人不含这十个字符串的，则进入单证
              // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
              var pi_check = shipments[k].attribute2.toString().split("-")[0];
              logmsg("=========attribute2=========" + shipments[k].attribute2)
              logmsg("=========shipment_gid=========" + shipment_gid)
              logmsg("=========pi_check=========" + pi_check)
              if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
                doc = false;
              }
              break;
            }
          }
        }
        if (doc) {
          //跳过单证
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
        }else {
          //不跳过单证
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
        }
      }else {
        //驳回
        //2021-04-22 gaoyang 关务驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_CUS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_CUS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",aux.Remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 关务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,reject_list_shipment,aux.reject,"关务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

//海外单证审批
actions.doc_audit_sum = function($,namespace,request,response){
  var queryName = namespace;
  var flag = '';
  if (queryName == 'shipmentWithCostCnHwGroQuery' || queryName == 'shipmentWithCostCnHwGro_doc') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnGroQuery' || queryName == 'shipment_with_costCnGro_doc') {
    flag = '国内'
  }
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var status = aux.status
  var user = $.userName;
  logmsg("=========aux=========" + aux);
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  var reject_list_shipment = common.arrayList();
  for(var i =0 ;i<rows.length;i++){
    var attribute1 = rows[i].attribute1;
    var attribute12 = rows[i].attribute12;
    var shipments = common.arrayList()
    if (flag == "国内") {
      shipments = $.queryService.select("shipment_with_costCnQuery").and(" shipment_with_costCnQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCnQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.DOC_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }else {
      shipments = $.queryService.select("shipment_with_costCn_hwQuery").and(" shipment_with_costCn_hwQuery.attribute1 = '" + attribute1 + "' or shipment_with_costCn_hwQuery.attribute12 = '" + attribute12 + "' ").eq("user_defined6_icon_gid","TRINA.DOC_AUDIT").eq("user_defined4_icon_gid",rows[i].user_defined4_icon_gid).eq("attribute_number4",rows[i].attribute_number4).eq("servprov_gid",rows[i].servprov_gid).eq("source_location_gid",rows[i].source_location_gid).eq("dest_location_gid",rows[i].dest_location_gid).findAll();
    }
    reject_list_shipment.addAll(shipments)
    for (var k = 0; k < shipments.length; k++) {
      var remark = aux.Remark
      var shipment_gid  = shipments[k].shipment_gid
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      var shipment_remark = shipments[k].remark
      if(remark != null && remark != ""){
        if(shipment_remark != null ){
          remark = shipment_remark+'\n'+user1+":"+remark
        }else {
          remark = user1+":"+remark
        }
      }else {
        if(shipment_remark != null && shipment_remark != ""){
          remark = shipment_remark
        }
      }
      if(status == 1){
        //2021-04-28 gaoyang 海外单证确认，更新下一个处理人--一级财务
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      }else {
        //驳回
        //2021-04-22 gaoyang 单证驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_REJECT")
        .set("user_defined6_icon_gid", aux.reject)
        .set("remark",aux.Remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_REJECT")
        .set("user_defined6_icon_gid", aux.reject)
        .set("remark",aux.Remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 单证驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,reject_list_shipment,aux.reject,"单证");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

function rejectSendEmail($,rows,reject,examine) {//被驳回数据，驳回阶段，当前处理阶段
  var rejectUser = rejectUsers(reject)
  //驳回时，对结算单根据被驳回人分组，并发送提醒邮件
  //1、分组
  var group_by_rejected = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_rejected[rows[j].get(rejectUser)]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_rejected[rows[j].get(rejectUser)] = list;
    }else {
      group_by_rejected[rows[j].get(rejectUser)].add(rows[j])
    }
  }
  logmsg("=========group_by_rejected=========" + group_by_rejected);
  var msg = '';
  //2、遍历group_by_rejected分别给被驳回人发送邮件;
  for (var key in group_by_rejected) {
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list = group_by_rejected.get(key)
    var title="结算单审核"+ examine +"驳回提醒";
    var content = "您好！\n\t        您有以下结算单在审核中，被"+ examine +"驳回，请及时处理：\n\t"
    for (var k = 0; k < list.length; k++) {
      content = content + "            " + list[k].shipment_xid + "\n\t"
    }
    content = content + "谢谢！"
    logmsg("=========content=========" + content);
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListSql = ""
    if (reject == 'TRINA.SER_AUDIT') {
      emailListSql = "select * from location where location_xid = '"+ key +"'"
    }else {
      emailListSql = "select * from CONTACT where (contact_xid = 'TRINA-"+ key +"' or contact_xid = '"+ key +"') and email_address is not null";
    }
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      if (reject == 'TRINA.SER_AUDIT') {
        if (emailListSqlList[l].attribute4 != null || emailListSqlList[l].attribute4 != undefined || emailListSqlList[l].attribute4 != ""){
          var ser_address_list = emailListSqlList[l].attribute4.toString().split(",");
          logmsg("=========ser_address_list=========" + ser_address_list);
          for (var m = 0; m < ser_address_list.length; m++) {
            emailList.add(ser_address_list[m]);
            // emailList.add(emailListSqlList[l].attribute4);
          }
        }
      }else {
        emailList.add(emailListSqlList[l].email_address);
      }
    }
    // emailList.add("ian.gao@greaconsulting.com");//gaoyang测试账号
    logmsg("=========emailList=========" + emailList);
    //2.3其他-抄送列表、附件列表
    var emailCopyList = common.arrayList();//抄送邮箱列表
    var filesList = common.arrayList();//附件列表
    var code = "examineEmailMassage";//邮件配置code
    common.sendRejectShipmentMail(title, content, emailList, emailCopyList, filesList, code);
    if (emailListSqlList.size() <= 0) {
      if (msg == '') {
        msg = msg + key
      }else {
        msg = msg + ',' + key
      }
    }
  }
  return msg
}

function rejectUsers(reject) {
  if (reject == 'TRINA.CUS_AUDIT') {//关务
    return 'cus_audit_user'
  }else if (reject == 'TRINA.DOC_AUDIT') {//单证
    return 'doc_audit_user'
  }else if (reject == 'TRINA.FIN1_AUDIT') {//一级财务
    return 'fin1_audit_user'
  }else if (reject == 'TRINA.FIN_AUDIT') {//二级财务
    return 'fin_audit_user'
  }else if (reject == 'TRINA.LOG_AUDIT') {//物流
    return 'log_audit_user'
  }else if (reject == 'TRINA.PUR_AUDIT') {//采购
    return 'pur_audit_user'
  }else if (reject == 'TRINA.SER_AUDIT') {//承运商
    return 'servprov_gid__location_xid'
  }
}

function hwAutoApproved($,row,shipment_gid,aux,nowdate,user,remark,user_defined6_icon_gid_label) {
  //1、如果运单有费用为[国内查验费]，则不跳过关务审核，否则跳过
  var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
  var cus = true;
  var doc = true;
  for (var j = 0; j < shipment_costQuery.length; j++) {
    if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '查验费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '国内查验费') {
      cus = false;
      break;
    }
  }
  if (cus) {
    //2、如果运输计划的费项含改单/电放时需要审核,否则自动通过
    for (var k = 0; k < shipment_costQuery.length; k++) {
      if (shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '电放费') {
		    if (row.orr__attribute14 == null || row.orr__attribute14 == undefined || row.orr__attribute14 == '') {
          throw '收货人信息为空，请联系管理员处理';
        }
        if (row.orr__attribute14.toString().match("备货") != null || row.orr__attribute14.toString().match("TJP") != null || row.orr__attribute14.toString().match("TAU") != null || row.orr__attribute14.toString().match("TSW") != null || row.orr__attribute14.toString().match("TUS") != null || row.orr__attribute14.toString().match("TSA") != null || row.orr__attribute14.toString().match("TEDC") != null || row.orr__attribute14.toString().match("TVN") != null || row.orr__attribute14.toString().match("TTL") != null || row.orr__attribute14.toString().match("TIGER") != null || row.orr__attribute14.toString().match("泰国") != null || row.orr__attribute14.toString().match("越南") != null) {
          // 收货人含这是个字符串的，进入关务审核中，其他的为单证审核
          cus = false;
        }else {
          // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
          var pi_check = row.attribute2.toString().split("-")[0];
          logmsg("=========attribute2=========" + row.attribute2)
          logmsg("=========shipment_gid=========" + shipment_gid)
          logmsg("=========pi_check=========" + pi_check)
          if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
            doc = false;
          }
        }
        // doc = false;
        break;
      }
    }
    if (!cus) {
      //海外物流通过--处理人关务
      if (user_defined6_icon_gid_label == "物流") {
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
        .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        return '关务'
      }else if (user_defined6_icon_gid_label == "承运商") {
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
        .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
        return '关务'
      }
    }else {
      if (doc) {
        //单证通过、处理人-一级财务
        if (user_defined6_icon_gid_label == "物流") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TIRNA.ADMIN").set("doc_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("attribute18", row.attribute18)
          .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TIRNA.ADMIN").set("doc_audit_date",nowdate).update()
          return '一级财务'
        }else if (user_defined6_icon_gid_label == "承运商") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TIRNA.ADMIN").set("doc_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("attribute18", row.attribute18)
          .set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TIRNA.ADMIN").set("doc_audit_date",nowdate).update()
          return '一级财务'
        }
      }else {
        //仅关务通过-处理人单证
        if (user_defined6_icon_gid_label == "物流") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT")
          .set("attribute18", row.attribute18)
          .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).update()
          return '单证'
        }else if (user_defined6_icon_gid_label == "承运商") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT")
          .set("attribute18", row.attribute18)
          .set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TIRNA.ADMIN").set("cus_audit_date",nowdate).update()
          return '单证'
        }
      }
    }
  }else {
    //海外物流通过--处理人关务
    if (user_defined6_icon_gid_label == "物流") {
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
      .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      return '关务'
    }else if (user_defined6_icon_gid_label == "承运商") {
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
      .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
      return '关务'
    }
  }
}

function getBudgetId($,attribute3,attribute4,parcel_zone,check_map1,check_map2){
  logmsg("========getBudgetId=========")
  var return_map = common.hashMap();
  var key = attribute3 + attribute4
  logmsg("========attribute3=========" + attribute3)
  logmsg("========attribute4=========" + attribute4)
  logmsg("========parcel_zone=========" + parcel_zone)
  var budget_id = '';
  if (common.isNullOrEmpty(check_map1.get(key))){
   var list = $.queryService.select("basemodel").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",attribute3).eq("sou2",attribute4).findAll();
   if(list.length > 0){
     budget_id = list[0].des;
     check_map1.put(key,budget_id)
   }else{
     //根据S0505--check_map1已查询，进入此步骤时，理论上查不到，则预算号置为空字符换
     if(attribute4 != 'S0505'){
       //根据组件料件查询
       var parcel_zone_type = parcel_zone.substring(2);
       key = attribute3 + parcel_zone_type;
       if(common.isNullOrEmpty(check_map2.get(key))){
         var list = $.queryService.select("basemodel").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",attribute3).eq("sou2",parcel_zone_type).findAll();
         if(list.length > 0){
           budget_id = list[0].des;
           check_map2.put(key,budget_id)
         }else{
           //查不到数据
         }
       }else{
         budget_id = check_map2.get(key);
       }
     }
   }
  }else{
   budget_id = check_map1.get(key);
  }
  // 返回信息
  return_map.put("check_map1",check_map1);
  return_map.put("check_map2",check_map2);
  return_map.put("budget_id",budget_id);
  logmsg("========return_map=========" + return_map)
  return return_map;
}

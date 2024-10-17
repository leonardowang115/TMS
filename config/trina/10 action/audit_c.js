function logmsg(msg){
  common.getLogger("********audit_c********").info(msg)
}

//补差承运商审批
actions.ser_audit_c = function($,namespace,request,respones){
  var queryName = namespace;
  var actionData = request.body;
  var rows =actionData.selectedRows;
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED").set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
  }
}

//物流审核--打开panel
actions.logOpen = function($, namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=========rows========" + rows);
  var cus_default = rows[0].cus_default;
  var map = common.hashMap();
  map.put("cus_audit_user_before",cus_default);
	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
		'name': 'logOpen',
		'value': map
	})
  logmsg("=========map========" + map);
	response.appendData(common.arrayList({
		'rawEventName': 'logOpen.showDialog',
		'rawEventData': 'data'
	}))
}

//补差关务审批
actions.cus_audit_c = function($,namespace,request,respones){
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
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
    var user1=user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }
      else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      var doc = true;
      if (rows[i].accessorial_code_gid__accessorial_code_xid == '改单费' || rows[i].accessorial_code_gid__accessorial_code_xid == '电放费') {
        if (rows[i].orr__attribute14.toString().match("备货") == null && rows[i].orr__attribute14.toString().match("TJP") == null && rows[i].orr__attribute14.toString().match("TAU") == null && rows[i].orr__attribute14.toString().match("TSW") == null && rows[i].orr__attribute14.toString().match("TUS") == null && rows[i].orr__attribute14.toString().match("TSA") == null && rows[i].orr__attribute14.toString().match("TEDC") == null && rows[i].orr__attribute14.toString().match("TVN") == null && rows[i].orr__attribute14.toString().match("TTL") == null && rows[i].orr__attribute14.toString().match("TIGER") == null && rows[i].orr__attribute14.toString().match("泰国") == null && rows[i].orr__attribute14.toString().match("越南") == null) {
          // 收货人不含这十个字符串的，则进入单证
          // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
          var pi_check = rows[i].shipment_gid__attribute2.toString().split("-")[0];
          logmsg("=========shipment_gid__attribute2=========" + rows[i].shipment_gid__attribute2)
          // logmsg("=========shipment_gid=========" + shipment_gid)
          logmsg("=========pi_check=========" + pi_check)
          if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
            doc = false;
          }
        }
      }
      if (doc) {
        // 跳过单证
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED").set("user_defined6_icon_gid", "TRINA.PUR_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
      }else {
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED").set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
      }
    }else{
      //一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_CUS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
    }
  }
}

//补差单证审批
actions.doc_audit_c = function($,namespace,request,respones){
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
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
    var user1=user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED").set("user_defined6_icon_gid", "TRINA.PUR_AUDIT").set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
    }else{
      //一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_DOC_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
    }
  }
}

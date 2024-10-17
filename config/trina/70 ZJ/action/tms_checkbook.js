function logmsg(msg){
    common.getLogger("********tms_checkbook.js********").info(msg)
}

// 手工生产对账单
actions.tmsShipmentCheck = function($,namespace,request,response){
  logmsg("手动账单----开始")
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var ids = new java.util.ArrayList();
  var userName = $.userName;
  var message = '';
  var check_count = 0; //校验勾选的数据中，是否全部不能生成对账单

  var cb_version_list = $.jdbcTemplate.queryForList("select tri_version from tri_table_version where table_name='TRI_TMS_CHECKBOOK'")
  var cb_version = cb_version_list[0].tri_version
  var new_version = cb_version+1

  logmsg("===="+new_version+"===")

  $.jdbcTemplate.update("update tri_table_version set tri_version="+new_version +"where table_name='TRI_TMS_CHECKBOOK'")

  var bs_gid_list = common.arrayList();
  var bs_xid_list = common.arrayList();
  for(var i=0;i<rows.length;i++){
    bs_gid_list.add(rows[i].shipment_gid);
    bs_xid_list.add(rows[i].shipment_xid);
    //验证承运商，结算公司，业务类型，币种，采购审核人
    var shipment_xid = rows[i].shipment_xid
    var shipment_a = $.queryService.select("tms_settlement").eq("shipment_xid", shipment_xid).eq("execute_bu","支架").findAll()

    if(shipment_a[0].servprov_gid==null ||shipment_a[0].servprov_gid==''){
      throw shipment_xid+"承运商为空，不能生成对账单"
    }
    if(shipment_a[0].clearing_company==null ||shipment_a[0].clearing_company==''){
      throw shipment_xid+"结算公司为空，不能生成对账单"
    }
    if(shipment_a[0].order_type==null ||shipment_a[0].order_type==''){
      throw shipment_xid+"业务类型为空，不能生成对账单"
    }
    if(shipment_a[0].currency==null ||shipment_a[0].currency==''){
      throw shipment_xid+"币种为空，不能生成对账单"
    }
    if(shipment_a[0].pur_audit_user==null ||shipment_a[0].pur_audit_user==''){
      throw shipment_xid+"采购审核人为空，不能生成对账单"
    }
    if(shipment_a[0].budget_number==null ||shipment_a[0].budget_number==''){
      throw shipment_xid+"预算号为空，不能生成对账单"
    }
    // 检查是否存在未审核完成的费用明细
    var cost_check1 = $.queryService.select("tms_settlement_cost")
            .eq("shipment_gid", rows[i].shipment_gid)
            .eq("execute_bu","支架")
            .eq("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
            .isNull("checkbook")
            .ne("cost",0)
            .findAll();
    var cost_check2 = $.queryService.select("tms_settlement_cost")
            .eq("shipment_gid", rows[i].shipment_gid)
            .eq("execute_bu","支架")
            .ne("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
            .isNull("checkbook")
            .ne("cost",0)
            .findAll();
    if (cost_check1.length > 0 && cost_check2.length > 0) {
      message = message + '运单['+ shipment_xid +']，存在部分未审核完成的费用明细，对应的费用明细无法生成对账单；';
    }else if (cost_check1.length <= 0) {
      message = message + '运单['+ shipment_xid +']，没有可生成对账单的费用明细；';
      check_count++;
    }
  }
  if (check_count == bs_gid_list.length) {
    throw '勾选的数据中，没有可生成对账单的数据'
  }
  $.queryService.createUpdate("tms_settlement_cost")
  .in("shipment_gid",bs_gid_list)
  .eq("execute_bu","支架")
  .eq("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
  .isNull("checkbook")
  .ne("cost",0)
  .set("checkbook",cb_version)
  .update();
  logmsg("-bs_gid_list-------"+bs_gid_list)
  logmsg("-bs_xid_list-------"+bs_xid_list)


  $.jdbcTemplate.update("call tms_checkbook_create(" +cb_version+ ",'支架','"+ userName +"')")

  if (message == '') {
    response.code = 'none';
    response.message = '操作成功';
  }else {
    response.code = 'error';
    response.message = message;
  }
}

// 查看对账单费用明细--打开panel
actions.tmsCheckbookSearchOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  if (rows.length <= 0) {
    throw '请勾选一条对账单'
  }else if (rows.length > 1) {
    throw '请勾选一条对账单'
  }
  var datas = common.arrayList();
  datas = $.queryService.select("tms_checkbook_line").eq("checkbook_id",rows[0].checkbook_id).findAll();

	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
   'name': 'testData',
   'value': {
		   rows: datas
	   }
  })
	response.appendData(common.arrayList({
  'rawEventName': 'testData.showDialog',
  'rawEventData': 'data'
  }))
}

// 对账单一级财务审批
actions.tms_checkbook_fin1_audit = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user  = user_num[0].label
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var checkbook_id  = rows[i].checkbook_id
    var shipment_remark = $.queryService.select("tms_checkbook").eq("checkbook_id", checkbook_id).findAll()
    if(remark != null && remark != ""){
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark+'\n'+user+":"+remark
      }else {
        remark = user+":"+remark
      }
    }else {
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("tms_checkbook").eq("checkbook_id", checkbook_id)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN_AUDIT")
        .set("remark",remark)
        .set("checkbook_fin1_audit_user",user)
        .set("checkbook_fin1_audit_date",nowdate)
        .update()
      $.queryService.createUpdate("tms_checkbook_line").eq("checkbook_id", checkbook_id)
        .set("checkbook_fin1_audit_user",user)
        .set("checkbook_fin1_audit_date",nowdate)
        .update()
    }else{
      $.queryService.createUpdate("tms_checkbook").eq("checkbook_id", checkbook_id)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("remark",remark)
        .set("checkbook_fin1_audit_user",user)
        .set("checkbook_fin1_audit_date",nowdate)
        .update()
      $.queryService.createUpdate("tms_checkbook_line").eq("checkbook_id", checkbook_id)
        .set("checkbook_fin1_audit_user",user)
        .set("checkbook_fin1_audit_date",nowdate)
        .update()
    }
  }
  response.code = 'none'
  response.message = '操作成功'
}
// 对账单二级财务审批
actions.tms_checkbook_fin_audit = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user  = user_num[0].label
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var checkbook_id  = rows[i].checkbook_id
    var shipment_remark = $.queryService.select("tms_checkbook").eq("checkbook_id", checkbook_id).findAll()
    if(remark != null && remark != ""){
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark+'\n'+user+":"+remark
      }else {
        remark = user+":"+remark
      }
    }else {
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("tms_checkbook").eq("checkbook_id", checkbook_id)
        .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED")
        .set("remark",remark)
        .set("checkbook_fin_audit_user",user)
        .set("checkbook_fin_audit_date",nowdate)
        .update()
      $.queryService.createUpdate("tms_checkbook_line").eq("checkbook_id", checkbook_id)
        .set("checkbook_fin_audit_user",user)
        .set("checkbook_fin_audit_date",nowdate)
        .update()
    }else{
      $.queryService.createUpdate("tms_checkbook").eq("checkbook_id", checkbook_id)
        .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
        .set("remark",remark)
        .set("checkbook_fin_audit_user",user)
        .set("checkbook_fin_audit_date",nowdate)
        .update()
      $.queryService.createUpdate("tms_checkbook_line").eq("checkbook_id", checkbook_id)
        .set("checkbook_fin_audit_user",user)
        .set("checkbook_fin_audit_date",nowdate)
        .update()
    }
  }
  response.code = 'none'
  response.message = '操作成功'
}

// 支架对账完成按钮
actions.tms_erp_po= function($,namespace,request,response){
  var query = $.query(namespace);
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux

  var TaskContext = Java.type("logwire.web.service.task.TaskContext");
  var ctx = new TaskContext($.user.tenant,"TRINA.PC","_tms_erp_po_task")
  var user = $.userName;

  var erp_list = $.queryService.select("erp_id").findAll();
  var check_map = common.hashMap();
  for (var i = 0; i < erp_list.length; i++) {
    check_map.put(erp_list[i].code,erp_list[i].id);
  }

  var sendingIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].user_defined4_icon_gid == "TRINA.SENDING") {
      sendingIdList.add(rows[i].checkbook_id);
    }

    if (_isNullOrEmpty(rows[i].clearing_company)) {
      throw '对账单['+ rows[i].checkbook_id +']的结算公司为空，请联系管理员处理'
    }
    if (!check_map.get(rows[i].clearing_company)) {
      if (rows[i].clearing_company == 'TCZ[N]') {
        rows[i].put("clearing_company_erpid",check_map.get("TCZ"))
      }else if (rows[i].clearing_company == 'TST[N]') {
        rows[i].put("clearing_company_erpid",check_map.get("TST"))
      }else {
        throw '对账单['+ rows[i].checkbook_id +']的结算公司有误，请联系管理员处理'
      }
    }else {
      rows[i].put("clearing_company_erpid",check_map.get(rows[i].clearing_company))
    }
    rows[i].put("user_defined4_icon_gid","TRINA.SENDING")
    rows[i].put("erp_return","")
  }

  if (sendingIdList.length > 0) {
    throw sendingIdList+'正在处理，无需重复操作，请刷新后重试'
  }

  $.queryService.batchUpdate("tms_checkbook",rows,"clearing_company_erpid","user_defined4_icon_gid","erp_return")

  $.task(ctx, [rows,namespace,"",auxValues,user])
  response.message = "已交后台处理，请稍后查询发送结果"
}
actions.tms_erp_po.namespace = '*'
actions.tms_erp_po.action = 'tms_erp_po'

tasks._tms_erp_po_task = function ($, taskContext, args) {
  var rows = args[0]
  var namespace = args[1]
  var actionName = args[2]
  var aux = args[3]
  var user = args[4]
  logmsg("====================_tms_erp_po_task==========start====================")
  var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user = user_num[0].label
  }
  var nowdate = $.now()

  // 预查询视图数据
  var checkbook_id_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    checkbook_id_list.add(rows[i].checkbook_id)
  }
  logmsg("===============checkbook_id_list===============" + checkbook_id_list)
  var view_datas =  $.queryService.select("tms_checkbook_api_view").in("checkbook_id",checkbook_id_list).findAll();
  $.queryService.delete("tms_checkbook_po").in("checkbook_id",checkbook_id_list).execute();
  $.queryService.batchInsert("tms_checkbook_po",view_datas);

  var po_datas = $.queryService.select("tms_checkbook_po").in("checkbook_id",checkbook_id_list).findAll();
  logmsg("===============po_datas===============" + po_datas)

  var checkbook_id_map = common.hashMap();
  for (var i = 0; i < po_datas.length; i++) {
    if (!checkbook_id_map[po_datas[i].checkbook_id]) {
      var list = common.arrayList();
      list.add(po_datas[i]);
      checkbook_id_map.put(po_datas[i].checkbook_id,list)
    }else {
      checkbook_id_map[po_datas[i].checkbook_id].add(po_datas[i])
    }
  }
  logmsg("===============checkbook_id_map===============" + checkbook_id_map)

  for (var key in checkbook_id_map) {
    logmsg("===============key===============" + key)
    var senddata = checkbook_id_map.get(key);
    logmsg("===============senddata===============" + senddata)
    if (!_isNullOrEmpty(senddata) && senddata.length > 0) {
      var checkbook_id = senddata[0].checkbook_id
      var clearing_company = senddata[0].clearing_company
      var currency = senddata[0].currency
      if(currency == "CNY"){
        currency = "RMB"
      }
      //checkbook_api_view.servprov_id是erp接口发来的，在locat.attribute20
      var servprov_id = senddata[0].servprov_id
      var pur_audit_user = senddata[0].pur_audit_user.substr(6)
      var cmments = senddata[0].cmments
      var create_date = senddata[0].create_date
      var tax_rate = senddata[0].tax_rate //税率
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
        var budget_id = senddata[j].budget_id
        var sale_type = senddata[j].sale_type
        var orig_clearing_company_erpid = senddata[j].orig_clearing_company_erpid
        var project_id = senddata[j].project_id
        var lii = {}
        lii={
          "OTM_LINE_ID":parseInt(pk),
          "ITEM_CATEGORY":erp_type,
          "ITEM_DESCRIPTION":accessorial_code_gid,
          "QUANTITY":parseInt(quantity),
          "UNIT_PRICE":parseFloat(cost),
          "CHARGE_ACCOUNT":charge_account,
          "COST_CENTER":center_cost,
          "BUDGET_NUM":budget_id,
          "CHANNEL":sale_type,
          "ORG_ID":parseInt(clearing_company),
          "ORIGINAL_ORG_ID":null,
          "PROJECT_ID":project_id
        }
        lineData.add(lii);
      }
      var new_otmData = common.hashMap();
      var otmDat1 = common.hashMap(
        "OTM_ID",checkbook_id,
        "ORG_ID",parseInt(clearing_company),
        "CURRENCY_CODE",currency,
        "VENDOR_ID",parseInt(servprov_id),
        "VENDOR_SITE_ID","",
        "AGENT_NUMBER",pur_audit_user,
        "COMMENTS",cmments,
        "CREATE_DATE",create_date,
        "TAX_VAT",tax_rate,
        "ATTRIBUTE5",'N',
        "ATTRIBUTE10",'Tracker',
        "TERMS_NAME",'发票90天+6个月银承',
        "Line_Data",lineData
      );
      new_otmData.put("Data",otmDat1)
      logmsg("========json========"+new_otmData)
      // 发送数据
      var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
      var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
      //$.jdbcTemplate.update("call cux3_otm_po_order_pkg.create_po@OTM_TO_ERP(?)",b)
      var cs = null;

      var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp',new_otmData);
      logmsg("【po_order_2_erp】=>the exchangeRateInformation is " + returnToken);
      var json = JSON.parse(returnToken);
      $.jdbcTemplate.execute(
        new CallableStatementCreator({
          createCallableStatement: function(con) {
            logmsg("====tasklog==1=="+user)
            try{
              var sql = "{call TMS_FORERP_PRO_X(?,?,?,?)}";
              cs = con.prepareCall(sql)
              cs.setString(1,checkbook_id);
              cs.setString(2,json.bizcode === 10000 ? "S" : "E");
              //错误信息处理
              if (json.bizmsg) {
                cs.setString(3,json.bizmsg);
              }
              //返回po号
              if (json.bizcode == 10000) {
                cs.setString(3,json.data.x_return_mesg);
              }
              cs.setString(4,user);
              logmsg("====tasklog==FORERP_PRO_X==2=="+cs)
              return cs;
            }catch(e){
              logmsg("====error===1==")
            }
          logmsg("====tasklog==3==")
        }
      }),
      new CallableStatementCallback({
        doInCallableStatement: function(cs) {
          try{
            cs.execute();
            str4=  cs.getString(4);
            str5=  cs.getString(5);
          }catch(e){
            logmsg("====error===2==")
          }
          logmsg("====tasklog==4==")
        }
      })
    )
    logmsg("====tasklog==end====")
    }
  }
}

//国内自动生成对账单
tasks.tms_inland_checkbook_js = function($){
  logmsg("-tms_inland_checkbook_js-------start-----")
	$.jdbcTemplate.update("call tms_checkbook_create(2,'支架','TRINA.EDI')")
  logmsg("-tms_inland_checkbook_js--------end------")
}
//国际自动生成对账单
tasks.tms_oversea_checkbook_js = function($){
  logmsg("-tms_oversea_checkbook_js-------start-----")
	$.jdbcTemplate.update("call tms_checkbook_create(3,'支架','TRINA.EDI')")
  logmsg("-tms_oversea_checkbook_js--------end------")
}

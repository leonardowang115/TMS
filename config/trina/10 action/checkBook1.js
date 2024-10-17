function logmsg(msg) {
  common.getLogger("checkbook1.js").info(msg);
}
actions.checkbook_end1 = function($,namespace,request,response){
// logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  var rows =actionData.selectedRows;
  logmsg("--rows------"+rows)
  var user = $.userName;
  var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
// var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user  = user_num[0].label
  }
  var nowdate = $.now();
  // 预查询视图数据
  var checkbook_id_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    checkbook_id_list.add(rows[i].checkbook_id)
  }
  var view_datas =  $.queryService.select("checkbook_api_view").in("checkbook_id",checkbook_id_list).findAll()
  logmsg("============view_datas++++++"+ common.toJson(view_datas))
  logmsg("============view_datas++++++" +view_datas)
  var checkbook_id_map = common.hashMap();
  for (var i = 0; i < view_datas.length; i++) {
    if (!checkbook_id_map[view_datas[i].checkbook_id]) {
      var list = common.arrayList();
      list.add(view_datas[i])
      checkbook_id_map.put(view_datas[i].checkbook_id,list)
    }else {
      checkbook_id_map[view_datas[i].checkbook_id].add(view_datas[i])
    }
  }

  for (var key in checkbook_id_map) {
    var senddata = checkbook_id_map.get(key);
    if (!_isNullOrEmpty(senddata) && senddata.length > 0) {
      //头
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
      var create_date = null;
      if (senddata[0].create_date != null) {
        create_date = common.formatDateTime(senddata[0].create_date, "yyyy-MM-dd HH:mm:ss");
      }
      //明细
      var lineData = common.arrayList();
      for(var j=0;j<senddata.length;j++){
        var pk = senddata[j].pk
        var erp_type = senddata[j].erp_type
        var accessorial_code_gid = senddata[j].accessorial_code_gid
        var quantity = senddata[j].quantity
        var cost = senddata[j].cost
        var charge_account = senddata[j].charge_account
        var center_cost = senddata[j].center_cost
        var budget_id = senddata[j].budget_id
        var sale_type = senddata[j].sale_type
        var tax_rate=senddata[j].tax_rate
        var orig_clearing_company_erpid = senddata[j].orig_clearing_company_erpid

        var lii = {}
        lii={
          "OTM_LINE_ID":parseInt(pk),
          "ITEM_CATEGORY":erp_type,
          "ITEM_DESCRIPTION":accessorial_code_gid,
          "TAX_VAT_CODE":tax_rate==0?null:tax_rate,
          "QUANTITY":parseInt(quantity),
          "UNIT_PRICE":parseFloat(cost),
          "CHARGE_ACCOUNT":charge_account,
          "COST_CENTER":center_cost,
          "BUDGET_NUM":budget_id,
          "CHANNEL":sale_type,
          "ORG_ID":parseInt(clearing_company),
          "ORIGINAL_ORG_ID":parseInt(orig_clearing_company_erpid)
        }
        lineData.add(lii);
      }
      var otmData = {};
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
        "Line_Data",lineData
      );
      new_otmData.put("Data",otmDat1)
      otmData = {
        "Data":{
          "OTM_ID":checkbook_id,
          "ORG_ID":parseInt(clearing_company),
          "CURRENCY_CODE":currency,
          "VENDOR_ID" :parseInt(servprov_id),
          "VENDOR_SITE_ID":"",
          "AGENT_NUMBER":pur_audit_user,
          "COMMENTS":cmments,
          "CREATE_DATE":create_date,
          "Line_Data": lineData
        }
      }
      var json = common.toJson(otmData);
      var str = json.toString()
      logmsg("========json========"+str)
      // 发送数据
      var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
      var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
      //$.jdbcTemplate.update("call cux3_otm_po_order_pkg.create_po@OTM_TO_ERP(?)",b)
      var cs = null;
      //var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp', json);
      var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp', new_otmData);
      logmsg("【po_order_2_erp】=>the exchangeRateInformation is " + returnToken);
      var result = JSON.parse(returnToken);
      $.jdbcTemplate.execute(
        new CallableStatementCreator({
          createCallableStatement: function(con) {
            logmsg("====tasklog==5=="+user)
            try{  var sql = "{call FORERP_PRO_X(?,?,?,?)}";
            cs = con.prepareCall(sql)
            cs.setString(1,checkbook_id);
            cs.setString(2,result.bizcode === 10000 ? "S" : "E");
            if (result.bizmsg){
              cs.setString(3,result.bizmsg);
            } else {
              cs.setString(3,"");
            }
            if (result.bizcode == 10000) {
              cs.setString(3,result.data.x_return_mesg);
            }
            cs.setString(4,user);
            logmsg("====tasklog==FORERP_PRO_X==6=="+cs)
            return cs;
          }catch(e){
            logmsg("====error=")
          }
          logmsg("====tasklog==7==")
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
          logmsg("====tasklog==8==")
        }
      })
    )
    //}
    // else{
      // $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
      // .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("remark",remark).set("checkbook_end_user",user).set("checkbook_end_date",nowdate).update()
      // $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
      // .set("checkbook_end_user",user).set("checkbook_end_date",nowdate).update()
      // }
    }
  }
}
actions.erp_po1= function($,namespace,request,response){
  var query = $.query(namespace);
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux
  // var actionData = request.body;
  // var aux = actionData.aux;
  // var status = aux.status
  //var ctx = $.newTaskContext("_erp_po_task")
  var TaskContext = Java.type("logwire.web.service.task.TaskContext");
  var ctx = new TaskContext($.user.tenant,"TRINA.PC","_erp_po_task1")
  var user = $.userName;
  rows.forEach(function(row){
    $.jdbcTemplate.update("call CHECKBOOK_ERPID_CHANGE('" + row.checkbook_id +"')")
    logmsg("======"+"call CHECKBOOK_ERPID_CHANGE('"+row.checkbook_id + "')"+"=======")
    var old_checkbook_status = $.queryService.select("checkbookmodel")
        .eq("checkbook_id",row.checkbook_id)
        .find()
    // 2021-7-5 gaoyang 新增校验-状态是否为发送中
    if (!(_isNullOrEmpty(old_checkbook_status))) {
      if (old_checkbook_status.user_defined4_icon_gid == "TRINA.SENDING") {
        throw '请勿重复点击对账完成'
      }
    }
    old_checkbook_status.put('user_defined4_icon_gid','TRINA.SENDING')
    old_checkbook_status.put('erp_return','')
    $.queryService.update("checkbookmodel",old_checkbook_status,'user_defined4_icon_gid','erp_return')
  })
  $.task(ctx, [rows,namespace,"checkbook_end1",auxValues,user])
  response.message = "已交后台处理，请稍后查询发送结果"
}
actions.erp_po1.namespace = '*'
actions.erp_po1.action = 'erp_po1'
tasks._erp_po_task1 = function ($, taskContext, args) {
  var rows = args[0]
  var namespace = args[1]
  var actionName = args[2]
  var aux = args[3]
  var queryName = namespace;
  logmsg("--task-start------")
  var user = args[4];
  var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  var user_num = $.jdbcTemplate.queryForList(sql);
// var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user  = user_num[0].label
  }
  var nowdate = $.now()
  // 预查询视图数据
  var checkbook_id_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    checkbook_id_list.add(rows[i].checkbook_id)
  }
  logmsg("---checkbook_id_list------" + checkbook_id_list)
  var view_datas =  $.queryService.select("checkbook_api_view").in("checkbook_id",checkbook_id_list).findAll()
  logmsg("============view_datas++++++" +common.toJson(view_datas))
  logmsg("============view_datas++++++" +view_datas)
  var checkbook_id_map = common.hashMap();
  for (var i = 0; i < view_datas.length; i++) {
    if (!checkbook_id_map[view_datas[i].checkbook_id]) {
      var list = common.arrayList();
      list.add(view_datas[i]);
      checkbook_id_map.put(view_datas[i].checkbook_id,list)
    }else {
      checkbook_id_map[view_datas[i].checkbook_id].add(view_datas[i])
    }
  }

  for (var key in checkbook_id_map) {
    var senddata = checkbook_id_map.get(key);
    if (!_isNullOrEmpty(senddata) && senddata.length > 0) {
      var checkbook_id = senddata[0].checkbook_id
      var clearing_company = senddata[0].clearing_company
      var currency = senddata[0].currency
      if(currency == "CNY"){
        currency = "RMB"
      }
      //checkbook_api_view.servprov_id是erp接口发来的，在location.attribute20
      var servprov_id = senddata[0].servprov_id
      var pur_audit_user = senddata[0].pur_audit_user.substr(6)
      var cmments = senddata[0].cmments
      var create_date = senddata[0].create_date
      //明细
      logmsg("====tasklog==3==")
      var lineData = common.arrayList();
      for(var j=0;j<senddata.length;j++){
        var pk = senddata[j].pk
        var erp_type = senddata[j].erp_type
        var accessorial_code_gid = senddata[j].accessorial_code_gid
        var quantity = senddata[j].quantity
        var cost = senddata[j].cost
        var charge_account = senddata[j].charge_account
        var center_cost = senddata[j].center_cost
        var budget_id = senddata[j].budget_id
        var sale_type = senddata[j].sale_type
        var tax_rate = senddata[j].tax_rate
        var orig_clearing_company_erpid = senddata[j].orig_clearing_company_erpid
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
          "TAX_VAT_CODE":tax_rate==0?null:tax_rate,
          "CHANNEL":sale_type,
          "ORG_ID":parseInt(clearing_company),
          "ORIGINAL_ORG_ID":parseInt(orig_clearing_company_erpid)
        }
        lineData.add(lii);
      }
      var otmData = {};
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
        "Line_Data",lineData
      );
      new_otmData.put("Data",otmDat1)
      var json = common.toJson(otmData);
      logmsg("====tasklog==5==")
      var str = json.toString()
      logmsg("========json========"+str)
      // 发送数据
      var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
      var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
      //$.jdbcTemplate.update("call cux3_otm_po_order_pkg.create_po@OTM_TO_ERP(?)",b)
      var propName  = "FORERP_PRO"
      var cs = null;
      /* try {
        var connection = $.jdbcTemplate.dataSource.getConnection();
        var stmt = null;
        try {
          stmt = connection.prepareCall("{call FORERP_PRO(?,?,?,?,?)}");
          stmt.setString(1,checkbook_id);
          stmt.setString(2,str);
          stmt.setString(3,user);
          stmt.registerOutParameter(4,java.sql.Types.VARCHAR);
          stmt.registerOutParameter(5,java.sql.Types.VARCHAR);
          stmt.execute();
        } catch (e) {
          throw ("错误", e);
        } finally {
          if (stmt != null) stmt.close();
        }
      } finally {
        if (connection) connection.close();
      } */
      var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'po_order_2_erp',new_otmData);
      logmsg("【po_order_2_erp】=>the exchangeRateInformation is " + returnToken);
      var json = JSON.parse(returnToken);
      $.jdbcTemplate.execute(
        new CallableStatementCreator({
          createCallableStatement: function(con) {
            logmsg("====tasklog==5=="+user)
            try{  var sql = "{call FORERP_PRO_X(?,?,?,?)}";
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
            logmsg("====tasklog==FORERP_PRO_X==6=="+cs)
            return cs;
          }catch(e){
            logmsg("====error=")
          }
          logmsg("====tasklog==7==")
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
          logmsg("====tasklog==8==")
        }
      })
    )
    logmsg("====tasklog==end====")
    }
  }
}

function logmsg(msg) {
  common.getLogger("audit_fob.js").info(msg);
}


//物流审批
actions.log_audit_fob = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("===========aux=========" + aux)
  var status = aux.status
  var map_group_by_shipment_gid = common.hashMap();
  var rows =actionData.selectedRows;
  var user = $.userName;
  if (!status) {
    throw '请选择Confirm'
  }
  for (var j = 0; j < rows.length; j++) {
    if (!map_group_by_shipment_gid[rows[j].shipment_gid]) {
      var list = common.arrayList();
      list.add(rows[j]);
      map_group_by_shipment_gid[rows[j].shipment_gid] = list;
    }else {
      map_group_by_shipment_gid[rows[j].shipment_gid].add(rows[j])
    }
  }
  logmsg("===========map_group_by_shipment_gid=========" + map_group_by_shipment_gid)
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1 = user
  }
  var nowdate = $.now();
  for (var key in map_group_by_shipment_gid) {
    var list1 = map_group_by_shipment_gid.get(key);
    logmsg("===========key=========" + key)
    logmsg("===========list1=========" + list1)
    var remark = aux.Remark;
    if(remark != null && remark != ""){
      if(list1[0].shipment_gid__remark != null && list1[0].shipment_gid__remark != ""){
        remark = list1[0].shipment_gid__remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(list1[0].shipment_gid__remark != null && list1[0].shipment_gid__remark != ""){
        remark = list1[0].shipment_gid__remark
      }
    }
    var shipment_cost_list = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).findAll();
    logmsg("===========shipment_cost_list=========" + shipment_cost_list)
    if (status == 1) {
      if (shipment_cost_list.size() == list1.size()) {
        // 勾选了全部明细数据;
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", key)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update();

        $.queryService.createUpdate("shipment").eq("shipment_gid", key)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update();

      }else {
        // 勾选了部分明细数据;
        // 物流通过部分明细数据：则，将勾选的明细数据通过后，校验全部数据是否全部通过，全部通过则结算单通过，部分通过则结算状态不改变
        // 勾选了部分数据，需要检查，同一运单下，是否有其他费用，处于[承运商]处理阶段的，即存在非[物流]处理阶段，如果有，则不能审批
        // var sc_ser_check_sql = "select count(1) num from shipment_cost where shipment_gid = '"+ key +"' and user_defined6_icon_gid = 'TRINA.SER_AUDIT'";
        // var sc_ser_check = $.queryService.jdbcTemplate.queryForList(sc_ser_check_sql)
        var sc_ser_check = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).eq("user_defined6_icon_gid","TRINA.SER_AUDIT").findAll()
        if (sc_ser_check.size() > 0) {
          throw "结算单：[" + key+ "]存在处理阶段是[承运商]的费用，不能审批，请先提醒承运商审批完全"
        }else {
          var sc_seq_str = "'"+ list1[0].shipment_cost_seqno +"'"
          for (var k = 1; k < list1.length; k++) {
            sc_seq_str = sc_seq_str + ",'"+ list1[k].shipment_cost_seqno +"'"
          }
          var update_sql = "update shipment_cost set user_defined4_icon_gid = 'TRINA.SH_DOC_APPROVED', user_defined6_icon_gid = 'TRINA.FIN1_AUDIT', remark = '"+ remark +"', log_audit_user = '"+ user +"', log_audit_date = sysdate - 1/3, cus_audit_user = 'TRINA.ADMIN', cus_audit_date = sysdate - 1/3, doc_audit_user = 'TRINA.ADMIN', doc_audit_date = sysdate - 1/3 where shipment_cost_seqno in ("+ sc_seq_str +")";
          $.queryService.jdbcTemplate.update(update_sql);
          // 审批完后，需要检查所有费用明细是否全部物流通过
          // var sc_fin1_check_sql = "select count(1) num from shipment_cost where shipment_gid = '"+ key +"' and user_defined4_icon_gid <> 'TRINA.SH_DOC_APPROVED' and user_defined6_icon_gid <> 'TRINA.FIN1_AUDIT'";
          var sc_fin1_check = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).ne("user_defined4_icon_gid","TRINA.SH_DOC_APPROVED").ne("user_defined6_icon_gid","TRINA.FIN1_AUDIT").findAll();
          // var sc_fin1_check = $.queryService.jdbcTemplate.queryForList(sc_fin1_check_sql)
          if (sc_fin1_check.size() <= 0) {
            $.queryService.createUpdate("shipment").eq("shipment_gid", key)
            .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update();
          }
        }
      }
    }else {
      // 驳回则驳回全部费用
      // if (shipment_cost_list.size() == list1.size()) {
        // 勾选了全部明细数据;
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", key)
        .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
        .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      // }else {
      //   // 勾选了部分明细数据;
      //   for (var q = 0; q < list1.length; q++) {
      //     $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", list1[q].shipment_cost_seqno)
      //     .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
      //     .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      //   }
      // }
      // 只要是驳回，不管是否勾选全部数据，结算单状态均更改为驳回
      $.queryService.createUpdate("shipment").eq("shipment_gid", key)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
      .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
    }
  }
}

//一级财务审批
actions.fin1_audit_fob = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  var rows =actionData.selectedRows;
  var user = $.userName;
  var map_group_by_shipment_gid = common.hashMap()
  if (!status) {
    throw '请选择Confirm'
  }
  for (var j = 0; j < rows.length; j++) {
    if (!map_group_by_shipment_gid[rows[j].shipment_gid]) {
      var list = common.arrayList();
      list.add(rows[j]);
      map_group_by_shipment_gid[rows[j].shipment_gid] = list;
    }else {
      map_group_by_shipment_gid[rows[j].shipment_gid].add(rows[j])
    }
  }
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

  for (var key in map_group_by_shipment_gid) {
    var list1 = map_group_by_shipment_gid.get(key);
    logmsg("===========key=========" + key)
    logmsg("===========list1=========" + list1)

    var remark = aux.Remark;
    if(remark != null && remark != ""){
      if(list1[0].shipment_gid__remark != null && list1[0].shipment_gid__remark != ""){
        remark = list1[0].shipment_gid__remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(list1[0].shipment_gid__remark != null && list1[0].shipment_gid__remark != ""){
        remark = list1[0].shipment_gid__remark
      }
    }

    var shipment_cost_list = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).findAll();
    logmsg("===========shipment_cost_list=========" + shipment_cost_list)

    var sc_seq_str = "'"+ list1[0].shipment_cost_seqno +"'"
    if (status == 1) {
      //2021-04-28 gaoyang 新增校验[成本中心，预算号，明细的ERP类别，会计科目]
      var attribute4 = list1[0].shipment_gid__attribute4;
      var budget_id = list1[0].budget_id;
      //校验成本中心和预算号
      if (attribute4 == null || attribute4 == '' || attribute4 == undefined) {
        throw "运单：【" + key + "】成本中心不能为空"
      }
      if (budget_id == null || budget_id == '' || budget_id == undefined) {
        throw "运单：【" + key + "】预算号不能为空"
      }
      for (var k = 0; k < list1.length; k++) {
        if (k > 0) {
          sc_seq_str = sc_seq_str + ",'"+ list1[k].shipment_cost_seqno +"'"
        }
        if (list1[k].accessorial == null || list1[k].accessorial == '' || list1[k].accessorial == undefined) {
          throw "运单：【" + key + "】的明细的会计科目不能为空"
        }
        if (list1[k].erp_type1 == null || list1[k].erp_type1 == '' || list1[k].erp_type1 == undefined) {
          throw "运单：【" + key + "】的明细的ERP类别不能为空"
        }
      }
      //2021-04-22 gaoyang 一级财务确认，更新下一个处理人字段
      var clear_company = list1[0].shipment_gid__attribute3
      logmsg("==========clear_company=========" + clear_company)
      if (clear_company =='TCZ[N]'){
        clear_company = "TCZ"
      }
      if(clear_company =='TST[N]'){
        clear_company = "TST"
      }
      // var check_num_list = $.jdbcTemplate.queryForList("select count(1) num from tri_erp_id where code='" + clear_company + "'")
      var erp_id_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='"+clear_company+"'")
      logmsg("===="+"select id from tri_erp_id where code='"+clear_company+"'"+"=====")
      if(erp_id_list.size() <= 0){
        throw("结算公司"+clear_company+"找不到对应的ERP ID ，请联系IT人员")
      }
      var erp_id = erp_id_list[0].id

      if (shipment_cost_list.size() == list1.size()) {
        // 勾选了全部数据，所有明细数据都是一级财务处理阶段，可以直接审批
			  logmsg("======="+erp_id+"======")
        //如果是FOB陆运业务，则更新shipment_cost的内部结算公司代码
        var update_shipment_cost_sql = "update shipment_cost sc set sc.internal_erpid = (select id from tri_erp_id where code = sc.clearing_company_internal), sc.user_defined4_icon_gid='TRINA.SH_FIN1_APPROVED', sc.user_defined6_icon_gid = 'TRINA.PUR_AUDIT', sc.remark = '"+ remark +"', sc.fin1_audit_user = '"+ user +"', sc.fin1_audit_date = sysdate - 1/3 where sc.shipment_gid = '"+ key +"'"
			  logmsg("=====update_shipment_cost_sql=====" + update_shipment_cost_sql)
        $.queryService.jdbcTemplate.update(update_shipment_cost_sql)
			  // $.queryService.createUpdate("shipment_cost").eq("shipment_gid", key)
				// .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
        // .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
				// .set("remark",remark)
				// .set("fin1_audit_user",user)
				// .set("fin1_audit_date",nowdate)
				// .update()
			  $.queryService.createUpdate("shipment").eq("shipment_gid", key)
				.set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
				.set("remark",remark)
				.set("fin1_audit_user",user)
				.set("fin1_audit_date",nowdate)
				.set("attribute_number9",erp_id)
				.update()
      }else {
        // 勾选了部分数据，需要检查，同一运单下，是否有其他费用，处于[物流]或者[承运商]处理阶段的，即存在非[一级财务]处理阶段，如果有，则不能审批
        // var sc_fin1_check_sql = "select count(1) num from shipment_cost where shipment_gid = '"+ key +"' and user_defined6_icon_gid in ('TRINA.SER_AUDIT','TRINA.LOG_AUDIT')"
        // var sc_fin1_check = $.queryService.jdbcTemplate.queryForList(sc_fin1_check_sql)
        var sc_fin1_check = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).and("shipment_cost_fobQuery.user_defined6_icon_gid in ('TRINA.SER_AUDIT','TRINA.LOG_AUDIT')").findAll()
        if (sc_fin1_check.size() > 0) {
          throw "结算单：[" + key+ "]存在处理阶段是[物流]或[承运商]的费用，不能审批，请先提醒物流或承运商审批完全"
        }else {
          // 如果其他未勾选的数据中，没有非[一级财务]处理阶段的费用，则可以审批，
          var update_sql = "update shipment_cost set user_defined4_icon_gid = 'TRINA.SH_FIN1_APPROVED',user_defined6_icon_gid = 'TRINA.PUR_AUDIT',remark = '"+ remark +"',fin1_audit_user = '"+ user +"',fin1_audit_date = sysdate - 1/3 where shipment_cost_seqno in ("+ sc_seq_str +")";
          $.queryService.jdbcTemplate.update(update_sql);
        }
        // 审批完后，需要检查所有费用明细是否全部一级财务通过
        // var sc_pur_check_sql = "select count(1) num from shipment_cost where shipment_gid = '"+ key +"' and user_defined4_icon_gid <> 'TRINA.SH_FIN1_APPROVED' and user_defined6_icon_gid <> 'TRINA.PUR_AUDIT'";
        // var sc_pur_check = $.queryService.jdbcTemplate.queryForList(sc_pur_check_sql)
        var sc_pur_check = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).ne("user_defined4_icon_gid","TRINA.SH_FIN1_APPROVED").ne("user_defined6_icon_gid","TRINA.PUR_AUDIT").findAll();
        if (sc_pur_check.size() <= 0) {
          //该结算单所有费用，均已一级财务通过，则更新结算单
  			  $.queryService.createUpdate("shipment").eq("shipment_gid", key)
  				.set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
  				.set("remark",remark)
  				.set("fin1_audit_user",user)
  				.set("fin1_audit_date",nowdate)
  				.set("attribute_number9",erp_id)
  				.update()
        }
      }
    }else {
      // 驳回
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      // 校验驳回阶段，是否存在非驳回阶段的其他费用
      var reject_check_all = $.queryService.select("shipment_cost_fobQuery").eq("shipment_gid",key).ne("user_defined6_icon_gid","TRINA.FIN1_AUDIT").ne("user_defined6_icon_gid","TRINA.PUR_AUDIT").ne("user_defined6_icon_gid",aux.reject).findAll();
      var reject_else = ''
      var reject_select = ''
      if (aux.reject == "TRINA.SER_AUDIT") {
        reject_else = "物流"
        reject_select = "承运商"
      }else if(aux.reject == "TRINA.LOG_AUDIT") {
        reject_else = "承运商"
        reject_select = "物流"
      }
      if (reject_check_all.size() > 0) {
        throw "结算单：[" + key + "]有[" + reject_else + "]处理阶段的费用，不能驳回至[" + reject_select + "]";
      }

      //2021-04-22 gaoyang 一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      // 驳回则驳回全部费用
      // if (shipment_cost_list.size() == list1.size()) {
        // 勾选了全部数据

      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", key)
      .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
      .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()

      // }else {
      //   //勾选了部分数据
      //   for (var q = 0; q < list1.length; q++) {
      //     if (q > 0) {
      //       sc_seq_str = sc_seq_str + ",'"+ list1[q].shipment_cost_seqno +"'"
      //     }
      //   }
      //   var reject_sql = "update shipment_cost set user_defined4_icon_gid = 'TRINA.SH_REJECT',user_defined6_icon_gid = '"+ aux.reject +"',remark = '"+ remark +"',fin1_audit_user = '"+ user +"',fin1_audit_date = sysdate - 1/3 where shipment_cost_seqno in ("+ sc_seq_str +")";
      //   $.queryService.jdbcTemplate.update(reject_sql);
      // }
      //只要是驳回，结算单状态均更改为驳回
      $.queryService.createUpdate("shipment").eq("shipment_gid", key)
      .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
      .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
    }
  }
}

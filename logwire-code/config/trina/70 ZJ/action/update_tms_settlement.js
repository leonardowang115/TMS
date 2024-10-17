function logmsg(msg){
    common.getLogger("********tms_checkbook.js********").info(msg)
}

// 重新计费功能1--情况费用明细表
actions.tms_settlement_rebms1 = function($,namespace, request, response) {
  logmsg("=======tms_settlement_rebms1======start=======")
  var rows = request.body.selectedRows;

  var shipment_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].user_defined6_icon_gid != 'TRINA.SER_AUDIT') {
      throw rows[i].shipment_xid + '处理阶段不是承运商，无法重新计费'
    }
    shipment_gid_list.add(rows[i].shipment_gid);
  }

  var bs_closed_check_list = $.queryService.select("tms_shipment").in("shipment_gid",shipment_gid_list).eq("user_defined3_icon_gid","TRINA.BS_CLOSED").findAll("shipment_xid");
  if (bs_closed_check_list.length > 0) {
    var errorXidList = common.arrayList();
    for (var i = 0; i < bs_closed_check_list.length; i++) {
      errorXidList.add(bs_closed_check_list[i].shipment_xid);
    }
    throw '运单'+errorXidList+'已关闭，无法重新计费，仅可人工录入费用'
  }

  $.queryService.delete("tms_settlement_cost").in("shipment_gid",shipment_gid_list).eq("cost_classification","basic").execute();
  // $.queryService.createUpdate("tms_shipment").in("shipment_gid",shipment_gid_list).set("rate1",null).update();
  logmsg("=======tms_settlement_rebms1=======end========")
}
// 重新计费功能2--重新计费
actions.tms_settlement_rebms2 = function($,namespace, request, response) {
  logmsg("=======tms_settlement_rebms2======start=======")
  var rows = request.body.selectedRows;

  // 1、计费
  var errorSettlementMap = common.trina_bms($,rows);
  var errorSettlementGidList = errorSettlementMap.errorSettlementGidList;
  var errorSettlementXidList = errorSettlementMap.errorSettlementXidList;
  if (errorSettlementXidList.length > 0) {
    throw errorSettlementXidList+'计费失败'
  }
  // 2、更新运单金额数据
  var shipment_gid_str = '';
  var shipment_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    shipment_gid_list.add(rows[i].shipment_gid);
    if (i == 0) {
      shipment_gid_str = "'" + rows[i].shipment_gid + "'";
    }else {
      shipment_gid_str = shipment_gid_str + ",'" + rows[i].shipment_gid + "'";
    }
  }

  var map = common.calculateSettlementTotalCost($,shipment_gid_list);
  logmsg("=========shipment_gid_str=======" + shipment_gid_str);
  for (var key1 in map) {
    logmsg("=========key1=======" + key1);
    var exchange_rate_map = map.get(key1).exchange_rate_map
    var total_amount = map.get(key1).total_amount
    var total_basic_expenses = map.get(key1).total_basic_expenses
    $.queryService.createUpdate("tms_settlement")
              .eq("shipment_gid",key1)
              .set("total_amount",total_amount)
              .set("total_basic_expenses",total_basic_expenses)
              .update();
    $.queryService.createUpdate("tms_shipment")
              .eq("shipment_gid",key1)
              .set("total_amount",total_amount)
              .set("total_basic_expenses",total_basic_expenses)
              .update();
    for (var key2 in exchange_rate_map) {
      logmsg("=========key2=======" + key2);
      $.queryService.createUpdate("tms_settlement_cost")
                .eq("shipment_gid",key1)
                .eq("cost_gid",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
    }
  }
  response.code = 'none';
  response.message = '重新计费成功'
  logmsg("=======tms_settlement_rebms2=======end========")
}

// 运单确认后，结算单计费action
actions.bsConfirmedAfterBms = function($,namespace, request, response) {
  logmsg("=======bsConfirmedAfterBms======start=======")
  var rows = request.body.selectedRows;

  // 1、计费
  var shipment_gid_list = common.arrayList();
  var shipment_gid_str = '';
  for (var i = 0; i < rows.length; i++) {
    // if (rows[i].transport_mode=='陆运' && rows[i].order_type=='国际支架'){
    //   continue;
    // }else if(rows[i].order_type=='国际支架'  && rows[i].inco_term_gid.toString().indexOf('F')==0){
    //   continue;
    // }
    shipment_gid_list.add(rows[i].shipment_gid);
    if (i == 0) {
      shipment_gid_str = "'" + rows[i].shipment_gid + "'";
    }else {
      shipment_gid_str = shipment_gid_str + ",'" + rows[i].shipment_gid + "'";
    }
  }
  var errorSettlementGidList = common.arrayList();
  var errorSettlementXidList = common.arrayList();
  try {
    var error_message = '';
    if(shipment_gid_list.length){
      var settlement_list = $.queryService.select("tms_settlement").in("shipment_gid",shipment_gid_list).findAll();
      var errorSettlementMap = common.trina_bms($,settlement_list);
      errorSettlementGidList = errorSettlementMap.errorSettlementGidList;
      errorSettlementXidList = errorSettlementMap.errorSettlementXidList;
      var shipmentGidList = common.arrayList();
      for (var i = 0; i < settlement_list.length; i++) {
        shipmentGidList.add(settlement_list[i].shipment_gid);
      }
      // 2、更新运单金额数据
      var map = common.calculateSettlementTotalCost($,shipmentGidList);
      logmsg("=========shipment_gid_str=======" + shipment_gid_str);
      for (var key1 in map) {
        logmsg("=========key1=======" + key1);
        var exchange_rate_map = map.get(key1).exchange_rate_map
        var total_amount = map.get(key1).total_amount
        var total_basic_expenses = map.get(key1).total_basic_expenses
        $.queryService.createUpdate("tms_settlement")
        .eq("shipment_gid",key1)
        .set("total_amount",total_amount)
        .set("total_basic_expenses",total_basic_expenses)
        .update();
        $.queryService.createUpdate("tms_shipment")
        .eq("shipment_gid",key1)
        .set("total_amount",total_amount)
        .set("total_basic_expenses",total_basic_expenses)
        .update();
        for (var key2 in exchange_rate_map) {
          logmsg("=========key2=======" + key2);
          $.queryService.createUpdate("tms_settlement_cost")
          .eq("shipment_gid",key1)
          .eq("cost_gid",key2)
          .set("exchange_rate",exchange_rate_map.get(key2))
          .update();
        }
      }
      // 3、检查错误信息

      if (errorSettlementXidList.length > 0) {
        $.queryService.delete("tms_settlement_cost").in("shipment_gid",errorSettlementGidList).execute();
        $.queryService.delete("tms_settlement").in("shipment_gid",errorSettlementGidList).execute();
        // throw errorSettlementXidList+'计费失败'
        if (settlement_list[0].confirm == '物流确认') {
          $.queryService.createUpdate("tms_shipment").in("shipment_gid",errorSettlementGidList).set("user_defined1_icon_gid","TRINA.BS_CONFIRM_FAIL").update();
        }else {
          $.queryService.createUpdate("tms_shipment").in("shipment_gid",errorSettlementGidList).set("user_defined2_icon_gid","TRINA.BS_CONFIRM_FAIL").update();
        }
        error_message = errorSettlementXidList+'确认失败，请联系管理员处理';
      }
    }
    if (error_message != '') {
      throw error_message;
    }else {
      response.code = 'none';
      response.message = '操作成功'
    }
  } catch (e) {
    // 计费出错，回调运单状态及确认时间
    if (shipment_gid_list.length) {
      $.queryService.createUpdate("tms_shipment").in("shipment_xid",errorSettlementXidList).in("confirm","项目经理确认,运营确认")
        .set("user_defined2_time",null)
        .set("user_defined2_user",null)
        .set("user_defined3_icon_gid",'TRINA.BS_NEW')
        .update();
      $.queryService.createUpdate("tms_shipment").in("shipment_xid",errorSettlementXidList).eq("confirm","物流确认")
        .set("user_defined1_time",null)
        .set("user_defined1_user",null)
        .set("user_defined3_icon_gid",'TRINA.BS_NEW')
        .update();
      // var update_sql1 = "update tri_tms_shipment s set s.user_defined2_time = null, s.user_defined2_user = null, s.user_defined3_icon_gid = 'TRINA.BS_NEW' where s.shipment_gid in ("+ shipment_gid_str +") and s.confirm in ('项目经理确认','运营确认')";
      // logmsg("=======update_sql1========" + update_sql1)
      // var update_sql2 = "update tri_tms_shipment s set s.user_defined1_time = null, s.user_defined1_user = null, s.user_defined3_icon_gid = 'TRINA.BS_NEW' where s.shipment_gid in ("+ shipment_gid_str +") and s.confirm = '物流确认'";
      // logmsg("=======update_sql2========" + update_sql2)
      // $.queryService.jdbcTemplate.update(update_sql1);
      // $.queryService.jdbcTemplate.update(update_sql2);
    }
    response.code = 'error';
    response.message = '计费失败，错误信息：'+e;
  }
  logmsg("=======bsConfirmedAfterBms=======end========")
}

// 结算单page界面，费用保存按钮
actions.settlement_cost_save = function($,namespace, request, response) {
  logmsg("=======settlement_cost_save======start=======")
  var row = request.body.selectedRows[0];
  if (_isNullOrEmpty(row.id)) {
    $.queryService.insert("tms_settlement_cost",row)
  }else {
    $.queryService.update("tms_settlement_cost",row)
  }
  response.code = 'none'
  response.message = '保存成功'
  logmsg("=======settlement_cost_save=======end========")
}

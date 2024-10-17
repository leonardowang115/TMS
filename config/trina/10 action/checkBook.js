function logmsg(msg) {
  common.getLogger("checkbook_js.js").info(msg);
}
//自动对账单
tasks.checkbook_js = function($){
  // //2、按对账单条件汇总金额为正的账单
  // var select_sql1 = "SELECT SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST <> 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '国内%' ) GROUP BY SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9"
  // var select_list1 = $.queryService.jdbcTemplate.queryForList(select_sql1);
  //
  // for (var i = 0; i < select_list1.length; i++) {
  //   if (select_list1[i].COST_SUM >= 0) {
  //     // 1、费用总数不为负的不作处理，全部标记为可执行
  //     var update_sql1 = "update shipment_cost sc set checknegative = 2 where sc.shipment_cost_seqno in (select sc1.shipment_cost_seqno from shipment_cost sc1 left join shipment SM on sm.shipment_gid = sc1.shipment_gid where sc1.CHECKBOOK IS NULL AND sc1.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND sc1.IS_WEIGHTED = 'N' AND sc1.COST <> 0 AND sc1.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '国内%' ) AND SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND sc1.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"')"
  //     $.queryService.jdbcTemplate.update(update_sql1)
  //   }else {
  //     // 2、费用总数为负的，需要遍历处理每一个金额为负的shipment费用，进行累加
  //     var select_sql2 = "SELECT SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS,  CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST > 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '国内%' ) AND  SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND SC.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"' GROUP BY SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9"
  //     var select_list2 = $.queryService.jdbcTemplate.queryForList(select_sql2);
  //     if (select_list2.size() <= 0) {
  //       // 如果该对账单中金额没有为正的shipment_cost，则直接跳过该条
  //       continue;
  //     }
  //     var select_sql3 = "SELECT SM.SHIPMENT_GID AS SHIPMENT_GID,SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS,  CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST < 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '国内%' ) AND  SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND SC.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"' GROUP BY SM.SHIPMENT_GID, SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9 ORDER BY SUM(ROUND(SC.COST, 2)) DESC "
  //     var select_list3 = $.queryService.jdbcTemplate.queryForList(select_sql3);
  //     var cost_sum = select_list2[0].cost_sum;
  //     var shipment_gid_arr = ""
  //     for (var j = 0; j < select_list3.length; j++) {
  //       cost_sum = parseFloat(cost_sum) + parseFloat(select_list3[j].cost_sum)
  //       if (cost_sum < 0) {
  //         // 累加后金额为正则标记对应shipment_cost为可执行
  //         shipment_gid_arr = shipment_gid_arr == "" ? select_list3[j].shipment_gid : shipment_gid_arr + "','" + select_list3[j].shipment_gid;
  //       }
  //     }
  //     // if (shipment_gid_arr != "") {
  //     //   shipment_gid_arr = shipment_gid_arr + "'"
  //     // }
  //     // 标记
  //     var update_sql2 = "update shipment_cost sc set checknegative = 2 where sc.shipment_cost_seqno in (select sc1.shipment_cost_seqno from shipment_cost sc1 left join shipment SM on sm.shipment_gid = sc1.shipment_gid where sc1.CHECKBOOK IS NULL AND sc1.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND sc1.IS_WEIGHTED = 'N' AND sc1.COST <> 0 AND sc1.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '国内%' ) AND SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND sc1.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"'"
  //     if (shipment_gid_arr != "") {
  //       update_sql2 = update_sql2 + "AND SM.SHIPMENT_GID NOT IN ('"+ shipment_gid_arr +"')"
  //     }
  //     update_sql2 = update_sql2 + ")"
  //     $.queryService.jdbcTemplate.update(update_sql2)
  //   }
  // }

  $.jdbcTemplate.update("call checkbook_create(2)")
  $.jdbcTemplate.update("call checkbook_create_two(4)")


  /* $.jdbcTemplate.update("INSERT INTO tri_checkbook "+
  " (checkbook_id, "+
  " servprov_id, "+
  " clearing_company, "+
  " clearing_company_erpid, "+
  " user_defined4_icon_gid, "+
  " business_type, "+
  " cost, "+
  " alter_cost, "+
  " currency, "+
  " signid, "+
  " insert_date, "+
  " pur_audit_user) "+
  " select to_char(sysdate,'yyyymmdd')||'-'||checkbook.nextval, "+
  " servprov_gid, "+
  " attribute3, "+
  " attribute_number9, "+
  " 'TRINA.SH_FIN_FIRST', "+
  " parcel_zone, "+
  " cost, "+
  " 0, "+
  " t_actual_cost_currency_gid, "+
  " '1', "+
  " sysdate, "+
  " pur_audit_user "+
  " from (select t1.servprov_gid, "+
  " t1.attribute3, "+
  " t1.attribute_number9, "+
  " t1.parcel_zone, "+
  " t1.pur_audit_user, "+
  " sum(t.cost) cost, "+
  " t1.t_actual_cost_currency_gid "+
  " from shipment_cost t, shipment t1 "+
  " where t.shipment_gid = t1.shipment_gid "+
  " and t.checkbook is null "+
  " and t.is_weighted='N' "+
  " and t.user_defined4_icon_gid = 'TRINA.SH_FIN_APPROVED' "+
  " group by t1.servprov_gid, "+
  " t1.attribute3, "+
  " t1.attribute_number9, "+
  " t1.t_actual_cost_currency_gid, "+
  " t1.parcel_zone, "+
  " t1.pur_audit_user) ");

  // var aa = $.queryService.select("checkbookModel").findAll()
  // logmsg("-----11111111-----11111111+-"+aa[0])
  // logmsg("-----11111111-----11111111+-"+aa[0].checkbook_id)
  //checkbook_line
  $.jdbcTemplate.update(" insert into tri_checkbook_line " +
  " (id, " +
  " checkbook_id, " +
  " shipment_id, " +
  " cost_type, " +
  " accessorial_code_gid, " +
  " cost, " +
  " alter_cost, " +
  " remark_cost, " +
  " erp_type, " +
  " accessorial_code, " +
  " budget_id, " +
  " center_cost, " +
  " order_no, " +
  " b_l, " +
  " trunc_no, " +
  " container_no, " +
  " vessel_id, " +
  " pi, " +
  " zone, " +
  " servprov_id, " +
  " clearing_company, " +
  " clearing_company_erpid, " +
  " business_type, " +
  " currency, " +
  " insert_date, " +
  " pur_audit_user) " +
  " select checkbook.nextval, " +
  " t2.checkbook_id, " +
  " t.shipment_gid, " +
  " t.cost_type, " +
  " t.accessorial_code_gid, " +
  " t.cost, " +
  " 0, " +
  " t.tracking_number, " +
  " t.erp_type, " +
  " t.accessorial_code, " +
  " t1.attribute18, " +
  " t1.attribute4, " +
  " t1.attribute12, " +
  " t1.attribute1, " +
  " t1.attribute11, " +
  " t1.attribute13, " +
  " t1.vessel_gid, " +
  " t1.attribute2, " +
  " t1.attribute19, " +
  " t1.servprov_gid, " +
  " t1.attribute3, " +
  " t1.attribute_number9, " +
  " t1.parcel_zone, " +
  " t1.t_actual_cost_currency_gid, " +
  " t2.insert_date, " +
  " t.pur_audit_user " +
  " from shipment_cost t, shipment t1 ,tri_checkbook t2" +
  " where t.shipment_gid = t1.shipment_gid " +
  " and t1.servprov_gid = t2.servprov_id  " +
  " and t1.attribute3 = t2.clearing_company  " +
  " and t1.parcel_zone = t2.business_type  " +
  " and t1.t_actual_cost_currency_gid = t2.currency  " +
  " and t.pur_audit_user = t2.pur_audit_user  " +
  " and t.cost <>0  " +
  " and t2.signid = '1'  " +
  " and t.is_weighted = 'N' " +
  " and t.checkbook is null " +
  " and t.user_defined4_icon_gid = 'TRINA.SH_FIN_APPROVED' " );


  //标记此次对账的COST的checkbook为1，以防重复生成对账单
  var checkbookModel_num = $.queryService.select("checkbookmodel").eq("signid","1").findAll()
  if(checkbookModel_num.size()>0){
  for(var i=0;i<checkbookModel_num.length;i++){
  var checkbook_id = checkbookModel_num[i].checkbook_id
  var shipmentid_num = $.queryService.select("checkbookmodel_line").eq("checkbook_id",checkbook_id).findAll()
  if(shipmentid_num.size()>0){
    for(var j=0;j<shipmentid_num.length;j++){
      var shipment_id= shipmentid_num[j].shipment_id
      //作为区别是否生成过对账逻辑
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_id).isNull("checkbook")
      .set("checkbook", "1").update()
      //方便手动对账单页面
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_id).isNull("attribute_currency3")
      .set("attribute_currency3", "1").update()
      //是否是刚生成的对账单
      $.queryService.createUpdate("checkbookmodel").eq("signid", "1").set("signid", "0").update()
    }
  }
    }
  } */
}

tasks.checkbook_hw_js = function($){
  // //2、按对账单条件汇总金额为正的账单
  // var select_sql1 = "SELECT SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST <> 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '海外%' ) AND SC.SHIPMENT_GID NOT IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE12 IN (SELECT ATTRIBUTE12 FROM SHIPMENT WHERE USER_DEFINED4_ICON_GID <> 'TRINA.SH_FIN_APPROVED' AND ATTRIBUTE_NUMBER4 <>4) AND ATTRIBUTE20 = 'HQ'  ) GROUP BY SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9"
  // var select_list1 = $.queryService.jdbcTemplate.queryForList(select_sql1);
  //
  // for (var i = 0; i < select_list1.length; i++) {
  //   if (select_list1[i].COST_SUM >= 0) {
  //     // 1、费用总数不为负的不作处理，全部标记为可执行
  //     var update_sql1 = "update shipment_cost sc set checknegative = 3 where sc.shipment_cost_seqno in (select sc1.shipment_cost_seqno from shipment_cost sc1 left join shipment SM on sm.shipment_gid = sc1.shipment_gid where sc1.CHECKBOOK IS NULL AND sc1.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND sc1.IS_WEIGHTED = 'N' AND sc1.COST <> 0 AND sc1.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '海外%' ) AND sc1.SHIPMENT_GID NOT IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE12 IN (SELECT ATTRIBUTE12 FROM SHIPMENT WHERE USER_DEFINED4_ICON_GID <> 'TRINA.SH_FIN_APPROVED' AND ATTRIBUTE_NUMBER4 <>4) AND ATTRIBUTE20 = 'HQ'  ) AND SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND sc1.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"')"
  //     $.queryService.jdbcTemplate.update(update_sql1)
  //   }else {
  //     // 2、费用总数为负的，需要遍历处理每一个金额为负的shipment费用，进行累加
  //     var select_sql2 = "SELECT SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS,  CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST <> 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '海外%' ) AND SC.SHIPMENT_GID NOT IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE12 IN (SELECT ATTRIBUTE12 FROM SHIPMENT WHERE USER_DEFINED4_ICON_GID <> 'TRINA.SH_FIN_APPROVED' AND ATTRIBUTE_NUMBER4 <>4) AND ATTRIBUTE20 = 'HQ'  ) AND  SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND SC.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"' GROUP BY SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9"
  //     var select_list2 = $.queryService.jdbcTemplate.queryForList(select_sql2);
  //     if (select_list2.size() <= 0) {
  //       // 如果该对账单中金额没有为正的shipment_cost，则直接跳过该条
  //       continue;
  //     }
  //     var select_sql3 = "SELECT SM.SHIPMENT_GID AS SHIPMENT_GID,SM.SERVPROV_GID AS SERVPROV_GID, SM.ATTRIBUTE3 AS ATTRIBUTE3, 'TRINA.SH_FIN_FIRST' AS STATUS,  CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END AS PARCEL_ZONE, SC.COST_GID AS COST_GID, SM.PUR_AUDIT_USER AS PUR_AUDIT_USER, SUM(ROUND(SC.COST, 2)) AS COST_SUM, SM.ATTRIBUTE_NUMBER9 AS ATTRIBUTE_NUMBER9 FROM SHIPMENT_COST SC LEFT JOIN SHIPMENT SM ON SM.SHIPMENT_GID = SC.SHIPMENT_GID WHERE SC.CHECKBOOK IS NULL AND SC.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND SC.IS_WEIGHTED = 'N' AND SC.COST <> 0 AND SC.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '海外%' ) AND SC.SHIPMENT_GID NOT IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE12 IN (SELECT ATTRIBUTE12 FROM SHIPMENT WHERE USER_DEFINED4_ICON_GID <> 'TRINA.SH_FIN_APPROVED' AND ATTRIBUTE_NUMBER4 <>4) AND ATTRIBUTE20 = 'HQ'  ) AND  SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND SC.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"' GROUP BY SM.SHIPMENT_GID, SM.SERVPROV_GID, SM.ATTRIBUTE3, CASE WHEN SM.PARCEL_ZONE LIKE '国内%' THEN '国内' ELSE SM.PARCEL_ZONE END, SC.COST_GID, SM.PUR_AUDIT_USER, SM.ATTRIBUTE_NUMBER9 ORDER BY SUM(ROUND(SC.COST, 2)) DESC "
  //     var select_list3 = $.queryService.jdbcTemplate.queryForList(select_sql3);
  //     var cost_sum = select_list2[0].cost_sum;
  //     var shipment_gid_arr = ""
  //     for (var j = 0; j < select_list3.length; j++) {
  //       cost_sum = parseFloat(cost_sum) + parseFloat(select_list3[j].cost_sum)
  //       if (cost_sum < 0) {
  //         // 累加后金额为正则标记对应shipment_cost为可执行
  //         shipment_gid_arr = shipment_gid_arr == "" ? select_list3[j].shipment_gid : shipment_gid_arr + "','" + select_list3[j].shipment_gid;
  //       }
  //     }
  //     // if (shipment_gid_arr != "") {
  //     //   shipment_gid_arr = shipment_gid_arr + "'"
  //     // }
  //     // 标记
  //     var update_sql2 = "update shipment_cost sc set checknegative = 3 where sc.shipment_cost_seqno in (select sc1.shipment_cost_seqno from shipment_cost sc1 left join shipment SM on sm.shipment_gid = sc1.shipment_gid where sc1.CHECKBOOK IS NULL AND sc1.USER_DEFINED4_ICON_GID = 'TRINA.SH_FIN_APPROVED' AND sc1.IS_WEIGHTED = 'N' AND sc1.COST <> 0 AND sc1.SHIPMENT_GID IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE PARCEL_ZONE LIKE '海外%' ) AND sc1.SHIPMENT_GID NOT IN (SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE12 IN (SELECT ATTRIBUTE12 FROM SHIPMENT WHERE USER_DEFINED4_ICON_GID <> 'TRINA.SH_FIN_APPROVED' AND ATTRIBUTE_NUMBER4 <>4) AND ATTRIBUTE20 = 'HQ'  ) AND SM.SERVPROV_GID = '"+ select_list1[i].SERVPROV_GID +"' AND SM.ATTRIBUTE3 = '"+ select_list1[i].ATTRIBUTE3 +"' AND sc1.COST_GID = '"+ select_list1[i].COST_GID +"' AND SM.PUR_AUDIT_USER = '"+ select_list1[i].PUR_AUDIT_USER +"' AND SM.ATTRIBUTE_NUMBER9 = '"+ select_list1[i].ATTRIBUTE_NUMBER9 +"'"
  //     if (shipment_gid_arr != "") {
  //       update_sql2 = update_sql2 + "AND SM.SHIPMENT_GID NOT IN ('"+ shipment_gid_arr +"')"
  //     }
  //     update_sql2 = update_sql2 + ")"
  //     $.queryService.jdbcTemplate.update(update_sql2)
  //   }
  // }

	$.jdbcTemplate.update("call checkbook_create(3)")
    $.jdbcTemplate.update("call checkbook_create_two(5)")
}
// 对账单：
// 初始状态 TRINA.SH_FIN_FIRST
//提交后变为待审核、修改金额不为0不可点对账完成
// 待审核 TRINA.SH_FIN_NEW
// 驳回 TRINA.SH_REJECT
// 一级财务审核 TRINA.SH_FIN1_APPROVED
// 二级财务审核 TRINA.SH_FIN_APPROVED
// 对账完成 TRINA.SH_FIN_END
//手工对账单
tasks.checkbook_hand_js = function($, taskContext, args){

  logmsg("==========task开始===")
  logmsg("=========================args[0]"+args[0])
  var shipment_all = args[0]
$.jdbcTemplate.update("INSERT INTO tri_checkbook "+
" (checkbook_id, "+
" servprov_id, "+
" clearing_company, "+
" clearing_company_erpid, "+
" user_defined4_icon_gid, "+
" business_type, "+
" cost, "+
" alter_cost, "+
" currency, "+
" signid, "+
" insert_date, "+
" pur_audit_user) "+
" select to_char(sysdate,'yyyymmdd')||'-'||checkbook.nextval, "+
" servprov_gid, "+
" attribute3, "+
" attribute_number9, "+
" 'TRINA.SH_FIN_FIRST', "+
" parcel_zone, "+
" cost, "+
" 0, "+
" t_actual_cost_currency_gid, "+
" '1', "+
" sysdate, "+
" pur_audit_user "+
" from (select t1.servprov_gid, "+
" t1.attribute3, "+
" t1.attribute_number9, "+
" t1.parcel_zone, "+
" t1.pur_audit_user, "+
" sum(t.cost) cost, "+
" t1.t_actual_cost_currency_gid "+
" from shipment_cost t, shipment t1 "+
" where t.shipment_gid = t1.shipment_gid "+
" and t1.shipment_xid in ('"+shipment_all+"') "+
" and t.cost_type != 'C' "+
" and t.checkbook is null "+
" and t.is_weighted='N' "+
" and t.user_defined4_icon_gid = 'TRINA.SH_FIN_APPROVED' "+
// " and to_char(t1.insert_date,'yyyymmdd') <'20240308' "+
" group by t1.servprov_gid, "+
" t1.attribute3, "+
" t1.attribute_number9, "+
" t1.t_actual_cost_currency_gid, "+
" t1.parcel_zone, "+
" t1.pur_audit_user) ");

// var aa = $.queryService.select("checkbookModel").findAll()
// logmsg("-----11111111-----11111111+-"+aa[0])
// logmsg("-----11111111-----11111111+-"+aa[0].checkbook_id)
//checkbook_line
$.jdbcTemplate.update(" insert into tri_checkbook_line " +
" (id, " +
" checkbook_id, " +
" shipment_id, " +
" cost_type, " +
" accessorial_code_gid, " +
" cost, " +
" alter_cost, " +
" remark_cost, " +
" erp_type, " +
" accessorial_code, " +
" budget_id, " +
" center_cost, " +
" order_no, " +
" b_l, " +
" trunc_no, " +
" container_no, " +
" vessel_id, " +
" pi, " +
" zone, " +
" servprov_id, " +
" clearing_company, " +
" clearing_company_erpid, " +
" business_type, " +
" currency, " +
" insert_date, " +
" pur_audit_user, " +
" sale_type) " +
" select checkbook.nextval, " +
" t2.checkbook_id, " +
" t.shipment_gid, " +
" t.cost_type, " +
" t.accessorial_code_gid, " +
" t.cost, " +
" 0, " +
" t.tracking_number, " +
" t.erp_type, " +
" t.accessorial_code, " +
" t1.attribute18, " +
" t1.attribute4, " +
" t1.attribute12, " +
" t1.attribute1, " +
" t1.attribute11, " +
" t1.attribute13, " +
" t1.vessel_gid, " +
" t1.attribute2, " +
" t1.attribute19, " +
" t1.servprov_gid, " +
" t1.attribute3, " +
" t1.attribute_number9, " +
" t1.parcel_zone, " +
" t1.t_actual_cost_currency_gid, " +
" t2.insert_date, " +
" t.pur_audit_user, " +
" nvl(shipment_refnum_value,'COMMON') " +
" from shipment_cost t, shipment t1 ,tri_checkbook t2 ,shipment_refnum t3" +
" where t.shipment_gid = t1.shipment_gid " +
" and t1.shipment_xid in ('"+shipment_all+"') "+
" and t.cost_type != 'C' "+
" and t1.servprov_gid = t2.servprov_id  " +
" and t1.attribute3 = t2.clearing_company  " +
" and t1.parcel_zone = t2.business_type  " +
" and t1.t_actual_cost_currency_gid = t2.currency  " +
" and t.pur_audit_user = t2.pur_audit_user  " +
" and t2.signid = '1'  " +
" and t.cost <>0  " +
" and t.is_weighted = 'N' " +
" and t.checkbook is null " +
" and t.user_defined4_icon_gid = 'TRINA.SH_FIN_APPROVED' " +
" and t1.shipment_gid = t3.shipment_gid(+) " +
// " and to_char(t1.insert_date,'yyyymmdd') >= '20240308' "+
" and t3.shipment_refnum_qual_gid(+) = 'TRINA.SALE_TYPE' ");


//标记此次对账的COST的checkbook为1，以防重复生成对账单
var checkbookModel_num = $.queryService.select("checkbookmodel").eq("signid","1").findAll()
if(checkbookModel_num.size()>0){
for(var i=0;i<checkbookModel_num.length;i++){
var checkbook_id = checkbookModel_num[i].checkbook_id
var shipmentid_num = $.queryService.select("checkbookmodel_line").eq("checkbook_id",checkbook_id).findAll()
if(shipmentid_num.size()>0){
  for(var j=0;j<shipmentid_num.length;j++){
    var shipment_id= shipmentid_num[j].shipment_id
    //作为区别是否生成过对账逻辑
    $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_id).isNull("checkbook")
    .set("checkbook", "1").update()
    //方便手动对账单页面
    $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_id).isNull("attribute_currency3")
    .set("attribute_currency3", "1").update()
    //是否是刚生成的对账单
    $.queryService.createUpdate("checkbookmodel").eq("signid", "1").set("signid", "0").update()
  }
}
}
}
}
//手工生产对账单
actions.shipmentCheck = function($,namespace,request,response){
  logmsg("手动账单----开始")
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var ids = new java.util.ArrayList()

  var cb_version_list = $.jdbcTemplate.queryForList("select tri_version from tri_table_version where table_name='TRI_CHECKBOOK'")
  var cb_version = cb_version_list[0].tri_version
  var new_version = cb_version+1

  logmsg("===="+new_version+"===")

  $.jdbcTemplate.update("update tri_table_version set tri_version="+new_version +"where table_name='TRI_CHECKBOOK'")

  for(var i=0;i<rows.length;i++){
    //验证承运商，结算公司，业务类型，币种，采购审核人
    var shipment_test = rows[i].shipment_xid
    var shipment_a = $.queryService.select("shipment").eq("shipment_xid", shipment_test).findAll()
    var servprov_gid_a = shipment_a[0].servprov_gid
    if(servprov_gid_a==null ||servprov_gid_a==''){
      response.message =  shipment_test+"承运商为空，不能生成对账单"
    }
    var attribute3_a = shipment_a[0].attribute3
    if(attribute3_a==null ||attribute3_a==''){
      response.message =   shipment_test+"结算公司为空，不能生成对账单"
    }
    var parcel_zone_a = shipment_a[0].parcel_zone
    if(parcel_zone_a==null ||parcel_zone_a==''){
      response.message =   shipment_test+"业务类型为空，不能生成对账单"
    }
    var t_actual_cost_currency_gid_a = shipment_a[0].t_actual_cost_currency_gid
    if(t_actual_cost_currency_gid_a==null ||t_actual_cost_currency_gid_a==''){
      response.message =   shipment_test+"币种为空，不能生成对账单"
    }
    var pur_audit_user_a = shipment_a[0].pur_audit_user
    if(pur_audit_user_a==null ||pur_audit_user_a==''){
      response.message =   shipment_test+"财务审核人为空，不能生成对账单"
    }
	$.queryService.createUpdate("shipment_cost")
	.eq("shipment_gid","TRINA."+rows[i].shipment_xid)
	.isNull("checkbook")
  .eq("is_weighted","N")
  .ne("cost",0)
	.set("checkbook",cb_version)
	.update()
    //拼接字符串
    if(i>0){
     shipment_xid = rows[i].shipment_xid + "','"+shipment_xid
    }
    else {
      var shipment_xid = rows[i].shipment_xid
    }
      logmsg("-shipment_all-------"+shipment_xid)
  }

    $.jdbcTemplate.update("call checkbook_create_two(" +cb_version+ ")")
    $.jdbcTemplate.update("call checkbook_create(" +cb_version+ ")")

/* var shipment_all = common.objectArray(shipment_xid)

var TaskContext = Java.type("logwire.web.service.task.TaskContext");
var taskContext = new TaskContext($.user.tenant, "TRINA.PC", "checkbook_hand_js")
// var taskContext = $.newTaskContext("checkbook_hand_js");
  $.task(taskContext,shipment_all); */

}
//对账单修改金额
actions.checkbook_alert = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var user = $.userName;
  var sql = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    user  = user_num[0].label
  }
  var nowdate = $.now();
  for(var i =0 ;i<rows.length;i++){
    var checkbook_id  = rows[i].checkbook_id
      $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
      .set("user_defined4_icon_gid", "TRINA.SH_FIN_NEW").set("checkbook_cost_upueser",user).set("checkbook_cost_update",nowdate).update()
      $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
      .set("checkbook_cost_upueser",user).set("checkbook_cost_update",nowdate).update()
  }
}
//对账单一级财务审批
actions.checkbook_fin1_audit = function($,namespace,request,response){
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
    var shipment_remark = $.queryService.select("checkbookmodel").eq("checkbook_id", checkbook_id).findAll()
    if(remark != null && remark != ""){
    if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
      remark = shipment_remark[0].remark+'\n'+user+":"+remark
    }
    else {
      remark = user+":"+remark
    }
    }
    else {
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark
      }
    }
  if(status == 1){
    $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
    .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED").set("remark",remark).set("checkbook_fin1_audit_user",user).set("checkbook_fin1_audit_date",nowdate).update()
    $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
    .set("checkbook_fin1_audit_user",user).set("checkbook_fin1_audit_date",nowdate).update()
  }
else{
  $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
  .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("remark",remark).set("checkbook_fin1_audit_user",user).set("checkbook_fin1_audit_date",nowdate).update()
  $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
  .set("checkbook_fin1_audit_user",user).set("checkbook_fin1_audit_date",nowdate).update()
}
}
}
//对账单二级财务审批
actions.checkbook_fin_audit = function($,namespace,request,response){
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
    var shipment_remark = $.queryService.select("checkbookmodel").eq("checkbook_id", checkbook_id).findAll()
    if(remark != null && remark != ""){
    if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
      remark = shipment_remark[0].remark+'\n'+user+":"+remark
    }
    else {
      remark = user+":"+remark
    }
    }
    else {
      if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        remark = shipment_remark[0].remark
      }
    }
  if(status == 1){
    $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
    .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED").set("remark",remark).set("checkbook_fin_audit_user",user).set("checkbook_fin_audit_date",nowdate).update()
    $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
    .set("checkbook_fin_audit_user",user).set("checkbook_fin_audit_date",nowdate).update()
  }
else{
  $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_id)
  .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("remark",remark).set("checkbook_fin_audit_user",user).set("checkbook_fin_audit_date",nowdate).update()
  $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_id)
  .set("checkbook_fin_audit_user",user).set("checkbook_fin_audit_date",nowdate).update()
}
}
}
//对账单对账完成。发送数据给erp
actions.checkbook_end = function($,namespace,request,response){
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
  for(var i=0;i<rows.length;i++){
    // var remark = aux.Remark
    var checkbook_id  = rows[i].checkbook_id
    // var shipment_remark = $.queryService.select("checkbookmodel").eq("checkbook_id", checkbook_id).findAll()
    // if(remark != null && remark != ""){
    // if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
      // remark = shipment_remark[0].remark+'\n'+user+":"+remark
    // }
    // else {
      // remark = user+":"+remark
    // }
    // }
    // else {
      // if(shipment_remark[0].remark != null && shipment_remark[0].remark != ""){
        // remark = shipment_remark[0].remark
      // }
    // }
  //if(status == 1){

    logmsg("====进入发送数据=====")
    //发送数据，dblink
    // $.getSpringBean("AdapterService").getXmlOrJson("规则代码", List集合, null)返回值就是xml或者json
    //生成json数据
    var senddata = $.queryService.select("checkbook_api_view").eq("checkbook_id",checkbook_id).findAll()

    logmsg("=====senddata====="+senddata)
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
    var create_date = senddata[0].create_date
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
   var lii = {}
   lii={
      "OTM_LINE_ID":parseInt(pk),
      "ITEM_CATEGORY":erp_type,
      "ITEM_DESCRIPTION":accessorial_code_gid,
      "QUANTITY":parseInt(quantity),
      "UNIT_PRICE":parseInt(cost),
      "CHARGE_ACCOUNT":charge_account,
      "COST_CENTER":center_cost,
      "BUDGET_NUM":budget_id
   }
   lineData.add(lii);
 }
    var otmData = {};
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
var propName  = "FORERP_PRO"
var cs = null;
$.jdbcTemplate.execute(
    new CallableStatementCreator({
      createCallableStatement: function(con) {
        try {
          var sql = "{call FORERP_PRO(?,?,?,?,?)}";
          cs = con.prepareCall(sql)
          cs.setString(1,checkbook_id);
          cs.setString(2,str);
          cs.setString(3,user);
          cs.registerOutParameter(4,java.sql.Types.VARCHAR);
          cs.registerOutParameter(5,java.sql.Types.VARCHAR);
		  logmsg("====log==1==")
          return cs;
        } catch(e) {
          response.message = "调用存储过程1"+propName+"异常" ;
        }
      }
    }),
    new CallableStatementCallback({
      doInCallableStatement: function(cs) {
        try {
			logmsg("====log==2==")
           cs.execute();  // 执行存储过程!
         str2=  cs.getString(4);
         str3=  cs.getString(5);
        logmsg("-----------checkbook_id------------------"+checkbook_id)
        logmsg("-----------str2------------------"+str2)
        var checkbook_idall = ''
        if(str2=='S'){
          //修改状态
          logmsg("---")
           // checkbook_idall = checkbook_idall +'_'+ checkbook_id
           // for(var j=0 ;j<checkbook_idall.split("_");j++){
           //   $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", checkbook_idall.split("_")[j])
           //   .set("user_defined4_icon_gid", "TRINA.SH_FIN_END").set("remark",remark).set("checkbook_end_user",user).set("checkbook_end_date",nowdate).update()
           //   $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", checkbook_idall.split("_")[j])
           //   .set("checkbook_fin_audit_user",user).set("checkbook_fin_audit_date",nowdate).update()
           //  }
    // $.jdbcTemplate.update("UPDATE TRI_checkbook SET user_defined4_icon_gid = 'TRINA.SH_FIN_END' WHERE checkbook_id ='"+ checkbook_id+"'");
        }
        else{
            response.message =  checkbook_id+":"+str3;
        }
        } catch(e) {
          response.message = "调用存储过程2"+propName+"异常" ;
        }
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
// 发送数据
// $.jdbcTemplate.update("call xxx(?)",参数)
}


actions.erp_po= function($,namespace,request,response){
	var query = $.query(namespace);
	var rows = request.body.selectedRows;
	var auxValues = request.body.aux
	// var actionData = request.body;
	// var aux = actionData.aux;
	// var status = aux.status
	//var ctx = $.newTaskContext("_erp_po_task")
	var TaskContext = Java.type("logwire.web.service.task.TaskContext");
	var ctx = new TaskContext($.user.tenant,"TRINA.PC","_erp_po_task")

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

    $.task(ctx, [rows,namespace,"checkbook_end",auxValues,user])

	response.message = "已交后台处理，请稍后查询发送结果"
}
actions.erp_po.namespace = '*'
actions.erp_po.action = 'erp_po'

tasks._erp_po_task = function ($, taskContext, args) {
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
  for(var i=0;i<rows.length;i++){

		var checkbook_id  = rows[i].checkbook_id
		logmsg("=====tasklog==1==")
		var senddata = $.queryService.select("checkbook_api_view").eq("checkbook_id",checkbook_id).findAll()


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
        "CHANNEL":sale_type,
        "ORG_ID":parseInt(clearing_company),
        "ORIGINAL_ORG_ID":parseInt(orig_clearing_company_erpid),
		   }
		   lineData.add(lii);
		   logmsg("====tasklog==4==")
       logmsg(lineData)
		 }
		var otmData = {};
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
			"Line_Data": lineData						}
		}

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
		$.jdbcTemplate.execute(
			new CallableStatementCreator({
			  createCallableStatement: function(con) {
					logmsg("====tasklog==5=="+user)
				try{  var sql = "{call FORERP_PRO(?,?,?,?,?)}";
				  cs = con.prepareCall(sql)
				  cs.setString(1,checkbook_id);
				  cs.setString(2,str);
				  cs.setString(3,user);
				  cs.registerOutParameter(4,java.sql.Types.VARCHAR);
				  cs.registerOutParameter(5,java.sql.Types.VARCHAR);
				 logmsg("====tasklog==6=="+cs)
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



actions.checkbook_batch_modify =function($,namespace,request,response){
	var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var datetime = actionData.aux.datetime
    var queryService = $.queryService

	var old_erp_type = actionData.aux.old_erp_type
	var old_accessorial_code = actionData.aux.old_accessorial_code
	var old_center_cost = actionData.aux.old_center_cost
	var old_budget_id = actionData.aux.old_budget_id
	var old_accessorial_code_gid = actionData.aux.old_accessorial_code_gid
	var new_erp_type = actionData.aux.new_erp_type
	var new_accessorial_code = actionData.aux.new_accessorial_code
	var new_center_cost = actionData.aux.new_center_cost
	var new_budget_id = actionData.aux.new_budget_id

	if (_isNullOrEmpty(new_erp_type)&&_isNullOrEmpty(new_accessorial_code)&&_isNullOrEmpty(new_center_cost)&&_isNullOrEmpty(new_budget_id)){
		throw '更新字段不能全为空'
	}
	var checkbook_id=rows[0].checkbook_id
	var sql="select id from tri_checkbook_line where checkbook_id= '"+checkbook_id+"' "
	var sql_where =""
	if (!(_isNullOrEmpty(old_accessorial_code_gid))){
		sql_where = sql_where + " and accessorial_code_gid like '%" + old_accessorial_code_gid + "%'"
	}
	if (!(_isNullOrEmpty(old_erp_type))){
		sql_where = sql_where+" and erp_type='"+old_erp_type+"' "
	}
	if(!(_isNullOrEmpty(old_accessorial_code))){
		sql_where = sql_where+" and accessorial_code='"+old_accessorial_code+"' "
	}
	if(!(_isNullOrEmpty(old_center_cost))){
		sql_where = sql_where+" and center_cost='"+old_center_cost+"' "
	}
	if(!(_isNullOrEmpty(old_budget_id))){

		sql_where = sql_where+" and budget_id='"+old_budget_id+"' "
	}
	sql=sql + sql_where
	logmsg("===sql=="+sql+"===")
	logmsg("===old_accessorial_code_gid=="+old_accessorial_code_gid+"===")
	var checkbook_lines = $.jdbcTemplate.queryForList(sql)
	if(checkbook_lines.size() ==0){
		throw '没有筛选到数据'
	}
	var ids =new java.util.ArrayList()
	checkbook_lines.forEach(function(checkbook_line){

		ids.add(checkbook_line.id)
	})
	logmsg("==checkbook_lines=="+ids)
	if(!_isNullOrEmpty(new_erp_type)){
		$.queryService.createUpdate("checkbookmodel_line").in("id",ids)
		.set("erp_type",new_erp_type).update()
	}
	if(!_isNullOrEmpty(new_accessorial_code)){
		$.queryService.createUpdate("checkbookmodel_line").in("id",ids)
			.set("accessorial_code",new_accessorial_code).update()
	}
	if(!_isNullOrEmpty(new_center_cost)){
		$.queryService.createUpdate("checkbookmodel_line").in("id",ids)
			.set("center_cost",new_center_cost).update()
	}
	if(!_isNullOrEmpty(new_budget_id)){
		$.queryService.createUpdate("checkbookmodel_line")
		.in("id",ids)
		.set("budget_id",new_budget_id).update()


	}
	$.queryService.createUpdate("checkbookmodel_line").in("id",ids)
	.set("remark_cost",'批量调整').update()

	$.queryService.createUpdate("checkbookmodel").eq("checkbook_id",rows[0].checkbook_id)
	.set("user_defined4_icon_gid",'TRINA.MODIFYING').update()
}
actions.checkbook_batch_modify.namespace = 'checkbook_Query'
actions.checkbook_batch_modify.action = 'checkbook_batch_modify'

//查看对账单费用明细--打开panel
actions.checkbookSearchOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  if (rows.length <= 0) {
    throw '请勾选一条对账单'
  }else if (rows.length > 1) {
    throw '请勾选一条对账单'
  }
  var datas = common.arrayList();
  datas = $.queryService.select("checkbookmodel_line").eq("checkbook_id",rows[0].checkbook_id).findAll();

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

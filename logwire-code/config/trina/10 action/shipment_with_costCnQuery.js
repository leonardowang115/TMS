common.log_confirm_row = function($, row, auxValues) {
  var queryService = $.queryService
  var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'
  var initial_status_value='TRINA.SH_FIN_NEW' //'0'
  var log_pass_value='TRINA.SH_LOG_APPROVED'  // '1'
  var fin_pass_value='TRINA.SH_FIN_APPROVED' //'2'
  var result = auxValues.status
  var row_data = $.queryService.select("shipment")
    .eq("shipment_gid",row.shipment_gid)
    .find()
  if (result == '1'){
    switch (row_data.get(settlement_status)) {
        case fin_pass_value:
          throw '运单采购已审核，请刷新后重试'
          break;
        case log_pass_value:
          throw '运单物流已审核，请刷新后重试'
          break;
        case initial_status_value:
          row_data.put(settlement_status,log_pass_value)
          row_data.put('log_audit_user' ,$.userName)
          row_data.put('log_audit_date',$.now())
          if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
           throw '数据不存在或已修改，请刷新后重试';
          }
          break;
        default:
          throw 'Unknown setttlement status, pls contact IT help desk';
      }
   //待处理更新
 } else {
   switch (row_data.get(settlement_status)) {
       case fin_pass_value:
         throw '运单采购已审核，请刷新后重试'
         break;
       case log_pass_value:
         row_data.put(settlement_status,initial_status_value)
         row_data.put('log_audit_user' ,$.userName)
         row_data.put('log_audit_date',$.now())
         if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
          throw '数据不存在或已修改，请刷新后重试';
         }
         break;
       case initial_status_value:
          throw '物流未审核，请刷新后重试';
         break;
       default:
         throw 'Unknown setttlement status, pls contact IT help desk';
     }
 }
}




actions.log_confirm = function($, namespace, request, response) {

    var taskResult = _oneKeyAduit2($, namespace, request, response, "log_confirm", true)
    if (taskResult.goTask) {
      response.message = '已提交后台审核，请稍后查看'
    } else {
      response.message = '审核通过'
    }
    response.code = "refresh"
  }


    // var queryName = namespace;
    // var actionData = request.body
    // var query = $.query(queryName);
    // var rows = actionData.selectedRows
    // var result = actionData.aux.status
    // var queryService = $.queryService
    // var selectedForm = request.body.selectedForm
    // var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'
    // var initial_status_value='TRINA.SH_FIN_NEW' //'0'
    // var log_pass_value='TRINA.SH_LOG_APPROVED'  // '1'
    // var fin_pass_value='TRINA.SH_FIN_APPROVED' //'2'
    //
    //
    // if (selectedForm) {
    //   // throw  '请选中当前页面显示的运单后重新审核'
    //   var ctx = $.newTaskContext("batch_log_confirm")
    //   $.task(ctx, common.objectArray(selectedForm,'batch_log_confirm',result))
    //   response.message = '正在提交后台批量处理全选运单审核状态，请稍后查询'
    //   response.code = "refresh"
    // } else {
    //   if (result == '1'){
    //     rows.forEach(function(row){
    //
    //       var row_data = $.queryService.select("shipment")
    //         .eq("shipment_gid",row.shipment_gid)
    //         .find()
    //
    //       switch (row_data.get(settlement_status)) {
    //           case fin_pass_value:
    //             throw '运单采购已审核，请刷新后重试'
    //             break;
    //           case log_pass_value:
    //             throw '运单物流已审核，请刷新后重试'
    //             break;
    //           case initial_status_value:
    //             row_data.put(settlement_status,log_pass_value)
    //             row_data.put('log_audit_user' ,$.userName)
    //             row_data.put('log_audit_date',$.now())
    //             if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
    //              throw '数据不存在或已修改，请刷新后重试';
    //             }
    //             // if (!(_iu_settle_confirm($,row_data.shipment_gid,'log'))) {
    //             //   throw 'insert or update audit info failed'
    //             // }
    //             break;
    //           default:
    //             throw 'Unknown setttlement status, pls contact IT help desk';
    //         }
    //       })
    //   } else {
    //     rows.forEach(function(row){
    //
    //       var row_data = $.queryService.select("shipment")
    //         .eq("shipment_gid",row.shipment_gid)
    //         .find()
    //
    //       switch (row_data.get(settlement_status)) {
    //           case fin_pass_value:
    //             throw '运单采购已审核，请刷新后重试'
    //             break;
    //           case log_pass_value:
    //             row_data.put(settlement_status,initial_status_value)
    //             row_data.put('log_audit_user' ,$.userName)
    //             row_data.put('log_audit_date',$.now())
    //             if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
    //              throw '数据不存在或已修改，请刷新后重试';
    //             }
    //             // if (!(_iu_settle_confirm($,row_data.shipment_gid,'log'))) {
    //             //   throw 'insert or update audit info failed'
    //             // }
    //             break;
    //           case initial_status_value:
    //              throw '物流未审核，请刷新后重试';
    //             break;
    //           default:
    //             throw 'Unknown setttlement status, pls contact IT help desk';
    //         }
    //     })
    //   }
    //
    //   var responseMessage = '审核成功'  //($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
    //   response.message = responseMessage

//     }
//
// }
actions.log_confirm.namespace = 'shipment_with_costCnQuery'
actions.log_confirm.action = 'log_confirm'





common.fin_confirm_row = function($, row, auxValues) {
  var queryService = $.queryService
  var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'
  var initial_status_value='TRINA.SH_FIN_NEW' //'0'
  var log_pass_value='TRINA.SH_LOG_APPROVED'  // '1'
  var fin_pass_value='TRINA.SH_FIN_APPROVED' //'2'
  var result = auxValues.status
  var row_data = $.queryService.select("shipment")
    .eq("shipment_gid",row.shipment_gid)
    .find()
  if (result == '1'){
    switch (row_data.get(settlement_status)) {
        case fin_pass_value:
          throw '运单采购已审核，无法重复操作'
          break;
        case log_pass_value:
          row_data.put(settlement_status,fin_pass_value)
          row_data.put('fin_audit_user' ,$.userName)
          row_data.put('fin_audit_date',$.now())
          if (!queryService.update("shipment", row_data, settlement_status,'fin_audit_user','fin_audit_date')) {
           throw '数据不存在或已修改，请刷新后重试';
          }
          // if (!(_iu_settle_confirm($,row_data.shipment_gid,'fin'))) {
          //   throw 'insert of update audit nfo failed'
          // }
          break;
        case initial_status_value:
          throw '运单物流未审核，无法继续操作'
          break;
        default:
          throw 'Unknown setttlement status, pls contact IT help desk';
      }
 } else {
     switch (row_data.get(settlement_status)) {
         case fin_pass_value:
           row_data.put(settlement_status,log_pass_value)
           row_data.put('fin_audit_user' ,$.userName)
           row_data.put('fin_audit_date',$.now())
           if (!queryService.update("shipment", row_data, settlement_status,'fin_audit_user','fin_audit_date')) {
            throw '数据不存在或已修改，请刷新后重试';
           }
           // if (!(_iu_settle_confirm($,row_data.shipment_gid,'fin'))) {
           //   throw 'insert of update audit nfo failed'
           // }
         break;
         case log_pass_value:
           throw '运单采购未审核，无法取消审核'
           break;
         case initial_status_value:
            throw '物流未审核，无法继续操作';
           break;
         default:
           throw 'Unknown setttlement status, pls contact IT help desk';
       }
 }
}




actions.fin_confirm = function($, namespace, request, response) {

  var taskResult = _oneKeyAduit2($, namespace, request, response, "fin_confirm", true)
  if (taskResult.goTask) {
    response.message = '已提交后台审核，请稍后查看'
  } else {
    response.message = '审核通过'
  }
  response.code = "refresh"
}


//     var queryName = namespace;
//     var actionData = request.body
//     var query = $.query(queryName);
//     var rows = actionData.selectedRows
//     var result = actionData.aux.status
//     var queryService = $.queryService
//     var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'
//     var initial_status_value='TRINA.SH_FIN_NEW' //'0'
//     var log_pass_value='TRINA.SH_LOG_APPROVED'  // '1'
//     var fin_pass_value='TRINA.SH_FIN_APPROVED' //'2'
//
//
//
//     if (result == '1'){
//       rows.forEach(function(row){
//
//         var row_data = $.queryService.select("shipment")
//           .eq("shipment_gid",row.shipment_gid)
//           .find()
//
//         switch (row_data.get(settlement_status)) {
//             case fin_pass_value:
//               throw '运单采购已审核，无法重复操作'
//               break;
//             case log_pass_value:
//               row_data.put(settlement_status,fin_pass_value)
//               row_data.put('fin_audit_user' ,$.userName)
//               row_data.put('fin_audit_date',$.now())
//               if (!queryService.update("shipment", row_data, settlement_status,'fin_audit_user','fin_audit_date')) {
//                throw '数据不存在或已修改，请刷新后重试';
//               }
//               // if (!(_iu_settle_confirm($,row_data.shipment_gid,'fin'))) {
//               //   throw 'insert of update audit nfo failed'
//               // }
//               break;
//             case initial_status_value:
//               throw '运单物流未审核，无法继续操作'
//               break;
//             default:
//               throw 'Unknown setttlement status, pls contact IT help desk';
//           }
//         })
//     } else {
//       rows.forEach(function(row){
//
//         var row_data = $.queryService.select("shipment")
//           .eq("shipment_gid",row.shipment_gid)
//           .find()
//
//         switch (row_data.get(settlement_status)) {
//             case fin_pass_value:
//               row_data.put(settlement_status,log_pass_value)
//               row_data.put('fin_audit_user' ,$.userName)
//               row_data.put('fin_audit_date',$.now())
//               if (!queryService.update("shipment", row_data, settlement_status,'fin_audit_user','fin_audit_date')) {
//                throw '数据不存在或已修改，请刷新后重试';
//               }
//               // if (!(_iu_settle_confirm($,row_data.shipment_gid,'fin'))) {
//               //   throw 'insert of update audit nfo failed'
//               // }
//             break;
//             case log_pass_value:
//               throw '运单采购未审核，无法取消审核'
//               break;
//             case initial_status_value:
//                throw '物流未审核，无法继续操作';
//               break;
//             default:
//               throw 'Unknown setttlement status, pls contact IT help desk';
//           }
//       })
//     }
//
//
//   var responseMessage = '审核成功'     //  ($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
//
//   response.message = responseMessage
//
// }
actions.fin_confirm.namespace = 'shipment_with_costCnQuery'
actions.fin_confirm.action = 'fin_confirm'








actions.clearAccCost = function($, namespace, request, response) {

    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var row = rows[0]
    var queryService = $.queryService

    var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
    var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')

    var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'

    // function _runProcedureClearCost($,shipment_gid) {
    //   try {
    //     //调用存储过程，参数为固定值'DEL'和shipent_gid
    //     var connection = $.jdbcTemplate.dataSource.getConnection();
    //     var postNo = connection.prepareCall("{call glogowner.xx_d_shipment_cost_del (?,?,?)}")
    //     postNo.setString(1, 'DEL');
    //     postNo.setString(2, shipment_gid);
    //     postNo.setString(3, '$.userName')
    //     postNo.execute();
    //     connection.close();
    //   } catch (SQLException) {
    //     logger.warn("清除费用失败")
    //     throw "清除费用失败"
    //   } finally {
    //     return '清除费用成功'
    //   }
    // }


    function _runProcedureClearCost($,type,shipment_gid) {
      return $.queryService.jdbcTemplate.execute(
        new CallableStatementCreator({
          createCallableStatement: function (con) {
            cs = con.prepareCall('{call glogowner.xx_d_shipment_cost_del(?,?,?)}')
            cs.setString(1, type)
            cs.setString(2, shipment_gid)
            // cs.setString(3, '')
            cs.setString(3, $.userName)
            return cs
          }
        }),
        new CallableStatementCallback({
          doInCallableStatement: function (cs) {
            cs.executeUpdate()
          }
        })
      )
    }


    var responseMessage = "清除费用成功"

    _runProcedureClearCost ($,'DEL',row.shipment_gid)
    //_runProcedureClearCost ($,'SUM',row.shipment_gid)
    // try {
    //   _runProcedureClearCost ($,'DEL',row.shipment_gid)
    //   _runProcedureClearCost ($,'SUM',row.shipment_gid)
    // }catch (SQLException) {
    //   logger.warn("清除费用失败")
    //   responseMessage  = "清除费用失败"
    // }

    response.message = responseMessage

}
actions.clearAccCost.namespace = '*'
actions.clearAccCost.action = 'clearAccCost'


actions.sm_batch_modif = function($,namespace,request,response){
	var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService

	var new_erp_co = actionData.aux.new_erp_co
	var new_cc = actionData.aux.new_cc
	var new_sale_zone = actionData.aux.new_sale_zone
	var new_pi = actionData.aux.new_pi
  var new_remark = actionData.aux.new_remark
  var new_sale_type = actionData.aux.new_sale_type
	if(_isNullOrEmpty(new_erp_co) && _isNullOrEmpty(new_cc) && _isNullOrEmpty(new_sale_zone) && _isNullOrEmpty(new_pi) && _isNullOrEmpty(new_remark) && _isNullOrEmpty(new_sale_type)){
		throw "批改字段不能全为空"
	}
  var shipment_xid = new java.util.ArrayList()
  var shipment_gid = new java.util.ArrayList()
	rows.forEach(function(row){
    shipment_xid.add(row.shipment_xid)
    shipment_gid.add(row.shipment_gid)
	})
	if(!(_isNullOrEmpty(new_erp_co))){
		$.queryService.createUpdate("shipment").in("shipment_xid",shipment_xid).set("attribute3",new_erp_co).update()
    // 重新匹配预算号
    var check_map1 = common.hashMap();
    var check_map2 = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      var return_map = common.getBudgetId($,new_erp_co,((_isNullOrEmpty(new_cc)) ? rows[i].attribute4 : new_cc),rows[i].parcel_zone,check_map1,check_map2)
      check_map1 = return_map.check_map1;
      check_map2 = return_map.check_map2;
      if (rows[i].attribute18 != return_map.budget_id) {
        rows[i].attribute18 = return_map.budget_id;
      }
    }
    common.getLogger("****sm_batch_modif****").info(rows);
    $.queryService.batchUpdate("shipment",rows,"attribute18");
	}
	if(!(_isNullOrEmpty(new_cc))){
		$.queryService.createUpdate("shipment").in("shipment_xid",shipment_xid).set("attribute4",new_cc).update()
	}
	if(!(_isNullOrEmpty(new_pi))){
		$.queryService.createUpdate("shipment").in("shipment_xid",shipment_xid).set("attribute2",new_pi).update()
	}
	if(!(_isNullOrEmpty(new_sale_zone))){
		$.queryService.createUpdate("shipment").in("shipment_xid",shipment_xid).set("attribute17",new_sale_zone).update()
	}
  if(!(_isNullOrEmpty(new_sale_type))){
    $.queryService.createUpdate("shipment_refnum").in("shipment_gid",shipment_gid).eq("shipment_refnum_qual_gid","TRINA.SALE_TYPE").set("shipment_refnum_value",new_sale_type).update()
      //$.queryService.createUpdate("shipment").in("shipment_xid",shipment_xid).set("SHIP_SALE_TYPE",new_sale_type).update()
      var shipment_xid_str
      for (var i = 0; i < shipment_xid.size(); i++) {
          if (i == 0) {
              shipment_xid_str = "'" + shipment_xid[0] + "'";
          }else {
              shipment_xid_str = shipment_xid_str + ",'" + shipment_xid[i] + "'";
          }
      }
      var update_sql = "update shipment set SHIP_SALE_TYPE = '"+ new_sale_type +"' where shipment_xid in ("+shipment_xid_str+")";
      logger.info("=====update_sql=====" + update_sql);
      $.queryService.jdbcTemplate.update(update_sql);
  }
	if(!(_isNullOrEmpty(new_remark))){
		rows.forEach(function(row){
			var row_data = $.queryService.select("shipment").eq("shipment_gid",row.shipment_gid).find()
			if(_isNullOrEmpty(row_data.attribute14)){
				var erp_po = new_remark
			}else{
				var erp_po = new_remark +" " + row_data.attribute14
			}

			row_data.put("attribute14",erp_po)
			$.queryService.update("shipment",row_data,"attribute14")
		})
	}
}
// actions.sm_batch_modif.namespace='shipment_with_costCnQuery'
// actions.sm_batch_modif.action = 'sm_batch_modif'

// //批量采购驳回
// tasks.batch_log_confirm = function ($,type,result) {
//   var selectedForm = args[0];
//   var type = args[1];
//   var result = args[2];
// throw '123'
//   var settlement_status ='user_defined4_icon_gid' //  'attribute_number2'
//   var initial_status_value='TRINA.SH_FIN_NEW' //'0'
//   var log_pass_value='TRINA.SH_LOG_APPROVED'  // '1'
//   var fin_pass_value='TRINA.SH_FIN_APPROVED' //'2'
//
//   if (_isNullOrEmpty(selectedForm)) _insertErrorLog($,'batch_log_confirm','ALL','SELECT ALL ERROR',true);
//   var redissonClient = $.taskService.redissonClient;
//   var lock = redissonClient.getLock("batch_log_confirm.lock");
//   var lockOn = lock.tryLock(0, -1, java.util.concurrent.TimeUnit.SECONDS);
//   if (!lockOn) _insertErrorLog($,'batch_log_confirm','ALL','failed to get lock',true)
//   var target
//   try {
//     $.queryService.selectWithQueryForm('shipment_with_costCnQuery', selectedForm).execute(function(row) {
//         try {
//           target = row.shipment_gid
//           var row_data = $.queryService.select("shipment")
//             .eq("shipment_gid",target)
//             .find()
//           if (result == '1'){
//             switch (row_data.get(settlement_status)) {
//                 case fin_pass_value:
//                   throw '运单采购已审核，请刷新后重试'
//                   break;
//                 case log_pass_value:
//                   throw '运单物流已审核，请刷新后重试'
//                   break;
//                 case initial_status_value:
//                   row_data.put(settlement_status,log_pass_value)
//                   row_data.put('log_audit_user' ,$.userName)
//                   row_data.put('log_audit_date',$.now())
//                   if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
//                    throw '数据不存在或已修改，请刷新后重试';
//                   }
//                   break;
//                 default:
//                   throw 'Unknown setttlement status, pls contact IT help desk';
//               }
//          } else {
//            switch (row_data.get(settlement_status)) {
//                case fin_pass_value:
//                  throw '运单采购已审核，请刷新后重试'
//                  break;
//                case log_pass_value:
//                  row_data.put(settlement_status,initial_status_value)
//                  row_data.put('log_audit_user' ,$.userName)
//                  row_data.put('log_audit_date',$.now())
//                  if (!queryService.update("shipment", row_data, settlement_status,'log_audit_user','log_audit_date')) {
//                   throw '数据不存在或已修改，请刷新后重试';
//                  }
//                  break;
//                case initial_status_value:
//                   throw '物流未审核，请刷新后重试';
//                  break;
//                default:
//                  throw 'Unknown setttlement status, pls contact IT help desk';
//              }
//          }
//
//         }
//         catch (e) {
//           _insertErrorLog($,'batch_log_confirm ' , target , common.throwable(e).toString() ,false)
//         }
//       })
//   }
//   catch (e) {
//     _insertErrorLog($,'batch_log_confirm ' ,target ,common.throwable(e).toString(),false)
//   }
//   finally {
//     lock.unlock()
//     logger.debug("unlocked")
//   }
// }

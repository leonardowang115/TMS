function _generatebill($,bill_calendarID,userName,bill_type){
      var queryService = $.queryService
      var calendar = _getColumns($,"lw_bill_calendar",bill_calendarID)
      var start_date = calendar.start_date
      var end_date = calendar.end_date
      var business_type  = calendar.business_type

      switch (bill_type) {
        case 'bill':
          var shipment_cost_list = $.queryService.select("lw_sc_vQuery")
            // .ge('early_pickup_date',start_date)
            .lt('early_pickup_date',end_date)
            .eq('business_type',business_type)
            .eq('bill_calendar_id','0')
            .eq('user_defined4_icon_gid','TRINA.SH_FIN_APPROVED')
            .orderBy('primary_shipment_gid',true)
          .findAll()

          break;
        case 'accured_expense':
          var shipment_cost_list = $.queryService.select("lw_sc_vQuery")
            // .ge('early_pickup_date',start_date)
            .lt('early_pickup_date',end_date)
            .eq('business_type',business_type)
            .eq('bill_calendar_id','0')
            .orderBy('primary_shipment_gid',true)
          .findAll()

          break;
        default:
          throw '仅能生成预提或者账单，请联系系统管理员'
      }


      //读取币种序列配置
      var currency_list = $.queryService.select("choice")
        .eq('category','账单币种序列')
        .orderBy('value',true)
      .findAll()

      //读取费用项序列配置
      var accessorial_code_list = $.queryService.select("choice")
        .eq('category',calendar.business_type + '费用')
      .findAll()


      var target_shipment_gid
      var target_shipment_bill_id

      shipment_cost_list.forEach(function(cost_row){

          //判断 lw_shipment_bill 费用put列
          var cost_choice1 = $.queryService.select("choice")
            .eq('category','账单币种序列')
            .eq('label',cost_row.cost_gid)
          .find()
          if (_isNullOrEmpty(cost_choice1)){
            throw '账单币种序列不存在 ： '+cost_row.cost_gid
          }
          var costColumn1 = 'cost_'+cost_choice1.value

          //判断 lw_cus_bill_display 费用put列
          var costColumn2
          if (cost_row.cost_type == 'B') {
            costColumn2 = 'base_cost'
          }  else {
            accessorial_code_list.forEach(function(accessorial_code_row){

              // print ('****************************************************')
              // print ('****************************************************')
              // print ('****************************************************')
              // print (accessorial_code_list)
              // print (accessorial_code_row.label)
              // print (cost_row.accessorial_code_gid)
              // print ('****************************************************')
              // print (accessorial_code_row.label == cost_row.accessorial_code_gid)
              // print ('****************************************************')

              // throw (accessorial_code_row.uf1)
              if (accessorial_code_row.label == cost_row.accessorial_code_gid && accessorial_code_row.uf1 == cost_row.cost_gid) {
                costColumn2  = 'acc_cost'+accessorial_code_row.value
              }
            })
          }


          if (_isNullOrEmpty(costColumn2)){
        // throw (cost_row.shipment_cost_seqno)
              costColumn2 = 'other_cost'
          }


           // 如果新 primary_shipment_gid 则insert shipment_bill,根据costColumn1判断结果put对应列
          if (cost_row.primary_shipment_gid != target_shipment_gid) {
            var new_shipment_bill = common.hashMap()

            //根据币种序列，初始化lw_shipment_bill币种显示
            currency_list.forEach(function(currency_row){
              var columnName  = 'cost_gid_'+currency_row.value
              new_shipment_bill.put(columnName,currency_row.label)
            })

            new_shipment_bill.put('order_release_gid',cost_row.order_release_gid)
            new_shipment_bill.put('shipment_gid',cost_row.primary_shipment_gid)
            new_shipment_bill.put('business_type',business_type)
            new_shipment_bill.put('bill_calendar_id',bill_calendarID)
            new_shipment_bill.put(costColumn1,cost_row.cost)
            new_shipment_bill.put('type',bill_type)
            $.queryService.insert("lw_shipment_bill",new_shipment_bill)

            // 如果新 primary_shipment_gid 则insert lw_cus_bill_display,根据costColumn2判断结果put对应列
            var new_cus_bill_display = common.hashMap()
            new_cus_bill_display.put('shipment_bill_id',new_shipment_bill.shipment_bill_id)
            new_cus_bill_display.put(costColumn2,cost_row.cost)
            $.queryService.insert("lw_cus_bill_display",new_cus_bill_display)

            target_shipment_gid = cost_row.primary_shipment_gid
            target_shipment_bill_id = new_shipment_bill.shipment_bill_id
          } else {

            var target_shipment_bill = $.queryService.select("lw_shipment_bill")
              .eq('shipment_bill_id',target_shipment_bill_id)
            .find()

            var target_cus_bill_display = $.queryService.select("lw_cus_bill_display")
              .eq('shipment_bill_id',target_shipment_bill_id)
            .find()

            target_shipment_bill.put(costColumn1,Number(target_shipment_bill.get(costColumn1))+Number(cost_row.cost))
            if (!queryService.update("lw_shipment_bill",target_shipment_bill,costColumn1)) {
                throw '更新lw_shipment_bill失败';
            }

            target_cus_bill_display.put(costColumn2,Number(target_cus_bill_display.get(costColumn2))+Number(cost_row.cost))
            // if (cost_row.shipment_cost_seqno == '4319') {
            //   throw (target_cus_bill_display.get(costColumn2)  + '   update column  '+costColumn2+'   cost =  ' +cost_row.cost)
            // }
            if (!queryService.update("lw_cus_bill_display",target_cus_bill_display,costColumn2)) {
                throw '更新lw_cus_bill_display失败';
            }

          }


          //更新shipement_cost, bill类型则更新shipment_bill_id，bill_calendar_id； 预提不处理
          if (bill_type == 'bill'){
            var cost_model_row =  $.queryService.select("shipment_cost")
              .eq('shipment_cost_seqno',cost_row.shipment_cost_seqno)
              .find(0,1)
            cost_model_row[0].put('shipment_bill_id',target_shipment_bill_id)
            cost_model_row[0].put('bill_calendar_id',bill_calendarID)
            if (!queryService.update("shipment_cost",cost_model_row[0],'shipment_bill_id','bill_calendar_id')) {
                throw '更新shipment_cost失败';
            }
          }
      })


      //更新账单日历状态
      calendar.put('flag','1')
      var calendarColumn
      switch (bill_type) {
        case 'bill':
          calendarColumn  = 'bill_status'
          break;
        case 'accured_expense':
          calendarColumn  = 'accured_expense_status'
          break;
            throw '未知账单类型（预提/账单），请联系管理员'
        default:
      }
      calendar.put(calendarColumn,'已生成')

      if (!queryService.update("lw_bill_calendar",calendar,calendarColumn,'flag')) {
          throw '数据不存在或已修改，请刷新后重试';
      }
}


tasks.generatebill = function ($, taskContext, args){
	var redissonClient = $.taskService.redissonClient;
  var lock = redissonClient.getLock("generatebill.lock");
  var lockOn = lock.tryLock(0, 3600, java.util.concurrent.TimeUnit.SECONDS)
  if (!lockOn) {
    _insertErrorLog($, "generatebill", "ALL", 'failed to get lock', true)
  }
	try {
    _callVpd($, "DBA.ADMIN", "DBA.ADMIN")
		var bill_calendarID = args[0]
		var userName = args[1]
    var bill_type  =args[4]
		_insertErrorLog($, "generatebill", "ALL", 'start', false)
		var txTemplate = $.newTransactionTemplate()
		txTemplate.setTimeout(300)
		txTemplate.setPropagationBehavior(Java.type("org.springframework.transaction.TransactionDefinition").PROPAGATION_REQUIRES_NEW);
		txTemplate.execute(function(){
			_generatebill($,bill_calendarID,userName,bill_type)
		})
		_insertErrorLog($, "generatebill", "ALL", 'end', false)
	}
	catch (e) {
		_insertErrorLog($, "generatebill", "ALL", common.throwable(e).toString(),false)
	}
	finally {
		lock.unlock()
		logger.debug("unlocked")
	}
}


tasks.deletebill = function ($, taskContext, args){
	var redissonClient = $.taskService.redissonClient;
  var lock = redissonClient.getLock("generatebill.lock");
  var lockOn = lock.tryLock(0, 3600, java.util.concurrent.TimeUnit.SECONDS)
  if (!lockOn) {
    _insertErrorLog($, "deletebill", "ALL", 'failed to get lock', true)
  }
	try {
    _callVpd($, "DBA.ADMIN", "DBA.ADMIN")
		var bill_calendarID = args[0]
	  var bill_type  =args[1]
		_insertErrorLog($, "deletebill", "ALL", 'start', false)
		var txTemplate = $.newTransactionTemplate()
		txTemplate.setTimeout(300)
		txTemplate.setPropagationBehavior(Java.type("org.springframework.transaction.TransactionDefinition").PROPAGATION_REQUIRES_NEW);
		txTemplate.execute(function(){
			_deletebill($,bill_calendarID,bill_type)

		})
		_insertErrorLog($, "deletebill", "ALL", 'end', false)
	}
	catch (e) {
		_insertErrorLog($, "deletebill", "ALL", common.throwable(e).toString(),false)
	}
	finally {
		lock.unlock()
		logger.debug("unlocked")
	}
}


//删除账单
function _deletebill($,bill_calendarID,bill_type){
  var queryService = $.queryService
  var calendar = _getColumns($,"lw_bill_calendar",bill_calendarID)
  var business_type  = calendar.business_type


  var shipment_bill_list = $.queryService.select("lw_shipment_bill")
     .eq('bill_calendar_id',bill_calendarID)
     .eq('type',bill_type)
     .findAll()

  if (bill_type  == 'bill'){

      var shipment_cost_list = $.queryService.select("shipment_cost")
         .eq('bill_calendar_id',bill_calendarID)
         .findAll()

      shipment_cost_list.forEach(function(shipment_cost_row){
        shipment_cost_row.put('bill_calendar_id','0')
        shipment_cost_row.put('shipment_bill_id','0')
        if (!queryService.update("shipment_cost",shipment_cost_row,'bill_calendar_id','shipment_bill_id')) {
            throw '删除账单时更新shipment_cost失败';
        }
      })

      shipment_bill_list.forEach(function(shipment_bill_row){
        var target_shipment_bill_id = shipment_bill_row.shipment_bill_id
        $.queryService.delete("lw_cus_bill_display")
          .eq("shipment_bill_id",target_shipment_bill_id)
          .execute()

        $.queryService.delete("lw_shipment_bill")
          .eq("shipment_bill_id",target_shipment_bill_id)
          .execute()
      })
    }



  if (bill_type  == 'accured_expense') {
      shipment_bill_list.forEach(function(shipment_bill_row){
          var target_shipment_bill_id = shipment_bill_row.shipment_bill_id
          // var shipment_cost_list  = $.queryService.select("shipment_cost")
          //    .eq('shipment_bill_id',target_shipment_bill_id)
          //    .findAll()
          // shipment_cost_list.forEach(function(shipment_cost_row){
          //   shipment_cost_row.put('bill_calendar_id','0')
          //   shipment_cost_row.put('shipment_bill_id','0')
          //   if (!queryService.update("shipment_cost",shipment_cost_row,'bill_calendar_id','shipment_bill_id')) {
          //       throw '删除账单时更新shipment_cost失败';
          //   }
          // })

          $.queryService.delete("lw_cus_bill_display")
            .eq("shipment_bill_id",target_shipment_bill_id)
            .execute()

          $.queryService.delete("lw_shipment_bill")
            .eq("shipment_bill_id",target_shipment_bill_id)
            .execute()
        })
    }


    if ((bill_type  != 'accured_expense') && (bill_type  != 'bill')) {
      throw '未知账单类型bill_type, 请联系管理员'
    }


    //更新账单日历状态
    var calendarColumn
    switch (bill_type) {
      case 'bill':
        calendarColumn  = 'bill_status'
        break;
      case 'accured_expense':
        calendarColumn  = 'accured_expense_status'
        break;
          throw '未知账单类型（预提/账单），请联系管理员'
      default:
    }
    calendar.put(calendarColumn,'未生成')

    if (calendar.bill_status == '未生成' && calendar.accured_expense_status == '未生成'){
      calendar.put('flag','0')
    }

    if (!queryService.update("lw_bill_calendar",calendar,calendarColumn,'flag')) {
        throw '数据不存在或已修改，请刷新后重试';
    }



}

function _approvebill($,bill_calendarID,userGid){
  var queryService = $.queryService
  var calendar = _getColumns($,"lw_bill_calendar",bill_calendarID)
  var business_type  = calendar.business_type
  var end_date = calendar.end_date
  if (calendar.bill_status != '已生成'){
    throw "实际账单为生成， 无法审核账单"
  }

  calendar.put('flag',2)
  if (!queryService.update("lw_bill_calendar",calendar,'flag')) {
      throw '数据不存在或已修改，请刷新后重试';
  }



  // 生成下一周期的开始日期
  var nextCalendar = common.hashMap()

  // var next_calendar_exist = $.queryService.select("lw_bill_calendar")
  //   .eq("start_date",end_date.plusDays(1))
  //   .eq('business_type',business_type)
  // .findAll()
  //
  // if (next_calendar_exist.size() == 0){
    nextCalendar.put("flag",0)
    nextCalendar.put("business_type",business_type)
    nextCalendar.put("domain_name",$.userDomain)
    nextCalendar.put("start_date",end_date)
    nextCalendar.put("end_date",end_date.plusDays(31))
    nextCalendar.put("year",nextCalendar.start_date.getYear())
    var dis_label = nextCalendar.year+"年 "	+common.formatDateTime(nextCalendar.start_date.plusHours(8), "MM-dd")
    +"到"+common.formatDateTime(nextCalendar.end_date.plusHours(8), "MM-dd")
    nextCalendar.put("dis_label",dis_label)
    $.queryService.insert("lw_bill_calendar",nextCalendar)
  // }



}


//生成实际账单
actions.lw_shipment_billQuery_generateActualBill = function ($, namespace, request, response) {
	var actionData = request.body
	var bill_calendarID = actionData.aux.bill_calendar;
	var end_date = actionData.aux.end_date;
  // var bill_type = 'accured_expense'
  var bill_type = 'bill'

	if (_isNullOrEmpty(bill_calendarID))throw "账期不能为空"
	if (_isNullOrEmpty(actionData.aux.end_date))throw "结束时间不能为空"
	var calendar = _getColumns($,"lw_bill_calendar",bill_calendarID)
  var business_type = calendar.business_type
	var domain = $.userDomain;
	var userName = $.userFullName;


  if ((calendar.end_date.isBefore(end_date) || calendar.end_date.isAfter(end_date))  && (calendar.flag != '0')) {
    throw '账期已使用，无法修改日期，请删除预提和账单后重试'
  }

	if (calendar.bill_status == '已生成')throw '该账期已生成账单，请删除后重试！'


  if   (!(actionData.aux.start_date.isBefore(actionData.aux.end_date)))  {
    throw '结束日期必须大于开始日期！'
  }

  if   ((actionData.aux.start_date.plusDays(35).isBefore(actionData.aux.end_date)))  {
    throw '账期跨度不得超过1个月'
  }

  if (calendar.flag == '0'){
    calendar.put("end_date",actionData.aux.end_date)
    var dis_label = calendar.year+"年 "	+common.formatDateTime(actionData.aux.start_date, "MM-dd")
    +"到"+common.formatDateTime(actionData.aux.end_date, "MM-dd")
    calendar.put("dis_label",dis_label)
    $.queryService.update("lw_bill_calendar",calendar,"end_date","dis_label")
  }

	// _generatebill($,bill_calendarID,userName,bill_type)
  // 走后台任务
	var ctx = $.newTaskContext("generatebill")
  $.task(ctx, [bill_calendarID,userName,end_date,business_type,bill_type])
	response.message = '账单提交后台生成，请稍后重新查询';
}
actions.lw_shipment_billQuery_generateActualBill.action = 'generateActualBill';
actions.lw_shipment_billQuery_generateActualBill.namespace = '*';

//生成预提账单
actions.lw_shipment_billQuery_generateAccuredBill = function ($, namespace, request, response) {
  var actionData = request.body
	var bill_calendarID = actionData.aux.bill_calendar;
	var end_date = actionData.aux.end_date;
  var bill_type = 'accured_expense'
  // var bill_type = 'bill'

	if (_isNullOrEmpty(bill_calendarID))throw "账期不能为空"
	if (_isNullOrEmpty(actionData.aux.end_date))throw "结束时间不能为空"
	var calendar = _getColumns($,"lw_bill_calendar",bill_calendarID)
  var business_type = calendar.business_type
	var domain = $.userDomain;
	var userName = $.userFullName;

  if ((calendar.end_date.isBefore(end_date) || calendar.end_date.isAfter(end_date))  && (calendar.flag != '0')) {
    throw '账期已使用，无法修改日期，请删除预提和账单后重试'
  }

	if (calendar.accured_expense_status == '已生成')throw '该账期已生成预提，请删除后重试！'


  if   (!(actionData.aux.start_date.isBefore(actionData.aux.end_date)))  {
    throw '结束日期必须大于开始日期！'
  }

  if   ((actionData.aux.start_date.plusDays(35).isBefore(actionData.aux.end_date)))  {
    throw '账期跨度不得超过1个月'
  }



  if (calendar.flag == '0'){
    calendar.put("end_date",actionData.aux.end_date)
    var dis_label = calendar.year+"年 "	+common.formatDateTime(actionData.aux.start_date, "MM-dd")
    +"到"+common.formatDateTime(actionData.aux.end_date, "MM-dd")
    calendar.put("dis_label",dis_label)
    $.queryService.update("lw_bill_calendar",calendar,"end_date","dis_label")
  }

	// _generatebill($,bill_calendarID,userName,bill_type)
  // 走后台任务
	var ctx = $.newTaskContext("generatebill")
  $.task(ctx, [bill_calendarID,userName,end_date,business_type,bill_type])
	response.message = '账单提交后台生成，请稍后重新查询';
}
actions.lw_shipment_billQuery_generateAccuredBill.action = 'generateAccuredBill';
actions.lw_shipment_billQuery_generateAccuredBill.namespace = '*';



//删除实际账单
actions.lw_shipment_billQuery_deleteActualBill = function ($, namespace, request, response) {
	var actionData = request.body
	var bill_calendar = actionData.aux.bill_calendar;
	var calendar = _getColumns($,"lw_bill_calendar",bill_calendar)
	var domain = $.userDomain;
	var userName = $.userFullName;
  var bill_type = 'bill'

	if (calendar.flag == 0){
		throw '该账期未使用！'
	}

  if (calendar.flag == 2){
    throw '实际账单已审核通过，无法删除！'
  }


  if (calendar.bill_status != '已生成'){
    throw '当前实际账期尚未生成,无需删除'
  }

  // _deletebill($,bill_calendar,bill_type)

  // 走后台任务
  var ctx = $.newTaskContext("deletebill")
  $.task(ctx, [bill_calendar,bill_type])
  response.message = '账单删除已提交后台，请稍后重新查询';
	// response.message = '账单删除完毕';
	response.code = "refresh";
}
actions.lw_shipment_billQuery_deleteActualBill.action = 'deleteActualBill';
actions.lw_shipment_billQuery_deleteActualBill.namespace = '*';


//删除预提账单
actions.lw_shipment_billQuery_deleteAccuredBill = function ($, namespace, request, response) {
	var actionData = request.body
	var bill_calendar = actionData.aux.bill_calendar;
	var calendar = _getColumns($,"lw_bill_calendar",bill_calendar)
	var domain = $.userDomain;
	var userName = $.userFullName;
  var bill_type = 'accured_expense'

	if (calendar.flag == 0){
		throw '该账期未使用！'
	}

  if (calendar.flag == 2){
    throw '实际账单已审核通过，无法删除！'
  }


  if (calendar.accured_expense_status != '已生成'){
    throw '当前实际账期尚未生成,无需删除'
  }

  // _deletebill($,bill_calendar,bill_type)

  // 走后台任务
  var ctx = $.newTaskContext("deletebill")
  $.task(ctx, [bill_calendar,bill_type])
  response.message = '账单删除已提交后台，请稍后重新查询';
	// response.message = '账单删除完毕';
	response.code = "refresh";

}
actions.lw_shipment_billQuery_deleteAccuredBill.action = 'deleteAccuredBill';
actions.lw_shipment_billQuery_deleteAccuredBill.namespace = '*';



actions.lw_shipment_billQuery_approval = function ($, namespace, request, response) {
	var actionData = request.body
	var bill_calendar = actionData.aux.bill_calendar;
	var calendar = _getColumns($,"lw_bill_calendar",bill_calendar)
	var userName = $.userFullName;

	if (calendar.flag == 0)throw '该账期未使用！'
	if (calendar.flag == 2)throw '该账期已经审核！'

	_approvebill($,bill_calendar,$.userName)

	response.message = '账单审核完毕';
	response.code = "refresh";
}
actions.lw_shipment_billQuery_approval.action = 'bill_approval';
actions.lw_shipment_billQuery_approval.namespace = '*';

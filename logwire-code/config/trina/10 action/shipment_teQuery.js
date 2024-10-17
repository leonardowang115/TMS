//判断执行类型和更新列名
var _actionType = function(actiontype){
  var status_code
  var update_column
  switch (actiontype) {
    case 'local_depart':
      update_column = 'attribute_date3'
      status_code = 'TRINA.DEPART_MANUAL'
      break;
    case 'local_arrive':
      update_column = 'attribute_date5'
      status_code = 'TRINA.ARRIVED_MANUAL'
      break;
    case 'oversea_depart':
      update_column = 'attribute_date7'
      status_code = 'TRINA.OVERSEA_DEPART_MANUAL'
      break;
    case 'oversea_arrive':
      update_column = 'attribute_date9'
      status_code = 'TRINA.OVERSEA_ARRIVED_MANUAL'
      break;
    default:
  }
  return {'update_column':update_column,'status_code':status_code}
}





//更新人工进出站考勤信息
var _manualCheckUpdate = function($,row,update_column,status_code,datetime){

    var record = $.queryService.select("shipment_teQuery")
      .eq("shipment_gid",row.shipment_gid)
      .find()
    if (_isNullOrEmpty(record)) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
    }

    //如shipment上时间为空则更新时间
    if  (_isNullOrEmpty(record.get(update_column))) {
      record.put(update_column,datetime)
      if (!($.queryService.update("shipment_teQuery",record,update_column))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }
    }

    //插入运输事件
    var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
    var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    var transaction_no = nextvalList.get(0).get("nextval")
    var ie_data = common.hashMap()
    ie_data.put("i_transaction_no", transaction_no)
    ie_data.put("domain_name", 'TRINA')
    ie_data.put("shipment_gid",row.shipment_gid )
    ie_data.put("status_code_gid", status_code)
    ie_data.put("eventdate", datetime)
    ie_data.put("insert_user", $.userFullName)
    ie_data.put("insert_date", $.now())
    ie_data.put("event_received_date", $.now())
    $.queryService.insert("ie_shipmentstatus",ie_data)

    if   (!(_createProcessControlRequest($,transaction_no)))  {
      throw ('Failed to insert ProcessControlRequest')
    }

    //处理关联shipment时间的同步,仅更新时间， 不插入ie_shipmentstatus
    if (row.attribute_number4 == '3'){
      var shipment_refnum = $.queryService.select("shipment_refnum")
        .eq("shipment_gid",row.shipment_gid)
        .eq("shipment_refnum_qual_gid",'TRINA.BS_NO_VES')
        .find()

        if (!(_isNullOrEmpty(shipment_refnum.shipment_refnum_value))) {
          var record_ref = $.queryService.select("shipment")
            .eq("shipment_gid",shipment_refnum.shipment_refnum_value)
            .find()

          if (!(_isNullOrEmpty(record_ref))){
            if  (_isNullOrEmpty(record_ref.get(update_column))) {
              record_ref.put(update_column,datetime)
              if (!($.queryService.update("shipment",record_ref,update_column))) {
                  throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
              }
            }
          }
        }
    }




}


actions.local_depart = function($, namespace, request, response) {

    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var datetime = actionData.aux.datetime
    var queryService = $.queryService
    var actiontype = _actionType('local_depart')
    var selectedForm = request.body.selectedForm
    if (selectedForm) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.select_all_not_allowed"))
    }
    //基础校验
    if (_isNullOrEmpty(datetime)){
      datetime = $.now()
    } else if (datetime > $.now()) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.te_date_verify"))
    }

    if (_isNullOrEmpty(rows)){
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.no_records_verify"))
    }

    rows.forEach(function(row){
      _manualCheckUpdate($,row,actiontype.update_column,actiontype.status_code,datetime)
    })

  var responseMessage = ($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
  response.message = responseMessage

}
actions.local_depart.namespace = 'shipment_teQuery'
actions.local_depart.action = 'local_depart'




actions.local_arrive = function($, namespace, request, response) {

  var queryName = namespace;
  var actionData = request.body
  var query = $.query(queryName);
  var rows = actionData.selectedRows
  var datetime = actionData.aux.datetime
  var queryService = $.queryService
  var actiontype = _actionType('local_arrive')
  var selectedForm = request.body.selectedForm
  if (selectedForm) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.select_all_not_allowed"))
  }

  //基础校验
  if (_isNullOrEmpty(datetime)){
    datetime = $.now()
  } else if (datetime > $.now()) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.te_date_verify"))
  }

  if (_isNullOrEmpty(rows)){
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.no_records_verify"))
  }

  rows.forEach(function(row){
    _manualCheckUpdate($,row,actiontype.update_column,actiontype.status_code,datetime)
  })

var responseMessage = ($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
response.message = responseMessage

}
actions.local_arrive.namespace = 'shipment_teQuery'
actions.local_arrive.action = 'local_arrive'




actions.oversea_depart = function($, namespace, request, response) {
  var queryName = namespace;
  var actionData = request.body
  var query = $.query(queryName);
  var rows = actionData.selectedRows
  var datetime = actionData.aux.datetime
  var queryService = $.queryService
  var actiontype = _actionType('oversea_depart')
  var selectedForm = request.body.selectedForm
  if (selectedForm) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.select_all_not_allowed"))
  }

  //基础校验
  if (_isNullOrEmpty(datetime)){
    datetime = $.now()
  } else if (datetime > $.now()) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.te_date_verify"))
  }

  if (_isNullOrEmpty(rows)){
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.no_records_verify"))
  }

  rows.forEach(function(row){
    _manualCheckUpdate($,row,actiontype.update_column,actiontype.status_code,datetime)
  })

var responseMessage = ($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
response.message = responseMessage

}
actions.oversea_depart.namespace = 'shipment_teQuery'
actions.oversea_depart.action = 'oversea_depart'





actions.oversea_arrive = function($, namespace, request, response) {

  var queryName = namespace;
  var actionData = request.body
  var query = $.query(queryName);
  var rows = actionData.selectedRows
  var datetime = actionData.aux.datetime
  var queryService = $.queryService
  var actiontype = _actionType('oversea_arrive')
  var selectedForm = request.body.selectedForm
  if (selectedForm) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.select_all_not_allowed"))
  }

  //基础校验
  if (_isNullOrEmpty(datetime)){
    datetime = $.now()
  } else if (datetime > $.now()) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.te_date_verify"))
  }

  if (_isNullOrEmpty(rows)){
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.no_records_verify"))
  }

  rows.forEach(function(row){
    _manualCheckUpdate($,row,actiontype.update_column,actiontype.status_code,datetime)
  })

var responseMessage = ($.getProject().getMessageSourceAccessor().getMessage("response.trackingEvent"))
response.message = responseMessage

}
actions.oversea_arrive.namespace = 'shipment_teQuery'
actions.oversea_arrive.action = 'oversea_arrive'

actions.shipment_te_event_input = function( $, namespace, request, response){
  logger.debug("=======shipment_te_event_input=======");
	var actionData = request.body
	var queryService = $.queryService
	var rows = actionData.selectedRows
  var msg = common.arrayList()
  var wrong_delivery = common.arrayList();
  // logger.debug("=======rows=======" + rows);
  if (_isNullOrEmpty(rows)) {
    throw '系统未读取到数据，请将导入的文件和系统提供的模板保持一致，删除无用的行或列';
  }
  // 2023-03-22 gaoyang 增加逻辑，记录所有更新了eta（attribute_date8）的单子
  var shipment_gid_list = common.arrayList();

  for (var i = 0; i < rows.length; i++) {
    var header = rows[i].header;
    // logger.debug("=======header=======" + header);
    //1、提单号校验
    if (header.attribute1 == null || header.attribute1 == "" || header.attribute1 == undefined) {
      // throw "第" + (header._row_num+1) + "行的提单号不允许为空！"
      msg.add("第" + (header._row_num+1) + "行的提单号不允许为空！");
      continue;
    }
    var shipments = $.queryService.select("shipment").eq("attribute1",header.attribute1).findAll();
    if (shipments.size() <= 0) {
      shipments = $.queryService.select("shipment").eq("attribute12",header.attribute1).findAll();
      if(shipments.size() <= 0){
        // throw "第" + (header._row_num+1) + "行的提单号：【"+header.attribute1+"】填写错误"
        msg.add("第" + (header._row_num+1) + "行的提单号：【"+header.attribute1+"】填写错误");
        wrong_delivery.add(header.attribute1);
        common.te_event_wrong_info_insert($,header.attribute1,"查无此号");
        continue;
      }
    }
    var update_shipment = common.hashMap();
    var check_date8 = false; //用于检查是否更新了eta（attribute_date8）
    for(var key in header){
      if (header[key] != null && header[key] != '' && header[key] != undefined && key != '_row_data' && key != 'attribute1' && key != '_row_num') {
        // 2023-03-22 gaoyang 增加逻辑，记录所有更新了eta（attribute_date8）的单子
        if (key == 'attribute_date8' || key == 'ATTRIBUTE_DATE8') {
          // 更新了eta时间，则记录
          check_date8 = true;
        }

        update_shipment.put(key,header[key]);
        // for (var j = 0; j < shipments.length; j++) {
        //   shipments[j].put(key,header[key]);
        // }
      }
    }
    // logger.debug("=======shipments=======" + shipments);
    for (var k = 0; k < shipments.length; k++) {
      if (check_date8) {
        shipments[k].put("attribute_date8_ori",shipments[k].attribute_date8);
      }
      shipments[k].putAll(update_shipment);
      shipments[k].put("hw_last_event_update",$.now())
      $.queryService.update("shipment",shipments[k])
    }
    if (check_date8) {
      shipment_gid_list.add(shipments[0].shipment_gid)
    }

    // //2、更新新增对应事件及更新对应时间
    // //2.1、ie_shipmentstatus有model_insert_before事件用于更新shipment对应事件，则只需要新增事件即可
    // var ie_data = common.hashMap()
    // ie_data.put("domain_name", 'TRINA')
    // ie_data.put("insert_user", $.userFullName)
    // ie_data.put("insert_date", $.now())
    // ie_data.put("event_received_date", $.now())
    // for(var key in header){
    //   if (header[key] != null && header[key] != '' && header[key] != undefined && key != '_row_data' && key != 'attribute1' && key != '_row_num') {
    //     ie_data.put("eventdate", header[key])
    //     var uf2=key;
    //     var choice = $.queryService.select("choice").eq("category","事件上报类型").eq("uf2",uf2).findAll();
    //     // logger.debug("=======choice=======" + choice);
    //     if (choice.size() <= 0) {
    //       // throw '导入出错，枚举字典中未发现自定义2为：【' + key + '】的数据'
    //       msg.add('导入出错，枚举字典中未发现自定义2为：【' + key + '】的数据，请联系管理员处理');
    //       continue;
    //     }else if (choice.size() > 1) {
    //       // throw '导入出错，枚举字典中发现了重复的自定义2为：【' + key + '】的数据'
    //       msg.add('导入出错，枚举字典中发现了重复的自定义2为：【' + key + '】的数据，请联系管理员处理');
    //       continue;
    //     }
    //     ie_data.put("status_code_gid", choice[0].value);
    //     for (var j = 0; j < shipments.length; j++) {
    //       var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
    //       var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    //       var transaction_no = nextvalList.get(0).get("nextval")
    //       ie_data.put("i_transaction_no", transaction_no)
    //       ie_data.put("shipment_gid", shipments[j].shipment_gid)
    //       $.queryService.insert("ie_shipmentstatus",ie_data)
    //     }
    //   }
    // }
  }

  // 2023-03-22 gaoyang 增加逻辑，记录所有更新了eta（attribute_date8）的单子
  if (shipment_gid_list.size() > 0) {
    common.overseaEtaChangeEmailSend($,null,null,shipment_gid_list);
  }

  var msgs = org.apache.commons.lang.StringUtils.join(msg.toArray(), ",")
  if (wrong_delivery.length <= 0) {
    response.code = 'none';
    response.message = "导入成功！"
  }else {
    response.messageType = "error"
    logger.debug('本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs);
    response.message = '本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs
  }
}
actions.shipment_te_event_input.action = 'shipment_te_event_input'
actions.shipment_te_event_input.namespace = 'shipment_teQuery'

//订单确认导入错误信息存储方法
common.te_event_wrong_info_insert = function($,attribute1,wrong_information) {
  logger.debug("=======te_event_wrong_info_insert=======");
  logger.debug("=======attribute1=======" + attribute1);
  logger.debug("=======wrong_information=======" + wrong_information);
	if(attribute1){
    $.queryService.delete("te_event_wrong_info").eq("attribute1",attribute1).execute();
    var te_event_wrong_info = $.queryService.select("te_event_wrong_info").eq("attribute1",attribute1).findAll();
	  if(te_event_wrong_info.size()==0){
  		var map = common.hashMap();
  		map.put("attribute1",attribute1);
  		map.put("wrong_information",wrong_information);
  		$.queryService.insert("te_event_wrong_info",map);
	  }else {
	    $.queryService.createUpdate("te_event_wrong_info").set("wrong_information",wrong_information).eq("attribute1",attribute1).update();
	  }
	}
}

//insert save前获取i_transaction_no
eventHandlers.ie_shipmentstatusQueryInsertBefore = function ($, event) {
  var header = event.data.data.header;

  // logger.debug(header.eventdate)
  // logger.debug(header.eventdate == null)
  // logger.debug(typeof (header.eventdate))
  var ie_list=$.queryService.select("ie_shipmentstatus").eq('attribute13',header.attribute13).findAll("attribute_number1")
  var count=0
  if (ie_list.length){
      ie_list.forEach(function (ie) {
            count+=parseInt(ie.attribute_number1)
      })
  }
  count+=parseInt(header.attribute_number1)
  $.queryService.createUpdate("lw_pod").eq("pod_no", header.attribute13)
        .set("sign_qty", count).update()
  if (_isNullOrEmpty(header.status_code_gid)) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.status_code_verify"))
  }


  if (_isNullOrEmpty(header.eventdate)) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.eventdate_verify"))
  }

  if (header.status_code_gid == 'TRINA.POD_MANUAL'){
    if (_isNullOrEmpty(header.attribute12)) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.image_verify"))
    }
  }


  var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
  var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
  var transaction_no = nextvalList.get(0).get("nextval")

  header.put("i_transaction_no",transaction_no)
}


// 汇总ie_shipmentstatus到  lw_pod
eventHandlers.ie_shipmentstatusQueryInsertAfter = function ($, event) {
  var header = event.data.data.header
  var status_code = header.status_code_gid

//处理 POD的数量、图片汇总到LW_POD
  if (status_code == 'TRINA.POD_APP'  ||  status_code == 'TRINA.POD_MANUAL'  ) {
    //寻找所有 shipment_gid和 attribute13相同的POD上传记录
    var existingIeRows = $.queryService.select("ie_shipmentstatus")
    // .eq('shipment_gid',header.shipment_gid)
    .eq('attribute13',header.attribute13)
    // .eq('Domain_Name',"TRINA")
    .and('ie_shipmentstatus.status_code_gid=? OR ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
    .findAll()
    logger.debug("*************** existingIeRows *******************"+existingIeRows)
    var image_group = ""
    var pod_count = 0
    var pod_status= "false"
    // var rowNum = 0
    // var rowCount = existingIeRows.size()

    existingIeRows.forEach(function(existingIeRow){
      //图片链接合并，POD数量合计，状态更新
      if (!_isNullOrEmpty(existingIeRow.get("attribute12"))) {
        image_group += existingIeRow.get("attribute12") + "|"
        pod_count ++
        pod_status = "1"
        logger.debug("*************** existingIeRows plus one *******************")

      }
    })
    if(image_group) image_group = image_group.substring(0,image_group.length-1)

    //更新到 lw_pod  图片 、POD数量合计、状态

    // var lw_pod= $.queryService.select("lw_podQuery")
    var lw_pod= $.queryService.select("lw_pod")
      .eq("pod_no",header.attribute13)
      .find()

      lw_pod.put("pod_count",pod_count)
      lw_pod.put("pod_status",pod_status)
      lw_pod.put("image_group",image_group)
      if (image_group) {
        lw_pod.put("erp_status","未提交")
      }
      // if (!$.queryService.update("lw_podQuery",lw_pod,"pod_count","pod_status","image_group")) {
      if (!$.queryService.update("lw_pod",lw_pod,"pod_count","pod_status","image_group","erp_status")) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
      }
    // 2021-05-14 gaoyang POD上传校验运单签收时间customer_sign_time
    var shipments = $.queryService.select("shipment").eq("shipment_gid",lw_pod.shipment_gid).findAll();
    if (shipments.size() > 0) {
      if (shipments[0].customer_sign_time) {
        var customer_sign_time = new Date(shipments[0].customer_sign_time).getTime();
        var eventtime = new Date(header.eventdate).getTime();
        if (eventtime > customer_sign_time) {
          shipments[0].customer_sign_time = header.eventdate;
          $.queryService.update("shipment",shipments[0],"customer_sign_time");
        }
      }else {
        shipments[0].customer_sign_time = header.eventdate;
        $.queryService.update("shipment",shipments[0],"customer_sign_time");
      }
    }
	//0507 更新欧洲shipment user_defined2_icon_gid
	var sm_s=$.queryService.select("shipment")
	.eq("attribute1",header.attribute13)
	.eq("attribute20","EU")
	.eq("user_defined1_icon_gid","TRINA.BS_CONFIRMED")
	.findAll()
	sm_s.forEach(function (sm_defind2){
		var sm_gid=$.queryService.select("shipment")
		.eq("shipment_gid",sm_defind2.get("shipment_gid"))
		.find()
		sm_gid.put("user_defined2_icon_gid","TRINA.BS_PODUPLOADED")
		if(!$.queryService.update("shipment",sm_gid,"user_defined2_icon_gid")){
			throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
		}
	})


  }
}





  eventHandlers.ie_shipmentstatusModelDeleteAfter = function ($, event) {

    var header = event.data.data;
    // logger.debug("*************** print event *******************"+ event)
    // logger.debug("*************** print event.data.data *******************"+ event.data.data)
    // logger.debug("*************** print event.data.header *******************"+ event.data.header)
    // logger.debug("*************** print header *******************"+ header)

    //寻找所有 shipment_gid和 attribute13相同的POD上传记录
    var existingIeRows = $.queryService.select("ie_shipmentstatus")
    // .eq('shipment_gid',header.shipment_gid)
    .eq('attribute13',header.attribute13)
    // .eq('Domain_Name',"TRINA")
    .and('ie_shipmentstatus.status_code_gid=? OR ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
    .findAll()
    logger.debug("*************** existingIeRows *******************"+existingIeRows)
    var image_group = ""
    var pod_count = 0
    var pod_status= "0"
    // var rowNum = 0
    // var rowCount = existingIeRows.size()

    existingIeRows.forEach(function(existingIeRow){
      //图片链接合并，POD数量合计，状态更新
      if (!_isNullOrEmpty(existingIeRow.get("attribute12"))) {
        image_group += existingIeRow.get("attribute12") + "|"
        pod_count ++
        pod_status = "1"
        logger.debug("*************** existingIeRows plus one *******************")
      }
    })
    if(image_group) image_group = image_group.substring(0,image_group.length-1)


     //更新到 lw_pod  图片 、POD数量合计、状态
     // var lw_pod= $.queryService.select("lw_podQuery")
   var lw_pod= $.queryService.select("lw_pod")
      .eq("pod_no",header.attribute13)
      .find()

      lw_pod.put("pod_count",pod_count)
      lw_pod.put("pod_status",pod_status)
      lw_pod.put("image_group",image_group)
      // if (!$.queryService.update("lw_podQuery",lw_pod,"pod_count","pod_status","image_group")) {
      if (!$.queryService.update("lw_pod",lw_pod,"pod_count","pod_status","image_group")) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
      }
	//0507 更新欧洲shipment user_defined2_icon_gid
	if (pod_count==0 ){
		var sm_s=$.queryService.select("shipment")
		.eq("attribute1",header.attribute13)
		.eq("attribute20","EU")
		.eq("user_defined1_icon_gid","TRINA.BS_CONFIRMED")
		.findAll()
		sm_s.forEach(function (sm_defind2){
			var sm_gid=$.queryService.select("shipment")
			.eq("shipment_gid",sm_defind2.get("shipment_gid"))
			.find()
			sm_gid.put("user_defined2_icon_gid","TRINA.BS_ARRIVAL")
			if(!$.queryService.update("shipment",sm_gid,"user_defined2_icon_gid")){
				throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
			}
		})

	}

}

eventHandlers.ie_shipmentstatusModelInsertBefore = function ($, event) {
  // logger.debug("=======ie_shipmentstatusModelInsertBefore=======");
  var data = event.data.data;
  var status_code_gid = data.status_code_gid;
  //shipment十二个事件更新对应时间
  var choice = $.queryService.select("choice").eq("category","事件上报类型").eq("value",status_code_gid).findAll();
  if (choice.size()>0) {
    var shipment_gid = data.shipment_gid;
    if (shipment_gid == '' || shipment_gid == null || shipment_gid == undefined ) {
      throw '未获取到运单号'
    }
    // logger.debug("=======status_code_gid=======" + status_code_gid);
    if (status_code_gid == "TRINA.SHIP_CY_EXP_DATE_UPDATE") { //截港时间更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("cy_exp_date",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE2_UPDATE") { //计划提货更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date2",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE4_UPDATE") { //计划进港更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date4",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE5_UPDATE") { //实际进港时间更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date5",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE6_UPDATE") { //驳船计划出港更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date6",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE7_UPDATE") { //驳船实际出港更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date7",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_DATE8_UPDATE") { //母船计划抵港更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("attribute_date8",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_F_ATA_UPDATE") { //驳船实际到达更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("f_ata",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_F_ETA_UPDATE") { //驳船预计到达更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("f_eta",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_M_ATA_UPDATE") { //母船实际抵港更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("m_ata",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_M_ATD_UPDATE") { //母船实际出发更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("m_atd",data.eventdate).update();
    }else if (status_code_gid == "TRINA.SHIP_M_ETD_UPDATE") { //母船预计出发更新
      $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("m_etd",data.eventdate).update();
    }
  }
}

//回单管理删除pod之前事件
eventHandlers.ie_shipmentstatusDeleteAfter = function ($, event) {
  var header = event.data.data.header;

  var ie_list=$.queryService.select("ie_shipmentstatus").eq('attribute13',header.attribute13).findAll("attribute_number1")
  var count=0
  if (ie_list.length){
    ie_list.forEach(function (ie) {
      count+=parseInt(ie.attribute_number1)
    })
  }
  $.queryService.createUpdate("lw_pod").eq("pod_no", header.attribute13)
      .set("sign_qty", count).update()
}


actions.batchSaveIeShipmentstatus = function($, namespace, request, response) {


  // 如果为运单事件，且 非POD相关， 且 运单为 水运国际段，则自动新增所有  相同提单 的运单事件
    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var row = rows[0]
    var status_code=row.status_code_gid
    var email_alert

    if (_isNullOrEmpty($.queryService.select("bs_status_code_profile_d")
           .eq("bs_status_code_profile_gid",'TRINA.EXCEPTION_EVENT')
           .eq("bs_status_code_gid",row.status_code_gid)
           .find()))  {
             email_alert = 0
           } else {
             email_alert = 1
           }


     // var message = $.getProject().getMessageSourceAccessor().getMessage("query.shipment.pol"  );

    if (_isNullOrEmpty(row.status_code_gid)) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.status_code_verify"))
    }


    if (_isNullOrEmpty(row.eventdate)) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.eventdate_verify"))
    }

    if (row.status_code_gid == 'TRINA.POD_MANUAL'){
      if (_isNullOrEmpty(row.attribute12)) {
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.image_verify"))
      }
    }



    var ie_data = common.hashMap()
    ie_data.put("domain_name", 'TRINA')
    ie_data.put("status_code_gid", status_code)
    ie_data.put("description", row.description)
    ie_data.put("eventdate", $.now())
    ie_data.put("insert_user", $.userFullName)
    ie_data.put("insert_date", $.now())
    ie_data.put("event_received_date", $.now())
    ie_data.put("attribute6", row.attribute6)
    ie_data.put("attribute12", row.attribute12)


    // var _createProcessControlRequest = function(i_transaction_no){
    //
    //   var nextvalSql = "select PROCESS_CONTROL_REQUEST_SEQ.nextval nextval from dual"
    //   var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    //   var process_control_request_id = nextvalList.get(0).get("nextval")
    //   var topic_parameters = '-agentEvent TRINA.BS_EVENT_CREATED -user TRINA.ADMIN -trackingEvent ' + i_transaction_no
    //
    //
    //
    //
    //   // var processTimeSql = "select (vpd.gmt_sysdate + 1 /24 /60 )  processTime from dual"
    //   // var processTimeList = $.getQueryService().getJdbcTemplate().queryForList(processTimeSql)
    //   // var next_process_time = processTimeList.get(0).get("processTime")
    //     var next_process_time = $.now()
    //     next_process_time = next_process_time.plusHours(-8)
    //     next_process_time = next_process_time.plusSeconds(30)
    //
    //   var processControlRequetData =  common.hashMap()
    //   processControlRequetData.put("process_control_request_id",process_control_request_id)
    //   processControlRequetData.put("topic_class_name",'glog.server.workflow.lifetime.tracking.CustomTrackingEventEvent')
    //   processControlRequetData.put("topic_parameters",topic_parameters)
    //   processControlRequetData.put("next_process_time",next_process_time)
    //   processControlRequetData.put("app_server_gid",'DEFAULT')
    //   processControlRequetData.put("is_transient",'N')
    //   processControlRequetData.put("domain_name",'TRINA')
    //   // processControlRequetData.put("insert_user",$.userFullName)
    //   processControlRequetData.put("insert_user",'DBA.ADMIN')
    //   processControlRequetData.put("insert_date",$.now())
    //   processControlRequetData.put("time_window_gid",'')
    //   processControlRequetData.put("num_of_cycles",'')
    //   processControlRequetData.put("cycle_duration",'')
    //   processControlRequetData.put("cycle_duration_base",'')
    //   processControlRequetData.put("cycle_duration_gid",'')
    //
    //
    //   $.queryService.insert("process_control_request",processControlRequetData)
    //    return true
    // }


      var currentShipment = $.queryService.select("shipment")
       .eq("shipment_gid",row.shipment_gid)
       .find()


       if (status_code != 'TRINA.POD_APP'  &&  status_code != 'TRINA.POD_MANUAL' && currentShipment.attribute_number4 == '3' && currentShipment.attribute1 !='' && !(_isNullOrEmpty(currentShipment.attribute1)) ) {
         var sameBlShipments = $.queryService.select("shipment")
           .eq("attribute1",currentShipment.attribute1)    //寻找提单attribute1相同d 水运运单
           .eq("attribute_number4",'3')
           .findAll()

      //2021-03-31 gaoyang 更新时间的事件时间不取当前时间
      if (status_code == 'TRINA.SHIP_CY_EXP_DATE_UPDATE' || status_code == 'TRINA.SHIP_DATE2_UPDATE' || status_code == 'TRINA.SHIP_DATE4_UPDATE' || status_code == 'TRINA.SHIP_DATE5_UPDATE' || status_code == 'TRINA.SHIP_DATE6_UPDATE' || status_code == 'TRINA.SHIP_DATE5_UPDATE' || status_code == 'TRINA.SHIP_DATE8_UPDATE' || status_code == 'TRINA.SHIP_F_ATA_UPDATE' || status_code == 'TRINA.SHIP_F_ETA_UPDATE' || status_code == 'TRINA.SHIP_M_ATA_UPDATE' || status_code == 'TRINA.SHIP_M_ATD_UPDATE' || status_code == 'TRINA.SHIP_M_ETD_UPDATE') {
        ie_data.put("eventdate", row.eventdate)
      }

           sameBlShipments.forEach(function(eachshipment){
            var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
            var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
            var transaction_no = nextvalList.get(0).get("nextval")
            ie_data.put("i_transaction_no", transaction_no)
            ie_data.put("shipment_gid", eachshipment.shipment_gid)
            $.queryService.insert("ie_shipmentstatus",ie_data)

            if (email_alert == 1) {
              if (_createProcessControlRequest($,transaction_no)) {
                email_alert =  0
              }
            }

            })
       } else {
         var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
         var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
         var transaction_no = nextvalList.get(0).get("nextval")
         ie_data.put("i_transaction_no", transaction_no)
         ie_data.put("shipment_gid", row.shipment_gid)
         $.queryService.insert("ie_shipmentstatus",ie_data)


         if (email_alert == 1) {
           if (_createProcessControlRequest($,transaction_no)) {
             email_alert =  0
           }
         }

       }

  var responseMessage = ($.getProject().getMessageSourceAccessor().getMessage("response.save"))
  response.message = responseMessage

}
actions.batchSaveIeShipmentstatus.namespace = 'ie_shipmentstatusQuery'
actions.batchSaveIeShipmentstatus.action = 'batchSaveIeShipmentstatus'

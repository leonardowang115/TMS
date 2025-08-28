function logmsg(msg) {
    common.getLogger("**********tm_ie_shipment_event.js**********").info(msg);
}
/*lw_pod回单签收数据新增之前*/
eventHandlers.tm_ie_shipmentstatusQueryInsertBefore = function ($, event) {
    var header = event.data.data.header;
    if(common.isNullOrEmpty(header)){//小程序兼用
         header = event.data.data;
    }
    logmsg("进入回单签收数据之前的方法了--")
    var ie_list=$.queryService.select("tm_ie_shipmentstatus").eq('pod_no',header.pod_no).findAll("sign_qty","image_address","sign_status")
    var count=0
    var image_count=0
    var abnormal=0;
    if (ie_list.length){
        ie_list.forEach(function (ie) {
            count+=parseInt(ie.sign_qty)
            var image_number = ie.image_address.split("|").length
            image_count+=image_number
            //多次签收，判断是否有异常
            if(ie.sign_status=="异常签收"){
                abnormal+=1;
            }
        })

    }

    count+=parseInt(header.sign_qty)
    //更新到头上的签收数量; hss 签收状态必须显示
    var update= $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no) .set("sign_qty", count)
    if(abnormal==0){
        update.set("sign_status", header.sign_status);
    }
    update.update();
    if (common.isNullOrEmpty(header.status_code_gid)) {
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.status_code_verify"))
    }
    if(common.isNullOrEmpty(header.sign_status)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.sign_sttaus_verify")
    }
    if(common.isNullOrEmpty(header.remark) && header.sign_status=='异常签收'){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.remark_verify")
    }
   /* if(header.sign_status=='异常签收'){
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
            .set("sign_status", header.sign_status).update()
    }*/

    if (common.isNullOrEmpty(header.sign_time)) {
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.eventdate_verify"))
    }

    if (header.status_code_gid == 'TRINA.POD_MANUAL'){
        if (common.isNullOrEmpty(header.image_address)) {
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.image_verify"))
        }
    }
    //给上传的文件改名
    var file=header.image_address
    var split_files = file.split("|");
    var file_name=""
    var head_item=$.queryService.select("tm_order_pod_query").eq("id", header.pod_no).findAll("pod_no","sp__bl_no")[0]
    var pre_name=head_item.pod_no+"_"+head_item.sp__bl_no
    if(split_files.length>1){
        for (var i = 0; i < split_files.length; i++) {
            var name_code_list=split_files[i].split("=")
            //校验文件不能带=号
            if (name_code_list.length > 2) {
              throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
            }
            var checkFileNamePoint = split_files[i].split(".")
            if (checkFileNamePoint.length > 3) {
              throw '文件名除后缀外禁止使用[.]符号'
            }
            file_name+=pre_name+"_"+(parseInt(image_count)+(i+1))+"."+name_code_list[0].split(".")[1]+"="+name_code_list[1]+"|"
            $.queryService.createUpdate("document").eq("code",name_code_list[1]).set("filename",pre_name+"_"+(parseInt(image_count)+(i+1))+"."+name_code_list[0].split(".")[1]).update()
        }
        file_name=file_name.substring(0,file_name.lastIndexOf("|"))
        logmsg("===多file_name为"+file_name)
    }else{
        var name_code_list=file.split("=")
        //校验文件不能带=号
        if (name_code_list.length > 2) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
        }
        var checkFileNamePoint = file.split(".")
        if (checkFileNamePoint.length > 3) {
          throw '文件名除后缀外禁止使用[.]符号'
        }
        file_name=pre_name+"_"+(parseInt(image_count)+split_files.length)+"."+name_code_list[0].split(".")[1]+"="+name_code_list[1]
        $.queryService.createUpdate("document").eq("code",name_code_list[1]).set("filename",pre_name+"_"+(parseInt(image_count)+split_files.length)+"."+name_code_list[0].split(".")[1]).update()
        logmsg("===file_name为"+file_name)
    }
    header.image_address=file_name
}

// 汇总ie_shipmentstatus到lw_pod
eventHandlers.tm_ie_shipmentstatusQueryInsertAfter = function ($, event) {
    var header = event.data.data.header
     if(common.isNullOrEmpty(header)){//小程序兼用
         header = event.data.data;
    }
    var status_code = header.status_code_gid

    //处理 POD的数量、图片汇总到LW_POD
    if (status_code == 'TRINA.POD_APP'  ||  status_code == 'TRINA.POD_MANUAL'  ) {
        //寻找所有 shipment_gid和 attribute13相同的POD上传记录
        var existingIeRows = $.queryService.select("tm_ie_shipmentstatus")
            .eq('pod_no',header.pod_no)
            .and('tm_ie_shipmentstatus.status_code_gid=? OR tm_ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
            .findAll()
        logger.debug("*************** existingIeRows *******************"+existingIeRows)
        var image_group = ""
        var pod_count = 0
        var pod_status= "false"
        var remark=""
        existingIeRows.forEach(function(existingIeRow){
            //图片链接合并，POD数量合计，状态更新
            if (!common.isNullOrEmpty((existingIeRow.get("image_address")))) {
                image_group += existingIeRow.get("image_address") + "|"
                pod_count ++
                pod_status = "uploaded"
            }
            if(existingIeRow.is_driver=='1'){
                pod_status = "ser_audit"
            }
            if(existingIeRow.sign_status=='异常签收'){
                remark+=existingIeRow.remark+";"
            }
        })
        if(image_group) image_group = image_group.substring(0,image_group.length-1)

        //更新到 lw_pod  图片 、POD数量合计、状态

        var lw_pod= $.queryService.select("tm_lw_pod")
            .eq("id",header.pod_no)
            .find()

        lw_pod.put("pod_count",pod_count)
        lw_pod.put("pod_status",pod_status)
        lw_pod.put("image_group",image_group)
        if (image_group) {
            //lw_pod.put("erp_status","未提交")
            $.queryService.createUpdate("tm_lw_pod")
                .eq("id",header.pod_no)
                .set("pod_count",pod_count)
                .set("pod_status",pod_status)
                .set("image_group",image_group)
                .set("erp_status","未提交")
                .set("remark",remark)
                .set("confirm_status",null)
                .update();
        }else{
            $.queryService.createUpdate("tm_lw_pod")
                .eq("id",header.pod_no)
                .set("pod_count",pod_count)
                .set("pod_status",pod_status)
                .set("image_group",image_group)
                .set("remark",remark)
                .set("confirm_status",null)
                .update();
        }
        /*if (!$.queryService.update("lw_pod",lw_pod,"pod_count","pod_status","image_group","erp_status")) {
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
        }*/

        // POD上传校验运单签收时间customer_sign_time
        var shipments = $.queryService.select("tm_shipment").eq("shipment_no",lw_pod.shipment_no).findAll();
        if (shipments.size() > 0) {
          //250604 gaoyang 更新运单的出库总功率+出库总数量
          // var selectSignQtyAndPowerSql = "select bs.shipment_no, nvl(sum(ie.sign_qty), 0) as sign_qty, NVL(bs.single_power, (SELECT MAX(LINE.POWER) FROM TRI_TM_SHIPMENT_LINE LINE WHERE LINE.shipment_no = BS.shipment_no)) as single_power from tri_tm_ie_shipmentstatus ie left join tri_tm_shipment bs on bs.shipment_no = ie.shipment_no where ie.shipment_no = '"+ lw_pod.shipment_no +"' group by bs.shipment_no, bs.single_power"
          var selectSignQtyAndPowerSql = "select bs2.shipment_no, bs.Bl_No, nvl(sum(ie.sign_qty), 0) as sign_qty, NVL(max(bs2.single_power), (SELECT MAX(LINE.POWER) FROM TRI_TM_SHIPMENT_LINE LINE left join tri_tm_shipment bs3 on bs3.shipment_no = line.shipment_no WHERE bs3.bl_no = BS.Bl_No)) as single_power from tri_tm_ie_shipmentstatus ie left join tri_tm_shipment bs on bs.shipment_no = ie.shipment_no left join tri_tm_shipment bs2 on bs2.bl_no = bs.bl_no and bs2.execute_bu = bs.execute_bu where ie.shipment_no = '"+ lw_pod.shipment_no +"' group by bs2.shipment_no, bs.Bl_No, bs.single_power"
          logger.info("===========selectSignQtyAndPowerSql=====================" + selectSignQtyAndPowerSql)
          var selectSignQtyAndPowerList = $.queryService.jdbcTemplate.queryForList(selectSignQtyAndPowerSql);
          if (selectSignQtyAndPowerList.length > 0) {
            shipments[0].total_sign_qty = selectSignQtyAndPowerList[0].sign_qty;
            if (common.isNullOrEmpty(selectSignQtyAndPowerList[0].sign_qty) || common.isNullOrEmpty(selectSignQtyAndPowerList[0].single_power) || selectSignQtyAndPowerList[0].sign_qty == 0 || selectSignQtyAndPowerList[0].single_power == 0) {
              shipments[0].total_sign_power = 0;
            }else {
              shipments[0].total_sign_power = selectSignQtyAndPowerList[0].sign_qty*selectSignQtyAndPowerList[0].single_power;
            }
          }
            if (shipments[0].customer_sign_time) {
                var customer_sign_time = new Date(shipments[0].customer_sign_time).getTime();
                var sign_time = new Date(header.sign_time).getTime();
                if (sign_time > customer_sign_time) {
                    logmsg("====更新了运单的签收时间")
                    shipments[0].customer_sign_time = header.sign_time;
                    shipments[0].pod_upload_time = common.now()
                    $.queryService.update("tm_shipment",shipments[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
                    var settlements = $.queryService.select("tm_settlement").eq("shipment_no",lw_pod.shipment_no).findAll();
                    if(settlements.size()>0){
                        settlements[0].customer_sign_time = header.sign_time;
                        settlements[0].pod_upload_time = common.now()
                        settlements[0].total_sign_qty = shipments[0].total_sign_qty
                        settlements[0].total_sign_power = shipments[0].total_sign_power
                        $.queryService.update("tm_settlement",settlements[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
                    }
                }
            }else {
                logmsg("====更新了运单的签收时间1")
                shipments[0].customer_sign_time = header.sign_time;
                shipments[0].pod_upload_time = common.now()
                $.queryService.update("tm_shipment",shipments[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
                var settlements = $.queryService.select("tm_settlement").eq("shipment_no",lw_pod.shipment_no).findAll();
                if(settlements.size()>0){
                    settlements[0].customer_sign_time = header.sign_time;
                    settlements[0].pod_upload_time = common.now()
                    settlements[0].total_sign_qty = shipments[0].total_sign_qty
                    settlements[0].total_sign_power = shipments[0].total_sign_power
                    $.queryService.update("tm_settlement",settlements[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
                }
            }
        }

    }
     logger.info("===========新增时调用异步ocr=====================")
    //hss 20250527调用异步任务，执行识别ocr
    var sendList=[];//定义object数组
    sendList.push(lw_pod);
    //异步识别ocr
    $.createTaskExecutor('ocrIdentifyTask').execute(sendList);
}

//回单管理删除pod之后
eventHandlers.tm_ie_shipmentstatusDeleteAfter = function ($, event) {
    var header = event.data.data.header;
    logger.debug("*************** header.pod_no *******************"+header.pod_no)

    var ie_list=$.queryService.select("tm_ie_shipmentstatus").eq('pod_no',header.pod_no).findAll("sign_qty","sign_status")
    var count=0
    var sign_status_count=0
    if (ie_list.length){
        ie_list.forEach(function (ie) {
            count+=parseInt(ie.sign_qty)
            if(ie.sign_status=='正常签收'){
                sign_status_count++
            }
        })
    }
    var existingIeRows = $.queryService.select("tm_ie_shipmentstatus")
        .eq('pod_no',header.pod_no)
        .and('tm_ie_shipmentstatus.status_code_gid=? OR tm_ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
        .findAll()
    logger.debug("*************** existingIeRows *******************"+existingIeRows)
    var image_group = ""
    var pod_count = 0
    var remark=""
    if (existingIeRows.length <= 0) {
      $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
      .set("sign_qty", count)
      .set("pod_count", pod_count)
      .set("sign_status", null)
      .set("image_group", image_group)
      .set("remark",remark)
      .set("erp_status","未提交")
      .set("pod_status","unuploaded")
      .update()
    }else {
      existingIeRows.forEach(function(existingIeRow){
        //图片链接合并，POD数量合计，状态更新
        if (!common.isNullOrEmpty((existingIeRow.get("image_address")))) {
          image_group += existingIeRow.get("image_address") + "|"
        }
        pod_count++
        if(existingIeRow.sign_status=='异常签收'){
          remark+=existingIeRow.remark+";"
        }
      })
      if(image_group) image_group = image_group.substring(0,image_group.length-1)
      if(sign_status_count==ie_list.size()){
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
        .set("sign_qty", count)
        .set("pod_count", pod_count)
        .set("sign_status", "正常签收")
        .set("image_group", image_group)
        .set("remark",remark)
        .set("erp_status","未提交")
        .update()
      }else{
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
        .set("sign_qty", count)
        .set("pod_count", pod_count)
        .set("image_group", image_group)
        .set("remark",remark)
        .set("erp_status","未提交")
        .update()
      }
    }
    logger.info("===========删除时调用异步ocr=====================")
    //hss 20250527调用异步任务，执行识别ocr
    var sendList=[];//定义object数组
    var lw_pod= $.queryService.select("tm_lw_pod").eq("id",header.pod_no) .find()
    logger.info("===========lw_pod=====================" + lw_pod)
    logger.info("===========lw_pod.shipment_no=====================" + lw_pod.shipment_no)
    sendList.push(lw_pod);
    //异步识别ocr
    $.createTaskExecutor('ocrIdentifyTask').execute(sendList);

    // POD上传校验运单签收时间customer_sign_time
    var shipments = $.queryService.select("tm_shipment").eq("shipment_no",lw_pod.shipment_no).findAll();
    if (shipments.size() > 0) {
      //250604 gaoyang 更新运单的出库总功率+出库总数量
      var selectSignQtyAndPowerSql = "select bs2.shipment_no, bs.Bl_No, nvl(sum(ie.sign_qty), 0) as sign_qty, NVL(max(bs2.single_power), (SELECT MAX(LINE.POWER) FROM TRI_TM_SHIPMENT_LINE LINE left join tri_tm_shipment bs3 on bs3.shipment_no = line.shipment_no WHERE bs3.bl_no = BS.Bl_No)) as single_power from tri_tm_ie_shipmentstatus ie left join tri_tm_shipment bs on bs.shipment_no = ie.shipment_no left join tri_tm_shipment bs2 on bs2.bl_no = bs.bl_no and bs2.execute_bu = bs.execute_bu where ie.shipment_no = '"+ lw_pod.shipment_no +"' group by bs2.shipment_no, bs.Bl_No, bs.single_power"
      logger.info("===========selectSignQtyAndPowerSql=====================" + selectSignQtyAndPowerSql)
      var selectSignQtyAndPowerList = $.queryService.jdbcTemplate.queryForList(selectSignQtyAndPowerSql);
      if (selectSignQtyAndPowerList.length > 0) {
        shipments[0].total_sign_qty = selectSignQtyAndPowerList[0].sign_qty;
        if (common.isNullOrEmpty(selectSignQtyAndPowerList[0].sign_qty) || common.isNullOrEmpty(selectSignQtyAndPowerList[0].single_power) || selectSignQtyAndPowerList[0].sign_qty == 0 || selectSignQtyAndPowerList[0].single_power == 0) {
          shipments[0].total_sign_power = 0;
        }else {
          shipments[0].total_sign_power = selectSignQtyAndPowerList[0].sign_qty*selectSignQtyAndPowerList[0].single_power;
        }
      }else {
        shipments[0].total_sign_qty = 0;
        shipments[0].total_sign_power = 0;
      }

      $.queryService.update("tm_shipment", shipments[0], "total_sign_qty", "total_sign_power");
      var settlements = $.queryService.select("tm_settlement").eq("shipment_no",lw_pod.shipment_no).findAll();
      if(settlements.size()>0){
        settlements[0].total_sign_qty = shipments[0].total_sign_qty
        settlements[0].total_sign_power = shipments[0].total_sign_power
        $.queryService.update("tm_settlement", settlements[0], "total_sign_qty", "total_sign_power");
      }
    }
}

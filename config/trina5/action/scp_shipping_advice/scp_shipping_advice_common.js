function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//自提车辆登记--打开panel
actions.scp_shipping_advice_pickup_vehicle_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("sp_pickup_vehicle").eq("shipping_advice_refer_id",row.shipping_advice_refer_id).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'sp_pickup_vehicle_data',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'sp_pickup_vehicle_data.showDialog',
        'rawEventData': 'data'
    }))
}
// 发货通知-自提车辆登记确认
actions.sp_pickup_vehicle_data_confirm = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows = aux.rows;
    var truckList =common.arrayList();
    var driverList =common.arrayList();
    $.queryService.delete("sp_pickup_vehicle").eq("shipping_advice_refer_id",rows[0].shipping_advice_refer_id).execute();
    var pickup_vehicle_data = aux.pickup_vehicle_data.rows;
    var pickup_vehicle_list = common.arrayList();
    logger.info("rows===="+common.toJson(pickup_vehicle_data))
    
    pickup_vehicle_data.forEach(function(line){
        if (common.isNullOrEmpty(line.truck_no)) {
            throw '车牌号不能为空'
        }
        if (common.isNullOrEmpty(line.carrier_name)) {
            throw '承运商不能为空'
        }
        var insert_map = common.hashMap()
        insert_map.put("carrier_id",line.carrier_id);
        insert_map.put("carrier_name",line.carrier_name);//承运商
        insert_map.put("truck_id",line.truck_id);//车辆
        insert_map.put("driver_id",line.driver_id);//司机
        insert_map.put("truck_no",line.truck_no);
        insert_map.put("driver",line.driver);
        insert_map.put("driver_tel",line.driver_tel);
        insert_map.put("early_pickup_date",line.early_pickup_date);
        insert_map.put("remark",line.remark);
        insert_map.put("shipping_advice_refer_id",rows[0].shipping_advice_refer_id)
        pickup_vehicle_list.add(insert_map)
        //基础数据不存在的车辆和司机需要新建
        //查询车辆信息是否存在
        var truckCount = $.queryService.select("md_vehicle_query").eq("code",line.truck_no).eq("party_name",line.carrier_name).count();
            if(truckCount==0){
                var truckMap = common.hashMap();
                    truckMap.put("code",line.truck_no);//车牌
                    truckMap.put("name",line.truck_no);
                    truckMap.put("party_id",line.carrier_id);
                    truckMap.put("party_name",line.carrier_name);
                    truckMap.put("cmbu","1");
                    truckMap.put("tbu","1");
                    truckMap.put("mmbu","1");
                    truckMap.put("esbu","1");
                    truckMap.put("is_active","1");
                    truckMap.put("data_source","TMS");
                    truckList.add(truckMap)
            }  
        var driverCount = $.queryService.select("md_driver_query").eq("tel",line.driver_tel).eq("party_name",line.carrier_name).count();
        if(driverCount==0){
            var driverMap = common.hashMap();
            driverMap.put("name",line.driver);//司机名称
            driverMap.put("party_id",line.carrier_id);
            driverMap.put("party_name",line.carrier_name);
            driverMap.put("tel",line.driver_tel);//车牌
            driverMap.put("cmbu","1");
            driverMap.put("tbu","1");
            driverMap.put("mmbu","1");
            driverMap.put("esbu","1");
            driverMap.put("type","driver");
            driverMap.put("is_active","1");
            driverMap.put("data_source","TMS");
            driverList.add(driverMap);
        }
    })
    if(truckList.size()>0){
        $.queryService.batchInsert('md_facility', truckList);//车辆
    }
    if(driverList.size()>0){
        $.queryService.batchInsert('md_player', driverList);//司机
    }
    // 校验勾选的数据中是否有非EXW业务的数据
    // 1、分组查询所有勾选的发货通知下的贸易条款
    var list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("inco_term","EXW").eq("shipping_advice_id",rows[0].id).findAll("id")
    if (list.size() <= 0) {
       throw $.getProject().getMessageSourceAccessor().getMessage("response.sp_pickup_vehicle_data_confirm.no_exw_data");
    }else {
        // 没问题，直接更新
        $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.sp_pickup_vehicle_data_confirm.success");
    }
    // 发送邮件
    //scpPickupVehicleEmailFunc($,rows,aux)
    //更新发送自提邮箱标记
    $.queryService.createUpdate("tm_scp_shipping_advice").eq("id", rows[0].id).set("zt_status", "1").set("is_send_email", "1").set("is_scp_update","0").update()
}
// 发货通知-自提车辆登记导入
actions.scp_exw_truck_query_import = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var error_msg = '';   
    if (common.isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_no_data");
    }
    var sd_refer_id_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        sd_refer_id_list.add(header.shipping_advice_refer_id);
        var lineLists=rows[i].line.rows //明细数据 
        //司机新增方法
        common.creat_driver_vehicle_import($, lineLists)
    }
    var head_check_list = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id",sd_refer_id_list).findAll("shipping_advice_refer_id","id");
    var true_gid_list = common.arrayList();
    var fail_xid_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var flag = false;
        for (var j = 0; j < head_check_list.length; j++) {
            if (rows[i].header.shipping_advice_refer_id == head_check_list[j].shipping_advice_refer_id) {
                flag = true;
                break;
            }
        }
        if (flag) {
            rows[i].header.id=head_check_list[j].id
            true_gid_list.add(rows[i])
        }else {
            fail_xid_list.add(rows[i].header.shipping_advice_refer_id)
        }
    }
    if (fail_xid_list.length > 0) {
        var args=[fail_xid_list]
        error_msg =$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.no_sa", args, "默认内容");
    }

    // 2、循环存在的发货通知，检查是否存在无EXW业务明细的发货通知
    var sd_id_list = common.arrayList();
    for (var i = 0; i < true_gid_list.length; i++) {
        var header = true_gid_list[i].header;
        sd_id_list.add(header.id);
    }
    if (sd_id_list.length <= 0) {
        throw error_msg;
    }
    logmsg("=====发货通知id为"+sd_id_list)
    var check_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("inco_term","EXW").in("shipping_advice_id",sd_id_list).findAll("id","inco_term")

    if (check_list.size() <= 0) {
        throw error_msg +sd_refer_id_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.no_exw_line_data");
    }else {
        if (check_list.size() >= sd_id_list.length) {
            // 只可能小于等于，不可能大于
            // 全部数据均可录入--true_gid_list操作插表
            var pickup_vehicle_list = common.arrayList();
            var msg_xid_list = common.arrayList()
            var delete_gid_list = common.arrayList();
            for (var i = 0; i < true_gid_list.length; i++) {
                var header = true_gid_list[i].header;
                var line = true_gid_list[i].line.rows;
                for (var j = 0; j < line.length; j++) {
                    var insert_map = common.hashMap();
                    insert_map.put("truck_no",line[j].truck_no);
                    insert_map.put("driver",line[j].driver);
                    insert_map.put("driver_tel",line[j].driver_tel);
                    insert_map.put("early_pickup_date",line[j].early_pickup_date);
                    insert_map.put("remark",line[j].remark);
                    insert_map.put("shipping_advice_refer_id",header.shipping_advice_refer_id)
                    if (common.isNullOrEmpty(line[j].truck_no)) {
                        //error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行车牌号不能为空;'
                        var args=[line[j]._row_num + 1]
                        error_msg = error_msg +$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.truck_no_not_empty", args, "默认内容");
                    }else {
                        pickup_vehicle_list.add(insert_map)
                        delete_gid_list.add(header.shipping_advice_refer_id);
                        msg_xid_list.add(header.shipping_advice_refer_id);
                    }
                }
            }
            if (pickup_vehicle_list.length > 0) {
                $.queryService.delete("sp_pickup_vehicle").in("shipping_advice_refer_id",delete_gid_list).execute();
                $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
                // 发送邮件
                //pickupVehicleEmailFunc($,pickup_vehicle_list)
                response.code = 'error';
                response.message = msg_xid_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_success") + error_msg;
            }else {
                throw error_msg;
            }
        }else {
            // 存在无exw明细的数据
            var true_gid_list1 = common.arrayList();
            var fail_xid_list1 = common.arrayList();
            for (var i = 0; i < true_gid_list.length; i++) {
                var flag = false;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].id == (true_gid_list[i].header.id)){
                        flag = true;
                        break;
                    }
                }
                if (flag) {
                    true_gid_list1.add(true_gid_list[i])
                }else {
                    fail_xid_list1.add(true_gid_list[i].header.shipping_advice_refer_id)
                }
            }
            if (fail_xid_list1.length > 0) {
                error_msg = error_msg + fail_xid_list1+$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.no_exw_line_data");
            }
            if (true_gid_list1.length <= 0) {
                throw error_msg;
            }
            var pickup_vehicle_list = common.arrayList();
            var delete_gid_list = common.arrayList();
            var msg_xid_list = common.arrayList();
            for (var i = 0; i < true_gid_list1.length; i++) {
                var header = true_gid_list1[i].header;
                var line = true_gid_list1[i].line.rows;
                for (var j = 0; j < line.length; j++) {
                    var insert_map = common.hashMap();
                    insert_map.put("truck_no",line[j].truck_no);
                    insert_map.put("driver",line[j].driver);
                    insert_map.put("driver_tel",line[j].driver_tel);
                    insert_map.put("early_pickup_date",line[j].early_pickup_date);
                    insert_map.put("remark",line[j].remark);
                    insert_map.put("shipping_advice_refer_id",header.shipping_advice_refer_id)
                    if (common.isNullOrEmpty(line[j].truck_no)) {
                        var args=[line[j]._row_num + 1]
                        error_msg = error_msg +$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.truck_no_not_empty", args, "默认内容");
                    }else {
                        delete_gid_list.add(header.shipping_advice_refer_id);
                        msg_xid_list.add(header.shipping_advice_refer_id);
                        pickup_vehicle_list.add(insert_map)
                    }
                }
            }
            if (pickup_vehicle_list.length > 0) {
                $.queryService.delete("sp_pickup_vehicle").in("shipping_advice_refer_id",delete_gid_list).execute();
                $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
                // 发送邮件
                //pickupVehicleEmailFunc($,pickup_vehicle_list)
                response.code = 'error';
                response.message = msg_xid_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_success") + error_msg;
            }else {
                throw error_msg;
            }
        }
        //更新发货通知发邮件标志
        $.queryService.createUpdate("tm_scp_shipping_advice").in("id", sd_id_list).set("zt_status","1").set("is_send_email","1").set("is_scp_update","0").update()
    }
}

//打开更新物流工作组
actions.open_scp_sp_work_group_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length>1){
        rows[0].log_work_group=""
        rows[0]._TX_CODE="I"
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'work_group_data',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'work_group_data.showDialog',
        'rawEventData': 'data'
    }))
}
//更新发货通知物流工作组
actions.update_scp_sp_work_group = function($,namespace, request, response) {
    var aux = request.body.aux;
    var log_work_group=aux.work_group_data.log_work_group
    if (common.isNullOrEmpty(log_work_group)){
        throw '物流工作组必填！'
    }
    var rows=aux.rows
    rows.forEach(function (row) {
        row.put("log_work_group",log_work_group)
        row.put("is_scp_update","0")
    })
    $.queryService.batchUpdate("tm_scp_shipping_advice", rows, "log_work_group","is_scp_update");
    response.code = "none";
    response.message = "更新成功";
}

// 发货通知关闭开启功能
actions.shut_scp_shipping_advice = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  var sd_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    sd_gid_list.add(rows[i].id);
  }
  $.queryService.createUpdate("tm_scp_shipping_advice").in("id",sd_gid_list).set("is_shut","1").set("is_scp_update","0").update();

  response.code = 'none';
  response.message = '操作成功';
}


//更新取消状态
actions.change_tm_scp_change_status = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var sp_gid_list=common.arrayList()
    rows.forEach(function (row) {
        sp_gid_list.add(row.shipping_advice_refer_id)
    })
    //更新勾选的发货通知的改单状态为【取消(已确认)】
    $.queryService.createUpdate("tm_scp_shipping_advice").in("shipping_advice_refer_id", sp_gid_list).set("scp_change_status","DELETED_HANDLED").update()
    //将发货通知明细及后续明细删除标识都更新
    //更新发货通知明细删除标识
    $.queryService.createUpdate("tm_scp_shipping_advice_line").in("shipping_advice_refer_id", sp_gid_list).set("scp_deleted","Y").update()
    //更新基础基础订单明细
    $.queryService.createUpdate("tm_order_base_line").in("shipping_advice_refer_id", sp_gid_list).set("scp_deleted","Y").update()
    //更新订单、运单明细的删除标识
    var scpspdl_gid_list=$.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_refer_id", sp_gid_list).findAll("shipping_advice_line_no")
    var scpspdl_gid_list1=common.arrayList()
    if (scpspdl_gid_list.length){
        scpspdl_gid_list.forEach(function (scpspdl) {
            scpspdl_gid_list1.add(scpspdl.shipping_advice_line_no)
        })
        logmsg("========基础订单明细gid列表为"+common.toJson(scpspdl_gid_list1))
        $.queryService.createUpdate("tm_order_release_line").in("shipping_advice_line_no", scpspdl_gid_list1).set("scp_deleted","Y").update()
        //更新运单明细的删除标识
        $.queryService.createUpdate("tm_shipment_line").in("shipping_advice_line_no", scpspdl_gid_list1).set("scp_deleted","Y").update()

    }
    //查询涉及到的所有运单，重新推送装车计划接口
    if (scpspdl_gid_list1.length > 0) {
      var shipment_line_datas=$.queryService.select("tm_shipment_line").in("shipping_advice_line_no",scpspdl_gid_list1).findAll("shipment_id")
      var shipment_id_list=common.arrayList()
      shipment_line_datas.forEach(function (sml) {
        shipment_id_list.add(sml.shipment_id)
      })
      logmsg("======shipment_id_list"+common.toJson(shipment_id_list))
      if (shipment_id_list.length > 0) {
        var shipment=$.queryService.select("tm_shipment").in("id",shipment_id_list).in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
        logmsg("======运单信息为"+common.toJson(shipment))
        //调用装车计划接口并生成日志
        if (shipment.length){
          common.tm_resolve_loading_plan_result($,shipment)
        }
      }
    }
    response.code = "none";
    response.message = "更新成功";
}


//新增车辆和司机信息导入公共方法
common.creat_driver_vehicle_import=function ($, lineList) {
    var truckList =common.arrayList();
    var driverList =common.arrayList();
    for (var i = 0; i < lineList.length; i++) {
       var line = lineList[i];
         //查询车辆信息是否存在
        var truckCount = $.queryService.select("md_vehicle_query").eq("code",line.truck_no).eq("party_name",line.carrier_name).count();
            if(truckCount==0){
                var truckMap = common.hashMap();
                    truckMap.put("code",line.truck_no);//车牌
                    truckMap.put("name",line.truck_no);
                    truckMap.put("party_id",line.carrier_id);
                    truckMap.put("party_name",line.carrier_name);
                    truckMap.put("cmbu","1");
                    truckMap.put("tbu","1");
                    truckMap.put("mmbu","1");
                    truckMap.put("esbu","1");
                    truckMap.put("is_active","1");
                    truckMap.put("data_source","TMS");
                    truckList.add(truckMap)
            }  
       
        var driverCount = $.queryService.select("md_driver_query").eq("tel",line.driver_tel).eq("party_name",line.carrier_name).count();
        if(driverCount==0){
            var driverMap = common.hashMap();
            driverMap.put("name",line.driver_name);//司机名称
            driverMap.put("party_id",line.carrier_id);
            driverMap.put("party_name",line.carrier_name);
            driverMap.put("tel",line.driver_tel);//车牌
            driverMap.put("cmbu","1");
            driverMap.put("tbu","1");
            driverMap.put("mmbu","1");
            driverMap.put("esbu","1");
            driverMap.put("type","driver");
            driverMap.put("is_active","1");//
            driverMap.put("data_source","TMS");
            driverList.add(driverMap);
        }
       
    }
    logger.info("truckList==="+truckList.size())
   if(truckList.size()>0){
     $.queryService.batchInsert('md_facility', truckList);//车辆
    }
    if(driverList.size()>0){
        $.queryService.batchInsert('md_player', driverList);//司机
    }   
}
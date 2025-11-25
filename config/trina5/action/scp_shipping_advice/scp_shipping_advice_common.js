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
    logger.info("datas=========="+datas.size())
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        if(row.inco_term=='EXW'){
            item.put("carrier_name","自提承运商")
        }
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
    var carrierList =common.arrayList();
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
        //自提供应商自动新增
        if(rows[0].inco_term=='EXW' && common.isNullOrEmpty(line.carrier_id)){
            var carrierC = $.queryService.select("md_carrier_query").eq("name",line.carrier_name).findAll("id");
            if(carrierC.size()==0){
                var carrierMap = common.hashMap();
                    carrierMap.put("code",line.carrier_name);//车牌
                    carrierMap.put("name",line.carrier_name);
                    carrierMap.put("type","carrier");
                    carrierMap.put("cmbu","1");
                    carrierMap.put("tbu","1");
                    carrierMap.put("mmbu","1");
                    carrierMap.put("esbu","1");
                    carrierMap.put("is_active","1");
                    carrierMap.put("data_source","TMS");
                 $.queryService.insert("md_party", carrierMap);
                 line.carrier_id=carrierMap.id
            }else{
                line.carrier_id=carrierC[0].id
            }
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
  if(common.isNullOrEmpty(aux.close_reason)){
      throw '关闭原因不能为空'
  }
  for (var i = 0; i < rows.length; i++) {
    sd_gid_list.add(rows[i].id);
  }
  $.queryService.createUpdate("tm_scp_shipping_advice").in("id",sd_gid_list).set("is_shut","1").set("close_reason",aux.close_reason).set("is_scp_update","0").update();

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
    //250616 gaoyang 确认取消按钮增加调整对应基础订单的发放状态
    if (sp_gid_list.length > 0) {
      var checkObSql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,order_base_id from tri_tm_order_base_line where scp_deleted!='Y' and shipping_advice_refer_id in "+sp_gid_list.toString().replace("[","(").replace("]",")")+ " group by order_base_id"
      logmsg("======checkObSql======" + checkObSql);
      var select_obl_list = $.queryService.jdbcTemplate.queryForList(checkObSql);
      logmsg("======select_obl_list======" + select_obl_list);
      for (var iii = 0; iii < select_obl_list.length; iii++) {
        if (select_obl_list[iii].unreleased_sum == 0) {
          // 全部发放
          $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","released").update();
        }else if (parseFloat(select_obl_list[iii].qty_sum.toString()) > parseFloat(select_obl_list[iii].unreleased_sum.toString())) {
          // 部分发放
          $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","partial_released").update();
        }else {
          // 取消发放
          $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","release_cancel").update();
        }
      }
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
        var shipment=$.queryService.select("tm_shipment").in("id",shipment_id_list).eq("execute_bu","CMBU").in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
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
          //自提供应商自动新增
        if(common.isNullOrEmpty(line.carrier_name)){
            var carrierC = $.queryService.select("md_carrier_query").eq("name","自提承运商").findAll("id");
            if(carrierC.size()==0){
                var carrierMap = common.hashMap();
                    carrierMap.put("code",line.carrier_name);//车牌
                    carrierMap.put("name",line.carrier_name);
                    carrierMap.put("type","carrier");
                    carrierMap.put("cmbu","1");
                    carrierMap.put("tbu","1");
                    carrierMap.put("mmbu","1");
                    carrierMap.put("esbu","1");
                    carrierMap.put("is_active","1");
                    carrierMap.put("data_source","TMS");
                 $.queryService.insert("md_party", carrierMap);
            }
            line.carrier_name="自提承运商";
        }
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
// 添加至基础订单-打开panel
actions.tm_add_to_order_base_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("===进来的rows"+common.toJson(rows))
    var map = common.hashMap();
    var port = '';
    var port_id = '';
    for (var i = 0; i < rows.length; i++) {
        if (!common.isNullOrEmpty(rows[i].port_of_dest_location_name)) {
            port = rows[i].port_of_dest_location_name;
            port_id = rows[i].port_of_dest_location_id;
            break;
        }
    }
    map.put("port_of_dest_location_name",port);
    map.put("port_of_dest_location_id",port_id);
    map.put("order_base_no",null);
    map.put("booking_no",null);
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'add_to_order_base_panel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'add_to_order_base_panel.showDialog',
        'rawEventData': 'data'
    }))
}
//scp发货通知-添加至基础订单
actions.tm_add_to_order_base = function($,namespace, request, response) {
    var aux = request.body.aux.add_to_order_base_panel
    var rows = request.body.aux.rows;

    if (common.isNullOrEmpty(aux.order_base_no)) {
        throw '请先选择基础订单'
    }

    var port_of_dest_location_name = aux.port_of_dest_location_name;
    var port_of_dest_location_id = aux.port_of_dest_location_id

    var update_list=common.arrayList()
    var shipping_advice_id_list=common.arrayList()
    var shipping_advice_id_version_map=common.hashMap()
    var order_type=null
    var customer=null
    var ob=$.queryService.select("tm_order_base").eq("order_base_no",aux.order_base_no).findAll()[0]
    var obl_lines=$.queryService.select("tm_order_base_line").eq("order_base_id",ob.id).findAll()
    var number=obl_lines.length
    var count=0
    logmsg("=======基础订单明细为"+common.toJson(obl_lines))
    obl_lines.forEach(function (line) {
        if (line.scp_deleted=='Y'){
            count++
        }
    })
    if (count==number){
        logmsg("=====需要更新发货通知gid")
        //表示此基础订单下的明细已经全部有删除标识,发货通知gid用新添加的明细的发货通知gid
        $.queryService.createUpdate("tm_order_base").eq("order_base_no", aux.order_base_no)
            .set("shipping_advice_id", rows[0].id).update()
    }
    var data_vase_version_list=$.queryService.select("tm_scp_shipping_advice_line").eq("id",rows[0].id).findAll("version")
    if(rows[0].version!=data_vase_version_list[0].version){
        throw '勾选数据已被修改,请刷新重试'
    }
    rows.forEach(function (row) {
        if (!common.isNullOrEmpty(port_of_dest_location_name)) {
            row.port_of_dest_location_name = port_of_dest_location_name;
            row.port_of_dest_location_id = port_of_dest_location_id;
        }
        number=$.queryService.select("tm_order_base_line").eq("order_base_id",ob.id).count()
        //1.校验发货通知明细是否可以发放
        //基础订单及其明细信息
        if (row.scp_deleted=='Y'){
            throw row.shipping_advice_line_no+"已有删除标记,不能添加至基础订单"
        }
        var shipping_advice_and_lines=$.queryService.select("tm_scp_shipping_advice_query").eq("id",row.shipping_advice_id).findAll("order_type","customer")[0]
        check_shipping_advice_to_order_base($,row,ob,shipping_advice_and_lines)
        order_type=shipping_advice_and_lines.order_type
        customer=shipping_advice_and_lines.customer
        //计算发放托盘数
        var line_split = common.hashMap();
        for (var key in row) {
            line_split.put(key,row.get(key))
        }
        //
        if (!common.isNullOrEmpty(line_split.unreleased_pallets) && !common.isNullOrEmpty(line_split.qty_per_pallet) && line_split.unreleased_pallets>0 && line_split.qty_per_pallet>0) {
            logmsg("============row==========" + row)
            logmsg("============row.pallets======1====" + row.pallets)
            logmsg("============row.unreleased_pallets======1====" + row.unreleased_pallets)
            logmsg("============row.released_pallets======1====" + row.released_pallets)
            // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
            var multiple = Math.ceil(parseInt(line_split.unreleased_qty.toString())/parseInt(line_split.qty_per_pallet.toString())) //倍数-向上取整
            if (multiple >= line_split.unreleased_pallets) {
                // 若算出的托数，大于等于未发放托数，则托数全部发放
                row.unreleased_pallets = 0;
                row.released_pallets = line_split.pallets;
            }else {
                // 若算出的托数，小于未发放托数，则按倍数发放托数
                line_split.unreleased_pallets = multiple;
                row.unreleased_pallets = line_split.unreleased_pallets-multiple;
                row.released_pallets = line_split.released_pallets+multiple;
            }
        }
        logmsg("============row.pallets======2====" + row.pallets)
        logmsg("============row.unreleased_pallets======2====" + row.unreleased_pallets)
        logmsg("============row.released_pallets======2====" + row.released_pallets)

        var release_list = common.arrayList();
        release_list.add(line_split)
        common.scpCreateOrderBaseLine($,release_list,aux.order_base_no,order_type,customer,row.shipping_advice_refer_id,number);
        //2.发货通知明细数据更新
        row.released_qty+=row.unreleased_qty
        row.unreleased_qty=row.qty-row.released_qty
        logmsg("=====发放数量为"+row.released_qty)
        logmsg("=====未发放数量为"+row.unreleased_qty)
        update_list.add(row)
        $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("id",row.id )
            .set("released_qty", row.released_qty)
            .set("unreleased_qty", row.unreleased_qty)
            .set("released_pallets", row.released_pallets)
            .set("unreleased_pallets", row.unreleased_pallets)
            .update();
        //4.添加发货通知gid列表
        shipping_advice_id_list.add("'"+row.shipping_advice_id+"'")
        shipping_advice_id_version_map.put(row.shipping_advice_id,row.version)
    })
    //插入基础订单明细
    //批量更新发货通知明细
   /* if (update_list.length>0){
        logmsg("=====批量更新的发货通知明细为"+common.toJson(update_list))
        $.queryService.batchUpdate("tm_scp_shipping_advice_line", update_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
    }*/
    //基础订单头处理
    var sql="select order_base_id,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty,sum(qty*power) power,sum(free_qty) free_qty,sum(pallets) pallets " +
        "from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ob.id+ "' group by order_base_id"
    var datas=$.queryService.jdbcTemplate.queryForList(sql);
    update_list.clear()
    datas.forEach(function (data) {
        //data.id=data.order_base_id
        //data.version=ob.version
        if (data.qty.toString()==0){
            //订单全部回退，删除此订单
            $.queryService.delete("tm_order_base_query").eq(data.order_base_id).execute()
        }else if(data.qty.toString()>0){
            //没有全部回退
            if (data.qty.toString()==data.released_qty.toString()){
                //更新状态为全部发放
                data.status='released'
            }else if((parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString())) && data.released_qty.toString()>0){
                data.status='partial_released'
            }else if(data.released_qty.toString()==0){
                data.status='new'
            }
            data.total_mw = common.isNullOrEmpty(data.power) ? 0 : (data.power/1000000).toFixed(4);
            data.total_count = data.qty;
            //update_list.add(data)
            $.queryService.createUpdate("tm_order_base").eq("id",data.order_base_id)
                .set("status", data.status)
                .set("qty", data.qty)
                .set("total_mw", data.total_mw)
                .set("power", data.power)
                .set("pallets", data.pallets)
                .set("free_qty", data.free_qty)
                .set("total_count", data.total_count)
                .update();
        }
    })
    //没有被删除，统一更新状态、总功率和总数量
    /*if (update_list.length>0) {
        $.queryService.batchUpdate("tm_order_base", update_list, "status", 'qty', 'total_mw', 'power', 'pallets', "free_qty","total_count");
    }
    update_list.clear()*/
    //发货通知头处理
    sql="select shipping_advice_id,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty " +
        "from tri_tm_scp_shipping_advice_line where scp_deleted!='Y' and shipping_advice_id in "+shipping_advice_id_list.toString().replace("[","(").replace("]",")")+ " group by shipping_advice_id"
    datas=$.queryService.jdbcTemplate.queryForList(sql);
    datas.forEach(function (data) {
       // data.id=data.shipping_advice_id
        //data.version=shipping_advice_id_version_map.get(data.shipping_advice_id)
        if (data.released_qty.toString()==0){
            data.status='release_cancel'
        }else if(data.released_qty.toString()>0 && (parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString()))){
            data.status='partial_released'
        }else if(data.released_qty.toString()==data.qty.toString()){
            data.status='released'
        }
        update_list.add(data)
        $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",data.shipping_advice_id)
            .set("status", data.status)
            .set("released_qty", data.released_qty)
            .set("unreleased_qty", data.unreleased_qty)
            .update();
    })
    //统一更新发货通知状态
    /*if (update_list.length>0) {
        logmsg("===更新的语句为"+common.toJson(update_list))
        $.queryService.batchUpdate("tm_scp_shipping_advice", update_list, "status",'released_qty','unreleased_qty')
    }*/
    response.code = "none";
    response.message = "添加成功";
}
//校验发货通知明细是否可以发放
function check_shipping_advice_to_order_base($,row,order_base_and_lines,shipping_advice_and_lines) {
    //发货通知及其明细
    if(common.isNullOrEmpty(shipping_advice_and_lines.order_type)){
        throw '发货通知订单类型为空，请检查;'
    }else{
        if (!shipping_advice_and_lines.order_type.equals(order_base_and_lines.order_type)){
            throw '发货通知订单类型和基础订单订单类型不一致，请检查;'
        }
    }
    if (row.inco_term=='EXW'){
        throw '贸易条款为EXW不能发放;'
    }else if(!row.inco_term==order_base_and_lines.inco_term){
        throw '贸易条款和基础订单的贸易条款不一致，请检查;'
    }
    logmsg("=========row=======" + row);
    logmsg("=========row.destination_port_gid=======" + row.port_of_dest_location_name);
    logmsg("=========order_base_and_lines=======" + order_base_and_lines);
    logmsg("=========order_base_and_lines.port_of_dis_location_gid=======" + order_base_and_lines.port_of_dest_location_name);
    if (shipping_advice_and_lines.order_type.indexOf("国际")>=0 && (row.port_of_dest_location_name!=order_base_and_lines.port_of_dest_location_name && !(common.isNullOrEmpty(row.port_of_dest_location_name) && common.isNullOrEmpty(order_base_and_lines.port_of_dest_location_name)))){
        throw '发货通知订单类型为国际,发货通知明细和基础订单的目的港不一致;'
    }
    if (common.isNullOrEmpty(row.unreleased_qty) ||row.unreleased_qty<=0){
        throw '发放数量大于0才可以发放'
    }
    if ((row.unreleased_qty+row.released_qty)>row.qty){
        throw '填写的发放数量不能大于未发放数量'
    }
}
//发货通知-添加至运单-打开panel
actions.tm_scp_add_to_shipment_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("====进来的rows为"+common.toJson(rows))
    var shipping_advice_id_list=common.arrayList()
    var set = new java.util.HashSet();
    rows.forEach(function (row) {
        shipping_advice_id_list.add(row.shipping_advice_id)
        set.add(row.shipping_advice_id)
    })
    if (set.size()>1){
        //throw '只能勾选一条基础订单的明细'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.only_one_scp_data");
    }
    var shipping_advice_refer_id_list=$.queryService.select("tm_scp_shipping_advice").in("id",shipping_advice_id_list).findAll("shipping_advice_refer_id", "id", "is_old_system")

    var or_list = common.arrayList();
    if (shipping_advice_refer_id_list[0].is_old_system == '1') {
      //适配老系统数据
      var sql = "select toor.id as id, toor.order_no as order_no from tri_tm_order_release toor where toor.id in (select bs.order_release_id from tri_tm_shipment bs where bs.id in (select bsl.shipment_id from tri_tm_shipment_line bsl where bsl.shipping_advice_id = '"+  shipping_advice_refer_id_list[0].id +"') and bs.is_old_system = '1') and toor.is_old_system = '1'"
      logmsg("=====sql====" + sql);
      or_list = $.queryService.jdbcTemplate.queryForList(sql)
    }else {
      or_list=$.queryService.select("tm_order_release").like("shipping_advice_refer_id",shipping_advice_refer_id_list[0].shipping_advice_refer_id).findAll("id","order_no")
    }

    if(or_list.size()<=0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.scp_no_order_release");
    }
    logmsg("=====or_list====" + or_list);
    var or_id_list=common.arrayList()
    or_list.forEach(function (or){
        or_id_list.add(or.id)
    })
    var datas=$.queryService.select("tm_shipment_query").in("order_release_id",or_id_list).findAll("shipment_no")

    if (datas.length<=0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.select_scp_no_shipment");
    }

    //插入中间表
    var user=$.userName
    logmsg("=====user====" + user);
    var insertList = common.arrayList();
    for (var i = 0; i < datas.length; i++) {
      var insertMap = common.hashMap();
      insertMap.put("user_gid", user)
      insertMap.put("shipment_no", datas[i].shipment_no)
      insertList.add(insertMap)
    }
    $.queryService.delete("tm_scp_bs_no").eq("user_gid", user).execute()
    $.queryService.batchInsert("tm_scp_bs_no", insertList);

    var valueMap = common.hashMap();
    valueMap.put("user_name", user);
    valueMap.put("shipment_no", null);

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        name: "shipment_no_data",
        value: valueMap
    });
    response.appendData(common.arrayList({
        'rawEventName': 'shipment_no_data.showDialog',
        'rawEventData': 'data'
    }))

}

//发货通知明细-添加至运单-确认(选择运单之后添加至运单明细和订单明细)
actions.tm_scp_add_to_shipment_line = function($,namespace, request, response) {
    logmsg("=======添加至运单开始")
    var aux=request.body.aux
    var shipment_no=aux.shipment_no_data.shipment_no
    if(common.isNullOrEmpty(shipment_no)){
        throw '未选择正确的运单号'
    }
    var rows=aux.rows
    var shipment_line_list=common.arrayList()
    var orl_list=common.arrayList()
    var shipment=$.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).find()
    logmsg("=======添加至运单的运单信息为"+common.toJson(shipment))
    if(shipment.confirm_status=='CONFIRMED' || shipment.confirm_status=='CLOSED'){
        throw shipment_no+'已确认/关闭,不能添加'
    }
    var ck_power=""
    var shipment_loadbox_list=$.queryService.select("tm_shipment_loadbox").eq("shipment_no",shipment_no).findAll("power")
    if(shipment_loadbox_list.size()>0){
        ck_power=shipment_loadbox_list[0].power
    }
    var acset_check_map = common.hashMap();  //账套基础数据
    var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
    if(acset_list.length){
        acset_list.forEach(function (ac) {
            acset_check_map.put(ac.code,"1")
        })
    }

    var scp_shipping_id_set = new java.util.HashSet()
    var index_i=0
    var selectAll=aux.selectAll
    //基础订单数据
    var headrows=aux.headrows
    if (selectAll){
        //全选,则把未勾选的明细也添加上
        var shipping_advice_id_list=common.arrayList()
        headrows.forEach(function (head) {
            shipping_advice_id_list.add(head.id)
        })
        var current_shippping_advice_id_list=common.arrayList()
        rows.forEach(function (row) {
            current_shippping_advice_id_list.add(row.id)
        })
        var other_obl_list=$.queryService.select("tm_scp_shipping_advice_line_query").in("shipping_advice_id",shipping_advice_id_list).notIn("shipping_advice_id",current_shippping_advice_id_list).findAll()
        rows.addAll(other_obl_list)
    }
    logmsg("====rows的长度为"+rows.length)
    var count=0
    var data_vase_version_list=$.queryService.select("tm_scp_shipping_advice_line").eq("id",rows[0].id).findAll("version")
    if(rows[0].version!=data_vase_version_list[0].version){
        throw '勾选数据已被修改,请刷新重试'
    }
    //根据勾选的发货通知明细生成对应的运单明细
    rows.forEach(function (row) {
        //更新基础订单发放状态时用
        scp_shipping_id_set.add(row.shipping_advice_id)
        var scp_shipping_advice=$.queryService.select("tm_scp_shipping_advice_query").eq("id",row.shipping_advice_id).find()
        logmsg("=======添加至运单的运单勾选明细信息为"+common.toJson(row))
        if (row.unreleased_qty<=0 ){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_scp_add_to_shipment_line.unreleased_qty_gt_zero", [row.shipping_advice_line_no], "默认内容");
        }
        if (row.unreleased_qty>row.qty){
            //throw  '基础订单行号为'+row.order_base_line_xid+'的发放数量不能大于Qty'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_scp_add_to_shipment_line.unreleased_qty_not_gt_qty", [row.shipping_advice_line_no], "默认内容");
        }
        var total_released_qty = parseInt(row.unreleased_qty.toString()) + (common.isNullOrEmpty(row.released_qty) ? 0 : row.released_qty);
        if (total_released_qty > row.qty) {
            //throw '基础订单明细：[' + row.order_base_line_xid + ']，填写的发放数量不能大于未发放数量';
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_scp_add_to_shipment_line.unreleased_qty_not_gt_released_qty", [row.shipping_advice_line_no], "默认内容");
        }
        if (row.inco_term!=shipment.inco_term){
            //throw  '基础订单行号为'+row.order_base_line_xid+'的贸易条款['+row.inco_term_gid+']和要添加运单的贸易条款['+shipment.inco_term_gid+']不一致,请检查'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_scp_add_to_shipment_line.different_inco_term", [row.shipping_advice_line_no,row.inco_term,shipment.inco_term], "默认内容");
        }
        //250421 gaoyang 账套不校验，并按照GPI第一段
        var acIndex=common.isNullOrEmpty(row.gpi_no)?-1:row.gpi_no.indexOf("-")
        if (acIndex>0){
            var ac_set=row.gpi_no.substring(0,acIndex)
            if (!common.isNullOrEmpty(acset_check_map.get(ac_set))){
                row.put("ac_set",ac_set) //结算公司
            }else{
                row.put("ac_set",null) //结算公司
            }
        }else{
            row.put("ac_set",null) //结算公司
        }

        //如果功率大于0,更新运输订单和运单上的总功率
        var total_power=0
        if (row.power>0){
            total_power=row.power * row.unreleased_qty
        }
        logmsg("====明细总功率为"+total_power)
        //每托片数大于0时,计算总托盘数
        if (row.qty_per_pallet>0){
            //每托片数大于0
            var multiple = Math.ceil(parseInt(row.unreleased_qty.toString())/parseInt(row.qty_per_pallet.toString())) //倍数-向上取整
            if (multiple >= row.unreleased_pallets) {
                // 若算出的托数，大于等于未发放托数，则托数全部发放
                row.unreleased_pallets = 0;
                row.released_pallets = row.pallets;
                row.packaging_unit_count=row.pallets
            }else {
                // 若算出的托数，小于未发放托数，则按倍数发放托数
                row.packaging_unit_count=multiple
                row.unreleased_pallets = row.unreleased_pallets-multiple;
                row.released_pallets = row.released_pallets+multiple;
            }
        }

        //发放数量计算
        var qty_item=$.queryService.select("tm_scp_shipping_advice_line").eq("id",row.id).find()
        /*构造运单明细*/
        var insert_map=common.hashMap()
        insert_map.put("shipping_advice_line_id",row.id)
        insert_map.put("shipping_advice_line_no",row.shipping_advice_line_no)
        insert_map.put("shipping_advice_id",scp_shipping_advice.id)
        insert_map.put("shipping_advice_no",scp_shipping_advice.shipping_advice_no)
        insert_map.put("shipment_id",shipment.id)
        insert_map.put("shipment_no",shipment_no)
        insert_map.put("lot_no",row.lot_no)
        insert_map.put("gpi",row.gpi_no)
        insert_map.put("new_ac_set",row.ac_set)
        insert_map.put("qty",row.unreleased_qty)
        insert_map.put("pallets",row.packaging_unit_count)
        insert_map.put("product_id",row.product_id)
        insert_map.put("product_name",row.product_name)
        insert_map.put("product_code",row.product_code)
        insert_map.put("product_type",row.product_type)
        insert_map.put("source_location_id",row.reservoir_area_id)
        insert_map.put("dest_location_id",row.dest_location_id)
        insert_map.put("salesman_responsible_area",row.salesman_responsible_area)
        if(!common.isNullOrEmpty(insert_map.source_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",insert_map.source_location_id).findAll();
            insert_map.put("source_location_country",location_list[0].country)
            insert_map.put("source_location_name",location_list[0].name)
            insert_map.put("source_location_province",location_list[0].province)
            insert_map.put("source_location_city",location_list[0].city)
            insert_map.put("source_location_district",location_list[0].district)
            insert_map.put("source_location_description",location_list[0].description)
        }
        if(!common.isNullOrEmpty(insert_map.dest_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",insert_map.dest_location_id).findAll();
            insert_map.put("dest_location_name",location_list[0].name)
            insert_map.put("dest_location_country",location_list[0].country)
            insert_map.put("dest_location_province",location_list[0].province)
            insert_map.put("dest_location_city",location_list[0].city)
            insert_map.put("dest_location_district",location_list[0].district)
            insert_map.put("dest_location_description",location_list[0].description)
        }
        insert_map.put("insert_date",$.now())
        insert_map.put("insert_user",$.userName)
        var check_is_free_qty_length=$.queryService.select("tm_shipment_line").eq("is_free_qty","1").eq("shipping_advice_line_id",row.id).count();
        if (check_is_free_qty_length <= 0) {
            if (((row.unreleased_qty + row.released_qty) == row.qty) && !common.isNullOrEmpty(row.free_qty) && row.free_qty > 0) {
                insert_map.put("free_qty",row.free_qty)  //free_qty
                insert_map.put("is_free_qty",'1')  //is_free_qty
            }else {
                insert_map.put("free_qty",0)  //free_qty
                insert_map.put("is_free_qty",'0')  //is_free_qty
            }
        }
        insert_map.put("power",row.power)
        insert_map.put("total_power",(common.isNullOrEmpty(row.power)?0:row.power)*(common.isNullOrEmpty(row.unreleased_qty)?0:row.unreleased_qty))
        insert_map.put("current_grading",row.current_grading)
        insert_map.put("so",row.so)
        insert_map.put("so_line_no",row.so_line_no)
        insert_map.put("customer_pi",row.gpi_no)
        insert_map.put("reservoir_area",row.reservoir_area)
        insert_map.put("reservoir_area_id",row.reservoir_area_id)
        insert_map.put("reservoir_area_code",row.reservoir_area_code)
        insert_map.put("warehouse_id",row.warehouse_id)
        insert_map.put("warehouse_name",row.warehouse_name)
        insert_map.put("warehouse_refer_code",row.warehouse_refer_code)
        insert_map.put("customer_inco_term",row.customer_inco_term)

        shipment_line_list.add(insert_map)
        //添加订单明细
        var orl_map=common.hashMap()
        logmsg("=====此时row为"+common.toJson(row))
        var length=0
        var lengths=$.queryService.select("tm_order_release_line").eq("order_release_id",shipment.order_release_id).findAll("id")
        if (lengths.length){
            length=lengths.length
        }
        length+=count
        var orrs=$.queryService.select("tm_order_release").eq("id",shipment.order_release_id).findAll("id","order_no")
        var order_release_line_no = orrs[0].order_no + '-' + common.PrefixInteger(length+1,5);
        orl_map.put("order_line_no",order_release_line_no)
        insert_map.put("shipment_line_no",shipment.shipment_no+"-"+common.PrefixInteger(length+1,5))
        orl_map.put("order_release_id",orrs[0].id)
        orl_map.put("order_no",orrs[0].order_no)
        orl_map.put("shipping_advice_line_id",row.id)
        orl_map.put("shipping_advice_line_no",row.shipping_advice_line_no)
        orl_map.put("shipping_advice_refer_id",scp_shipping_advice.shipping_advice_refer_id)
        // orl_map.put("shipping_advice_line_no",scp_shipping_advice.shipping_advice_line_no)
        orl_map.put("free_qty",row.free_qty)
        check_is_free_qty_length=$.queryService.select("tm_order_release_line").eq("is_free_qty","1").eq("shipping_advice_line_id",row.id).count();
        if (check_is_free_qty_length <= 0) {
            if (((row.unreleased_qty + row.released_qty) == row.qty) && !common.isNullOrEmpty(row.free_qty) && row.free_qty > 0) {
                orl_map.put("free_qty",row.free_qty)  //free_qty
                orl_map.put("is_free_qty",'1')  //is_free_qty
            }else {
                orl_map.put("free_qty",0)  //free_qty
                orl_map.put("is_free_qty",'0')  //is_free_qty
            }
        }
        orl_map.put("weight",row.weight)
        orl_map.put("pallets",row.packaging_unit_count)
        orl_map.put("qty",row.unreleased_qty)
        orl_map.put("lot_no",row.lot_no)
        orl_map.put("product_id",row.product_id)
        orl_map.put("product_name",row.product_name)
        orl_map.put("product_code",row.product_code)
        orl_map.put("product_type",row.product_type)
        orl_map.put("power",(common.isNullOrEmpty(row.power) ? 0 : row.power))
        orl_map.put("total_power",(common.isNullOrEmpty(row.power)?0:row.power)*(common.isNullOrEmpty(row.unreleased_qty)?0:row.unreleased_qty))
        orl_map.put("insert_user",$.userName)
        orl_map.put("reservoir_area",row.reservoir_area)
        orl_map.put("reservoir_area_id",row.reservoir_area_id)
        orl_map.put("reservoir_area_code",row.reservoir_area_code)
        orl_map.put("warehouse_id",common.isNullOrEmptyNew(row.warehouse_id)==true?"":row.warehouse_id)
        orl_map.put("warehouse_name",common.isNullOrEmptyNew(row.warehouse_name)==true?"":row.warehouse_name)
        orl_map.put("warehouse_code",row.warehouse_code)
        orl_map.put("source_location_id",row.reservoir_area_id)
        orl_map.put("dest_location_id",row.dest_location_id)
        orl_map.put("current_grading",row.current_grading)
        orl_map.put("salesman_responsible_area",row.salesman_responsible_area)
        if(!common.isNullOrEmpty(orl_map.source_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",orl_map.source_location_id).findAll();
            orl_map.put("source_location_country",location_list[0].country)
            orl_map.put("source_location_name",location_list[0].name)
            orl_map.put("source_location_province",location_list[0].province)
            orl_map.put("source_location_city",location_list[0].city)
            orl_map.put("source_location_district",location_list[0].district)
            orl_map.put("source_location_description",location_list[0].description)
        }
        if(!common.isNullOrEmpty(orl_map.dest_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",orl_map.dest_location_id).findAll();
            orl_map.put("dest_location_name",location_list[0].name)
            orl_map.put("dest_location_country",location_list[0].country)
            orl_map.put("dest_location_province",location_list[0].province)
            orl_map.put("dest_location_city",location_list[0].city)
            orl_map.put("dest_location_district",location_list[0].district)
            orl_map.put("dest_location_description",location_list[0].description)
        }
        orl_list.add(orl_map)
        index_i++
        count++
        row.released_qty=qty_item.released_qty+row.unreleased_qty
        row.unreleased_qty=qty_item.unreleased_qty-row.unreleased_qty
    })
    //插入订单明细
    if (orl_list.length){
        logmsg("======订单明细为"+common.toJson(orl_list))
        $.queryService.batchInsert("tm_order_release_line", orl_list);
    }
    //插入运单明细
    if (shipment_line_list.length){
        shipment_line_list.forEach(function (shipment_line){
            if(orl_list.size()>0){
                orl_list.forEach(function (orl){
                    if(shipment_line.shipping_advice_line_id==orl.shipping_advice_line_id){
                        //根据发货通知明细id找到对应的订单
                        shipment_line.put("order_release_line_id",orl.id)
                        shipment_line.put("order_release_line_no",orl.order_line_no)
                    }
                })
            }
        })
        logmsg("======运单明细为"+common.toJson(shipment_line_list))
        $.queryService.batchInsert("tm_shipment_line", shipment_line_list);
    }


    //更新运输订单明细的发放数量
    logmsg("=====row为"+common.toJson(rows))
    $.queryService.batchUpdate("tm_scp_shipping_advice_line",rows,"unreleased_qty","released_qty","unreleased_pallets","released_pallets");
    scp_shipping_id_set.forEach(function (shipping_advice_id) {
        var select_spl_list=$.queryService.select("tm_scp_shipping_advice_qty_sum").eq("shipping_advice_id",shipping_advice_id).findAll()
        logmsg("====查询到的结果为"+common.toJson(select_spl_list))
        if (select_spl_list.size() <= 0) {
            //throw '出错，请联系管理员处理'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.please_contact_admin");
        }else {
            if (select_spl_list[0].released_sum.toString() == select_spl_list[0].qty_sum.toString()) {
                // 全部发放
                $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",select_spl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
            }else if (select_spl_list[0].unreleased_sum.toString() == select_spl_list[0].qty_sum.toString()) {
                // 未发放
                $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",select_spl_list[0].released_sum).set("unreleased_qty",select_spl_list[0].unreleased_sum).set("status","new").update();
            }else {
                // 部分发放
                $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",select_spl_list[0].released_sum).set("unreleased_qty",select_spl_list[0].unreleased_sum).set("status","partial_released").update();
            }
        }
    })
    //更新对应订单运单的总功率和qty/pallets
    var sp_list=$.queryService.select("tm_shipment_line").ne("scp_deleted","Y").eq("shipment_no",shipment.shipment_no).findAll("pallets","qty","power")
    if(sp_list.size()>0){
        var power=0
        var qty=0
        var pallets=0
        sp_list.forEach(function (sp){
            qty+=sp.qty
            pallets+=sp.pallets
            if(common.isNullOrEmpty(ck_power)){
                power+=sp.power*sp.qty
            }else{
                power+=ck_power*sp.qty
            }
        })
        $.queryService.createUpdate("tm_shipment").eq("id",shipment.id)
            .set("power",power)
            .set("total_mw",power/1000000)
            .set("qty",qty)
            .set("pallets",pallets).update()
    }
    var orl_count_list=$.queryService.select("tm_order_release_line").ne("scp_deleted","Y").eq("order_release_id",shipment.order_release_id).findAll("pallets","qty","power")
    if(orl_count_list.size()>0){
        var power=0
        var qty=0
        var pallets=0
        orl_count_list.forEach(function (orl){
            qty+=orl.qty
            pallets+=orl.pallets
            power+=orl.power*orl.qty
        })
        $.queryService.createUpdate("tm_order_release").eq("id",shipment.order_release_id)
            .set("power",power)
            .set("total_mw",power/1000000)
            .set("qty",qty)
            .set("pallets",pallets).update()
    }


    logmsg("=======添加至运单结束")
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.add_success");


}


common.getMontageStr = function(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}
//发货通知-获取仓库信息
actions.tm_get_warehouse_info_for_scp = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipping_advice_id_list=common.arrayList()
    rows.forEach(function (row){
        shipping_advice_id_list.add(row.id)
    })
    var line_list=$.queryService.select("tm_scp_shipping_advice_line_query").in("shipping_advice_id",shipping_advice_id_list).findAll("shipping_advice_line_no","lot_no","id","scp_deleted","version")
    line_list.forEach(function (line) {
        if(common.isNullOrEmpty(line.lot_no)){
            throw line.shipping_advice_line_no+'的柜号为空,请检查'
        }
        line.put("pBatch",line.lot_no.replaceAll("[‘’]", ""))
    })
    //调用柜号获取仓库信息接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", line_list);
    var datas =JSON.parse(result).data
    logmsg("=====仓库信息接口返回数据为"+result)
    var interface_log_map = common.hashMap();
    try {
        datas.forEach(function (data) {
            var o_warehouse = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
            var o_whseid = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
            var p_batch = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
            logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid)
            if (o_warehouse != null) {
                var o_warehouse_list = o_warehouse.split('-');
                //仓库名称
                o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
                var location_list = $.queryService.select("md_location").eq("name", o_warehouse).findAll("id")
                if (location_list.length <= 0) {
                    //throw '返回的仓库不正确'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.wrong_warehouse");
                } else {
                    //更新的发货通知明细字段
                    line_list.forEach(function (line){
                        if (line.lot_no==p_batch || line.lot_no.replaceAll("[‘’]", "")==p_batch){
                            line.put("reservoir_area",o_warehouse)
                            line.put("reservoir_area_id",location_list[0].id)
                            line.put("reservoir_area_code",location_list[0].code)
                            $.queryService.update("tm_scp_shipping_advice_line_query", line,"reservoir_area","reservoir_area_id","reservoir_area_code")
                            $.queryService.createUpdate("tm_order_release_line")
                                .eq("shipping_advice_line_id",line.id)
                                .set("reservoir_area",o_warehouse)
                                .set("reservoir_area_id",location_list[0].id)
                                .set("reservoir_area_code",location_list[0].code)
                                .set("source_location_id",location_list[0].id)
                                .set("source_location_name",o_warehouse)
                                .update()
                            $.queryService.createUpdate("tm_shipment_line")
                                .eq("shipping_advice_line_id",line.id)
                                .set("reservoir_area",o_warehouse)
                                .set("reservoir_area_id",location_list[0].id)
                                .set("reservoir_area_code",location_list[0].code)
                                .set("source_location_id",location_list[0].id)
                                .set("source_location_name",o_warehouse)
                                .update()
                        }
                    })
                }
            }
        })
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
    }
    if(JSON.parse(result).bizcode=='10000'){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
    interface_log_map.put("interface_name","根据lot号获取仓库信息接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",common.toJson(line_list));	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.success");
}
//发货通知明细--生成国内调拨发货通知
actions.create_transfer_inland_sp_for_scp_line = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=========rows=========" + rows);
    logmsg("=========aux=========" + aux);
    var dest_location_id = aux.dest_location_id;
    var dest_location_name = aux.dest_location_name;

    var log_work_group = aux.log_work_group;
    var transfer_inland_user = aux.transfer_inland_user;
    var new_ac_set = aux.new_ac_set;

    //1、基础校验
    if (rows.length <= 0) {
        throw '请勾选至少一条数据操作'
    }
    for (var i = 0; i < rows.length; i++) {
        if (rows[i].shipping_advice_refer_id != rows[0].shipping_advice_refer_id) {
            throw '请勾选一条发货通知下的明细数据进行操作，当前勾选发货通知行号为['+ rows[i].shipping_advice_refer_id +']['+ rows[0].shipping_advice_refer_id +']'
        }
    }

    var orderBaseData = $.queryService.select("tm_scp_shipping_advice").eq("shipping_advice_refer_id", rows[0].shipping_advice_refer_id).find();
    if (common.isNullOrEmpty(orderBaseData)) {
        throw '出错，未找到对应发货通知信息'
    }

    if (common.isNullOrEmpty(dest_location_id)) {
        throw '出错，请重新选择收货地'
    }else {
        var locCheckList = $.queryService.select("md_location").eq("id", dest_location_id).findAll();
        if (locCheckList.length <= 0) {
            throw '出错，请重新选择收货地'
        }else {
            if (locCheckList[0].name != dest_location_name) {
                throw '出错，请重新选择收货地'
            }else {

            }
        }
    }

    if (common.isNullOrEmpty(log_work_group)) {
        throw '请选择物流工作组'
    }else {
        var logWorkGroupCheckList = $.queryService.select("md_org_workinggroupsub_query").eq("code", log_work_group).findAll();
        if (logWorkGroupCheckList.length <= 0) {
            throw '出错，请选择正确的物流工作组'
        }
    }

    if (common.isNullOrEmpty(transfer_inland_user)) {
        throw '请选择物流操作人'
    }else {
        var check_transfer_inland_user_sql = "select t.user_xid,t.user_gid,t.common_name from tri_user t where (t.user_gid in (select a.user_gid from tri_user_role_grant a where a.role_gid = 'DEFAULT.CMBU_INLAND_LOGISTICS') or t.default_role_gid = 'DEFAULT.CMBU_INLAND_LOGISTICS') and t.user_gid = '"+ transfer_inland_user +"'";
        logmsg("==============check_transfer_inland_user_sql=========" + check_transfer_inland_user_sql)
        var check_transfer_inland_user_list = $.queryService.jdbcTemplate.queryForList(check_transfer_inland_user_sql)
        if (check_transfer_inland_user_list.length <= 0) {
            throw '出错，请选择正确的物流操作人'
        }
    }

    if (common.isNullOrEmpty(new_ac_set)) {
        //throw '请选择账套'
    }else {
        var logWorkGroupCheckList = $.queryService.select("md_clearing_company_query").eq("code", new_ac_set).findAll();
        if (logWorkGroupCheckList.length <= 0) {
            throw '出错，请选择正确的账套'
        }
    }
    //2、构造发货通知头信息
    var nowDate = common.getNewDayToDayStrForInsert(new Date());
    var scpShppingAdviceHead = common.hashMap();
    var shippingAdviceReferId= rows[0].shipping_advice_refer_id
    var markList=$.queryService.select("tm_scp_shipping_advice").llike("shipping_advice_refer_id", shippingAdviceReferId+"-").orderBy("shipping_advice_refer_id", "DESC").findAll("shipping_advice_refer_id");
    var rateMarkId=""
    if (markList.length > 0) {
        var markDate = markList[0].shipping_advice_refer_id.toString().split('-');
        var markIndex = parseInt(markDate[markDate.length-1]) + 1;
        rateMarkId = shippingAdviceReferId+'-' + common.PrefixInteger(markIndex,2);
        scpShppingAdviceHead.put("shipping_advice_refer_id", rateMarkId);
    }else {
        rateMarkId=shippingAdviceReferId+"-01"
        scpShppingAdviceHead.put("shipping_advice_refer_id", shippingAdviceReferId+"-01");
    }
    scpShppingAdviceHead.put("order_type", "国内组件");
    scpShppingAdviceHead.put("business_type", "调拨业务");
    scpShppingAdviceHead.put("execute_bu", "CMBU");//执行BU


    scpShppingAdviceHead.put("order_base_id", orderBaseData.id);
    scpShppingAdviceHead.put("order_base_no", orderBaseData.shipping_advice_refer_id);
    scpShppingAdviceHead.put("rr_quarter", orderBaseData.rr_qiduarter);//销售确认季度
    scpShppingAdviceHead.put("channel", orderBaseData.channel);//销售类型
    scpShppingAdviceHead.put("region", orderBaseData.region);//region
    scpShppingAdviceHead.put("pi_number", orderBaseData.pi_number);//合同PI
    scpShppingAdviceHead.put("create_date", nowDate);//通知创建日期
    scpShppingAdviceHead.put("sales_area", orderBaseData.sales_area);//销售区域
    scpShppingAdviceHead.put("area_sub_no", orderBaseData.area_sub_no);//区域细分
    scpShppingAdviceHead.put("salesman_responsible_area", orderBaseData.salesman_responsible_area);//销售员负责区域
    scpShppingAdviceHead.put("customer", orderBaseData.customer);//客户名称
    scpShppingAdviceHead.put("terminal_customer", orderBaseData.terminal_customer);//终端客户
    scpShppingAdviceHead.put("plan_arrange_date", orderBaseData.plan_arrange_date);//计划放货日期
    scpShppingAdviceHead.put("saler", orderBaseData.saler);//销售员
    scpShppingAdviceHead.put("log_work_group", aux.log_work_group);//物流工作组
    scpShppingAdviceHead.put("transfer_inland_user", aux.transfer_inland_user);//物流操作人
    scpShppingAdviceHead.put("data_source", "TMS");//数据来源
    scpShppingAdviceHead.put("inco_term", orderBaseData.inco_term);
    scpShppingAdviceHead.put("customer_inco_term", orderBaseData.customer_inco_term);
    scpShppingAdviceHead.put("release_batch", orderBaseData.release_batch);//发货批次
    scpShppingAdviceHead.put("remark", aux.remark);//发货批次
    $.queryService.insert("tm_scp_shipping_advice", scpShppingAdviceHead)

    var power = 0;
    var qty = 0;
    var free_qty = 0;
    //3、构造发货通知明细信息
    var scpShippingAdviceLineList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var scpShippingAdviceLine = common.hashMap();
        scpShippingAdviceLine.put("shipping_advice_id", scpShppingAdviceHead.id);//发货通知ID
        scpShippingAdviceLine.put("shipping_advice_refer_id", rateMarkId);//发货通知行号
        scpShippingAdviceLine.put("shipping_advice_no", scpShppingAdviceHead.shipping_advice_no);//发货通知单号

        var shipping_advice_line_no = rows[i].shipping_advice_line_no + '-' + common.PrefixInteger((i+1),5);
        scpShippingAdviceLine.put("shipping_advice_line_no", shipping_advice_line_no);//发货通知行号
        scpShippingAdviceLine.put("data_source", "TMS");//数据来源
        scpShippingAdviceLine.put("execute_bu", "CMBU");//执行BU
        scpShippingAdviceLine.put("order_base_line_id", rows[i].id);
        scpShippingAdviceLine.put("order_base_line_no", rows[i].shipping_advice_line_no);
        scpShippingAdviceLine.put("reservoir_area_id", rows[i].reservoir_area_id);//库区(发货地)
        scpShippingAdviceLine.put("reservoir_area_code", rows[i].reservoir_area_code);//库区(发货地)
        scpShippingAdviceLine.put("reservoir_area", rows[i].reservoir_area);//库区(发货地)
        scpShippingAdviceLine.put("product_name", rows[i].product_name);//产品
        scpShippingAdviceLine.put("product_id", rows[i].product_id);//产品
        scpShippingAdviceLine.put("product_code", rows[i].product_code);//产品
        scpShippingAdviceLine.put("power", rows[i].power);//功率
        scpShippingAdviceLine.put("qty", common.isNullOrEmpty(rows[i].unreleased_qty) ? 0 : rows[i].unreleased_qty);//数量
        scpShippingAdviceLine.put("unreleased_qty", common.isNullOrEmpty(rows[i].unreleased_qty) ? 0 : rows[i].unreleased_qty);//数量
        scpShippingAdviceLine.put("released_qty", 0);//数量
        scpShippingAdviceLine.put("pallets", common.isNullOrEmpty(rows[i].pallets) ? 0 : rows[i].pallets);//托盘数
        scpShippingAdviceLine.put("unreleased_pallets", common.isNullOrEmpty(rows[i].pallets) ? 0 : rows[i].pallets);//托盘数
        scpShippingAdviceLine.put("released_pallets", 0);//托盘数
        scpShippingAdviceLine.put("lot_no", rows[i].lot_no);//柜号
        scpShippingAdviceLine.put("gpi_no", rows[i].gpi_no);//GPI
        scpShippingAdviceLine.put("free_qty", common.isNullOrEmpty(rows[i].free_qty) ? 0 : rows[i].free_qty);//免费片数
        scpShippingAdviceLine.put("ac_set", aux.new_ac_set);//账套
        scpShippingAdviceLine.put("inco_term", orderBaseData.inco_term);
        scpShippingAdviceLine.put("customer_inco_term", orderBaseData.customer_inco_term);
        scpShippingAdviceLine.put("actual_source_location", rows[i].actual_source_location);//实际发货区域
        scpShippingAdviceLine.put("busbar", rows[i].busbar);//busbar
        scpShippingAdviceLine.put("color", rows[i].color);//color
        scpShippingAdviceLine.put("current_grading", rows[i].current_grading);//电流分档
        scpShippingAdviceLine.put("terminal", rows[i].terminal);//端子
        scpShippingAdviceLine.put("pcs_source", rows[i].pcs_source);//片源
        scpShippingAdviceLine.put("remark", rows[i].remark);//备注
        scpShippingAdviceLine.put("inbound_pi", rows[i].inbound_pi);//入区PI
        scpShippingAdviceLine.put("total_w", rows[i].total_w);//Vol(W)
        scpShippingAdviceLine.put("qty_per_pallet", rows[i].qty_per_pallet);//每托片数(单托数量)
        scpShippingAdviceLine.put("package", rows[i].package);//大小包装
        scpShippingAdviceLine.put("customer_pi_number", rows[i].customer_pi_number);//Customer PI No.
        scpShippingAdviceLine.put("port_of_dest_location_id", rows[i].port_of_dest_location_id);//目的港ID
        scpShippingAdviceLine.put("port_of_dest_location_name", rows[i].port_of_dest_location_name);//到货港名称
        scpShippingAdviceLine.put("dest_location_id", aux.dest_location_id);//目的地ID
        scpShippingAdviceLine.put("dest_location_name", aux.dest_location_name);//目的地名称
        scpShippingAdviceLine.put("dest_location_province", aux.dest_location_province);//目的地名称
        scpShippingAdviceLine.put("dest_location_city", aux.dest_location_city);//目的地名称
        scpShippingAdviceLine.put("dest_location_detail", aux.dest_location_detail);//目的地名称
        scpShippingAdviceLine.put("ori_receiving_warehouse", rows[i].ori_receiving_warehouse);//原始收货仓库
        scpShippingAdviceLine.put("out_so", rows[i].out_so);//外部SO
        scpShippingAdviceLine.put("out_so_line_no", rows[i].out_so_line_no);//外部SO行号
        scpShippingAdviceLine.put("so", rows[i].so);//内部SO
        scpShippingAdviceLine.put("so_line_no", rows[i].so_line_no);//SO行号
        scpShippingAdviceLine.put("sales_path", rows[i].sales_path);//交易路径
        scpShippingAdviceLine.put("acid", rows[i].acid);//埃及海关要求
        scpShippingAdviceLine.put("fob", rows[i].fob);//FOB代理
        scpShippingAdviceLine.put("required_delivery_date", rows[i].required_delivery_date);//要求交货日期
        scpShippingAdviceLine.put("max_model", rows[i].max_model);//最大车型
        scpShippingAdviceLine.put("arrival_quantity", rows[i].arrival_quantity);//每天到货量
        scpShippingAdviceLine.put("is_mixed", rows[i].is_mixed);//能否混装
        scpShippingAdviceLine.put("bonded_status", rows[i].bonded_status);//保税状态
        scpShippingAdviceLine.put("release_batch", rows[i].release_batch);//发货批次
        scpShippingAdviceLine.put("cell_supplier", rows[i].cell_supplier);//电池供应商
        scpShippingAdviceLine.put("supplier_name", rows[i].supplier_name);//供应商
        scpShippingAdviceLine.put("sizes", rows[i].sizes);//尺寸
        scpShippingAdviceLine.put("weight", rows[i].weight);//重量

        power = power + (scpShippingAdviceLine.power * scpShippingAdviceLine.qty);
        qty = qty + parseInt(scpShippingAdviceLine.qty);
        free_qty = free_qty + parseInt(scpShippingAdviceLine.free_qty);
        scpShippingAdviceLineList.add(scpShippingAdviceLine);
        //回写基础订单明细的调拨库区
        $.queryService.createUpdate("tm_scp_shipping_advice_line").set("transfer_reservoir_area",aux.dest_location_name).eq("id",rows[i].id).update();
    }
    if (scpShippingAdviceLineList.length > 0) {
        $.queryService.batchInsert("tm_scp_shipping_advice_line", scpShippingAdviceLineList)
    }
    var total_mw = power/1000000;
    scpShppingAdviceHead.put("power", power)
    scpShppingAdviceHead.put("qty", qty)
    scpShppingAdviceHead.put("free_qty", free_qty)
    scpShppingAdviceHead.put("total_mw", total_mw)
    $.queryService.update("tm_scp_shipping_advice", scpShppingAdviceHead, "power", "qty", "free_qty", "total_mw");

    var email_list=common.arrayList()
    var user_list=common.arrayList()
    user_list.add(aux.transfer_inland_user)//物流创建人
    user_list.add($.userName)//发起人
    var userData = $.queryService.select("user").in("user_gid", user_list).findAll("email");
    userData.forEach(function (uer){
        if(!common.isNullOrEmpty(uer.email)){
            email_list.add(uer.email)
        }
    })
    /*var inland_emails=$.queryService.select("md_base_data").eq("query_type","国内物流运输").findAll()
    logmsg("=======查到的国内固定邮件为"+inland_emails)
    if(inland_emails.size()>0){
        inland_emails.forEach(function (email){
            email_list.add(email.des)
        })
    }*/
    common.send_transfer_scp_email($,scpShppingAdviceHead,scpShippingAdviceLineList,email_list,'新增')

    response.code = "none";
    response.message = "操作成功";
}

//发货通知明细--取消国内调拨发货通知
actions.cancel_transfer_inland_sp_for_scp_line = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //1、基础校验
    if (rows.length <= 0) {
        throw '请勾选至少一条数据操作'
    }

    var obl_id_list=common.arrayList()
    rows.forEach(function (row){
        obl_id_list.add(row.id)
    })
    var spl_list=$.queryService.select("tm_scp_shipping_advice_line").in("order_base_line_id", obl_id_list).findAll();
    var scp_head_id_list=common.arrayList()
    if(spl_list.size()>0){
        spl_list.forEach(function (spl){
            scp_head_id_list.add(spl.shipping_advice_id)
        })
    }
    if(scp_head_id_list.size()>0){
        //查询发货通知的状态
        var count=$.queryService.select("tm_scp_shipping_advice").in("id", scp_head_id_list).in("status","partial_released,released").count();
        if(count>0){
            throw '存在发货通知已发放的单据,无法取消'
        }
        var scp_heads=$.queryService.select("tm_scp_shipping_advice").in("id", scp_head_id_list).findAll()
        scp_heads.forEach(function (head){
            var email_list=common.arrayList()
            var user_list=common.arrayList()
            user_list.add(head.transfer_inland_user)//物流创建人
            user_list.add(head.insert_user)//发起人
            var userData = $.queryService.select("user").in("user_gid", user_list).findAll("email");
            userData.forEach(function (uer){
                if(!common.isNullOrEmpty(uer.email)){
                    email_list.add(uer.email)
                }
            })
            /*var inland_emails=$.queryService.select("md_base_data").eq("query_type","国内物流运输").findAll()
            logmsg("=======查到的国内固定邮件为"+inland_emails)
            if(inland_emails.size()>0){
                inland_emails.forEach(function (email){
                    email_list.add(email.des)
                })
            }*/
            var lines=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_id",head.id).findAll()
            common.send_transfer_scp_email($,head,lines,email_list,'取消')
        })
        //把对应的发货通知和明细删除，更新基础订单明细的调拨库区
        $.queryService.delete("tm_scp_shipping_advice").in("id", scp_head_id_list).execute()
        $.queryService.delete("tm_scp_shipping_advice_line").in("order_base_line_id", obl_id_list).execute();
        $.queryService.createUpdate("tm_scp_shipping_advice_line").in("id",obl_id_list).set("transfer_reservoir_area",null).update()
    }
    response.code = "none";
    response.message = "操作成功";
}
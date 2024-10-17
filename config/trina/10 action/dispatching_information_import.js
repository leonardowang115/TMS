function logmsg(msg) {
  common.getLogger("****************dispatching_information_import.js****************").info(msg);
}

// 陆运调度信息导入方法-logwire重写版
actions.dispatching_information_import = function($,namespace, request, response) {
  var rows = request.body.selectedRows
  var msg = common.arrayList()
  var wrong_delivery = common.arrayList();
  logmsg("=======rows=======" + rows);
  var interface_list = common.arrayList();

  if (_isNullOrEmpty(rows)) {
    throw '系统未读取到数据，请将导入的文件和系统提供的模板保持一致，删除无用的行或列';
  }
  for (var i = 0; i < rows.length; i++) {
    var header = rows[i].header;
    var shipment_xid = header.shipment_xid; //运单号
    var attribute9 = header.attribute9; //司机
    var attribute10 = header.attribute10; //联系方式
    var attribute11 = header.attribute11; //车牌
    var attribute_date2 = header.attribute_date2; //预计提货时间
    var attribute13 = header.attribute13; //集装箱号
    var total_ship_unit_count = header.total_ship_unit_count; //托数
    var attribute16 = header.attribute16; //铅封号
    var empty_container_finish_time = header.empty_container_finish_time; //实际提箱时间
    var empty_container_address = header.empty_container_address; //实际提箱地点
    interface_list.add(header);
    var insert_log_map=common.hashMap(
        "shipment_gid","TRINA."+shipment_xid,
        "attribute11",attribute11,
        "attribute9",attribute9,
        "attribute10",attribute10,
        "attribute13",attribute13,
        "attribute16",attribute16,
        "empty_container_finish_time",empty_container_finish_time,
        "empty_container_address",empty_container_address
    )

    // 1、校验
    // 1.1、运单号
    var is_inland = true; //是否国内
    var check_ship_list = common.arrayList();
    if (shipment_xid == null || shipment_xid == "" || shipment_xid == undefined) {
      msg.add("第" + (header._row_num+1) + "行的运单号不允许为空！");
      wrong_delivery.add(shipment_xid);
      continue;
    }else {
      // var check_ship_sql = "SELECT current_node,parcel_zone FROM SHIPMENT WHERE USER_DEFINED1_ICON_GID = 'TRINA.BS_NEW' AND SHIPMENT_GID = 'TRINA."+ shipment_xid +"'";
      // logmsg("=======check_ship_sql=======" + check_ship_sql);
      // var check_ship_list = $.queryService.jdbcTemplate.queryForList(check_ship_sql);
      check_ship_list = $.queryService.select("shipment_query").eq("shipment_gid","TRINA."+shipment_xid).findAll();
      if (check_ship_list.size() <= 0) {
        msg.add("第" + (header._row_num+1) + "行的运单号["+ shipment_xid +"]失效！");
        wrong_delivery.add(shipment_xid);
        continue;
      }
      // else {
      //   // 23-03-23 gaoyang 到厂及以后的节点，不能导入陆运调度信息
      //   if (!_isNullOrEmpty(check_ship_list[0].current_node) && check_ship_list[0].current_node != 'new' && check_ship_list[0].current_node != 'booking_commission' && check_ship_list[0].current_node != 'booking_confirmed' && check_ship_list[0].current_node != 'truck_vehicle_dispatching' && check_ship_list[0].current_node != 'empty_equipment_dispatched') {
      //     msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_xid +"]已到厂，不能导入调度信息");
      //     wrong_delivery.add(shipment_xid);
      //     continue;
      //   }
      // }
    }
    // 车牌集装箱不能同时为空
    if (_isNullOrEmpty(attribute11) && _isNullOrEmpty(attribute13)) {
      msg.add("第" + (header._row_num+1) + "车牌号和集装箱号不能同时为空");
      wrong_delivery.add(shipment_xid);
      continue;
    }
    if (_isNullOrEmpty(attribute_date2)) {
      msg.add("第" + (header._row_num+1) + "预计提货时间不能为空");
      wrong_delivery.add(shipment_xid);
      continue;
    }
    // 1.2、司机
    if (!_isNullOrEmpty(attribute9)) {
      if (/\s/.test(attribute9.toString())) {
        msg.add("第" + (header._row_num+1) + "行的[司机姓名/驾驶证号]存在空字符，请检查内容！");
        wrong_delivery.add(shipment_xid);
        continue;
      }
    }
    // 1.3、联系方式
    if (!_isNullOrEmpty(attribute10)) {
      if (/\s/.test(attribute10.toString())) {
        msg.add("第" + (header._row_num+1) + "行的[手机号]存在空字符，请检查内容！");
        wrong_delivery.add(shipment_xid);
        continue;
      }
    }
    // 1.4、车牌
    if (!_isNullOrEmpty(attribute11)) {
      if (/\s/.test(attribute11.toString())) {
        msg.add("第" + (header._row_num+1) + "行的[车牌号]存在空字符，请检查内容！");
        wrong_delivery.add(shipment_xid);
        continue;
      }
      if (!common.checkTruckNo(attribute11)) {
        msg.add("第" + (header._row_num+1) + "行的车牌不合规！");
        wrong_delivery.add(shipment_xid);
        continue;
      }
    }

    // 23-04-17 gaoyang 陆运调度导入更改为-派车、提空箱节点导入逻辑
    // 2、判断更新节点
    if (!_isNullOrEmpty(attribute11) && _isNullOrEmpty(attribute13)) {
      // 有车牌无集装箱-派车
      if (check_ship_list[0].attribute_number4 == '3') {
        msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_xid +"]'为海运运单,不能更新公路节点");
        wrong_delivery.add(shipment_xid);
        continue;
      }else {
        var aux = common.hashMap();
        aux.put("bl_event_code","truck_vehicle_dispatching");
        aux.put("current_node",check_ship_list[0].current_node);
        aux.put("car_number",attribute11);  //车牌号
        aux.put("driver",attribute9); //司机
        aux.put("driver_tel",attribute10); //司机电话
        // aux.put("plan_arrival_time",(_isNullOrEmpty(attribute_date2) ? null : common.getDateStr(attribute_date2.toString()))); //预计到厂时间
        aux.put("attribute_date2",attribute_date2); //预计提货时间
        common.sp_update_progress($,check_ship_list,aux,"import");
      }
    }else if (_isNullOrEmpty(attribute11) && !_isNullOrEmpty(attribute13)) {
      // 无车牌有集装箱-提空箱
      if (check_ship_list[0].attribute_number4 == '3') {
        msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_xid +"]'为海运运单,不能更新公路节点");
        wrong_delivery.add(shipment_xid);
        continue;
      }else {
        var aux1 = common.hashMap();
        aux1.put("bl_event_code","empty_equipment_dispatched");
        aux1.put("container_no",attribute13);  //箱号
        aux1.put("lead_seal_number",attribute16); //封号
        aux1.put("empty_container_address",empty_container_address); //提箱地点
        aux1.put("estimated_pickup_time",empty_container_finish_time); //提箱时间
        common.sp_update_progress($,check_ship_list,aux1,"import");
      }
    }else {
      // 有车牌有集装箱-派车+提空箱
      if (check_ship_list[0].attribute_number4 == '3') {
        msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_xid +"]'为海运运单,不能更新公路节点");
        wrong_delivery.add(shipment_xid);
        continue;
      }else {
        // 派车
        var aux = common.hashMap();
        aux.put("bl_event_code","truck_vehicle_dispatching");
        aux.put("current_node",check_ship_list[0].current_node);
        aux.put("car_number",attribute11);  //车牌号
        aux.put("driver",attribute9); //司机
        aux.put("driver_tel",attribute10); //司机电话
        // aux.put("plan_arrival_time",(_isNullOrEmpty(attribute_date2) ? null : common.getDateStr(attribute_date2.toString()))); //预计到厂时间
        aux.put("attribute_date2",attribute_date2); //预计到厂时间
        common.sp_update_progress($,check_ship_list,aux,"import");
        // 提空箱
        var aux1 = common.hashMap();
        aux1.put("bl_event_code","empty_equipment_dispatched");
        aux1.put("container_no",attribute13);  //箱号
        aux1.put("lead_seal_number",attribute16); //封号
        aux1.put("empty_container_address",empty_container_address); //提箱地点
        aux1.put("estimated_pickup_time",empty_container_finish_time); //提箱时间
        for (var k = 0; k < check_ship_list.length; k++) {
          check_ship_list[k].current_node = 'truck_vehicle_dispatching';
        }
        common.sp_update_progress($,check_ship_list,aux1,"import");
      }
    }
    //$.queryService.insert("bs_dispatch_change_log",insert_log_map);
    //更新托盘数
    if (!common.isNullOrEmpty(total_ship_unit_count)){
      $.queryService.createUpdate("shipment").eq("shipment_gid","TRINA."+shipment_xid).eq("parcel_zone","国内组件").set("total_ship_unit_count",total_ship_unit_count).update();
      var equipments=$.queryService.select("shipment").eq("shipment_gid","TRINA."+shipment_xid).eq("parcel_zone","国内组件").findAll("first_equipment_group_gid","total_ship_unit_count")
      if (equipments.length && equipments[0].first_equipment_group_gid && equipments[0].first_equipment_group_gid.indexOf("按托")>=0){
        //车型为按托类型的更新了托盘数重新计算运单费用
        try {
          logmsg("=========运单号为"+shipment_xid)
          common.recalculate_shipment_cost($, "TRINA."+shipment_xid)
        } catch (e) {
          logmsg("===========重新计算运单费用报错"+e)
        }
      }
    }

  }

  // 返回信息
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

// // 2、更新数据
// var update_sql = "update shipment ship1 set " +
//                 "ship1.ATTRIBUTE9 = case when '"+ attribute9 +"' = 'null' then ship1.ATTRIBUTE9  else '"+ attribute9 +"'  end, "+
//                 "ship1.ATTRIBUTE10= case when '"+ attribute10 +"' = 'null' then ship1.ATTRIBUTE10 else  '"+ attribute10 +"'  end, "+
//                 "ship1.ATTRIBUTE11= case when '"+ attribute11 +"' = 'null' then ship1.ATTRIBUTE11 else  upper('"+ attribute11 +"')  end, "+
//                 "ship1.ATTRIBUTE13= case when '"+ attribute13 +"' = 'null' then ship1.ATTRIBUTE13 else  upper('"+ attribute13 +"')  end, "+
//                 "ship1.TOTAL_SHIP_UNIT_COUNT= case when '"+ total_ship_unit_count +"' = 'null' then ship1.TOTAL_SHIP_UNIT_COUNT else  "+ total_ship_unit_count +"  end, "+
//                 "ship1.ATTRIBUTE16= case when '"+ attribute16 +"' = 'null' then ship1.ATTRIBUTE16 else  upper('"+ attribute16 +"')  end, "+
//                 "ship1.empty_container_address= case when '"+ empty_container_address +"' = 'null' then ship1.empty_container_address else  upper('"+ empty_container_address +"')  end, "+
//                 "ship1.empty_container_finish_time= case when '"+ empty_container_finish_time +"' = 'null' then ship1.empty_container_finish_time else to_date('"+ (_isNullOrEmpty(empty_container_finish_time) ? empty_container_finish_time : common.getDateStr(empty_container_finish_time.toString())) +"','yyyy-mm-dd hh24:mi:ss') - 1/3  end, "+
//                 "ship1.ATTRIBUTE_DATE2= case when '"+ attribute_date2 +"' = 'null' then ship1.ATTRIBUTE_DATE2 else to_date('"+ (_isNullOrEmpty(attribute_date2) ? attribute_date2 : common.getDateStr(attribute_date2.toString())) +"','yyyy-mm-dd hh24:mi:ss') - 1/3  end, "+
//                 "ATTRIBUTE_DATE4 = "+
//    "(select to_date('"+ common.getDateStr(attribute_date2.toString()) +"','yyyy-mm-dd hh24:mi:ss')  - 1/3 + "+
//            "(select (case "+
//                      "when (SELECT MIN(SOURCE_ZONE2) "+
//                             " FROM X_LANE "+
//                             "WHERE SOURCE_LOCATION_GID = "+
//                             "      ship.SOURCE_LOCATION_GID "+
//                             "  AND DEST_LOCATION_GID = "+
//                             "      ship.DEST_LOCATION_GID "+
//                             "  AND SOURCE_ZONE1 = '时效基础数据' "+
//                             "  AND SOURCE_ZONE4 = '1') <> 0 then "+
//                       "(SELECT MIN(SOURCE_ZONE2) "+
//                         " FROM X_LANE "+
//                         "WHERE SOURCE_LOCATION_GID = "+
//                         "      ship.SOURCE_LOCATION_GID "+
//                         "  AND DEST_LOCATION_GID = ship.DEST_LOCATION_GID "+
//                         "  AND SOURCE_ZONE1 = '时效基础数据' "+
//                         "  AND SOURCE_ZONE4 = '1') "+
//                      "else "+
//                       "(SELECT NVL(MIN(SOURCE_ZONE2), 0) "+
//                       "   FROM X_LANE "+
//                       "  WHERE SOURCE_CITY = l1.city "+
//                       "    AND DEST_CITY = l2.city "+
//                       "    AND SOURCE_ZONE1 = '时效基础数据' "+
//                       "    AND SOURCE_ZONE4 = '1') "+
//                    "end) "+
//               "from shipment ship "+
//               "left join location l1 "+
//               "  on l1.location_gid = ship.source_location_gid "+
//               "left join location l2 "+
//               "  on l2.location_gid = ship.dest_location_gid "+
//              "where ship.shipment_gid = ship1.shipment_gid ) "+
//       "from shipment ship2 "+
//      "where ship2.shipment_gid = ship1.shipment_gid ) "+
// "where ship1.shipment_gid in (select shipment_gid from order_movement where order_release_gid in (select order_release_gid from order_movement where shipment_gid = 'TRINA."+ shipment_xid +"'))";
// logmsg("=======update_sql=======" + update_sql);
// $.queryService.jdbcTemplate.update(update_sql)

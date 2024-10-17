function logmsg(msg){
  common.getLogger("********scp_basedata.js********").info(msg)
}

eventHandlers.containerTypeMainQueryInsertBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====containerTypeMainQueryInsertBefore===data==========" + data);

  var code = data.header.code;
  var name = data.header.name;

  //校验编码和名称是否存在
  var check_list = $.queryService.select("container_type_mainQuery").eq("code",code).findAll();
  if (check_list.size() > 0) {
    throw '编码:[' + code + ']已存在';
  }
  var check_list = $.queryService.select("container_type_mainQuery").eq("name",name).findAll();
  if (check_list.size() > 0) {
    throw '名称:[' + name + ']已存在';
  }
}


eventHandlers.shipmentCabinAllowanceQueryInsertBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====shipmentCabinAllowanceQueryInsertBefore===data==========" + data);
  var shipping_company = data.header.shipping_company;
  var approx = data.header.approx;
  var route = data.header.route;
  var pol = data.header.pol;
  var pod = data.header.pod;
  var start_time = data.header.start_time;
  var end_time = data.header.end_time;
  var start_time1 = (new Date(start_time)).getTime();
  var end_time1 = (new Date(end_time)).getTime();

  //校验时间
  if(start_time1 > end_time1 || start_time1 == end_time1){
    throw '开始时间不能晚于或等于结束时间'
  }

  //校验已有数据是否存在有效时间区间交叉
  var check_list = $.queryService.select("shipment_cabin_allowanceQuery")
  .eq("shipping_company",shipping_company)
  .eq("approx",approx)
  .eq("route",route)
  .eq("pol",pol)
  .eq("pod",pod)
  .findAll();
  logmsg("=====check_list========" + check_list);
  if (check_list.size() > 0) {
    for (var i = 0; i < check_list.length; i++) {
      //获取已有数据的有效日期区间时间戳
      logmsg("=====check_list[i]========" + check_list[i]);
      var start_time_check = check_list[i].start_time;
      var end_time_check = check_list[i].end_time;
      var start_time_check1 = (new Date(start_time_check)).getTime()
      var end_time_check1 = (new Date(end_time_check)).getTime()

      if (start_time1 == start_time_check1) {
        throw '新建的开始时间不能和已经存在的开始时间相同';
      }else if (start_time1 < start_time_check1) {
        if (end_time1 > start_time_check1) {
          throw '新建的开始时间不能晚于已经存在的结束时间';
        }
      }else {
        if (start_time1 < end_time_check1) {
          throw '新建的结束时间不能晚于已经存在开始时间';
        }
      }
    }
  }
}

eventHandlers.shipmentCabinAllowanceQueryUpdateBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====shipmentCabinAllowanceQueryInsertBefore===data==========" + data);

  var id = data.header.id;
  var shipping_company = data.header.shipping_company;
  var approx = data.header.approx;
  var route = data.header.route;
  var pol = data.header.pol;
  var pod = data.header.pod;
  var start_time = data.header.start_time;
  var end_time = data.header.end_time;
  var start_time1 = (new Date(start_time)).getTime();
  var end_time1 = (new Date(end_time)).getTime();

  //校验时间
  if(start_time1 > end_time1 || start_time1 == end_time1){
    throw '开始时间不能晚于或等于结束时间'
  }

  //校验船公司、约号、航线、POL、POD
  var check_list = $.queryService.select("shipment_cabin_allowanceQuery")
  .eq("shipping_company",shipping_company)
  .eq("approx",approx)
  .eq("route",route)
  .eq("pol",pol)
  .eq("pod",pod)
  .ne("id",id).findAll();
  if (check_list.size() > 0) {
    for (var i = 0; i < check_list.length; i++) {
      //获取已有数据的有效日期区间时间戳
      logmsg("=====check_list[i]========" + check_list[i]);
      var start_time_check = check_list[i].start_time;
      var end_time_check = check_list[i].end_time;
      var start_time_check1 = (new Date(start_time_check)).getTime()
      var end_time_check1 = (new Date(end_time_check)).getTime()

      if (start_time1 == start_time_check1) {
        throw '修改后开始时间不能和已经存在的开始时间相同';
      }else if (start_time1 < start_time_check1) {
        if (end_time1 > start_time_check1) {
          throw '修改后的开始时间不能晚于已经存在的结束时间';
        }
      }else {
        if (start_time1 < end_time_check1) {
          throw '修改后的结束时间不能晚于已经存在开始时间';
        }
      }
    }
  }
}

// 车辆装载配置插入前
eventHandlers.modelLoadConfigQueryInsertBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====modelLoadConfigQueryInsertBefore===data==========" + data);

  var equipment_group_gid = data.header.equipment_group_gid;
  var equipment_group_xid = data.header.equipment_group_xid;
  var packaged_item_gid = data.header.packaged_item_gid;
  var packaged_item_xid = data.header.packaged_item_xid;

  //校验编码和名称是否存在
  var check_list = $.queryService.select("model_load_configQuery").eq("equipment_group_xid",equipment_group_xid).eq("packaged_item_xid",packaged_item_xid).findAll();
  if (check_list.size() > 0) {
    throw '车型['+ equipment_group_xid +']+产品['+ packaged_item_xid +']已维护，请不要重复新增'
  }
}

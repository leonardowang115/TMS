function logmsg(msg) {
    common.getLogger("**********schedule.js**********").info(msg);
}




//支架国内订单-批量调度
actions.inland_batch_scheduling = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("======选中的数据为"+common.toJson(rows))
    rows.forEach(function (row) {
        //校验字段信息
        common.check_inland_batch_schedule($,row)
        //分别生成运单
        common.inland_generate_shipment($,row)
        //更新调度状态
        $.queryService.createUpdate("tms_order_release").eq("order_release_gid", row.order_release_gid)
            .set("user_defined2_icon_gid", "TRINA.OR_PLANNED").update()
    })
    response.message='调度完成'
    response.code = "none";
}
//国内订单生成运单的公共方法
common.inland_generate_shipment=function ($,row) {
    var shipment_list=common.arrayList()
    var shipment_map=common.hashMap()
    var shipment_xid = "S"+$.businessNumberService.generateByCode("tms_shipment_xid");
    shipment_map=common.generate_shipment_body($,row)
    shipment_map.put("shipment_gid","TRINA."+shipment_xid)
    shipment_map.put("shipment_xid",shipment_xid)
    if (row.fixed_itinerary_gid=='1LEG'){
        //生成一段
        shipment_map.put("shipment_type","1")
        shipment_map.put("source_location_gid","TRINA."+row.source_location_xid)
        shipment_map.put("source_location_xid",row.source_location_xid)
        shipment_map.put("source_location_province",row.source_location_province)
        shipment_map.put("source_location_city",row.source_location_city)
        shipment_map.put("source_location_desc",row.source_location_address)
        shipment_map.put("source_location_country",row.source_location_country)
        shipment_map.put("dest_location_gid","TRINA."+row.dest_location_xid)
        shipment_map.put("dest_location_xid",row.dest_location_xid)
        shipment_map.put("dest_location_province",row.dest_location_province)
        shipment_map.put("dest_location_city",row.dest_location_city)
        shipment_map.put("dest_location_desc",row.dest_location_desc)
        shipment_map.put("dest_location_country",row.dest_location_country)
        shipment_map.put("pol",row.pol)
        shipment_map.put("pol_gid",row.pol_gid)
        shipment_map.put("pod",row.pod)
        shipment_map.put("pod_gid",row.pod_gid)
        shipment_map.put("or_remark",row.remark)
        shipment_list.add(shipment_map)
    }
    logmsg("======生成的国内运单列表为"+common.toJson(shipment_list))
    $.queryService.batchInsert("tms_shipment", shipment_list);
}
//构造运单的公共方法
common.generate_shipment_body=function($,row){
    var shipment_map=common.hashMap()
    shipment_map.put("order_release_gid",row.order_release_gid)
    shipment_map.put("clearing_company",row.clearing_company)
    shipment_map.put("channel",row.channel)
    shipment_map.put("project_id",row.project_id)
    shipment_map.put("project_name",row.project_name)
    shipment_map.put("total_mw",row.total_mw)
    shipment_map.put("pi_number",row.pi_number)
    shipment_map.put("supplier",row.supplier)
    shipment_map.put("supplier_gid",row.supplier_gid)
    shipment_map.put("servprov_gid",row.servprov_gid)
    shipment_map.put("servprov_xid",row.servprov_xid)
    shipment_map.put("bl_no",row.bl_no)
    shipment_map.put("transport_mode",row.transport_mode)
    shipment_map.put("cost_center",row.cost_center)
    shipment_map.put("eflow",row.eflow)
    shipment_map.put("order_type",row.order_type)
    shipment_map.put("business_type",row.business_type)
    shipment_map.put("early_pickup_date",row.early_pickup_date)
    shipment_map.put("project_manager",row.project_manager)
    shipment_map.put("equipment_group_gid",row.equipment_group_gid)
    shipment_map.put("land_rate_id",row.land_rate_id)
    shipment_map.put("land_rate_remark",row.land_rate_remark)
    shipment_map.put("land_rate_label",row.land_rate_label)
    shipment_map.put("budget_number",row.budget_number)
    shipment_map.put("is_rate_bs",row.is_rate_bs)
    shipment_map.put("currency",'CNY')
    shipment_map.put("cost_center_attribute",row.cost_center_attribute)
    shipment_map.put("goods_info",row.goods_info)
    shipment_map.put("pallets",row.pallets)
    shipment_map.put("weight_per_pallets",row.weight_per_pallets)
    shipment_map.put("volume_per_pallets",row.volume_per_pallets)
    shipment_map.put("lwh_per_pallets",row.lwh_per_pallets)
    shipment_map.put("total_gross_weight",row.total_gross_weight)
    shipment_map.put("total_gross_volume",row.total_gross_volume)
    return shipment_map
}
//支架订单确认
actions.support_or_confirm = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var update_list = common.arrayList();
  var success_list = common.arrayList(); //校验通过
  var error1_list = common.arrayList(); //订单已确认
  var error2_list = common.arrayList(); //订单已调度
  var error_message = '';

  for (var i = 0; i < rows.length; i++) {
    // 1、状态校验
    if (rows[i].user_defined1_icon_gid == 'TRINA.OR_CONFIRMED') {
      error1_list.add(rows[i].order_release_xid);
      continue;
    }
    if (rows[i].user_defined2_icon_gid == 'TRINA.OR_PLANNED') {
      error2_list.add(rows[i].order_release_xid);
      continue;
    }
    // 2、车型/箱型、运输方式校验
    if (_isNullOrEmpty(rows[i].equipment_group_gid)) {
      error_message = error_message + '订单['+ rows[i].order_release_xid +']的车型/箱型为空，无法确认;'
      continue;
    }
    if (_isNullOrEmpty(rows[i].transport_mode)) {
      error_message = error_message + '订单['+ rows[i].order_release_xid +']的运输方式为空，无法确认;'
      continue;
    }
    // 3、订单类型、运输方式、箱型/车型、国际贸易条款、提货地、目的地、国际起运港、校验及分段
    if (rows[i].order_type == '国内支架') {
      // 3.1、国内支架为一段
      rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
      rows[i].fixed_itinerary_gid = '1LEG';
      success_list.add(rows[i].order_release_xid);
      update_list.add(rows[i]);
    }else if (rows[i].order_type == '国际支架'){
      // 国际支架贸易条款非空校验
      if (_isNullOrEmpty(rows[i].inco_term_gid)) {
        error_message = error_message + '订单['+ rows[i].order_release_xid +']的贸易条款为空，无法确认;'
        continue;
      }
      if (rows[i].transport_mode == '陆运') {
        // 3.2、陆运为一段
        rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
        rows[i].fixed_itinerary_gid = '1LEG';
        success_list.add(rows[i].order_release_xid);
        update_list.add(rows[i]);
      }else if (rows[i].equipment_group_gid == 'TRINA.LCL' ||rows[i].equipment_group_gid == 'TRINA.AIR') {
        // 3.3、空运/拼柜为一段
        rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
        rows[i].fixed_itinerary_gid = '1LEG';
        success_list.add(rows[i].order_release_xid);
        update_list.add(rows[i]);
      }else if (rows[i].inco_term_gid.toString().indexOf('F')==0){
        // 3.4、F条款为一段
        rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
        rows[i].fixed_itinerary_gid = '1LEG';
        success_list.add(rows[i].order_release_xid);
        update_list.add(rows[i]);
      }else if (rows[i].inco_term_gid.toString().indexOf('D')==0) {
        // 3.5、D条款为三段
        rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
        rows[i].fixed_itinerary_gid = '2LEG';
        success_list.add(rows[i].order_release_xid);
        update_list.add(rows[i]);
      }else {
        // 3.6、其他为两段
        rows[i].user_defined1_icon_gid = 'TRINA.OR_CONFIRMED';
        rows[i].fixed_itinerary_gid = '2LEG';
        success_list.add(rows[i].order_release_xid);
        update_list.add(rows[i]);
      }
    }else {
      error_message = error_message + '订单['+ rows[i].order_release_xid +']的订单类型错误，无法确认;'
      continue;
    }
  }

  if (update_list.length <= 0) {
    var message='操作失败：'
    if (error1_list.length > 0) {
      message = message + '订单' + error1_list + '已确认，无法重复确认；'
    }
    if (error2_list.length > 0) {
      message = message + '订单' + error2_list + '已调度，无法确认；'
    }
    if (error_message != '') {
      message = message + error_message;
    }
    response.message = message;
    response.code = "error";
  }else {
    $.queryService.batchUpdate("tms_order_release",update_list,"user_defined1_icon_gid","fixed_itinerary_gid");
    var message='操作成功';
    var code = "none";
    if (error1_list.length > 0 || error2_list.length > 0 || error_message != '') {
      message = '订单' + success_list + '确认成功';
      code = 'error';
      if (error1_list.length > 0) {
        message = message + '订单' + error1_list + '已确认，无法重复确认；'
      }
      if (error2_list.length > 0) {
        message = message + '订单' + error2_list + '已调度，无法确认；'
      }
      if (error_message != '') {
        message = message + error_message;
      }
    }
    response.message = message;
    response.code = code;
  }
}
//支架订单取消确认
actions.support_or_confirm_cancel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var update_list = common.arrayList();
  var success_list = common.arrayList(); //校验通过
  var error1_list = common.arrayList(); //订单未确认
  var error2_list = common.arrayList(); //订单已调度
  var error3_list = common.arrayList(); //已生成运单

  for (var i = 0; i < rows.length; i++) {
    // 1、校验订单确认状态和批量调度状态
    if (rows[i].user_defined1_icon_gid != 'TRINA.OR_CONFIRMED') {
      error1_list.add(rows[i].order_release_xid);
      continue;
    }
    if (rows[i].user_defined2_icon_gid == 'TRINA.OR_PLANNED') {
      error2_list.add(rows[i].order_release_xid);
      continue;
    }
    // 2、校验是否已生成运单
    var shipment_list = $.queryService.select("tms_shipment").eq("order_release_gid",rows[i].order_release_gid).findAll("shipment_gid");
    if (shipment_list.length > 0) {
      error3_list.add(rows[i].order_release_xid);
      continue;
    }
    // 3、构造更新数据
    rows[i].user_defined1_icon_gid = 'TRINA.OR_CANCEL';
    success_list.add(rows[i].order_release_xid);
    update_list.add(rows[i]);
  }
  if (update_list.length <= 0) {
    var message='操作失败：'
    if (error1_list.length > 0) {
      message = message + '订单' + error1_list + '未确认，无法取消确认；'
    }
    if (error2_list.length > 0) {
      message = message + '订单' + error2_list + '已调度，无法取消确认；'
    }
    if (error3_list.length > 0) {
      message = message + '订单' + error3_list + '已生成运单，无法取消确认；'
    }
    response.message = message;
    response.code = "error";
  }else {
    $.queryService.batchUpdate("tms_order_release",update_list,"user_defined1_icon_gid");
    var message='操作成功';
    var code = "none";
    if (error1_list.length > 0 || error2_list.length > 0 || error3_list.length > 0) {
      message = '订单' + success_list + '确认成功';
      code = 'error';
      if (error1_list.length > 0) {
        message = message + '订单' + error1_list + '未确认，无法取消确认；'
      }
      if (error2_list.length > 0) {
        message = message + '订单' + error2_list + '已调度，无法取消确认；'
      }
      if (error3_list.length > 0) {
        message = message + '订单' + error3_list + '已生成运单，无法取消确认；'
      }
    }
    response.message = message;
    response.code = code;
  }
}

//支架国际订单-批量调度
actions.oversea_batch_scheduling = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    rows.forEach(function (row) {
        //字段校验
        common.check_oversea_batch_schedule($,row)
        //生成运单
        common.oversea_generate_shipment($,row)
        //更新调度状态
        $.queryService.createUpdate("tms_order_release").eq("order_release_gid", row.order_release_gid)
            .set("user_defined2_icon_gid", "TRINA.OR_PLANNED").update()
    })
    response.message='调度完成'
    response.code = "none";
}
//国际订单生成运单的公共方法
common.oversea_generate_shipment=function ($,row) {
    var shipment_list=common.arrayList()
    var shipment_map=common.hashMap()
    var shipment_xid = "S"+$.businessNumberService.generateByCode("tms_shipment_xid");
    shipment_map=common.generate_oversea_shipment_body($,row)
    shipment_map.put("shipment_gid","TRINA."+shipment_xid)
    shipment_map.put("shipment_xid",shipment_xid)
    if (row.fixed_itinerary_gid=='1LEG'){
        //生成一段
        shipment_map.put("shipment_type","1")
        //F条款币种设置为人民币
        if (row.inco_term_gid && row.inco_term_gid.indexOf("F")==0){
            shipment_map.put("currency","CNY")
        }else{
            shipment_map.put("currency","USD")
        }
        shipment_map.put("source_location_province",row.source_location_province)
        shipment_map.put("source_location_city",row.source_location_city)
        shipment_map.put("source_location_desc",row.source_location_address)
        shipment_map.put("source_location_country",row.source_location_country)
        shipment_list.add(shipment_map)
    }else if(row.fixed_itinerary_gid=='2LEG'){
        //生成两段
        shipment_map.put("shipment_type","2")
        shipment_map.put("source_location_gid","TRINA."+row.source_location_xid)
        shipment_map.put("source_location_xid",row.source_location_xid)
        shipment_map.put("source_location_province",row.source_location_province)
        shipment_map.put("source_location_city",row.source_location_city)
        shipment_map.put("source_location_desc",row.source_location_address)
        shipment_map.put("source_location_country",row.source_location_country)
        shipment_map.put("dest_location_gid","TRINA."+row.pol)
        shipment_map.put("dest_location_xid",row.pol)
        shipment_map.put("currency",'CNY')
        if (!common.isNullOrEmpty(row.tc_servprov_xid)){
            //订单拖车段承运商不为空时,拖车段运单承运商使用拖车承运商
            shipment_map.put("servprov_gid","TRINA."+row.tc_servprov_xid)
        }
        shipment_list.add(shipment_map)
        var shipment_map2=common.generate_oversea_shipment_body($,row)
        shipment_xid = "S"+$.businessNumberService.generateByCode("tms_shipment_xid");
        shipment_map2.put("shipment_gid","TRINA."+shipment_xid)
        shipment_map2.put("shipment_xid",shipment_xid)
        shipment_map2.put("shipment_type","3")
        shipment_map2.put("source_location_gid","TRINA."+row.pol)
        shipment_map2.put("source_location_xid",row.pol)
        shipment_map2.put("dest_location_gid","TRINA."+row.pod)
        shipment_map2.put("dest_location_xid",row.pod)
        shipment_map2.put("currency","USD")
        shipment_list.add(shipment_map2)
    }else if(row.fixed_itinerary_gid=='3LEG'){
        //生成三段
        shipment_map.put("shipment_type","2")
        shipment_map.put("source_location_gid","TRINA."+row.source_location_xid)
        shipment_map.put("source_location_xid",row.source_location_xid)
        shipment_map.put("source_location_province",row.source_location_province)
        shipment_map.put("source_location_city",row.source_location_city)
        shipment_map.put("source_location_desc",row.source_location_address)
        shipment_map.put("source_location_country",row.source_location_country)
        shipment_map.put("dest_location_gid","TRINA."+row.pol)
        shipment_map.put("dest_location_xid",row.pol)
        shipment_map.put("currency",'CNY')
        if (!common.isNullOrEmpty(row.tc_servprov_xid)){
            //订单拖车段承运商不为空时,拖车段运单承运商使用拖车承运商
            shipment_map.put("servprov_gid","TRINA."+row.tc_servprov_xid)
        }
        shipment_list.add(shipment_map)
        var shipment_map2=common.generate_oversea_shipment_body($,row)
        shipment_xid = "S"+$.businessNumberService.generateByCode("tms_shipment_xid");
        shipment_map2.put("shipment_gid","TRINA."+shipment_xid)
        shipment_map2.put("shipment_xid",shipment_xid)
        shipment_map2.put("shipment_type","3")
        shipment_map2.put("source_location_gid","TRINA."+row.pol)
        shipment_map2.put("source_location_xid",row.pol)
        shipment_map2.put("dest_location_gid","TRINA."+row.pod)
        shipment_map2.put("dest_location_xid",row.pod)
        shipment_map2.put("currency","USD")
        shipment_list.add(shipment_map2)
        var shipment_map3=common.generate_oversea_shipment_body($,row)
        shipment_xid = "S"+$.businessNumberService.generateByCode("tms_shipment_xid");
        shipment_map3.put("shipment_gid","TRINA."+shipment_xid)
        shipment_map3.put("shipment_xid",shipment_xid)
        shipment_map3.put("shipment_type","4")
        shipment_map3.put("source_location_gid","TRINA."+row.pod)
        shipment_map3.put("source_location_xid",row.pod)
        shipment_map3.put("dest_location_gid","TRINA."+row.dest_location_xid)
        shipment_map3.put("dest_location_xid",row.dest_location_xid)
        shipment_map3.put("dest_location_province",row.dest_location_province)
        shipment_map3.put("dest_location_city",row.dest_location_city)
        shipment_map3.put("dest_location_desc",row.dest_location_address)
        shipment_map3.put("dest_location_country",row.dest_location_country)
        shipment_map3.put("currency","USD")
        shipment_list.add(shipment_map3)
    }
    logmsg("======生成的国际运单列表为"+common.toJson(shipment_list))
    $.queryService.batchInsert("tms_shipment", shipment_list);
    //生成运单之后分别计费
    // common.trina_bms($,shipment_list);
}
//国际运单体公共方法
common.generate_oversea_shipment_body=function ($,row) {
    var shipment_map=common.hashMap()
    shipment_map.put("order_release_gid",row.order_release_gid)
    shipment_map.put("clearing_company",row.clearing_company)
    shipment_map.put("channel",row.channel)
    shipment_map.put("project_id",row.project_id)
    shipment_map.put("project_name",row.project_name)
    shipment_map.put("module_type",row.module_type)
    shipment_map.put("sales_area",row.sales_area)
    shipment_map.put("total_mw",row.total_mw)
    shipment_map.put("dest_location_gid","TRINA."+row.dest_location_xid)
    shipment_map.put("dest_location_xid",row.dest_location_xid)
    shipment_map.put("pi_number",row.pi_number)
    shipment_map.put("sub_pi_number",row.sub_pi_number)
    shipment_map.put("supplier",row.supplier)
    shipment_map.put("supplier_gid",row.supplier_gid)
    shipment_map.put("servprov_gid",row.servprov_gid)
    shipment_map.put("servprov_xid",row.servprov_xid)
    shipment_map.put("source_location_xid",row.source_location_xid)
    shipment_map.put("source_location_gid",row.source_location_gid)
    shipment_map.put("bl_no",row.bl_no)
    shipment_map.put("booking_no",row.booking_no)
    shipment_map.put("transport_mode",row.transport_mode)
    shipment_map.put("cost_center",row.cost_center)
    shipment_map.put("eflow",row.eflow)
    shipment_map.put("order_type",row.order_type)
    shipment_map.put("business_type",row.business_type)
    shipment_map.put("early_pickup_date",row.early_pickup_date)
    shipment_map.put("project_manager",row.project_manager)
    shipment_map.put("equipment_group_gid",row.equipment_group_gid)
    shipment_map.put("multimodal_transport",row.multimodal_transport)
    shipment_map.put("inco_term_gid",row.inco_term_gid)
    shipment_map.put("pol",row.pol)
    shipment_map.put("pol_gid",row.pol_gid)
    shipment_map.put("pod",row.pod)
    shipment_map.put("pod_gid",row.pod_gid)
    shipment_map.put("inspection_number",row.inspection_number)
    shipment_map.put("trailer_rate_id",row.trailer_rate_id)
    shipment_map.put("trailer_rate_remark",row.trailer_rate_remark)
    shipment_map.put("trailer_rate_label",row.trailer_rate_label)
    shipment_map.put("ocean_rate_id",row.ocean_rate_id)
    shipment_map.put("ocean_rate_remark",row.ocean_rate_remark)
    shipment_map.put("ocean_rate_label",row.ocean_rate_label)
    shipment_map.put("local_charge_rate_id",row.local_charge_rate_id)
    shipment_map.put("local_charge_rate_remark",row.local_charge_rate_remark)
    shipment_map.put("local_charge_rate_label",row.local_charge_rate_label)
    shipment_map.put("budget_number",row.budget_number)
    shipment_map.put("is_rate_bs",row.is_rate_bs)
    shipment_map.put("cost_center_attribute",row.cost_center_attribute)
    shipment_map.put("or_remark",row.remark)
    shipment_map.put("goods_info",row.goods_info)
    shipment_map.put("pallets",row.pallets)
    shipment_map.put("weight_per_pallets",row.weight_per_pallets)
    shipment_map.put("volume_per_pallets",row.volume_per_pallets)
    shipment_map.put("lwh_per_pallets",row.lwh_per_pallets)
    shipment_map.put("total_gross_weight",row.total_gross_weight)
    shipment_map.put("total_gross_volume",row.total_gross_volume)
    return shipment_map
}
//国际订单批量调度字段校验
common.check_oversea_batch_schedule=function ($,row) {
    var attribute_map=common.hashMap(
        "clearing_company","结算公司",
        "channel","销售类型",
        "sales_area","销售区域",
        "module_type","产品型号",
        "multimodal_transport","多式联运",
        "inco_term_gid","贸易条款",
        "source_location_xid","提货地点",
        "servprov_gid","承运商",
        "early_pickup_date","预计提货时间",
        "bl_no","提单号",
        "transport_mode","运输方式",
        "cost_center","成本中心",
        "order_type","订单类型",
        "business_type","业务类型"
    )
    attribute_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(row[key])){
            throw '订单号:'+row.order_release_xid+value+"不能为空"
        }
    })
    //有项目号校验pi和sub_pi必填
    if (!common.isNullOrEmpty(row.project_id)){
        if (common.isNullOrEmpty(row.pi_number)){
            throw '订单号:'+row.order_release_xid+"PI不能为空"
        }else if(common.isNullOrEmpty(row.sub_pi_number)){
            throw '订单号:'+row.order_release_xid+"SUB_PI不能为空"
        }
    }
    if (row.fixed_itinerary_gid!='1LEG' && row.fixed_itinerary_gid!='2LEG' && row.fixed_itinerary_gid!='3LEG'){
        throw '订单号:'+row.order_release_xid+"线路填写有误,请检查"
    }
    if (row.transport_mode=='陆运'){
        //不用校验费率和计费
    }else if(row.inco_term_gid.toString().indexOf('F')==0){
        //F条款
        if (common.isNullOrEmpty(row.trailer_rate_id)){
            throw '订单号:'+row.order_release_xid+"拖车费率不能为空"
        }
    }else if((row.equipment_group_gid == 'TRINA.LCL' || row.equipment_group_gid == 'TRINA.AIR')){
        if(common.isNullOrEmpty(row.ocean_rate_id)){
            throw '订单号:'+row.order_release_xid+"海运费率不能为空"
        }
    }else{
        var attribute_map1=common.hashMap(
            "trailer_rate_id","拖车费率",
            "ocean_rate_id","海运费率",
            "local_charge_rate_id","local charge费率"
        )
        attribute_map1.forEach(function (key,value) {
            if (common.isNullOrEmpty(row[key])){
                throw '订单号:'+row.order_release_xid+value+"不能为空"
            }
        })
    }
    //判断是否已调度生成运单
    var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
    if (shipment_list.length){
        throw '订单号:'+row.order_release_xid+"已调度完成,请刷新重试"
    }
}
//国内订单批量调度字段校验
common.check_inland_batch_schedule=function ($,row) {
    var attribute_map=common.hashMap(
        "clearing_company","结算公司",
        "channel","销售类型",
        "source_location_xid","提货地点",
        "dest_location_xid","收货地点",
        "servprov_gid","承运商",
        "transport_mode","运输方式",
        "land_rate_id","国内陆运费率",
        "cost_center","成本中心",
        "order_type","订单类型",
        "business_type","业务类型"
    )
    attribute_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(row[key])){
            throw '订单号:'+row.order_release_xid+value+"不能为空"
        }
    })
    if (row.fixed_itinerary_gid!='1LEG'){
        throw '订单号:'+row.order_release_xid+"线路填写有误,请检查"
    }
    //判断是否已调度生成运单
    var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
    if (shipment_list.length){
        throw '订单号:'+row.order_release_xid+"已调度完成,请刷新重试"
    }
}

// 支架自动计费公共方法
common.trina_bms = function($,settlement_list){
  logmsg("==========trina_bms==========start==========")
  var settlementCostList = common.arrayList();
  var errorSettlementMap = common.hashMap();
  var errorSettlementGidList = common.arrayList();
  var errorSettlementXidList = common.arrayList();

  //查询成本中心属性及费用会计科目+ERP类型
  var cost_attribute_basemodel_map = common.get_cost_attribute($)
  var cost_center_attribute_map = cost_attribute_basemodel_map.cost_center_attribute_map;  //成本中心属性
  var cost_attribute_map = cost_attribute_basemodel_map.cost_attribute_map; //费用类型
  var erp_type_map = cost_attribute_basemodel_map.erp_type_map;  //会计科目+ERP类型

  // 循环运单列表，进行计费处理
  for (var i = 0; i < settlement_list.length; i++) {
    logmsg("======settlement_list[i]=========" + settlement_list[i])
    var shipment_gid = settlement_list[i].shipment_gid;
    logmsg("======shipment_gid=========" + shipment_gid)
    var shipment_xid = settlement_list[i].shipment_xid;
    var shipment_type = settlement_list[i].shipment_type;
    var inco_term_gid = settlement_list[i].inco_term_gid;
    var order_type = settlement_list[i].order_type;
    var order_release_gid = settlement_list[i].order_release_gid;
    var is_rate_bs = settlement_list[i].is_rate_bs;

    // 查询费率币种
    var land_rate_id = settlement_list[i].land_rate_id; //国内陆运费率
    var trailer_rate_id = settlement_list[i].trailer_rate_id; //拖车费率
    var local_charge_rate_id = settlement_list[i].local_charge_rate_id; //localCharge费率
    var ocean_rate_id = settlement_list[i].ocean_rate_id; //海运费率

    // 记录各费用币种
    var land_rate_id_check_map = common.hashMap();
    var trailer_rate_id_check_map = common.hashMap();
    var local_charge_rate_id_check_map = common.hashMap();
    var ocean_rate_id_check_map = common.hashMap();
    if (!_isNullOrEmpty(land_rate_id)) {
      if (land_rate_id_check_map.get(land_rate_id) == null) {
        var list = $.queryService.select("inland_transport_rate_line").eq("rate_geo_gid",land_rate_id).findAll();
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].equipment_group_gid,list[j])
        }
        land_rate_id_check_map.put(land_rate_id,map);
      }
    }
    if (!_isNullOrEmpty(trailer_rate_id)) {
      if (trailer_rate_id_check_map.get(trailer_rate_id) == null) {
        var list = $.queryService.select("oversea_inland_rate_line").eq("rate_geo_gid",trailer_rate_id).findAll();
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].equipment_group_gid,list[j])
        }
        trailer_rate_id_check_map.put(trailer_rate_id,map);
      }
    }
    if (!_isNullOrEmpty(local_charge_rate_id)) {
      if (local_charge_rate_id_check_map.get(local_charge_rate_id) == null) {
        var list = $.queryService.select("local_charge_rate_line").eq("rate_geo_gid",local_charge_rate_id).findAll();
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].rate_item,list[j])
        }
        local_charge_rate_id_check_map.put(local_charge_rate_id,map);
      }
    }
    if (!_isNullOrEmpty(ocean_rate_id)) {
      if (ocean_rate_id_check_map.get(ocean_rate_id) == null) {
        var list = $.queryService.select("ocean_rate_line").eq("rate_geo_gid",ocean_rate_id).findAll();
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].rate_item,list[j])
        }
        ocean_rate_id_check_map.put(ocean_rate_id,map);
      }
    }

    if (order_type.indexOf('国内') == 0) {
      // 国内支架
      // var bms_return = $.getSpringBean("batchRateService").rate($, "国内支架计费事务", shipment_gid);
      var bms_return = $.getSpringBean("rateActionProvider").rate($, "国内支架计费事务", shipment_gid, false)
      logmsg("======bms_return=========" + bms_return)
      var rateCostBillList = $.queryService.select("rate_cost_bill").eq("bill_id",shipment_gid).findAll();
      logmsg("======rateCostBillList=========" + rateCostBillList)
      if (rateCostBillList.length <= 0 && !bms_return) {
        // throw '运单['+shipment_xid+']计费失败';
        errorSettlementGidList.add(shipment_gid);
        errorSettlementXidList.add(shipment_xid);
      }else {
        // 插tms_shipment_cost表
        for (var j = 0; j < rateCostBillList.length; j++) {
          var rate_item = rateCostBillList[j].rate_item;  //费用项
          // var tax_rate = rateCostBillList[j].tax_rate;  //BMS税率
          var price = rateCostBillList[j].price;  //计费价格
          var out_tax_amount = rateCostBillList[j].out_tax_amount;  //税前
          var tax_amount = rateCostBillList[j].tax_amount;  //税额
          var amount = rateCostBillList[j].amount;  //税后
          var cost_gid = land_rate_id_check_map.get(land_rate_id).get(settlement_list[i].equipment_group_gid).currency;  //币种

          var cost_attribute = cost_attribute_map.get(rate_item).des;  //费用类型属性
          var tax_rate = cost_attribute_map.get(rate_item).sou3 ;  //税率
          tax_rate = _isNullOrEmpty(tax_rate) ? '0.09' : tax_rate;  //税率
          if (cost_gid != 'CNY' && cost_gid != 'RMB') {
            tax_rate = '0'
          }
          var cost_center_attribute = cost_center_attribute_map.get(settlement_list[i].cost_center);  //成本中心属性
          var aaa = erp_type_map.get(cost_attribute+cost_center_attribute);
          var accounting_subject = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
          var erp_cost_type = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型

          var shipmentCostMap = common.hashMap();
          shipmentCostMap.put("shipment_gid",shipment_gid);
          shipmentCostMap.put("rate_item",rate_item);
          shipmentCostMap.put("cost",price);
          shipmentCostMap.put("tax_amount",tax_amount);
          shipmentCostMap.put("cost_gid",cost_gid);
          shipmentCostMap.put("accounting_subject",accounting_subject);
          shipmentCostMap.put("erp_cost_type",erp_cost_type);
          shipmentCostMap.put("tax_rate",tax_rate);
          shipmentCostMap.put("cost_classification","basic");
          shipmentCostMap.put("is_can_deleted","0");
          settlementCostList.add(shipmentCostMap);
        }
      }
    }else {
      // 国际支架
      if (shipment_type != '4' && shipment_type != 4) {
        // 目的港段不计费
        // var bms_return = $.getSpringBean("batchRateService").rate($, "国际支架计费事务", shipment_gid);
        var bms_return = $.getSpringBean("rateActionProvider").rate($, "国际支架计费事务", shipment_gid, false)
        logmsg("======bms_return=========" + bms_return)
        var rateCostBillList = $.queryService.select("rate_cost_bill").eq("bill_id",shipment_gid).findAll();
        logmsg("======rateCostBillList=========" + rateCostBillList)
        if (inco_term_gid.toString().indexOf('F') == 0) {
          // F条款增加固定费用，取基础数据类型-F_TERM_FIXED_COSTS
          var f_term_fixed_costs = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","F_TERM_FIXED_COSTS").findAll();
          if (f_term_fixed_costs.length > 0) {
            for (var k = 0; k < f_term_fixed_costs.length; k++) {
              if (f_term_fixed_costs[k].sou3 == '按柜' || (f_term_fixed_costs[k].sou3 == '按票' && is_rate_bs == '1')){
                  var f_rate_item = f_term_fixed_costs[k].sou1;
                  var f_cost_gid = f_term_fixed_costs[k].sou2;
                  var f_price = f_term_fixed_costs[k].des;
                  // 费用类型校验
                  if (_isNullOrEmpty(f_rate_item)) {
                      throw '参数配置[F_TERM_FIXED_COSTS]的源字段A[费用类型]不能为空，请联系管理员重新维护'
                  }else {
                      var check_f_rate_item = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1",f_rate_item).findAll();
                      if (check_f_rate_item.length <= 0) {
                          throw '参数配置[F_TERM_FIXED_COSTS]的源字段A[费用类型]-['+ f_rate_item +']有误，请联系管理员重新维护'
                      }
                  }
                  // 币种校验
                  if (_isNullOrEmpty(f_cost_gid)) {
                      throw '参数配置[F_TERM_FIXED_COSTS]的源字段B[币种]不能为空，请联系管理员重新维护'
                  }else {
                      if (f_cost_gid != 'CNY' && f_cost_gid != 'USD' && f_cost_gid != 'EUR') {
                          throw '参数配置[F_TERM_FIXED_COSTS]的源字段B[币种]-['+ f_cost_gid +']有误，请联系管理员重新维护'
                      }
                  }
                  // 费用校验
                  if (_isNullOrEmpty(f_price)) {
                      throw '参数配置[F_TERM_FIXED_COSTS]的目标字段[费用]不能为空，请联系管理员重新维护'
                  }else {
                      if (isNaN(f_price)) {
                          throw '参数配置[F_TERM_FIXED_COSTS]的目标字段[费用]-['+ f_price +']不是数字，请联系管理员重新维护'
                      }
                  }
                  // 构造费用
                  var f_cost_map = common.hashMap();
                  f_cost_map.put("rate_item",f_rate_item);
                  f_cost_map.put("price",f_price);
                  f_cost_map.put("cost_gid",f_cost_gid);
                  rateCostBillList.add(f_cost_map);
              }
            }
          }
        }
        if (rateCostBillList.length <= 0 && !bms_return) {
          // throw '运单['+shipment_xid+']计费失败';
          errorSettlementGidList.add(shipment_gid);
          errorSettlementXidList.add(shipment_xid);
        }else {
          // 插tms_shipment_cost表
          for (var j = 0; j < rateCostBillList.length; j++) {
            var rate_item = rateCostBillList[j].rate_item;  //费用项
            // var tax_rate = rateCostBillList[j].tax_rate;  //BMS税率
            var price = rateCostBillList[j].price;  //计费价格
            var out_tax_amount = rateCostBillList[j].out_tax_amount;  //税前
            var tax_amount = rateCostBillList[j].tax_amount;  //税额
            var amount = rateCostBillList[j].amount;  //税后
            var cost_gid = '';  //币种
            logmsg("======rate_item======" + rate_item);
            if ((shipment_type == 1 && inco_term_gid.toString().indexOf('F') != 0) || shipment_type == 3) {
              // (直达运输且非F条款)和海运运输段取海运费率
              cost_gid = ocean_rate_id_check_map.get(ocean_rate_id).get(rate_item).currency;
            }else if ((shipment_type == 1 && inco_term_gid.toString().indexOf('F') == 0) || shipment_type == 2) {
              // F条款和拖车运输取拖车费率+localCharge
              if (rate_item == '内陆运费') {
                logmsg("======trailer_rate_id_check_map======" + trailer_rate_id_check_map);
                cost_gid = trailer_rate_id_check_map.get(trailer_rate_id).get(settlement_list[i].equipment_group_gid).currency;
              }else {
                if (inco_term_gid.toString().indexOf('F') == 0) {
                  cost_gid = rateCostBillList[j].cost_gid;
                }else {
                  cost_gid = local_charge_rate_id_check_map.get(local_charge_rate_id).get(rate_item).currency;
                }
              }
            }else {
              throw shipment_xid+'运输类型错误：'+shipment_type;
            }

            var cost_attribute =  cost_attribute_map.get(rate_item).des;  //费用类型属性
            var tax_rate = cost_attribute_map.get(rate_item).sou3 ;  //税率
            tax_rate = _isNullOrEmpty(tax_rate) ? '0.09' : tax_rate;  //税率
            if (cost_gid != 'CNY' && cost_gid != 'RMB') {
              tax_rate = '0'
            }
            var cost_center_attribute = cost_center_attribute_map.get(settlement_list[i].cost_center);  //成本中心属性
            var aaa = erp_type_map.get(cost_attribute+cost_center_attribute);
            var accounting_subject = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
            var erp_cost_type = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型

            var shipmentCostMap = common.hashMap();
            shipmentCostMap.put("shipment_gid",shipment_gid);
            shipmentCostMap.put("rate_item",rate_item);
            shipmentCostMap.put("cost",price);
            shipmentCostMap.put("tax_amount",tax_amount);
            shipmentCostMap.put("cost_gid",cost_gid);
            shipmentCostMap.put("accounting_subject",accounting_subject);
            shipmentCostMap.put("erp_cost_type",erp_cost_type);
            shipmentCostMap.put("tax_rate",tax_rate);
            shipmentCostMap.put("cost_classification","basic");
            shipmentCostMap.put("is_can_deleted","0");
            settlementCostList.add(shipmentCostMap);
          }
        }
      }
    }
  }
  $.queryService.batchInsert("tms_settlement_cost",settlementCostList);
  logmsg("==========trina_bms===========end===========")
  errorSettlementMap.put("errorSettlementGidList",errorSettlementGidList);
  errorSettlementMap.put("errorSettlementXidList",errorSettlementXidList);
  return errorSettlementMap;
}

//支架订单-批量调度
actions.order_release_batch_scheduling = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("======选中的数据为"+common.toJson(rows))
    rows.forEach(function (row) {
        if (row.order_type=='国内支架'){
            //校验字段信息
            common.check_inland_batch_schedule($,row)
            //分别生成运单
            common.inland_generate_shipment($,row)
            //更新调度状态
            $.queryService.createUpdate("tms_order_release").eq("order_release_gid", row.order_release_gid)
                .set("user_defined2_icon_gid", "TRINA.OR_PLANNED").update()
        }else if(row.order_type=='国际支架'){
            //字段校验
            common.check_oversea_batch_schedule($,row)
            //生成运单
            common.oversea_generate_shipment($,row)
            //更新调度状态
            $.queryService.createUpdate("tms_order_release").eq("order_release_gid", row.order_release_gid)
                .set("user_defined2_icon_gid", "TRINA.OR_PLANNED").update()
        }

    })
    response.message='调度完成'
    response.code = "none";
}
//支架订单-取消调度
actions.order_release_batch_schedule_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_gid_list.add(row.order_release_gid)
    })
    var shipments=$.queryService.select("tms_shipment").in("order_release_gid",order_release_gid_list).findAll("shipment_gid","user_defined1_icon_gid","user_defined2_icon_gid","order_type","shipment_xid","send_meandate_time","order_release_gid")
    var shipment_gid_list=common.arrayList()
    shipments.forEach(function (shipment) {
        shipment_gid_list.add(shipment.shipment_gid)
        if (shipment.user_defined1_icon_gid=='TRINA.BS_CONFIRMED'){
            throw "订单["+ shipment.order_release_gid.toString().replace("TRINA","") +"]对应的运单["+shipment.shipment_xid+"]物流已确认,不能取消调度"
        }else if(shipment.user_defined2_icon_gid=='TRINA.BS_CONFIRMED'){
            throw "订单["+ shipment.order_release_gid.toString().replace("TRINA","") +"]对应的运单["+shipment.shipment_xid+"]"+(shipment.order_type=="国内支架"?"项目经理":"运营")+"已确认,不能取消调度"
        }else if(shipment.user_defined3_icon_gid=='TRINA.BS_CLOSED'){
            throw "订单["+ shipment.order_release_gid.toString().replace("TRINA","") +"]对应的运单["+shipment.shipment_xid+"]"+"已关闭,不能取消调度"
        }else if (shipment.order_type=="国内支架" && !_isNullOrEmpty(shipment.send_meandate_time)) {
            throw "订单["+ shipment.order_release_gid.toString().replace("TRINA.","") +"]对应的运单["+shipment.shipment_xid+"]已发送委托书,不能取消调度"
        }
    })
    //删除节点明细
    $.queryService.delete("tms_ship_event").in("shipment_gid",shipment_gid_list).execute();
    //删除费用明细
    $.queryService.delete("tms_shipment_cost").in("shipment_gid",shipment_gid_list).execute();
    //删除运单
    $.queryService.delete("tms_shipment").in("shipment_gid",shipment_gid_list).execute();
    //更新订单状态为取消调度
    $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_release_gid_list)
        .set("user_defined2_icon_gid", "TRINA.OR_PLANNED_CANCEL").update()
    response.message='取消成功'
}

// 获取成本中心属性、费用类型、会计科目+ERP类型
common.get_cost_attribute = function($){
  var map = common.hashMap();
  var cost_center_attribute_map = common.hashMap();  //成本中心属性
  var cost_attribute_map = common.hashMap(); //费用类型
  var erp_type_map = common.hashMap();  //会计科目+ERP类型
  var cost_center_attribute_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("execute_bu","支架").findAll();
  var cost_attribute_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("execute_bu","支架").findAll();
  var erp_type_base_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_TO_ERP_TYPE").eq("execute_bu","支架").findAll();
  for (var i = 0; i < cost_center_attribute_list.length; i++) {
    cost_center_attribute_map.put(cost_center_attribute_list[i].sou1,cost_center_attribute_list[i].des);
  }
  for (var i = 0; i < cost_attribute_list.length; i++) {
    cost_attribute_map.put(cost_attribute_list[i].sou1,cost_attribute_list[i]);
  }
  for (var i = 0; i < erp_type_base_list.length; i++) {
    erp_type_map.put(erp_type_base_list[i].sou1+erp_type_base_list[i].sou2,erp_type_base_list[i].sou3+'||'+erp_type_base_list[i].des);
  }

  map.put("cost_center_attribute_map",cost_center_attribute_map);
  map.put("cost_attribute_map",cost_attribute_map);
  map.put("erp_type_map",erp_type_map);
  return map;
}

// 根据费用类型+成本中心属性，获取会计科目和ERP类型
common.get_cost_erp_type = function(rate_item,cost_center_attribute,cost_attribute_basemodel_map,currency){
  var cost_center_attribute_map = cost_attribute_basemodel_map.cost_center_attribute_map;  //成本中心属性
  var cost_attribute_map = cost_attribute_basemodel_map.cost_attribute_map; //费用类型
  var erp_type_map = cost_attribute_basemodel_map.erp_type_map;  //会计科目+ERP类型

  var cost_attribute =  cost_attribute_map.get(rate_item).des;  //费用类型属性
  var tax_rate =  cost_attribute_map.get(rate_item).sou3;  //税率
  tax_rate = _isNullOrEmpty(tax_rate) ? '0' : tax_rate;  //税率
  if (currency == 'CNY' || currency == 'RMB') {
    tax_rate = '0'
  }
  var aaa = erp_type_map.get(cost_attribute+cost_center_attribute);
  var accounting_subject = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
  var erp_cost_type = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型

  var map = common.hashMap();
  map.put("accounting_subject",accounting_subject);
  map.put("erp_cost_type",erp_cost_type);
  map.put("tax_rate",tax_rate);
  return map;
}

function logmsg(msg) {
    common.getLogger("**********orderReleaseHandle.js**********").info(msg);
}

//获取四期TBU运输订单头
tasks.getTbuOrderRelease4Datas = function($, taskContext, args){
  logmsg("===============getTbuOrderRelease4Datas==============start===========")

  //订单数据
  var selectSql = "select orr.*, loc.attribute20 as loc_serv, tcLoc.attribute20 as tc_loc_serv, supLoc.attribute20 as sup_loc_serv, mp.id as mp_id, mp.project_code as mp_code, mp.description as mp_desc, (case when sorceLoc.attribute5 = '交通港' then sorceLoc.location_name else sorceLoc.location_xid end) as source_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when sorcePort.attribute5 = '交通港' then sorcePort.location_name else sorcePort.location_xid end) as source_port_name, (case when destPort.attribute5 = '交通港' then destPort.location_name else destPort.location_xid end) as dest_port_name from tri_tms_order_release@otmoldprod orr left join location@otmoldprod sorceLoc on sorceLoc.location_gid = orr.SOURCE_LOCATION_GID left join location@otmoldprod destLoc on destLoc.location_gid = orr.DEST_LOCATION_GID left join location@otmoldprod sorcePort on sorcePort.location_gid = orr.POL_GID left join location@otmoldprod destPort on destPort.location_gid = orr.POD_GID left join location@otmoldprod loc on loc.location_gid = orr.servprov_gid left join location@otmoldprod tcLoc on tcLoc.location_xid = orr.TC_SERVPROV_XID left join location@otmoldprod supLoc on supLoc.location_gid = regexp_replace(orr.SUPPLIER_GID,'2','') left join tri_md_project mp on mp.project_code = orr.PROJECT_ID";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  //地址数据
  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from tri_tms_order_release@otmoldprod ob left join location@otmoldprod sourceLoc on sourceLoc.location_gid = ob.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.POL_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.POD_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //代理数据
  var selectGroupServSql = "select * from ((select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on orr.servprov_gid = serv.location_gid) UNION (select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on orr.TC_SERVPROV_XID = serv.location_xid) UNION (select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on regexp_replace(orr.SUPPLIER_GID,'2','') = serv.location_gid))"
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  var checkLocDataMap = common.hashMap()
  var checkServDataMap = common.hashMap();

  //承运商数据处理
  var attribute20List = common.arrayList();
  for (var i = 0; i < selectGroupServDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupServDatas[i].attribute20)) {
      var servAttribute20 = selectGroupServDatas[i].attribute20;
      attribute20List.add(servAttribute20);
    }
  }
  var servDataList = $.queryService.select("md_party").in("refer_id",attribute20List).findAll();
  for (var i = 0; i < servDataList.length; i++) {
    var map = common.hashMap();
    map.put("carrier_id",servDataList[i].id);
    map.put("carrier",servDataList[i].name);
    map.put("carrier_code",servDataList[i].code);
    map.put("carrier_full_name",servDataList[i].full_name);
    checkServDataMap.put(servDataList[i].refer_id,map);
  }

  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  //预获取船公司基础数据
  var shipownerDataList = $.queryService.select("md_shipowner_query").findAll();
  var shipownerDataMap = common.hashMap();
  for (var i = 0; i < shipownerDataList.length; i++) {
    shipownerDataMap.put(shipownerDataList[i].code, shipownerDataList[i].id);
  }


  var tmOrderReleaseInsertList = common.arrayList();
  var errorList = common.arrayList();
  var errorMap= common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    var tmOrderReleaseInsertMap = common.hashMap();

    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].loc_serv)) {
      if (!checkServDataMap.get(selectDatas[i].loc_serv)) {
        selectDatas[i].put("error_msg", "操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]")
        errorList.add(selectDatas[i]);
        errorMap.put("操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_serv).carrier_id);
        tmOrderReleaseInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_serv).carrier);
      }
    }

    //拖车代理数据检查
    if (!common.isNullOrEmpty(selectDatas[i].tc_loc_serv)) {
      if (!checkServDataMap.get(selectDatas[i].tc_loc_serv)) {
        selectDatas[i].put("error_msg", "拖车代理无数据：["+ selectDatas[i].tc_servprov_xid +"]+["+ selectDatas[i].tc_loc_serv +"]")
        errorList.add(selectDatas[i]);
        errorMap.put("拖车代理无数据：["+ selectDatas[i].tc_servprov_xid +"]+["+ selectDatas[i].tc_loc_serv +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("tc_carrier_id", checkServDataMap.get(selectDatas[i].tc_loc_serv).carrier_id);
        tmOrderReleaseInsertMap.put("tc_carrier", checkServDataMap.get(selectDatas[i].tc_loc_serv).carrier);
      }
    }

    //供应商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].sup_loc_serv)) {
      if (!checkServDataMap.get(selectDatas[i].sup_loc_serv)) {
        selectDatas[i].put("error_msg", "产品供应商无数据：["+ selectDatas[i].supplier_gid +"]+["+ selectDatas[i].sup_loc_serv +"]")
        errorList.add(selectDatas[i]);
        errorMap.put("产品供应商无数据：["+ selectDatas[i].supplier_gid +"]+["+ selectDatas[i].sup_loc_serv +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("supplier_id", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier_id);
        tmOrderReleaseInsertMap.put("supplier_name", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier);
        tmOrderReleaseInsertMap.put("supplier_full_name", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier_full_name);
      }
    }

    //运输工具数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString().replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment) && equipment != 'null') {
      equipment = (equipment == '9M6飞翼车') ? '9M6飞翼' : equipment;
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("运输工具无数据：["+ equipment +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        tmOrderReleaseInsertMap.put("equipment", equipment);
      }
    }

    //船公司数据检查
    if (!common.isNullOrEmpty(selectDatas[i].inspection_number)) {
      if (!shipownerDataMap.get(selectDatas[i].inspection_number)) {
        // selectDatas[i].put("error_msg", "船公司无数据：["+ selectDatas[i].inspection_number +"]");
        // errorList.add(selectDatas[i]);
        // continue;
        tmOrderReleaseInsertMap.put("shipowner", selectDatas[i].inspection_number);
      }else {
        tmOrderReleaseInsertMap.put("shipowner_id", shipownerDataMap.get(selectDatas[i].inspection_number));
        tmOrderReleaseInsertMap.put("shipowner", selectDatas[i].inspection_number);
      }
    }

    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("始发地无数据：["+ selectDatas[i].source_name +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        tmOrderReleaseInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
        var mdLocationCity = checkLocDataMap.get(selectDatas[i].source_name).md_location_city;
        tmOrderReleaseInsertMap.put("source_location_city", common.isNullOrEmpty(mdLocationCity) ? selectDatas[i].source_location_city : mdLocationCity);

        tmOrderReleaseInsertMap.put("source_location_description", selectDatas[i].source_location_address);
        tmOrderReleaseInsertMap.put("source_location_contact", selectDatas[i].source_location_contact);
        tmOrderReleaseInsertMap.put("source_location_contact_phone", selectDatas[i].source_location_phone);
      }
    }

    //目的地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("目的地无数据：["+ selectDatas[i].dest_name +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        tmOrderReleaseInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
        var mdLocationCity = checkLocDataMap.get(selectDatas[i].dest_name).md_location_city;
        tmOrderReleaseInsertMap.put("dest_location_city",  common.isNullOrEmpty(mdLocationCity) ? selectDatas[i].dest_location_city : mdLocationCity);

        tmOrderReleaseInsertMap.put("dest_location_description", selectDatas[i].dest_location_address);
        tmOrderReleaseInsertMap.put("dest_location_contact", selectDatas[i].dest_location_contact);
        tmOrderReleaseInsertMap.put("dest_location_contact_phone", selectDatas[i].dest_location_phone);
      }
    }

    //起运港数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_port_name) || checkLocDataMap.get(selectDatas[i].source_port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "起运港无数据：["+ selectDatas[i].source_port_name +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("起运港无数据：["+ selectDatas[i].source_port_name +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_id);
        tmOrderReleaseInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_name);
      }
    }

    //目的港数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_port_name) || checkLocDataMap.get(selectDatas[i].dest_port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的港无数据：["+ selectDatas[i].dest_port_name +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("目的港无数据：["+ selectDatas[i].dest_port_name +"]", 1);
        continue;
      }else {
        tmOrderReleaseInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_id);
        tmOrderReleaseInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_name);
      }
    }

    tmOrderReleaseInsertMap.put("or_generate_source", "input");//运输订单生成来源
    tmOrderReleaseInsertMap.put("data_source", "TMS4");//数据来源
    tmOrderReleaseInsertMap.put("order_no", selectDatas[i].order_release_xid);//支架运输订单XID
    tmOrderReleaseInsertMap.put("channel", selectDatas[i].channel);//销售类型
    tmOrderReleaseInsertMap.put("clearing_company", selectDatas[i].clearing_company);//天合结算公司
    tmOrderReleaseInsertMap.put("quotation_form", selectDatas[i].quotation_form);//报价形式
    tmOrderReleaseInsertMap.put("quarter", selectDatas[i].rr_quarter);//销售确认季度
    tmOrderReleaseInsertMap.put("arrange_date", selectDatas[i].arrange_date);//放货日期
    tmOrderReleaseInsertMap.put("plan_arrange_date", selectDatas[i].arrange_date);//放货日期
    tmOrderReleaseInsertMap.put("delivery_time", selectDatas[i].delivery_time);//货好时间
    tmOrderReleaseInsertMap.put("project_id", selectDatas[i].mp_id);//项目ID
    tmOrderReleaseInsertMap.put("project_code", selectDatas[i].mp_code);//项目编号
    tmOrderReleaseInsertMap.put("project_name", selectDatas[i].mp_desc);//项目描述
    tmOrderReleaseInsertMap.put("project_size", selectDatas[i].total_mw);//兆瓦MW(项目容量)
    tmOrderReleaseInsertMap.put("pi_no", selectDatas[i].pi_number);//PI号
    tmOrderReleaseInsertMap.put("sub_pi", selectDatas[i].sub_pi_number);//sub_pi
    var transport_mode = '';
    if (selectDatas[i].transport_mode == '铁路') {
      transport_mode = '4';
    }else if (selectDatas[i].transport_mode == '陆运') {
      transport_mode = '1';
    }else if (selectDatas[i].transport_mode == '海运') {
      transport_mode = '2';
    }else if (selectDatas[i].transport_mode == '空运') {
      transport_mode = '3';
    }else {
      transport_mode = '5';
    }
    tmOrderReleaseInsertMap.put("transport_mode", transport_mode);//运输方式
    tmOrderReleaseInsertMap.put("early_pickup_date", selectDatas[i].early_pickup_date);//预计提货日期
    tmOrderReleaseInsertMap.put("estimated_delivery_date", selectDatas[i].eta);//预计到达时间
    tmOrderReleaseInsertMap.put("cost_center", selectDatas[i].cost_center);//成本中心
    tmOrderReleaseInsertMap.put("cost_center_attribute", selectDatas[i].cost_center_attribute);//成本中心属性
    tmOrderReleaseInsertMap.put("eflow", selectDatas[i].eflow);//eflow号
    tmOrderReleaseInsertMap.put("order_type", selectDatas[i].order_type);//订单类型
    tmOrderReleaseInsertMap.put("business_type", selectDatas[i].business_type);//业务类型
    tmOrderReleaseInsertMap.put("budget_number", selectDatas[i].budget_number);//预算号
    tmOrderReleaseInsertMap.put("goods_info", selectDatas[i].goods_info);//货物信息
    tmOrderReleaseInsertMap.put("pallets", selectDatas[i].pallets);//托数
    tmOrderReleaseInsertMap.put("weight_per_pallets", selectDatas[i].weight_per_pallets);//单拖重量
    tmOrderReleaseInsertMap.put("volume_per_pallets", selectDatas[i].volume_per_pallets);//单拖体积
    tmOrderReleaseInsertMap.put("lwh_per_pallets", selectDatas[i].lwh_per_pallets);//单拖长宽高
    tmOrderReleaseInsertMap.put("weight", selectDatas[i].total_gross_weight);//货物总毛重
    tmOrderReleaseInsertMap.put("volume", selectDatas[i].total_gross_volume);//货物总体积
    tmOrderReleaseInsertMap.put("vehicle_demand", selectDatas[i].vehicle_demand);//车辆需求数
    tmOrderReleaseInsertMap.put("order_remark", selectDatas[i].remark);//订单备注
    tmOrderReleaseInsertMap.put("project_manager", (!common.isNullOrEmpty(selectDatas[i].project_manager) ? selectDatas[i].project_manager.replace("TRINA","DEFAULT") : null));//项目经理
    tmOrderReleaseInsertMap.put("module_type", selectDatas[i].module_type);//产品型号
    tmOrderReleaseInsertMap.put("inco_term", selectDatas[i].inco_term_gid);//贸易条款
    tmOrderReleaseInsertMap.put("country_code", selectDatas[i].country_code);//国家代码
    tmOrderReleaseInsertMap.put("country_name", selectDatas[i].country_name);//国家名称
    var multimodal_transport = "";
    if (selectDatas[i].multimodal_transport == "陆改水") {
      multimodal_transport = 'land_to_water'
    }else if (selectDatas[i].multimodal_transport == "陆运") {
      multimodal_transport = 'road'
    }else if (selectDatas[i].multimodal_transport == "内装") {
      multimodal_transport = 'interior'
    }else if (selectDatas[i].multimodal_transport == "海铁") {
      multimodal_transport = 'land_to_railway'
    }
    tmOrderReleaseInsertMap.put("multimodal_transport", multimodal_transport);//多式联运-数据对应：陆改水-陆改水含短驳-land_to_water/陆运-全程拖车-road/内装-内装-interior/海铁-陆改铁含短驳-land_to_railway"
    tmOrderReleaseInsertMap.put("route", selectDatas[i].service);//service(航线)
    tmOrderReleaseInsertMap.put("bl_no", selectDatas[i].bl_no);//提单号
    tmOrderReleaseInsertMap.put("booking_no", selectDatas[i].booking_no);//托书号/订舱号
    tmOrderReleaseInsertMap.put("f_pol", selectDatas[i].f_pol);//驳船起始港仅两条数据，不做ID匹配，仅赋值name
    tmOrderReleaseInsertMap.put("f_pod", selectDatas[i].f_pod);//驳船目的港仅两条数据，不做ID匹配，仅赋值name
    tmOrderReleaseInsertMap.put("m_etd", selectDatas[i].m_etd);//母船预计开船时间
    tmOrderReleaseInsertMap.put("m_eta", selectDatas[i].m_eta);//母船预计到港时间
    tmOrderReleaseInsertMap.put("f_etd", selectDatas[i].f_etd);//驳船预计开船时间
    tmOrderReleaseInsertMap.put("f_eta", selectDatas[i].f_eta);//驳船预计到港时间
    tmOrderReleaseInsertMap.put("m_vsl_voy", selectDatas[i].m_vsl_voy);//船名船次
    tmOrderReleaseInsertMap.put("f_vsl_voy", selectDatas[i].f_vsl_voy);//驳船船名船次
    tmOrderReleaseInsertMap.put("confirm_status", selectDatas[i].user_defined1_icon_gid.replace("TRINA.OR_",""));//确认状态去除[TRINA.]
    tmOrderReleaseInsertMap.put("dispatch_status", selectDatas[i].user_defined2_icon_gid.replace("TRINA.",""));//调度状态去除[TRINA.]
    tmOrderReleaseInsertMap.put("support_line", selectDatas[i].fixed_itinerary_gid);//线路
    tmOrderReleaseInsertMap.put("sales_area", selectDatas[i].sales_area);//销售区域
    tmOrderReleaseInsertMap.put("execute_bu", "TBU");//执行bu默认[TBU]
    tmOrderReleaseInsertMap.put("is_old_system", '1');//
    tmOrderReleaseInsertMap.put("is_rate_bs", (selectDatas[i].is_rate_bs == '1') ? '1' : null);//是否按票计费单据
    tmOrderReleaseInsertMap.put("insert_date4", selectDatas[i].insert_date);//创建日期
    tmOrderReleaseInsertMap.put("update_date4", selectDatas[i].update_date);//更新日期
    tmOrderReleaseInsertMap.put("insert_user4", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户[TRINA]→[DEFAULT]
    tmOrderReleaseInsertMap.put("update_user4", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户[TRINA]→[DEFAULT]


    tmOrderReleaseInsertMap.put("land_rate_name1", selectDatas[i].land_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("trailer_rate_name1", selectDatas[i].trailer_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("local_charge_rate_name1", selectDatas[i].local_charge_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("ocean_rate_name1", selectDatas[i].ocean_rate_id);//费率预接入
    tmOrderReleaseInsertList.add(tmOrderReleaseInsertMap);
  }

  // logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========错误未同步数据============" + errorMap);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_order_release", tmOrderReleaseInsertList);
  logmsg("===============getTbuOrderRelease4Datas===============end============")
}

//处理四期TBU订单的费率
tasks.handleTbuOrderReleaseRatesId = function($, taskContext, args){
  logmsg("===============handleTbuOrderReleaseRatesId==============start===========")

  var selectSql = "select tor.*,land.id as landrate_id, land.rate_mark as landrate_mark, land.rate_geo_desc as landrate_geo, trailer.id as trailerrate_id, trailer.rate_mark as trailerrate_mark, trailer.rate_geo_desc as trailerrate_geo, local.id as localrate_id, local.rate_mark as localrate_mark, local.rate_geo_desc as localrate_geo, ocean.id as oceanrate_id, ocean.rate_mark as oceanrate_mark, ocean.rate_geo_desc as oceanrate_geo, trailer1.id as trailer1_rate_id, trailer1.rate_mark as trailer1_rate_mark, trailer1.rate_geo_desc as trailer1_rate_geo, local1.id as local1_rate_id, local1.rate_mark as local1_rate_mark, local1.rate_geo_desc as local1_rate_geo, dest.id as dest_rate_id, dest.rate_mark as dest_rate_mark, dest.rate_geo_desc as dest_rate_geo from tri_tm_order_release tor left join tri_tm_basic_rate land on land.rate_mark = tor.land_rate_name1 and land.rate_name = '国内陆运费率' and land.execute_bu = 'TBU' left join tri_tm_basic_rate trailer on trailer.rate_mark = tor.trailer_rate_name1 and trailer.rate_name = '国际拖车费率' and trailer.execute_bu = 'TBU' left join tri_tm_basic_rate local on local.rate_mark = tor.local_charge_rate_name1 and local.rate_name = '国际起运港港杂费' and local.execute_bu = 'TBU' left join tri_tm_basic_rate ocean on ocean.rate_mark = tor.ocean_rate_name1 and ocean.rate_name = '国际运费(海、陆、空)' and ocean.execute_bu = 'TBU' left join tri_tm_basic_rate trailer1 on trailer1.rate_mark = '拖车-'||tor.ocean_rate_name1 and trailer1.rate_name = '国际拖车费率' and trailer1.execute_bu = 'TBU' left join tri_tm_basic_rate local1 on local1.rate_mark = 'localCharge-'||tor.ocean_rate_name1 and local1.rate_name = '国际起运港港杂费' and local1.execute_bu = 'TBU' left join tri_tm_basic_rate dest on dest.rate_mark = '目的段-'||tor.ocean_rate_name1 and dest.rate_name = '国际目的港费用' and dest.execute_bu = 'TBU' where tor.execute_bu = 'TBU'"
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var land_rate_name1 = selectDatas[i].land_rate_name1;
    var trailer_rate_name1 = selectDatas[i].trailer_rate_name1;
    var local_charge_rate_name1 = selectDatas[i].local_charge_rate_name1;
    var ocean_rate_name1 = selectDatas[i].ocean_rate_name1;

    var landrate_id = selectDatas[i].landrate_id; //常规陆运ID
    var trailerrate_id = selectDatas[i].trailerrate_id; //常规拖车ID
    var localrate_id = selectDatas[i].localrate_id; //常规港杂ID
    var oceanrate_id = selectDatas[i].oceanrate_id; //常规海运ID
    var trailer1_rate_id = selectDatas[i].trailer1_rate_id; //拆解的拖车ID
    var local1_rate_id = selectDatas[i].local1_rate_id; //拆解的港杂ID
    var dest_rate_id = selectDatas[i].dest_rate_id; //拆解的目的地费率ID

    //陆运费、海运费、目的段费率直接赋值
    if (!common.isNullOrEmpty(land_rate_name1)) {
      if (!common.isNullOrEmpty(selectDatas[i].landrate_id)) {
        selectDatas[i].put("land_rate_id", selectDatas[i].landrate_id);
        selectDatas[i].put("land_rate_name", selectDatas[i].landrate_mark);
        selectDatas[i].put("land_rate_label", selectDatas[i].landrate_geo);
      }else {
        selectDatas[i].put("error_msg", "未找到陆运费率:["+ land_rate_name1 +"]");
        errorList.add(selectDatas[i]);
        continue;
      }
    }

    if (!common.isNullOrEmpty(ocean_rate_name1)) {
      if (!common.isNullOrEmpty(selectDatas[i].oceanrate_id)) {
        selectDatas[i].put("ocean_rate_id", selectDatas[i].oceanrate_id);
        selectDatas[i].put("ocean_rate_name", selectDatas[i].oceanrate_mark);
        selectDatas[i].put("ocean_rate_label", selectDatas[i].oceanrate_geo);
      }else {
        selectDatas[i].put("error_msg", "未找到海运费率:["+ ocean_rate_name1 +"]");
        errorList.add(selectDatas[i]);
        continue;
      }
    }

    if (!common.isNullOrEmpty(ocean_rate_name1)) {
      if (!common.isNullOrEmpty(selectDatas[i].oceanrate_id)) {
        selectDatas[i].put("ocean_dest_rate_id", selectDatas[i].dest_rate_id);
        selectDatas[i].put("ocean_dest_rate_name", selectDatas[i].dest_rate_mark);
        selectDatas[i].put("ocean_dest_rate_label", selectDatas[i].dest_rate_geo);
      }else {
        selectDatas[i].put("error_msg", "未找到目的费率:[目的段-"+ ocean_rate_name1 +"]");
        errorList.add(selectDatas[i]);
        continue;
      }
    }

    //拖车、港杂费率需校验
    if (!common.isNullOrEmpty(trailerrate_id) && !common.isNullOrEmpty(trailer1_rate_id)) {
      selectDatas[i].put("error_msg", "拖车费率出错:["+ trailerrate_id +"]["+ trailer1_rate_id +"]");
      errorList.add(selectDatas[i]);
      continue;
    }else if (common.isNullOrEmpty(trailerrate_id) && !common.isNullOrEmpty(trailer1_rate_id)) {
      selectDatas[i].put("trailer_rate_id", selectDatas[i].trailer1_rate_id);
      selectDatas[i].put("trailer_rate_name", selectDatas[i].trailer1_rate_mark);
      selectDatas[i].put("trailer_rate_label", selectDatas[i].trailer1_rate_geo);
    }else if (!common.isNullOrEmpty(trailerrate_id) && common.isNullOrEmpty(trailer1_rate_id)) {
      selectDatas[i].put("trailer_rate_id", selectDatas[i].trailerrate_id);
      selectDatas[i].put("trailer_rate_name", selectDatas[i].trailerrate_mark);
      selectDatas[i].put("trailer_rate_label", selectDatas[i].trailerrate_geo);
    }else {
      if (!common.isNullOrEmpty(trailer_rate_name1) || !common.isNullOrEmpty(ocean_rate_name1)) {
        selectDatas[i].put("error_msg", "未找到拖车费率:["+ trailerrate_id +"]["+ trailer_rate_name1 +"]-["+ trailer1_rate_id +"][拖车-"+ ocean_rate_name1 +"]");
        errorList.add(selectDatas[i]);
        continue;
      }
    }

    if (!common.isNullOrEmpty(localrate_id) && !common.isNullOrEmpty(local1_rate_id)) {
      selectDatas[i].put("error_msg", "港杂费率费率出错:["+ localrate_id +"]["+ local1_rate_id +"]");
      errorList.add(selectDatas[i]);
      continue;
    }else if (common.isNullOrEmpty(localrate_id) && !common.isNullOrEmpty(local1_rate_id)) {
      selectDatas[i].put("local_charge_rate_id", selectDatas[i].local1_rate_id);
      selectDatas[i].put("local_charge_rate_name", selectDatas[i].local1_rate_mark);
      selectDatas[i].put("local_charge_rate_label", selectDatas[i].local1_rate_geo);
    }else if (!common.isNullOrEmpty(localrate_id) && common.isNullOrEmpty(local1_rate_id)) {
      selectDatas[i].put("local_charge_rate_id", selectDatas[i].localrate_id);
      selectDatas[i].put("local_charge_rate_name", selectDatas[i].localrate_mark);
      selectDatas[i].put("local_charge_rate_label", selectDatas[i].localrate_geo);
    }else {
      if (!common.isNullOrEmpty(local_charge_rate_name1) || !common.isNullOrEmpty(ocean_rate_name1)) {
        selectDatas[i].put("error_msg", "未找到港杂费率费率:["+ localrate_id +"]["+ local_charge_rate_name1 +"]-["+ local1_rate_id +"][localCharge-"+ ocean_rate_name1 +"]");
        errorList.add(selectDatas[i]);
        continue;
      }
    }
  }

  logmsg("=============errorList============" + errorList);
  logmsg("=============errorList.length============" + errorList.length);
  $.queryService.batchUpdate("tm_order_release", selectDatas, "land_rate_id", "land_rate_name", "land_rate_label", "trailer_rate_id", "trailer_rate_name", "trailer_rate_label", "local_charge_rate_id", "local_charge_rate_name", "local_charge_rate_label", "ocean_rate_id", "ocean_rate_name", "ocean_rate_label", "ocean_dest_rate_id", "ocean_dest_rate_name", "ocean_dest_rate_label")
  logmsg("===============handleTbuOrderReleaseRatesId===============end============")
}


//获取四期CMBU运输订单头
tasks.getCmbuOrderRelease4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderRelease4Datas==============start===========")

  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from order_release@otmoldprod orr left join location@otmoldprod loc on loc.location_gid = orr.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //地址数据
  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from order_release@otmoldprod ob left join location@otmoldprod sourceLoc on sourceLoc.location_gid = ob.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.PORT_OF_LOAD_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from order_release@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.PORT_OF_DIS_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //承运商数据预处理
  var attribute20List = common.arrayList();
  for (var i = 0; i < selectGroupServDatas.length; i++) {
    attribute20List.add(selectGroupServDatas[i].attribute20);
  }
  var servDataList = $.queryService.select("md_party").in("refer_id",attribute20List).findAll();
  for (var i = 0; i < servDataList.length; i++) {
    var map = common.hashMap();
    map.put("carrier_id",servDataList[i].id);
    map.put("carrier",servDataList[i].name);
    map.put("carrier_code",servDataList[i].code);
    checkServDataMap.put(servDataList[i].refer_id,map);
  }

  //地址数据预处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupSourceAndDestLocDatas[i].loc_xid)) {
      if (locNameList.length <= 1999) {
        locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
      }else {
        var checkLocDataMap1 = common.getMdLocationDataFrom4Sys($, locNameList);
        locNameList.clear();
        locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
        checkLocDataMap.putAll(checkLocDataMap1);
      }

      if (i == selectGroupSourceAndDestLocDatas.length - 1) {
        var checkLocDataMap1 = common.getMdLocationDataFrom4Sys($, locNameList);
        locNameList.clear();
        checkLocDataMap.putAll(checkLocDataMap1);
      }
    }
  }

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  //预获取船公司基础数据
  var shipownerDataList = $.queryService.select("md_shipowner_query").findAll();
  var shipownerDataMap = common.hashMap();
  for (var i = 0; i < shipownerDataList.length; i++) {
    shipownerDataMap.put(shipownerDataList[i].code, shipownerDataList[i].id);
  }

  //分批处理
  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select orr.*, (case when orf.order_release_refnum_value = 'BILL' then '1' else null end) as is_rate_bs, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, (case when sourPort.attribute5 = '交通港' then sourPort.location_name else sourPort.location_xid end) as source_port_name, (case when destPort.attribute5 = '交通港' then destPort.location_name else destPort.location_xid end) as dest_port_name, loc.attribute20 as loc_serv from order_release@otmoldprod orr left join location@otmoldprod loc on loc.location_gid = orr.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = orr.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = orr.dest_location_gid left join location@otmoldprod sourPort on sourPort.location_gid = orr.PORT_OF_LOAD_LOCATION_GID left join location@otmoldprod destPort on destPort.location_gid = orr.PORT_OF_DIS_LOCATION_GID left join order_release_refnum@otmoldprod orf on orf.order_release_gid = orr.order_release_gid and orf.order_release_refnum_qual_gid = 'TRINA.RATE_ORDER') a "
    +" where rownum <= "+ (countt+1)*20000 +")"
    +" where rn > "+ countt*20000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    var insertDataList = common.arrayList();
    var errorList = common.arrayList();
    var errorMap = common.hashMap();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();

      //承运商数据检查
      if (!common.isNullOrEmpty(selectDatas[i].loc_serv)) {
        if (!checkServDataMap.get(selectDatas[i].loc_serv)) {
          selectDatas[i].put("error_msg", "操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]")
          errorList.add(selectDatas[i]);
          errorMap.put("操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]", 1);
          continue;
        }else {
          insertDataMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_serv).carrier_id);
          insertDataMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_serv).carrier);
        }
      }

      //运输工具数据检查
      var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString().replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
      if (!common.isNullOrEmpty(equipment) && equipment != 'null') {
        if (!equipmentDataMap.get(equipment)) {
          selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("运输工具无数据：["+ equipment +"]", 1);
          continue;
        }else {
          insertDataMap.put("equipment_id", equipmentDataMap.get(equipment));
          insertDataMap.put("equipment", equipment);
        }
      }

      //船公司数据检查
      if (!common.isNullOrEmpty(selectDatas[i].inspection_number)) {
        if (!shipownerDataMap.get(selectDatas[i].inspection_number)) {
          // selectDatas[i].put("error_msg", "船公司无数据：["+ selectDatas[i].inspection_number +"]");
          // errorList.add(selectDatas[i]);
          // continue;
          insertDataMap.put("shipowner", selectDatas[i].inspection_number);
        }else {
          insertDataMap.put("shipowner_id", shipownerDataMap.get(selectDatas[i].inspection_number));
          insertDataMap.put("shipowner", selectDatas[i].inspection_number);
        }
      }

      //始发地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
        if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("始发地无数据：["+ selectDatas[i].source_name +"]", 1);
          continue;
        }else {
          insertDataMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
          insertDataMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
          insertDataMap.put("source_location_postal", checkLocDataMap.get(selectDatas[i].source_name).md_location_postal);
          insertDataMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
          insertDataMap.put("source_location_province", checkLocDataMap.get(selectDatas[i].source_name).md_location_province);
          insertDataMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
          insertDataMap.put("source_location_description", checkLocDataMap.get(selectDatas[i].source_name).md_location_description);
        }
      }

      //目的地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
        if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("目的地无数据：["+ selectDatas[i].dest_name +"]", 1);
          continue;
        }else {
          insertDataMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
          insertDataMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
          insertDataMap.put("dest_location_postal", checkLocDataMap.get(selectDatas[i].dest_name).md_location_postal);
          insertDataMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
          insertDataMap.put("dest_location_province", checkLocDataMap.get(selectDatas[i].dest_name).md_location_province);
          insertDataMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
          insertDataMap.put("dest_location_description", checkLocDataMap.get(selectDatas[i].dest_name).md_location_description);
        }
      }

      //起运港数据检查
      if (!common.isNullOrEmpty(selectDatas[i].source_port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].source_port_name) || checkLocDataMap.get(selectDatas[i].source_port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "起运港无数据：["+ selectDatas[i].source_port_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("起运港无数据：["+ selectDatas[i].source_port_name +"]", 1);
          continue;
        }else {
          insertDataMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_id);
          insertDataMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_name);
        }
      }

      //目的港数据检查
      if (!common.isNullOrEmpty(selectDatas[i].dest_port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].dest_port_name) || checkLocDataMap.get(selectDatas[i].dest_port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "目的港无数据：["+ selectDatas[i].dest_port_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("目的港无数据：["+ selectDatas[i].dest_port_name +"]", 1);
          continue;
        }else {
          insertDataMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_id);
          insertDataMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_name);
        }
      }


      var or_generate_source = 'input';
      var order_type = selectDatas[i].order_release_type_gid.replace("TRINA.","").replace("海外", "国际");
      if (!common.isNullOrEmpty(selectDatas[i].ob_gid)) {
        if (order_type.indexOf("国内") >= 0) {
          or_generate_source = 'scp'
        }else if (order_type.indexOf("国际") >= 0) {
          or_generate_source = 'ob'
        }
      }
      insertDataMap.put("or_generate_source", or_generate_source);//运输订单生成来源
      insertDataMap.put("data_source", "TMS4");//数据来源
      insertDataMap.put("is_old_system", '1');//
      insertDataMap.put("order_no", selectDatas[i].order_release_xid);//订单号
      if (!common.isNullOrEmpty(selectDatas[i].attribute10) && selectDatas[i].attribute10.indexOf("RMA")>=0) {
        insertDataMap.put("business_type", "RMA业务");//业务类型
      }else {
        insertDataMap.put("business_type", "销售业务");//业务类型
      }
      // 业务类型GID"TRINA.OUTBOUND_EU--一条18年数据
      // TRINA.国内料件--【国内料件】
      // TRINA.国内组件--【国内组件】
      // TRINA.海外组件--【国际组件】
      // TRINA.海外料件--【国际料件】
      // TRINA.FGI_EU--最晚数据在20年"
      insertDataMap.put("order_type", order_type);
      insertDataMap.put("is_rate_bs", (selectDatas[i].is_rate_bs == '1') ? '1' : null);//是否按票计费单据
      insertDataMap.put("early_pickup_date", selectDatas[i].early_pickup_date);//预计提货时间
      insertDataMap.put("estimated_delivery_date", selectDatas[i].late_delivery_date);//预计交货日期
      insertDataMap.put("weight", selectDatas[i].total_weight);//
      insertDataMap.put("volume", selectDatas[i].total_volume);//
      insertDataMap.put("qty", selectDatas[i].total_item_package_count);//总片数
      insertDataMap.put("bulk_plan_gid", selectDatas[i].bulk_plan_gid);//批量调度任务号
      insertDataMap.put("pallets", selectDatas[i].total_ship_unit_count);//Number of ship units on this order.
      insertDataMap.put("confirm_status", selectDatas[i].user_defined1_icon_gid.replace("TRINA.OR_",""));//Can store a user-defined icon that will appear within the user interface to help visually identify attributes of the order release.去除[TRINA.OR_]
      insertDataMap.put("dispatch_status", selectDatas[i].user_defined2_icon_gid.replace("TRINA.",""));//Can store a user-defined icon that will appear within the user interface to help visually identify attributes of the order release.去除[TRINA.]
      insertDataMap.put("inco_term", selectDatas[i].inco_term_gid);//贸易条款
      insertDataMap.put("shipowner", selectDatas[i].inspection_number);//查询船公司基础数据[CODE]，获取对应ID
      insertDataMap.put("f_vsl_voy", selectDatas[i].loc_number);//驳船船名航次
      insertDataMap.put("m_pol", selectDatas[i].loc_advising_number);//母船起运港备注信息直接赋值
      insertDataMap.put("m_vsl_voy", selectDatas[i].loc_confirming_number);//母船船名航次
      insertDataMap.put("ocean_rate_name", selectDatas[i].rate_geo_gid);//国内陆运费率、国际海运费率
      insertDataMap.put("import_license_number", selectDatas[i].import_license_number);//提货联系人信息备注无对应字段
      insertDataMap.put("stuff_location_gid", selectDatas[i].stuff_location_gid);//提货地址信息备注无对应字段
      insertDataMap.put("", selectDatas[i].sell_servprov_gid);//indicates the service provider to be used when planning this order onto a sell side shipment
      insertDataMap.put("order_remark", selectDatas[i].attribute1);//订单备注
      insertDataMap.put("pi_no", selectDatas[i].attribute2);//pi号
      insertDataMap.put("clearing_company", selectDatas[i].attribute3);//结算公司
      insertDataMap.put("cost_center", selectDatas[i].attribute4);//成本中心
      insertDataMap.put("eflow", selectDatas[i].attribute5);//eFlow号
      insertDataMap.put("customer_name", selectDatas[i].attribute6);//项目/客户
      insertDataMap.put("gpi", selectDatas[i].attribute7);//GPI NO
      insertDataMap.put("po", selectDatas[i].attribute8);//PO
      insertDataMap.put("so", selectDatas[i].attribute9);//so号
      insertDataMap.put("sales_area", selectDatas[i].attribute10);//销售区域
      insertDataMap.put("sales_path", selectDatas[i].attribute11);//销售路径无数据不处理
      insertDataMap.put("bl_no", selectDatas[i].attribute12);//订舱托书
      insertDataMap.put("booking_no", selectDatas[i].attribute12);//订舱托书
      insertDataMap.put("procurement_no", selectDatas[i].attribute13);//物流采购号最晚的数据为21年
      insertDataMap.put("consignee_name", selectDatas[i].attribute14);//收货人信息
      insertDataMap.put("bonded_area", selectDatas[i].attribute15);//保税区
      insertDataMap.put("channel", selectDatas[i].attribute16);//销售类型23年一单无数据，21年及其以前无数据
      insertDataMap.put("truck_no", selectDatas[i].attribute19);//车牌号仅赋值车牌号即可，不用处理ID
      insertDataMap.put("hq", selectDatas[i].attribute20);//区分总部订单还是欧洲订单，暂无对应字段
      insertDataMap.put("qty", selectDatas[i].attribute_number1);//总片数
      insertDataMap.put("power", selectDatas[i].attribute_number2*1000000);//总功率
      insertDataMap.put("total_mw", selectDatas[i].attribute_number2);//总兆瓦数据为兆瓦数

      var quotation_form = selectDatas[i].attribute_number3 == 'null' ? null : selectDatas[i].attribute_number3;
      if (quotation_form == '4') {
        quotation_form = '6'
      }else if (quotation_form == '5') {
        quotation_form = '7'
      }
      insertDataMap.put("quotation_form", quotation_form);//报价方式(1-招标/2-询价/3-约价/4-大表格/5-指代/14/空)
      insertDataMap.put("transport_mode", selectDatas[i].attribute_number5);//运输方式
      insertDataMap.put("arrange_date", selectDatas[i].attribute_date1);//放货时间
      insertDataMap.put("f_etd", selectDatas[i].attribute_date2);//f_etd
      insertDataMap.put("f_eta", selectDatas[i].attribute_date3);//f_eta
      insertDataMap.put("m_etd", selectDatas[i].attribute_date4);//预计开船时间/m_etd
      insertDataMap.put("m_eta", selectDatas[i].attribute_date5);//m_eta
      insertDataMap.put("insert_user4", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//[TRINA]→[DEFAULT]
      insertDataMap.put("insert_date4", selectDatas[i].insert_date);//
      insertDataMap.put("update_user4", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//[TRINA]→[DEFAULT]
      insertDataMap.put("update_date4", selectDatas[i].update_date);//
      insertDataMap.put("multimodal_transport", selectDatas[i].multimodal_transport);//多式联运
      insertDataMap.put("execute_bu", "CMBU");//BU默认[TCMU]
      insertDataMap.put("order_base_no", (!common.isNullOrEmpty(selectDatas[i].ob_gid) ? selectDatas[i].ob_gid.replace("TRINA.","") : null));//基础数据
      insertDataMap.put("is_miscellaneous_transport", selectDatas[i].is_miscellaneous_transport);//是否杂项运输无对应字段
      insertDataMap.put("log_work_group", selectDatas[i].log_work_group);//物流工作组
      insertDataMap.put("quarter", selectDatas[i].rr_quarter);//
      insertDataMap.put("free_qty", selectDatas[i].free_qty);//
      insertDataMap.put("required_delivery_date", selectDatas[i].required_delivery_date);//要求交货日期
      // insertDataList.add(insertDataMap);

      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_order_release", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_order_release", insertDataList);
      }
    }

    logmsg("============countt=============" + countt);
    logmsg("============errorMap=============" + errorMap);
    logmsg("============errorList.length=============" + errorList.length);
    // logmsg("============insertDataList.length=============" + insertDataList.length);
    // $.queryService.batchInsert("tm_order_release", insertDataList);
    countt++;
    if (selectDatas.length < 20000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOrderRelease4Datas===============end============")
}

//获取四期CMBU运输订单头的基础订单ID信息-弃用-直接数据库执行
tasks.getCmbuOrderReleaseObId4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderReleaseObId4Datas==============start===========")

  var updateSql = "update tri_tm_order_release tor set tor.order_base_id = (select id from tri_tm_order_base where order_base_no = tor.order_base_no) where tor.execute_bu = 'CMBU' and tor.order_base_no is not null"
  logmsg("=========updateSql=========" + updateSql)
  $.queryService.jdbcTemplate.update(updateSql);

  logmsg("===============getCmbuOrderReleaseObId4Datas===============end============")
}

//获取四期CMBU运输订单明细
tasks.getCmbuOrderReleaseLines4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderReleaseLines4Datas==============start===========")

  var selectGroupSourceAndDestLocSql = " select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from order_release_line@otmoldprod sp left join location@otmoldprod loc on loc.location_xid = sp.PUT_AWAY_ZONE group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap()
  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  //预获取物料基础数据
  var productDataSql = "select * from tri_md_product";
  logmsg("=========productDataSql=========" + productDataSql)
  var productDataList = $.queryService.jdbcTemplate.queryForList(productDataSql);
  // var productDataList = $.queryService.select("md_product").findAll();
  var productDataMap = common.hashMap();
  for (var i = 0; i < productDataList.length; i++) {
    productDataMap.put(productDataList[i].code, productDataList[i]);
  }


  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select spl.*, (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as port_name from order_release_line@otmoldprod spl left join location@otmoldprod portLoc on portLoc.location_xid = spl.PUT_AWAY_ZONE) a "
    +"where rownum <= "+ (countt+1)*20000 +")"
    +"where rn > "+ countt*20000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理运输订单头信息
    var orHeadSet = new java.util.HashSet();
    var orHeadList = common.arrayList();
    var newOrData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      orHeadSet.add(selectDatas[i].order_release_gid.replace("TRINA.",""))
    }
    var orHeadCount = 0;
    logmsg("===========orHeadSet.size()==========" + orHeadSet.size());
    orHeadSet.forEach(function(setr){
      orHeadCount++;
      if (orHeadList.length <= 1999) {
        orHeadList.add(setr)
      }else {
        var newOrData1 = $.queryService.select("tm_order_release").in("order_no", orHeadList).eq("execute_bu","CMBU").findAll("order_no","id");
        newOrData.addAll(newOrData1);
        newOrData1.clear()
        orHeadList.clear()
        orHeadList.add(setr)
      }

      if (orHeadCount == orHeadSet.size()) {
        var newOrData1 = $.queryService.select("tm_order_release").in("order_no", orHeadList).eq("execute_bu","CMBU").findAll("order_no","id");
        newOrData.addAll(newOrData1);
        newOrData1.clear()
        orHeadList.clear()
      }
    })
    var newOrDataMap = common.hashMap();
    for (var i = 0; i < newOrData.length; i++) {
      newOrDataMap.put(newOrData[i].order_no, newOrData[i])
    }

    //预处理基础订单明细Id+头ID信息
    var oblHeadSet = new java.util.HashSet();
    var oblHeadList = common.arrayList();
    var newOblData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      if (!common.isNullOrEmpty(selectDatas[i].obl_gid)) {
        oblHeadSet.add(selectDatas[i].obl_gid.replace("TRINA.",""))
      }
    }
    var oblHeadCount = 0;
    logmsg("===========oblHeadSet.size()==========" + oblHeadSet.size());
    oblHeadSet.forEach(function(setr){
      oblHeadCount++;
      if (oblHeadList.length <= 1999) {
        oblHeadList.add(setr)
      }else {
        var newOblData1 = $.queryService.select("tm_order_base_line").in("order_base_line_no", oblHeadList).eq("execute_bu","CMBU").findAll("order_base_line_no","id","order_base_id","shipping_advice_id","shipping_advice_refer_id","shipping_advice_no","shipping_advice_line_id","shipping_advice_line_no","shipping_advice_line_xid");
        newOblData.addAll(newOblData1);
        newOblData1.clear()
        oblHeadList.clear()
        oblHeadList.add(setr)
      }

      if (oblHeadCount == oblHeadSet.size()) {
        var newOblData1 = $.queryService.select("tm_order_base_line").in("order_base_line_no", oblHeadList).eq("execute_bu","CMBU").findAll("order_base_line_no","id","order_base_id","shipping_advice_id","shipping_advice_refer_id","shipping_advice_no","shipping_advice_line_id","shipping_advice_line_no","shipping_advice_line_xid");
        newOblData.addAll(newOblData1);
        newOblData1.clear()
        oblHeadList.clear()
      }
    })
    var newOblDataMap = common.hashMap();
    for (var i = 0; i < newOblData.length; i++) {
      newOblDataMap.put(newOblData[i].order_base_line_no, newOblData[i])
    }

    var tmOrderReleaseLineInsertList = common.arrayList();
    var errorList = common.arrayList();
    var errorMap= common.hashMap();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmOrderReleaseLineInsertMap = common.hashMap();

      //物料基础数据校验
      if (!common.isNullOrEmpty(selectDatas[i].packaged_item_gid)) {
        var packaged_item_gid = selectDatas[i].packaged_item_gid.replace("TRINA.","");
        if (!productDataMap.get(packaged_item_gid)) {
          // selectDatas[i].put("error_msg", "物料无数据：["+ selectDatas[i].packaged_item_gid +"]");
          // errorList.add(selectDatas[i]);
          // continue;
          tmOrderReleaseLineInsertMap.put("product_name", packaged_item_gid);
          tmOrderReleaseLineInsertMap.put("product_code", packaged_item_gid);
        }else {
          tmOrderReleaseLineInsertMap.put("product_id", productDataMap.get(packaged_item_gid).get("id"));
          tmOrderReleaseLineInsertMap.put("product_name", productDataMap.get(packaged_item_gid).get("name"));
          tmOrderReleaseLineInsertMap.put("product_code", productDataMap.get(packaged_item_gid).get("code"));
          tmOrderReleaseLineInsertMap.put("category1", productDataMap.get(packaged_item_gid).get("category1"));
          tmOrderReleaseLineInsertMap.put("category2", productDataMap.get(packaged_item_gid).get("category2"));
          tmOrderReleaseLineInsertMap.put("category3", productDataMap.get(packaged_item_gid).get("category3"));
          tmOrderReleaseLineInsertMap.put("category4", productDataMap.get(packaged_item_gid).get("category4"));
        }
      }

      //库区数据处理
      if (!common.isNullOrEmpty(selectDatas[i].port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].port_name) || checkLocDataMap.get(selectDatas[i].port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "库区无数据：["+ selectDatas[i].port_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("库区无数据：["+ selectDatas[i].port_name +"]","1");
          continue;
        }else {
          tmOrderReleaseLineInsertMap.put("reservoir_area_id", checkLocDataMap.get(selectDatas[i].port_name).md_location_id);
          tmOrderReleaseLineInsertMap.put("reservoir_area", checkLocDataMap.get(selectDatas[i].port_name).md_location_name);
          tmOrderReleaseLineInsertMap.put("reservoir_area_code", checkLocDataMap.get(selectDatas[i].port_name).md_location_code);
        }
      }

      //运输订单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].order_release_gid)) {
        if (!newOrDataMap.get(selectDatas[i].order_release_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "运输订单表头无数据：["+ selectDatas[i].order_release_gid +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("运输订单表头无数据：["+ selectDatas[i].order_release_gid +"]","1");
          continue;
        }else {
          var spHead = newOrDataMap.get(selectDatas[i].order_release_gid.replace("TRINA.",""));
          tmOrderReleaseLineInsertMap.put("order_release_id", spHead.id);
          tmOrderReleaseLineInsertMap.put("order_no", spHead.order_no);
        }
      }else {
        selectDatas[i].put("error_msg", "无运输订单GID数据：["+ selectDatas[i].order_release_gid +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("无运输订单GID数据：["+ selectDatas[i].order_release_gid +"]","1");
        continue;
      }

      //基础订单头+明细数据处理
      if (!common.isNullOrEmpty(selectDatas[i].obl_gid)) {
        if (!newOblDataMap.get(selectDatas[i].obl_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "基础订单明细表无数据：["+ selectDatas[i].obl_gid +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("基础订单明细表无数据：["+ selectDatas[i].obl_gid +"]","1");
          continue;
        }else {
          var spHead = newOblDataMap.get(selectDatas[i].obl_gid.replace("TRINA.",""));
          tmOrderReleaseLineInsertMap.put("order_base_line_id", spHead.id);
          tmOrderReleaseLineInsertMap.put("order_base_line_no", spHead.order_base_line_no);
          tmOrderReleaseLineInsertMap.put("order_base_id", spHead.order_base_id);
          tmOrderReleaseLineInsertMap.put("shipping_advice_id", spHead.shipping_advice_id);
          tmOrderReleaseLineInsertMap.put("shipping_advice_refer_id", spHead.shipping_advice_refer_id);
          tmOrderReleaseLineInsertMap.put("shipping_advice_no", spHead.shipping_advice_no);
          tmOrderReleaseLineInsertMap.put("shipping_advice_line_id", spHead.shipping_advice_line_id);
          tmOrderReleaseLineInsertMap.put("shipping_advice_line_no", spHead.shipping_advice_line_no);
          // tmOrderReleaseLineInsertMap.put("shipping_advice_line_xid", spHead.shipping_advice_line_xid);
          // tmOrderReleaseLineInsertMap.put("order_base_no", spHead.order_base_no);
        }
      }

      tmOrderReleaseLineInsertMap.put("order_line_no",selectDatas[i].order_release_line_xid);//Similar to the gid except for the domain.【-999】的不处理
      tmOrderReleaseLineInsertMap.put("weight",selectDatas[i].weight);//The weight of the item.
      tmOrderReleaseLineInsertMap.put("volume",selectDatas[i].volume);//Th volume of the item if applicable.
      tmOrderReleaseLineInsertMap.put("product_type",(!common.isNullOrEmpty(selectDatas[i].initial_item_gid) ? selectDatas[i].initial_item_gid.replace("TRINA.","") : null));//货物类型去除【TRINA.】
      if (common.isNullOrEmpty(tmOrderReleaseLineInsertMap.category1)) {
        tmOrderReleaseLineInsertMap.put("category1",(!common.isNullOrEmpty(selectDatas[i].initial_item_gid) ? selectDatas[i].initial_item_gid.replace("TRINA.","") : null));//货物类型去除【TRINA.】
      }
      tmOrderReleaseLineInsertMap.put("qty",selectDatas[i].item_package_count);//片数
      tmOrderReleaseLineInsertMap.put("pallets",selectDatas[i].packaging_unit_count);//托数
      tmOrderReleaseLineInsertMap.put("total_power",selectDatas[i].attribute2);//行总功率(瓦)
      tmOrderReleaseLineInsertMap.put("total_wm",selectDatas[i].attribute2/1000000);//行总功率(瓦)
      tmOrderReleaseLineInsertMap.put("lot_no",selectDatas[i].attribute3);//柜号
      tmOrderReleaseLineInsertMap.put("power",selectDatas[i].attribute5);//单片功率
      tmOrderReleaseLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//[TRINA]→[DEFAULT]
      tmOrderReleaseLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//
      tmOrderReleaseLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//[TRINA]→[DEFAULT]
      tmOrderReleaseLineInsertMap.put("update_date4",selectDatas[i].update_date);//
      tmOrderReleaseLineInsertMap.put("free_qty",selectDatas[i].free_qty);//
      tmOrderReleaseLineInsertMap.put("is_free_qty",selectDatas[i].is_free_qty);//免费片数标记
      tmOrderReleaseLineInsertMap.put("scp_deleted",selectDatas[i].scp_deleted);//改单标识
      tmOrderReleaseLineInsertMap.put("supplier",selectDatas[i].supplier);//供应商
      tmOrderReleaseLineInsertMap.put("sizes",selectDatas[i].sizes);//尺寸
      tmOrderReleaseLineInsertMap.put("scp_weight",selectDatas[i].scp_weight);//重量
      tmOrderReleaseLineInsertMap.put("release_batch",selectDatas[i].release_batch);//发货批次
      tmOrderReleaseLineInsertList.add(tmOrderReleaseLineInsertMap);
    }

    // logmsg("===========错误未同步数据============" + errorList);
    logmsg("===========errorMap============" + errorMap);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_order_release_line", tmOrderReleaseLineInsertList);

    countt++;
    if (selectDatas.length < 20000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOrderReleaseLines4Datas===============end============")
}

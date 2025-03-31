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
  var selectGroupServSql = "select * from ((select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on orr.servprov_gid = serv.location_gid) UNION (select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on orr.TC_SERVPROV_XID = serv.location_xid) UNION (select serv.attribute20 from tri_tms_order_release@otmoldprod orr left join location@otmoldprod serv on orr.SUPPLIER_GID = serv.location_gid))"
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);
  logmsg("===============getTbuOrderRelease4Datas===============end============")

  var checkLocDataMap = common.hashMap()
  var checkServDataMap = common.hashMap();

  //承运商数据处理
  var attribute20List = common.arrayList();
  for (var i = 0; i < selectGroupServDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupServDatas[i].attribute20)) {
      var servAttribute20 = selectGroupServDatas[i].attribute20.replace("2","");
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
        tmOrderReleaseInsertMap.put("equipment_group", equipment);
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


    tmOrderReleaseInsertMap.put("order_no", selectDatas[i].order_release_xid);//支架运输订单XID
    tmOrderReleaseInsertMap.put("channel", selectDatas[i].channel);//销售类型
    tmOrderReleaseInsertMap.put("clearing_company", selectDatas[i].clearing_company);//天合结算公司
    tmOrderReleaseInsertMap.put("quotation_form", selectDatas[i].quotation_form);//报价形式
    tmOrderReleaseInsertMap.put("quarter", selectDatas[i].rr_quarter);//销售确认季度
    tmOrderReleaseInsertMap.put("arrange_date", selectDatas[i].arrange_date);//放货日期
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
    tmOrderReleaseInsertMap.put("project_manager", selectDatas[i].project_manager);//项目经理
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
    tmOrderReleaseInsertMap.put("confirm_status", selectDatas[i].user_defined1_icon_gid.replace("TRINA",""));//确认状态去除[TRINA.]
    tmOrderReleaseInsertMap.put("dispatch_status", selectDatas[i].user_defined2_icon_gid.replace("TRINA",""));//调度状态去除[TRINA.]
    tmOrderReleaseInsertMap.put("support_line", selectDatas[i].fixed_itinerary_gid);//线路
    tmOrderReleaseInsertMap.put("sales_area", selectDatas[i].sales_area);//销售区域
    tmOrderReleaseInsertMap.put("execute_bu", "TBU");//执行bu默认[TBU]
    tmOrderReleaseInsertMap.put("is_rate_bs", (selectDatas[i].is_rate_bs == '1') ? '1' : null);//是否按票计费单据
    tmOrderReleaseInsertMap.put("insert_date", selectDatas[i].insert_date);//创建日期
    tmOrderReleaseInsertMap.put("update_date", selectDatas[i].update_date);//更新日期
    tmOrderReleaseInsertMap.put("insert_user", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户[TRINA]→[DEFAULT]
    tmOrderReleaseInsertMap.put("update_user", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户[TRINA]→[DEFAULT]


    tmOrderReleaseInsertMap.put("land_rate_name", selectDatas[i].land_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("trailer_rate_name", selectDatas[i].trailer_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("local_charge_rate_name", selectDatas[i].local_charge_rate_id);//费率预接入
    tmOrderReleaseInsertMap.put("ocean_rate_name", selectDatas[i].ocean_rate_id);//费率预接入
    tmOrderReleaseInsertList.add(tmOrderReleaseInsertMap);
  }

  // logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========错误未同步数据============" + errorMap);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_order_release", tmOrderReleaseInsertList);
  logmsg("===============getCmbuOrderBase4Datas===============end============")
}


//处理四期TBU订单的费率
tasks.handleTbuOrderReleaseRatesId = function($, taskContext, args){
  logmsg("===============handleTbuOrderReleaseRatesId==============start===========")

  var selectSql = "select tor.*,land.id as landrate_id, land.rate_mark as landrate_mark, land.rate_geo_desc as landrate_geo, trailer.id as trailerrate_id, trailer.rate_mark as trailerrate_mark, trailer.rate_geo_desc as trailerrate_geo, local.id as localrate_id, local.rate_mark as localrate_mark, local.rate_geo_desc as localrate_geo, ocean.id as oceanrate_id, ocean.rate_mark as oceanrate_mark, ocean.rate_geo_desc as oceanrate_geo, trailer1.id as trailer1_rate_id, trailer1.rate_mark as trailer1_rate_mark, trailer1.rate_geo_desc as trailer1_rate_geo, local1.id as local1_rate_id, local1.rate_mark as local1_rate_mark, local1.rate_geo_desc as local1_rate_geo, dest.id as dest_rate_id, dest.rate_mark as dest_rate_mark, dest.rate_geo_desc as dest_rate_geo from tri_tm_order_release tor left join tri_tm_basic_rate land on land.rate_mark = tor.land_rate_name and land.rate_name = '国内陆运费率' left join tri_tm_basic_rate trailer on trailer.rate_mark = tor.trailer_rate_name and trailer.rate_name = '国际拖车费率' left join tri_tm_basic_rate local on local.rate_mark = tor.local_charge_rate_name and local.rate_name = '国际起运港港杂费' left join tri_tm_basic_rate ocean on ocean.rate_mark = tor.ocean_rate_name and ocean.rate_name = '国际运费(海、陆、空)' left join tri_tm_basic_rate trailer1 on trailer1.rate_mark = '拖车-'||tor.ocean_rate_name and trailer1.rate_name = '国际拖车费率' left join tri_tm_basic_rate local1 on local1.rate_mark = 'localCharge-'||tor.ocean_rate_name and local1.rate_name = '国际起运港港杂费' left join tri_tm_basic_rate dest on dest.rate_mark = '目的段-'||tor.ocean_rate_name and dest.rate_name = '国际目的港费用' where tor.execute_bu = 'TBU'"
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var land_rate_name = selectDatas[i].land_rate_name;
    var trailer_rate_name = selectDatas[i].trailer_rate_name;
    var local_charge_rate_name = selectDatas[i].local_charge_rate_name;
    var ocean_rate_name = selectDatas[i].ocean_rate_name;

    var landrate_id = selectDatas[i].landrate_id; //常规陆运ID
    var trailerrate_id = selectDatas[i].trailerrate_id; //常规拖车ID
    var localrate_id = selectDatas[i].localrate_id; //常规港杂ID
    var oceanrate_id = selectDatas[i].oceanrate_id; //常规海运ID
    var trailer1_rate_id = selectDatas[i].trailer1_rate_id; //拆解的拖车ID
    var local1_rate_id = selectDatas[i].local1_rate_id; //拆解的港杂ID
    var dest_rate_id = selectDatas[i].dest_rate_id; //拆解的目的地费率ID

    //陆运费、海运费、目的段费率直接赋值
    selectDatas[i].put("land_rate_id", selectDatas[i].landrate_id);
    selectDatas[i].put("land_rate_name", selectDatas[i].landrate_mark);
    selectDatas[i].put("land_rate_label", selectDatas[i].landrate_geo);

    selectDatas[i].put("ocean_rate_id", selectDatas[i].oceanrate_id);
    selectDatas[i].put("ocean_rate_name", selectDatas[i].oceanrate_mark);
    selectDatas[i].put("ocean_rate_label", selectDatas[i].oceanrate_geo);

    selectDatas[i].put("ocean_dest_rate_id", selectDatas[i].dest_rate_id);
    selectDatas[i].put("ocean_dest_rate_name", selectDatas[i].dest_rate_mark);
    selectDatas[i].put("ocean_dest_rate_label", selectDatas[i].dest_rate_geo);

    //拖车、港杂费率需校验
    if (!common.isNullOrEmpty(trailerrate_id) && !common.isNullOrEmpty(trailer1_rate_id)) {
      selectDatas[i].put("error_msg", "拖车费率出错:["+ trailerrate_id +"]["+ trailer1_rate_id +"]");
      errorList.add(selectDatas[i]);
      continue;
    }else if (common.isNullOrEmpty(trailerrate_id) && !common.isNullOrEmpty(trailer1_rate_id)) {
      selectDatas[i].put("trailer_rate_id", selectDatas[i].trailerrate_id);
      selectDatas[i].put("trailer_rate_name", selectDatas[i].trailerrate_mark);
      selectDatas[i].put("trailer_rate_label", selectDatas[i].trailerrate_geo);
    }else {
      selectDatas[i].put("trailer_rate_id", selectDatas[i].trailer1_rate_id);
      selectDatas[i].put("trailer_rate_name", selectDatas[i].trailer1_rate_mark);
      selectDatas[i].put("trailer_rate_label", selectDatas[i].trailer1_rate_geo);
    }

    if (!common.isNullOrEmpty(localrate_id) && !common.isNullOrEmpty(local1_rate_id)) {
      selectDatas[i].put("error_msg", "港杂费率费率出错:["+ localrate_id +"]["+ local1_rate_id +"]");
      errorList.add(selectDatas[i]);
      continue;
    }else if (common.isNullOrEmpty(localrate_id) && !common.isNullOrEmpty(local1_rate_id)) {
      selectDatas[i].put("local_charge_rate_id", selectDatas[i].localrate_id);
      selectDatas[i].put("local_charge_rate_name", selectDatas[i].localrate_mark);
      selectDatas[i].put("local_charge_rate_label", selectDatas[i].localrate_geo);
    }else {
      selectDatas[i].put("local_charge_rate_id", selectDatas[i].local1_rate_id);
      selectDatas[i].put("local_charge_rate_name", selectDatas[i].local1_rate_mark);
      selectDatas[i].put("local_charge_rate_label", selectDatas[i].local1_rate_geo);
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

  logmsg("===============getCmbuOrderRelease4Datas===============end============")
}

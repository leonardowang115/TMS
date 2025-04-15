function logmsg(msg) {
    common.getLogger("**********shipmentHandle.js**********").info(msg);
}


//获取四期TBU运单头
tasks.getTbuShipment4Datas = function($, taskContext, args){
  logmsg("===============getTbuShipment4Datas==============start===========")

  //运单数据
  var selectSql = "select bs.*, orr.id as orr_id, orr.order_no as order_no, loc.attribute20 as loc_serv, supLoc.attribute20 as sup_loc_serv, mp.id as mp_id, mp.project_code as mp_code, mp.description as mp_desc, (case when sorceLoc.attribute5 = '交通港' then sorceLoc.location_name else sorceLoc.location_xid end) as source_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when sorcePort.attribute5 = '交通港' then sorcePort.location_name else sorcePort.location_xid end) as source_port_name, (case when destPort.attribute5 = '交通港' then destPort.location_name else destPort.location_xid end) as dest_port_name from tri_tms_shipment@otmoldprod bs left join location@otmoldprod sorceLoc on sorceLoc.location_gid = bs.SOURCE_LOCATION_GID left join location@otmoldprod destLoc on destLoc.location_gid = bs.DEST_LOCATION_GID left join location@otmoldprod sorcePort on sorcePort.location_gid = bs.POL_GID left join location@otmoldprod destPort on destPort.location_gid = bs.POD_GID left join location@otmoldprod loc on loc.location_gid = bs.servprov_gid left join location@otmoldprod supLoc on supLoc.location_gid = regexp_replace(bs.SUPPLIER_GID,'2','') left join tri_md_project mp on mp.project_code = bs.PROJECT_ID left join tri_tm_order_release orr on orr.order_no = regexp_replace(bs.order_release_gid,'TRINA.','') and orr.execute_bu = 'TBU'";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  //地址数据
  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from tri_tms_shipment@otmoldprod ob left join location@otmoldprod sourceLoc on sourceLoc.location_gid = ob.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_shipment@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_shipment@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.POL_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_tms_shipment@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.POD_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //代理数据
  var selectGroupServSql = "select * from ((select serv.attribute20 from tri_tms_shipment@otmoldprod bs left join location@otmoldprod serv on bs.servprov_gid = serv.location_gid) UNION (select serv.attribute20 from tri_tms_shipment@otmoldprod bs left join location@otmoldprod serv on regexp_replace(bs.SUPPLIER_GID,'2','') = serv.location_gid))"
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

  //预获取账套基础数据
  var acSetDataList = $.queryService.select("md_clearing_company").findAll();
  var acSetDataMap = common.hashMap();
  for (var i = 0; i < acSetDataList.length; i++) {
    acSetDataMap.put(acSetDataList[i].code, acSetDataList[i]);
  }

  var tmShipmentInsertList = common.arrayList();
  var errorList = common.arrayList();
  var errorMap= common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    var tmShipmentInsertMap = common.hashMap();

    //账套数据检查
    if (!common.isNullOrEmpty(selectDatas[i].clearing_company)) {
      if (!acSetDataMap.get(selectDatas[i].clearing_company)) {
        selectDatas[i].put("error_msg", "账套无数据：["+ selectDatas[i].clearing_company +"]")
        errorList.add(selectDatas[i]);
        errorMap.put("账套无数据：["+ selectDatas[i].clearing_company +"]", 1);
        continue;
      }else {
        tmShipmentInsertMap.put("clearing_company", acSetDataMap.get(selectDatas[i].clearing_company).code);
        tmShipmentInsertMap.put("clearing_company_name", acSetDataMap.get(selectDatas[i].clearing_company).name);
        tmShipmentInsertMap.put("clearing_company_erpid", acSetDataMap.get(selectDatas[i].clearing_company).erp_id);
      }
    }

    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].loc_serv)) {
      if (!checkServDataMap.get(selectDatas[i].loc_serv)) {
        selectDatas[i].put("error_msg", "操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]")
        errorList.add(selectDatas[i]);
        errorMap.put("操作代理无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_serv +"]", 1);
        continue;
      }else {
        tmShipmentInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_serv).carrier_id);
        tmShipmentInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_serv).carrier);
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
        tmShipmentInsertMap.put("supplier_id", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier_id);
        tmShipmentInsertMap.put("supplier_name", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier);
        tmShipmentInsertMap.put("supplier_full_name", checkServDataMap.get(selectDatas[i].sup_loc_serv).carrier_full_name);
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
        tmShipmentInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        tmShipmentInsertMap.put("equipment", equipment);
      }
    }

    //船公司数据检查
    if (!common.isNullOrEmpty(selectDatas[i].inspection_number)) {
      if (!shipownerDataMap.get(selectDatas[i].inspection_number)) {
        // selectDatas[i].put("error_msg", "船公司无数据：["+ selectDatas[i].inspection_number +"]");
        // errorList.add(selectDatas[i]);
        // continue;
        tmShipmentInsertMap.put("shipowner", selectDatas[i].inspection_number);
      }else {
        tmShipmentInsertMap.put("shipowner_id", shipownerDataMap.get(selectDatas[i].inspection_number));
        tmShipmentInsertMap.put("shipowner", selectDatas[i].inspection_number);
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
        tmShipmentInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        tmShipmentInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
        var mdLocationCity = checkLocDataMap.get(selectDatas[i].source_name).md_location_city;
        tmShipmentInsertMap.put("source_location_city", common.isNullOrEmpty(mdLocationCity) ? selectDatas[i].source_location_city : mdLocationCity);

        tmShipmentInsertMap.put("source_location_description", selectDatas[i].source_location_desc);
        // tmShipmentInsertMap.put("source_location_contact", selectDatas[i].source_location_contact);
        // tmShipmentInsertMap.put("source_location_contact_phone", selectDatas[i].source_location_phone);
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
        tmShipmentInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        tmShipmentInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
        var mdLocationCity = checkLocDataMap.get(selectDatas[i].dest_name).md_location_city;
        tmShipmentInsertMap.put("dest_location_city",  common.isNullOrEmpty(mdLocationCity) ? selectDatas[i].dest_location_city : mdLocationCity);

        tmShipmentInsertMap.put("dest_location_description", selectDatas[i].dest_location_desc);
        // tmShipmentInsertMap.put("dest_location_contact", selectDatas[i].dest_location_contact);
        // tmShipmentInsertMap.put("dest_location_contact_phone", selectDatas[i].dest_location_phone);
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
        tmShipmentInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_id);
        tmShipmentInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_name);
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
        tmShipmentInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_id);
        tmShipmentInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_name);
      }
    }

    //订单数据检查
    if (common.isNullOrEmpty(selectDatas[i].order_no)) {
      selectDatas[i].put("error_msg", "订单无数据：["+ selectDatas[i].order_no +"]+["+ selectDatas[i].order_release_gid +"]");
      errorList.add(selectDatas[i]);
      errorMap.put("订单无数据：["+ selectDatas[i].order_no +"]+["+ selectDatas[i].order_release_gid +"]", 1);
    }
    tmShipmentInsertMap.put("order_release_id", selectDatas[i].orr_id);//订单ID
    tmShipmentInsertMap.put("order_no", selectDatas[i].order_no);//订单号
    tmShipmentInsertMap.put("shipment_no", selectDatas[i].shipment_xid);//支架运单XID
    tmShipmentInsertMap.put("confirm_status", selectDatas[i].user_defined1_icon_gid);//确认状态去除[TRINA.]
    tmShipmentInsertMap.put("log_confirm_user", (!common.isNullOrEmpty(selectDatas[i].user_defined1_user) ? selectDatas[i].user_defined1_user.replace("TRINA","DEFAULT") : null));//物流确认人[TRINA]→[DEFAULT]
    tmShipmentInsertMap.put("log_confirm_time", selectDatas[i].user_defined1_time);//物流确认时间
    tmShipmentInsertMap.put("opr_confirm_status", selectDatas[i].user_defined2_icon_gid);//确认状态2去除[TRINA.]
    tmShipmentInsertMap.put("opr_confirm_user", (!common.isNullOrEmpty(selectDatas[i].user_defined2_user) ? selectDatas[i].user_defined2_user.replace("TRINA","DEFAULT") : null));//项目经理/运营确认人[TRINA]→[DEFAULT]
    tmShipmentInsertMap.put("opr_confirm_time", selectDatas[i].user_defined2_time);//项目经理/运营确认时间
    var current_node = selectDatas[i].current_node;
    current_node = current_node == 'sign' ? 'customer_sign' : current_node;
    tmShipmentInsertMap.put("current_node", current_node);//当前节点
    tmShipmentInsertMap.put("channel", selectDatas[i].channel);//销售类型
    tmShipmentInsertMap.put("sales_area", selectDatas[i].sales_area);//销售区域
    tmShipmentInsertMap.put("project_id", selectDatas[i].mp_id);//项目编号
    tmShipmentInsertMap.put("project_code", selectDatas[i].mp_code);//项目编号
    tmShipmentInsertMap.put("project_name", selectDatas[i].mp_desc);//项目名称
    tmShipmentInsertMap.put("total_mw", selectDatas[i].total_mw);//兆瓦MW(项目容量)
    tmShipmentInsertMap.put("power", selectDatas[i].total_mw);//兆瓦MW(项目容量)总功率字段
    tmShipmentInsertMap.put("module_type", selectDatas[i].module_type);//产品型号
    tmShipmentInsertMap.put("pi_no", selectDatas[i].pi_number);//PI号
    tmShipmentInsertMap.put("sub_pi", selectDatas[i].sub_pi_number);//sub_pi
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
    tmShipmentInsertMap.put("transport_mode", transport_mode);//运输方式:陆运→1/海运→2/空运→3/铁运→4/其他→5"
    var multimodal_transport = selectDatas[i].multimodal_transport;
    if (selectDatas[i].multimodal_transport == "陆改水") {
      multimodal_transport = 'land_to_water'
    }else if (selectDatas[i].multimodal_transport == "陆运") {
      multimodal_transport = 'road'
    }else if (selectDatas[i].multimodal_transport == "内装") {
      multimodal_transport = 'interior'
    }else if (selectDatas[i].multimodal_transport == "海铁") {
      multimodal_transport = 'land_to_railway'
    }
    tmShipmentInsertMap.put("multimodal_transport", multimodal_transport);//多式联运-数据对应:陆改水-陆改水含短驳-land_to_water/陆运-全程拖车-road/内装-内装-interior/海铁-陆改铁含短驳-land_to_railway"
    tmShipmentInsertMap.put("inco_term", selectDatas[i].inco_term_gid);//贸易条款

    var shipment_type = selectDatas[i].shipment_type;
    if (selectDatas[i].shipment_type == 3) {
      if (selectDatas[i].transport_mode == '铁路') {
        shipment_type = '6'
      }else if (selectDatas[i].transport_mode == '陆运') {
        shipment_type = '7'
      }else if (selectDatas[i].transport_mode == '海运') {
        shipment_type = '3'
      }else if (selectDatas[i].transport_mode == '空运') {
        shipment_type = '5'
      }
    }
    tmShipmentInsertMap.put("shipment_type", shipment_type);//运单类型"对照运输方式+订单类型字段/SHIPMENT_TYPE=1、2→1、2/国际业务+陆运+3→7/国际业务+海运+3→3/国际业务+空运+3→5/国际业务+铁运+3→6"
    tmShipmentInsertMap.put("business_type", selectDatas[i].business_type);//业务类型
    tmShipmentInsertMap.put("total_actual_cost", selectDatas[i].total_amount);//运费总金额
    tmShipmentInsertMap.put("total_base_cost", selectDatas[i].total_basic_expenses);//基础费用总和
    tmShipmentInsertMap.put("currency", selectDatas[i].currency);//运费币值
    tmShipmentInsertMap.put("local_etd", selectDatas[i].early_pickup_date);//预计提货日期
    tmShipmentInsertMap.put("early_pickup_date", selectDatas[i].early_pickup_date);//预计提货日期
    tmShipmentInsertMap.put("bl_no", selectDatas[i].bl_no);//提单号其中一个字段为空时，用另一个字段赋值该字段
    tmShipmentInsertMap.put("booking_no", selectDatas[i].booking_no);//托书号/订舱号
    tmShipmentInsertMap.put("truck_no", selectDatas[i].car_no);//车牌号
    tmShipmentInsertMap.put("container_no", selectDatas[i].container_no);//箱号
    tmShipmentInsertMap.put("seal_no", selectDatas[i].seal_no);//封号
    tmShipmentInsertMap.put("cost_center", selectDatas[i].cost_center);//成本中心
    tmShipmentInsertMap.put("cost_center_attribute", selectDatas[i].cost_center_attribute);//成本中心属性
    tmShipmentInsertMap.put("eflow", selectDatas[i].eflow);//eflow号
    tmShipmentInsertMap.put("order_type", selectDatas[i].order_type);//订单类型
    tmShipmentInsertMap.put("driver_name", selectDatas[i].driver);//司机姓名
    tmShipmentInsertMap.put("driver_tel", selectDatas[i].driver_phone);//司机电话
    tmShipmentInsertMap.put("order_remark", selectDatas[i].or_remark);//订单备注
    tmShipmentInsertMap.put("expected_arrival_factory_time", selectDatas[i].expected_arrival_factory_time);//预计到厂时间(派车节点)
    tmShipmentInsertMap.put("expected_leave_factory_time", selectDatas[i].expected_leave_factory_time);//预计离厂时间(已到厂节点)
    tmShipmentInsertMap.put("actual_arrival_factory_time", selectDatas[i].actual_arrival_time);//实际到厂时间
    tmShipmentInsertMap.put("local_atd", selectDatas[i].actual_departure_time);//实际离厂(提货)时间
    tmShipmentInsertMap.put("local_eta", selectDatas[i].expected_arrive_time);//预计到达时间
    tmShipmentInsertMap.put("local_ata", selectDatas[i].actual_arrive_time);//实际到达时间
    tmShipmentInsertMap.put("customer_sign_time", selectDatas[i].sign_time);//签收日期
    tmShipmentInsertMap.put("pod_upload_time", selectDatas[i].pod_upload_time);//POD上传时间
    // tmShipmentInsertMap.put("local_ata", selectDatas[i].actual_arrival_port_time);//实际进港时间(国内到目的地时间",国际进港时间)
    tmShipmentInsertMap.put("actual_shipment_time", selectDatas[i].completion_loading_time);//装船完成时间
    tmShipmentInsertMap.put("m_atd", selectDatas[i].actual_sail_time);//实际开船时间
    tmShipmentInsertMap.put("m_etd", selectDatas[i].expected_sail_time);//预计开船时间
    tmShipmentInsertMap.put("m_ata", selectDatas[i].actual_arrival_dest_port_time);//实际到港时间(更新到港时间)
    tmShipmentInsertMap.put("m_eta", selectDatas[i].expect_arrival_dest_port_time);//预计到港时间(更新到港时间)
    tmShipmentInsertMap.put("actual_clearance_time", selectDatas[i].customs_clearance_time);//实际清关时间
    tmShipmentInsertMap.put("destination_pickup_time", selectDatas[i].lifting_box_time);//提重箱时间
    tmShipmentInsertMap.put("empty_container_finish_time", selectDatas[i].lifting_empty_box_time);//提空箱时间
    tmShipmentInsertMap.put("back_empty_box_time", selectDatas[i].return_box_time);//还箱时间
    tmShipmentInsertMap.put("audit_status", selectDatas[i].user_defined4_icon_gid.replace("TRINA.",""));//审批状态
    tmShipmentInsertMap.put("settlement_stage", selectDatas[i].user_defined6_icon_gid.replace("TRINA.",""));//结算单处理阶段
    tmShipmentInsertMap.put("complete_status", selectDatas[i].user_defined3_icon_gid.replace("TRINA.BS_",""));//运单完成状态
    tmShipmentInsertMap.put("project_manager", (!common.isNullOrEmpty(selectDatas[i].project_manager) ? selectDatas[i].project_manager.replace("TRINA","DEFAULT") : null));//项目经理
    tmShipmentInsertMap.put("econometric_factor", selectDatas[i].econometric_factor);//计量因子
    tmShipmentInsertMap.put("is_rate_bs", (selectDatas[i].is_rate_bs == '1' ? '1' : null));//是否按票计费单据
    tmShipmentInsertMap.put("seller", selectDatas[i].seller);//卖方
    tmShipmentInsertMap.put("buyer", selectDatas[i].buyer);//买方
    tmShipmentInsertMap.put("empty_container_address", selectDatas[i].pick_up_location);//提空箱地点
    tmShipmentInsertMap.put("report_location", selectDatas[i].report_location);//上报地点
    tmShipmentInsertMap.put("report_explain", selectDatas[i].report_explain);//上报说明
    tmShipmentInsertMap.put("execute_bu", "TBU");//执行bu默认【TBU】
    tmShipmentInsertMap.put("data_source", "TMS4");//执行bu默认【TMS4】
    tmShipmentInsertMap.put("pod_file", selectDatas[i].pod_file);//pod文件
    tmShipmentInsertMap.put("budget_number", selectDatas[i].budget_number);//预算号
    tmShipmentInsertMap.put("checkbook_mark", selectDatas[i].checkbook_mark);//对账单标记
    tmShipmentInsertMap.put("erp_return_pos", selectDatas[i].erp_return_pos);//PO号
    tmShipmentInsertMap.put("checkbook_ids", selectDatas[i].checkbook_ids);//对账单号
    tmShipmentInsertMap.put("confirm", selectDatas[i].confirm);//当前运单确认操作
    tmShipmentInsertMap.put("goods_info", selectDatas[i].goods_info);//货物信息
    tmShipmentInsertMap.put("pallets", selectDatas[i].pallets);//托数
    tmShipmentInsertMap.put("weight_per_pallets", selectDatas[i].weight_per_pallets);//单拖重量
    tmShipmentInsertMap.put("volume_per_pallets", selectDatas[i].volume_per_pallets);//单拖体积
    tmShipmentInsertMap.put("lwh_per_pallets", selectDatas[i].lwh_per_pallets);//单拖长宽高
    tmShipmentInsertMap.put("packing_list_no", selectDatas[i].packing_list_no);//装箱单号
    tmShipmentInsertMap.put("weight", selectDatas[i].total_gross_weight);//货物总毛重
    tmShipmentInsertMap.put("tare_weight", selectDatas[i].tare_weight);//皮重
    tmShipmentInsertMap.put("packing_file", selectDatas[i].packing_file);//做箱资料附件
    tmShipmentInsertMap.put("volume", selectDatas[i].total_gross_volume);//货物总体积
    tmShipmentInsertMap.put("send_meandate_user", (!common.isNullOrEmpty(selectDatas[i].send_meandate_user) ? selectDatas[i].send_meandate_user.replace("TRINA","DEFAULT") : null));//委托书发送人
    tmShipmentInsertMap.put("send_email_date", selectDatas[i].send_meandate_time);//委托书发送时间
    tmShipmentInsertMap.put("log_email", selectDatas[i].log_email);//物流邮件
    tmShipmentInsertMap.put("serv_email", selectDatas[i].serv_email);//承运商邮箱
    tmShipmentInsertMap.put("bs_close_reason", selectDatas[i].bs_close_reason);//运单关闭原因
    tmShipmentInsertMap.put("bs_close_time", selectDatas[i].bs_close_time);//运单关闭时间
    tmShipmentInsertMap.put("bs_close_user", (!common.isNullOrEmpty(selectDatas[i].bs_close_user) ? selectDatas[i].bs_close_user.replace("TRINA","DEFAULT") : null));//运单关闭人
    tmShipmentInsertMap.put("insert_date4", selectDatas[i].insert_date);//创建日期
    tmShipmentInsertMap.put("update_date4", selectDatas[i].update_date);//更新日期
    tmShipmentInsertMap.put("insert_user4", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户[TRINA]→[DEFAULT]
    tmShipmentInsertMap.put("update_user4", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户[TRINA]→[DEFAULT]

    tmShipmentInsertMap.put("land_rate_name", selectDatas[i].land_rate_id);//费率预接入
    tmShipmentInsertMap.put("trailer_rate_name", selectDatas[i].trailer_rate_id);//费率预接入
    tmShipmentInsertMap.put("local_charge_rate_name", selectDatas[i].local_charge_rate_id);//费率预接入
    tmShipmentInsertMap.put("ocean_rate_name", selectDatas[i].ocean_rate_id);//费率预接入

    tmShipmentInsertMap.put("land_rate_name1", selectDatas[i].land_rate_id);//费率预接入
    tmShipmentInsertMap.put("trailer_rate_name1", selectDatas[i].trailer_rate_id);//费率预接入
    tmShipmentInsertMap.put("local_charge_rate_name1", selectDatas[i].local_charge_rate_id);//费率预接入
    tmShipmentInsertMap.put("ocean_rate_name1", selectDatas[i].ocean_rate_id);//费率预接入
    tmShipmentInsertList.add(tmShipmentInsertMap);
  }

  // logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========错误未同步数据============" + errorMap);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_shipment", tmShipmentInsertList);

  logmsg("===============getTbuShipment4Datas===============end============")
}

//处理四期TBU运单的费率
tasks.handleTbuShipmentRatesId = function($, taskContext, args){
  logmsg("===============handleTbuShipmentRatesId==============start===========")

  var selectSql = "select tor.*,land.id as landrate_id, land.rate_mark as landrate_mark, land.rate_geo_desc as landrate_geo, trailer.id as trailerrate_id, trailer.rate_mark as trailerrate_mark, trailer.rate_geo_desc as trailerrate_geo, local.id as localrate_id, local.rate_mark as localrate_mark, local.rate_geo_desc as localrate_geo, ocean.id as oceanrate_id, ocean.rate_mark as oceanrate_mark, ocean.rate_geo_desc as oceanrate_geo, trailer1.id as trailer1_rate_id, trailer1.rate_mark as trailer1_rate_mark, trailer1.rate_geo_desc as trailer1_rate_geo, local1.id as local1_rate_id, local1.rate_mark as local1_rate_mark, local1.rate_geo_desc as local1_rate_geo, dest.id as dest_rate_id, dest.rate_mark as dest_rate_mark, dest.rate_geo_desc as dest_rate_geo from tri_tm_shipment tor left join tri_tm_basic_rate land on land.rate_mark = tor.land_rate_name1 and land.rate_name = '国内陆运费率' and land.execute_bu = 'TBU' left join tri_tm_basic_rate trailer on trailer.rate_mark = tor.trailer_rate_name1 and trailer.rate_name = '国际拖车费率' and trailer.execute_bu = 'TBU' left join tri_tm_basic_rate local on local.rate_mark = tor.local_charge_rate_name1 and local.rate_name = '国际起运港港杂费' and local.execute_bu = 'TBU' left join tri_tm_basic_rate ocean on ocean.rate_mark = tor.ocean_rate_name1 and ocean.rate_name = '国际运费(海、陆、空)' and ocean.execute_bu = 'TBU' left join tri_tm_basic_rate trailer1 on trailer1.rate_mark = '拖车-'||tor.ocean_rate_name1 and trailer1.rate_name = '国际拖车费率' and trailer1.execute_bu = 'TBU' left join tri_tm_basic_rate local1 on local1.rate_mark = 'localCharge-'||tor.ocean_rate_name1 and local1.rate_name = '国际起运港港杂费' and local1.execute_bu = 'TBU' left join tri_tm_basic_rate dest on dest.rate_mark = '目的段-'||tor.ocean_rate_name1 and dest.rate_name = '国际目的港费用' and dest.execute_bu = 'TBU' where tor.execute_bu = 'TBU'"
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
  $.queryService.batchUpdate("tm_shipment", selectDatas, "land_rate_id", "land_rate_name", "land_rate_label", "trailer_rate_id", "trailer_rate_name", "trailer_rate_label", "local_charge_rate_id", "local_charge_rate_name", "local_charge_rate_label", "ocean_rate_id", "ocean_rate_name", "ocean_rate_label", "ocean_dest_rate_id", "ocean_dest_rate_name", "ocean_dest_rate_label")
  logmsg("===============handleTbuShipmentRatesId===============end============")
}

//处理四期TBU运单事件
tasks.handleTbuShipmenteventsId = function($, taskContext, args){
  logmsg("===============handleTbuShipmenteventsId==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select tse.* from tri_tms_ship_event@otmoldprod tse) a "
    +"where rownum <= "+ (countt+1)*20000 +")"
    +"where rn > "+ countt*20000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理运输订单头信息
    var bsHeadSet = new java.util.HashSet();
    var bsHeadList = common.arrayList();
    var newBsData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      bsHeadSet.add(selectDatas[i].shipment_gid.replace("TRINA.",""))
    }
    var bsHeadCount = 0;
    logmsg("===========bsHeadSet.size()==========" + bsHeadSet.size());
    bsHeadSet.forEach(function(setr){
      bsHeadCount++;
      if (bsHeadList.length <= 1999) {
        bsHeadList.add(setr)
      }else {
        var newBsData1 = $.queryService.select("tm_shipment").in("shipment_no", bsHeadList).eq("execute_bu","TBU").findAll("shipment_no","id");
        newBsData.addAll(newBsData1);
        newBsData1.clear()
        bsHeadList.clear()
        bsHeadList.add(setr)
      }

      if (bsHeadCount == bsHeadSet.size()) {
        var newBsData1 = $.queryService.select("tm_shipment").in("shipment_no", bsHeadList).eq("execute_bu","TBU").findAll("shipment_no","id");
        newBsData.addAll(newBsData1);
        newBsData1.clear()
        bsHeadList.clear()
      }
    })
    var newBsDataMap = common.hashMap();
    for (var i = 0; i < newBsData.length; i++) {
      newBsDataMap.put(newBsData[i].shipment_no, newBsData[i])
    }

    var tmBsEventInsertList = common.arrayList();
    var errorList = common.arrayList();
    var errorMap= common.hashMap();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmBsEventInsertMap = common.hashMap();

      //运输订单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].shipment_gid)) {
        if (!newBsDataMap.get(selectDatas[i].shipment_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "运单表头无数据：["+ selectDatas[i].shipment_gid +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("运单表头无数据：["+ selectDatas[i].shipment_gid +"]","1");
          continue;
        }else {
          var spHead = newBsDataMap.get(selectDatas[i].shipment_gid.replace("TRINA.",""));
          tmBsEventInsertMap.put("shipment_id", spHead.id);
          tmBsEventInsertMap.put("shipment_no", spHead.shipment_no);
        }
      }else {
        selectDatas[i].put("error_msg", "无运单GID数据：["+ selectDatas[i].shipment_gid +"]");
        errorList.add(selectDatas[i]);
        errorMap.put("无运单GID数据：["+ selectDatas[i].shipment_gid +"]","1");
        continue;
      }

      tmBsEventInsertMap.put("id",selectDatas[i].id);//id
      tmBsEventInsertMap.put("current_code",selectDatas[i].current_node);//当前节点
      tmBsEventInsertMap.put("truck_no",selectDatas[i].car_no);//车牌号
      tmBsEventInsertMap.put("driver_name",selectDatas[i].driver);//司机姓名
      tmBsEventInsertMap.put("driver_tel",selectDatas[i].driver_phone);//司机电话
      tmBsEventInsertMap.put("early_pickup_date",selectDatas[i].early_pickup_date);//预计提货日期
      tmBsEventInsertMap.put("plan_arrival_time",selectDatas[i].expected_arrival_factory_time);//预计到厂时间(派车节点)
      tmBsEventInsertMap.put("expected_leave_factory_time",selectDatas[i].expected_leave_factory_time);//预计离厂时间(已到厂节点)
      tmBsEventInsertMap.put("container_no",selectDatas[i].container_no);//箱号
      tmBsEventInsertMap.put("lead_seal_number",selectDatas[i].seal_no);//封号
      tmBsEventInsertMap.put("pickup_empty_box_place",selectDatas[i].pick_up_location);//提箱地点
      tmBsEventInsertMap.put("pickup_empty_box_time",selectDatas[i].lifting_empty_box_time);//提空箱时间
      tmBsEventInsertMap.put("actual_arrival_time",selectDatas[i].actual_arrival_time);//实际到厂时间
      tmBsEventInsertMap.put("actual_delivery_time",selectDatas[i].actual_departure_time);//实际离厂(提货)时间
      tmBsEventInsertMap.put("report_time",selectDatas[i].report_time);//上报时间
      tmBsEventInsertMap.put("report_location",selectDatas[i].report_location);//上报地点
      tmBsEventInsertMap.put("report_explain",selectDatas[i].report_explain);//上报说明
      tmBsEventInsertMap.put("expected_arrive_time",selectDatas[i].expected_arrive_time);//预计到达时间
      tmBsEventInsertMap.put("actual_dest_port_time",selectDatas[i].actual_arrive_time);//实际到达时间
      tmBsEventInsertMap.put("actual_shipment_time",selectDatas[i].completion_loading_time);//装船完成时间
      tmBsEventInsertMap.put("atd",selectDatas[i].actual_sail_time);//实际开船时间
      tmBsEventInsertMap.put("etd",selectDatas[i].expected_sail_time);//预计开船时间
      tmBsEventInsertMap.put("ata",selectDatas[i].actual_arrival_dest_port_time);//实际到港时间(更新到港时间)
      tmBsEventInsertMap.put("eta",selectDatas[i].expect_arrival_dest_port_time);//预计到港时间(更新到港时间)
      tmBsEventInsertMap.put("actual_clearance_time",selectDatas[i].customs_clearance_time);//实际清关时间
      tmBsEventInsertMap.put("lifting_box_time",selectDatas[i].lifting_box_time);//提重箱时间
      tmBsEventInsertMap.put("back_empty_box_time",selectDatas[i].return_box_time);//还箱时间
      tmBsEventInsertMap.put("customer_sign_time",selectDatas[i].sign_time);//签收日期
      tmBsEventInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      tmBsEventInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      tmBsEventInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      tmBsEventInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      tmBsEventInsertList.add(tmBsEventInsertMap);
    }

    logmsg("===========errorMap============" + errorMap);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_shipment_event", tmBsEventInsertList);

    countt++;
    if (selectDatas.length < 20000) {
      flag = false;
    }
  }
  logmsg("===============handleTbuShipmenteventsId===============end============")
}

//预获取CMBU四期运单地址和承运商信息
tasks.getCmbuBs4ServData = function($, taskContext, args){
  logmsg("===============getCmbuBs4ServData==============start===========")

  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from shipment@otmoldprod bs left join location@otmoldprod loc on loc.location_gid = bs.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //地址数据
  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from shipment@otmoldprod bs left join location@otmoldprod sourceLoc on sourceLoc.location_gid = bs.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from shipment@otmoldprod bs left join location@otmoldprod loc on loc.location_gid = bs.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from shipment@otmoldprod bs left join location@otmoldprod loc on loc.location_gid = bs.PORT_OF_LOAD_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from shipment@otmoldprod bs left join location@otmoldprod loc on loc.location_gid = bs.PORT_OF_DIS_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from shipment@otmoldprod bs left join location@otmoldprod loc on loc.location_xid = bs.TRANSIT_PORT group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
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

  var insertList = common.arrayList();

  for(var key in checkServDataMap){
    var insertMap = common.hashMap();
    insertMap.put("execute_bu","CMBU")
    insertMap.put("query_type","bsServ")
    insertMap.put("key_code",key)
    insertMap.put("carrier_id",checkServDataMap.get(key).carrier_id)
    insertMap.put("carrier",checkServDataMap.get(key).carrier)
    insertMap.put("carrier_code",checkServDataMap.get(key).carrier_code)
    insertList.add(insertMap);
  }

  for(var key in checkLocDataMap){
    var insertMap = common.hashMap();
    insertMap.put("execute_bu","CMBU")
    insertMap.put("query_type","bsLoc")
    insertMap.put("key_code",key)
    insertMap.put("md_location_id",checkLocDataMap.get(key).md_location_id)
    insertMap.put("md_location_name",checkLocDataMap.get(key).md_location_name)
    insertMap.put("md_location_postal",checkLocDataMap.get(key).md_location_postal)
    insertMap.put("md_location_country",checkLocDataMap.get(key).md_location_country)
    insertMap.put("md_location_province",checkLocDataMap.get(key).md_location_province)
    insertMap.put("md_location_city",checkLocDataMap.get(key).md_location_city)
    insertMap.put("md_location_description",checkLocDataMap.get(key).md_location_description)
    insertList.add(insertMap);
  }

  $.queryService.delete("base_data_middle").eq("execute_bu", "CMBU").eq("query_type", "bsServ").execute();
  $.queryService.delete("base_data_middle").eq("execute_bu", "CMBU").eq("query_type", "bsLoc").execute();
  $.queryService.batchInsert("base_data_middle", insertList);
  logmsg("===============getCmbuBs4ServData===============end============")
}

//获取四期CMBU运单头-通过中间表
tasks.getCmbuShipment4Datas = function($, taskContext, args){
  logmsg("===============getCmbuShipment4Datas==============start===========")

  //预获取承运商数据
  var servDataList = $.queryService.select("base_data_middle").eq("execute_bu", "CMBU").eq("query_type", "bsServ").findAll();
  var checkServDataMap = common.hashMap();
  for (var i = 0; i < servDataList.length; i++) {
    var map = common.hashMap();
    map.put("carrier_id",servDataList[i].carrier_id);
    map.put("carrier",servDataList[i].carrier);
    map.put("carrier_code",servDataList[i].carrier_code);
    checkServDataMap.put(servDataList[i].key_code,map);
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

  //预获取账套基础数据
  var acSetDataList = $.queryService.select("md_clearing_company").findAll();
  var acSetDataMap = common.hashMap();
  for (var i = 0; i < acSetDataList.length; i++) {
    acSetDataMap.put(acSetDataList[i].code, acSetDataList[i]);
  }

  //预获取成本中心属性基础数据
  var costCenterDataList = $.queryService.select("md_base_data").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("execute_bu","CMBU").findAll();
  var costCenterDataMap = common.hashMap();
  for (var i = 0; i < costCenterDataList.length; i++) {
    costCenterDataMap.put(costCenterDataList[i].sou1, costCenterDataList[i].des);
  }

  //分批处理
  var flag = true;
  var countt = 0;
  var checkLocDataMap = common.hashMap();
  var errorMap = common.hashMap();
  var errorCount = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select bs.* from tri_cmbu_shipment_middle bs) a "
    +" where rownum <= "+ (countt+1)*20000 +")"
    +" where rn > "+ countt*20000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    var locNameList = common.arrayList();
    var counttt = 0
    for (var i = 0; i < selectDatas.length; i++) {
      if (!common.isNullOrEmpty(selectDatas[i].source_name) && selectDatas[i].source_name != 'null') {
        if (!checkLocDataMap.get(selectDatas[i].source_name)) {
          locNameList.add(selectDatas[i].source_name)
        }
      }
      if (!common.isNullOrEmpty(selectDatas[i].dest_name) && selectDatas[i].dest_name != 'null') {
        if (!checkLocDataMap.get(selectDatas[i].dest_name)) {
          locNameList.add(selectDatas[i].dest_name)
        }
      }
      if (!common.isNullOrEmpty(selectDatas[i].source_port_name) && selectDatas[i].source_port_name != 'null') {
        if (!checkLocDataMap.get(selectDatas[i].source_port_name)) {
          locNameList.add(selectDatas[i].source_port_name)
        }
      }
      if (!common.isNullOrEmpty(selectDatas[i].dest_port_name) && selectDatas[i].dest_port_name != 'null') {
        if (!checkLocDataMap.get(selectDatas[i].dest_port_name)) {
          locNameList.add(selectDatas[i].dest_port_name)
        }
      }
      if (!common.isNullOrEmpty(selectDatas[i].transit_port_name) && selectDatas[i].transit_port_name != 'null') {
        if (!checkLocDataMap.get(selectDatas[i].transit_port_name)) {
          locNameList.add(selectDatas[i].transit_port_name)
        }
      }

      counttt++
      if (counttt == 1999) {
        // logmsg("locNameList.length======1=======" + locNameList.length)
        if (locNameList.length > 0) {
          var locDataList = $.queryService.select("base_data_middle").in("key_code",locNameList).eq("execute_bu", "CMBU").eq("query_type", "bsLoc").findAll();
          for (var j = 0; j < locDataList.length; j++) {
            var map = common.hashMap();
            map.put("md_location_id",locDataList[j].md_location_id);
            map.put("md_location_name",locDataList[j].md_location_name);
            map.put("md_location_postal",locDataList[j].md_location_postal);
            map.put("md_location_country",locDataList[j].md_location_country)
            map.put("md_location_province",locDataList[j].md_location_province)
            map.put("md_location_city",locDataList[j].md_location_city)
            map.put("md_location_description",locDataList[j].md_location_description)
            checkLocDataMap.put(locDataList[j].key_code,map);
          }
        }
        locNameList.clear();
        counttt = 0;
      }else if (i == selectDatas.length - 1) {
        logmsg("locNameList.length======2=======" + locNameList.length)
        if (locNameList.length > 0) {
          var locDataList = $.queryService.select("base_data_middle").in("key_code",locNameList).eq("execute_bu", "CMBU").eq("query_type", "bsLoc").findAll();
          for (var j = 0; j < locDataList.length; j++) {
            var map = common.hashMap();
            map.put("md_location_id",locDataList[j].md_location_id);
            map.put("md_location_name",locDataList[j].md_location_name);
            map.put("md_location_postal",locDataList[j].md_location_postal);
            map.put("md_location_country",locDataList[j].md_location_country)
            map.put("md_location_province",locDataList[j].md_location_province)
            map.put("md_location_city",locDataList[j].md_location_city)
            map.put("md_location_description",locDataList[j].md_location_description)
            checkLocDataMap.put(locDataList[j].key_code,map);
          }
        }
        locNameList.clear();
      }
    }


    var insertDataList = common.arrayList();
    var errorList = common.arrayList();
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

      //运输工具数据检查-FIRST_EQUIPMENT_GROUP_GID
      var equipment = common.isNullOrEmpty(selectDatas[i].first_equipment_group_gid) ? null : selectDatas[i].first_equipment_group_gid.replace("TRINA.", "");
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

      //船公司数据检查-VESSEL_GID
      if (!common.isNullOrEmpty(selectDatas[i].vessel_gid) && selectDatas[i].vessel_gid != 'null') {
        var vessel = selectDatas[i].vessel_gid.replace("TRINA.", "")
        if (!shipownerDataMap.get(vessel)) {
          // selectDatas[i].put("error_msg", "船公司无数据：["+ vessel +"]");
          // errorList.add(selectDatas[i]);
          // continue;
          insertDataMap.put("shipowner", vessel);
        }else {
          insertDataMap.put("shipowner_id", shipownerDataMap.get(vessel));
          insertDataMap.put("shipowner", vessel);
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

      //中转港数据检查
      if (!common.isNullOrEmpty(selectDatas[i].transit_port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].transit_port_name) || checkLocDataMap.get(selectDatas[i].transit_port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "中转无数据：["+ selectDatas[i].transit_port_name +"]");
          errorList.add(selectDatas[i]);
          errorMap.put("中转无数据：["+ selectDatas[i].transit_port_name +"]", 1);
          continue;
        }else {
          insertDataMap.put("transit_port_id", checkLocDataMap.get(selectDatas[i].transit_port_name).md_location_id);
          insertDataMap.put("transit_port_name", checkLocDataMap.get(selectDatas[i].transit_port_name).md_location_name);
        }
      }

      //账套数据检查
      if (!common.isNullOrEmpty(selectDatas[i].attribute3)) {
        var clearing_company = selectDatas[i].attribute3;
        if (clearing_company =='TCZ[N]' || clearing_company =='TCZ(N)'){
          clearing_company = "TCZ"
        }
        if(clearing_company =='TST[N]' || clearing_company =='TST(N)'){
          clearing_company = "TST"
        }
        if (!acSetDataMap.get(clearing_company)) {
          selectDatas[i].put("error_msg", "账套无数据：["+ selectDatas[i].attribute3 +"]")
          errorList.add(selectDatas[i]);
          errorMap.put("账套无数据：["+ selectDatas[i].attribute3 +"]", 1);
          // continue;

          insertDataMap.put("clearing_company", selectDatas[i].attribute3);
          // insertDataMap.put("clearing_company_name", acSetDataMap.get(clearing_company).name);
          // insertDataMap.put("clearing_company_erpid", acSetDataMap.get(clearing_company).erp_id);
        }else {
          insertDataMap.put("clearing_company", selectDatas[i].attribute3);
          insertDataMap.put("clearing_company_name", acSetDataMap.get(clearing_company).name);
          insertDataMap.put("clearing_company_erpid", acSetDataMap.get(clearing_company).erp_id);
        }
      }


      if (!common.isNullOrEmpty(selectDatas[i].attribute10) && selectDatas[i].attribute10.indexOf("RMA")>=0) {
        insertDataMap.put("business_type", "RMA业务");//业务类型
      }else {
        insertDataMap.put("business_type", "销售业务");//业务类型
      }

      insertDataMap.put("order_release_id", (selectDatas[i].torr_id == 'null' ? null : selectDatas[i].torr_id));//
      insertDataMap.put("order_no", (selectDatas[i].torr_order_no == 'null' ? null : selectDatas[i].torr_order_no));//
      insertDataMap.put("order_base_id", (selectDatas[i].torr_ob_id == 'null' ? null : selectDatas[i].torr_ob_id));//
      insertDataMap.put("order_base_no", (selectDatas[i].torr_ob_no == 'null' ? null : selectDatas[i].torr_ob_no));//
      insertDataMap.put("shipment_no", selectDatas[i].shipment_xid);//
      insertDataMap.put("shipment_name", selectDatas[i].shipment_name);//
      insertDataMap.put("total_actual_cost", selectDatas[i].total_actual_cost);//总费用
      insertDataMap.put("start_time", selectDatas[i].start_time);//运输开始时间-OTM字段
      insertDataMap.put("end_time", selectDatas[i].end_time);//运输结束时间-OTM字段
      insertDataMap.put("rate_geo_id", selectDatas[i].rate_geo_gid);//原费率ID，后续处理新费率ID
      insertDataMap.put("weight", selectDatas[i].total_weight);//总重量
      insertDataMap.put("volume", selectDatas[i].total_volume);//总体积
      insertDataMap.put("pallets", selectDatas[i].total_ship_unit_count);//总托数
      insertDataMap.put("qty", selectDatas[i].total_item_package_count);//总片数
      insertDataMap.put("inco_term", selectDatas[i].inco_term_gid);//贸易条款
      insertDataMap.put("term_location_text", selectDatas[i].term_location_text);//其他备注
      insertDataMap.put("tariff_organization_name", selectDatas[i].tariff_organization_name);//STALL
      insertDataMap.put("bulk_plan_gid", selectDatas[i].bulk_plan_gid);//调度任务号
      insertDataMap.put("confirm_status", (common.isNullOrEmpty(selectDatas[i].user_defined1_icon_gid) ? null : selectDatas[i].user_defined1_icon_gid.replace("TRINA.BS_","")));//运单确认状态",去除[TRINA.BS_]
      insertDataMap.put("settlement_stage", selectDatas[i].user_defined4_icon_gid);//结算单审批状态
      insertDataMap.put("currency", selectDatas[i].currency_gid);//币种

      // NULL
      // 海外组件
      // 海外料件
      // 国内料件
      // 国内组件
      // OUTBOUND_EU
      // FGI_EU
      var order_type = common.isNullOrEmpty(selectDatas[i].parcel_zone) ? null : selectDatas[i].parcel_zone.replace("TRINA.","").replace("海外", "国际");
      insertDataMap.put("order_type", order_type);

      insertDataMap.put("bl_no", selectDatas[i].attribute1);//提单号
      insertDataMap.put("pi_no", selectDatas[i].attribute2);//OPI
      insertDataMap.put("cost_center", selectDatas[i].attribute4);//成本中心-
      insertDataMap.put("cost_center_attribute", costCenterDataMap.get(selectDatas[i].attribute4));//成本中心属性
      insertDataMap.put("eflow", selectDatas[i].attribute5);//eflow
      insertDataMap.put("customer_name", selectDatas[i].attribute6);//客户信息
      insertDataMap.put("gpi_no", selectDatas[i].attribute7);//GPI NO
      insertDataMap.put("m_vsl_voy", selectDatas[i].attribute8);//母船船名航次
      insertDataMap.put("driver_name", selectDatas[i].attribute9);//司机姓名
      insertDataMap.put("driver_tel", selectDatas[i].attribute10);//司机手机号
      insertDataMap.put("truck_no", selectDatas[i].attribute11);//车牌号
      insertDataMap.put("booking_no", selectDatas[i].attribute12);//订舱号
      insertDataMap.put("container_no", selectDatas[i].attribute13);//集装箱号
      insertDataMap.put("warehouse_remark", selectDatas[i].attribute14);//仓库备注
      insertDataMap.put("seal_no", selectDatas[i].attribute16);//箱封号
      insertDataMap.put("sales_area", selectDatas[i].attribute17);//销售区域
      insertDataMap.put("budget_number", selectDatas[i].attribute18);//预算号
      insertDataMap.put("hq", selectDatas[i].attribute20);//HQ

      var quotation_form = selectDatas[i].attribute_number3 == 'null' ? null : selectDatas[i].attribute_number3;
      if (quotation_form == '4') {
        quotation_form = '6'
      }else if (quotation_form == '5') {
        quotation_form = '7'
      }
      insertDataMap.put("quotation_form", quotation_form);//报价方式(1-招标/2-询价/3-约价/4-大表格/5-指代/14/空)


      // 运输段类型(1/2/3/4/空)
      // 对照运输方式+订单类型字段
      // SHIPMENT_TYPE=1、2、4→1、2、4
      // 国际业务+陆运+3→7
      // 国际业务+海运+3→3
      // 国际业务+空运+3→5
      // 国际业务+铁运+3→6"
      var transport_mode = (selectDatas[i].attribute_number5 == '0') ? '5' : selectDatas[i].attribute_number5;
      transport_mode = transport_mode == 'null' ? null : transport_mode;

      var shipment_type = selectDatas[i].attribute_number4 == 'null' ? null : selectDatas[i].attribute_number4;
      if (shipment_type == '3') {
        if (transport_mode == '1') {
          shipment_type = '7'
        }else if (transport_mode == '3') {
          shipment_type = '5'
        }
      }

      insertDataMap.put("shipment_type", shipment_type);
      insertDataMap.put("transport_mode", transport_mode);//运输方式(0/1/2/3/空)

      insertDataMap.put("early_pickup_date", selectDatas[i].attribute_date2);//
      insertDataMap.put("local_etd", selectDatas[i].attribute_date2);//Local ETD
      insertDataMap.put("local_atd", selectDatas[i].attribute_date3);//Local ATD
      insertDataMap.put("local_eta", selectDatas[i].attribute_date4);//Local ETA
      insertDataMap.put("local_ata", selectDatas[i].attribute_date5);//Local ATA
      insertDataMap.put("f_etd", (common.isNullOrEmpty(selectDatas[i].f_etd) ? selectDatas[i].attribute_date6 : selectDatas[i].f_etd));//
      insertDataMap.put("m_eta", selectDatas[i].attribute_date8);//Oversea ETA

      insertDataMap.put("m_atd", (common.isNullOrEmpty(selectDatas[i].m_atd) ? selectDatas[i].attribute_date7 : selectDatas[i].m_atd));//Oversea ATD
      // insertDataMap.put("m_atd", selectDatas[i].attribute_date7);
      // insertDataMap.put("m_atd", selectDatas[i].m_atd);//

      insertDataMap.put("m_ata", (common.isNullOrEmpty(selectDatas[i].m_ata) ? selectDatas[i].attribute_date9 : selectDatas[i].m_ata));//Oversea ATA
      // insertDataMap.put("m_ata", selectDatas[i].attribute_date9);//Oversea ATA
      // insertDataMap.put("m_ata", selectDatas[i].m_ata);//

      insertDataMap.put("confirm_time", selectDatas[i].attribute_date10);//运单确认时间
      insertDataMap.put("total_adjustment_cost", selectDatas[i].attribute_currency1);//补差费用总和
      insertDataMap.put("total_base_cost", selectDatas[i].attribute_currency2);//基础费用总和
      insertDataMap.put("checkbook_mark", selectDatas[i].attribute_currency3);//对账单标记
      insertDataMap.put("insert_user4", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//
      insertDataMap.put("insert_date4", selectDatas[i].insert_date);//
      insertDataMap.put("update_user4",  (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//
      insertDataMap.put("update_date4", selectDatas[i].update_date);//
      insertDataMap.put("fin_audit_date", selectDatas[i].fin_audit_date);//
      insertDataMap.put("log_audit_user", selectDatas[i].log_audit_user);//
      insertDataMap.put("fin_audit_user", selectDatas[i].fin_audit_user);//
      insertDataMap.put("log_audit_date", selectDatas[i].log_audit_date);//
      insertDataMap.put("f_eta", selectDatas[i].f_eta);//
      insertDataMap.put("m_pol", selectDatas[i].m_pol);//
      insertDataMap.put("f_vsl_voy", selectDatas[i].f_vsl_voy);//
      insertDataMap.put("m_etd", selectDatas[i].m_etd);//
      insertDataMap.put("fin1_audit_date", selectDatas[i].fin1_audit_date);//
      insertDataMap.put("fin1_audit_user", selectDatas[i].fin1_audit_user);//
      insertDataMap.put("pur_audit_date", selectDatas[i].pur_audit_date);//
      insertDataMap.put("pur_audit_user", selectDatas[i].pur_audit_user);//
      insertDataMap.put("approval_opinion", selectDatas[i].remark);//
      insertDataMap.put("cut_off_time", selectDatas[i].cy_exp_date);//截港时间-ie表
      insertDataMap.put("f_ata", selectDatas[i].f_ata);//
      insertDataMap.put("settlement_stage", selectDatas[i].user_defined6_icon_gid);//
      insertDataMap.put("cus_audit_user", selectDatas[i].cus_audit_user);//
      insertDataMap.put("cus_audit_date", selectDatas[i].cus_audit_date);//
      insertDataMap.put("doc_audit_user", selectDatas[i].doc_audit_user);//
      insertDataMap.put("doc_audit_date", selectDatas[i].doc_audit_date);//
      insertDataMap.put("hw_last_event_update", selectDatas[i].hw_last_event_update);//运输事件上次更新时间-ie表
      insertDataMap.put("clearing_company_before", selectDatas[i].attribute3_before);//修改TED后原ERP结算公司
      insertDataMap.put("inner_clearing_company", selectDatas[i].attribute3_inner);//内部结算公司
      insertDataMap.put("inner_clearing_company_erpid", selectDatas[i].attribute3_inner_erpid);//内部结算公司erpid
      insertDataMap.put("hainan_clearing_company", selectDatas[i].hainan_attribute1);//海南结算公司
      insertDataMap.put("hainan_budget_number", selectDatas[i].hainan_attribute2);//海南天合预算号
      insertDataMap.put("hainan_new_cost", selectDatas[i].hainan_attribute_number1);//新费用
      insertDataMap.put("hainan_ori_cost", selectDatas[i].hainan_attribute_number2);//原费用
      insertDataMap.put("hainan_limit_code_id", selectDatas[i].hainan_attribute_number3);//额度记录表id
      insertDataMap.put("hainan_erp_id", selectDatas[i].hainan_attribute_number4);//ERPID
      insertDataMap.put("hainan_occupation_quota", selectDatas[i].hainan_attribute_number5);//占用额度
      insertDataMap.put("hainan_positive_exchange_rate", selectDatas[i].hainan_attribute_number6);//正向汇率
      insertDataMap.put("hainan_reverse_exchange_rate", selectDatas[i].hainan_attribute_number7);//反向汇率
      insertDataMap.put("hainan_additive_ratio", selectDatas[i].hainan_attribute_number8);//加成比例
      insertDataMap.put("multimodal_transport", selectDatas[i].multimodal_transport);//多式联运
      insertDataMap.put("channel", (common.isNullOrEmpty(selectDatas[i].ship_sale_type) || selectDatas[i].ship_sale_type == 'null') ? selectDatas[i].sr_sale_type : selectDatas[i].ship_sale_type);//销售类型
      insertDataMap.put("serv_email", selectDatas[i].sr_serv_email);//承运商邮箱
      insertDataMap.put("erp_return_pos", selectDatas[i].erp_return_pos);//
      insertDataMap.put("checkbook_ids", selectDatas[i].checkbook_ids);//
      insertDataMap.put("send_email_date", selectDatas[i].send_email_date);//
      insertDataMap.put("execute_bu", 'CMBU');//默认CMBU
      insertDataMap.put("data_source", "TMS4");//执行bu默认【TMS4】
      insertDataMap.put("empty_container_address", selectDatas[i].empty_container_address);//
      insertDataMap.put("empty_container_finish_time", selectDatas[i].empty_container_finish_time);//
      insertDataMap.put("goods_in_transit_time", selectDatas[i].goods_in_transit_time);//
      insertDataMap.put("time_in_factory", selectDatas[i].time_in_factory);//
      insertDataMap.put("time_in_transit", selectDatas[i].time_in_transit);//
      insertDataMap.put("is_back", selectDatas[i].is_back);//
      insertDataMap.put("receipt_no", selectDatas[i].receipt_no);//
      insertDataMap.put("is_miscellaneous_transport", selectDatas[i].is_miscellaneous_transport);//
      insertDataMap.put("expected_arrival_factory_time", selectDatas[i].plan_arrival_time);//
      insertDataMap.put("current_node", selectDatas[i].current_node);//
      insertDataMap.put("actual_arrival_factory_time", selectDatas[i].actual_arrival_factory_time);//
      insertDataMap.put("destination_pickup_time", selectDatas[i].destination_pickup_time);//
      insertDataMap.put("customer_sign_time", selectDatas[i].customer_sign_time);//
      insertDataMap.put("pod_file", selectDatas[i].pod_file);//
      insertDataMap.put("back_empty_box_time", selectDatas[i].back_empty_box_time);//
      insertDataMap.put("actual_shipment_time", selectDatas[i].actual_shipment_time);//
      insertDataMap.put("log_work_group", selectDatas[i].log_work_group);//
      insertDataMap.put("is_changed", selectDatas[i].is_changed);//
      insertDataMap.put("query_id", selectDatas[i].query_id);//
      insertDataMap.put("whether_subscribed", selectDatas[i].whether_subscribed);//
      insertDataMap.put("subscription_date", selectDatas[i].subscription_date);//
      insertDataMap.put("quarter", selectDatas[i].rr_quarter);//
      insertDataMap.put("push_wms_flag", selectDatas[i].push_wms_flag);//
      insertDataMap.put("log_email", selectDatas[i].log_email);//
      insertDataMap.put("is_outgoing", selectDatas[i].is_outgoing);//
      insertDataMap.put("item_goods", selectDatas[i].item_goods);//
      insertDataMap.put("total_outbound_power", selectDatas[i].total_outbound_power);//
      insertDataMap.put("power", selectDatas[i].attribute_number7);//
      insertDataMap.put("total_mw", selectDatas[i].attribute_number7/1000000);//
      insertDataMap.put("actual_eta_etd_time", selectDatas[i].actual_eta_etd_time);//
      insertDataMap.put("scp_onload_remark", selectDatas[i].scp_onload_remark);//
      insertDataMap.put("actual_clearance_time", selectDatas[i].actual_clearance_time);//
      insertDataMap.put("s_vsl_voy", selectDatas[i].s_vsl_voy);//
      insertDataMap.put("hn_operations_user", selectDatas[i].hn_operations_user);//
      insertDataMap.put("hn_operations_date", selectDatas[i].hn_operations_date);//
      insertDataMap.put("transaction_path", selectDatas[i].transaction_path);//
      insertDataMap.put("terminal_trade_terms", selectDatas[i].terminal_trade_terms);//
      insertDataMap.put("factory_trade_terms", selectDatas[i].factory_trade_terms);//
      insertDataMap.put("bl_eta", selectDatas[i].bl_eta);//
      insertDataMap.put("bl_ata", selectDatas[i].bl_ata);//
      insertDataMap.put("bl_port_of_destination", selectDatas[i].bl_port_of_destination);//
      insertDataMap.put("consignee_name", selectDatas[i].consignee_name);//
      insertDataMap.put("import_license_number", selectDatas[i].import_license_number);//
      insertDataMap.put("is_old_system", '1');//



      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_shipment", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_shipment", insertDataList);
      }
    }

    logmsg("============countt=============" + countt);
    // logmsg("============errorMap=============" + errorMap);
    // logmsg("============errorList.length=============" + errorList.length);
    errorCount = errorCount + errorList.length
    // if (countt == 4) {
    //   flag = false;
    // }
    countt++;
    if (selectDatas.length < 20000) {
      flag = false;
    }
  }
  logmsg("============errorMap=============" + errorMap);
  logmsg("============errorCount=============" + errorCount);

  logmsg("===============getCmbuShipment4Datas===============end============")
}

//处理四期CMBU订单的费率-30分钟
tasks.handleCmbuOrRatesId = function($, taskContext, args){
  logmsg("===============handleCmbuOrRatesId==============start===========")

  //分批处理
  var flag = true;
  var countt = 0;
  var errorcount = 0;
  var errorMap = common.hashMap();
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select tor.*, bs.land_rate_id as bs_land_rate_id, bs.land_rate_name as bs_land_rate_name, bs.land_rate_label as bs_land_rate_label, bs.trailer_rate_id as bs_trailer_rate_id, bs.trailer_rate_name as bs_trailer_rate_name, bs.trailer_rate_label as bs_trailer_rate_label, bs.local_charge_rate_id as bs_local_charge_rate_id, bs.local_charge_rate_name as bs_local_charge_rate_name, bs.local_charge_rate_label as bs_local_charge_rate_label, bs.ocean_rate_id as bs_ocean_rate_id, bs.ocean_rate_name as bs_ocean_rate_name, bs.ocean_rate_label as bs_ocean_rate_label from tri_tm_order_release tor left join tri_tm_shipment bs on bs.order_release_id = tor.id where tor.execute_bu = 'CMBU') a "
    +" where rownum <= "+ (countt+1)*10000 +")"
    +" where rn > "+ countt*10000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    if (selectDatas.length > 0) {
      var batchUpdateList = common.arrayList();
      var batchUpdateMap = common.hashMap();
      for (var i = 0; i < selectDatas.length; i++) {
        var row = selectDatas[i];

        if (batchUpdateMap.get(selectDatas[i].id)) {
          row = batchUpdateMap.get(selectDatas[i].id)
        }

        row.land_rate_id = !common.isNullOrEmpty(selectDatas[i].bs_land_rate_id) ? row.land_rate_id : selectDatas[i].bs_land_rate_id;
        row.land_rate_name = !common.isNullOrEmpty(selectDatas[i].bs_land_rate_name) ? row.land_rate_name : selectDatas[i].bs_land_rate_name;
        row.land_rate_label = !common.isNullOrEmpty(selectDatas[i].bs_land_rate_label) ? row.land_rate_label : selectDatas[i].bs_land_rate_label;
        row.trailer_rate_id = !common.isNullOrEmpty(selectDatas[i].bs_trailer_rate_id) ? row.trailer_rate_id : selectDatas[i].bs_trailer_rate_id;
        row.trailer_rate_name = !common.isNullOrEmpty(selectDatas[i].bs_trailer_rate_name) ? row.trailer_rate_name : selectDatas[i].bs_trailer_rate_name;
        row.trailer_rate_label = !common.isNullOrEmpty(selectDatas[i].bs_trailer_rate_label) ? row.trailer_rate_label : selectDatas[i].bs_trailer_rate_label;
        row.local_charge_rate_id = !common.isNullOrEmpty(selectDatas[i].bs_local_charge_rate_id) ? row.local_charge_rate_id : selectDatas[i].bs_local_charge_rate_id;
        row.local_charge_rate_name = !common.isNullOrEmpty(selectDatas[i].bs_local_charge_rate_name) ? row.local_charge_rate_name : selectDatas[i].bs_local_charge_rate_name;
        row.local_charge_rate_label = !common.isNullOrEmpty(selectDatas[i].bs_local_charge_rate_label) ? row.local_charge_rate_label : selectDatas[i].bs_local_charge_rate_label;
        row.ocean_rate_id = !common.isNullOrEmpty(selectDatas[i].bs_ocean_rate_id) ? row.ocean_rate_id : selectDatas[i].bs_ocean_rate_id;
        row.ocean_rate_name = !common.isNullOrEmpty(selectDatas[i].bs_ocean_rate_name) ? row.ocean_rate_name : selectDatas[i].bs_ocean_rate_name;
        row.ocean_rate_label = !common.isNullOrEmpty(selectDatas[i].bs_ocean_rate_label) ? row.ocean_rate_label : selectDatas[i].bs_ocean_rate_label;

        batchUpdateMap.put(selectDatas[i].id, row);
      }

      for (var key in batchUpdateMap) {
        batchUpdateList.add(batchUpdateMap.get(key))
      }

      $.queryService.batchUpdate("tm_order_release", batchUpdateList, "land_rate_id", "land_rate_name", "land_rate_label", "trailer_rate_id", "trailer_rate_name", "trailer_rate_label", "local_charge_rate_id", "local_charge_rate_name", "local_charge_rate_label", "ocean_rate_id", "ocean_rate_name", "ocean_rate_label")
    }else {
      flag = false;
    }
    countt++;
  }

  logmsg("============errorMap=============" + errorMap);
  logmsg("============errorCount=============" + errorCount);

  logmsg("===============handleCmbuOrRatesId===============end============")
}

//获取四期CMBU运单明细
tasks.getCmbuShipmentLines4Datas = function($, taskContext, args){
  logmsg("===============getCmbuShipmentLines4Datas==============start===========")


  //地址数据
  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from tri_shipment_line@otmoldprod ob left join location@otmoldprod sourceLoc on sourceLoc.location_gid = ob.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_shipment_line@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_shipment_line@otmoldprod ob left join location@otmoldprod loc on loc.location_xid = ob.PUT_AWAY_ZONE group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap();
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

  //预获取仓库信息
  var checkWhDataMap = common.hashMap();
  var whDataList = $.queryService.select("md_location").eq("type","warehouse").findAll();
  for (var i = 0; i < whDataList.length; i++) {
    checkWhDataMap.put(whDataList[i].code, whDataList[i]);
  }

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
  var errorCount = 0;
  var errorMap = common.hashMap();
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select orr.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, (case when putZone.attribute5 = '交通港' then putZone.location_name else putZone.location_xid end) as put_zone from tri_shipment_line@otmoldprod orr left join location@otmoldprod sourloc on sourloc.location_gid = orr.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = orr.dest_location_gid left join location@otmoldprod putZone on putZone.location_xid = orr.PUT_AWAY_ZONE ) a "
    +" where rownum <= "+ (countt+1)*20000 +")"
    +" where rn > "+ countt*20000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    //预处理运单头信息
    var bsHeadSet = new java.util.HashSet();
    var bsHeadList = common.arrayList();
    var newBsData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      bsHeadSet.add(selectDatas[i].shipment_gid.replace("TRINA.",""))
    }
    var bsHeadCount = 0;
    logmsg("===========bsHeadSet.size()==========" + bsHeadSet.size());
    bsHeadSet.forEach(function(setr){
      bsHeadCount++;
      if (bsHeadList.length <= 1999) {
        bsHeadList.add(setr)
      }else {
        var newBsData1 = $.queryService.select("tm_shipment").in("shipment_no", bsHeadList).eq("execute_bu","CMBU").findAll("shipment_no","id");
        newBsData.addAll(newBsData1);
        newBsData1.clear()
        bsHeadList.clear()
        bsHeadList.add(setr)
      }

      if (bsHeadCount == bsHeadSet.size()) {
        var newBsData1 = $.queryService.select("tm_shipment").in("shipment_no", bsHeadList).eq("execute_bu","CMBU").findAll("shipment_no","id");
        newBsData.addAll(newBsData1);
        newBsData1.clear()
        bsHeadList.clear()
      }
    })
    var newBsDataMap = common.hashMap();
    for (var i = 0; i < newBsData.length; i++) {
      newBsDataMap.put(newBsData[i].shipment_no, newBsData[i])
    }

    //预处理基础订单明细Id+头ID信息
    var oblHeadSet = new java.util.HashSet();
    var oblHeadList = common.arrayList();
    var newOblData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      if (!common.isNullOrEmpty(selectDatas[i].order_base_line_gid)) {
        oblHeadSet.add(selectDatas[i].order_base_line_gid.replace("TRINA.",""))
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

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();

      //始发地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
        if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
          errorCount++;
          errorMap.put("始发地无数据：["+ selectDatas[i].source_name +"]", selectDatas[i].id);
          continue;
        }else {
          insertDataMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
          insertDataMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
          insertDataMap.put("source_location_postal", checkLocDataMap.get(selectDatas[i].source_name).md_location_postal);
          insertDataMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
          insertDataMap.put("source_location_province", checkLocDataMap.get(selectDatas[i].source_name).md_location_province);
          insertDataMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
          insertDataMap.put("source_location_description", checkLocDataMap.get(selectDatas[i].source_name).md_location_description);
          insertDataMap.put("source_location_type", checkLocDataMap.get(selectDatas[i].source_name).md_location_type);
        }
      }

      //目的地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
        if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
          errorCount++;
          errorMap.put("目的地无数据：["+ selectDatas[i].dest_name +"]", selectDatas[i].id);
          continue;
        }else {
          insertDataMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
          insertDataMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
          insertDataMap.put("dest_location_postal", checkLocDataMap.get(selectDatas[i].dest_name).md_location_postal);
          insertDataMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
          insertDataMap.put("dest_location_province", checkLocDataMap.get(selectDatas[i].dest_name).md_location_province);
          insertDataMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
          insertDataMap.put("dest_location_description", checkLocDataMap.get(selectDatas[i].dest_name).md_location_description);
          insertDataMap.put("dest_location_type", checkLocDataMap.get(selectDatas[i].dest_name).md_location_type);
        }
      }

      //库区数据检查
      if (!common.isNullOrEmpty(selectDatas[i].put_zone)) {
        if (!checkLocDataMap.get(selectDatas[i].put_zone) || checkLocDataMap.get(selectDatas[i].put_zone) == 'noMdLocData') {
          errorCount++;
          errorMap.put("库区无数据：["+ selectDatas[i].put_zone +"]", selectDatas[i].id);
          continue;
        }else {
          insertDataMap.put("reservoir_area_id", checkLocDataMap.get(selectDatas[i].put_zone).md_location_id);
          insertDataMap.put("reservoir_area", checkLocDataMap.get(selectDatas[i].put_zone).md_location_name);
          insertDataMap.put("reservoir_area_code", checkLocDataMap.get(selectDatas[i].put_zone).md_location_code);
        }
      }

      //仓库数据检查-WHSE_ID
      if (!common.isNullOrEmpty(selectDatas[i].whse_id)) {
        if (!checkWhDataMap.get(selectDatas[i].whse_id)) {
          errorCount++;
          errorMap.put("仓库无数据：["+ selectDatas[i].whse_id +"]", selectDatas[i].id);
          continue;
        }else {
          insertDataMap.put("warehouse_id", checkWhDataMap.get(selectDatas[i].whse_id).id);
          insertDataMap.put("warehouse_name", checkWhDataMap.get(selectDatas[i].whse_id).name);
          insertDataMap.put("warehouse_refer_code", checkWhDataMap.get(selectDatas[i].whse_id).code);
        }
      }

      //物料基础数据校验
      if (!common.isNullOrEmpty(selectDatas[i].packaged_item_xid)) {
        if (!productDataMap.get(selectDatas[i].packaged_item_xid)) {
          insertDataMap.put("product_name", selectDatas[i].packaged_item_xid);
          insertDataMap.put("product_code", selectDatas[i].packaged_item_xid);
        }else {
          insertDataMap.put("product_id", productDataMap.get(selectDatas[i].packaged_item_xid).get("id"));
          insertDataMap.put("product_name", productDataMap.get(selectDatas[i].packaged_item_xid).get("name"));
          insertDataMap.put("product_code", productDataMap.get(selectDatas[i].packaged_item_xid).get("code"));
          insertDataMap.put("product_type", productDataMap.get(selectDatas[i].packaged_item_xid).get("type"));
          insertDataMap.put("category1", productDataMap.get(selectDatas[i].packaged_item_xid).get("category1"));
          insertDataMap.put("category2", productDataMap.get(selectDatas[i].packaged_item_xid).get("category2"));
          insertDataMap.put("category3", productDataMap.get(selectDatas[i].packaged_item_xid).get("category3"));
          insertDataMap.put("category4", productDataMap.get(selectDatas[i].packaged_item_xid).get("category4"));
        }
      }

      //运单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].shipment_gid)) {
        if (!newBsDataMap.get(selectDatas[i].shipment_gid.replace("TRINA.",""))) {
          errorCount++;
          errorMap.put("运单表头无数据：["+ selectDatas[i].shipment_gid +"]",selectDatas[i].id);
          continue;
        }else {
          var spHead = newBsDataMap.get(selectDatas[i].shipment_gid.replace("TRINA.",""));
          insertDataMap.put("shipment_id", spHead.id);
          insertDataMap.put("shipment_no", spHead.shipment_no);
        }
      }else {
        errorCount++;
        errorMap.put("无运单GID数据：["+ selectDatas[i].shipment_gid +"]",selectDatas[i].id);
        continue;
      }

      //基础订单头+明细数据处理
      if (!common.isNullOrEmpty(selectDatas[i].order_base_line_gid)) {
        if (!newOblDataMap.get(selectDatas[i].order_base_line_gid.replace("TRINA.",""))) {
          errorCount++;
          errorMap.put("基础订单明细表无数据：["+ selectDatas[i].order_base_line_gid +"]", selectDatas[i].id);
          continue;
        }else {
          var spHead = newOblDataMap.get(selectDatas[i].order_base_line_gid.replace("TRINA.",""));
          insertDataMap.put("order_base_line_id", spHead.id);
          insertDataMap.put("order_base_line_no", spHead.order_base_line_no);
          insertDataMap.put("order_base_id", spHead.order_base_id);
          // insertDataMap.put("order_base_no", spHead.order_base_no);
          insertDataMap.put("shipping_advice_id", spHead.shipping_advice_id);
          // insertDataMap.put("shipping_advice_refer_id", spHead.shipping_advice_refer_id);
          insertDataMap.put("shipping_advice_no", spHead.shipping_advice_no);
          insertDataMap.put("shipping_advice_line_id", spHead.shipping_advice_line_id);
          insertDataMap.put("shipping_advice_line_no", spHead.shipping_advice_line_no);
          // insertDataMap.put("shipping_advice_line_xid", spHead.shipping_advice_line_xid);
        }
      }

      // insertDataMap.put("id",selectDatas[i].id);//id
      insertDataMap.put("shipment_line_no",selectDatas[i].id);//id
      insertDataMap.put("early_pickup_date",selectDatas[i].early_pickup_date);//预计提货日期
      insertDataMap.put("so",selectDatas[i].so);//内部so
      insertDataMap.put("so_line_no",selectDatas[i].so_line_no);//SO行号
      insertDataMap.put("customer",selectDatas[i].customer);//客户名称
      insertDataMap.put("gpi",selectDatas[i].gpi_no);//GPI NO.
      insertDataMap.put("customer_pi",selectDatas[i].customer_pi_number);//Customer PI No.
      insertDataMap.put("lot_no",selectDatas[i].lot_no);//Lot No.
      insertDataMap.put("qty",selectDatas[i].qty);//片数
      insertDataMap.put("pallets",selectDatas[i].pallets);//托盘数
      insertDataMap.put("weight",selectDatas[i].weight);//重量
      insertDataMap.put("volume",selectDatas[i].volume);//体积
      insertDataMap.put("pol_td",selectDatas[i].pol_td);//始发地TD标识（1表示离开始发地）
      insertDataMap.put("power",selectDatas[i].power);//功率
      insertDataMap.put("current_grading",selectDatas[i].current_grading);//电流分档
      insertDataMap.put("free_qty",selectDatas[i].free_qty);//免费片数
      insertDataMap.put("package_type",selectDatas[i].package);//大小包装
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      insertDataMap.put("scp_deleted",selectDatas[i].scp_deleted);//改单标识
      insertDataMap.put("supplier",selectDatas[i].supplier);//供应商
      insertDataMap.put("sizes",selectDatas[i].sizes);//尺寸
      insertDataMap.put("scp_weight",selectDatas[i].scp_weight);//重量
      insertDataMap.put("release_batch",selectDatas[i].release_batch);//发货批次

      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_shipment_line", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        logmsg("============insertDataList.length=============" + insertDataList.length);
        $.queryService.batchInsert("tm_shipment_line", insertDataList);
      }
    }

    logmsg("============countt=============" + countt);
    // logmsg("============insertDataList.length=============" + insertDataList.length);
    // $.queryService.batchInsert("tm_order_release", insertDataList);
    countt++;
    if (selectDatas.length < 20000) {
      flag = false;
    }
  }

  logmsg("============errorMap=============" + errorMap);
  logmsg("============errorCount=============" + errorCount);

  logmsg("===============getCmbuShipmentLines4Datas===============end============")
}

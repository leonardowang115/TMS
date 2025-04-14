function logmsg(msg) {
    common.getLogger("**********cmbuOrderBaseHandle.js**********").info(msg);
}

//获取四期CMBU基础订单头
tasks.getCmbuOrderBase4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderBase4Datas==============start===========")

  var selectSql = "select ob.*, loc.attribute20, (case when sorceLoc.attribute5 = '交通港' then sorceLoc.location_name else sorceLoc.location_xid end) as source_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when sorcePort.attribute5 = '交通港' then sorcePort.location_name else sorcePort.location_xid end) as source_port_name, (case when destPort.attribute5 = '交通港' then destPort.location_name else destPort.location_xid end) as dest_port_name, (case when transitPort.attribute5 = '交通港' then transitPort.location_name else transitPort.location_xid end) as transit_port_name from tri_order_base@otmoldprod ob left join location@otmoldprod sorceLoc on sorceLoc.location_gid = ob.SOURCE_LOCATION_GID left join location@otmoldprod destLoc on destLoc.location_gid = ob.DEST_LOCATION_GID left join location@otmoldprod sorcePort on sorcePort.location_gid = ob.PORT_OF_LOAD_LOCATION_GID left join location@otmoldprod destPort on destPort.location_gid = ob.PORT_OF_DIS_LOCATION_GID left join location@otmoldprod transitPort on transitPort.location_xid = ob.TRANSIT_PORT left join location@otmoldprod loc on loc.location_gid = ob.servprov_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) as loc_xid from tri_order_base@otmoldprod ob left join location@otmoldprod sourceLoc on sourceLoc.location_gid = ob.SOURCE_LOCATION_GID group by (case when sourceLoc.attribute5 = '交通港' then sourceLoc.location_name else sourceLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.PORT_OF_LOAD_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.PORT_OF_DIS_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base@otmoldprod ob left join location@otmoldprod loc on loc.location_xid = ob.TRANSIT_PORT group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var selectGroupServSql = "select loc.attribute20 from tri_order_base@otmoldprod ob left join location@otmoldprod loc on loc.location_gid = ob.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  var checkLocDataMap = common.hashMap()
  var checkServDataMap = common.hashMap();

  //承运商数据处理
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

  var tmOrderBaseInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var tmOrderBaseInsertMap = common.hashMap();

    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
      if (!checkServDataMap.get(selectDatas[i].attribute20)) {
        selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
        tmOrderBaseInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
      }
    }

    //运输工具数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString().replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment) && equipment != 'null') {
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        tmOrderBaseInsertMap.put("equipment_group", equipment);
      }
    }

    //船公司数据检查
    if (!common.isNullOrEmpty(selectDatas[i].inspection_number)) {
      if (!shipownerDataMap.get(selectDatas[i].inspection_number)) {
        selectDatas[i].put("error_msg", "船公司无数据：["+ selectDatas[i].inspection_number +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("shipowner_id", shipownerDataMap.get(selectDatas[i].inspection_number));
        tmOrderBaseInsertMap.put("shipowner", selectDatas[i].inspection_number);
      }
    }

    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        tmOrderBaseInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
      }
    }

    //目的地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        tmOrderBaseInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
      }
    }

    //起运港数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_port_name) || checkLocDataMap.get(selectDatas[i].source_port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "起运港无数据：["+ selectDatas[i].source_port_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_id);
        tmOrderBaseInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_name);
      }
    }

    //目的港数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_port_name) || checkLocDataMap.get(selectDatas[i].dest_port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的港无数据：["+ selectDatas[i].dest_port_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_id);
        tmOrderBaseInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_name);
      }
    }

    //中转港数据检查
    if (!common.isNullOrEmpty(selectDatas[i].transit_port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].transit_port_name) || checkLocDataMap.get(selectDatas[i].transit_port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "中转港无数据：["+ selectDatas[i].transit_port_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmOrderBaseInsertMap.put("transit_port_id", checkLocDataMap.get(selectDatas[i].transit_port_name).md_location_id);
        tmOrderBaseInsertMap.put("transit_port_name", checkLocDataMap.get(selectDatas[i].transit_port_name).md_location_name);
      }
    }

    //数据构造
    tmOrderBaseInsertMap.put("shipping_advice_refer_id", (!common.isNullOrEmpty(selectDatas[i].shipping_advice_gid) ? selectDatas[i].shipping_advice_gid.replace("TRINA.","") : null));//发货通知
    tmOrderBaseInsertMap.put("order_base_no", selectDatas[i].order_base_xid);//基础订单XID
    tmOrderBaseInsertMap.put("status", selectDatas[i].status);//状态
    tmOrderBaseInsertMap.put("data_source", "TMS4");//数据来源
    tmOrderBaseInsertMap.put("is_old_system", '1');//
    tmOrderBaseInsertMap.put("order_type", selectDatas[i].order_type.replace("海外", "国际"));//订单类型
    tmOrderBaseInsertMap.put("rr_quarter", selectDatas[i].rr_quarter);//销售确认季度
    tmOrderBaseInsertMap.put("channel", selectDatas[i].channel);//销售类型
    tmOrderBaseInsertMap.put("create_date", selectDatas[i].create_date);//创建日期
    tmOrderBaseInsertMap.put("region", selectDatas[i].region);//Region
    tmOrderBaseInsertMap.put("sales_area", selectDatas[i].sales_area);//销售区域
    if (!common.isNullOrEmpty(selectDatas[i].sales_area) && selectDatas[i].sales_area.indexOf("RMA")>=0) {
      tmOrderBaseInsertMap.put("business_type", "RMA业务");//业务类型
    }else {
      tmOrderBaseInsertMap.put("business_type", "销售业务");//业务类型
    }
    tmOrderBaseInsertMap.put("customer", selectDatas[i].customer);//Customer 项目/客户
    tmOrderBaseInsertMap.put("pi_number", selectDatas[i].pi_number);//GPI NO.
    tmOrderBaseInsertMap.put("opi_number", selectDatas[i].opi_number);//OPI NO.
    tmOrderBaseInsertMap.put("inco_term", selectDatas[i].inco_term_gid);//贸易条款
    tmOrderBaseInsertMap.put("customer_inco_term", selectDatas[i].customer_inco_term_gid);//客户贸易条款
    tmOrderBaseInsertMap.put("plan_arrange_date", selectDatas[i].plan_arrange_date);//计划放货日期
    tmOrderBaseInsertMap.put("saler", selectDatas[i].saler);//销售
    tmOrderBaseInsertMap.put("salesman_responsible_area", selectDatas[i].salesman_responsible_area);//销售负责区域
    tmOrderBaseInsertMap.put("total_mw", selectDatas[i].total_mw);//兆瓦MW(总功率)
    tmOrderBaseInsertMap.put("power", selectDatas[i].power);//功率
    tmOrderBaseInsertMap.put("qty", selectDatas[i].qty);//Qty(PCS)
    tmOrderBaseInsertMap.put("current_node", selectDatas[i].current_node);//当前节点
    tmOrderBaseInsertMap.put("bl_no", selectDatas[i].bl_no);//提单号
    tmOrderBaseInsertMap.put("ship_name", selectDatas[i].ship_name);//船名
    tmOrderBaseInsertMap.put("voyage_number", selectDatas[i].voyage_number);//航次
    tmOrderBaseInsertMap.put("actual_pack_time", selectDatas[i].actual_pack_time);//实际装箱时间
    tmOrderBaseInsertMap.put("actual_arrival_time", selectDatas[i].actual_arrival_time);//实际进港时间
    tmOrderBaseInsertMap.put("actual_shipment_time", selectDatas[i].actual_shipment_time);//实际装船日期
    tmOrderBaseInsertMap.put("actual_sail_time", selectDatas[i].actual_sail_time);//实际开船时间
    tmOrderBaseInsertMap.put("actual_arrive_port_time", selectDatas[i].actual_arrive_port_time);//实际到港时间
    tmOrderBaseInsertMap.put("actual_clearance_time", selectDatas[i].actual_clearance_time);//实际清关日期
    tmOrderBaseInsertMap.put("actual_pickup_time", selectDatas[i].estimated_pickup_time);//实际提重箱日期
    tmOrderBaseInsertMap.put("actual_return_box_time", selectDatas[i].estimated_return_box_time);//实际还箱日期
    tmOrderBaseInsertMap.put("customs_clearance_time", selectDatas[i].customs_clearance_time);//报关放行时间
    tmOrderBaseInsertMap.put("etd", selectDatas[i].etd);//预计开船时间
    tmOrderBaseInsertMap.put("eta", selectDatas[i].eta);//预计到港时间
    // tmOrderBaseInsertMap.put("etd", selectDatas[i].m_etd);//M ETD-无数据，不处理
    // tmOrderBaseInsertMap.put("eta", selectDatas[i].m_eta);//M ETA-无数据，不处理
    tmOrderBaseInsertMap.put("epo", selectDatas[i].epo);//预计开港时间(Estimated opening time)
    tmOrderBaseInsertMap.put("epc", selectDatas[i].epc);//预计截港时间(Estimated port closing time)
    tmOrderBaseInsertMap.put("early_pickup_date", selectDatas[i].early_pickup_date);//预计提货日期
    tmOrderBaseInsertMap.put("released_qty", selectDatas[i].released_qty);//已发放数量
    tmOrderBaseInsertMap.put("unreleased_qty", selectDatas[i].unreleased_qty);//未发放数量
    tmOrderBaseInsertMap.put("clearing_company", selectDatas[i].clearing_company);//天合结算公司
    tmOrderBaseInsertMap.put("cost_center", selectDatas[i].cost_center);//成本中心
    tmOrderBaseInsertMap.put("booking_no", selectDatas[i].booking_no);//托书号/订舱号
    tmOrderBaseInsertMap.put("quotation_form", selectDatas[i].quotation_form);//报价形式
    tmOrderBaseInsertMap.put("multimodal_transport", selectDatas[i].multimodal_transport);//多式联运
    tmOrderBaseInsertMap.put("f_vsl_voy", selectDatas[i].f_vsl_voy);//F VSL/VOY
    tmOrderBaseInsertMap.put("m_vsl_voy", selectDatas[i].m_vsl_voy);//M VSL/VOY
    tmOrderBaseInsertMap.put("m_pol", selectDatas[i].m_pol);//M POL
    tmOrderBaseInsertMap.put("f_etd", selectDatas[i].f_etd);//F ETD
    tmOrderBaseInsertMap.put("f_eta", selectDatas[i].f_eta);//F ETA
    tmOrderBaseInsertMap.put("transport_mode", selectDatas[i].transport_mode);//运输方式
    tmOrderBaseInsertMap.put("arrange_date", selectDatas[i].arrange_date);//放货日期
    tmOrderBaseInsertMap.put("eflow", selectDatas[i].eflow);//EFLOW号
    tmOrderBaseInsertMap.put("estimated_delivery_time", selectDatas[i].estimated_delivery_time);//预计到达时间
    tmOrderBaseInsertMap.put("booking_commission_date", selectDatas[i].booking_commission_date);//发起订舱委托时间
    tmOrderBaseInsertMap.put("booking_remark", selectDatas[i].booking_remark);//订舱委托备注
    tmOrderBaseInsertMap.put("booking_status", selectDatas[i].booking_status);//订舱状态
    tmOrderBaseInsertMap.put("total_qty", selectDatas[i].total_qty);//total Qty(PCS)
    tmOrderBaseInsertMap.put("max_model", selectDatas[i].max_model);//最大车型
    tmOrderBaseInsertMap.put("ctr", selectDatas[i].ctr);//CTR(预估集装箱箱量)
    tmOrderBaseInsertMap.put("pallets", selectDatas[i].pallets);//托盘数
    tmOrderBaseInsertMap.put("remark", selectDatas[i].remark);//备注
    tmOrderBaseInsertMap.put("insert_date4", selectDatas[i].insert_date);//创建日期
    tmOrderBaseInsertMap.put("update_date4", selectDatas[i].update_date);//更新日期
    tmOrderBaseInsertMap.put("insert_user4", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    tmOrderBaseInsertMap.put("update_user4", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    tmOrderBaseInsertMap.put("cms_status", selectDatas[i].cms_status);//CMS报关信息接口状态
    tmOrderBaseInsertMap.put("image_group", selectDatas[i].image_group);//图片文件集合
    tmOrderBaseInsertMap.put("erp_status", selectDatas[i].erp_status);//ERP-POD状态
    tmOrderBaseInsertMap.put("delivery_time", selectDatas[i].delivery_time);//交货时间
    tmOrderBaseInsertMap.put("delivery_number", selectDatas[i].delivery_number);//交货数量
    tmOrderBaseInsertMap.put("on_board_time", selectDatas[i].on_board_time);//On board 日期
    tmOrderBaseInsertMap.put("check_address", selectDatas[i].check_address);//查验地址
    tmOrderBaseInsertMap.put("feedback_time", selectDatas[i].feedback_time);//反馈时间
    tmOrderBaseInsertMap.put("feedback_status", selectDatas[i].feedback_status);//报关状态
    tmOrderBaseInsertMap.put("file_upload_time", selectDatas[i].file_upload_time);//文件上传时间
    tmOrderBaseInsertMap.put("file_upload_user", (!common.isNullOrEmpty(selectDatas[i].file_upload_user) ? selectDatas[i].file_upload_user.replace("TRINA","DEFAULT") : null));//文件上传人
    tmOrderBaseInsertMap.put("customs_transit_length", selectDatas[i].customs_transit_length);//报关在途时长
    tmOrderBaseInsertMap.put("is_miscellaneous_transport", selectDatas[i].is_miscellaneous_transport);//是否杂项运输
    tmOrderBaseInsertMap.put("require_etd", selectDatas[i].require_etd);//要求ETD
    tmOrderBaseInsertMap.put("require_eta", selectDatas[i].require_eta);//要求ETA
    tmOrderBaseInsertMap.put("destination_port_free_date", selectDatas[i].destination_port_free_date);//目的港免箱期
    tmOrderBaseInsertMap.put("query_id", selectDatas[i].query_id);//订阅返回id
    tmOrderBaseInsertMap.put("whether_subscribed", selectDatas[i].whether_subscribed);//是否已订阅
    tmOrderBaseInsertMap.put("subscription_date", selectDatas[i].subscription_date);//订阅日期
    tmOrderBaseInsertMap.put("log_work_group", selectDatas[i].log_work_group);//物流工作组
    tmOrderBaseInsertMap.put("actual_delivery_time", selectDatas[i].attribute_date3);//Attribute Date3
    tmOrderBaseInsertMap.put("plan_arrival_time", selectDatas[i].plan_arrival_time);//预计到厂时间
    tmOrderBaseInsertMap.put("ship_schedule_id", selectDatas[i].ship_schedule_id);//船期订阅id
    tmOrderBaseInsertMap.put("free_qty", selectDatas[i].free_qty);//免费片数
    tmOrderBaseInsertMap.put("cancel_reason", selectDatas[i].cancel_reason);//取消/变更委托原因
    tmOrderBaseInsertMap.put("push_cms", selectDatas[i].push_cms);//是否推送cms
    tmOrderBaseInsertMap.put("terminal_customer", selectDatas[i].terminal_customer);//终端客户
    tmOrderBaseInsertMap.put("destination_port_free_date2", selectDatas[i].destination_port_free_date2);//目的港免堆期
    tmOrderBaseInsertMap.put("fob_cut_off_time", selectDatas[i].fob_cut_off_time);//FOB截单时间
    tmOrderBaseInsertMap.put("loading_upload_status", selectDatas[i].loading_upload_status);//提单上传状态
    tmOrderBaseInsertMap.put("reason", selectDatas[i].reason);//驳回原因
    tmOrderBaseInsertMap.put("return_user", (!common.isNullOrEmpty(selectDatas[i].return_user) ? selectDatas[i].return_user.replace("TRINA","DEFAULT") : null));//驳回人
    tmOrderBaseInsertMap.put("total_volume", selectDatas[i].total_volume);//总体积
    tmOrderBaseInsertMap.put("total_weight", selectDatas[i].total_weight);//总重量
    tmOrderBaseInsertMap.put("total_count", selectDatas[i].total_count);//总数量
    tmOrderBaseInsertMap.put("jmt_file", selectDatas[i].jmt_file);//件毛体附件
    tmOrderBaseInsertMap.put("booking_confirmation_remark", selectDatas[i].booking_confirmation_remark);//订舱确认备注
    tmOrderBaseInsertMap.put("send_email", selectDatas[i].send_email);//是否重新推送邮件
    tmOrderBaseInsertMap.put("scp_onload_remark", selectDatas[i].scp_onload_remark);//换单备注
    tmOrderBaseInsertMap.put("actual_empty_pickup_time", selectDatas[i].estimated_empty_pickup_time);//实际提重箱日期
    tmOrderBaseInsertMap.put("zx_user", selectDatas[i].zx_user);//装箱人员
    tmOrderBaseInsertMap.put("change_message", selectDatas[i].change_message);//修改记录
    tmOrderBaseInsertMap.put("f_ata", selectDatas[i].f_ata);//驳船时间到港时间
    tmOrderBaseInsertMap.put("f_atd", selectDatas[i].f_atd);//驳船实际开船时间
    tmOrderBaseInsertMap.put("push_carrier", selectDatas[i].push_carrier);//是否推送承运商
    tmOrderBaseInsertMap.put("bl_eta", selectDatas[i].bl_eta);//提单预计到港日期
    tmOrderBaseInsertMap.put("bl_ata", selectDatas[i].bl_ata);//提单实际到港日期
    tmOrderBaseInsertMap.put("bl_port_of_destination", selectDatas[i].bl_port_of_destination);//提单目的港
    tmOrderBaseInsertMap.put("ob_generate_source", "scp");//数据来源
    tmOrderBaseInsertMap.put("execute_bu", "CMBU");//BU

    tmOrderBaseInsertList.add(tmOrderBaseInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_order_base", tmOrderBaseInsertList);
  logmsg("===============getCmbuOrderBase4Datas===============end============")
}

//获取四期CMBU基础订单明细
tasks.getCmbuOrderBaseLine4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderBaseLine4Datas==============start===========")

  var selectGroupSourceAndDestLocSql = "select * from (select (case when sourLoc.attribute5 = '交通港' then sourLoc.location_name else sourLoc.location_xid end) as loc_xid from tri_order_base_line@otmoldprod sp left join location@otmoldprod sourLoc on sourLoc.location_gid = sp.SOURCE_LOCATION_GID group by (case when sourLoc.attribute5 = '交通港' then sourLoc.location_name else sourLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base_line@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base_line@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.RESERVOIR_AREA_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_order_base_line@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.PORT_OF_DIS_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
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
  var productDataMap = common.hashMap();
  for (var i = 0; i < productDataList.length; i++) {
    productDataMap.put(productDataList[i].code, productDataList[i]);
  }

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select spl.*, (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as port_name, (case when sourLoc.attribute5 = '交通港' then sourLoc.location_name else sourLoc.location_xid end) as source_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when reareaLoc.attribute5 = '交通港' then reareaLoc.location_name else reareaLoc.location_xid end) as rearea_name from tri_order_base_line@otmoldprod spl left join location@otmoldprod portLoc on portLoc.location_gid = spl.PORT_OF_DIS_LOCATION_GID left join location@otmoldprod sourLoc on sourLoc.location_gid = spl.SOURCE_LOCATION_GID left join location@otmoldprod destLoc on destLoc.location_gid = spl.DEST_LOCATION_GID left join location@otmoldprod reareaLoc on reareaLoc.location_gid = spl.RESERVOIR_AREA_GID left join tri_order_base@otmoldprod ob on ob.order_base_gid = spl.order_base_gid) a "
    +"where rownum <= "+ (countt+1)*10000 +")"
    +"where rn > "+ countt*10000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理发货通知头信息
    var spHeadSet = new java.util.HashSet();
    var spHeadList = common.arrayList();
    var newSpData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      spHeadSet.add(selectDatas[i].shipping_advice_gid.replace("TRINA.",""))
    }
    var spHeadCount = 0;
    logmsg("===========spHeadSet.size()==========" + spHeadSet.size());
    spHeadSet.forEach(function(setr){
      spHeadCount++;
      if (spHeadList.length <= 1999) {
        spHeadList.add(setr)
      }else {
        var newSpData1 = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id", spHeadList).findAll("shipping_advice_no","shipping_advice_refer_id","id");
        newSpData.addAll(newSpData1);
        newSpData1.clear()
        spHeadList.clear()
        spHeadList.add(setr)
      }

      if (spHeadCount == spHeadSet.size()) {
        var newSpData1 = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id", spHeadList).findAll("shipping_advice_no","shipping_advice_refer_id","id");
        newSpData.addAll(newSpData1);
        newSpData1.clear()
        spHeadList.clear()
      }
    })
    var newSpDataMap = common.hashMap();
    for (var i = 0; i < newSpData.length; i++) {
      newSpDataMap.put(newSpData[i].shipping_advice_refer_id, newSpData[i])
    }

    //预处理基础订单头信息
    var obHeadSet = new java.util.HashSet();
    var obHeadList = common.arrayList();
    var newObData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      obHeadSet.add(selectDatas[i].order_base_gid.replace("TRINA.",""))
    }
    var obHeadCount = 0;
    logmsg("===========obHeadSet.size()==========" + obHeadSet.size());
    obHeadSet.forEach(function(setr){
      obHeadCount++;
      if (obHeadList.length <= 1999) {
        obHeadList.add(setr)
      }else {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
        obHeadList.add(setr)
      }

      if (obHeadCount == obHeadSet.size()) {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
      }
    })
    var newObDataMap = common.hashMap();
    for (var i = 0; i < newObData.length; i++) {
      newObDataMap.put(newObData[i].order_base_no, newObData[i])
    }

    //预处理发货通知明细信息
    var splSet = new java.util.HashSet();
    var splSet1 = new java.util.HashSet();//LX开头的数据
    var splList = common.arrayList();
    var splList1 = common.arrayList();
    var newSplData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var splGid = selectDatas[i].shipping_advice_line_gid.replace("TRINA.","");
      if (splGid.indexOf('LX') == 0) {
        splSet1.add(splGid)
      }else {
        splSet.add(splGid)
      }
    }
    var splCount = 0;
    logmsg("===========splSet.size()==========" + splSet.size());
    splSet.forEach(function(setr){
      splCount++;
      if (splList.length <= 1999) {
        splList.add(setr)
      }else {
        var newSplData1 = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_no", splList).findAll("shipping_advice_line_no","id");
        newSplData.addAll(newSplData1);
        newSplData1.clear()
        splList.clear()
        splList.add(setr)
      }

      if (splCount == splSet.size()) {
        var newSplData1 = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_no", splList).findAll("shipping_advice_line_no","id");
        newSplData.addAll(newSplData1);
        newSplData1.clear()
        splList.clear()
      }
    })

    var splCount1 = 0;
    logmsg("===========splSet1.size()==========" + splSet1.size());
    splSet1.forEach(function(setr){
      splCount1++;
      if (splList1.length <= 1999) {
        splList1.add(setr)
      }else {
        var newSplData1 = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_xid", splList1).findAll("shipping_advice_line_no","id");
        newSplData.addAll(newSplData1);
        newSplData1.clear()
        splList1.clear()
        splList1.add(setr)
      }

      if (splCount1 == splSet1.size()) {
        var newSplData1 = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_xid", splList1).findAll("shipping_advice_line_no","id");
        newSplData.addAll(newSplData1);
        newSplData1.clear()
        splList1.clear()
      }
    })
    var newSplDataMap = common.hashMap();
    for (var i = 0; i < newSplData.length; i++) {
      newSplDataMap.put(newSplData[i].shipping_advice_line_no, newSplData[i])
    }

    var tmOrderBaseLineInsertList = common.arrayList();
    var errorList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmOrderBaseLineInsertMap = common.hashMap();

      //物料基础数据校验
      if (!common.isNullOrEmpty(selectDatas[i].type)) {
        if (!productDataMap.get(selectDatas[i].type)) {
          // selectDatas[i].put("error_msg", "物料无数据：["+ selectDatas[i].type +"]");
          // errorList.add(selectDatas[i]);
          // continue;
          tmOrderBaseLineInsertMap.put("product_name", selectDatas[i].type);
          tmOrderBaseLineInsertMap.put("product_code", selectDatas[i].type);
        }else {
          tmOrderBaseLineInsertMap.put("product_id", productDataMap.get(selectDatas[i].type).get("id"));
          tmOrderBaseLineInsertMap.put("product_name", productDataMap.get(selectDatas[i].type).get("name"));
          tmOrderBaseLineInsertMap.put("product_code", productDataMap.get(selectDatas[i].type).get("code"));
          tmOrderBaseLineInsertMap.put("category1", productDataMap.get(selectDatas[i].type).get("category1"));
          tmOrderBaseLineInsertMap.put("category2", productDataMap.get(selectDatas[i].type).get("category2"));
          tmOrderBaseLineInsertMap.put("category3", productDataMap.get(selectDatas[i].type).get("category3"));
          tmOrderBaseLineInsertMap.put("category4", productDataMap.get(selectDatas[i].type).get("category4"));
        }
      }

      //港口数据处理
      if (!common.isNullOrEmpty(selectDatas[i].port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].port_name) || checkLocDataMap.get(selectDatas[i].port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "港口无数据：["+ selectDatas[i].port_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseLineInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].port_name).md_location_id);
          tmOrderBaseLineInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].port_name).md_location_name);
        }
      }

      //库区数据处理
      if (!common.isNullOrEmpty(selectDatas[i].rearea_name)) {
        if (!checkLocDataMap.get(selectDatas[i].rearea_name) || checkLocDataMap.get(selectDatas[i].rearea_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "库区无数据：["+ selectDatas[i].rearea_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseLineInsertMap.put("reservoir_area_id", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_id);
          tmOrderBaseLineInsertMap.put("reservoir_area", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_name);
          tmOrderBaseLineInsertMap.put("reservoir_area_code", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_code);
        }
      }

      //始发地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
        if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseLineInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
          tmOrderBaseLineInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
          tmOrderBaseLineInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
          tmOrderBaseLineInsertMap.put("source_location_province", checkLocDataMap.get(selectDatas[i].source_name).md_location_province);
          tmOrderBaseLineInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
          tmOrderBaseLineInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
        }
      }

      //目的地数据检查
      if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
        if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseLineInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
          tmOrderBaseLineInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
          tmOrderBaseLineInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
          tmOrderBaseLineInsertMap.put("dest_location_province", checkLocDataMap.get(selectDatas[i].dest_name).md_location_province);
          tmOrderBaseLineInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
          tmOrderBaseLineInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
        }
      }

      //发货通知头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].shipping_advice_gid)) {
        if (!newSpDataMap.get(selectDatas[i].shipping_advice_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "发货通知表头无数据：["+ selectDatas[i].shipping_advice_gid +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newSpDataMap.get(selectDatas[i].shipping_advice_gid.replace("TRINA.",""));
          tmOrderBaseLineInsertMap.put("shipping_advice_id", spHead.id);
          tmOrderBaseLineInsertMap.put("shipping_advice_line_no", spHead.shipping_advice_refer_id);//明细号先直接赋值表头行号
          tmOrderBaseLineInsertMap.put("shipping_advice_refer_id", spHead.shipping_advice_refer_id);
          tmOrderBaseLineInsertMap.put("shipping_advice_no", spHead.shipping_advice_no);
        }
      }else {
        selectDatas[i].put("error_msg", "无发货通知GID数据：["+ selectDatas[i].shipping_advice_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }

      //基础订单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].order_base_gid)) {
        if (!newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "基础订单表头无数据：["+ selectDatas[i].order_base_gid +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""));
          tmOrderBaseLineInsertMap.put("order_base_id", spHead.id);
        }
      }else {
        selectDatas[i].put("error_msg", "无基础订单GID数据：["+ selectDatas[i].order_base_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }

      //发货通知明细数据处理
      if (!common.isNullOrEmpty(selectDatas[i].shipping_advice_line_gid)) {
        var splGid = selectDatas[i].shipping_advice_line_gid.replace("TRINA.","");
        if (splGid.indexOf('LX') == 0) {
          splGid = tmOrderBaseLineInsertMap.shipping_advice_line_no;
        }
        if (!newSplDataMap.get(splGid)) {
          selectDatas[i].put("error_msg", "发货通知明细无数据：["+ splGid +"]["+ tmOrderBaseLineInsertMap.shipping_advice_line_no +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newSplDataMap.get(splGid);
          tmOrderBaseLineInsertMap.put("shipping_advice_line_id", spHead.id);
          tmOrderBaseLineInsertMap.put("shipping_advice_line_no", spHead.shipping_advice_line_no);
        }
      }else {
        selectDatas[i].put("error_msg", "无发货通知明细GID数据：["+ selectDatas[i].shipping_advice_line_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }

      tmOrderBaseLineInsertMap.put("order_base_line_no",selectDatas[i].order_base_line_xid);//基础订单明细XID
      tmOrderBaseLineInsertMap.put("ori_receiving_warehouse",selectDatas[i].ori_receiving_warehouse);//原始收货仓库
      tmOrderBaseLineInsertMap.put("out_so",selectDatas[i].out_so);//外部so
      tmOrderBaseLineInsertMap.put("out_so_line_no",selectDatas[i].out_so_line_no);//外部so行号
      tmOrderBaseLineInsertMap.put("so",selectDatas[i].so);//内部so
      tmOrderBaseLineInsertMap.put("so_line_no",selectDatas[i].so_line_no);//SO行号
      tmOrderBaseLineInsertMap.put("",selectDatas[i].sales_path);//销售路径
      tmOrderBaseLineInsertMap.put("inco_term",selectDatas[i].inco_term_gid);//贸易条款
      tmOrderBaseLineInsertMap.put("customer_inco_term",selectDatas[i].customer_inco_term_gid);//客户贸易条款
      tmOrderBaseLineInsertMap.put("acid",selectDatas[i].acid);//埃及海关要求
      tmOrderBaseLineInsertMap.put("fob",selectDatas[i].fob);//FOB代理
      tmOrderBaseLineInsertMap.put("required_delivery_date",selectDatas[i].required_delivery_date);//要求交货日期
      tmOrderBaseLineInsertMap.put("signatory",selectDatas[i].sign);//签收人
      tmOrderBaseLineInsertMap.put("tel",selectDatas[i].tel);//联系方式
      tmOrderBaseLineInsertMap.put("max_model",selectDatas[i].max_model);//最大车型
      tmOrderBaseLineInsertMap.put("arrival_quantity",selectDatas[i].arrival_quantity);//每天到货量
      tmOrderBaseLineInsertMap.put("is_mixed",selectDatas[i].is_mixed);//能否混装
      tmOrderBaseLineInsertMap.put("ac_set",selectDatas[i].ac_set);//结算公司
      tmOrderBaseLineInsertMap.put("execute_bu","CMBU");//BU默认【CMBU】
      tmOrderBaseLineInsertMap.put("bonded_status",selectDatas[i].bonded_status);//保税状态
      tmOrderBaseLineInsertMap.put("gpi_no",selectDatas[i].gpi_no);//GPI NO.
      tmOrderBaseLineInsertMap.put("lot_no",selectDatas[i].lot_no);//Lot No.
      tmOrderBaseLineInsertMap.put("ctr",selectDatas[i].ctr);//CTR
      tmOrderBaseLineInsertMap.put("product_type",selectDatas[i].item_type);//产品类型
      tmOrderBaseLineInsertMap.put("power",selectDatas[i].power);//功率
      tmOrderBaseLineInsertMap.put("qty",selectDatas[i].qty);//Qty
      tmOrderBaseLineInsertMap.put("actual_source_location",selectDatas[i].actual_source_location);//实际发货区域
      tmOrderBaseLineInsertMap.put("busbar",selectDatas[i].busbar);//Busbar
      tmOrderBaseLineInsertMap.put("color",selectDatas[i].color);//Color
      tmOrderBaseLineInsertMap.put("current_grading",selectDatas[i].current_grading);//电流分档
      tmOrderBaseLineInsertMap.put("terminal",selectDatas[i].terminal);//端子
      tmOrderBaseLineInsertMap.put("pcs_source",selectDatas[i].pcs_source);//片源
      tmOrderBaseLineInsertMap.put("remark",selectDatas[i].remark);//备注
      tmOrderBaseLineInsertMap.put("inbound_pi",selectDatas[i].inbound_pi);//入区PI
      tmOrderBaseLineInsertMap.put("source_destination",selectDatas[i].source_destination);//发货详细地址
      tmOrderBaseLineInsertMap.put("source_contact_name",selectDatas[i].source_contacts);//发货联系人
      tmOrderBaseLineInsertMap.put("source_contact_tel",selectDatas[i].source_tel);//发货联系方式
      tmOrderBaseLineInsertMap.put("dest_location_detail",selectDatas[i].destination);//收货详细地址
      tmOrderBaseLineInsertMap.put("dest_contact_name",selectDatas[i].dest_contacts);//收货联系人
      tmOrderBaseLineInsertMap.put("dest_contact_tel",selectDatas[i].dest_tel);//收货联系方式
      tmOrderBaseLineInsertMap.put("qty_per_pallet",selectDatas[i].qty_per_pallet);//每托片数(单托数量)
      tmOrderBaseLineInsertMap.put("pallets",selectDatas[i].pallets);//托盘数
      tmOrderBaseLineInsertMap.put("package",selectDatas[i].package);//大小包装
      tmOrderBaseLineInsertMap.put("released_qty",selectDatas[i].released_qty);//已发放数量
      tmOrderBaseLineInsertMap.put("unreleased_qty",selectDatas[i].unreleased_qty);//未发放数量
      tmOrderBaseLineInsertMap.put("total_w",selectDatas[i].total_w);//Vol(W)
      tmOrderBaseLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      tmOrderBaseLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      tmOrderBaseLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户【TRINA】改为【DEFAULT】
      tmOrderBaseLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户【TRINA】改为【DEFAULT】
      tmOrderBaseLineInsertMap.put("single_left_piece",selectDatas[i].single_left_piece);//单拖剩余片数
      tmOrderBaseLineInsertMap.put("single_left_piece_re",selectDatas[i].single_left_piece_re);//是否发放单拖剩余片数
      tmOrderBaseLineInsertMap.put("released_pallets",selectDatas[i].released_pallets);//已发放托盘数
      tmOrderBaseLineInsertMap.put("unreleased_pallets",selectDatas[i].unreleased_pallets);//未发放托盘数
      tmOrderBaseLineInsertMap.put("free_qty",selectDatas[i].free_qty);//免费片数
      tmOrderBaseLineInsertMap.put("is_free_qty",selectDatas[i].is_free_qty);//免费片数标记
      tmOrderBaseLineInsertMap.put("scp_deleted",selectDatas[i].scp_deleted);//改单标识
      tmOrderBaseLineInsertMap.put("new_ac_set",selectDatas[i].new_ac_set);//账套
      tmOrderBaseLineInsertMap.put("supplier",selectDatas[i].supplier);//供应商
      tmOrderBaseLineInsertMap.put("sizes",selectDatas[i].sizes);//尺寸
      tmOrderBaseLineInsertMap.put("weight",selectDatas[i].weight);//重量
      tmOrderBaseLineInsertMap.put("release_batch",selectDatas[i].release_batch);//发货批次
      tmOrderBaseLineInsertList.add(tmOrderBaseLineInsertMap);
    }


    logmsg("===========错误未同步数据============" + errorList);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_order_base_line", tmOrderBaseLineInsertList);

    countt++;
    if (selectDatas.length < 10000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOrderBaseLine4Datas===============end============")
}

//获取四期CMBU基础订单事件明细
tasks.getCmbuOrderBaseEvent4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderBaseEvent4Datas==============start===========")

  var selectGroupSourceAndDestLocSql = "select * from (select (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as loc_xid from tri_bl_event@otmoldprod sp left join location@otmoldprod portLoc on portLoc.location_gid = sp.PORT_OF_DEPARTURE group by (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_bl_event@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.DESTINATION_PORT group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //代理数据
  var selectGroupServSql = "select serv.attribute20 from tri_bl_event@otmoldprod orr left join location@otmoldprod serv on orr.fob = serv.location_gid group by serv.attribute20"
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  var checkLocDataMap = common.hashMap()
  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);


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

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select spl.*, loc.attribute20 as loc_serv, (case when sourPortLoc.attribute5 = '交通港' then sourPortLoc.location_name else sourPortLoc.location_xid end) as source_port_name, (case when destPortLoc.attribute5 = '交通港' then destPortLoc.location_name else destPortLoc.location_xid end) as dest_port_name from tri_bl_event@otmoldprod spl left join location@otmoldprod sourPortLoc on sourPortLoc.location_gid = spl.PORT_OF_DEPARTURE left join location@otmoldprod destPortLoc on destPortLoc.location_gid = spl.DESTINATION_PORT left join tri_order_base@otmoldprod ob on ob.order_base_gid = spl.order_base_gid left join location@otmoldprod loc on loc.location_gid = spl.fob where ob.order_type like '海外%') a "
    +"where rownum <= "+ (countt+1)*30000 +")"
    +"where rn > "+ countt*30000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理基础订单头信息
    var obHeadSet = new java.util.HashSet();
    var obHeadList = common.arrayList();
    var newObData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      obHeadSet.add(selectDatas[i].order_base_gid.replace("TRINA.",""))
    }
    var obHeadCount = 0;
    logmsg("===========obHeadSet.size()==========" + obHeadSet.size());
    obHeadSet.forEach(function(setr){
      obHeadCount++;
      if (obHeadList.length <= 1999) {
        obHeadList.add(setr)
      }else {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
        obHeadList.add(setr)
      }

      if (obHeadCount == obHeadSet.size()) {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
      }
    })
    var newObDataMap = common.hashMap();
    for (var i = 0; i < newObData.length; i++) {
      newObDataMap.put(newObData[i].order_base_no, newObData[i])
    }

    var tmOrderBaseEventInsertList = common.arrayList();
    var errorList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmOrderBaseEventInsertMap = common.hashMap();

      //起运港数据处理
      if (!common.isNullOrEmpty(selectDatas[i].source_port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].source_port_name) || checkLocDataMap.get(selectDatas[i].source_port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "起运港无数据：["+ selectDatas[i].source_port_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseEventInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_id);
          tmOrderBaseEventInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].source_port_name).md_location_name);
        }
      }

      //目的港数据处理
      if (!common.isNullOrEmpty(selectDatas[i].dest_port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].dest_port_name) || checkLocDataMap.get(selectDatas[i].dest_port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "目的港无数据：["+ selectDatas[i].dest_port_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmOrderBaseEventInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_id);
          tmOrderBaseEventInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_port_name).md_location_name);
        }
      }

      //基础订单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].order_base_gid)) {
        if (!newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "基础订单表头无数据：["+ selectDatas[i].order_base_gid +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""));
          tmOrderBaseEventInsertMap.put("order_base_id", spHead.id);
        }
      }else {
        selectDatas[i].put("error_msg", "无基础订单GID数据：["+ selectDatas[i].order_base_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }

      //承运商数据检查
      if (!common.isNullOrEmpty(selectDatas[i].loc_serv)) {
        if (!checkServDataMap.get(selectDatas[i].loc_serv)) {
          selectDatas[i].put("error_msg", "货代无数据：["+ selectDatas[i].fob +"]+["+ selectDatas[i].loc_serv +"]")
          errorList.add(selectDatas[i]);
          errorMap.put("货代无数据：["+ selectDatas[i].fob +"]+["+ selectDatas[i].loc_serv +"]", 1);
          continue;
        }else {
          tmOrderBaseEventInsertMap.put("fob_code", checkServDataMap.get(selectDatas[i].loc_serv).carrier_id);
          tmOrderBaseEventInsertMap.put("fob", checkServDataMap.get(selectDatas[i].loc_serv).carrier);
        }
      }

      //处理其他字段
      tmOrderBaseEventInsertMap.put("id",selectDatas[i].id);//id
      tmOrderBaseEventInsertMap.put("bl_event_code",selectDatas[i].bl_event_code);//节点类型
      tmOrderBaseEventInsertMap.put("event_date",selectDatas[i].event_date);//节点时间
      tmOrderBaseEventInsertMap.put("business_type",selectDatas[i].business_type);//业务类型
      // tmOrderBaseEventInsertMap.put("fob",selectDatas[i].fob);//货代
      // tmOrderBaseEventInsertMap.put("fob_code",selectDatas[i].fob_code);//货代代码
      tmOrderBaseEventInsertMap.put("inspection_number",selectDatas[i].inspection_number);//船公司
      tmOrderBaseEventInsertMap.put("scac",selectDatas[i].scac);//SCAC
      tmOrderBaseEventInsertMap.put("m_vsl_voy",selectDatas[i].m_vsl_voy);//船名船次
      tmOrderBaseEventInsertMap.put("f_vsl_voy",selectDatas[i].f_vsl_voy);//驳船船名船次
      tmOrderBaseEventInsertMap.put("bl_no",selectDatas[i].bl_no);//提单号
      tmOrderBaseEventInsertMap.put("booking_no",selectDatas[i].booking_no);//托书号/订舱号
      tmOrderBaseEventInsertMap.put("destination_port_free_date",selectDatas[i].destination_port_free_date);//目的港免箱期
      tmOrderBaseEventInsertMap.put("estimated_pack_time",selectDatas[i].estimated_pack_time);//预计装箱时间
      tmOrderBaseEventInsertMap.put("etd",selectDatas[i].etd);//预计开船时间
      tmOrderBaseEventInsertMap.put("m_atd",selectDatas[i].actual_sail_time);//实际开船时间
      tmOrderBaseEventInsertMap.put("eta",selectDatas[i].eta);//预计到港时间
      tmOrderBaseEventInsertMap.put("actual_arrive_port_time",selectDatas[i].actual_arrive_port_time);//实际到港时间
      tmOrderBaseEventInsertMap.put("actual_clearance_time",selectDatas[i].actual_clearance_time);//实际清关时间
      tmOrderBaseEventInsertMap.put("epo",selectDatas[i].epo);//预计开港时间(Estimated opening time)
      tmOrderBaseEventInsertMap.put("epc",selectDatas[i].epc);//预计截港时间(Estimated port closing time)
      tmOrderBaseEventInsertMap.put("truck_no",selectDatas[i].car_number);//车牌号
      tmOrderBaseEventInsertMap.put("driver",selectDatas[i].driver);//司机
      tmOrderBaseEventInsertMap.put("driver_tel",selectDatas[i].driver_tel);//司机电话
      tmOrderBaseEventInsertMap.put("container_no",selectDatas[i].container_no);//集装箱号
      tmOrderBaseEventInsertMap.put("lead_seal_number",selectDatas[i].lead_seal_number);//铅封号
      tmOrderBaseEventInsertMap.put("plan_arrival_time",selectDatas[i].plan_arrival_time);//预计到厂时间
      tmOrderBaseEventInsertMap.put("pickup_empty_box_time",selectDatas[i].pickup_empty_box_time);//提空箱时间
      tmOrderBaseEventInsertMap.put("pickup_empty_box_place",selectDatas[i].pickup_empty_box_place);//提空箱地点
      tmOrderBaseEventInsertMap.put("actual_arrival_time",selectDatas[i].actual_arrival_time);//实际到厂时间
      tmOrderBaseEventInsertMap.put("actual_delivery_time",selectDatas[i].actual_delivery_time);//实际出厂时间
      tmOrderBaseEventInsertMap.put("actual_dest_port_time",selectDatas[i].actual_dest_port_time);//实际到达时间(进港)
      tmOrderBaseEventInsertMap.put("plan_shipment_time",selectDatas[i].plan_shipment_time);//预计装船时间
      tmOrderBaseEventInsertMap.put("actual_shipment_time",selectDatas[i].actual_shipment_time);//实际装船日期
      tmOrderBaseEventInsertMap.put("destination_pickup_time",selectDatas[i].destination_pickup_time);//目的港提箱时间
      tmOrderBaseEventInsertMap.put("back_empty_box_time",selectDatas[i].back_empty_box_time);//还空箱时间
      tmOrderBaseEventInsertMap.put("arrive_customer_time",selectDatas[i].arrive_customer_time);//到达客户时间
      tmOrderBaseEventInsertMap.put("customer_sign_time",selectDatas[i].customer_sign_time);//客户签收时间
      tmOrderBaseEventInsertMap.put("remark",selectDatas[i].remark);//备注
      var data_source = selectDatas[i].data_source;
      if (data_source == 'follow_interface') {
        data_source = 'elane'
      }
      tmOrderBaseEventInsertMap.put("data_source",data_source);//数据来源
      tmOrderBaseEventInsertMap.put("identify",selectDatas[i].identify);//身份验证
      tmOrderBaseEventInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      tmOrderBaseEventInsertMap.put("event_date",selectDatas[i].eventdate);//事件时间
      tmOrderBaseEventInsertMap.put("event_received_date",selectDatas[i].event_received_date);//上传时间
      tmOrderBaseEventInsertMap.put("image",selectDatas[i].image);//图片附件
      tmOrderBaseEventInsertMap.put("early_pickup_date",selectDatas[i].early_pickup_date);//预计提货日期
      tmOrderBaseEventInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      tmOrderBaseEventInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      tmOrderBaseEventInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      tmOrderBaseEventInsertMap.put("require_etd",selectDatas[i].require_etd);//要求ETD
      tmOrderBaseEventInsertMap.put("require_eta",selectDatas[i].require_eta);//要求ETA
      tmOrderBaseEventInsertMap.put("model",selectDatas[i].model);//车型
      tmOrderBaseEventInsertMap.put("sign_number",selectDatas[i].sign_number);//签收数量
      tmOrderBaseEventInsertMap.put("is_second_pass",selectDatas[i].is_second_pass);//是否是二程
      tmOrderBaseEventInsertMap.put("longitude",selectDatas[i].longitude);//经度
      tmOrderBaseEventInsertMap.put("latitude",selectDatas[i].latitude);//纬度
      tmOrderBaseEventInsertMap.put("addr_description",selectDatas[i].addr_description);//地址描述
      tmOrderBaseEventInsertMap.put("pc_early_pickup_date",selectDatas[i].pc_early_pickup_date);//派车预计提货时间
      tmOrderBaseEventInsertList.add(tmOrderBaseEventInsertMap);
    }
    logmsg("===========错误未同步数据============" + errorList);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_bl_event", tmOrderBaseEventInsertList);

    countt++;
    if (selectDatas.length < 30000) {
      flag = false;
    }
  }

  logmsg("===============getCmbuOrderBaseEvent4Datas===============end============")
}

//获取四期CMBU基础订单船期修改记录明细
tasks.getCmbuOrderBaseShippingLog4Datas = function($, taskContext, args){
  logmsg("===============getCmbuOrderBaseShippingLog4Datas==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select spl.* from tri_shipping_date_log@otmoldprod spl left join tri_order_base@otmoldprod ob on ob.order_base_gid = spl.order_base_gid where ob.order_type like '海外%') a "
    +"where rownum <= "+ (countt+1)*30000 +")"
    +"where rn > "+ countt*30000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理基础订单头信息
    var obHeadSet = new java.util.HashSet();
    var obHeadList = common.arrayList();
    var newObData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      obHeadSet.add(selectDatas[i].order_base_gid.replace("TRINA.",""))
    }
    var obHeadCount = 0;
    logmsg("===========obHeadSet.size()==========" + obHeadSet.size());
    obHeadSet.forEach(function(setr){
      obHeadCount++;
      if (obHeadList.length <= 1999) {
        obHeadList.add(setr)
      }else {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
        obHeadList.add(setr)
      }

      if (obHeadCount == obHeadSet.size()) {
        var newObData1 = $.queryService.select("tm_order_base").in("order_base_no", obHeadList).findAll("order_base_no","id");
        newObData.addAll(newObData1);
        newObData1.clear()
        obHeadList.clear()
      }
    })
    var newObDataMap = common.hashMap();
    for (var i = 0; i < newObData.length; i++) {
      newObDataMap.put(newObData[i].order_base_no, newObData[i])
    }

    var tmOrderBaseShippingEventInsertList = common.arrayList();
    var errorList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmOrderBaseShippingEventInsertMap = common.hashMap();

      //基础订单头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].order_base_gid)) {
        if (!newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "基础订单表头无数据：["+ selectDatas[i].order_base_gid +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newObDataMap.get(selectDatas[i].order_base_gid.replace("TRINA.",""));
          tmOrderBaseShippingEventInsertMap.put("order_base_id", spHead.id);
        }
      }else {
        selectDatas[i].put("error_msg", "无基础订单GID数据：["+ selectDatas[i].order_base_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }

      //处理其他字段信息
      tmOrderBaseShippingEventInsertMap.put("id",selectDatas[i].id);//id
      var data_source = selectDatas[i].data_source;
      if (data_source == 'follow_interface') {
        data_source = 'elane'
      }
      tmOrderBaseShippingEventInsertMap.put("data_source",data_source);//数据来源
      tmOrderBaseShippingEventInsertMap.put("bl_no",selectDatas[i].bl_no);//提单号
      tmOrderBaseShippingEventInsertMap.put("booking_no",selectDatas[i].booking_no);//托书号/订舱号
      tmOrderBaseShippingEventInsertMap.put("atd",selectDatas[i].atd);//实际开船时间
      tmOrderBaseShippingEventInsertMap.put("etd",selectDatas[i].etd);//预计开船时间
      tmOrderBaseShippingEventInsertMap.put("eta",selectDatas[i].eta);//预计到港时间
      tmOrderBaseShippingEventInsertMap.put("epo",selectDatas[i].epo);//预计开港时间(Estimated opening time)
      tmOrderBaseShippingEventInsertMap.put("epc",selectDatas[i].epc);//预计截港时间(Estimated port closing time)
      tmOrderBaseShippingEventInsertMap.put("early_pickup_date",selectDatas[i].early_pickup_date);//预计提货时间
      tmOrderBaseShippingEventInsertMap.put("f_vsl_voy",selectDatas[i].f_vsl_voy);//驳船船名船次
      tmOrderBaseShippingEventInsertMap.put("m_vsl_voy",selectDatas[i].m_vsl_voy);//船名船次
      tmOrderBaseShippingEventInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      tmOrderBaseShippingEventInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      tmOrderBaseShippingEventInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户[TRINA]→[DEFAULT]
      tmOrderBaseShippingEventInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户[TRINA]→[DEFAULT]
      tmOrderBaseShippingEventInsertMap.put("is_atd_update",selectDatas[i].is_atd_update);//实际开船时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_epc_update",selectDatas[i].is_epc_update);//预计截港时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_epo_update",selectDatas[i].is_epo_update);//预计开港时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_etd_update",selectDatas[i].is_etd_update);//预计开船时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_early_pickup_date_update",selectDatas[i].is_early_pickup_date_update);//预计提货时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_eta_update",selectDatas[i].is_eta_update);//预计到港时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_f_vsl_voy_update",selectDatas[i].is_f_vsl_voy_update);//驳船船名船次是否更新
      tmOrderBaseShippingEventInsertMap.put("is_bl_no_update",selectDatas[i].is_bl_no_update);//提单号是否更新
      tmOrderBaseShippingEventInsertMap.put("is_booking_no_update",selectDatas[i].is_booking_no_update);//托书号/订舱号是否更新
      tmOrderBaseShippingEventInsertMap.put("is_m_vsl_voy_update",selectDatas[i].is_m_vsl_voy_update);//船名船次是否更新
      tmOrderBaseShippingEventInsertMap.put("is_f_etd_update",selectDatas[i].is_f_etd_update);//驳船预计开船时间是否更新
      tmOrderBaseShippingEventInsertMap.put("is_f_eta_update",selectDatas[i].is_f_eta_update);//驳船预计到港时间是否更新
      tmOrderBaseShippingEventInsertMap.put("f_eta",selectDatas[i].f_eta);//驳船预计到港时间
      tmOrderBaseShippingEventInsertMap.put("f_etd",selectDatas[i].f_etd);//驳船预计开船时间
      tmOrderBaseShippingEventInsertMap.put("is_f_ata_update",selectDatas[i].is_f_ata_update);//驳船实际开船时间是否更新
      tmOrderBaseShippingEventInsertMap.put("f_ata",selectDatas[i].f_ata);//驳船实际开船时间
      tmOrderBaseShippingEventInsertMap.put("change_message",selectDatas[i].change_message);//修改记录
      tmOrderBaseShippingEventInsertMap.put("is_f_atd_update",selectDatas[i].is_f_atd_update);//驳船实际开船时间是否更新
      tmOrderBaseShippingEventInsertMap.put("f_atd",selectDatas[i].f_atd);//驳船实际开船时间
      tmOrderBaseShippingEventInsertList.add(tmOrderBaseShippingEventInsertMap)
    }
    logmsg("===========错误未同步数据============" + errorList);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_shipping_date_log", tmOrderBaseShippingEventInsertList);

    countt++;
    if (selectDatas.length < 30000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOrderBaseShippingLog4Datas===============end============")
}

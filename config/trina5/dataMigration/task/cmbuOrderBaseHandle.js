function logmsg(msg) {
    common.getLogger("**********cmbuOrderBaseHandle.js**********").info(msg);
}

//获取四期CMBU基础订单头
tasks.getCmbuOrderBase4Datas = function($, taskContext, args){
  logmsg("===============getCmbuShippingAdviceLine4Datas==============start===========")

  var selectSql = "select ob.*, loc.attribute20, (case when sorceLoc.attribute5 = '交通港' then sorceLoc.location_name else sorceLoc.location_xid end) as source_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when sorcePort.attribute5 = '交通港' then sorcePort.location_name else sorcePort.location_xid end) as source_port_name, (case when destPort.attribute5 = '交通港' then destPort.location_name else destPort.location_xid end) as dest_port_name, (case when transitPort.attribute5 = '交通港' then transitPort.location_name else transitPort.location_xid end) as transit_port_name from tri_order_base@otmoldprod ob left join location@otmoldprod sorceLoc on sorceLoc.location_gid = ob.SOURCE_LOCATION_GID left join location@otmoldprod destLoc on destLoc.location_gid = ob.DEST_LOCATION_GID left join location@otmoldprod sorcePort on sorcePort.location_gid = ob.PORT_OF_LOAD_LOCATION_GID left join location@otmoldprod destPort on destPort.location_gid = ob.PORT_OF_DIS_LOCATION_GID left join location@otmoldprod transitPort on transitPort.location_xid = ob.TRANSIT_PORT left join location@otmoldprod loc on loc.location_gid = ob.servprov_gid where ob.order_type like '海外%'";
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
    tmOrderBaseInsertMap.put("shipping_advice_id", (!common.isNullOrEmpty(selectDatas[i].shipping_advice_gid) ? selectDatas[i].shipping_advice_gid.replace("TRINA","") : null));//发货通知
    tmOrderBaseInsertMap.put("order_base_no", selectDatas[i].order_base_xid);//基础订单XID
    tmOrderBaseInsertMap.put("status", selectDatas[i].status);//状态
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
    tmOrderBaseInsertMap.put("etd", selectDatas[i].m_etd);//M ETD
    tmOrderBaseInsertMap.put("eta", selectDatas[i].m_eta);//M ETA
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
    tmOrderBaseInsertMap.put("insert_date", selectDatas[i].insert_date);//创建日期
    tmOrderBaseInsertMap.put("update_date", selectDatas[i].update_date);//更新日期
    tmOrderBaseInsertMap.put("insert_user", selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    tmOrderBaseInsertMap.put("update_user", (!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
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
  logmsg("===============getCmbuShippingAdviceLine4Datas===============end============")
}

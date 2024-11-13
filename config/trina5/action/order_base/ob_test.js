function logmsg(msg) {
    common.getLogger("**********ob_test.js**********").info(msg);
}

//国际基础订单发放校验公共方法
common.tmObSeaCheckToRelease = function($,tmOrderBase,tmOrderBaseLines,check_map){
  //1、基础订单校验
  //1.1、版本号
  if (common.isNullOrEmptyNew(tmOrderBase)) {
    //请勾选基础订单进行操作
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
  }
  var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",tmOrderBase.id).find();
  if (common.isNullOrEmptyNew(tmOrderBaseDataBase)) {
    //基础订单[{0}]已被他人更新，请刷新后重试
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
  }
  //1.2、校验是否需要订舱委托且是否订舱委托完成
  if (_isNullOrEmpty(tmOrderBaseDataBase.transport_mode)) {
    //基础订单[{0}]未填写运输方式
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
  }
  if (tmOrderBaseDataBase.booking_status == 'unbooking' || tmOrderBaseDataBase.booking_status == 'booking_commission' || _isNullOrEmpty(tmOrderBaseDataBase.booking_status)) {
    // 未订舱委托，则校验是否需要订舱委托--海运非F条款
    if (tmOrderBaseDataBase.inco_term != 'FOB' && tmOrderBaseDataBase.inco_term != 'FCA') {
      if (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3') {
        //基础订单[{0}]未完成订舱委托
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingConfirm", args, "默认内容");
      }
    }
  }

  //1.3、托书号/订舱号、提单号不能同时为空
  var booking_no_str = "";
  if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    //基础订单[{0}]的托书号/订舱号和提单号不能全部为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingNoOrBlNo", args, "默认内容");
  }else if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && !_isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.booking_no;
  }else if (!_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.bl_no;
  }

  //1.4、校验预计提货时间是否填写
  if (_isNullOrEmpty(tmOrderBaseDataBase.early_pickup_date)) {
    //基础订单[{0}]未填写预计提货时间
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEarlyPickDate", args, "默认内容");
  }

  //1.5、订单类型校验
  if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.order_type)) {
    //基础订单[{0}]的订单类型不能为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoOrderType", args, "默认内容");
  }else {
    var order_type_check_list = common.arrayList();
    if (!check_map.order_type) {
      // check_map里没有订单类型校验数据
      check_map.order_type = $.queryService.select("choice").eq("category","order_release_type").findAll();
    }
    order_type_check_list = check_map.order_type;
    var check_order_type = true;
    for (var k = 0; k < order_type_check_list.length; k++) {
      if (order_type_check_list[k].value == tmOrderBaseDataBase.order_type) {
        check_order_type = false;
        break;
      }
    }
    if (check_order_type) {
      //基础订单[{0}]的订单类型填写错误
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongOrderType", args, "默认内容");
    }
  }

  //1.6、贸易条款-仅非空校验
  if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.inco_term)) {
    //基础订单[{0}]的贸易条款不能为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoIncoTerm", args, "默认内容");
  }
  // else {
  //   var inco_term_check_list = common.arrayList();
  //   if (!check_map.inco_term) {
  //     check_map.inco_term = $.queryService.select("inco_term").findAll();
  //   }
  //   inco_term_check_list = check_map.inco_term;
  //   var check_inco_term = true;
  //   for (var k = 0; k < inco_term_check_list.length; k++) {
  //     if (inco_term_check_list[k].inco_term == tmOrderBaseDataBase.inco_term) {
  //       check_inco_term = false;
  //       break;
  //     }
  //   }
  //   if (check_inco_term) {
  //     //基础订单[{0}]的贸易条款填写错误
  //     var args=[tmOrderBaseDataBase.order_base_no]
  //     throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongIncoTerm", args, "默认内容");
  //   }
  // }

  //1.7、eFlow号相关校验
  if (!common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.eflow)) {
    // eFlow号不为空，eFlow号是否填写错误
    if(!/^[0-9]*$/.test(tmOrderBaseDataBase.eflow)){
        //基础订单[{0}]的eFlow号[{1}]无效
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.eflow]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
    }
  }else {
    // eFlow号为空
    // 销售区域是否对应成本中心
    // 销售区域
    if (!common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_basemodel where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        if (sales_area_check_list[i].sou1 == tmOrderBaseDataBase.sales_area) {
          check_sales_area = false;
          break;
        }
      }
      if (check_sales_area) {
        //基础订单[{0}]的销售区域[{1}]不在对应关系内
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.eflow]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongSalesAreaToBaseData", args, "默认内容");
      }
    }
  }

  // //1.8、船公司----船公司校验去除？
  // if (!scpStrIsNullOrEmpty(tmOrderBaseDataBase.shipowner)) {
  //   // 船公司不为空时，校验填写是否正确
  //   var shipowner_check_list = common.arrayList();
  //   if (!check_map.shipowner) {
  //     check_map.shipowner = $.queryService.select("md_party").eq("type","shipowner").findAll("code");
  //   }
  //   shipowner_check_list = check_map.shipowner;
  //   var check_shipowner = true;
  //   for (var i = 0; i < shipowner_check_list.length; i++) {
  //     if (shipowner_check_list[i].code == tmOrderBaseDataBase.shipowner) {
  //       check_shipowner = false;
  //       break;
  //     }
  //   }
  //   if (check_shipowner) {
  //     //基础订单[{0}]的船公司[{1}]填写错误
  //     var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.shipowner]
  //     throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongShipowner", args, "默认内容");
  //   }
  // }

  //1.9、始发地/目的地/起运港/目的港
  if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.port_of_source_location_id)) {
    //起运港为空
    if (tmOrderBaseDataBase.inco_term != 'FOB' && tmOrderBaseDataBase.inco_term != 'FCA' && tmOrderBaseDataBase.inco_term != 'FAS' ) {
      //F条款起运港不能为空
      //基础订单[{0}]的起运港不能为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoSourcePort", args, "默认内容");
    }
  }else {
    //起运港不为空
    if (tmOrderBaseDataBase.inco_term == 'FOB') {
      //基础订单[{0}]的贸易条款为FOB，起运港应为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBFOBNoSourcePort", args, "默认内容");
    }
    if (tmOrderBaseDataBase.inco_term == 'FCA') {
      //基础订单[{0}]的贸易条款为FCA，起运港应为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBFCANoSourcePort", args, "默认内容");
    }
    if (tmOrderBaseDataBase.inco_term == 'FAS') {
      //基础订单[{0}]的贸易条款为FAS，起运港应为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBFASNoSourcePort", args, "默认内容");
    }
    // if(common.is_field_exist($,tmOrderBaseDataBase.port_of_source_location_id,"起运港")){
    //   throw '起运港'+tmOrderBaseDataBase.port_of_source_location_id+'不存在'
    // }
  }
  if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.port_of_dis_location_gid)) {
    if (tmOrderBaseDataBase.inco_term != 'FCA') {
      //基础订单[{0}]的目的港不能为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoDestPort", args, "默认内容");
    }
  }else {
    if (tmOrderBaseDataBase.inco_term == 'FCA') {
        //基础订单[{0}]的贸易条款为FCA，目的港应为空
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBFCANoDestPort", args, "默认内容");
    }
    // if(common.is_field_exist($,tmOrderBaseDataBase.port_of_dis_location_gid,"目的港")){
    //   throw '目的港'+tmOrderBaseDataBase.port_of_dis_location_gid+'不存在'
    // }
  }

  //1.10、车型厢型----去除校验？
  // if (!_isNullOrEmpty(ob.equipment_group_gid)) {
  //   var equipment_group_gid_check_list = common.arrayList();
  //   if (!check_map.equipment_group_gid) {
  //     var sql = "select equipment_group_gid from equipment_group group by equipment_group_gid";
  //     check_map.equipment_group_gid = $.queryService.jdbcTemplate.queryForList(sql);
  //   }
  //   equipment_group_gid_check_list = check_map.equipment_group_gid;
  //   var check_equipment_group_gid = true;
  //   for (var i = 0; i < equipment_group_gid_check_list.length; i++) {
  //     if (equipment_group_gid_check_list[i].equipment_group_gid == ob.equipment_group_gid) {
  //       check_equipment_group_gid = false;
  //       break;
  //     }
  //   }
  //   if (check_equipment_group_gid) {
  //     throw '车型厢型填写错误'
  //   }
  // }

  //1.11、报价形式----去除校验
  // if (!common.scpStrIsNullOrEmpty(ob.quotation_form)) {
  //   if (returnSeaQuotatationFormValue(ob.quotation_form,ob.inco_term_gid) == 'wrong'){
  //     throw '报价形式填写错误'
  //   }
  // }

  //1.12、多式联运----去除数据有效性校验？
  if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.multimodal_transport)) {
    throw 'MODE(多式联运)不能为空'
  }
  // else {
  //   var multimodal_transport_check_list = common.arrayList();
  //   if (!check_map.multimodal_transport) {
  //     check_map.multimodal_transport = $.queryService.select("choice").eq("category","multimodal_transport").findAll();
  //   }
  //   multimodal_transport_check_list = check_map.multimodal_transport;
  //   var check_multimodal_transport = true;
  //   for (var i = 0; i < multimodal_transport_check_list.length; i++) {
  //     if (multimodal_transport_check_list[i].value == ob.multimodal_transport) {
  //       check_multimodal_transport = false;
  //       break;
  //     }
  //   }
  //   if (check_multimodal_transport) {
  //     throw 'MODE(多式联运)填写错误'
  //   }
  // }


  //2、基础订单明细校验
  var type_check_map = common.hashMap();
  for (var k = 0; k < tmOrderBaseLines.length; k++) {
    //2.1、货品校验----去除数据有效性校验
    if (common.scpStrIsNullOrEmpty(tmOrderBaseLines[k].product_id) || common.scpStrIsNullOrEmpty(tmOrderBaseLines[k].product_code)) {
      throw '基础订单明细产品不能为空'
    }
    // else {
    //   var type_check_list = common.arrayList();
    //   if (!check_map.module_type) {
    //     var sql = "select packaged_item_gid,packaged_item_xid from packaged_item group by packaged_item_gid,packaged_item_xid";
    //     check_map.module_type = $.queryService.jdbcTemplate.queryForList(sql);
    //   }
    //   type_check_list = check_map.module_type;
    //   var check_type = true;
    //   for (var j = 0; j < type_check_list.length; j++) {
    //     if (type_check_list[j].packaged_item_xid == obl[i].type) {
    //       check_type = false;
    //       break;
    //     }
    //   }
    //   if (check_type) {
    //     throw '基础订单产品填写错误'
    //   }
    // }

    //2.2、组件无柜号不能发放
    if (tmOrderBaseDataBase.order_type.indexOf("组件") >= 0) {
      if (_isNullOrEmpty(tmOrderBaseLines[k].product_type)) {
        //2.2.1、基础订单明细上无组件货物类型标识
        var product_type = '';
        if (!type_check_map.get(tmOrderBaseLines[k].product_id)) {
          var zjlj_list= $.queryService.select("md_product").eq("id",tmOrderBaseLines[k].product_id).findAll("type")
          if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
            type_check_map.put(tmOrderBaseLines[k].product_id,"组件");
            product_type = "组件"; //产品-产品类型
          }else{
            type_check_map.put(tmOrderBaseLines[k].product_id,"料件");
            product_type = "料件"; //产品-产品类型
          }
        }else {
          product_type = type_check_map.get(tmOrderBaseLines[k].product_id); //产品-产品类型
        }

        if (product_type == "组件" && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }else {
        //2.2.2、基础订单明细上有组件货物类型标识
        if (tmOrderBaseLines[k].product_type.indexOf("组件")>=0 && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }
    }

    //2.3、结算公司(账套)校验
    if (common.scpStrIsNullOrEmpty(tmOrderBaseLines[k].ac_set)) {
      //'结算公司不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoACSet");
    }
    // else {
    //   if (tmOrderBaseLines[k].ac_set != 'TCZ[N]' && tmOrderBaseLines[k].ac_set != 'TST[N]') {
    //     var clearing_company_check_list = common.arrayList();
    //     if (!check_map.clearing_company) {
    //       var sql = "select code from tri_erp_id where code is not null group by code";
    //       check_map.clearing_company = $.queryService.jdbcTemplate.queryForList(sql);
    //     }
    //     clearing_company_check_list = check_map.clearing_company;
    //     var check_clearing_company = true;
    //     for (var j = 0; j < clearing_company_check_list.length; j++) {
    //       if (clearing_company_check_list[j].code == tmOrderBaseLines[k].ac_set) {
    //         check_clearing_company = false;
    //         break;
    //       }
    //     }
    //     if (check_clearing_company) {
    //       throw '结算公司填写错误'
    //     }
    //   }
    // }

    //2.4、始发地/目的地/起运港/目的港----去除有效性校验？
    if (common.scpStrIsNullOrEmpty(tmOrderBaseLines[k].source_location_id)) {
      //'始发地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoSourceLoc");
    }
    // if(common.is_field_exist($,tmOrderBaseLines[k].source_location_gid,"始发地")){
    //   throw '始发地'+tmOrderBaseLines[k].source_location_gid+'不存在或已停用'
    // }
    if (common.scpStrIsNullOrEmpty(tmOrderBaseLines[k].dest_location_id)) {
      //'目的地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoDestLoc");
    }
    // if(common.is_field_exist($,tmOrderBaseLines[k].dest_location_gid,"目的地")){
    //   throw '目的地'+tmOrderBaseLines[k].dest_location_gid+'不存在'
    // }

    //2.5、国际订单-校验：海外料件-非空运, 非陆运fob业务, dest_location在tri_basemodel中需要有维护内部结算公司信息
    if (tmOrderBaseDataBase.order_release_type == '国际料件' && tmOrderBaseDataBase.transport_mode != '3' && (tmOrderBaseDataBase.transport_mode != '1' || tmOrderBaseDataBase.inco_term_gid != 'FOB')) {
      var check_sql1 = "SELECT COUNT(*) as countt FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' AND T.SOU1 = glog_util.remove_domain('"+ tmOrderBaseLines[k].dest_location_id +"')";
      var check_list1 = $.jdbcTemplate.queryForList(check_sql1);
      if (check_list1.size() > 0 && check_list1[0].countt != 1) {
        throw 'DEST_LOCATION: '+ tmOrderBaseLines[k].dest_location_id +' not exists internal clearing company info';
        var args=[tmOrderBaseLines[k].dest_location_name]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
      }
    }
  }

  //3、匹配成本中心
  // 根据销售区域或EFLOW号，找到对应的成本中心
  var cost_center = '';
  var eflow_sale_zone_to_cost_flag = true;
  if (!common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.eflow)) {
    // 3.1、eflow号不为空时
    var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('"+ tmOrderBaseDataBase.eflow +"')";
    var check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
    if (check_eflowto_cost_list.size() > 0) {
      eflow_sale_zone_to_cost_flag = false;
      cost_center = check_eflowto_cost_list[0].des;
    }
  }

  if (eflow_sale_zone_to_cost_flag) {
    //3.2、根据eflow号查询不到成本中心，或eflow号为空，则校验销售区域是否能找到对应的成本中心
    if (!common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      //eFlow号为空时，销售区域不能为空
      if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.eflow)) {
        if (common.scpStrIsNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
          //基础订单[{0}]eflow号为空时，销售区域不能为空
          var args=[tmOrderBaseDataBase.order_base_no]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEFlowAndCostCenter", args, "默认内容");
        }
      }
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_basemodel where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area_to_center = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        if (sales_area_check_list[i].sou1 == tmOrderBaseDataBase.sales_area) {
          if (common.scpStrIsNullOrEmpty(sales_area_check_list[i].sou2)) {
            // sou2为空时
            check_sales_area_to_center = false;
            cost_center = sales_area_check_list[i].des;
            // break; //2023-02-20 gaoyang 国际成本中心需要根据销售类型判断-若sou2为空时匹配到的成本中心，不再break
          }else {
            if (sales_area_check_list[i].sou2 == tmOrderBaseDataBase.channel) {
              // sou2不为空时
              check_sales_area_to_center = false;
              cost_center = sales_area_check_list[i].des;
              break;
            }
          }
        }
      }
      if (check_sales_area_to_center) {
        //基础订单[{0}]根据销售区域或EFLOW号，找不到对应的成本中心
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoCostCenter", args, "默认内容");
      }
    }else {
      // 3.3、海外订单，销售区域为空时，成本中心为0
      var cost_center_null = $.queryService.select("basemodel").eq("query_type","SALE_ZONE_TO_COST_CENTER").isNull("sou1").findAll();
      if (cost_center_null.size() > 0) {
        cost_center = cost_center_null[0].des;
      }else {
        cost_center = '0';
      }
    }
  }
  var returnMap = common.hashMap()
  returnMap.put("ob",tmOrderBaseDataBase)
  returnMap.put("cost_center",cost_center)
  returnMap.put("booking_no_str",booking_no_str)
  return returnMap;
}

// 创建运输订单头-国际
function createTmSeaOrderRelease($,tmOrderBaseDataBase,cost_center,line,booking_no_str,is_rate_bs_flag) {
  var order_release_no = $.businessNumberService.generateByCode("order_release_no");
  var order_release_map = common.hashMap();
  order_release_map.put("order_no",order_release_no);//运输订单号
  order_release_map.put("is_rate_bs",is_rate_bs_flag);//是否按票计费单据标识
  order_release_map.put("data_source",tmOrderBaseDataBase.data_source);//数据来源-直接取基础订单来源
  order_release_map.put("execute_bu",tmOrderBaseDataBase.execute_bu);//执行BU
  order_release_map.put("order_base_id",tmOrderBaseDataBase.id);//基础订单ID
  order_release_map.put("order_base_no",tmOrderBaseDataBase.order_base_no);//基础订单号
  order_release_map.put("execute_bu",tmOrderBaseDataBase.execute_bu);//执行BU

}
//基础订单-国际业务-按明细发放
actions.tmObSeaReleaseToOrByLines = function($,namespace, request, response) {
  //一、接收页面传来的数据
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obSeaReleaseToOrByLines-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();

  var order_release_no = $.businessNumberService.generateByCode("order_release_no");

  // 二、按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  if (linesData.size() <= 0 || selectAll) {
    //三、未勾选明细数据，或全选了明细数据，则基础订单全部发放
    for (var i = 0; i < rows.length; i++) {
      //循环基础订单，分别全量发放
      //3.1、查询所有未发放完成的基础订单明细
      var tmOrderBaseLinesDataBase = $.queryService.select("tm_order_base_line").eq("order_base_id",rows[i].id).ne("scp_deleted","Y").findAll();
      //3.2、校验数据
      var returnMap = common.tmObSeaCheckToRelease($,rows[i],tmOrderBaseLinesDataBase,check_map);
      var tmOrderBaseDataBase = returnMap.get("ob");
      var cost_center = returnMap.get("cost_center");
      var booking_no_str = returnMap.get("booking_no_str");
      //3.3、构造头明细数据插表
      //3.3.1、检查是否已存在按票计费标记订单
      var is_rate_bs_flag = 1;
      var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
      if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
        is_rate_bs_flag = 0;
      }
      //3.3.2、循环基础订单明细分别构造数据
      for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
        if (k > 0) {
          is_rate_bs_flag = 0;
        }
        var line = tmOrderBaseLinesDataBase[k];
        if (line.unreleased_qty > 0) {
          //a、有发放数量的明细数据才参与发放
          var order_release_id = createTmSeaOrderRelease($,tmOrderBaseDataBase,cost_center,line,booking_no_str,is_rate_bs_flag)
        }
      }
      //3.4、更新基础订单已发放数量、未发放数量及状态
    }
  }else {
    //四、勾选了部分明细数据，则将对应的明细全部发放
  }
}

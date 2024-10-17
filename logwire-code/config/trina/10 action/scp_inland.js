function logmsg(msg) {
  common.getLogger("**********scp.js**********").info(msg);
}

//基础订单-按数量发放-国内
actions.obInlandReleaseToOrByQty = function($,namespace, request, response) {
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obInlandReleaseToOrByQty-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByQty-linesData.length=====" + linesData.length);
  logmsg("=====obInlandReleaseToOrByQty-linesData=====" + linesData);
  logmsg("=====obSeaReleaseToOrByQty-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var booking_no_str = '';

  // 2023-07-25 gaoyang 若勾选了全部明细，则重新获取明细数据
  if (selectAll) {
    var ob_gid_list = common.arrayList();
    var obl_gid_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      ob_gid_list.add(rows[i].order_base_gid);
    }
    for (var i = 0; i < linesData.length; i++) {
      obl_gid_list.add(linesData[i].order_base_line_gid);
    }
    var linesDataOther = $.queryService.select("order_base_line_query").in("order_base_gid",ob_gid_list).notIn("order_base_line_gid",obl_gid_list).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
    if (linesDataOther.length > 0) {
      linesData.addAll(linesDataOther);
    }
    logmsg("=====linesData.length=====2=====" + linesData.length);
  }

  // 23-02-10 gaoyang 部分字段始发地目的地调整至明细中，修改校验规则
  // 0、校验头信息
  // for (var i = 0; i < rows.length; i++) {
  //   // I、勾选的发货通知头，项目地是否一致
  //   if (i > 0) {
  //     if (rows[0].port != rows[i].port) {
  //       throw '不能合并发放项目地不同的发货通知'
  //     }
  //     if (rows[0].source_location_gid != rows[i].source_location_gid) {
  //       throw '不能合并发放始发地不同的发货通知'
  //     }
  //     if (rows[0].dest_location_gid != rows[i].dest_location_gid) {
  //       throw '不能合并发放目的地不同的发货通知'
  //     }
  //   }
  // }
  // 1、校验是否勾选发货通知明细
  if (scpListIsNullOrEmpty(linesData)) {
    throw '请勾选基础订单明细数据进行发放';
  }
  var bl_no=rows[0].bl_no
  var booking_no=rows[0].booking_no
  rows.forEach(function (row) {
    if (row.bl_no!=bl_no){
      throw '提单号不同不能一起发放'
    }else if(row.booking_no!=booking_no){
      throw '托书号/订舱号不同不能一起发放'
    }
  })
  //校验勾选的数据是否具备一致性
  var ob_gid_str = '';
  var type_check_map = common.hashMap();
  for (var i = 0; i < linesData.length; i++) {
    if (linesData[i].scp_deleted=='Y'){
      throw '基础订单行号为'+linesData[i].order_base_line_xid+"的明细存在删除标识,不能发放"
    }
    if (i == 0) {
      ob_gid_str = "'" + linesData[0].order_base_gid + "'";
    }else {
      ob_gid_str = ob_gid_str + ",'" + linesData[i].order_base_gid + "'";
      // if (linesData[0].port_of_load_location_gid != linesData[i].port_of_load_location_gid) {
      //   throw '勾选的明细数据中始发港不一致，不能合并发放'
      // }
      // if (linesData[0].port_of_dis_location_gid != linesData[i].port_of_dis_location_gid) {
      //   throw '勾选的明细数据中目的港不一致，不能合并发放'
      // }
      if (linesData[0].inco_term_gid != linesData[i].inco_term_gid) {
        throw '勾选的明细数据中贸易条款不一致，不能合并发放'
      }
      if (linesData[0].ac_set != linesData[i].ac_set) {
        throw '勾选的明细数据中结算公司不一致，不能合并发放'
      }
    }
    //组件无柜号不能发放
    // if ((rows[0].order_type.indexOf("组件")>=0) && _isNullOrEmpty(linesData[i].lot_no)) {
    //   throw '组件业务，没有柜号的基础订单不能发放'
    // }
    // 230508 gaoyang 组件无柜号发放校验逻辑调整--组件产品必须有柜号才能发放，料件产品可以发放
    if (_isNullOrEmpty(linesData[i].item_type)) {
      //为空查询--
      var item_type = '';
      if (!type_check_map.get(linesData[i].type)) {
        var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",linesData[i].type).findAll("item__attribute1")
        if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
          type_check_map.put(linesData[i].type,"组件");
          item_type = "组件"; //产品-产品类型
        }else{
          type_check_map.put(linesData[i].type,"料件");
          item_type = "料件"; //产品-产品类型
        }
      }else {
        item_type = type_check_map.get(linesData[i].type); //产品-产品类型
      }
      if (item_type == "组件" && _isNullOrEmpty(linesData[i].lot_no)) {
        throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']无柜号，不能发放'
      }
    }else {
      if (linesData[i].item_type.indexOf("组件")>=0 && _isNullOrEmpty(linesData[i].lot_no)) {
        throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']无柜号，不能发放'
      }
    }
  }
  var order_base_check_sql = "select * from tri_order_base where order_base_gid in ("+ ob_gid_str +")";
  logmsg("========order_base_check_sql=========" + order_base_check_sql);
  var order_base_check_list = $.queryService.jdbcTemplate.queryForList(order_base_check_sql);
  if (order_base_check_list.size() > 0) {
    for (var i = 0; i < order_base_check_list.length; i++) {
      // 23-02-15 gaoyang 校验是否需要订舱委托且是否订舱委托完成
      if (order_base_check_list[i].booking_status == 'unbooking' || order_base_check_list[i].booking_status == 'booking_commission' || _isNullOrEmpty(order_base_check_list[i].booking_status)) {
        // 未订舱委托，则校验是否需要订舱委托--海运非FOB
        if (order_base_check_list[i].inco_term_gid != 'FOB' && order_base_check_list[i].inco_term_gid != 'FCA') {
          if (_isNullOrEmpty(order_base_check_list[i].transport_mode)) {
            throw '基础订单['+ order_base_check_list[i].order_base_xid +']未填写运输方式'
          }else {
            if (order_base_check_list[i].transport_mode == '2' || order_base_check_list[i].transport_mode == '3') {
              throw '基础订单['+ order_base_check_list[i].order_base_xid +']未完成订舱委托'
            }
          }
        }
      }
      // 23-02-15 gaoyang 校验预计提货时间是否填写
      if (_isNullOrEmpty(order_base_check_list[i].early_pickup_date)) {
        throw '基础订单['+ order_base_check_list[i].order_base_xid +']未填写预计提货时间'
      }
      // 拼接提单/订舱号
      if (!_isNullOrEmpty(order_base_check_list[i].bl_no)) {
        if (booking_no_str == '') {
          booking_no_str = order_base_check_list[i].bl_no;
        }else {
          booking_no_str = booking_no_str + '/' + order_base_check_list[i].bl_no
        }
      }else if (_isNullOrEmpty(order_base_check_list[i].bl_no) && !_isNullOrEmpty(order_base_check_list[i].booking_no)) {
        if (booking_no_str == '') {
          booking_no_str = order_base_check_list[i].booking_no;
        }else {
          booking_no_str = booking_no_str + '/' + order_base_check_list[i].booking_no
        }
      }else {
        throw '基础订单['+ order_base_check_list[i].order_base_xid +']的托书号/订舱号和提单号不能全部为空'
      }
      if (i > 0) {
        if (order_base_check_list[0].order_type != order_base_check_list[i].order_type) {
          throw '勾选的明细数据中所属基础订单的订单类型不一致，不能合并发放';
        }
        if (order_base_check_list[0].quotation_form != order_base_check_list[i].quotation_form) {
          throw '勾选的明细数据中所属基础订单的报价形式不一致，不能合并发放';
        }
        // if (order_base_check_list[0].booking_no != order_base_check_list[i].booking_no) {
        //   throw '勾选的明细数据中所属基础订单的订舱号不一致，不能合并发放';
        // }
        if (order_base_check_list[0].transport_mode != order_base_check_list[i].transport_mode) {
          throw '勾选的明细数据中所属基础订单的运输方式不一致，不能合并发放';
        }
        // if (order_base_check_list[0].multimodal_transport != order_base_check_list[i].multimodal_transport) {
        //   throw '勾选的明细数据中所属基础订单的MODE(多式联运)不一致，不能合并发放';
        // }
        if (order_base_check_list[0].port_of_load_location_gid != order_base_check_list[i].port_of_load_location_gid) {
          throw '勾选的明细数据中始发港不一致，不能合并发放'
        }
        if (order_base_check_list[0].port_of_dis_location_gid != order_base_check_list[i].port_of_dis_location_gid) {
          throw '勾选的明细数据中目的港不一致，不能合并发放'
        }
      }
    }
  }else {
    throw '根据勾选的基础订单明细，查询不到基础订单，请刷新后重试'
  }
  // 2、循环校验勾选的数据是否填写发放数量等
  for (var i = 0; i < linesData.length; i++) {
    // 2.1、校验是否填写发放数量
    if (scpStrIsNullOrEmpty(linesData[i].unreleased_qty)) {
      throw '基础订单明细：['+ linesData[i].order_base_line_xid +']未填写发放数量';
    }else if (linesData[i].unreleased_qty < 0) {
      throw '基础订单明细：['+ linesData[i].order_base_line_xid +']填写的发放数量不能小于0';
    }
    // 2.2、校验发货数量是否小于等于未发放数量
    var total_released_qty = parseInt(linesData[i].unreleased_qty.toString()) + (scpStrIsNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty);
    if (total_released_qty > linesData[i].qty) {
      throw '基础订单明细：['+ linesData[i].order_base_line_xid +']，填写的发放数量不能大于未发放数量';
    }else {
      // 更新已发放数量
      var last_unreleased_qty = linesData[i].qty - total_released_qty;
      // $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",linesData[i].order_base_line_gid).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty).update();
      var update = $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",linesData[i].order_base_line_gid).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty);
      // && !_isNullOrEmpty(linesData[i].unreleased_pallets)
      if (!_isNullOrEmpty(linesData[i].unreleased_pallets) && !_isNullOrEmpty(linesData[i].qty_per_pallet) && linesData[i].unreleased_pallets>0 && linesData[i].qty_per_pallet>0) {
        // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
        var multiple = Math.ceil(parseInt(linesData[i].unreleased_qty.toString())/parseInt(linesData[i].qty_per_pallet.toString())) //倍数-向上取整
        if (multiple >= linesData[i].unreleased_pallets) {
          // 若算出的托数，大于等于未发放托数，则托数全部发放
          update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
        }else {
          // 若算出的托数，小于未发放托数，则按倍数发放托数
          update.set("unreleased_pallets",linesData[i].unreleased_pallets-multiple).set("released_pallets",linesData[i].released_pallets+multiple);
          linesData[i].unreleased_pallets = multiple;
        }
      }
      update.update();
    }
    // 2.3、校验勾选的数据是否来自于同一个发货计划
    if (i > 0) {
      if (linesData[0].delivery_plan_gid != linesData[i].delivery_plan_gid) {
        throw '不能勾选来自不同发货计划的基础订单明细'
      }
    }
  }
  // 3、构造运输订单头
  // var head = rows[0];
  var head = order_base_check_list[0];
  // 3.0、基础订单数据完整性
  var cost_center = common.obInlandReleaseToBatchCheck($,head,linesData,check_map)
  // 3.1、构造时间数据
  head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
  head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
  head.arrange_date = createTimeStr(head.arrange_date);
  head.early_pickup_date = createTimeStr(head.early_pickup_date);
  // 3.2、插表
  curvalue = common.getCurvalue($);
  logmsg("=====curvalue===0=======" + curvalue);
  var order_release_xid = common.createInlandOrderRelease($,head,cost_center,linesData[0],booking_no_str,curvalue,true);
  common.setCurvalue($,curvalue);
  // 4、插入OR状态
  common.createInlandOrStataus($,head,'TRINA.'+order_release_xid);
  // 5、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
  common.createInlandOrderReleaseLineAndPiRefnum($,linesData,order_release_xid);
  // 6、update 汇总行至OR重量体积,件数等
  var pallets_count = 0;
  var qty_count = 0;
  var power_count = 0;
  var free_qty_count = 0;
  for (var i = 0; i < linesData.length; i++) {
    pallets_count = pallets_count + (_isNullOrEmpty(linesData[i].unreleased_pallets) ? 0 : linesData[i].unreleased_pallets);
    qty_count = qty_count + (_isNullOrEmpty(linesData[i].unreleased_qty) ? 0 : linesData[i].unreleased_qty);
    power_count = (_isNullOrEmpty(linesData[i].unreleased_qty) ? 0 : linesData[i].unreleased_qty) * (_isNullOrEmpty(linesData[i].power) ? 0 : linesData[i].power);

    if (linesData[i].is_free_qty) {
      // if (((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) && !_isNullOrEmpty(linesData[i].free_qty) && linesData[i].free_qty > 0) {
      free_qty_count = free_qty_count + linesData[i].free_qty;
      // }
    }
  }
  power_count = (power_count==0) ? 0 : (power_count/1000000).toFixed(4);
  var update_total_or_sql = "UPDATE ORDER_RELEASE SET"
      //          +" SET TOTAL_WEIGHT             = TOTAL_WEIGHT + NVL(P_D_TOTAL_WEIGHT, '0'),"
      //              +" TOTAL_WEIGHT_BASE        = NVL(TOTAL_WEIGHT_BASE, '0') + 0," //暂不处理
      //              +" TOTAL_VOLUME             = TOTAL_VOLUME + NVL(P_D_TOTAL_VOLUME, '0'),"
      //              +" TOTAL_VOLUME_BASE        = NVL(TOTAL_VOLUME_BASE, '0') + 0," //暂不处理
      +" TOTAL_ITEM_PACKAGE_COUNT = NVL(TOTAL_ITEM_PACKAGE_COUNT, '0') + NVL("+ qty_count +", '0'),"
      //              +" TOTAL_NET_WEIGHT         = NVL(TOTAL_NET_WEIGHT, '0') + NVL(P_D_TOTAL_WEIGHT, '0'),"
      //              +" TOTAL_NET_WEIGHT_BASE    = NVL(TOTAL_NET_WEIGHT_BASE, '0') + 0," //暂不处理
      //              +" TOTAL_NET_VOLUME         = NVL(TOTAL_NET_VOLUME, '0') + NVL(P_D_TOTAL_VOLUME, '0'),"
      //              +" TOTAL_NET_VOLUME_BASE    = TOTAL_NET_VOLUME_BASE + 0," //暂不处理
      +" TOTAL_SHIP_UNIT_COUNT    = NVL(TOTAL_SHIP_UNIT_COUNT, '0') + NVL("+ pallets_count +", '0'),"
      +" ATTRIBUTE_NUMBER1        = NVL(ATTRIBUTE_NUMBER1, '0') + NVL("+ qty_count +", '0'),"
      +" free_qty        = NVL(free_qty, '0') + NVL("+ free_qty_count +", '0'),"
      +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ power_count +", '0')"
      +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
  $.queryService.jdbcTemplate.update(update_total_or_sql);
  // 9、更新基础订单未发放数量及状态
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_order_base_line where scp_deleted!='Y' and order_base_gid = '"+ row.order_base_gid +"'";
    logmsg("======select_obl_sql======" + select_obl_sql);
    var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
    logmsg("======select_obl_list======" + select_obl_list);
    if (select_obl_list.size() <= 0) {
      throw '出错，请联系管理员处理'
    }else {
      // logmsg("======select_obl_list[0].released_sum======" + select_obl_list[0].released_sum);
      // logmsg("======select_obl_list[0].qty_sum======" + select_obl_list[0].qty_sum);
      // logmsg("======ssss======" + (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()));
      if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
        // 全部发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",row.order_base_gid).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
      }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
        // 未发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",row.order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","new").update();
      }else {
        // 部分发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",row.order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
      }
    }
  }
  // 10、返回信息
  response.code = "none";
  response.message = "发放成功";
}

//基础订单-按明细发放-国内
actions.obInlandReleaseToOrByLines = function($,namespace, request, response) {
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obInlandReleaseToOrByLines-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var curvalue = common.getCurvalue($);

  // 23-02-10 gaoyang 按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  if (linesData.size() <= 0 || selectAll) {
    // 一、未勾选明细数据，则勾选的发货通知全部发放
    // 1、循环基础订单头数据，分别查询基础订单明细，每个明细生成一个OR
    for (var i = 0; i < rows.length; i++) {
      // 1、构造运输订单头
      var head = rows[i];
      // 23-02-15 gaoyang 校验是否需要订舱委托且是否订舱委托完成
      if (head.booking_status == 'unbooking' || head.booking_status == 'booking_commission' || _isNullOrEmpty(head.booking_status)) {
        // 未订舱委托，则校验是否需要订舱委托--海运非FOB
        if (head.inco_term_gid != 'FOB' && head.inco_term_gid != 'FCA') {
          if (_isNullOrEmpty(head.transport_mode)) {
            throw '基础订单['+ head.order_base_xid +']未填写运输方式'
          }else {
            if (head.transport_mode == '2' || head.transport_mode == '3') {
              throw '基础订单['+ head.order_base_xid +']未完成订舱委托'
            }
          }
        }
      }
      var booking_no_str = head.bl_no;
      if (_isNullOrEmpty(booking_no_str)) {
        booking_no_str = head.booking_no;
      }
      if (_isNullOrEmpty(booking_no_str)) {
        throw '基础订单['+ head.order_base_xid +']的托书号/订舱号和提单号不能全部为空'
      }
      // 23-02-15 gaoyang 校验预计提货时间是否填写
      if (_isNullOrEmpty(head.early_pickup_date)) {
        throw '基础订单['+ head.order_base_xid +']未填写预计提货时间'
      }
      // 1.0、基础订单数据完整性
      var oblinesDatas = $.queryService.select("order_base_line").eq("order_base_gid",head.order_base_gid).ne("scp_deleted","Y").findAll();
      // 组件无柜号不能发放
      if (head.order_type.indexOf("组件") >= 0) {
        var type_check_map = common.hashMap();
        for (var k = 0; k < oblinesDatas.length; k++) {
          // if (_isNullOrEmpty(oblinesDatas[k].lot_no)) {
          //   throw '组件业务，没有柜号的基础订单'+ head.order_base_xid +'不能发放';
          // }
          // 230508 gaoyang 组件无柜号发放校验逻辑调整--组件产品必须有柜号才能发放，料件产品可以发放
          if (_isNullOrEmpty(oblinesDatas[k].item_type)) {
            //为空查询--
            var item_type = '';
            if (!type_check_map.get(oblinesDatas[k].type)) {
              var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",oblinesDatas[k].type).findAll("item__attribute1")
              if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
                type_check_map.put(oblinesDatas[k].type,"组件");
                item_type = "组件"; //产品-产品类型
              }else{
                type_check_map.put(oblinesDatas[k].type,"料件");
                item_type = "料件"; //产品-产品类型
              }
            }else {
              item_type = type_check_map.get(oblinesDatas[k].type); //产品-产品类型
            }
            if (item_type == "组件" && _isNullOrEmpty(oblinesDatas[k].lot_no)) {
              throw '基础订单['+ oblinesDatas[k].order_base_gid.toString().replace("TRINA.","") +']的产品['+ oblinesDatas[k].type +']无柜号，不能发放'
            }
          }else {
            if (oblinesDatas[k].item_type.indexOf("组件")>=0 && _isNullOrEmpty(oblinesDatas[k].lot_no)) {
              throw '基础订单['+ oblinesDatas[k].order_base_gid.toString().replace("TRINA.","") +']的产品['+ oblinesDatas[k].type +']无柜号，不能发放'
            }
          }
        }
      }
      var cost_center = common.obInlandReleaseToBatchCheck($,head,oblinesDatas,check_map)
      // 1.1、构造时间数据
      head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
      head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
      head.arrange_date = createTimeStr(head.arrange_date);
      head.early_pickup_date = createTimeStr(head.early_pickup_date);
      for (var j = 0; j < oblinesDatas.length; j++) {
        var lineDataList = common.arrayList();
        lineDataList.add(oblinesDatas[j]);
        // 有未发放数量时，才发放
        if (oblinesDatas[j].unreleased_qty > 0) {
          // 1.2、插表
          var order_release_xid = common.createInlandOrderRelease($,head,cost_center,oblinesDatas[j],booking_no_str,curvalue,false);
          curvalue++;
          // 2、插入OR状态
          common.createInlandOrStataus($,head,'TRINA.'+order_release_xid);
          // 3、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
          common.createInlandOrderReleaseLineAndPiRefnum($,lineDataList,order_release_xid);
          // 4、update 汇总行至OR重量体积,件数等
          var update_total_or_sql = "UPDATE ORDER_RELEASE SET"
              //          +" SET TOTAL_WEIGHT             = TOTAL_WEIGHT + NVL(P_D_TOTAL_WEIGHT, '0'),"
              //              +" TOTAL_WEIGHT_BASE        = NVL(TOTAL_WEIGHT_BASE, '0') + 0," //暂不处理
              //              +" TOTAL_VOLUME             = TOTAL_VOLUME + NVL(P_D_TOTAL_VOLUME, '0'),"
              //              +" TOTAL_VOLUME_BASE        = NVL(TOTAL_VOLUME_BASE, '0') + 0," //暂不处理
              +" TOTAL_ITEM_PACKAGE_COUNT = NVL(TOTAL_ITEM_PACKAGE_COUNT, '0') + NVL("+ oblinesDatas[j].unreleased_qty +", '0'),"
              //              +" TOTAL_NET_WEIGHT         = NVL(TOTAL_NET_WEIGHT, '0') + NVL(P_D_TOTAL_WEIGHT, '0'),"
              //              +" TOTAL_NET_WEIGHT_BASE    = NVL(TOTAL_NET_WEIGHT_BASE, '0') + 0," //暂不处理
              //              +" TOTAL_NET_VOLUME         = NVL(TOTAL_NET_VOLUME, '0') + NVL(P_D_TOTAL_VOLUME, '0'),"
              //              +" TOTAL_NET_VOLUME_BASE    = TOTAL_NET_VOLUME_BASE + 0," //暂不处理
              +" TOTAL_SHIP_UNIT_COUNT    = NVL(TOTAL_SHIP_UNIT_COUNT, '0') + NVL("+ oblinesDatas[j].unreleased_pallets +", '0'),"
              +" ATTRIBUTE_NUMBER1        = NVL(ATTRIBUTE_NUMBER1, '0') + NVL("+ oblinesDatas[j].unreleased_qty +", '0'),"
              +" free_qty        = NVL(free_qty, '0') + NVL("+  oblinesDatas[j].free_qty +", '0'),"
              +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ ((oblinesDatas[j].unreleased_qty * oblinesDatas[j].power)/1000000).toFixed(4) +", '0')"
              +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
          $.queryService.jdbcTemplate.update(update_total_or_sql);
        }
      }
      // 5、更新基础订单已发放数量、未发放数量及状态
      $.queryService.createUpdate("order_base").eq("order_base_gid",head.order_base_gid).set("released_qty",head.qty).set("unreleased_qty",0).set("status","released").update();
      var update_line_sql = "update tri_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where scp_deleted!='y' and order_base_gid = '"+ head.order_base_gid +"'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
  }else {
    // 二、勾选了明细数据，则按照勾选的明细数据发放
    var head_map = common.hashMap();  //用于记录头信息
    var type_check_map = common.hashMap();
    for (var i = 0; i < linesData.length; i++) {
      if(linesData[i].scp_deleted=='Y'){
        throw '基础订单行号为'+linesData[i].order_base_line_xid+"的明细已存在删除标识,不能发放"
      }
      // 1、获取明细对应的头信息
      var order_base_gid = linesData[i].order_base_gid;
      //重新计算未发放数量--避免用户填写数量
      linesData[i].unreleased_qty = linesData[i].qty - linesData[i].released_qty;
      if (_isNullOrEmpty(head_map[order_base_gid])) {
        var head_check_list = $.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll();
        if (head_check_list.size() > 0) {
          // 23-02-15 gaoyang 校验是否需要订舱委托且是否订舱委托完成
          if (head_check_list[0].booking_status == 'unbooking' || head_check_list[0].booking_status == 'booking_commission' || _isNullOrEmpty(head_check_list[0].booking_status)) {
            // 未订舱委托，则校验是否需要订舱委托--海运非FOB
            if (head_check_list[0].inco_term_gid != 'FOB' && head_check_list[0].inco_term_gid != 'FCA') {
              if (_isNullOrEmpty(head_check_list[0].transport_mode)) {
                throw '基础订单['+ head_check_list[0].order_base_xid +']未填写运输方式'
              }else {
                if (head_check_list[0].transport_mode == '2' || head_check_list[0].transport_mode == '3') {
                  throw '基础订单['+ head_check_list[0].order_base_xid +']未完成订舱委托'
                }
              }
            }
          }
          var booking_no_str = head_check_list[0].bl_no;
          if (_isNullOrEmpty(booking_no_str)) {
            booking_no_str = head_check_list[0].booking_no;
          }
          if (_isNullOrEmpty(booking_no_str)) {
            throw '基础订单['+ head_check_list[0].order_base_xid +']的托书号/订舱号和提单号不能全部为空'
          }
          head_check_list[0].booking_no_str = booking_no_str;
          // 23-02-15 gaoyang 校验预计提货时间是否填写
          if (_isNullOrEmpty(head_check_list[0].early_pickup_date)) {
            throw '基础订单['+ head_check_list[0].order_base_xid +']未填写预计提货时间'
          }
          // 1.1、构造时间数据
          head_check_list[0].estimated_pickup_time = createTimeStr(head_check_list[0].estimated_pickup_time);
          head_check_list[0].estimated_delivery_time = createTimeStr(head_check_list[0].estimated_delivery_time);
          head_check_list[0].arrange_date = createTimeStr(head_check_list[0].arrange_date);
          head_check_list[0].early_pickup_date = createTimeStr(head_check_list[0].early_pickup_date);
          // 1.2、记录头信息，方便下次拿取，不用重复查询
          head_map[order_base_gid] = head_check_list[0];
        }else {
          throw '出错，查不到基础订单['+ order_base_gid +']的数据，请刷新后重试'
        }
      }
      var head = head_map[order_base_gid];
      // 组件无柜号不能发放
      // if (head.order_type.indexOf("组件") >= 0) {
      //   if (_isNullOrEmpty(linesData[i].lot_no)) {
      //     throw '组件业务，没有柜号的基础订单'+ head.order_base_xid +'不能发放';
      //   }
      // }
      // 230508 gaoyang 组件无柜号发放校验逻辑调整--组件产品必须有柜号才能发放，料件产品可以发放
      if (_isNullOrEmpty(linesData[i].item_type)) {
        //为空查询--
        var item_type = '';
        if (!type_check_map.get(linesData[i].type)) {
          var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",linesData[i].type).findAll("item__attribute1")
          if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
            type_check_map.put(linesData[i].type,"组件");
            item_type = "组件"; //产品-产品类型
          }else{
            type_check_map.put(linesData[i].type,"料件");
            item_type = "料件"; //产品-产品类型
          }
        }else {
          item_type = type_check_map.get(linesData[i].type); //产品-产品类型
        }
        if (item_type == "组件" && _isNullOrEmpty(linesData[i].lot_no)) {
          throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']无柜号，不能发放'
        }
      }else {
        if (linesData[i].item_type.indexOf("组件")>=0 && _isNullOrEmpty(linesData[i].lot_no)) {
          throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']无柜号，不能发放'
        }
      }
      // 2、开始创建
      var lineDataList = common.arrayList();
      lineDataList.add(linesData[i]);
      // 校验数据完整性并返回成本中心
      var cost_center = common.obInlandReleaseToBatchCheck($,head,lineDataList,check_map)
      // 有未发放数量时，才发放
      if (linesData[i].unreleased_qty > 0) {
        // 1.2、插表
        // 1.2、插表
        var order_release_xid = common.createInlandOrderRelease($,head,cost_center,linesData[i],head.booking_no_str,curvalue,false);
        curvalue++;
        // 2、插入OR状态
        common.createInlandOrStataus($,head,'TRINA.'+order_release_xid);
        // 3、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
        common.createInlandOrderReleaseLineAndPiRefnum($,lineDataList,order_release_xid);
        // 4、update 汇总行至OR重量体积,件数等
        var update_total_or_sql = "UPDATE ORDER_RELEASE SET"
            //          +" SET TOTAL_WEIGHT             = TOTAL_WEIGHT + NVL(P_D_TOTAL_WEIGHT, '0'),"
            //              +" TOTAL_WEIGHT_BASE        = NVL(TOTAL_WEIGHT_BASE, '0') + 0," //暂不处理
            //              +" TOTAL_VOLUME             = TOTAL_VOLUME + NVL(P_D_TOTAL_VOLUME, '0'),"
            //              +" TOTAL_VOLUME_BASE        = NVL(TOTAL_VOLUME_BASE, '0') + 0," //暂不处理
            +" TOTAL_ITEM_PACKAGE_COUNT = NVL(TOTAL_ITEM_PACKAGE_COUNT, '0') + NVL("+ linesData[i].unreleased_qty +", '0'),"
            //              +" TOTAL_NET_WEIGHT         = NVL(TOTAL_NET_WEIGHT, '0') + NVL(P_D_TOTAL_WEIGHT, '0'),"
            //              +" TOTAL_NET_WEIGHT_BASE    = NVL(TOTAL_NET_WEIGHT_BASE, '0') + 0," //暂不处理
            //              +" TOTAL_NET_VOLUME         = NVL(TOTAL_NET_VOLUME, '0') + NVL(P_D_TOTAL_VOLUME, '0'),"
            //              +" TOTAL_NET_VOLUME_BASE    = TOTAL_NET_VOLUME_BASE + 0," //暂不处理
            +" TOTAL_SHIP_UNIT_COUNT    = NVL(TOTAL_SHIP_UNIT_COUNT, '0') + NVL("+ linesData[i].unreleased_pallets +", '0'),"
            +" ATTRIBUTE_NUMBER1        = NVL(ATTRIBUTE_NUMBER1, '0') + NVL("+ linesData[i].unreleased_qty +", '0'),"
            +" free_qty        = NVL(free_qty, '0') + NVL("+ linesData[i].free_qty +", '0'),"
            +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ ((linesData[i].unreleased_qty * linesData[i].power)/1000000).toFixed(4) +", '0')"
            +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
        $.queryService.jdbcTemplate.update(update_total_or_sql);
        // 6、更新基础订单发放数量
        // $.queryService.createUpdate("order_base").eq("order_base_gid",head.order_base_gid).set("released_qty",head.qty).set("unreleased_qty",0).set("status","released").update();
        var update_line_sql = "update tri_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where order_base_line_gid = '"+ linesData[i].order_base_line_gid +"'";
        logmsg("===========update_line_sql===========" + update_line_sql);
        $.queryService.jdbcTemplate.update(update_line_sql);
      }
    }
    // 7、循环基础订单表头记录表，分别修正基础订单状态和发放数量
    for (var key in head_map) {
      var order_base_map = head_map.get(key);
      var check_sql = "SELECT SUM(QTY) as sum_qty,SUM(UNRELEASED_QTY) as sum_unreleased_qty FROM TRI_ORDER_BASE_LINE WHERE scp_deleted!='Y' and ORDER_BASE_GID = '"+ order_base_map.order_base_gid +"'";
      var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
      if (check_list[0].sum_unreleased_qty == 0) {
        // 全部发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","released").update();
      }else if (parseFloat(check_list[0].sum_qty.toString()) > parseFloat(check_list[0].sum_unreleased_qty.toString())) {
        // 部分发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","partial_released").update();
      }else {
        // 取消发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","new").update();
      }
    }
  }
  common.setCurvalue($,curvalue);

  // 7、返回信息
  response.code = "none";
  response.message = "发放成功";
}



// 构造时间字符串
function createTimeStr(time){
  return scpStrIsNullOrEmpty(time) ? null :  time.toString().replace('T',' ').split('+')[0].split('.')[0];
}
//判断list是否为空
function scpListIsNullOrEmpty(list) {
  if (list == null || list.size() <= 0) {
    return true;
  }else {
    return false;
  }
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
  if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
    return true;
  }else {
    return false;
  }
}


// 基础订单发放-校验数据完整性及正确性-国内
function obInlandReleaseToCheck($,ob,obl) {
  // 校验
  if (scpStrIsNullOrEmpty(ob.order_type)) {
    throw '订单类型不能为空'
  }

  if (scpStrIsNullOrEmpty(ob.inco_term_gid)) {
    throw '贸易条款不能为空'
  }
  if(common.is_field_exist($,ob.inco_term_gid,"贸易条款")){
    throw '贸易条款'+ob.inco_term_gid+'不存在'
  }
  if (scpStrIsNullOrEmpty(ob.salesman_responsible_area)) {
    throw '销售员负责区域不能为空'
  }
  /*if(common.is_field_exist($,ob.salesman_responsible_area,"销售区域")){
    throw '销售员负责区域不存在'
  }*/
  if (scpStrIsNullOrEmpty(ob.eflow)) {
    throw 'eflow号不能为空'
  }
  if(common.is_field_exist($,ob.eflow,"eflow号")){
    throw 'eflow号'+ob.eflow+'无效'
  }
  if (scpStrIsNullOrEmpty(ob.inspection_number)) {
    throw '船公司不能为空'
  }
  if(common.is_field_exist($,ob.inspection_number,"船公司")){
    throw '船公司'+ob.inspection_number+'不存在'
  }

  if (scpStrIsNullOrEmpty(ob.source_location_gid)) {
    throw '始发地不能为空'
  }
  if(common.is_field_exist($,ob.source_location_gid,"始发地")){
    throw '始发地'+ob.source_location_gid+'不存在或已停用'
  }
  if (scpStrIsNullOrEmpty(ob.dest_location_gid)) {
    throw '目的地不能为空'
  }
  if(common.is_field_exist($,ob.dest_location_gid,"目的地")){
    throw '目的地'+ob.dest_location_gid+'不存在'
  }

  if (!scpStrIsNullOrEmpty(ob.port_of_load_location_gid)) {
    if(common.is_field_exist($,ob.port_of_load_location_gid,"起运港")){
      throw '起运港'+ob.port_of_load_location_gid+'不存在'
    }
  }
  if (!scpStrIsNullOrEmpty(ob.port_of_dis_location_gid)) {
    if(common.is_field_exist($,ob.port_of_dis_location_gid,"目的港")){
      throw '目的港'+ob.port_of_dis_location_gid+'不存在'
    }
  }

  if (scpStrIsNullOrEmpty(ob.equipment_group_gid)) {
    throw '车型厢型不能为空'
  }
  if(common.is_field_exist($,ob.equipment_group_gid,"车型厢型")){
    throw '车型厢型'+ob.port_of_dis_location_gid+'不存在'
  }

  // if (scpStrIsNullOrEmpty(ob.quotation_form)) {
  //   throw '报价形式不能为空'
  // }if (common.is_field_exist($,ob.quotation_form,"报价形式")) {
  //   throw '报价形式有误'
  // }
  // 2023-03-06 gaoyang 经确认，报价形式不必填
  if (!scpStrIsNullOrEmpty(ob.quotation_form)) {
    if (common.is_field_exist($,ob.quotation_form,"报价形式")) {
      throw '报价形式有误'
    }
  }

  if (scpStrIsNullOrEmpty(ob.multimodal_transport)) {
    throw 'MODE(多式联运)不能为空'
  }
  if (common.is_field_exist($,ob.multimodal_transport,"多式联运")) {
    throw '多式联运'+ob.multimodal_transport+'填写错误'
  }
  if (scpStrIsNullOrEmpty(ob.clearing_company)) {
    throw '结算公司不能为空'
  }
  if (common.is_field_exist($,ob.clearing_company,"结算公司")) {
    throw '结算公司'+ob.clearing_company+'无效'
  }
}

common.getCurvalue = function($){
  var get_curvalue_sql = "SELECT NVL((SELECT CURVALUE FROM BN_SEQUENCE WHERE BN_RULE_GID = 'TRINA.ORDER_RELEASE_XID_STANDALONE.DEFAULT' AND BN_CONTEXT = (SELECT to_char(SYSDATE, 'yymmdd') FROM dual)), '00000') + 1 as curvalue FROM DUAL";
  var get_curvalue_list = $.queryService.jdbcTemplate.queryForList(get_curvalue_sql);
  var curvalue = _isNullOrEmpty(get_curvalue_list[0].curvalue) ? get_curvalue_list[0].CURVALUE : get_curvalue_list[0].curvalue;
  if (scpStrIsNullOrEmpty(curvalue)) {
    curvalue = 1;
  }
  return curvalue
}
common.setCurvalue = function($,curvalue){
  var select_sql = "select * from BN_SEQUENCE where BN_RULE_GID = 'TRINA.ORDER_RELEASE_XID_STANDALONE.DEFAULT' AND BN_CONTEXT = (SELECT to_char(SYSDATE, 'yymmdd') FROM dual)";
  var select_list = $.queryService.jdbcTemplate.queryForList(select_sql);
  if (select_list.size() > 0) {
    var update_sql = "UPDATE BN_SEQUENCE SET CURVALUE = LPAD("+ curvalue +", 5, '0') WHERE BN_RULE_GID = 'TRINA.ORDER_RELEASE_XID_STANDALONE.DEFAULT' AND BN_CONTEXT = (SELECT to_char(SYSDATE, 'yymmdd') FROM DUAL)"
    $.queryService.jdbcTemplate.update(update_sql);
  }else {
    var insert_sql = "INSERT INTO BN_SEQUENCE "
        +" (BN_RULE_GID, BN_CONTEXT, BN_SEQUENCE_ID, CURVALUE, DOMAIN_NAME)"
        +" VALUES"
        +" ('TRINA.ORDER_RELEASE_XID_STANDALONE.DEFAULT',"
        +"  (SELECT to_char(SYSDATE, 'yymmdd') FROM DUAL),"
        +"  '*',"
        +"  LPAD("+ curvalue +", 5, '0'),"
        +"  'TRINA')";
    $.queryService.jdbcTemplate.update(insert_sql);
  }
}
// 创建运输订单头-国内
common.createInlandOrderRelease = function ($,head,cost_center,line,booking_no_str,curvalue,is_sql) {
// function createInlandOrderRelease($,head,cost_center,line,booking_no_str) {
  logmsg("====cost_center===" + cost_center);
  // 1、成本中心有值则用excel导入， 无值则查询 EFLOW DBLINK视图获取成本中心
  if (scpStrIsNullOrEmpty(head.cost_center)) {
    head.cost_center = cost_center;
  }
  // 5、插入订单头
  // var order_release_xid = $.businessNumberService.generateByCode("order_release_xid");
  // var order_release_gid = "TRINA." + order_release_xid;
  logmsg("========curvalue===1====" + curvalue);
  if (scpStrIsNullOrEmpty(curvalue)) {
    curvalue = common.getCurvalue($);
    // common.setCurvalue($,curvalue)
  }
  logmsg("========curvalue===2====" + curvalue);
  var order_release_xid = common.getYyMmDd($) + common.PrefixInteger(curvalue,5);
  logmsg("========order_release_xid=======" + order_release_xid);
  var order_release_gid = "TRINA." + order_release_xid;

  var insert_sql = "INSERT INTO ORDER_RELEASE "
      +"(ORDER_RELEASE_GID,"
      +" ORDER_RELEASE_XID,"
      +" OB_GID,"
      +" ORDER_RELEASE_TYPE_GID,"
      +" IS_TEMPLATE,"
      +" SOURCE_LOCATION_GID,"
      +" DEST_LOCATION_GID,"
      +" EARLY_PICKUP_DATE,"
      +" LATE_DELIVERY_DATE,"
      +" FIXED_ITINERARY_GID,"
      +" ASSIGNED_ITINERARY_GID,"
      +" SHIP_UNIT_ORIGIN,"
      +" TOTAL_WEIGHT_UOM_CODE,"
      +" TOTAL_VOLUME_UOM_CODE,"
      +" PLAN_TO_LOCATION_GID,"
      +" TOTAL_NET_WEIGHT_UOM_CODE,"
      +" TOTAL_NET_VOLUME_UOM_CODE,"
      +" PICKUP_IS_APPT,"
      +" DELIVERY_IS_APPT,"
      +" USER_DEFINED1_ICON_GID,"
      +" USER_DEFINED2_ICON_GID,"
      +" USER_DEFINED3_ICON_GID,"
      +" INCO_TERM_GID,"
      +" IS_KNOWN_SHIPPER,"
      +" RELEASE_METHOD_GID,"
      +" LOC_AMOUNT,"
      +" LOC_AMOUNT_CURRENCY_GID,"
      +" LOC_AMOUNT_BASE,"
      +" SECONDARY_T_WEIGHT,"
      +" SECONDARY_T_WEIGHT_UOM_CODE,"
      +" SECONDARY_T_WEIGHT_BASE,"
      +" SECONDARY_T_VOLUME,"
      +" SECONDARY_T_VOLUME_UOM_CODE,"
      +" SECONDARY_T_VOLUME_BASE,"
      +" EQUIPMENT_GROUP_GID,"
      +" MUST_SHIP_DIRECT,"
      +" MUST_SHIP_THRU_X_DOCK,"
      +" MUST_SHIP_THRU_POOL,"
      +" SHIP_WITH_GROUP,"
      +" PORT_OF_LOAD_LOCATION_GID,"
      +" PORT_OF_DIS_LOCATION_GID,"
      +" IS_LOC_REQUIRED,"
      +" CUSTOMER_UNITIZATION_REQUEST,"
      +" IS_LOC_STALE,"
      +" BUNDLING_TYPE,"
      +" IS_CONSOLIDATE_OR_EQUIPMENT,"
      +" DUTY_PAID,"
      +" TOTAL_DECLARED_VALUE,"
      +" TOTAL_DECLARED_VALUE_GID,"
      +" TOTAL_DECLARED_VALUE_BASE,"
      +" IS_IGNORE_LOCATION_CALENDAR,"
      +" ON_RT_EXECUTION,"
      +" IS_SPLITTABLE,"
      +" OTM_VERSION,"
      +" PRIORITY,"
      +" MARKED_FOR_PURGE,"
      +" IS_PRE_ENTERED_PU,"
      +" ATTRIBUTE1,"
      +" ATTRIBUTE2,"
      +" ATTRIBUTE3,"
      +" ATTRIBUTE4,"
      +" ATTRIBUTE5,"
      +" ATTRIBUTE6,"
      +" ATTRIBUTE7,"
      +" ATTRIBUTE8,"
      +" ATTRIBUTE9,"
      +" ATTRIBUTE10,"
      +" ATTRIBUTE14,"
      +" ATTRIBUTE12,"
      +" ATTRIBUTE13,"
      +" ATTRIBUTE16,"
      +" ATTRIBUTE_NUMBER3,"
      +" ATTRIBUTE_DATE1,"
      +" DOMAIN_NAME,"
      +" INSERT_USER,"
      +" ATTRIBUTE20,"
      +" ATTRIBUTE15,"
      +" ATTRIBUTE_NUMBER5,"
      +" STUFF_LOCATION_GID,"
      +" IMPORT_LICENSE_NUMBER,"
      +" bu,"
      +" business_type,"
      +" is_miscellaneous_transport," //是否杂项
      +" log_work_group," //物流工作组
      +" rr_quarter," //销售确认季度
      +" TIME_WINDOW_EMPHASIS_GID)"
      +" VALUES"
      +"('"+ order_release_gid +"',"
      +" '"+ order_release_xid +"',"
      +" '"+ head.order_base_gid +"',"
      +" 'TRINA.' || '"+ head.order_type +"',"
      +" 'N',"
  // 23-04-07 gaoyang 国内组件，始发地目的地需要保持一致--取头上信息
  if (head.order_type.indexOf('国内组件') >= 0) {
    insert_sql = insert_sql + splicingNullStrToSql(head.source_location_gid) + ",";
    insert_sql = insert_sql + splicingNullStrToSql(head.dest_location_gid) + ",";
  }else {
    insert_sql = insert_sql + splicingNullStrToSql(line.source_location_gid) + ",";
    insert_sql = insert_sql + splicingNullStrToSql(line.dest_location_gid) + ",";
  }
  if (is_sql) {
    insert_sql = insert_sql +" TO_DATE("+ splicingNullStrToSql(head.early_pickup_date) +", 'YYYY/MM/DD HH24:MI:SS'),"
        +" TO_DATE("+ splicingNullStrToSql(head.estimated_delivery_time) +", 'YYYY/MM/DD HH24:MI:SS'),"
  }else {
    insert_sql = insert_sql +" TO_DATE("+ splicingNullStrToSql(head.early_pickup_date) +", 'YYYY/MM/DD HH24:MI:SS') + (SELECT TO_NUMBER(VPD.GMT_SYSDATE - SYSDATE) FROM DUAL),"
        +" TO_DATE("+ splicingNullStrToSql(head.estimated_delivery_time) +", 'YYYY/MM/DD HH24:MI:SS') + (SELECT TO_NUMBER(VPD.GMT_SYSDATE - SYSDATE) FROM DUAL),"
  }
  insert_sql = insert_sql +" '',"
      +" '',"
      +" 'RL',"
      +" 'KG',"
      +" 'CUMTR',"
      +" ''," //P_H_PORT_OF_DIS_LOCATION_GID,   放弃使用PLAN_TO_LOCATION_GID
      +" 'KG',"
      +" 'CUMTR',"
      +" 'N',"
      +" 'N',"
      +" 'TRINA.OR_NEW',"
      +" 'TRINA.OR_NOT_PLANNED',"
      +" '',"
  insert_sql = insert_sql + splicingNullStrToSql(line.inco_term_gid) + ",";
  insert_sql = insert_sql + " 'N',"
      +" 'AUTO_CALC',"
      +" '0',"
      +" 'USD',"
      +" '0',"
      +" '0',"
      +" 'KG',"
      +" '0',"
      +" '0',"
      +" 'CUMTR',"
      +" '0',"
  insert_sql = insert_sql + splicingNullStrToSql(head.equipment_group_gid) + ",";
  insert_sql = insert_sql + " 'N',"
      +" 'N',"
      +" 'N',"
      +" '',"
  insert_sql = insert_sql + splicingNullStrToSql(head.port_of_load_location_gid) + ","; //起运港GID
  insert_sql = insert_sql + splicingNullStrToSql(head.port_of_dis_location_gid) + ",";  //到货港GID
  insert_sql = insert_sql + " 'N',"
      +" 'N',"
      +" 'N',"
      +" 'DO NOT BUNDLE',"  //BUNDLING_TYPE
      +" 'N',"
      +" 'NA',"
      +" '0',"
      +" 'USD',"
      +" '0',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" '6.0',"
      +" '1',"
      +" 'N',"
      +" 'N',"
  insert_sql = insert_sql + splicingNullStrToSql(line.remark) + ","; //订单备注
  insert_sql = insert_sql + splicingNullStrToSql(head.opi_number) + ","; //PI号-暂时放GPI，应该为明细的customer pi
  insert_sql = insert_sql + splicingNullStrToSql(line.ac_set) + ","; //结算公司
  insert_sql = insert_sql + splicingNullStrToSql(head.cost_center) + ","; //成本中心
  insert_sql = insert_sql + splicingNullStrToSql(head.eflow) + ","; //eFLOW号
  // insert_sql = insert_sql + splicingNullStrToSql(head.customer) + ","; //客户
  insert_sql = insert_sql + splicingNullStrToSql((_isNullOrEmpty(head.customer) ? null : head.customer.toString().replace("'","''"))) + ","; //客户
  insert_sql = insert_sql + splicingNullStrToSql(head.pi_number) + ","; //GPI
  insert_sql = insert_sql + splicingNullStrToSql(head.po_no) + ","; //PO
  insert_sql = insert_sql + splicingNullStrToSql(head.so_no) + ","; //SO
  if (head.sales_area == null) {
    insert_sql = insert_sql + " null,"; //销售区域
  }else {
    insert_sql = insert_sql + " upper('"+ head.sales_area +"'),"; //销售区域
  }
  // insert_sql = insert_sql + splicingNullStrToSql(head.consignee_name) + ",";  //收货人
  insert_sql = insert_sql + splicingNullStrToSql((_isNullOrEmpty(head.consignee_name) ? null : head.consignee_name.toString().replace("'","''"))) + ","; //收货人
  if (booking_no_str == null) {
    insert_sql = insert_sql + " null,";  //订舱号
  }else {
    insert_sql = insert_sql + " upper('"+ booking_no_str +"'),";  //订舱号
  }
  // insert_sql = insert_sql + splicingNullStrToSql(head.booking_no) + ",";  //订舱号
  insert_sql = insert_sql + " '',"  //物流采购号
  if (head.channel == null) {
    insert_sql = insert_sql + " null,";  //attribute16-'UTILITY','DISTRIBUTION','COMMON'
  }else {
    insert_sql = insert_sql + " upper('"+ head.channel +"'),";  //attribute16-'UTILITY','DISTRIBUTION','COMMON'
  }
  insert_sql = insert_sql + splicingNullStrToSql(head.quotation_form) + ","; //报价形式值
  insert_sql = insert_sql + " TO_DATE("+ splicingNullStrToSql(head.arrange_date) +", 'YYYY/MM/DD HH24:MI:SS'),"  //放货时间
  insert_sql = insert_sql +" 'TRINA',"
      +" '"+ $.userName  +"',"
      +" 'HQ',"  //第三合同
  insert_sql = insert_sql + splicingNullStrToSql(head.bonded_area) + ",";  //保税区
  insert_sql = insert_sql + splicingNullStrToSql(head.transport_mode) + ",";  //运输方式
  insert_sql = insert_sql +splicingNullStrToSql(head.stuff_location_gid) + "," //提货仓库
  insert_sql = insert_sql +" '提货信息'," //P_IMPORT_LICENSE_NUMBER--光电，蔡宁18360296978--江苏省盐城市经济开发区南环路与九华山路交接处天合光能科技（盐城）有限公司 方罗云 18261156689"
  insert_sql = insert_sql + splicingNullStrToSql(head.bu) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.business_type) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.is_miscellaneous_transport) + ",";  //是否杂项运输
  insert_sql = insert_sql + splicingNullStrToSql(head.log_work_group) + ",";  //物流工作组
  insert_sql = insert_sql + splicingNullStrToSql(head.rr_quarter) + ",";  //销售确认季度
  insert_sql = insert_sql +" 'PAST')";
  logmsg("=====orr----insert_sql========" + insert_sql);
  $.jdbcTemplate.update(insert_sql);

  return order_release_xid;
}

// 插入OR状态-国内
common.createInlandOrStataus = function ($,head,order_release_gid) {
// function createInlandOrStataus($,head,order_release_gid) {
  var status_insert_sql1 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.ORDER RELEASE SKU LINK', 'TRINA.ORDER RELEASE SKU LINK_INACTIVE', 'TRINA')";
  logmsg("=====status_insert_sql1========="+status_insert_sql1)
  $.jdbcTemplate.update(status_insert_sql1);

  var status_insert_sql2 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.ORDER DELIVERED', 'TRINA.ORDER DELIVERED_NOT STARTED', 'TRINA')"
  logmsg("=====status_insert_sql2========="+status_insert_sql2)
  $.jdbcTemplate.update(status_insert_sql2);

  var status_insert_sql3 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.QUANTITY VALIDATION SOURCE', 'TRINA.QUANTITY VALIDATION SOURCE_NOT STARTED', 'TRINA')";
  logmsg("=====status_insert_sql3========="+status_insert_sql3)
  $.jdbcTemplate.update(status_insert_sql3);

  var status_insert_sql4 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.QUANTITY VALIDATION DESTINATION', 'TRINA.QUANTITY VALIDATION DESTINATION_NOT STARTED', 'TRINA')";
  logmsg("=====status_insert_sql4========="+status_insert_sql4)
  $.jdbcTemplate.update(status_insert_sql4);

  var status_insert_sql5 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.BILLED', 'TRINA.BILLED_NOT_BILLED', 'TRINA')";
  logmsg("=====status_insert_sql5========="+status_insert_sql5)
  $.jdbcTemplate.update(status_insert_sql5);

  var status_insert_sql6 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.CANCELLED', 'TRINA.CANCELLED_NOT CANCELLED', 'TRINA')";
  logmsg("=====status_insert_sql6========="+status_insert_sql6)
  $.jdbcTemplate.update(status_insert_sql6);

  var status_insert_sql7 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.ORDER MODIFIED', 'TRINA.ORDER MODIFIED_NO MODIFICATION', 'TRINA')";
  logmsg("=====status_insert_sql7========="+status_insert_sql7)
  $.jdbcTemplate.update(status_insert_sql7);

  var status_insert_sql8 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.OR_HD_LOAD_STATUS', 'TRINA.OR_NOT_READY_TO_LOAD', 'TRINA')";
  logmsg("=====status_insert_sql8========="+status_insert_sql8)
  $.jdbcTemplate.update(status_insert_sql8);

  var status_insert_sql9 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.FLEET ASSIGNMENT OR', 'TRINA.FLEET ASSIGNMENT OR_NOT ASSIGNED', 'TRINA')";
  logmsg("=====status_insert_sql9========="+status_insert_sql9)
  $.jdbcTemplate.update(status_insert_sql9);

  var status_insert_sql10 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.ORDER_RELEASE GUARANTEED DELIVERY', 'TRINA.ORDER_RELEASE GUARANTEED DELIVERY_NOT STARTED', 'TRINA')";
  logmsg("=====status_insert_sql10========="+status_insert_sql10)
  $.jdbcTemplate.update(status_insert_sql10);

  var status_insert_sql11 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.READY_TO_SHIP', 'TRINA.READY_TO_SHIP_NEW', 'TRINA')";
  logmsg("=====status_insert_sql11========="+status_insert_sql11)
  $.jdbcTemplate.update(status_insert_sql11);

  var status_insert_sql12 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.PLANNING', 'TRINA.PLANNING_NEW', 'TRINA')";
  logmsg("=====status_insert_sql12========="+status_insert_sql12)
  $.jdbcTemplate.update(status_insert_sql12);

  var status_insert_sql13 = "INSERT INTO ORDER_RELEASE_STATUS (ORDER_RELEASE_GID, STATUS_TYPE_GID, STATUS_VALUE_GID, DOMAIN_NAME)VALUES('"+ order_release_gid +"', 'TRINA.PLANNING_SELL', 'TRINA.PLANNING_SELL_NEW', 'TRINA')";
  logmsg("=====status_insert_sql13========="+status_insert_sql13)
  $.jdbcTemplate.update(status_insert_sql13);
}

// 创建运输订单明细-国内
common.createInlandOrderReleaseLineAndPiRefnum = function ($,linesData,order_release_xid) {
// function createInlandOrderReleaseLineAndPiRefnum($,linesData,order_release_xid) {
  logmsg("====createInlandOrderReleaseLineAndPiRefnum===linesData====" + linesData);
  logmsg("====createInlandOrderReleaseLineAndPiRefnum===linesData.length====" + linesData.length);
  for (var i = 0; i < linesData.length; i++) {
    var lineData = linesData[i];
    var packaged_item_gid_sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ lineData.type +"')";
    logmsg("====createInlandOrderReleaseLineAndPiRefnum===packaged_item_gid_sql====" + packaged_item_gid_sql);
    var list = $.jdbcTemplate.queryForList(packaged_item_gid_sql);
    var packaged_item_gid = '';
    if (list.size() > 0) {
      packaged_item_gid = list[0].packaged_item_gid;
    }
    var order_release_line_xid = order_release_xid + '-' + common.PrefixInteger((i+1),3);
    var orl_insert_sql = "INSERT INTO ORDER_RELEASE_LINE"
        +" (ORDER_RELEASE_LINE_GID,"
        +" ORDER_RELEASE_LINE_XID,"
        +" ORDER_RELEASE_GID,"
        +" OBL_GID,"
        +" free_qty,"
        +" is_free_qty,"
        +" WEIGHT,"
        +" WEIGHT_UOM_CODE,"
        +" WEIGHT_BASE,"
        +" VOLUME,"
        +" VOLUME_UOM_CODE,"
        +" VOLUME_BASE,"
        +" DECLARED_VALUE,"
        +" DECLARED_VALUE_BASE,"
        +" DECLARED_VALUE_CURRENCY_GID,"
        +" INITIAL_ITEM_GID,"
        +" PACKAGING_UNIT_COUNT,"
        +" ITEM_PACKAGE_COUNT,"
        +" PACKAGED_ITEM_GID,"
        +" FREE_ALONG_SIDE,"
        +" FREE_ALONG_SIDE_BASE,"
        +" HAZ_NET_EXPL_CNTNT_WT_UOM_CODE,"
        +" HAZ_NET_EXPL_CONTENT_WT_BASE,"
        +" HAZ_IS_LIMITED_QUANTITY,"
        +" HAZ_IS_REPORTABLE_QUANTITY,"
        +" HAZ_IS_TOXIC_INHALATION,"
        +" HAZ_IS_PASSENGER_AIRCRAFT_FORB,"
        +" HAZ_IS_COMMERCIAL_AIRCRAFT_FOR,"
        +" HAZ_IS_OIL_CONTAINED,"
        +" IS_DRAWBACK,"
        +" BILLED_QUANTITY,"
        +" PRICE_PER_UNIT,"
        +" PRICE_PER_UNIT_BASE,"
        +" PRICE_PER_UNIT_CURRENCY_GID,"
        +" TOTAL_BILLED_AMT,"
        +" TOTAL_BILLED_AMT_BASE,"
        +" TOTAL_BILLED_AMT_CURRENCY_GID,"
        +" HAZ_IS_NOS,"
        +" HAZ_IS_MARINE_POLLUTANT,"
        +" HAZ_ALL_PACKED,"
        +" HAZ_IS_OVERPACK,"
        +" HAZ_PACKING_COUNT,"
        +" IS_SPLIT_ALLOWED,"
        +" ATTRIBUTE2,"
        +" ATTRIBUTE3,"
        +" ATTRIBUTE5,"  //单片功率
        +" DOMAIN_NAME,"
        +" INSERT_USER,"
        +" put_away_zone,"//库区编码
        +" supplier,"//供应商
        +" sizes,"//尺寸
        +" scp_weight)"//重量
        +" VALUES"
        +" ('TRINA."+ order_release_line_xid +"',"
        +" '"+ order_release_line_xid +"',"
        +" 'TRINA."+ order_release_xid +"',"
        +" '"+ lineData.order_base_line_gid +"',"  //obl_gid

    // 23-04-10 gaoyang 免费片数
    var check_is_free_qty_sql = "select count(1) as countt from order_release_line where is_free_qty = 1 and obl_gid = '"+ lineData.order_base_line_gid +"'";
    logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
    var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
    if (check_is_free_qty_list[0].countt<= 0) {
      if (((lineData.unreleased_qty + lineData.released_qty) == lineData.qty) && !_isNullOrEmpty(lineData.free_qty) && lineData.free_qty > 0) {
        orl_insert_sql = orl_insert_sql +" "+ lineData.free_qty +","  //免费片数
        orl_insert_sql = orl_insert_sql +" '1'," //免费片数标记
        lineData.is_free_qty = true;
      }else {
        orl_insert_sql = orl_insert_sql +" 0,"  //免费片数
        orl_insert_sql = orl_insert_sql +" '0',"  //免费片数标记
        lineData.is_free_qty = false;
        lineData.free_qty = 0;
      }
    }else {
      orl_insert_sql = orl_insert_sql +" 0,"  //免费片数
      orl_insert_sql = orl_insert_sql +" '0',"  //免费片数标记
      lineData.is_free_qty = false;
      lineData.free_qty = 0;
    }

    orl_insert_sql = orl_insert_sql +" "+ lineData.weight_per_pallet +","  //行总重量-暂时放单托重量
        +" 'KG',"
        +" '0'," //暂不处理
        +" "+ lineData.volume_per_pallet +","  //行总体积-暂时放单托体积
        +" 'CUMTR',"
        +" '0'," //暂不处理
        +" '0',"
        +" '0',"
        +" 'USD',"
        +" '"+ packaged_item_gid +"'," //物料PACKAGED_ITEM_GID
        +" "+ lineData.unreleased_pallets +","  //托数
        +" "+ lineData.unreleased_qty +","  //行总数量
        +" '"+ packaged_item_gid +"'," //物料PACKAGED_ITEM_GID
        +" '0',"
        +" '0',"
        +" 'LB',"
        +" '0',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" '0',"
        +" '0',"
        +" '0',"
        +" 'USD',"
        +" '0',"
        +" '0',"
        +" 'USD',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" 'N',"
        +" '1',"
        +" 'Y',"
        +" "+ parseFloat((lineData.total_w*lineData.unreleased_qty)/lineData.qty).toFixed(4) +","  //行总功率
        +" '"+ lineData.lot_no +"',"  //lot No.
        +" '"+ (_isNullOrEmpty(lineData.power) ? 0 : lineData.power) +"',"  //单片功率
        +" 'TRINA',"
        +" '"+ $.userName +"',"
        +" '"+ lineData.reservoir_area +"',"//库区编码
        +" '"+ lineData.supplier +"',"//供应商
        +" '"+ lineData.sizes +"',"//尺寸
        +" '"+ lineData.weight +"')"//重量
    logmsg("========orl_insert_sql======" + orl_insert_sql);
    $.jdbcTemplate.update(orl_insert_sql);

    var su_insert_sql = "INSERT INTO SHIP_UNIT"
        +" (SHIP_UNIT_GID,"
        +" SHIP_UNIT_XID,"
        +" IS_SPLITABLE,"
        +" UNIT_WEIGHT," //固定0,"否则影响调度自动分车
        +" UNIT_WEIGHT_UOM_CODE,"
        +" UNIT_WEIGHT_BASE,"
        +" UNIT_VOLUME," //固定0,"否则影响调度自动分车
        +" UNIT_VOLUME_UOM_CODE,"
        +" UNIT_VOLUME_BASE,"
        +" IS_SYSTEM_GENERATED,"
        +" ORDER_RELEASE_GID,"
        +" SHIP_UNIT_COUNT,"
        +" UNIT_NET_WEIGHT,"
        +" UNIT_NET_WEIGHT_UOM_CODE,"
        +" UNIT_NET_WEIGHT_BASE,"
        +" UNIT_NET_VOLUME,"
        +" UNIT_NET_VOLUME_UOM_CODE,"
        +" UNIT_NET_VOLUME_BASE,"
        +" IS_COUNT_SPLITTABLE,"
        +" TOTAL_GROSS_WEIGHT,"
        +" TOTAL_GROSS_WEIGHT_BASE,"
        +" TOTAL_GROSS_WEIGHT_UOM_CODE,"
        +" TOTAL_GROSS_VOLUME,"
        +" TOTAL_GROSS_VOLUME_BASE,"
        +" TOTAL_GROSS_VOLUME_UOM_CODE,"
        +" UNIT_LENGTH,"
        +" UNIT_LENGTH_UOM_CODE,"
        +" UNIT_WIDTH,"
        +" UNIT_WIDTH_UOM_CODE,"
        +" UNIT_HEIGHT,"
        +" UNIT_HEIGHT_UOM_CODE,"
        +" IS_ALLOW_REPACK,"
        +" IS_EXCLUSIVE_USE,"
        +" ATTRIBUTE_NUMBER1,"
        +" ATTRIBUTE_NUMBER2," //每托重量
        +" ATTRIBUTE_NUMBER3," //每托体积
        +" DOMAIN_NAME,"
        +" INSERT_USER,"
        +" TAG_1)"
        +" VALUES"
        +" ('TRINA."+ order_release_line_xid +"',"
        +" '"+ order_release_line_xid +"',"
        +" 'N',"
        +" "+ lineData.weight_per_pallet +"," //'0', 190822 //su单托重量
        +" 'KG',"
        +" '0'," //暂不处理
        +" "+ lineData.volume_per_pallet +"," //'0', 190822 //su单托体积
        +" 'CUMTR',"
        +" '0'," //暂不处理
        +" 'N',"
        +" 'TRINA."+ order_release_xid +"',"
        +" "+ lineData.unreleased_pallets +"," //行托数
        +" "+ lineData.weight_per_pallet +"," //su单托重量
        +" 'KG',"
        +" '0'," //暂不处理
        +" "+ lineData.volume_per_pallet +"," //su单托体积
        +" 'CUMTR',"
        +" '0'," //暂不处理
        +" 'Y',"
        +" "+ lineData.weight_per_pallet +","  //行总重量--暂时用su单托重量
        +" '0'," //暂不处理
        +" 'KG',"
        +" "+ lineData.volume_per_pallet +","  //行总体积--暂时su单托体积
        +" '0'," //暂不处理
        +" 'CUMTR',"
        +" "+ lineData.unit_length +"," //su单托长--lwh_per_pallet--SELECT substr( '{$:detail.spec}',1,INSTR( '{$:detail.spec}','*',1,1)-1) FROM dual
        +" 'M',"
        +" "+ lineData.unit_width +","  //su单托宽--lwh_per_pallet--SELECT substr( '{$:detail.spec}',INSTR( '{$:detail.spec}','*',1,1)+1,(INSTR( '{$:detail.spec}','*',1,2)-INSTR( '{$:detail.spec}','*',1,1))-1) FROM dual
        +" 'M',"
        +" "+ lineData.unit_height +"," //su单托高--lwh_per_pallet--SELECT substr( '{$:detail.spec}',INSTR( '{$:detail.spec}','*',1,2)+1,100) FROM dual
        +" 'M',"
        +" 'N',"
        +" 'N',"
        +" "+ lineData.qty_per_pallet +"," //su单托数量
        +" "+ lineData.weight_per_pallet +"," //su单托重量
        +" "+ lineData.volume_per_pallet +"," //su单托体积
        +" 'TRINA',"
        +" '"+ $.userName +"',"
    su_insert_sql = su_insert_sql + splicingNullStrToSql((_isNullOrEmpty(lineData.customer_pi_number) ? lineData.gpi_no : lineData.customer_pi_number)) + ")";  //ERP_PI_X号
    // +" '"+ lineData.customer_pi_number +"')";
    logmsg("========su_insert_sql======" + su_insert_sql);
    $.jdbcTemplate.update(su_insert_sql);

    var sul_insert_sql = "INSERT INTO SHIP_UNIT_LINE"
        +" (SHIP_UNIT_GID,"
        +" SHIP_UNIT_LINE_NO,"
        +" ORDER_RELEASE_LINE_GID,"
        +" ITEM_PACKAGE_COUNT,"
        +" PACKAGED_ITEM_GID,"
        +" DOMAIN_NAME,"
        +" INSERT_USER)"
        +" VALUES"
        +" ('TRINA."+ order_release_line_xid +"',"
        +" '"+ i +"',"
        +" 'TRINA."+ order_release_line_xid +"',"
        +" "+ lineData.unreleased_qty +","  //行总数量
        +" '"+ packaged_item_gid +"'," //物料PACKAGED_ITEM_GID
        +" 'TRINA',"
        +" '"+ $.userName +"')";
    logmsg("=======sul_insert_sql=======" + sul_insert_sql);
    $.jdbcTemplate.update(sul_insert_sql);

    var pi_refnum_insert_sql = "INSERT INTO ORDER_RELEASE_REFNUM"
        +" (ORDER_RELEASE_GID,"
        +" ORDER_RELEASE_REFNUM_QUAL_GID,"
        +" ORDER_RELEASE_REFNUM_VALUE,"
        +" DOMAIN_NAME)"
        +" select 'TRINA."+ order_release_xid +"', 'TRINA.PI_NO_DETAIL','"+ (_isNullOrEmpty(lineData.customer_pi_number) ? lineData.gpi_no : lineData.customer_pi_number) +"', 'TRINA' from dual"
        +" where not exists(select 'Y' from ORDER_RELEASE_REFNUM ORF WHERE ORF.ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"' AND ORF.ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.PI_NO_DETAIL' AND ORF.ORDER_RELEASE_REFNUM_VALUE = '"+ (_isNullOrEmpty(lineData.customer_pi_number) ? lineData.gpi_no : lineData.customer_pi_number) +"')"
    logmsg("=======pi_refnum_insert_sql=======" + pi_refnum_insert_sql);
    $.jdbcTemplate.update(pi_refnum_insert_sql);
  }
  common.createOrlSuSul999($,order_release_xid)
}

// 基础订单发放-校验数据完整性及正确性-国内基础订单
// 订单类型/贸易条款/eFlow号相关校验-销售区域/始发地/目的地/起运港/目的港/车型厢型/报价形式/结算公司/物料编码/提货仓库/客户
// 无法根据销售区域或EFLOW号，找到对应的成本中心/
common.obInlandReleaseToBatchCheck = function ($,ob,obl,check_map) {
// function obInlandReleaseToBatchCheck($,ob,obl,check_map) {
  // 校验
  // 订单类型
  if (scpStrIsNullOrEmpty(ob.order_type)) {
    throw '订单类型不能为空'
  }else {
    var order_type_check_list = common.arrayList();
    if (!check_map.order_type) {
      // check_map里没有订单类型校验数据
      check_map.order_type = $.queryService.select("choice").eq("category","order_release_type").findAll();
    }
    order_type_check_list = check_map.order_type;
    var check_order_type = true;
    for (var i = 0; i < order_type_check_list.length; i++) {
      if (order_type_check_list[i].value == ob.order_type) {
        check_order_type = false;
        break;
      }
    }
    if (check_order_type) {
      throw '订单类型填写错误'
    }
  }

  // 贸易条款
  if (scpStrIsNullOrEmpty(ob.inco_term_gid)) {
    throw '贸易条款不能为空'
  }else {
    var inco_term_gid_check_list = common.arrayList();
    if (!check_map.inco_term_gid) {
      check_map.inco_term_gid = $.queryService.select("inco_term").findAll();
    }
    inco_term_gid_check_list = check_map.inco_term_gid;
    var check_inco_term_gid = true;
    for (var i = 0; i < inco_term_gid_check_list.length; i++) {
      if (inco_term_gid_check_list[i].inco_term_gid == ob.inco_term_gid) {
        check_inco_term_gid = false;
        break;
      }
    }
    if (check_inco_term_gid) {
      throw '贸易条款填写错误'
    }
  }

  // eFlow号相关校验
  if (!scpStrIsNullOrEmpty(ob.eflow)) {
    // eFlow号不为空，eFlow号是否填写错误
    if(!/^[0-9]*$/.test(ob.eflow)){
      throw 'eflow号'+ob.eflow+'无效'
    }
  }else {
    // eFlow号为空
    // 销售区域是否对应成本中心
    // 销售区域
    if (!scpStrIsNullOrEmpty(ob.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area || !check_map.sales_area_create) {
        var sql1 = "select sou1,sou2,des from tri_basemodel where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area= $.queryService.jdbcTemplate.queryForList(sql1);
        var sql2 = "select sou1,sou2,des from tri_basemodel where query_type='CREATE_TEAM_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area_create = $.queryService.jdbcTemplate.queryForList(sql2);
      }
      sales_area_check_list.addAll(check_map.sales_area);
      sales_area_check_list.addAll(check_map.sales_area_create);
      var check_sales_area = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        if (sales_area_check_list[i].sou1 == ob.sales_area) {
          check_sales_area = false;
          break;
        }
      }
      if (check_sales_area) {
        throw '销售区域不在对应关系内，请检查。'
      }
    }
  }

  // 始发地/目的地/起运港/目的港-23-02-10 gaoyang 更改为校验明细数据
  // if (scpStrIsNullOrEmpty(ob.source_location_gid)) {
  //   throw '始发地不能为空'
  // }
  // if(common.is_field_exist($,ob.source_location_gid,"始发地")){
  //   throw '始发地'+ob.source_location_gid+'不存在或已停用'
  // }
  // if (scpStrIsNullOrEmpty(ob.dest_location_gid)) {
  //   throw '目的地不能为空'
  // }
  // if(common.is_field_exist($,ob.dest_location_gid,"目的地")){
  //   throw '目的地'+ob.dest_location_gid+'不存在'
  // }
  if (!scpStrIsNullOrEmpty(ob.port_of_load_location_gid)) {
    //起运港不为空
    if (ob.inco_term_gid == 'FOB') {
      //FOB业务不能填起运港
      throw '贸易条款为FOB时，起运港应为空'
    }
    if (ob.inco_term_gid == 'FCA') {
      //FCA业务不能填起运港
      throw '贸易条款为FCA时，起运港应为空'
    }
    if(common.is_field_exist($,ob.port_of_load_location_gid,"起运港")){
      throw '起运港'+ob.port_of_load_location_gid+'不存在'
    }
  }
  if (!scpStrIsNullOrEmpty(ob.port_of_dis_location_gid)) {
    if (ob.inco_term_gid == 'FCA') {
      //FCA业务不能填目的港
      throw '贸易条款为FCA时，目的港应为空'
    }
    if(common.is_field_exist($,ob.port_of_dis_location_gid,"目的港")){
      throw '目的港'+ob.port_of_dis_location_gid+'不存在'
    }
  }
  // if (!scpStrIsNullOrEmpty(ob.stuff_location_gid)) {
  //   if(common.is_field_exist($,ob.stuff_location_gid,"目的港")){
  //     throw '提货仓库'+ob.stuff_location_gid+'不存在'
  //   }
  // }

  // 车型厢型-去除车厢车型必填校验
  // if (scpStrIsNullOrEmpty(ob.equipment_group_gid)) {
  //   throw '车型厢型不能为空'
  // }else {
  if (!_isNullOrEmpty(ob.equipment_group_gid)) {
    var equipment_group_gid_check_list = common.arrayList();
    if (!check_map.equipment_group_gid) {
      var sql = "select equipment_group_gid from equipment_group group by equipment_group_gid";
      check_map.equipment_group_gid = $.queryService.jdbcTemplate.queryForList(sql);
    }
    equipment_group_gid_check_list = check_map.equipment_group_gid;
    var check_equipment_group_gid = true;
    for (var i = 0; i < equipment_group_gid_check_list.length; i++) {
      if (equipment_group_gid_check_list[i].equipment_group_gid == ob.equipment_group_gid) {
        check_equipment_group_gid = false;
        break;
      }
    }
    if (check_equipment_group_gid) {
      throw '车型厢型填写错误'
    }
  }

  // 报价形式
  // if (scpStrIsNullOrEmpty(ob.quotation_form)) {
  //   throw '报价形式不能为空'
  // }else {
  //   if (returnInlandQuotatationFormValue(ob.quotation_form) == 'wrong'){
  //     throw '报价形式填写错误'
  //   }
  // }
  // 2023-03-06 gaoyang 经确认，报价形式不必填
  if (!scpStrIsNullOrEmpty(ob.quotation_form)) {
    if (returnInlandQuotatationFormValue(ob.quotation_form) == 'wrong'){
      throw '报价形式填写错误'
    }
  }

  // 结算公司 23-02-10 gaoyang 更改为明细校验
  // if (scpStrIsNullOrEmpty(ob.clearing_company)) {
  //   throw '结算公司不能为空'
  // }else {
  //   if (ob.clearing_company != 'TCZ[N]' && ob.clearing_company != 'TST[N]') {
  //     var clearing_company_check_list = common.arrayList();
  //     if (!check_map.clearing_company) {
  //       var sql = "select code from tri_erp_id where code is not null group by code";
  //       check_map.clearing_company = $.queryService.jdbcTemplate.queryForList(sql);
  //     }
  //     clearing_company_check_list = check_map.clearing_company;
  //     var check_clearing_company = true;
  //     for (var i = 0; i < clearing_company_check_list.length; i++) {
  //       if (clearing_company_check_list[i].code == ob.clearing_company) {
  //         check_clearing_company = false;
  //         break;
  //       }
  //     }
  //     if (check_clearing_company) {
  //       throw '结算公司填写错误'
  //     }
  //   }
  // }

  for (var i = 0; i < obl.length; i++) {
    // logmsg("===========obl[i]==========" + obl[i])
    // logmsg("===========obl[i].ac_set==========" + obl[i].ac_set)
    // logmsg("===========obl[i].AC_SET==========" + obl[i].AC_SET)
    // 产品校验
    if (scpStrIsNullOrEmpty(obl[i].type) && scpStrIsNullOrEmpty(obl[i].TYPE)) {
      throw '基础订单明细产品不能为空'
    }else {
      var type_check_list = common.arrayList();
      if (!check_map.type) {
        var sql = "select packaged_item_gid,packaged_item_xid from packaged_item group by packaged_item_gid,packaged_item_xid";
        check_map.type = $.queryService.jdbcTemplate.queryForList(sql);
      }
      type_check_list = check_map.type;
      var check_type = true;
      for (var j = 0; j < type_check_list.length; j++) {
        if (type_check_list[j].packaged_item_xid == obl[i].type || type_check_list[j].packaged_item_xid == obl[i].TYPE) {
          check_type = false;
          break;
        }
      }
      if (check_type) {
        throw '基础订单产品填写错误'
      }
    }
    // 结算公司(账套)校验
    var ac_set = _isNullOrEmpty(obl[i].ac_set) ? obl[i].AC_SET : obl[i].ac_set;
    if (scpStrIsNullOrEmpty(ac_set)) {
      throw '结算公司不能为空'
    }else {
      if (ac_set != 'TCZ[N]' && ac_set != 'TST[N]') {
        var clearing_company_check_list = common.arrayList();
        if (!check_map.clearing_company) {
          var sql = "select code from tri_erp_id where code is not null group by code";
          check_map.clearing_company = $.queryService.jdbcTemplate.queryForList(sql);
        }
        clearing_company_check_list = check_map.clearing_company;
        var check_clearing_company = true;
        for (var j = 0; j < clearing_company_check_list.length; j++) {
          if (clearing_company_check_list[j].code == ac_set) {
            check_clearing_company = false;
            break;
          }
        }
        if (check_clearing_company) {
          throw '结算公司填写错误'
        }
      }
    }
    // 始发地/目的地/起运港/目的港-23-02-09 gaoyang 更改为校验明细数据
    var source_location_gid = _isNullOrEmpty(obl[i].source_location_gid) ? obl[i].SOURCE_LOCATION_GID : obl[i].source_location_gid
    var dest_location_gid = _isNullOrEmpty(obl[i].dest_location_gid) ? obl[i].DEST_LOCATION_GID : obl[i].dest_location_gid
    if (scpStrIsNullOrEmpty(source_location_gid)) {
      throw '始发地不能为空'
    }
    if(common.is_field_exist($,source_location_gid,"始发地")){
      throw '始发地'+source_location_gid+'不存在或已停用'
    }
    if (scpStrIsNullOrEmpty(dest_location_gid)) {
      throw '目的地不能为空'
    }
    if(common.is_field_exist($,dest_location_gid,"目的地")){
      throw '目的地'+dest_location_gid+'不存在'
    }
  }

  // 根据销售区域或EFLOW号，找到对应的成本中心
  var cost_center = '';
  logmsg("======cost_center1======" + cost_center);
  var eflow_sale_zone_to_cost_flag = true;
  if (!scpStrIsNullOrEmpty(ob.eflow)) {
    // eflow号不为空时
    // var check_eflowto_cost_sql = "SELECT COSTCENTERCODE des from VW_OTM_DomesticTransApp@otm_to_bpm WHERE TASKID = trim('"+ ob.eflow +"')";
    var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('"+ ob.eflow +"')";
    var check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
    if (check_eflowto_cost_list.size() > 0) {
      eflow_sale_zone_to_cost_flag = false;
      cost_center = check_eflowto_cost_list[0].des;
    }else {
      // var check_eflowto_cost_sql2 = "SELECT COSTCENTERCODE des from VW_OTM_Outside_OEMTransApp@otm_to_bpm WHERE TASKID = trim('"+ ob.eflow +"')";
      var check_eflowto_cost_sql2 = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_OUTSIDE_OEMTRANSAPP WHERE TASK_ID = trim('"+ ob.eflow +"')";
      var check_eflowto_cost_list2 = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql2);
      if (check_eflowto_cost_list2.size() > 0) {
        eflow_sale_zone_to_cost_flag = false;
        cost_center = check_eflowto_cost_list[0].des;
      }
    }
  }
  if (eflow_sale_zone_to_cost_flag) {
    //根据eflow号查询不到成本中心，或eflow号为空，则校验销售区域是否能找到对应的成本中心
    if (!scpStrIsNullOrEmpty(ob.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_basemodel where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area_to_center = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        logmsg("======sales_area_check_list[i].sou1======" + sales_area_check_list[i].sou1);
        logmsg("======ob.sales_area======" + ob.sales_area);
        if (sales_area_check_list[i].sou1 == ob.sales_area) {
          logmsg("======sales_area_check_list[i]======" + sales_area_check_list[i]);
          if (scpStrIsNullOrEmpty(sales_area_check_list[i].sou2)) {
            // sou2为空时
            check_sales_area_to_center = false;
            cost_center = sales_area_check_list[i].des;
            // break; //2023-02-20 gaoyang 国际成本中心需要根据销售类型判断-若sou2为空时匹配到的成本中心，不再break
          }else {
            if (sales_area_check_list[i].sou2 == ob.channel) {
              // sou2不为空时
              check_sales_area_to_center = false;
              cost_center = sales_area_check_list[i].des;
              break;
            }
          }
        }
      }
      if (check_sales_area_to_center) {
        throw '根据销售区域或EFLOW号，找不到对应的成本中心'
      }
    }else {
      // 海外订单，销售区域为空时，成本中心为0
      var cost_center_null = $.queryService.select("basemodel").eq("query_type","SALE_ZONE_TO_COST_CENTER").isNull("sou1").findAll();
      if (cost_center_null.size() > 0) {
        cost_center = cost_center_null[0].des;
      }else {
        cost_center = '0';
      }
    }
  }
  logmsg("======cost_center4======" + cost_center);

  // 客户
  if (!scpStrIsNullOrEmpty(ob.customer)) {
    // 客户不为空时，校验正确性
    var check_customer_sql = "select count(1) as countt from location where location_xid='"+ ob.customer +"' and IS_ACTIVE='Y'";
    var check_customer_list = $.queryService.jdbcTemplate.queryForList(check_customer_sql);
    if (check_customer_list[0].countt < 0) {
      throw '客户'+ ob.customer +'不存在';
    }
  }

  // 运输方式
  if (scpStrIsNullOrEmpty(ob.transport_mode)) {
    throw '运输方式不能为空'
  }else {
    // 订舱结果校验-海运且非FOB校验是否订舱完成
    if (ob.transport_mode == '2' && ob.inco_term_gid != 'FOB' && ob.inco_term_gid != 'FCA') {
      if (scpStrIsNullOrEmpty(ob.bl_no) && scpStrIsNullOrEmpty(ob.booking_no)) {
        throw '请先完成订舱委托'
      }
    }
  }

  // // 2023-01-16 gaoyang 增加账套和BU的关联关系是否正确
  // bu_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("ob",ob.clearing_company).findAll();
  // if (scpStrIsNullOrEmpty(ob.bu)) {
  //   if (bu_list.size() > 0) {
  //     ob.bu = bu_list[0].des;
  //   }
  // }else {
  //   if (ob.bu != bu_list[0].des) {
  //     $.queryService.createUpdate("shippping_advice_line").eq("shipping_advice_line_gid",line.shipping_advice_line_gid).set("bu",bu_list[0].des);
  //   }
  // }
  return cost_center;
}

function returnInlandQuotatationFormValue(quotation_form) {
  if (quotation_form == '1') {
    return '招标';
  }else if (quotation_form == '2') {
    return '询价'
  }else if (quotation_form == '3') {
    return '约价'
  }else if (quotation_form == '4') {
    return '大表格'
  }else {
    return 'wrong'
  }
}

function splicingNullStrToSql(str) {
  if (scpStrIsNullOrEmpty(str)) {
    return " null";
  }else {
    return " '"+ str +"'";
  }
}

common.createOrlSuSul999 = function($,order_release_xid){
  var order_release_line_xid999 = order_release_xid + '-999';
  var orl_insert_sql999 = "INSERT INTO ORDER_RELEASE_LINE"
      +" (ORDER_RELEASE_LINE_GID,"
      +" ORDER_RELEASE_LINE_XID,"
      +" ORDER_RELEASE_GID,"
      +" DECLARED_VALUE,"
      +" DECLARED_VALUE_BASE,"
      +" DECLARED_VALUE_CURRENCY_GID,"
      +" ITEM_PACKAGE_COUNT,"
      +" PACKAGED_ITEM_GID,"
      +" FREE_ALONG_SIDE,"
      +" FREE_ALONG_SIDE_BASE,"
      +" FREE_ALONG_SIDE_CURRENCY_GID,"
      +" HAZ_NET_EXPLOSV_CONTENT_WEIGHT,"
      +" HAZ_NET_EXPL_CNTNT_WT_UOM_CODE,"
      +" HAZ_NET_EXPL_CONTENT_WT_BASE,"
      +" HAZ_IS_LIMITED_QUANTITY,"
      +" HAZ_IS_REPORTABLE_QUANTITY,"
      +" HAZ_IS_TOXIC_INHALATION,"
      +" HAZ_IS_PASSENGER_AIRCRAFT_FORB,"
      +" HAZ_IS_COMMERCIAL_AIRCRAFT_FOR,"
      +" HAZ_IS_OIL_CONTAINED,"
      +" IS_DRAWBACK,"
      +" BILLED_QUANTITY,"
      +" BILLED_QUANTITY_UOM_CODE,"
      +" PRICE_PER_UNIT,"
      +" PRICE_PER_UNIT_BASE,"
      +" PRICE_PER_UNIT_CURRENCY_GID,"
      +" TOTAL_BILLED_AMT,"
      +" TOTAL_BILLED_AMT_BASE,"
      +" TOTAL_BILLED_AMT_CURRENCY_GID,"
      +" HAZ_IS_NOS,"
      +" HAZ_IS_MARINE_POLLUTANT,"
      +" HAZ_ALL_PACKED,"
      +" HAZ_IS_OVERPACK,"
      +" HAZ_PACKING_COUNT,"
      +" IS_SPLIT_ALLOWED,"
      +" INSERT_DATE,"
      +" DOMAIN_NAME,"
      +" INSERT_USER)"
      +" VALUES"
      +" ('TRINA."+ order_release_line_xid999 +"',"
      +" '"+ order_release_line_xid999 +"',"
      +" 'TRINA."+ order_release_xid +"',"
      +"	0,"
      +"	0,"
      +" 'USD',"
      +"	1,"
      +" 'DEFAULT',"
      +"	0,"
      +"	0,"
      +" 'USD',"
      +"	0,"
      +" 'LB',"
      +"	0,"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +"	0,"
      +" 'NULL',"
      +"	0,"
      +"	0,"
      +" 'USD',"
      +"	0,"
      +"	0,"
      +" 'USD',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +" 'N',"
      +"	1,"
      +" 'Y',"
      +" SYSDATE-1/3,"
      +" 'TRINA',"
      +" '"+ $.userName +"')";
  logmsg("========orl_insert_sql999======" + orl_insert_sql999);
  $.jdbcTemplate.update(orl_insert_sql999);

  var su_insert_sql999 = "INSERT INTO SHIP_UNIT"
      +" (SHIP_UNIT_GID,"
      +" SHIP_UNIT_XID,"
      +" IS_SPLITABLE,"
      +" IS_SYSTEM_GENERATED,"
      +" ORDER_RELEASE_GID,"
      +" SHIP_UNIT_COUNT,"
      +" IS_COUNT_SPLITTABLE,"
      +" IS_ALLOW_REPACK,"
      +" IS_EXCLUSIVE_USE,"
      +" INSERT_DATE,"
      +" DOMAIN_NAME,"
      +" INSERT_USER)"
      +" VALUES"
      +" ('TRINA."+ order_release_line_xid999 +"',"
      +" '"+ order_release_line_xid999 +"',"
      +" 'N',"
      +" 'N',"
      +" 'TRINA."+ order_release_xid +"',"
      +" 0,"
      +" 'Y',"
      +" 'N',"
      +" 'N',"
      +" SYSDATE-1/3,"
      +" 'TRINA',"
      +" '"+ $.userName +"')"
  logmsg("========su_insert_sql999======" + su_insert_sql999);
  $.jdbcTemplate.update(su_insert_sql999);

  var sul_insert_sql999 = "INSERT INTO SHIP_UNIT_LINE"
      +" (SHIP_UNIT_GID,"
      +" SHIP_UNIT_LINE_NO,"
      +" ORDER_RELEASE_LINE_GID,"
      +" ITEM_PACKAGE_COUNT,"
      +" INSERT_DATE,"
      +" DOMAIN_NAME,"
      +" INSERT_USER)"
      +" VALUES"
      +" ('TRINA."+ order_release_line_xid999 +"',"
      +" 0,"
      +" 'TRINA."+ order_release_line_xid999 +"',"
      +" 0,"  //行总数量
      +" SYSDATE-1/3,"
      +" 'TRINA',"
      +" '"+ $.userName +"')";
  logmsg("=======sul_insert_sql999=======" + sul_insert_sql999);
  $.jdbcTemplate.update(sul_insert_sql999);
}

function logmsg(msg) {
  common.getLogger("**********scp.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
/*
发货通知发放-按数量发放：
判断托盘数/每托片数是否为空
为空：
正常发放；
不为空：
校验：
	1、选择的数量，是否是每托片数的整数倍，并记录发放托数
		1.1、是，则倍数是否<=未发放托数
			是，记录发放托数=倍数、已发放托数=已发放托数+倍数、未发放托数=托盘数-已发放托数；
			否，报错
		1.2、否，选择的数量-剩余单托数量 是否 是每托片数的整数倍
			是，则倍数是否<未发放托数
				是，记录发放托数=倍数+1、已发放托数=已发放托数+倍数+1、未发放托数=托盘数-已发放托数；
				否，报错
			否，报错，选择的数量有误
	2、发放将发放托数记录至基础订单明细；
*/
//发货通知-按数量发放
actions.saReleaseToObByQty = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====saReleaseToObByQty-linesData.length=====" + linesData.length);
  logmsg("=====saReleaseToObByQty-linesData=====" + linesData);
  logmsg("=====saReleaseToObByQty-selectAll=====" + selectAll);

  var sd_gid_list = common.arrayList();
  var sdl_gid_list = common.arrayList();
  linesData.forEach(function (linedata) {
    if (linedata.scp_deleted=='Y'){
      throw '柜明细行号为'+linedata.shipping_advice_line_xid+"的明细已有删除标识,不能发放"
    }

    // 230517 lwl 增加校验-明细产品为组件时没有柜号不能按数量发放
    var check_list=$.queryService.select("item_query").eq("packaged_item_xid",linedata.type).findAll("item__attribute1")
    if (check_list.length<=0) {
      throw linedata.type+"商品未维护"
    }
    if (check_list[0].item__attribute1=='组件' && _isNullOrEmpty(linedata.lot_no)){
      throw '组件业务，没有柜号的发货通知'+ (linedata.shipping_advice_gid).toString().replace("TRINA.","") +'不能按数量发放';
    }
    sdl_gid_list.add(linedata.shipping_advice_line_gid);
  })

  var exw_code = common.arrayList();
  var is_oversea = false;
  if (rows[0].order_type.indexOf('海外') >= 0) {
    is_oversea = true;
  }
  // 0、校验头信息
  for (var i = 0; i < rows.length; i++) {
    sd_gid_list.add(rows[i].shipping_advice_gid);
    // I、勾选的发货通知头，项目地是否一致
    if (_isNullOrEmpty(rows[i].order_type)) {
      throw '发货通知['+ rows[i].shipping_advice_xid +']的订单类型不能为空'
    }
    if (i > 0) {
      // if (rows[0].port != rows[i].port) {
      //   throw '不能合并发放项目地不同的发货通知'
      // }
      if (rows[0].order_type != rows[i].order_type) {
        throw '不能合并发放订单类型不同的发货通知'
      }
    }
    // 230425 gaoyang 增加校验-组件没有柜号不能按数量发放
    /*if (rows[i].order_type.indexOf("组件")>=0) {
      var check_lot_line = $.queryService.select("shipping_advice_line").eq("shipping_advice_gid",rows[i].shipping_advice_gid).findAll();
      for (var j = 0; j < check_lot_line.length; j++) {
        if (_isNullOrEmpty(check_lot_line[j].lot_no)) {
          throw '组件业务，没有柜号的发货通知'+ rows[i].shipping_advice_xid +'不能按数量发放';
        }
      }
    }*/
  }

  if (selectAll) {
    logmsg("============selectAll=======" + selectAll);
    var linesDataOther = $.queryService.select("shipping_advice_line_query").in("shipping_advice_gid",sd_gid_list).notIn("shipping_advice_line_gid",sdl_gid_list).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
    if (linesDataOther.length > 0) {
      linesData.addAll(linesDataOther);
    }
    logmsg("===========linesData========2=======" + linesData)
  }
  logmsg("===========linesData.length========2=======" + linesData.length)
  // 1、校验是否勾选发货通知明细
  if (scpListIsNullOrEmpty(linesData)) {
    throw '请勾选发货通知明细数据进行发放';
  }
  // 2、循环校验勾选的数据是否填写发放数量等
  for (var i = 0; i < linesData.length; i++) {
    if (is_oversea && (linesData[i].inco_term_gid == 'EXW' || linesData[i].inco_term_gid == 'exw')) {
      exw_code.add(linesData[i].shipping_advice_line_xid);
      continue;
    }
    // 2.1、校验是否填写发放数量
    if (scpStrIsNullOrEmpty(linesData[i].unreleased_qty)) {
      throw '发货通知明细：['+ linesData[i].shipping_advice_line_xid +']未填写发放数量';
    }else if (linesData[i].unreleased_qty < 0) {
      throw '发货通知明细：['+ linesData[i].shipping_advice_line_xid +']填写的发放数量不能小于0';
    }
    // 2.2、校验发货数量是否小于等于未发放数量
    var total_released_qty = parseInt(linesData[i].unreleased_qty.toString()) + (scpStrIsNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty);
    if (total_released_qty > linesData[i].qty) {
      throw '发货通知明细：['+ linesData[i].shipping_advice_line_xid +']，填写的发放数量不能大于未发放数量';
    }else {
      // 更新已发放数量
      var last_unreleased_qty = linesData[i].qty - total_released_qty;
      var update = $.queryService.createUpdate("shipping_advice_line").eq("shipping_advice_line_gid",linesData[i].shipping_advice_line_gid).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty);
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

        //   // 23-02-16 gaoyang 增加发放数量同托盘数和每托片数校验
        //   // 有每托片数和托盘数则判断
        //   var remainder = parseInt(linesData[i].unreleased_qty.toString()) % parseInt(linesData[i].qty_per_pallet.toString());  //余数
        //   var multiple = Math.floor(parseInt(linesData[i].unreleased_qty.toString())/parseInt(linesData[i].qty_per_pallet.toString())) //倍数-向下取整
        //   if (remainder == 0) {
        //     // 正好整除每托片数-判断倍数是否小于等于未发放托数
        //     if (multiple > linesData[i].unreleased_pallets) {
        //       throw '根据发放数量匹配到的发放托数，与未发放托数不匹配，请联系管理员处理'
        //     }else {
        //       update.set("unreleased_pallets",linesData[i].unreleased_pallets-multiple).set("released_pallets",linesData[i].released_pallets+multiple);
        //       linesData[i].unreleased_pallets = multiple;
        //       linesData[i].single_left_piece = 0;
        //     }
        //   }else {
        //     // 不整除
        //     if (remainder != linesData[i].single_left_piece) {
        //       // 余数不等于单托剩余片数，则报错
        //       throw '根据发放数量匹配到的发放托数，与未发放托数且单托剩余片数不匹配，请联系管理员处理'
        //     }else {
        //       // 余数等于单托剩余片数
        //       if (!scpStrIsNullOrEmpty(linesData[i].single_left_piece_re)) {
        //         // 单托剩余片数是否已被发放
        //         throw '根据发放数量匹配到的发放托数，与未发放托数不匹配，请联系管理员处理'
        //       }else {
        //           update.set("unreleased_pallets",linesData[i].unreleased_pallets-multiple-1).set("released_pallets",linesData[i].released_pallets+multiple+1).set("single_left_piece_re",linesData[i].single_left_piece);
        //           linesData[i].unreleased_pallets = multiple+1;
        //       }
        //     }
        //   }
      }
      update.update();
    }
    // 2.3、校验勾选的数据是否来自于同一个发货计划
    if (i > 0) {
      // logmsg("======linesData[0].delivery_plan_gid======" + linesData[0].delivery_plan_gid);
      // logmsg("======linesData[i].delivery_plan_gid======" + linesData[i].delivery_plan_gid);
      // logmsg("======ssss======" + (linesData[0].delivery_plan_gid.toString() == linesData[i].delivery_plan_gid.toString()));
      // if (linesData[0].delivery_plan_gid != linesData[i].delivery_plan_gid) {
      //   throw '不能勾选来自不同发货计划的发货通知明细'
      // }
      if (linesData[0].inco_term_gid != linesData[i].inco_term_gid) {
        throw '不能勾选来自不同贸易条款的发货通知明细'
      }
      /*if (linesData[0].ac_set != linesData[i].ac_set) {
        throw '不能勾选来自不同账套的发货通知明细'
      }*/
      if (rows[0].order_type == '海外料件' || rows[0].order_type == '海外组件') {
        if (linesData[0].destination_port != linesData[i].destination_port) {
          throw '不能勾选来自不同目的港的发货通知明细'
        }
      }
    }
  }
  if (exw_code.size() == linesData.size()) {
    // 勾选的明细全部是exw，则不发放
    throw '勾选的明细中没有除EXW条款外的数据，EXW条款不可发放'
  }
  // 3、构造基础订单头
  var order_base_xid = createOrderBase($,rows[0],linesData[0]);
  // 4、构造基础订单明细
  var total_map = common.createOrderBaseLine($,linesData,order_base_xid,rows[0].order_type,rows[0].customer);
  // 5、更新基础订单头的总功率和总片数
  var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
  $.queryService.createUpdate("order_base").eq("order_base_xid",order_base_xid).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
  // 6、更新发货通知未发放数量及状态
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var select_sd_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_shipping_advice_line where scp_deleted!='Y' and shipping_advice_gid = '"+ row.shipping_advice_gid +"'";
    logmsg("======select_sd_sql======" + select_sd_sql);
    var select_sd_list = $.queryService.jdbcTemplate.queryForList(select_sd_sql);
    logmsg("======select_sd_list======" + select_sd_list);
    if (select_sd_list.size() <= 0) {
      throw '出错，请联系管理员处理'
    }else {
      // logmsg("======select_sd_list[0].released_sum======" + select_sd_list[0].released_sum);
      // logmsg("======select_sd_list[0].qty_sum======" + select_sd_list[0].qty_sum);
      // logmsg("======ssss======" + (select_sd_list[0].released_sum.toString() == select_sd_list[0].qty_sum.toString()));
      if (select_sd_list[0].released_sum.toString() == select_sd_list[0].qty_sum.toString()) {
        //全部发放
        $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",row.shipping_advice_gid).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").set("is_scp_update","0").update();
      }else if (select_sd_list[0].unreleased_sum.toString() == select_sd_list[0].qty_sum.toString()) {
        //未发放
        $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",row.shipping_advice_gid).set("released_qty",0).set("unreleased_qty",select_sd_list[0].unreleased_sum).set("status","new").set("is_scp_update","0").update();
      }else {
        //部分发放
        $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",row.shipping_advice_gid).set("released_qty",select_sd_list[0].released_sum).set("unreleased_qty",select_sd_list[0].unreleased_sum).set("status","partial_released").set("is_scp_update","0").update();
      }
    }
  }
  // 7、返回信息
  response.code = "none";
  response.message = "发放成功";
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

//生成基础订单
function createOrderBase($,head,line) {
  var order_base_xid = $.businessNumberService.generateByCode("order_base_xid");
  var order_base_gid = "TRINA." + order_base_xid;

  var order_base_map = common.hashMap();

  order_base_map.put("order_base_gid",order_base_gid); //基础订单GID
  order_base_map.put("order_base_xid",order_base_xid); //基础订单XID
  order_base_map.put("delivery_plan_gid",head.delivery_plan_gid); //发运计划GID
  order_base_map.put("shipping_advice_gid",head.shipping_advice_gid); //发货通知GID
  order_base_map.put("shipping_advice_type",head.shipping_advice_type); //发货通知类型

  order_base_map.put("order_type",head.order_type);  //订单类型
  order_base_map.put("rr_quarter",head.rr_quarter);  //销售确认季度
  order_base_map.put("channel",head.channel);  //销售类型
  order_base_map.put("create_date",head.create_date);  //创建日期
  order_base_map.put("region",head.region); //Region
  order_base_map.put("sales_area",head.sales_area); //销售区域
  order_base_map.put("customer",head.customer); //Customer 项目/客户
  order_base_map.put("customer_gid",head.customer_gid); //Customer 项目/客户
  order_base_map.put("pi_number",head.pi_number);  //GPI NO.
  order_base_map.put("opi_number",head.pi_number);  //OPI NO.
  order_base_map.put("inco_term_gid",line.inco_term_gid);  //贸易条款
  order_base_map.put("customer_inco_term_gid",line.customer_inco_term_gid);  //客户贸易条款
  order_base_map.put("plan_arrange_date",head.plan_arrange_date); //计划放货日期
  order_base_map.put("saler",head.saler);  //销售
  order_base_map.put("salesman_responsible_area",head.salesman_responsible_area);  //销售负责区域
  // order_base_map.put("total_mw",head.total_mw);  //兆瓦MW(总功率)--明细汇总power
  // order_base_map.put("qty",head.qty);  //Qty(PCS)--明细汇总qty
  order_base_map.put("released_qty",0);  //已发放数量--0
  // order_base_map.put("unreleased_qty",head.qty);  //未发放数量--明细汇总qty
  order_base_map.put("clearing_company",line.ac_set);  //账套
  order_base_map.put("terminal_customer",head.terminal_customer);  //最终客户
  order_base_map.put("arrange_date",head.arrange_date); //放货日期
  order_base_map.put("transport_mode",head.transport_mode); //运输方式
  if (line.inco_term_gid != 'FCA') {
    order_base_map.put("port_of_dis_location_gid",line.destination_port_gid);  //到货港-目的港
  }

  // 23-04-06 gaoyang 国内组件业务始发地使用明细始发地的城市
  if (head.order_type.indexOf('国内组件') >= 0) {
    // 始发地
    var source_sql = "select location_gid from location where location_xid = (select replace(city,'市','') from location where location_gid = '"+ line.reservoir_area_gid +"')";
    var source_list = $.queryService.jdbcTemplate.queryForList(source_sql);
    logmsg("=============source_sql=============" + source_sql);
    logmsg("=============source_list=============" + source_list);
    if (source_list.size() > 0) {
      order_base_map.put("source_location_gid",source_list[0].location_gid);  //库区城市-始发地
    }else {
      order_base_map.put("source_location_gid",line.reservoir_area_gid);  //库区-始发地
    }
  }else {
    order_base_map.put("source_location_gid",line.reservoir_area_gid);  //库区-始发地
  }
  order_base_map.put("dest_location_gid",line.dest_location_gid);  //目的地
  order_base_map.put("port_of_load_location_gid",line.port_of_load_location_gid);  //始发港-起运港
  //order_base_map.put("equipment_group_gid","TRINA."+line.max_model);  //车型-最大车型
  order_base_map.put("max_model",line.max_model);  //车型-最大车型
  order_base_map.put("log_work_group",head.log_work_group);  //物流工作组
  //以下为其他字段，后期可以删除
  // order_base_map.put("module_type",line.type);  //货物类型
  // order_base_map.put("total_qty",head.total_qty);  //Qty(PCS)
  // order_base_map.put("inbound_pi",head.inbound_pi); //入区PI
  // order_base_map.put("material_category",head.material_category);  //物料大类
  // order_base_map.put("power",head.power);  //功率
  // order_base_map.put("port",head.port); //项目地
  // order_base_map.put("delivery_required_date",head.delivery_required_date); //要求交货期
  // order_base_map.put("deliver_date",head.deliver_date); //发运时间
  //
  // order_base_map.put("consignee_name",head.consignee_name); //签收人(收货人)
  // order_base_map.put("contact",head.contact);  //联系方式
  // order_base_map.put("max_model",head.max_model);  //最大车型
  // order_base_map.put("sign_requirements",head.sign_requirements);  //签收单要求
  // order_base_map.put("is_mixed",head.is_mixed); //能否混装
  // order_base_map.put("is_picture",head.is_picture); //是否需要装箱图片
  // order_base_map.put("ctr",head.ctr);  //CTR(预估集装箱箱量)
  // order_base_map.put("pallets",head.pallets);  //托盘数
  // order_base_map.put("remark",head.remark); //备注
  // order_base_map.put("so_no",head.so_no); //so号

  // // 2023-01-16 gaoyang 增加账套和BU的关联关系是否正确
  // bu_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("sou1",line.ac_set).findAll();
  // if (scpStrIsNullOrEmpty(line.bu)) {
  //   if (bu_list.size() > 0) {
  //     line.bu = bu_list[0].des;
  //   }
  // }else {
  //   if (line.bu != bu_list[0].des) {
  //     $.queryService.createUpdate("shippping_advice_line").eq("shipping_advice_line_gid",line.shipping_advice_line_gid).set("bu",bu_list[0].des);
  //   }
  // }
  order_base_map.put("bu",line.bu);  //bu

  $.queryService.insert("order_base",order_base_map);

  return order_base_xid;
}

//生成基础订单明细
common.createOrderBaseLine = function($,linesData,order_base_xid,order_type,customer,shipping_advice_line_length,is_inner) {
  var map = common.hashMap(); //记录汇总信息
  var type_check_map = common.hashMap();  //产品类型
  var acset_check_map = common.hashMap();  //库区基础数据
  var acset_list=$.queryService.select("erp_id").findAll("code")//库区基础数据
  if(acset_list.length){
    acset_list.forEach(function (ac) {
      acset_check_map.put(ac.code,"1")
    })
  }
  //var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",line.ac_set).findAll();

  var total_power_count = 0;
  var total_qty_count = 0;
  //定义总重量总体积和存放基础订单明细的产品list
  var type_list=common.arrayList()
  var total_free_qty_count = 0;  //总免费片数
  // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
  var is_oversea = false;
  var exw_code = common.arrayList();  //用于记录exw的的发货通知明细行号；
  if (order_type == '海外料件' || order_type == '海外组件') {
    is_oversea = true;
  }
  var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
  var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
  for (var i = 0; i < linesData.length; i++) {
    // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
    if (is_oversea && (linesData[i].inco_term_gid == 'EXW' || linesData[i].inco_term_gid == 'exw')) {
      exw_code.add(linesData[i].shipping_advice_line_xid);
      break;
    }
    total_power_count = total_power_count + linesData[i].power*linesData[i].unreleased_qty; //累加功率？累加总功率
    total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量

    //校验贸易条款、结算公司
    if (i > 0) {
      if (linesData[i].inco_term_gid != linesData[0].inco_term_gid) {
        throw '不能勾选贸易条款不同的发货通知明细'
      }
      // 23-02-09 gaoyang 账套调整至明细，可不同--去除校验
      // if (linesData[i].ac_set != linesData[0].ac_set) {
      //   throw '不能勾选账套不同的发货通知明细'
      // }
    }
    if(common.isNullOrEmpty(shipping_advice_line_length)){
      var order_base_line_xid = order_base_xid + '-' + common.PrefixInteger((i+1),5);
    }else{
      var order_base_line_xid = order_base_xid + '-' + $.businessNumberService.generateByCode("order_base_line_id");
    }
    logmsg("===========传进来的长度为"+shipping_advice_line_length)
    logmsg("===========生成的order_base_line_xid为"+order_base_line_xid)
    var order_base_line_gid = "TRINA." + order_base_line_xid;

    var order_base_line_map = common.hashMap();
    order_base_line_map.put("order_base_line_gid",order_base_line_gid); //基础订单明细GID
    order_base_line_map.put("order_base_line_xid",order_base_line_xid); //基础订单明细XID
    order_base_line_map.put("order_base_gid","TRINA." + order_base_xid); //基础订单GID
    order_base_line_map.put("delivery_plan_gid",linesData[i].delivery_plan_gid); //发运计划GID
    order_base_line_map.put("shipping_advice_gid",linesData[i].shipping_advice_gid); //发货通知GID
    order_base_line_map.put("shipping_advice_line_gid",linesData[i].shipping_advice_line_gid); //发货通知明细gid
    order_base_line_map.put("shipping_advice_type",linesData[i].shipping_advice_type); //发货通知类型

    order_base_line_map.put("ori_receiving_warehouse",linesData[i].ori_receiving_warehouse) //原始收货仓库
    order_base_line_map.put("out_so",linesData[i].out_so) //外部so
    order_base_line_map.put("out_so_line_no",linesData[i].out_so_line_no) //外部so行号
    order_base_line_map.put("so",linesData[i].so) //内部so
    order_base_line_map.put("so_line_no",linesData[i].so_line_no) //SO行号
    order_base_line_map.put("sales_path",linesData[i].sales_path) //销售路径/交易路径
    order_base_line_map.put("destination_port",linesData[i].destination_port) //目的港
    order_base_line_map.put("inco_term_gid",linesData[i].inco_term_gid) //贸易条款
    order_base_line_map.put("customer_inco_term_gid",linesData[i].customer_inco_term_gid) //客户贸易条款
    order_base_line_map.put("acid",linesData[i].acid) //埃及海关要求
    order_base_line_map.put("fob",linesData[i].fob) //FOB代理
    order_base_line_map.put("required_delivery_date",linesData[i].required_delivery_date) //要求交货日期
    order_base_line_map.put("sign",linesData[i].sign) //签收人
    order_base_line_map.put("tel",linesData[i].tel) //联系方式
    order_base_line_map.put("max_model",linesData[i].max_model) //最大车型
    order_base_line_map.put("arrival_quantity",linesData[i].arrival_quantity) //每天到货量
    order_base_line_map.put("is_mixed",linesData[i].is_mixed) //能否混装
    order_base_line_map.put("reservoir_area",linesData[i].reservoir_area) //库区
    order_base_line_map.put("reservoir_area_gid",linesData[i].reservoir_area_gid) //库区gid
    order_base_line_map.put("terminal_customer",linesData[i].terminal_customer);  //最终客户
    order_base_line_map.put("new_ac_set",linesData[i].ac_set) //账套
    order_base_line_map.put("supplier",linesData[i].supplier) //供应商
    order_base_line_map.put("sizes",linesData[i].sizes);  //尺寸
    order_base_line_map.put("weight",linesData[i].weight) //重量
    //order_base_line_map.put("ac_set",linesData[i].ac_set) //结算公司
    if (order_type == '海外料件' || order_type == '海外组件') {
      order_base_line_map.put("ac_set",linesData[i].ac_set)
      order_base_line_map.put("bu",linesData[i].bu)
    }else{
      var index=common.isNullOrEmpty(linesData[i].gpi_no)?-1:linesData[i].gpi_no.indexOf("-")
      if (index>0){
        var ac_set=linesData[i].gpi_no.substring(0,index)
        if (!common.isNullOrEmpty(acset_check_map.get(ac_set))){
          order_base_line_map.put("ac_set",ac_set) //结算公司
          order_base_line_map.put("bu",null)
          var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
          if (bu_check_list.length){
            order_base_line_map.put("bu",bu_check_list[0].sou1) //BU
          }
        }else{
          order_base_line_map.put("ac_set",null) //结算公司
          order_base_line_map.put("bu",null) //bu
        }
      }else{
        order_base_line_map.put("ac_set",null) //结算公司
        order_base_line_map.put("bu",null) //bu
      }
    }
    //order_base_line_map.put("bu",linesData[i].bu) //BU
    order_base_line_map.put("bonded_status",linesData[i].bonded_status)  //保税状态
    order_base_line_map.put("gpi_no",linesData[i].gpi_no)  //GPI No.
    order_base_line_map.put("lot_no",linesData[i].lot_no) //Lot No.
    order_base_line_map.put("actual_source_location",linesData[i].actual_source_location) //实际发货区域
    order_base_line_map.put("busbar",linesData[i].busbar) //Busbar
    order_base_line_map.put("color",linesData[i].color)  //Color
    order_base_line_map.put("current_grading",linesData[i].current_grading) //电流分档
    order_base_line_map.put("terminal",linesData[i].terminal) //端子
    order_base_line_map.put("pcs_source",linesData[i].pcs_source) //片源
    order_base_line_map.put("remark",linesData[i].remark) //备注
    order_base_line_map.put("inbound_pi",linesData[i].inbound_pi) //入区PI
    order_base_line_map.put("destination",linesData[i].destination)  //收货详细地址
    order_base_line_map.put("package",linesData[i].package) //大小包装
    order_base_line_map.put("ctr",linesData[i].ctr) //CTR
    order_base_line_map.put("type",linesData[i].type) //产品-产品族
    type_list.add(linesData[i].type)
    if (!type_check_map.get(linesData[i].type)) {
      var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",linesData[i].type).findAll("item__attribute1")
      if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
        type_check_map.put(linesData[i].type,"组件")
        order_base_line_map.put("item_type","组件") //产品-产品类型
      }else{
        type_check_map.put(linesData[i].type,"料件")
        order_base_line_map.put("item_type","料件") //产品-产品类型
      }
    }else {
      order_base_line_map.put("item_type",type_check_map.get(linesData[i].type)) //产品-产品类型
    }
    order_base_line_map.put("receiving_province",linesData[i].receiving_province) //收货省份
    order_base_line_map.put("receiving_city",linesData[i].receiving_city) //收货城市
    order_base_line_map.put("power",linesData[i].power)  //功率
    order_base_line_map.put("qty",linesData[i].unreleased_qty)  //Qty
    order_base_line_map.put("released_qty",0)  //Qty
    order_base_line_map.put("unreleased_qty",linesData[i].unreleased_qty)  //Qty

    //23-04-10 gaoyang 免费片数数据调整
    if (!is_inner) {
      var check_is_free_qty_sql = "select count(1) as countt from tri_order_base_line where is_free_qty = 1 and shipping_advice_line_gid = '"+ linesData[i].shipping_advice_line_gid +"'";
      logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
      var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
      if (check_is_free_qty_list[0].countt <= 0) {
        if (((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) && !_isNullOrEmpty(linesData[i].free_qty) && linesData[i].free_qty > 0) {
          total_free_qty_count = total_free_qty_count + parseInt(linesData[i].free_qty);
          order_base_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
          order_base_line_map.put("is_free_qty",'1')  //is_free_qty
        }else {
          order_base_line_map.put("free_qty",0)  //free_qty
          order_base_line_map.put("is_free_qty",'0')  //is_free_qty
        }
      }
    }else {
      total_free_qty_count = total_free_qty_count + parseInt(linesData[i].free_qty);
      order_base_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
      order_base_line_map.put("is_free_qty",'1')  //is_free_qty
    }

    order_base_line_map.put("qty_per_pallet",linesData[i].qty_per_pallet)  //每托片数(单托数量)
    order_base_line_map.put("pallets",linesData[i].unreleased_pallets)  //托盘数-发放托盘数
    order_base_line_map.put("unreleased_pallets",linesData[i].unreleased_pallets)  //未发放托盘数-发放托盘数
    order_base_line_map.put("released_pallets",0)  //已发放托盘数-0
    order_base_line_map.put("single_left_piece",linesData[i].single_left_piece)  //单托剩余片数-单托剩余片数

    // 23-02-09 gaoyang 明细增加始发地、目的地、始发港(发放后手动填写)、目的港
    order_base_line_map.put("port_of_dis_location_gid",linesData[i].destination_port_gid)  //目的港gid--港口
    order_base_line_map.put("source_location_gid",linesData[i].reservoir_area_gid)  //始发地gid--库区
    // 库区gid是否存在，存在则记录地点信息，并发放至基础订单
    if (!_isNullOrEmpty(linesData[i].reservoir_area_gid)) {
      if (_isNullOrEmpty(location_map[linesData[i].reservoir_area_gid])) {
        var location_check_list = $.queryService.select("location").eq("location_gid",linesData[i].reservoir_area_gid).eq("is_active","Y").findAll();
        if (location_check_list.size() > 0) {
          location_map[linesData[i].reservoir_area_gid] = location_check_list[0];
        }
      }
      if(!common.isNullOrEmpty(location_map[linesData[i].reservoir_area_gid])){
        order_base_line_map.put("source_contacts",location_map[linesData[i].reservoir_area_gid].attribute2);  //发货联系人
        order_base_line_map.put("source_tel",location_map[linesData[i].reservoir_area_gid].attribute3);  //发货联系方式
        order_base_line_map.put("source_province",location_map[linesData[i].reservoir_area_gid].province);  //发货省份
        order_base_line_map.put("source_city",location_map[linesData[i].reservoir_area_gid].city);  //发货城市
        order_base_line_map.put("source_destination",location_map[linesData[i].reservoir_area_gid].description);  //发货详细地址
      }
    }
    // 如果目的地不存在，则匹配
    if (_isNullOrEmpty(linesData[i].dest_location_gid)) {
      /*if (!_isNullOrEmpty(linesData[i].receiving_province)) {
        if (linesData[i].receiving_province.length >= 6) {
          throw '收货省份过长'
        }
      }*/
      var line_dest_location_gid = common.get_dest_location_gid($,linesData[i].sign,linesData[i].tel,linesData[i].destination,customer,linesData[i].receiving_province,linesData[i].receiving_city);
      logmsg("========line_dest_location_gid=======" + line_dest_location_gid);
      order_base_line_map.put("dest_location_gid",line_dest_location_gid)  //目的地gid--目的地
      linesData[i].dest_location_gid = line_dest_location_gid;
      updateSdlList.add(linesData[i]);
    }else {
      order_base_line_map.put("dest_location_gid",linesData[i].dest_location_gid)  //目的地gid--目的地
    }
    logmsg("========linesData[i].dest_location_gid======" + linesData[i].dest_location_gid);
    if (!_isNullOrEmpty(linesData[i].dest_location_gid)) {
      if (_isNullOrEmpty(location_map[linesData[i].dest_location_gid])) {
        var location_check_list = $.queryService.select("location").eq("location_gid",linesData[i].dest_location_gid).findAll();
        logmsg("========location_check_list=======" + location_check_list);
        if (location_check_list.size() > 0) {
          location_map[linesData[i].dest_location_gid] = location_check_list[0];
          // 若目的地失效，则更改为有效
          if (location_check_list[0].is_active != 'Y') {
            throw '运输地点:['+ location_check_list[0].location_xid +']，已失效，请处理后再发放'
            // $.queryService.createUpdate("location").eq("location_gid",location_check_list[0].location_gid).set("is_active","Y").update();
          }
        }else {
          throw '运输地点:['+ linesData[i].dest_location_gid +']，已被删除，请处理后再发放'
        }
      }
      order_base_line_map.put("dest_contacts",location_map[linesData[i].dest_location_gid].attribute2);  //收货联系人
      order_base_line_map.put("dest_tel",location_map[linesData[i].dest_location_gid].attribute3);  //收货联系方式
      order_base_line_map.put("receiving_province",location_map[linesData[i].dest_location_gid].province);  //收货省份
      order_base_line_map.put("receiving_city",location_map[linesData[i].dest_location_gid].city);  //收货城市
      order_base_line_map.put("destination",location_map[linesData[i].dest_location_gid].description);  //收货详细地址
    }

    order_base_line_map.put("total_w",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)

    //以下为其他字段，后期可以删除
    // order_base_line_map.put("arrange_wk",linesData[i].arrange_wk) //Arrange WK
    // order_base_line_map.put("arrange_date",linesData[i].arrange_date) //Arrange date
    // order_base_line_map.put("customer_pi_number",linesData[i].customer_pi_number)  //Customer PI No.
    // order_base_line_map.put("reporting_date",linesData[i].reporting_date) //报柜日期
    // order_base_line_map.put("pallet_date",linesData[i].pallet_date)  //托盘号日期
    // order_base_line_map.put("status",linesData[i].status) //Status
    // order_base_line_map.put("region",linesData[i].region) //Region
    // order_base_line_map.put("grade",linesData[i].grade)  //Grade
    // order_base_line_map.put("lot_status",linesData[i].lot_status) //结柜状态
    // order_base_line_map.put("quality_testing_status",linesData[i].quality_testing_status) //质检状态
    // order_base_line_map.put("module_type",linesData[i].module_type)  //货物类型
    // order_base_line_map.put("origin_customer",linesData[i].origin_customer)  //原始拼柜客户
    // order_base_line_map.put("ps_customer",linesData[i].ps_customer)  //排产Customer
    // order_base_line_map.put("delivery_customer",linesData[i].delivery_customer)  //发货Customer
    // order_base_line_map.put("part_no",linesData[i].part_no)  //part_no
    // order_base_line_map.put("eta",linesData[i].eta) //预计到达时间(ETA)
    // order_base_line_map.put("description",linesData[i].description) //描述
    // order_base_line_map.put("sos",linesData[i].sos) //SOS
    logmsg("===========插入之前的line_map为"+order_base_line_map)
    $.queryService.insert("order_base_line",order_base_line_map);
    logmsg("===========插入之后的line_map方法为"+order_base_line_map)
  }
  // 批量更新发货通知明细始发地gid
  if (updateSdlList.size() > 0) {
    $.queryService.batchUpdate("shipping_advice_line", updateSdlList,"dest_location_gid")
  }
  //根据基础订单明细的产品获取总重量和总体积
  var weight_volume_map=common.get_total_weight_and_volume($,type_list)
  map.put("total_power_count",total_power_count);
  map.put("total_qty_count",total_qty_count);
  map.put("total_free_qty_count",total_free_qty_count);
  map.put("exw_code",exw_code);
  map.put("total_weight",weight_volume_map.total_weight);
  map.put("total_volume",weight_volume_map.total_volume);
  return map;
}

//左补0方法
common.PrefixInteger = function(num, length) {
  return (Array(length).join('0') + num).slice(-length);
}

//基础订单-按数量发放-国际
actions.obSeaReleaseToOrByQty = function($,namespace, request, response) {
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obSeaReleaseToOrByQty-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByQty-linesData.length=====" + linesData.length);
  logmsg("=====obSeaReleaseToOrByQty-linesData=====" + linesData);
  logmsg("=====obSeaReleaseToOrByQty-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var booking_no_str = '';
  var is_refnum = true;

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

  // 23-02-09 gaoyang 部分字段始发地目的地调整至明细中，修改校验规则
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
      throw "基础订单行号为"+linesData[i].order_base_line_xid+"的明细已有删除标识,不能发放"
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
        if (order_base_check_list[0].booking_no != order_base_check_list[i].booking_no) {
          throw '勾选的明细数据中所属基础订单的订舱号不一致，不能合并发放';
        }
        // if (order_base_check_list[0].transport_mode != order_base_check_list[i].transport_mode) {
        //   throw '勾选的明细数据中所属基础订单的运输方式不一致，不能合并发放';
        // }
        if (order_base_check_list[0].multimodal_transport != order_base_check_list[i].multimodal_transport) {
          throw '勾选的明细数据中所属基础订单的MODE(多式联运)不一致，不能合并发放';
        }
        if (order_base_check_list[0].port_of_load_location_gid != order_base_check_list[i].port_of_load_location_gid) {
          throw '勾选的明细数据中所属基础订单的始发港不一致，不能合并发放'
        }
        if (order_base_check_list[0].port_of_dis_location_gid != order_base_check_list[i].port_of_dis_location_gid) {
          throw '勾选的明细数据中所属基础订单的目的港不一致，不能合并发放'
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
      $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",linesData[i].order_base_line_gid).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty).update();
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
  var cost_center = obSeaReleaseToBatchCheck($,head,linesData,check_map)
  // 3.1、构造时间数据
  head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
  head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
  head.f_etd = createTimeStr(head.f_etd);
  head.f_eta = createTimeStr(head.f_eta);
  head.m_etd = createTimeStr(head.m_etd);
  head.m_eta = createTimeStr(head.m_eta);
  head.arrange_date = createTimeStr(head.arrange_date);
  head.early_pickup_date = createTimeStr(head.early_pickup_date);
  // 3.2、插表
  curvalue = common.getCurvalue($);
  // 230602 gaoyang 检查参考号-TRINA.RATE_ORDER是否已存在
  if (!_isNullOrEmpty(booking_no_str)) {//attribute12
    var check_refnum_sql = "select count(1) as countt from ORDER_RELEASE_REFNUM where ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.RATE_ORDER' and order_release_gid in (select order_release_gid from order_release where attribute12 = '"+ booking_no_str +"')";
    logmsg("=============check_refnum_sql===========" + check_refnum_sql);
    var check_refnum_list = $.queryService.jdbcTemplate.queryForList(check_refnum_sql);
    logmsg("=============check_refnum_list===========" + check_refnum_list);
    if (!_isNullOrEmpty(check_refnum_list[0].countt) && check_refnum_list[0].countt > 0) {
      is_refnum = false;
    }
  }//else {
  //   if (!_isNullOrEmpty(head.opi_number)) {//attribute2
  //
  //   }
  // }
  var order_release_xid = createSeaOrderRelease($,head,cost_center,linesData[0],booking_no_str,curvalue,true);
  common.setCurvalue($,curvalue);
  // 4、插入or物料中间表，用于FOB陆运和海外料件第二段费用查询成本中心
  if (head.order_release_type == '海外料件' || (head.transport_mode == '1' && head.inco_term_gid == 'FOB')) {
    createSeaOrPackagedItem($,head.module_type,order_release_xid);
  }
  // 5、插入OR状态和OR参考号
  createSeaOrStatausAndRefnum($,head,'TRINA.'+order_release_xid,is_refnum);
  // 6、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
  createSeaOrderReleaseLineAndPiRefnum($,linesData,order_release_xid);
  // 8、update 汇总行至OR重量体积,件数等
  var pallets_count = 0;
  var qty_count = 0;
  var power_count = 0;
  var free_qty_count = 0;
  for (var i = 0; i < linesData.length; i++) {
    pallets_count = pallets_count + (_isNullOrEmpty(linesData[i].unreleased_pallets) ? 0 : linesData[i].unreleased_pallets);
    qty_count = qty_count + (_isNullOrEmpty(linesData[i].unreleased_qty) ? 0 : linesData[i].unreleased_qty);
    power_count = (_isNullOrEmpty(linesData[i].unreleased_qty) ? 0 : linesData[i].unreleased_qty) * (_isNullOrEmpty(linesData[i].power) ? 0 : linesData[i].power);

    if (linesData[i].is_free_qty) {
      // if ((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) {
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

// 构造时间字符串
function createTimeStr(time){
  return scpStrIsNullOrEmpty(time) ? null :  time.toString().replace('T',' ').split('+')[0].split('.')[0];
}

// 创建运输订单头-国际
function createSeaOrderRelease($,head,cost_center,line,booking_no_str,curvalue,is_sql) {
  // 1、国际订单-校验：海外料件-非空运, 非陆运fob业务, dest_location在tri_basemodel中需要有维护内部结算公司信息
  if (head.order_release_type == '海外料件' && head.transport_mode != '3' && (head.transport_mode != '1' || head.inco_term_gid != 'FOB')) {
    var check_sql1 = "SELECT COUNT(*) as countt FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' AND T.SOU1 = glog_util.remove_domain('"+ head.dest_location_gid +"')";
    var check_list1 = $.jdbcTemplate.queryForList(check_sql1);
    if (check_list1.size() > 0 && check_list1[0].countt != 1) {
      throw 'DEST_LOCATION: '+ head.dest_location_gid +' not exists internal clearing company info';
    }
  }
  // 2、成本中心有值则用excel导入， 无值则查询 EFLOW DBLINK视图获取成本中心
  if (scpStrIsNullOrEmpty(head.cost_center)) {
    head.cost_center = cost_center;
  }
  // 3、20210722 增加判断,如果FOB陆运业务,则将承运商id写入sell_servprov_gid字段
  //if (head.transport_mode == '1' && head.inco_term_gid == 'FOB') {
  //由FOB陆运业务调整为FOB全部业务
  if (head.inco_term_gid == 'FOB') {
    head.sell_servprov_gid =  head.servprov_gid;
  }
  // 4、翻译报价形式
  // SELECT case when '{$:order_release.quote_type}' = '招标' then '1' when '{$:order_release.quote_type}' = '询价' then '2' when '{$:order_release.quote_type}' = '约价' then '3' when '{$:order_release.quote_type}' = '指代' and upper('{$:order_release.inco_term_name}') = 'EXW' then '5' else '4' end FROM DUAL where '{$:order_release.quote_type}' in ('招标', '询价', '约价', '大表格','指代')
  // if (head.quotation_form == '招标' || head.quotation_form == '询价' || head.quotation_form == '约价' || head.quotation_form == '大表格' || head.quotation_form == '指代') {
  //   if (head.quotation_form == '招标') {
  //     head.quotation_form_value = '1';
  //   }else if (head.quotation_form == '询价') {
  //     head.quotation_form_value = '2';
  //   }else if (head.quotation_form == '约价') {
  //     head.quotation_form_value = '3';
  //   }else if (head.quotation_form == '指代' && (head.inco_term_name == 'EXW' || head.inco_term_name == 'exw')) {
  //     head.quotation_form_value = '5';
  //   }else{
  //     head.quotation_form_value = '4';
  //   }
  // }else {
  //   head.quotation_form_value = '';
  // }
  // 5、插入订单头
  // var order_release_xid = $.businessNumberService.generateByCode("order_release_xid");
  // var order_release_gid = "TRINA." + order_release_xid;
  if (scpStrIsNullOrEmpty(curvalue)) {
    curvalue = common.getCurvalue($);
    // common.setCurvalue($,curvalue)
  }
  var order_release_xid = common.getYyMmDd($) + common.PrefixInteger(curvalue,5);
  logmsg("========order_release_xid=======" + order_release_xid);
  var order_release_gid = "TRINA." + order_release_xid;
  // var servprov_gid=(head.inco_term_gid == 'FOB'?head.servprov_gid:null)
  var servprov_gid=head.servprov_gid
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
      +" SELL_SERVPROV_GID,"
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
      +" ATTRIBUTE_DATE2,"
      +" ATTRIBUTE_DATE3,"
      +" ATTRIBUTE_DATE4,"
      +" ATTRIBUTE_DATE5,"
      +" INSPECTION_NUMBER,"
      +" LOC_NUMBER,"
      +" LOC_ADVISING_NUMBER,"
      +" LOC_CONFIRMING_NUMBER,"
      +" TIME_WINDOW_EMPHASIS_GID,"
      +" bu,"
      +" business_type,"
      +" is_miscellaneous_transport," //是否杂项
      +" log_work_group," //物流工作组
      +" rr_quarter," //销售确认季度
      +" multimodal_transport,"
      +" servprov_gid)" //承运商
      +" VALUES"
      +"('"+ order_release_gid +"',"
      +" '"+ order_release_xid +"',"
      +" '"+ head.order_base_gid +"',"
      +" 'TRINA.' || '"+ head.order_type +"',"
      +" 'N',"
  insert_sql = insert_sql + splicingNullStrToSql(line.source_location_gid) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(line.dest_location_gid) + ",";
  if (is_sql) {
    insert_sql = insert_sql +" TO_DATE("+ splicingNullStrToSql(head.early_pickup_date) +", 'YYYY/MM/DD HH24:MI:SS'),"
        +" NVL2("+ splicingNullStrToSql(head.estimated_delivery_time) +", TO_DATE("+ splicingNullStrToSql(head.estimated_delivery_time) +", 'YYYY/MM/DD HH24:MI:SS') , TO_DATE("+ splicingNullStrToSql(head.m_eta) +", 'YYYY/MM/DD HH24:MI:SS')),"
  }else {
    insert_sql = insert_sql +" TO_DATE("+ splicingNullStrToSql(head.early_pickup_date) +", 'YYYY/MM/DD HH24:MI:SS') + (SELECT TO_NUMBER(VPD.GMT_SYSDATE - SYSDATE) FROM DUAL),"
        +" NVL2("+ splicingNullStrToSql(head.estimated_delivery_time) +", TO_DATE("+ splicingNullStrToSql(head.estimated_delivery_time) +", 'YYYY/MM/DD HH24:MI:SS') + (SELECT TO_NUMBER(VPD.GMT_SYSDATE - SYSDATE) FROM DUAL), TO_DATE("+ splicingNullStrToSql(head.m_eta) +", 'YYYY/MM/DD HH24:MI:SS') + (SELECT TO_NUMBER(VPD.GMT_SYSDATE - SYSDATE) FROM DUAL)),"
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
  if (_isNullOrEmpty(head.equipment_group_gid)) {
    throw '车型必填'
  }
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
  insert_sql = insert_sql + splicingNullStrToSql(head.sell_servprov_gid) + ",";
  insert_sql = insert_sql + " 'N',"
      +" 'N',"
      +" 'N',"
      +" '6.0',"
      +" '1',"
      +" 'N',"
      +" 'N',"
  insert_sql = insert_sql + splicingNullStrToSql(line.remark) + ","; //订单备注
  insert_sql = insert_sql + splicingNullStrToSql(head.opi_number) + ","; //PI号-暂时放GPI，应该为明细的customer pi
  insert_sql = insert_sql + splicingNullStrToSql(line.ac_set) + ","; //结算公司
  insert_sql = insert_sql + (head.cost_center == '0' ? " '0'" :splicingNullStrToSql(head.cost_center)) + ","; //成本中心
  insert_sql = insert_sql + splicingNullStrToSql(head.eflow) + ","; //eFLOW号
  insert_sql = insert_sql + splicingNullStrToSql((_isNullOrEmpty(head.customer) ? null : head.customer.toString().replace("'","''"))) + ","; //客户
  insert_sql = insert_sql + splicingNullStrToSql(head.pi_number) + ","; //GPI
  insert_sql = insert_sql + splicingNullStrToSql(head.po_no) + ","; //PO
  insert_sql = insert_sql + splicingNullStrToSql(head.so_no) + ","; //SO
  if (head.sales_area == null) {
    insert_sql = insert_sql + " null,"; //销售区域
  }else {
    insert_sql = insert_sql + " upper('"+ head.sales_area +"'),"; //销售区域
  }
  // insert_sql = insert_sql + splicingNullStrToSql((common.isNullOrEmpty(head.consignee_name)?head.customer:head.consignee_name)) + ",";  //收货人
  insert_sql = insert_sql + splicingNullStrToSql((common.isNullOrEmpty(head.consignee_name)?(_isNullOrEmpty(head.customer)?null:head.customer.toString().replace("'","''")):head.consignee_name.toString().replace("'","''"))) + ",";  //收货人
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
  insert_sql = insert_sql +" TO_DATE("+ splicingNullStrToSql(head.f_etd) +", 'YYYY/MM/DD HH24:MI:SS'),"
      +" TO_DATE("+ splicingNullStrToSql(head.f_eta) +", 'YYYY/MM/DD HH24:MI:SS'),"
      +" TO_DATE("+ splicingNullStrToSql(head.m_etd) +", 'YYYY/MM/DD HH24:MI:SS'),"
      +" TO_DATE("+ splicingNullStrToSql(head.m_eta) +", 'YYYY/MM/DD HH24:MI:SS'),"
  insert_sql = insert_sql + splicingNullStrToSql(head.inspection_number) + ",";  //船公司
  insert_sql = insert_sql + splicingNullStrToSql(head.f_vsl_voy) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.m_pol) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.m_vsl_voy) + ",";
  insert_sql = insert_sql +" 'PAST',"
  insert_sql = insert_sql + splicingNullStrToSql(head.bu) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.business_type) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.is_miscellaneous_transport) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(head.log_work_group) + ",";  //物流工作组
  insert_sql = insert_sql + splicingNullStrToSql(head.rr_quarter) + ",";  //销售确认季度
  insert_sql = insert_sql + splicingNullStrToSql(head.multimodal_transport) + ",";
  insert_sql = insert_sql + splicingNullStrToSql(servprov_gid) + ")";

  logmsg("=====orr----insert_sql========" + insert_sql);
  $.jdbcTemplate.update(insert_sql);

  return order_release_xid;

}

// 插入or物料中间表-国际
function createSeaOrPackagedItem($,module_type,order_release_xid) {
  var sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ module_type +"')";
  logmsg("====createSeaOrPackagedItem===sql====" + sql);
  var list = $.jdbcTemplate.queryForList(sql);
  var packaged_item_gid = '';
  if (list.size() > 0) {
    packaged_item_gid = list[0].packaged_item_gid;
  }
  var insert_sql = "INSERT INTO TRI_OR_PACKAGED_ITEM("
      +" ORDER_RELEASE_GID,"
      +" ORDER_RELEASE_XID,"
      +" PACKAGED_ITEM_GID,"
      +" DOMAIN_NAME,"
      +" INSERT_USER,"
      +" INSERT_DATE"
      +" )VALUES("
      +" 'TRINA."+ order_release_xid +"',"
      +" '"+ order_release_xid +"',"
      +" '"+ packaged_item_gid +"',"
      +" 'TRINA',"
      +" '"+ $.userName +"',"
      +" SYSDATE - 1/3"
      +" )";
  logmsg("====createSeaOrPackagedItem===insert_sql====" + insert_sql);
  $.jdbcTemplate.update(insert_sql);
}

// 插入OR状态--is_refnum多车时仅一车计费？-国际
function createSeaOrStatausAndRefnum($,head,order_release_gid,is_refnum) {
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

  // SELECT COUNT(1)
  //   INTO V_BOOKING_CHECK
  //   FROM ORDER_RELEASE
  //   WHERE ATTRIBUTE12 = P_H_ATTRIBUTE12;
  // IF V_BOOKING_CHECK = 1 AND V_INDEX_OR = P_H_CAR_COUNT THEN
  if (is_refnum) {
    //多车时，仅一车插入计费参考号？
    var refnum_insert_sql = "INSERT INTO ORDER_RELEASE_REFNUM (ORDER_RELEASE_GID, ORDER_RELEASE_REFNUM_QUAL_GID, ORDER_RELEASE_REFNUM_VALUE, DOMAIN_NAME) VALUES('"+ order_release_gid +"', 'TRINA.RATE_ORDER', 'BILL', 'TRINA')";
    logmsg("=======refnum_insert_sql=======" + refnum_insert_sql);
    $.jdbcTemplate.update(refnum_insert_sql);
  }
  // END IF;

  /*    SELECT COUNT(*)
      INTO V_PI_NO_EXIST
      FROM ORDER_RELEASE_REFNUM ORF
      WHERE ORF.ORDER_RELEASE_GID = V_ORDER_RELEASE_GID
      AND ORF.ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.PI_NO_DETAIL'
      AND ORF.ORDER_RELEASE_REFNUM_VALUE = P_H_ATTRIBUTE2;

      IF V_PI_NO_EXIST = 0 THEN
        INSERT INTO ORDER_RELEASE_REFNUM
        (ORDER_RELEASE_GID,
           ORDER_RELEASE_REFNUM_QUAL_GID,
           ORDER_RELEASE_REFNUM_VALUE,
           DOMAIN_NAME)
        VALUES
          (V_ORDER_RELEASE_GID, 'TRINA.PI_NO_DETAIL', P_H_ATTRIBUTE2, 'TRINA');
      END IF;*/
}

// 创建运输订单明细-国际
function createSeaOrderReleaseLineAndPiRefnum($,linesData,order_release_xid) {
  logmsg("====createSeaOrderReleaseLineAndPiRefnum===linesData====" + linesData);
  logmsg("====createSeaOrderReleaseLineAndPiRefnum===linesData.length====" + linesData.length);
  for (var i = 0; i < linesData.length; i++) {
    var lineData = linesData[i];
    var packaged_item_gid_sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ lineData.type +"')";
    logmsg("====createSeaOrderReleaseLineAndPiRefnum===packaged_item_gid_sql====" + packaged_item_gid_sql);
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
    if (check_is_free_qty_list[0].countt <= 0) {
      if (((lineData.unreleased_qty + lineData.released_qty) == lineData.qty) && !_isNullOrEmpty(lineData.free_qty) && lineData.free_qty > 0) {
        orl_insert_sql = orl_insert_sql +" "+ lineData.free_qty +","  //免费片数
        orl_insert_sql = orl_insert_sql +" '1'," //免费片数标记
        lineData.is_free_qty = true;
      }else {
        orl_insert_sql = orl_insert_sql +" 0," //免费片数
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
    su_insert_sql = su_insert_sql + splicingNullStrToSql(lineData.customer_pi_number) + ")";  //ERP_PI_X号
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
        +" select 'TRINA."+ order_release_xid +"', 'TRINA.PI_NO_DETAIL','"+ lineData.customer_pi_number +"', 'TRINA' from dual"
        +" where not exists(select 'Y' from ORDER_RELEASE_REFNUM ORF WHERE ORF.ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"' AND ORF.ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.PI_NO_DETAIL' AND ORF.ORDER_RELEASE_REFNUM_VALUE = '"+ lineData.customer_pi_number +"')"
    logmsg("=======pi_refnum_insert_sql=======" + pi_refnum_insert_sql);
    $.jdbcTemplate.update(pi_refnum_insert_sql);
  }
}

//发货通知-按lot发放
actions.saReleaseToObByLot = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  // var linesData = request.body.aux.linesData;
  logmsg("=====saReleaseToObByLot-rows=====" + rows);
  // 1、循环发货通知
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    // 2、查询对应发货通知明细
    var linesData = $.queryService.select("shipping_advice_line").eq("shipping_advice_gid",row.shipping_advice_gid).gt("unreleased_qty",0).ne("scp_deleted","Y").findAll();
    if (linesData.size() > 0) {
      // 23-02-09 gaoyang 同一发货通知内有不同贸易条款则不可按通知发放
      var check_term_count = 0;
      var check_term_map = common.hashMap();
      for (var j = 0; j < linesData.length; j++) {
        if (_isNullOrEmpty(check_term_map[linesData[j].inco_term_gid])) {
          check_term_map[linesData[j].inco_term_gid] = 1;
          check_term_count++;
        }
      }
      if (_isNullOrEmpty(row.order_type)) {
        throw '发货通知['+ row.shipping_advice_xid +']的订单类型不能为空'
      }
      var check_term_map_length = 0;
      for (var key in check_term_map) {
        check_term_map_length++;
      }
      if (row.order_type.indexOf('海外') >= 0) {
        if (check_term_map_length > 1 && _isNullOrEmpty(check_term_map.get("EXW"))) {
          // 有多种贸易条款，且不包含EXW，则报错
          throw '发货通知['+ row.shipping_advice_xid +']的明细包括多种贸易条款，不可按通知发放'
        }else if (check_term_map_length > 2 && check_term_map.get("EXW") == 1) {
          // 有EXW条款，但是超过2种贸易条款，则报错
          throw '发货通知['+ row.shipping_advice_xid +']的明细包括多种贸易条款，不可按通知发放'
        }else if (check_term_map_length == 1 && check_term_map.get("EXW") == 1) {
          throw '发货通知['+ row.shipping_advice_xid +']的明细仅有EXW贸易条款，不可按通知发放'
        }
      }else {
        if (check_term_map_length > 1) {
          throw '发货通知['+ row.shipping_advice_xid +']的明细包括多种贸易条款，不可按通知发放'
        }
      }
      // 3、生成基础订单头
      var order_base_xid = createOrderBase($,row,linesData[0]);
      // 4、生成基础订单明细
      var total_map = common.createOrderBaseLine($,linesData,order_base_xid,row.order_type,row.customer);
      // 5、更新基础订单头的总功率和总片数
      var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
      $.queryService.createUpdate("order_base").eq("order_base_xid",order_base_xid).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else {
      throw row.shipping_advice_xid + '已发放完成，不可重复发放或无可发放明细';
    }
    // 5、更新发货通知未发放数量及状态
    $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",row.shipping_advice_gid).set("released_qty",row.qty).set("unreleased_qty",0).set("released_pallets",row.pallets).set("unreleased_pallets",0).set("status","released").set("is_scp_update","0").update();
    var update_line_sql = "update tri_shipping_advice_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where shipping_advice_gid = '"+ row.shipping_advice_gid +"' and scp_deleted!='Y' ";
    // 23-02-09 gaoyang 国际业务EXW不可发放
    if (row.order_type.indexOf('海外') >= 0) {
      update_line_sql = update_line_sql + " and inco_term_gid <> 'EXW'";
    }
    logmsg("===========update_line_sql===========" + update_line_sql);
    $.queryService.jdbcTemplate.update(update_line_sql);
  }

  // 6、返回信息
  response.code = "none";
  response.message = "发放成功";
}

//基础订单-退回发货通知
actions.obReturnToSa = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  // var linesData = request.body.aux.linesData;
  logmsg("=====obReturnToSa-rows=====" + rows);

  var shipping_advice_gid_map = common.hashMap(); //用于记录涉及到的发货通知gid

  // 1、循环基础订单
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    //先校验是否有订舱委托的事件
    /*var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).findAll("bl_event_code");
    if (bl_event_list.length>0 && !_isNullOrEmpty(row.current_node)){
      throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
    }*/
    if((row.booking_status=='unbooking') && (row.status=='release_cancel' || row.status=='new')){
      // var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).eq("bl_event_code","booking_commission").findAll("bl_event_code");
      var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).orderBy("insert_date","DESC").findAll("bl_event_code");
      if (bl_event_list.length>0){
        for (var j = 0; j < bl_event_list.length; j++) {
          if(bl_event_list[j].bl_event_code=='booking_commission'){
            throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
          }else if(bl_event_list[j].bl_event_code=='booking_cancel'){
            break;
          }
        }
      }
    }else {
      throw row.order_base_gid+'订单已订舱或者已发放,不能回退'
    }
    // 2、查询对应基础订单明细
    var linesData = $.queryService.select("order_base_line").eq("order_base_gid",row.order_base_gid).findAll();
    if (linesData.size() > 0) {
      // 3、循环基础订单明细
      for (var j = 0; j < linesData.length; j++) {
        // 4、分别回退至发货通知明细
        var return_to_sa_sql = "update tri_shipping_advice_line set released_qty = released_qty - "+ linesData[j].qty +",unreleased_qty = unreleased_qty + "+ linesData[j].qty +",released_pallets = released_pallets - "+ linesData[j].pallets +",unreleased_pallets = unreleased_pallets + "+ linesData[j].pallets +" where shipping_advice_line_gid = '"+ linesData[j].shipping_advice_line_gid +"'";
        logmsg("===========return_to_sa_sql============" + return_to_sa_sql);
        $.queryService.jdbcTemplate.update(return_to_sa_sql);

        // 5、记录发货通知gid
        if (!shipping_advice_gid_map[linesData[j].shipping_advice_gid]) {
          shipping_advice_gid_map[linesData[j].shipping_advice_gid] = linesData[j].shipping_advice_gid;
        }
      }
    }else {
      throw row.order_base_xid + '无明细，请联系管理员处理';
    }
    // 6、、删除基础订单及明细
    $.queryService.delete("order_base").eq("order_base_gid",row.order_base_gid).execute();
    $.queryService.delete("order_base_line").eq("order_base_gid",row.order_base_gid).execute();
  }

  // 7、循环记录的发货通知gid，更新对应发放数量及状态
  for (var key in shipping_advice_gid_map) {
    var shipping_advice_gid = shipping_advice_gid_map.get(key);
    var select_sd_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,sum(released_pallets) as released_sum1,sum(unreleased_pallets) as unreleased_sum1,sum(pallets) as pallets_sum from tri_shipping_advice_line where scp_deleted!='Y' and  shipping_advice_gid = '"+ shipping_advice_gid +"'";
    logmsg("======select_sd_sql======" + select_sd_sql);
    var select_sd_list = $.queryService.jdbcTemplate.queryForList(select_sd_sql);
    logmsg("======select_sd_list======" + select_sd_list);

    if (scpStrIsNullOrEmpty(select_sd_list[0].released_sum==null?null:select_sd_list[0].released_sum.toString())) {
      //发放总数为0或为空-取消发放/未发放
      $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",shipping_advice_gid).set("released_qty",select_sd_list[0].released_sum).set("unreleased_qty",select_sd_list[0].unreleased_sum).set("released_pallets",select_sd_list[0].released_sum1).set("unreleased_pallets",select_sd_list[0].unreleased_sum1).set("status","release_cancel").update();
    }else {
      //发放总数不为0或不为空-部分发放
      $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",shipping_advice_gid).set("released_qty",select_sd_list[0].released_sum).set("unreleased_qty",select_sd_list[0].unreleased_sum).set("released_pallets",select_sd_list[0].released_sum1).set("unreleased_pallets",select_sd_list[0].unreleased_sum1).set("status","partial_released").update();
    }
  }

  // 8、返回信息
  response.code = "none";
  response.message = "退回成功";
}

//发货通知-取消发放
actions.saReleaseCancel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  // var linesData = request.body.aux.linesData;
  logmsg("=====saReleaseCancel-rows=====" + rows);

  // 循环发货通知，记录发货通知id，查询对应基础订单，是否有非[待确认]状态，有则不能取消发放
  // var shipping_advice_gid_list = common.arrayList();
  // for (var i = 0; i < rows.length; i++) {
  //   shipping_advice_gid_list.add(rows[i].shipping_advice_gid);
  // }
  // var ob_status_check_list = $.queryService.select("order_base_line_query").in("shipping_advice_gid",shipping_advice_gid_list).ne("ob__status","uncomfirmed").findAll();
  var sd_gid_str = '';
  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      sd_gid_str = "'" + rows[i].shipping_advice_gid + "'";
    }else {
      sd_gid_str = sd_gid_str + ",'" + rows[i].shipping_advice_gid + "'";
    }
  }
  var ob_status_check_sql = "select ob.order_base_xid from tri_order_base_line obl left join tri_order_base ob on ob.order_base_gid = obl.order_base_gid where obl.shipping_advice_gid in ("+ sd_gid_str +") and ob.status not in ('uncomfirmed','new','release_cancel') group by ob.order_base_xid";
  logmsg("=========ob_status_check_sql========" + ob_status_check_sql);
  var ob_status_check_list = $.queryService.jdbcTemplate.queryForList(ob_status_check_sql);
  if (ob_status_check_list.size() > 0) {
    var ob_xid_list = common.arrayList();
    for (var i = 0; i < ob_status_check_list.length; i++) {
      ob_xid_list.add(ob_status_check_list[i].order_base_xid);
    }
    throw '基础订单:'+ ob_xid_list +'不是[新建]或[取消发放]状态，不能取消发放'
  }

  // 1、循环发货通知
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    //校验对应的基础订单是否生成订舱委托事件
    var ob_list=$.queryService.select("order_base_query").eq("shipping_advice_gid",row.shipping_advice_gid).findAll("order_base_gid")
    if (ob_list.length){
      var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",ob_list[0].order_base_gid).orderBy("insert_date","DESC").findAll("bl_event_code");
      if (bl_event_list.length>0){
        for (var k = 0; k < bl_event_list.length; k++) {
          if(bl_event_list[k].bl_event_code=='booking_commission'){
            throw row.shipping_advice_xid+'发货通知对应的基础订单已生成订舱委托事件,不能取消发放'
          }else if(bl_event_list[k].bl_event_code=='booking_cancel'){
            break;
          }
        }
      }
    }
    // 2、更新发货通知明细的 已发放数量为0，未发放数量为qty
    var sal_release_cancel_sql = "update tri_shipping_advice_line set released_qty = 0,unreleased_qty = qty,released_pallets = 0,unreleased_pallets = pallets where shipping_advice_gid = '"+ row.shipping_advice_gid +"'";
    logmsg("===========sal_release_cancel_sql============" + sal_release_cancel_sql);
    $.queryService.jdbcTemplate.update(sal_release_cancel_sql);
    // 3、删除基础订单及明细
    $.queryService.delete("order_base").eq("shipping_advice_gid",row.shipping_advice_gid).execute();
    $.queryService.delete("order_base_line").eq("shipping_advice_gid",row.shipping_advice_gid).execute();
    // 4、回调发货通知头状态及发放总数量
    var sa_release_cancel_sql = "update tri_shipping_advice set released_qty = 0,unreleased_qty = qty, status = 'release_cancel',is_scp_update = '0' where shipping_advice_gid = '"+ row.shipping_advice_gid +"'";
    logmsg("===========sa_release_cancel_sql============" + sa_release_cancel_sql);
    $.queryService.jdbcTemplate.update(sa_release_cancel_sql);
  }

  // 6、返回信息
  response.code = "none";
  response.message = "退回成功";
}

function splicingNullStrToSql(str) {
  if (scpStrIsNullOrEmpty(str)) {
    return " null";
  }else {
    return " '"+ str +"'";
  }
}

//基础订单-按明细发放-国际
actions.obSeaReleaseToOrByLines = function($,namespace, request, response) {
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obSeaReleaseToOrByLines-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var curvalue = common.getCurvalue($);

  // 23-02-09 gaoyang 按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  if (linesData.size() <= 0 || selectAll) {
    // 一、未勾选明细数据，则勾选的发货通知全部发放
    // 1、循环基础订单头数据，分别查询基础订单明细，每个明细生成一个OR
    for (var i = 0; i < rows.length; i++) {
      var is_refnum = true;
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
      var cost_center = obSeaReleaseToBatchCheck($,head,oblinesDatas,check_map)
      // 1.1、构造时间数据
      head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
      head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
      head.f_etd = createTimeStr(head.f_etd);
      head.f_eta = createTimeStr(head.f_eta);
      head.m_etd = createTimeStr(head.m_etd);
      head.m_eta = createTimeStr(head.m_eta);
      head.arrange_date = createTimeStr(head.arrange_date);
      head.early_pickup_date = createTimeStr(head.early_pickup_date);
      // 230602 gaoyang 检查参考号-TRINA.RATE_ORDER是否已存在
      if (!_isNullOrEmpty(booking_no_str)) {//attribute12
        var check_refnum_sql = "select count(1) as countt from ORDER_RELEASE_REFNUM where ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.RATE_ORDER' and order_release_gid in (select order_release_gid from order_release where attribute12 = '"+ booking_no_str +"')";
        logmsg("=============check_refnum_sql===========" + check_refnum_sql);
        var check_refnum_list = $.queryService.jdbcTemplate.queryForList(check_refnum_sql);
        logmsg("=============check_refnum_list===========" + check_refnum_list);
        if (!_isNullOrEmpty(check_refnum_list[0].countt) && check_refnum_list[0].countt > 0) {
          is_refnum = false;
        }
      }
      for (var j = 0; j < oblinesDatas.length; j++) {
        if (j > 0) {
          is_refnum = false;
        }
        var lineDataList = common.arrayList();
        lineDataList.add(oblinesDatas[j]);
        // 有未发放数量时，才发放
        if (oblinesDatas[j].unreleased_qty > 0) {
          // 1.2、插表
          var order_release_xid = createSeaOrderRelease($,head,cost_center,oblinesDatas[j],booking_no_str,curvalue,false);
          curvalue++;
          // 2、插入or物料中间表，用于FOB陆运和海外料件第二段费用查询成本中心
          if (head.order_release_type == '海外料件' || (head.transport_mode == '1' && head.inco_term_gid == 'FOB')) {
            // 23-02-09 gaoyang 产品取值从基础订单表头更改为基础订单明细
            // createSeaOrPackagedItem($,head.module_type,order_release_xid);
            createSeaOrPackagedItem($,oblinesDatas[j].type,order_release_xid);
          }
          // 3、插入OR状态和OR参考号
          createSeaOrStatausAndRefnum($,head,'TRINA.'+order_release_xid,is_refnum);
          // 4、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
          createSeaOrderReleaseLineAndPiRefnum($,lineDataList,order_release_xid);
          // 5、update 汇总行至OR重量体积,件数等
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
      // 6、更新基础订单已发放数量、未发放数量及状态
      $.queryService.createUpdate("order_base").eq("order_base_gid",head.order_base_gid).set("released_qty",head.qty).set("unreleased_qty",0).set("status","released").update();
      var update_line_sql = "update tri_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where scp_deleted!='Y' and order_base_gid = '"+ head.order_base_gid +"'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
  }else {
    // 二、勾选了明细数据，则按照勾选的明细数据发放
    var head_map = common.hashMap();  //用于记录头信息
    var type_check_map = common.hashMap();
    for (var i = 0; i < linesData.length; i++) {
      // 1、获取明细对应的头信息
      var order_base_gid = linesData[i].order_base_gid;
      if(linesData[i].scp_deleted=="Y"){
        throw "基础订单行号为"+linesData[i].order_base_line_xid+"的明细已有删除标识,不能发放"
      }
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
          head_check_list[0].f_etd = createTimeStr(head_check_list[0].f_etd);
          head_check_list[0].f_eta = createTimeStr(head_check_list[0].f_eta);
          head_check_list[0].m_etd = createTimeStr(head_check_list[0].m_etd);
          head_check_list[0].m_eta = createTimeStr(head_check_list[0].m_eta);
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
      var cost_center = obSeaReleaseToBatchCheck($,head,lineDataList,check_map)
      // 有未发放数量时，才发放
      if (linesData[i].unreleased_qty > 0) {
        var is_refnum = true;
        // 230602 gaoyang 检查参考号-TRINA.RATE_ORDER是否已存在
        if (!_isNullOrEmpty(head.booking_no_str)) {//attribute12
          var check_refnum_sql = "select count(1) as countt from ORDER_RELEASE_REFNUM where ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.RATE_ORDER' and order_release_gid in (select order_release_gid from order_release where attribute12 = '"+ head.booking_no_str +"')";
          logmsg("=============check_refnum_sql===========" + check_refnum_sql);
          var check_refnum_list = $.queryService.jdbcTemplate.queryForList(check_refnum_sql);
          logmsg("=============check_refnum_list===========" + check_refnum_list);
          if (!_isNullOrEmpty(check_refnum_list[0].countt) && check_refnum_list[0].countt > 0) {
            is_refnum = false;
          }
        }
        // 1.2、插表
        var order_release_xid = createSeaOrderRelease($,head,cost_center,linesData[i],head.booking_no_str,curvalue,false);
        curvalue++;
        // 2、插入or物料中间表，用于FOB陆运和海外料件第二段费用查询成本中心
        if (head.order_release_type == '海外料件' || (head.transport_mode == '1' && head.inco_term_gid == 'FOB')) {
          // 23-02-09 gaoyang 产品取值从基础订单表头更改为基础订单明细
          // createSeaOrPackagedItem($,head.module_type,order_release_xid);
          createSeaOrPackagedItem($,linesData[i].type,order_release_xid);
        }
        // 3、插入OR状态和OR参考号
        createSeaOrStatausAndRefnum($,head,'TRINA.'+order_release_xid,is_refnum);
        // 4、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
        createSeaOrderReleaseLineAndPiRefnum($,lineDataList,order_release_xid);
        // 5、update 汇总行至OR重量体积,件数等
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
            +" free_qty        = NVL(free_qty, '0') + NVL("+  linesData[i].free_qty +", '0'),"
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
      logmsg("=========check_list[0].sum_qty==========" + check_list[0].sum_qty);
      logmsg("=========check_list[0].sum_unreleased_qty==========" + check_list[0].sum_unreleased_qty);
      logmsg("=========check_list[0].sum_unreleased_qty == 0==========" + (check_list[0].sum_unreleased_qty == 0));
      logmsg("=========check_list[0].sum_qty > check_list[0].sum_unreleased_qty==========" + (check_list[0].sum_qty > check_list[0].sum_unreleased_qty));
      if (check_list[0].sum_unreleased_qty == 0) {
        // 全部发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","released").update();
      }else if (parseFloat(check_list[0].sum_qty.toString()) > parseFloat(check_list[0].sum_unreleased_qty.toString())) {
        // 部分发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","partial_released").update();
      }else {
        // 取消发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_map.order_base_gid).set("status","release_cancel").update();
      }
    }
  }
  common.setCurvalue($,curvalue);
  // 7、返回信息
  response.code = "none";
  response.message = "发放成功";
}

//基础订单-批量更新--打开panel
actions.obBatchUpdateOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=====obBatchUpdateOpenPanel=====rows=============" + rows)

  var map = common.hashMap();
  if (rows.length > 1) {
    map.put("order_type",rows[0].order_type);
    map.put("order_type_label",rows[0].order_type_label);
    map.put("opi_number",null);
    map.put("clearing_company",null);
    map.put("cost_center",null);
    map.put("inco_term_gid",null);
    map.put("sales_area",null);
    map.put("transport_mode",null);
    map.put("inspection_number",null);
    map.put("eflow",null);
    map.put("module_type",null);
    map.put("sour__location_xid",null);
    map.put("dest__location_xid",null);
    map.put("source_location_gid",null);
    map.put("dest_location_gid",null);
    map.put("port_of_load_location_gid",null);
    map.put("portofl__location_xid",null);
    map.put("port_of_dis_location_gid",null);
    map.put("portofd__location_xid",null);
    map.put("equipment_group_gid",null);
    map.put("equipment__equipment_group_xid",null);
    map.put("booking_no",null);
    map.put("bl_no",null);
    map.put("quotation_form",null);
    map.put("multimodal_transport",null);
    map.put("f_vsl_voy",null);
    map.put("m_vsl_voy",null);
    map.put("m_pol",null);
    map.put("stuff_location_gid",null);
    map.put("is_miscellaneous_transport",null);
    map.put("early_pickup_date",null);
    // map.put("ctr",null);
  }else {
    map = rows[0];
  }

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'obBatchUpdatePanel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'obBatchUpdatePanel.showDialog',
    'rawEventData': 'data'
  }))
}

//基础订单-批量更新明细--打开panel
actions.oblBatchUpdateOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=====oblBatchUpdateOpenPanel=====rows=============" + rows)

  rows.forEach(function (row) {
    var list=$.queryService.select("shipment_line").eq("order_base_line_gid",row.order_base_line_gid).findAll("id")
    if(list.length){
      throw "行号为"+row.order_base_line_xid+"的基础订单行号已生成运单,不能更新明细"
    }
    if (row.scp_deleted=="Y"){
      throw "行号为"+row.order_base_line_xid+"的基础订单行号已有删除标识,不能更新"
    }
  })
  var map = common.hashMap();
  if (scpListIsNullOrEmpty(rows)) {
    throw '请勾选明细数据'
  }else {
    if (rows.length>1){
      //rows[0].sour__location_xid=""
      //rows[0].dest__location_xid=""
      //rows[0]._TX_CODE="I"
      map.put("sour__location_xid","")
      map.put("dest__location_xid","")
      map.put("_TX_CODE","I")
    }else{
      map=rows[0]
    }
  }

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'oblBatchUpdatePanel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'oblBatchUpdatePanel.showDialog',
    'rawEventData': 'data'
  }))
}

//承运商填写订舱信息--打开panel
actions.bookingInformationOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var date_map = common.hashMap();
  //构造panel的空数组数据
  var datas = common.arrayList();
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'testData',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'testData.showDialog',
    'rawEventData': 'data'
  }))
}
//发货计划-批量更新明细
actions.batch_update_delivery_plan_detail = function($,namespace, request, response) {
  var rows = request.body.selectedRows;//选中的发货计划信息
  var aux = request.body.aux;
  var action=aux.action
  var linesData = aux.linesData;//明细数据
  if(linesData.length<1){
    throw '请至少选中一行进行更新或删除'
  }
  if ('U'.equals(action)){
    $.queryService.batchUpdate("delivery_plan_containers",linesData,"container_mode","container_quantity","port_of_load_location_gid","carrier","ft",
        "latest_cancel_date","latest_release_date","latest_packing_date","etd_barge","etd_seaport","eta","remark")
    response.message = '更新成功'
  }else {
    linesData.forEach(function (item) {
      $.queryService.delete("delivery_plan_containers").eq("dp_containers_xid", item.dp_containers_xid).execute();
    })
    response.message = '删除成功'
  }

}

//基础订单--进度更新
actions.bl_event_update = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  //基础订单、节点数据更新
  var message=common.ob_update_progress($,rows,aux,"manual")

  //返回信息
  response.code = "none";
  if(common.isNullOrEmpty(message)){
    response.message = "修改成功";
  }else{
    response.message = message
  }
}

//基础订单--批量更新
actions.obBatchUpdatePanelSubmit = function($,namespace, request, response) {
  logmsg("=======obBatchUpdatePanelSubmit========");
  // var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======aux========" + aux);
  var obBatchUpdatePanel = aux.obBatchUpdatePanel;
  var rows = aux.rows;
  logmsg("=======obBatchUpdatePanel========" + obBatchUpdatePanel);
  logmsg("=======rows========" + rows);
  if (aux.type=='inland'){
    //国内基础订单必填项校验
    common.check_inland_param($,obBatchUpdatePanel)
  }
  if (aux.type=='oversea'){
    //国际基础订单必填项校验
    common.check_oversea_param($,obBatchUpdatePanel)
  }
  var update_map = common.hashMap();
  var ob_xid_str = '';
  // var ob_gid_str = '';
  var ob_gid_list = common.arrayList();
  //校验勾选数据是否为一条
  if (scpListIsNullOrEmpty(rows)) {
    throw '请勾选基础订单进行操作'
  }else if (rows.size() == 1) {
    update_map.put("opi_number",obBatchUpdatePanel.opi_number); //OPI NO.
    update_map.put("booking_no",obBatchUpdatePanel.booking_no); //订舱号
    update_map.put("bl_no",obBatchUpdatePanel.bl_no); //提单号
    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!_isNullOrEmpty(obBatchUpdatePanel.booking_no)) {
      var check_booking_no_sql = "select count(1) as countt from tri_order_base where booking_no = '"+ obBatchUpdatePanel.booking_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
      logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
      var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
      if (check_booking_no_list[0].countt > 0) {
        throw '填写的托书号/订舱号['+ obBatchUpdatePanel.booking_no +']已存在于其他基础订单'
      }
    }
    if (!_isNullOrEmpty(obBatchUpdatePanel.bl_no)) {
      var check_bl_no_sql = "select count(1) as countt from tri_order_base where bl_no = '"+ obBatchUpdatePanel.bl_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
      logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
      var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
      if (check_bl_no_list[0].countt > 0) {
        throw '填写的提单号['+ obBatchUpdatePanel.bl_no +']已存在于其他基础订单'
      }
    }
  }
  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      ob_xid_str = rows[i].order_base_xid;
      // ob_gid_str = "'" + rows[i].order_base_gid + "'";
    }else {
      ob_xid_str = ob_xid_str + ',' + rows[i].order_base_xid;
      // ob_gid_str = ob_gid_str + ",'" + rows[i].order_base_gid + "'";
    }
    ob_gid_list.add(rows[i].order_base_gid);
    //20230518
    if (rows[i].inco_term_gid!="DDP" && rows[i].inco_term_gid!="DAP" && (rows[i].order_type=='海外料件' || rows[i].order_type=='海外组件') && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_dis_location_gid)){
      //表示可以更新基础订单明细的目的地
      $.queryService.createUpdate("order_base_line").eq("order_base_gid",rows[i].order_base_gid).set("dest_location_gid",obBatchUpdatePanel.port_of_dis_location_gid).ne("scp_deleted","Y").update()
    }
    //20230519 lwl 更新贸易条款更新到明细上的贸易条款
    if(!common.isNullOrEmpty(obBatchUpdatePanel.inco_term_gid)){
      $.queryService.createUpdate("order_base_line").eq("order_base_gid",rows[i].order_base_gid).set("inco_term_gid",obBatchUpdatePanel.inco_term_gid).ne("scp_deleted","Y").update()
    }
  }
  if(obBatchUpdatePanel.multimodal_transport=='barge' && common.isNullOrEmpty(obBatchUpdatePanel.transit_port)){
    throw '多式联运为驳船时中转港必填'
  }
  if (_isNullOrEmpty(obBatchUpdatePanel.sour__location_xid)&&_isNullOrEmpty(obBatchUpdatePanel.source_location_gid)) {
    obBatchUpdatePanel.source_location_gid = null;
  }
  if (_isNullOrEmpty(obBatchUpdatePanel.dest__location_xid)&&_isNullOrEmpty(obBatchUpdatePanel.dest_location_gid)) {
    obBatchUpdatePanel.dest_location_gid = null;
  }
  if (_isNullOrEmpty(obBatchUpdatePanel.portofl__location_xid)&&_isNullOrEmpty(obBatchUpdatePanel.port_of_load_location_gid)) {
    obBatchUpdatePanel.port_of_load_location_gid = null;
  }
  if (_isNullOrEmpty(obBatchUpdatePanel.portofd__location_xid)&&_isNullOrEmpty(obBatchUpdatePanel.port_of_dis_location_gid)) {
    obBatchUpdatePanel.port_of_dis_location_gid = null;
  }
  if (_isNullOrEmpty(obBatchUpdatePanel.equipment__equipment_group_xid)&&_isNullOrEmpty(obBatchUpdatePanel.equipment_group_gid)) {
    obBatchUpdatePanel.equipment_group_gid = null;
  }
  // FOB校验起运港不能有值

  if (obBatchUpdatePanel.inco_term_gid == 'FOB' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_load_location_gid)) {
    throw 'FOB为贸易条款时，起运港不能有值'
  }
  if (obBatchUpdatePanel.inco_term_gid == 'FCA' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_load_location_gid)) {
    throw 'FCA为贸易条款时，起运港不能有值'
  }
  if (obBatchUpdatePanel.inco_term_gid == 'FCA' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_dis_location_gid)) {
    throw 'FCA为贸易条款时，目的港不能有值'
  }
  if (obBatchUpdatePanel.inco_term_gid == 'FAS' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_load_location_gid)) {
    throw 'FAS为贸易条款时，起运港不能有值'
  }
  // if (obBatchUpdatePanel.inco_term_gid == 'FAS' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_dis_location_gid)) {
  //   throw 'FAS为贸易条款时，目的港不能有值'
  // }

  //构造更新语句
  // update_map.put("order_type",obBatchUpdatePanel.order_type); //系统订单类型
  // update_map.put("clearing_company",obBatchUpdatePanel.clearing_company); //结算公司
  update_map.put("cost_center",obBatchUpdatePanel.cost_center); //成本中心
  update_map.put("inco_term_gid",obBatchUpdatePanel.inco_term_gid); //贸易条款
  update_map.put("sales_area",obBatchUpdatePanel.sales_area); //销售区域
  update_map.put("transport_mode",obBatchUpdatePanel.transport_mode); //运输方式
  update_map.put("inspection_number",obBatchUpdatePanel.inspection_number); //船公司
  update_map.put("eflow",obBatchUpdatePanel.eflow); //eflow
  // update_map.put("module_type",obBatchUpdatePanel.module_type); //物料
  update_map.put("source_location_gid",obBatchUpdatePanel.source_location_gid); //始发地
  update_map.put("dest_location_gid",obBatchUpdatePanel.dest_location_gid); //目的地
  update_map.put("port_of_load_location_gid",obBatchUpdatePanel.port_of_load_location_gid); //起运港
  update_map.put("port_of_dis_location_gid",obBatchUpdatePanel.port_of_dis_location_gid); //到货港
  update_map.put("equipment_group_gid",obBatchUpdatePanel.equipment_group_gid); //车厢车型
  update_map.put("quotation_form",obBatchUpdatePanel.quotation_form); //报价方式
  update_map.put("multimodal_transport",obBatchUpdatePanel.multimodal_transport); //MODE(多式联运)
  update_map.put("f_vsl_voy",obBatchUpdatePanel.f_vsl_voy); //F VSL/VOY
  update_map.put("m_vsl_voy",obBatchUpdatePanel.m_vsl_voy); //M VSL/VOY
  update_map.put("m_pol",obBatchUpdatePanel.m_pol); //M POL
  // update_map.put("stuff_location_gid",obBatchUpdatePanel.stuff_location_gid); //提货仓库-国内订单
  update_map.put("is_miscellaneous_transport",obBatchUpdatePanel.is_miscellaneous_transport); //是否杂项
  update_map.put("early_pickup_date",obBatchUpdatePanel.early_pickup_date); //预计提货时间
  update_map.put("transit_port",obBatchUpdatePanel.transit_port); //中转港
  // update_map.put("ctr",obBatchUpdatePanel.ctr); //CTR

  //var update = $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid);
  var update = $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list);
  var old_list=$.queryService.select("order_base").in("order_base_gid",ob_gid_list).findAll()
  for (var key in update_map) {
    if (ob_gid_list.size() > 1) {
      if (!_isNullOrEmpty(update_map[key])) {
        update.set(key,update_map[key]);
        if(key=="inspection_number"){
          //更新对应订单和运单的船公司
          common.update_or_sp_inspection_number($,ob_gid_list,update_map[key])
        }
      }
    }else {
      update.set(key,update_map[key]);
      if(key=="inspection_number"){
        //更新对应订单和运单的船公司
        common.update_or_sp_inspection_number($,ob_gid_list,update_map[key])
      }
    }
  }
  update.update();
  if (ob_gid_list.size() ==1 || (ob_gid_list.size() > 1 && !common.isNullOrEmpty(obBatchUpdatePanel.transit_port))){
    $.queryService.createUpdate("shipment").in("order_base_gid",ob_gid_list).set("transit_port",obBatchUpdatePanel.transit_port).update()
  }
  var new_list=$.queryService.select("order_base_query").in("order_base_gid",ob_gid_list).findAll()
  var re_push_list=common.arrayList()
  old_list.forEach(function (ol) {
    new_list.forEach(function (nl) {
      if (nl.whether_subscribed=='1' && ol.order_base_gid==nl.order_base_gid && (ol.bl_no != nl.bl_no || ol.inspection_number!=nl.inspection_number)){
        re_push_list.add(nl)
      }
      if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no){
        //如果已推送cms并且更新的提单号,更新推送标识为0
        $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list).set("push_cms","0").set("feedback_status",null).update()
      }
    })
  })
  //调用发布订阅公共方法
  if (re_push_list.length){
    try {
      common.elaneOceanSubscribeCommon($, re_push_list)
    } catch (e) {
      logmsg("============批量更新修改重新发起订阅报错"+e)
    }
  }
  /*var multi_update_map=common.hashMap()
  for (var key in update_map) {
    if (ob_gid_list.size() > 1) {
      if (!_isNullOrEmpty(update_map[key])) {
        multi_update_map.put(key,update_map[key])
      }
    }
  }*/
  /*if (ob_gid_list.size() > 1){
    //更新多条只更新不为空的字段
    ob_gid_list.forEach(function (ob) {
      multi_update_map.put("order_base_gid",ob);
      $.queryService.update("order_base", multi_update_map)

      // if (!_isNullOrEmpty(multi_update_map.ctr)) {
      //   if (update_map.ctr < 0) {
      //     throw 'CTR填写不合规';
      //   }else {
      //     if (update_map.ctr > 0) {
      //       $.queryService.createUpdate("order_base_line").eq("order_base_gid",ob).set("ctr",multi_update_map.ctr).update();
      //     }
      //   }
      // }
    })
  }else{
    //更新一条
    ob_gid_list.forEach(function (ob) {
      update_map.put("order_base_gid",ob);
      $.queryService.update("order_base", update_map);
      // if (!_isNullOrEmpty(update_map.ctr)) {
      //   // ctr不为空-则处理
      //   if (update_map.ctr < 0) {
      //     throw 'CTR填写不合规';
      //   }else {
      //     if (update_map.ctr > 0) {
      //       $.queryService.createUpdate("order_base_line").eq("order_base_gid",ob).set("ctr",update_map.ctr).update();
      //     }
      //   }
      // }
      // if (_isNullOrEmpty(update_map.ctr) || update_map.ctr <= 0) {
      //   throw 'CTR填写不合规';
      // }else {
      //   $.queryService.createUpdate("order_base_line").eq("order_base_gid",ob).set("ctr",update_map.ctr).update();
      // }
    })
  }*/
  //返回信息
  response.code = "none";
  response.message = ob_xid_str+"修改成功";
}

//基础订单--生成订舱委托单
actions.designateServprov = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=========rows=========" + rows);
  logmsg("=========aux=========" + aux);
  var ob_gid_list = common.arrayList();

  // 0、校验
  for (var i = 0; i < rows.length; i++) {
    if (scpStrIsNullOrEmpty(rows[i].transport_mode)) {
      throw '运输方式不能为空';
    }
    if (rows[i].order_type != rows[0].order_type) {
      throw '勾选的数据中订单类型不一致';
    }
    ob_gid_list.add(rows[i].order_base_gid);
  }
  // 1、更新货代和要求信息及订舱状态
  // $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid)
  $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
      .set("servprov_gid",aux.servprov_gid)
      .set("servprov_email",aux.serv_attribute4)
      .set("require_etd",aux.require_etd)
      .set("require_eta",aux.require_eta)
      .set("destination_port_free_date",aux.destination_port_free_date)
      .set("booking_remark",aux.booking_remark)
      .set("booking_commission_date",common.now())
      .set("booking_status","booking_commission")
      .set("current_node","booking_commission")
      .update();
  //调用订舱委托同步接口
  common.build_booking_commission_jsonObject($,rows,aux)

  // 2、插入节点事件
  var insert_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var bl_event_map = common.hashMap();
    bl_event_map.put("bl_event_code","booking_commission"); //发起订舱委托
    bl_event_map.put("bl_event_code_simple","booking_commission"); //节点名称
    bl_event_map.put("eventdate",common.now());  //要求船期
    bl_event_map.put("business_type","3");  //业务类型
    bl_event_map.put("fob",row.servprov_gid);  //fob
    bl_event_map.put("fob_code",scpStrIsNullOrEmpty(row.servprov_gid)?null:($.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid")[0].location_xid:null));  //fob代码
    bl_event_map.put("port_of_departure",row.port_of_load_location_gid);  //起运港
    bl_event_map.put("port_of_load_location_gid",scpStrIsNullOrEmpty(row.port_of_load_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid")[0].location_xid:null));  //起运港代码
    bl_event_map.put("destination_port",row.port_of_dis_location_gid);  //目的港
    bl_event_map.put("destination_port_code",scpStrIsNullOrEmpty(row.port_of_dis_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid")[0].location_xid:null));  //目的港代码
    bl_event_map.put("etd",aux.require_etd);  //预计开船时间
    bl_event_map.put("eta",aux.require_eta);  //预计到港时间
    bl_event_map.put("destination_port_free_date",aux.destination_port_free_date);  //目的港免箱期
    bl_event_map.put("event_received_date",common.now()); //发起订舱委托时间
    bl_event_map.put("remark","货代:"+aux.servprov_xid+";订舱备注:"+aux.booking_remark); //订舱备注
    bl_event_map.put("order_base_gid",row.order_base_gid); //对应基础订单
    bl_event_map.put("data_source","manual"); //数据来源
    bl_event_map.put("identify",$.userName); //身份验证
    // $.queryService.insert("bl_event",bl_event_map);
    insert_list.add(bl_event_map);
  }
  if (insert_list.length>0){
    $.queryService.batchInsert("bl_event", insert_list);
  }

  // 23-03-17 gaoyang 增加发送订舱委托邮件功能
  // common.designateServprovCreateEmailFunc($,rows,aux);
  var msg = '';
  if (!_isNullOrEmpty(aux.serv_attribute4)) {
    common.designateServprovCreateEmailFunc($,rows,aux);
  }else {
    throw '选择的承运商未维护邮箱地址'
  }

  // 发送发货通知反馈接口
  common.shipping_advice_transport_feedback_send($,rows,"","booking_commission","",common.now());

  //返回信息
  response.code = "none";
  response.message = "操作成功";
}

// 基础订单发放-校验数据完整性及正确性-国际基础订单
function obSeaReleaseToCheck($,ob,obl) {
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
  if (scpStrIsNullOrEmpty(ob.port_of_load_location_gid)) {
    throw '起运港不能为空'
  }
  if(common.is_field_exist($,ob.port_of_load_location_gid,"起运港")){
    throw '起运港'+ob.port_of_load_location_gid+'不存在'
  }
  if (scpStrIsNullOrEmpty(ob.port_of_dis_location_gid)) {
    throw '目的港不能为空'
  }
  if(common.is_field_exist($,ob.port_of_dis_location_gid,"目的港")){
    throw '目的港'+ob.port_of_dis_location_gid+'不存在'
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

// 基础订单发放-校验数据完整性及正确性-国际基础订单
// 订单类型/贸易条款/eFlow号相关校验-销售区域/船公司/始发地/目的地/起运港/目的港/车型厢型/报价形式/多式联运/结算公司/物料编码/
// 无法根据销售区域或EFLOW号，找到对应的成本中心/
// FOB 陆运 供应商 '{$:order_release.servprov_name}' 不存在, inco: '{$:order_release.inco_term_gid}',运输方式: '{$:order_release.transport_mode_name}'
function obSeaReleaseToBatchCheck($,ob,obl,check_map) {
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
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_basemodel where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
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

  // 船公司
  if (!scpStrIsNullOrEmpty(ob.inspection_number)) {
    // 船公司不为空时，校验填写是否正确
    var inspection_number_check_list = common.arrayList();
    if (!check_map.inspection_number) {
      var sql = "select vessel_xid from vessel group by vessel_xid";
      check_map.inspection_number = $.queryService.jdbcTemplate.queryForList(sql);
    }
    inspection_number_check_list = check_map.inspection_number;
    var check_inspection_number = true;
    for (var i = 0; i < inspection_number_check_list.length; i++) {
      if (inspection_number_check_list[i].vessel_xid == ob.inspection_number) {
        check_inspection_number = false;
        break;
      }
    }
    if (check_inspection_number) {
      throw '船公司填写错误'
    }
  }

  // 始发地/目的地/起运港/目的港-23-02-09 gaoyang 更改为校验明细数据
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
  if (scpStrIsNullOrEmpty(ob.port_of_load_location_gid)) {
    //起运港为空
    if (ob.inco_term_gid != 'FOB' && ob.inco_term_gid != 'FCA' && ob.inco_term_gid != 'FAS' ) {
      //非FOB不能为空
      throw '起运港不能为空';
    }
  }else {
    //起运港不为空
    if (ob.inco_term_gid == 'FOB') {
      throw '贸易条款为FOB时，起运港应为空';
    }
    if (ob.inco_term_gid == 'FCA') {
      throw '贸易条款为FCA时，起运港应为空';
    }
    if (ob.inco_term_gid == 'FAS') {
      throw '贸易条款为FAS时，起运港应为空';
    }
    if(common.is_field_exist($,ob.port_of_load_location_gid,"起运港")){
      throw '起运港'+ob.port_of_load_location_gid+'不存在'
    }
  }

  if (scpStrIsNullOrEmpty(ob.port_of_dis_location_gid)) {
    if (ob.inco_term_gid != 'FCA') {
      throw '目的港不能为空'
    }
  }else {
    if (ob.inco_term_gid == 'FCA') {
      throw '贸易条款为FCA时，目的港应为空';
    }
    if(common.is_field_exist($,ob.port_of_dis_location_gid,"目的港")){
      throw '目的港'+ob.port_of_dis_location_gid+'不存在'
    }
  }

  // 车型厢型 23-02-09 gaoyang 去除车厢车型必填校验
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
  //   if (returnSeaQuotatationFormValue(ob.quotation_form,ob.inco_term_gid) == 'wrong'){
  //     throw '报价形式填写错误'
  //   }
  // }
  // 2023-03-06 gaoyang 经确认，报价形式不必填
  if (!scpStrIsNullOrEmpty(ob.quotation_form)) {
    if (returnSeaQuotatationFormValue(ob.quotation_form,ob.inco_term_gid) == 'wrong'){
      throw '报价形式填写错误'
    }
  }

  // 多式联运
  if (scpStrIsNullOrEmpty(ob.multimodal_transport)) {
    throw 'MODE(多式联运)不能为空'
  }else {
    var multimodal_transport_check_list = common.arrayList();
    if (!check_map.multimodal_transport) {
      check_map.multimodal_transport = $.queryService.select("choice").eq("category","multimodal_transport").findAll();
    }
    multimodal_transport_check_list = check_map.multimodal_transport;
    var check_multimodal_transport = true;
    for (var i = 0; i < multimodal_transport_check_list.length; i++) {
      if (multimodal_transport_check_list[i].value == ob.multimodal_transport) {
        check_multimodal_transport = false;
        break;
      }
    }
    if (check_multimodal_transport) {
      throw 'MODE(多式联运)填写错误'
    }
  }

  // 结算公司 23-02-09 gaoyang 更改为明细校验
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

  // 物料编码 23-02-09 gaoyang 去除表头产品校验
  // if (scpStrIsNullOrEmpty(ob.module_type)) {
  //   throw '基础订单产品不能为空'
  // }else {
  //   var module_type_check_list = common.arrayList();
  //   if (!check_map.module_type) {
  //     var sql = "select packaged_item_gid,packaged_item_xid from packaged_item group by packaged_item_gid,packaged_item_xid";
  //     check_map.module_type = $.queryService.jdbcTemplate.queryForList(sql);
  //   }
  //   module_type_check_list = check_map.module_type;
  //   var check_module_type = true;
  //   for (var i = 0; i < module_type_check_list.length; i++) {
  //     if (module_type_check_list[i].packaged_item_xid == ob.module_type) {
  //       check_module_type = false;
  //       break;
  //     }
  //   }
  //   if (check_module_type) {
  //     throw '基础订单产品填写错误'
  //   }
  // }
  for (var i = 0; i < obl.length; i++) {
    // 产品校验
    if (scpStrIsNullOrEmpty(obl[i].type)) {
      throw '基础订单明细产品不能为空'
    }else {
      var type_check_list = common.arrayList();
      if (!check_map.module_type) {
        var sql = "select packaged_item_gid,packaged_item_xid from packaged_item group by packaged_item_gid,packaged_item_xid";
        check_map.module_type = $.queryService.jdbcTemplate.queryForList(sql);
      }
      type_check_list = check_map.module_type;
      var check_type = true;
      for (var j = 0; j < type_check_list.length; j++) {
        if (type_check_list[j].packaged_item_xid == obl[i].type) {
          check_type = false;
          break;
        }
      }
      if (check_type) {
        throw '基础订单产品填写错误'
      }
    }
    // 结算公司(账套)校验
    if (scpStrIsNullOrEmpty(obl[i].ac_set)) {
      throw '结算公司不能为空'
    }else {
      if (obl[i].ac_set != 'TCZ[N]' && obl[i].ac_set != 'TST[N]') {
        var clearing_company_check_list = common.arrayList();
        if (!check_map.clearing_company) {
          var sql = "select code from tri_erp_id where code is not null group by code";
          check_map.clearing_company = $.queryService.jdbcTemplate.queryForList(sql);
        }
        clearing_company_check_list = check_map.clearing_company;
        var check_clearing_company = true;
        for (var j = 0; j < clearing_company_check_list.length; j++) {
          if (clearing_company_check_list[j].code == obl[i].ac_set) {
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
    if (scpStrIsNullOrEmpty(obl[i].source_location_gid)) {
      throw '始发地不能为空'
    }
    if(common.is_field_exist($,obl[i].source_location_gid,"始发地")){
      throw '始发地'+obl[i].source_location_gid+'不存在或已停用'
    }
    if (scpStrIsNullOrEmpty(obl[i].dest_location_gid)) {
      throw '目的地不能为空'
    }
    if(common.is_field_exist($,obl[i].dest_location_gid,"目的地")){
      throw '目的地'+obl[i].dest_location_gid+'不存在'
    }
  }

  // 根据销售区域或EFLOW号，找到对应的成本中心
  var cost_center = '';
  var eflow_sale_zone_to_cost_flag = true;
  if (!scpStrIsNullOrEmpty(ob.eflow)) {
    // eflow号不为空时
    // var check_eflowto_cost_sql = "SELECT COSTCENTERCODE des from VW_OTM_DomesticTransApp@otm_to_bpm WHERE TASKID = trim('"+ ob.eflow +"')";
    var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('"+ ob.eflow +"')";
    var check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
    if (check_eflowto_cost_list.size() > 0) {
      eflow_sale_zone_to_cost_flag = false;
      cost_center = check_eflowto_cost_list[0].des;
    }
  }
  if (eflow_sale_zone_to_cost_flag) {
    //根据eflow号查询不到成本中心，或eflow号为空，则校验销售区域是否能找到对应的成本中心
    if (!scpStrIsNullOrEmpty(ob.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      //eFlow号为空时，销售区域不能为空
      if (scpStrIsNullOrEmpty(ob.eflow)) {
        if (scpStrIsNullOrEmpty(ob.sales_area)) {
          throw 'eflow号为空时，销售区域不能为空';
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
        if (sales_area_check_list[i].sou1 == ob.sales_area) {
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

  // 运输方式
  if (scpStrIsNullOrEmpty(ob.transport_mode)) {
    throw '运输方式不能为空'
  }else {
    // 订舱结果校验-海运且非FOB校验是否订舱完成
    if (ob.transport_mode == '2' && (ob.inco_term_gid != 'FOB' && ob.inco_term_gid != 'FCA')) {
      if (scpStrIsNullOrEmpty(ob.bl_no) && scpStrIsNullOrEmpty(ob.booking_no)) {
        throw '请先完成订舱委托'
      }
    }
  }

  return cost_center;
}

function returnSeaQuotatationFormValue(quotation_form,inco_term_gid) {
  if (quotation_form == '1') {
    return '招标';
  }else if (quotation_form == '2') {
    return '询价'
  }else if (quotation_form == '3') {
    return '约价'
  }else if (quotation_form == '5' && (inco_term_gid == 'EXW' || inco_term_gid == 'FOB' || inco_term_gid == 'FCA')) {
    return '指代'
  }else if (quotation_form == '4') {
    return '大表格'
  }else {
    return 'wrong'
  }
}

function bl_event_check($,aux,code,rows,type,item) {
  if (type=='interface'){
    rows=common.arrayList()
    rows.add(item)
  }
  var sort_map=get_event_sort_all($).get("sort_map")
  var label_map=get_event_sort_all($).get("label_map")
  if (code == 'booking_confirmed') {  //订舱确认
    if (scpStrIsNullOrEmpty(aux.event_date)){
      throw '订舱确认时间不能为空'
    }else if(scpStrIsNullOrEmpty(aux.inspection_number)){
      throw '船公司不能为空'
    }else if(scpStrIsNullOrEmpty(aux.bl_no)){
      throw '提单号不能为空'
    }else if(scpStrIsNullOrEmpty(aux.booking_no)){
      throw '订舱号不能为空'
    }
    var list=null
    var count=0
    var serv__location_xid=rows[0].serv__location_xid
    rows.forEach(function (row) {
      list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).findAll()
      if (list.length<=0){
        throw '订单号为'+row.order_base_gid+'的订单未生成订舱委托,不能订舱确认'
      }
      if (row.serv__location_xid==serv__location_xid){
        count++
      }
      if (row.status != 'new' && row.status != 'release_cancel'){
        throw '订单号为'+row.order_base_gid+'的状态必须为新建或者全部取消发放才能订舱确认'
      }
    })
    if (rows.length!=count){
      throw '承运商不同的订单不能一起订舱确认!'
    }
  }else if (code == 'customs_clearance') { //清关完成
    if (scpStrIsNullOrEmpty(aux.actual_clearance_time)) {
      throw '清关完成时间不能为空'
    }
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='empty_equipment_dispatched'){ //已提空箱
    //已提空箱校验
    if (rows.length>1&&(!scpStrIsNullOrEmpty(aux.container_no)||!scpStrIsNullOrEmpty(aux.lead_seal_number))){
      throw '箱号、封号不能批量录入!'
    }
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='truck_vehicle_dispatching'){ //派车
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='truck_arrive'){ //已到厂
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='truck_departure'){ //仓库已发货
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='truck_entry'){ //进港(起运港)
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='loaded_on_vessel'){ //装船完成
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='vessel_departure'){ //开船
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='vessel_arrival'){ //到达目的港
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='out_gate'){ //已提重箱
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='arrive_destination'){ //已到目的地
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='customer_signature'){ //仓库/客户签收
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }else if(code=='empty_committed'){ //已还箱
    rows.forEach(function (row) {
      if (sort_map.get(row.current_node) >= sort_map.get(code)){
        throw '更新的节点必须在'+label_map.get(row.current_node)+"之后"
      }
    })
  }
}


function bl_event_check_for_layout($,aux,code,rows) {
  if (code == 'booking_confirmed') {  //订舱确认
    if (scpStrIsNullOrEmpty(aux.event_date)){
      throw '订舱确认时间不能为空'
    }else if(scpStrIsNullOrEmpty(aux.inspection_number)){
      throw '船公司不能为空'
    }else if(scpStrIsNullOrEmpty(aux.m_vsl_voy)){
      throw '船名船次不能为空'
    }else if(scpStrIsNullOrEmpty(aux.bl_no)){
      throw '提单号不能为空'
    }else if(scpStrIsNullOrEmpty(aux.booking_no)){
      throw '订舱号不能为空'
    }else if(scpStrIsNullOrEmpty(aux.etd)){
      throw '预计开船时间不能为空'
    }else if(common.isNullOrEmpty(aux.destination_port_free_date)){
      throw '目的港免箱期不能为空'
    }else if(isNaN(aux.destination_port_free_date)){
      throw '目的港免箱期必须为数字'
    }else if(!common.isNullOrEmpty(aux.destination_port_free_date2) && isNaN(aux.destination_port_free_date2)){
      throw '目的港免堆期必须为数字'
    }else if(aux.destination_port_free_date<=0){
      throw '目的港免箱期必须大于0'
    }else if(scpStrIsNullOrEmpty(aux.estimated_pack_time)){
      throw '预计装箱时间不能为空'
    }else if(scpStrIsNullOrEmpty(aux.eta)){
      throw '预计到港时间不能为空'
    }
    var list=null
    var count=0
    var serv__location_xid=rows[0].serv__location_xid
    rows.forEach(function (row) {
      list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).orderBy("insert_date", "DESC").findAll("bl_event_code")
      /*if (list.length<=0){
        throw '订单号为'+row.order_base_gid+'的订单未生成订舱委托,不能订舱确认'
      }*/
      if (list.length){
        for (var j = 0; j < list.length; j++) {
          if(list[j].bl_event_code=='booking_cancel'){
            throw '订单号为'+row.order_base_gid+'的订单未生成订舱委托,不能订舱确认,请刷新后重试'
          }else if(list[j].bl_event_code=='booking_commission'){
            break;
          }
        }
      }else{
        throw '订单号为'+row.order_base_gid+'的订单未生成订舱委托,不能订舱确认,请刷新后重试'
      }
      if (row.serv__location_xid==serv__location_xid){
        count++
      }
      if (row.status != 'new' && row.status != 'release_cancel'){
        throw '订单号为'+row.order_base_gid+'的状态必须为新建或者全部取消发放才能订舱确认'
      }
      if (row.current_node!='booking_commission'){
        throw '订单号为'+row.order_base_gid+'的节点不为订舱委托,不能订舱确认'
      }
    })
    if (rows.length!=count){
      throw '承运商不同的订单不能一起订舱确认!'
    }
  }else if (code == 'customs_clearance') { //清关完成
    if (scpStrIsNullOrEmpty(aux.actual_clearance_time)) {
      throw '清关完成时间不能为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='vessel_arrival'){
        throw '订单号为'+row.order_base_gid+'的节点不为到达目的港,不能更新为清关完成节点'
      }
    })
  }else if(code=='truck_vehicle_dispatching'){ //派车
    if (common.isNullOrEmpty(aux.car_number)){
      throw '车牌号必填'
    }/*else if(_isVehicleNumber(aux.car_number)==false){
      throw '车牌号不符合规则'
    }*/
    if (common.isNullOrEmpty(aux.attribute_date2)){
      throw '预计提货时间必填'
    }
    rows.forEach(function (row) {
      if (!common.isNullOrEmpty(row.current_node)){
        throw '运单号为'+row.shipment_xid+'的节点不为空,不能更新为派车节点'
      }
    })
  }else if(code=='empty_equipment_dispatched'){ //已提空箱
    //已提空箱校验
    if (common.isNullOrEmpty(aux.container_no)){
      throw '箱号必填'
    }
    if (rows.length>1&&(!scpStrIsNullOrEmpty(aux.container_no)||!scpStrIsNullOrEmpty(aux.lead_seal_number))){
      throw '箱号、封号不能批量录入!'
    }
    rows.forEach(function (row) {
      if(row.parcel_zone.indexOf("国内")>=0){
        //国内没有已提空箱节点
        throw '运单号为'+row.shipment_xid+'的为国内运单,不能更新为已提空箱节点'
      }else{
        if (row.current_node!='truck_vehicle_dispatching'){
          throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已提空箱节点'
        }
      }
    })
  }else if(code=='truck_arrive'){ //已到厂
    if (common.isNullOrEmpty(aux.actual_arrival_time)){
      throw '实际到厂时间为空'
    }
    rows.forEach(function (row) {
      if(row.parcel_zone.indexOf("国内")>=0){
        //国内没有已提空箱节点
        if (row.current_node!='truck_vehicle_dispatching'){
          throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已到厂节点'
        }
      }else{
        if (row.current_node!='empty_equipment_dispatched' && row.attribute_number4!="1"){
          throw '运单号为'+row.shipment_xid+'的节点不为已提空箱,不能更新为已到厂节点'
        }
      }
    })
  }else if(code=='truck_departure'){ //仓库已发货
    if (common.isNullOrEmpty(aux.actual_delivery_time)){
      throw '实际发货时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='truck_arrive'){
        throw '运单号为'+row.shipment_xid+'的节点不为已到厂,不能更新为仓库已发货节点'
      }
    })
  }else if(code=='truck_entry'){ //进港(到目的地)
    if (common.isNullOrEmpty(aux.actual_dest_port_time)){
      throw '实际进港时间为空'
    }
    rows.forEach(function (row) {
      if (row.attribute_number4=='3'){
        if(!common.isNullOrEmpty(row.current_node)){
          throw '运单号为'+row.shipment_xid+'的节点不为空,不能更新为进港(到目的地)节点'
        }
      }else {
        if (row.current_node!='truck_departure'){
          throw '运单号为'+row.shipment_xid+'的节点不为仓库已发货,不能更新为进港(到目的地)节点'
        }
      }
    })
  }else if(code=='loaded_on_vessel'){ //装船完成
    if (common.isNullOrEmpty(aux.actual_shipment_time)){
      throw '实际装船完成时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='truck_entry'){
        throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为装船完成节点'
      }
    })
  }else if(code=='vessel_departure'){ //开船
    if (common.isNullOrEmpty(aux.actual_sail_time)){
      throw '实际开船时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='loaded_on_vessel'){
        throw '运单号为'+row.shipment_xid+'的节点不为装船完成,不能更新为开船节点'
      }
    })
  }else if(code=='vessel_arrival'){ //到达目的港
    if (common.isNullOrEmpty(aux.actual_arrive_port_time)){
      throw '实际到港时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='vessel_departure'){
        throw '运单号为'+row.shipment_xid+'的节点不为开船,不能更新为到达目的港节点'
      }
    })
  }else if(code=='out_gate'){ //已提重箱
    if (common.isNullOrEmpty(aux.destination_pickup_time)){
      throw '提重箱时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='customs_clearance'){
        throw '运单号为'+row.shipment_xid+'的节点不为清关完成,不能更新为已提重箱节点'
      }
    })
  }else if(code=='customs_clearance'){ //清关完成
    if (common.isNullOrEmpty(aux.actual_clearance_time)){
      throw '清关完成时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='vessel_arrival'){
        throw '运单号为'+row.shipment_xid+'的节点不为到达目的港,不能更新为清关完成节点'
      }
    })
  }else if(code=='customer_signature'){ //仓库/客户签收
    if (common.isNullOrEmpty(aux.customer_sign_time)){
      throw '签收时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='truck_departure'){
        throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为仓库/客户签收节点'
      }
    })
  }else if(code=='empty_committed'){ //已还箱
    if (common.isNullOrEmpty(aux.back_empty_box_time)){
      throw '实际还箱时间为空'
    }
    rows.forEach(function (row) {
      if (row.current_node!='out_gate'){
        throw '运单号为'+row.shipment_xid+'的节点不为已提重箱,不能更新为已还箱节点'
      }
    })
  }
}

//基础订单-修正基础订单数据
actions.correctObData = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=====correctObData=====rows=====" + rows);

  // 1、循环勾选的基础订单
  for (var i = 0; i < rows.length; i++) {
    // 2、分别查询基础订单对应的orl
    var ob_gid = rows[i].order_base_gid;
    var obl_list = $.queryService.select("order_base_line").eq("order_base_gid",ob_gid).findAll();
    for (var j = 0; j < obl_list.length; j++) {
      var obl_gid = obl_list[j].order_base_line_gid;
      var sql = "select nvl(SUM(orl.item_package_count),0) as orl_qty, nvl(sum(orl.PACKAGING_UNIT_COUNT),0) as orl_pallets from order_release_line orl where obl_gid = '"+ obl_gid +"'";
      var list = $.queryService.jdbcTemplate.queryForList(sql);
      if (list[0].orl_qty > 0) {
        // 3.1、根据数量调整
        if (list[0].orl_qty != obl_list[j].released_qty) {
          // 运输订单明细数量和已发放数量不一致，则以orl_qty为准
          $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",obl_gid).set("unreleased_qty",obl_list[j].qty-list[0].orl_qty).set("released_qty",list[0].orl_qty).set("unreleased_pallets",obl_list[j].pallets-list[0].orl_pallets).set("released_pallets",list[0].orl_pallets).update();
        }
      }else {
        // 3.2、无orl检查obl是否有已发放数量
        if (obl_list[j].released_qty != 0 || obl_list[j].released_pallets != 0) {
          // 回调
          $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",obl_gid).set("unreleased_qty",obl_list[j].qty).set("released_qty",0).set("unreleased_pallets",obl_list[j].pallets).set("released_pallets",0).update();
        }
      }
    }
    // 4、更新基础订单状态
    var check_sql = "SELECT SUM(QTY) as sum_qty,SUM(UNRELEASED_QTY) as sum_unreleased_qty FROM TRI_ORDER_BASE_LINE WHERE ORDER_BASE_GID = '"+ ob_gid +"'";
    var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
    if (check_list[0].sum_unreleased_qty == 0) {
      // 全部发放
      $.queryService.createUpdate("order_base").eq("order_base_gid",ob_gid).set("status","released").update();
    }else if (check_list[0].sum_qty > check_list[0].sum_unreleased_qty) {
      // 部分发放
      $.queryService.createUpdate("order_base").eq("order_base_gid",ob_gid).set("status","partial_released").update();
    }else {
      if (rows[i].status != 'new') {
        // 取消发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",ob_gid).set("status","release_cancel").update();
      }
    }
  }

  response.code = 'none';
  response.message = '操作成功';
}

//基础订单明细--批量更新
actions.oblBatchUpdatePanelSubmit = function($,namespace, request, response) {
  logmsg("=======oblBatchUpdatePanelSubmit========");
  // var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======aux========" + aux);
  var oblBatchUpdatePanel = aux.oblBatchUpdatePanel;
  var rows = aux.rows;
  logmsg("=======oblBatchUpdatePanel========" + oblBatchUpdatePanel);
  logmsg("=======rows========" + rows);
  var selectAll = aux.selectAll;
  var headrows = aux.headrows;
  logmsg("=======selectAll为========" + selectAll);
  logmsg("=======headrows========" + common.toJson(headrows));
  //校验勾选数据是否为一条
  /*if (scpListIsNullOrEmpty(rows)) {
    throw '请勾选基础订单明细进行操作'
  }else if (rows.size() > 1) {
    throw '请勾选一条基础订单明细进行操作'
  }*/
  var obl_gid_list=common.arrayList()
  var ob_gid_list=common.arrayList()
  rows.forEach(function (row) {
    obl_gid_list.add(row.order_base_line_gid)
  })
  headrows.forEach(function (head) {
    ob_gid_list.add(head.order_base_gid)
  })
  if (selectAll){
    //如果为全选,那么需要添加后面页的数据
    var linesDataOther = $.queryService.select("order_base_line_query").in("order_base_gid",ob_gid_list).notIn("order_base_line_gid",obl_gid_list).ne("scp_deleted","Y").findAll("order_base_line_gid");
    linesDataOther.forEach(function (lineData) {
      obl_gid_list.add(lineData.order_base_line_gid)
    })
  }
  logmsg("======明细gid列表为"+common.toJson(obl_gid_list))
  logmsg("======明细gid列表长度为"+obl_gid_list.length)
  //构造更新语句
  var update_map = common.hashMap();
  update_map.put("source_location_gid",common.isNullOrEmpty(oblBatchUpdatePanel.sour__location_xid)?null:"TRINA."+oblBatchUpdatePanel.sour__location_xid); //始发地
  update_map.put("dest_location_gid",common.isNullOrEmpty(oblBatchUpdatePanel.dest__location_xid)?null:"TRINA."+oblBatchUpdatePanel.dest__location_xid); //始发地
  // update_map.put("port_of_load_location_gid",oblBatchUpdatePanel.port_of_load_location_gid); //起运港

  var update = $.queryService.createUpdate("order_base_line").in("order_base_line_gid",obl_gid_list);
  for (var key in update_map) {
    if(update_map[key]!=null){
      update.set(key,update_map[key]);
    }
  }
  update.update();

  //返回信息
  response.code = "none";
  response.message = "修改成功";
}
//回退发货通知明细
actions.back_shipment_advice_lines = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  /*
  * 1.已发放数量不为0，说明已生成运输订单，不能回退
  * 2.回退逻辑：对应基础订单的总功率需要减去功率*Qty,总片数减去明细的qty，部分回退状态也要进行修改，如果没有明细直接删除此基础订单
  * 3.对应发货通知明细逻辑修改：更新对应的发放数量和已发放数量以及发货通知的状态和总功率、总片数
  * */
  //基础订单gid列表
  var order_base_gid_list = common.arrayList();
  //可能会删除的基础订单的id列表
  var order_base_gid_delete_list = common.arrayList();
  //发货通知gid列表
  var shipping_advice_gid_list = common.arrayList();
  var shipping_advice_line;
  var update_list=common.arrayList()
  var order_base_gid_map=common.hashMap()
  rows.forEach(function (row) {
    if (row.scp_deleted!='Y'){
      if(!common.isNullOrEmpty(order_base_gid_map.get(row.order_base_gid))){
        if(order_base_gid_map.get(row.order_base_gid).booking_status=='unbooking' && (order_base_gid_map.get(row.order_base_gid).status=='release_cancel' || order_base_gid_map.get(row.order_base_gid).status=='new') ){
          var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).orderBy("insert_date","DESC").findAll("bl_event_code");
          if (bl_event_list.length>0){
            for (var j = 0; j < bl_event_list.length; j++) {
              if(bl_event_list[j].bl_event_code=='booking_commission'){
                throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
              }else if(bl_event_list[j].bl_event_code=='booking_cancel'){
                break;
              }
            }
          }
        }else {
          throw row.order_base_gid+'订单已订舱或者已发放,不能回退'
        }
      }else{
        //没有此基础订单下的值
        var ob_list=$.queryService.select("order_base").eq("order_base_gid",row.order_base_gid).findAll("booking_status","status")
        order_base_gid_map.put(row.order_base_gid,ob_list[0])
        var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",row.order_base_gid).orderBy("insert_date","DESC").findAll("bl_event_code");
        if(order_base_gid_map.get(row.order_base_gid).booking_status=='unbooking' && (order_base_gid_map.get(row.order_base_gid).status=='release_cancel' || order_base_gid_map.get(row.order_base_gid).status=='new') ){
          if (bl_event_list.length>0){
            for (var k = 0; k < bl_event_list.length; k++) {
              if(bl_event_list[k].bl_event_code=='booking_commission'){
                throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
              }else if(bl_event_list[k].bl_event_code=='booking_cancel'){
                break;
              }
            }
          }
        }else {
          throw row.order_base_gid+'订单已订舱或者已发放,不能回退'
        }
      }
    }

    if(row.released_qty!=0){
      throw '已生成运输订单,不能回退!'
    }else{
      //1.添加基础订单gid列表
      order_base_gid_list.add("'"+row.order_base_gid+"'")
      order_base_gid_delete_list.add(row.order_base_gid)
      //2.添加发货通知gid列表
      shipping_advice_gid_list.add("'"+row.shipping_advice_gid+"'")
      //3.处理发货通知明细
      shipping_advice_line= $.queryService.select("shipping_advice_line").eq("shipping_advice_line_gid",row.shipping_advice_line_gid).findAll()[0]
      shipping_advice_line.released_qty-=row.qty
      shipping_advice_line.unreleased_qty+=row.qty
      shipping_advice_line.released_pallets-=row.pallets
      shipping_advice_line.unreleased_pallets+=row.pallets
      $.queryService.update("shipping_advice_line",shipping_advice_line,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
      //回退之后删除此基础订单明细
      $.queryService.delete("order_base_line").eq("order_base_line_gid",row.order_base_line_gid).execute()
    }
  })
  //1.基础订单头处理
  var sql="select order_base_gid,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty,sum(released_pallets) released_pallets,sum(unreleased_pallets) unreleased_pallets,sum(pallets) pallets,sum(qty*power) power " +
      "from tri_order_base_line where scp_deleted!='Y' and  order_base_gid in "+order_base_gid_list.toString().replace("[","(").replace("]",")")+ " group by order_base_gid"
  var datas=$.queryService.jdbcTemplate.queryForList(sql);
  update_list.clear()
  //如果没有明细直接删除此订单
  if (datas.length==0){
    $.queryService.delete("order_base").in("order_base_gid",order_base_gid_delete_list).execute()
  }
  datas.forEach(function (data) {
    if (data.qty==0){
      //订单全部回退，删除此订单
      $.queryService.delete("order_base_query").eq("order_base_gid",data.ORDER_BASE_GID).execute()
      $.queryService.delete("order_base_line").eq("order_base_gid",data.ORDER_BASE_GID).execute()
    }else if(data.qty.toString()>0){
      //没有全部回退
      if (data.qty.toString()==data.released_qty.toString()){
        //更新状态为全部发放
        data.status='released'
      }else if((parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString())) && data.released_qty.toString()>0){
        data.status='partial_released'
      }else if(data.released_qty.toString()==0){
        data.status='new'
      }
      data.total_mw = scpStrIsNullOrEmpty(data.power) ? 0 : (data.power/1000000).toFixed(4);
      update_list.add(data)
    }
  })
  //没有被删除，统一更新状态、总功率和总数量
  if (update_list.length>0) {
    $.queryService.batchUpdate("order_base", update_list, "status", 'qty', 'total_mw', 'power', 'pallets')
  }
  update_list.clear()
  //2.发货通知头处理
  sql="select shipping_advice_gid,nvl(sum(qty),0) qty ,nvl(sum(released_qty),0) released_qty,nvl(sum(unreleased_qty),0) unreleased_qty,sum(released_pallets) released_pallets,sum(unreleased_pallets) unreleased_pallets " +
      "from tri_shipping_advice_line where  scp_deleted!='Y' and shipping_advice_gid in "+shipping_advice_gid_list.toString().replace("[","(").replace("]",")")+ " group by shipping_advice_gid"
  datas=$.queryService.jdbcTemplate.queryForList(sql);
  datas.forEach(function (data) {
    if (data.released_qty.toString() == '0'){
      data.status='release_cancel'
    }else if(data.released_qty.toString() > '0' && (parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString()))){
      data.status='partial_released'
    }else if(data.released_qty.toString()==data.qty.toString()){
      data.status='released'
    }
    update_list.add(data)
  })
  //统一更新发货通知状态
  if (update_list.length>0) {
    $.queryService.batchUpdate("shipping_advice", update_list, "status",'released_qty','unreleased_qty')
  }
  response.code = "none";
  response.message = "回退成功";
}
// 添加至基础订单-打开panel
actions.add_to_order_base_open_panel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  var map = common.hashMap();
  var port = '';
  var port_gid = '';
  for (var i = 0; i < rows.length; i++) {
    if (!_isNullOrEmpty(rows[i].destination_port)) {
      port = rows[i].destination_port;
      port_gid = rows[i].destination_port_gid;
      break;
    }
  }
  if (port != '') {
    if (_isNullOrEmpty(port_gid)) {
      port_gid = 'TRINA.'+port;
    }
  }
  map.put("port",port);
  map.put("port_gid",port_gid);
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'add_to_order_base_panel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'add_to_order_base_panel.showDialog',
    'rawEventData': 'data'
  }))
}
//添加至基础订单
actions.add_to_order_base = function($,namespace, request, response) {
  // var rows = request.body.selectedRows;
  var aux = request.body.aux.add_to_order_base_panel
  var rows = request.body.aux.rows;

  if (_isNullOrEmpty(aux.order_base_xid)) {
    throw '请先选择基础订单'
  }

  var port = aux.port;
  var port_gid = _isNullOrEmpty(aux.port_gid) ? ('TRINA.'+port) : aux.port_gid;

  var update_list=common.arrayList()
  var shipping_advice_gid_list=common.arrayList()
  var order_type=null
  var customer=null
  var order_base_gid=$.queryService.select("order_base").eq("order_base_xid",aux.order_base_xid).findAll("order_base_gid","order_type","inco_term_gid","destination_port","port_of_dis_location_gid")[0]
  var obl_lines=$.queryService.select("order_base_line").eq("order_base_gid",order_base_gid.order_base_gid).findAll("order_base_gid","scp_deleted")
  var number=obl_lines.length
  var count=0
  logmsg("=======obl_lines"+common.toJson(obl_lines))
  obl_lines.forEach(function (line) {
    if (line.scp_deleted=='Y'){
      count++
    }
  })
  if (count==number){
    logmsg("=====需要更新发货通知gid")
    //表示此基础订单下的明细已经全部有删除标识,发货通知gid用新添加的明细的发货通知gid
    $.queryService.createUpdate("order_base").eq("order_base_xid", aux.order_base_xid)
        .set("shipping_advice_gid", rows[0].shipping_advice_gid).update()
  }
  rows.forEach(function (row) {
    if (!_isNullOrEmpty(port)) {
      row.destination_port = port;
      row.destination_port_gid = port_gid;
    }
    //1.校验发货通知明细是否可以发放
    //基础订单及其明细信息
    if (row.scp_deleted=='Y'){
      throw row.shipping_advice_line_xid+"已有删除标记,不能添加至基础订单"
    }
    var shipping_advice_and_lines=$.queryService.select("shipping_advice_query").eq("shipping_advice_gid",row.shipping_advice_gid).findAll("order_type","customer")[0]
    check_shipping_advice_to_order_base($,row,order_base_gid,shipping_advice_and_lines)
    order_type=shipping_advice_and_lines.order_type
    customer=shipping_advice_and_lines.customer
    // 23-02-24 gaoyang 计算发放托盘数
    var line_split = common.hashMap();
    for (var key in row) {
      line_split.put(key,row.get(key))
    }
    // && !_isNullOrEmpty(line_split.unreleased_pallets)
    if (!_isNullOrEmpty(line_split.unreleased_pallets) && !_isNullOrEmpty(line_split.qty_per_pallet) && line_split.unreleased_pallets>0 && line_split.qty_per_pallet>0) {
      logmsg("============row==========" + row)
      logmsg("============row.pallets======1====" + row.pallets)
      logmsg("============row.unreleased_pallets======1====" + row.unreleased_pallets)
      logmsg("============row.released_pallets======1====" + row.released_pallets)
      // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
      var multiple = Math.ceil(parseInt(line_split.unreleased_qty.toString())/parseInt(line_split.qty_per_pallet.toString())) //倍数-向上取整
      if (multiple >= line_split.unreleased_pallets) {
        // 若算出的托数，大于等于未发放托数，则托数全部发放
        row.unreleased_pallets = 0;
        row.released_pallets = line_split.pallets;
      }else {
        // 若算出的托数，小于未发放托数，则按倍数发放托数
        line_split.unreleased_pallets = multiple;
        row.unreleased_pallets = line_split.unreleased_pallets-multiple;
        row.released_pallets = line_split.released_pallets+multiple;
      }
    }
    logmsg("============row.pallets======2====" + row.pallets)
    logmsg("============row.unreleased_pallets======2====" + row.unreleased_pallets)
    logmsg("============row.released_pallets======2====" + row.released_pallets)

    var release_list = common.arrayList();
    release_list.add(line_split)
    common.createOrderBaseLine($,release_list,aux.order_base_xid,order_type,customer,number)
    //2.发货通知明细数据更新
    row.released_qty+=row.unreleased_qty
    row.unreleased_qty=row.qty-row.released_qty
    update_list.add(row)
    //4.添加发货通知gid列表
    shipping_advice_gid_list.add("'"+row.shipping_advice_gid+"'")
  })
  //插入基础订单明细
  //批量更新发货通知明细
  if (update_list.length>0){
    $.queryService.batchUpdate("shipping_advice_line", update_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
  }
  //基础订单头处理
  var sql="select order_base_gid,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty,sum(qty*power) power,sum(free_qty) free_qty,sum(pallets) pallets " +
      "from tri_order_base_line where scp_deleted!='Y' and order_base_gid = '"+order_base_gid.order_base_gid+ "' group by order_base_gid"
  var datas=$.queryService.jdbcTemplate.queryForList(sql);
  update_list.clear()
  datas.forEach(function (data) {
    if (data.qty.toString()==0){
      //订单全部回退，删除此订单
      $.queryService.delete("order_base_query").eq(data.ORDER_BASE_GID).execute()
    }else if(data.qty.toString()>0){
      //没有全部回退
      if (data.qty.toString()==data.released_qty.toString()){
        //更新状态为全部发放
        data.status='released'
      }else if((parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString())) && data.released_qty.toString()>0){
        data.status='partial_released'
      }else if(data.released_qty.toString()==0){
        data.status='new'
      }
      data.total_mw = scpStrIsNullOrEmpty(data.power) ? 0 : (data.power/1000000).toFixed(4);
      update_list.add(data)
    }
  })
  //没有被删除，统一更新状态、总功率和总数量
  if (update_list.length>0) {
    $.queryService.batchUpdate("order_base", update_list, "status", 'qty', 'total_mw', 'power', 'pallets', "free_qty");
  }
  update_list.clear()
  //发货通知头处理
  sql="select shipping_advice_gid,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty " +
      "from tri_shipping_advice_line where scp_deleted!='Y' and shipping_advice_gid in "+shipping_advice_gid_list.toString().replace("[","(").replace("]",")")+ " group by shipping_advice_gid"
  datas=$.queryService.jdbcTemplate.queryForList(sql);
  datas.forEach(function (data) {
    if (data.released_qty.toString()==0){
      data.status='release_cancel'
    }else if(data.released_qty.toString()>0 && (parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString()))){
      data.status='partial_released'
    }else if(data.released_qty.toString()==data.qty.toString()){
      data.status='released'
    }
    update_list.add(data)
  })
  //统一更新发货通知状态
  if (update_list.length>0) {
    $.queryService.batchUpdate("shipping_advice", update_list, "status",'released_qty','unreleased_qty')
  }
  response.code = "none";
  response.message = "添加成功";
}
//校验发货通知明细是否可以发放
function check_shipping_advice_to_order_base($,row,order_base_and_lines,shipping_advice_and_lines) {
  //发货通知及其明细
  if(common.isNullOrEmpty(shipping_advice_and_lines.order_type)){
    throw '发货通知订单类型为空，请检查;'
  }else{
    if (!shipping_advice_and_lines.order_type.equals(order_base_and_lines.order_type)){
      throw '发货通知订单类型和基础订单订单类型不一致，请检查;'
    }
  }
  if (row.inco_term_gid=='EXW'){
    throw '贸易条款为EXW不能发放;'
  }else if(!row.inco_term_gid==order_base_and_lines.inco_term_gid){
    throw '贸易条款和基础订单的贸易条款不一致，请检查;'
  }
  logmsg("=========row=======" + row);
  logmsg("=========row.destination_port_gid=======" + row.destination_port_gid);
  logmsg("=========order_base_and_lines=======" + order_base_and_lines);
  logmsg("=========order_base_and_lines.port_of_dis_location_gid=======" + order_base_and_lines.port_of_dis_location_gid);
  if (shipping_advice_and_lines.order_type.indexOf("海外")>=0 && row.destination_port_gid!=order_base_and_lines.port_of_dis_location_gid){
    throw '发货通知订单类型为海外,发货通知明细和基础订单的目的港不一致;'
  }
  if (common.isNullOrEmpty(row.unreleased_qty) ||row.unreleased_qty<=0){
    throw '发放数量大于0才可以发放'
  }
  if ((row.unreleased_qty+row.released_qty)>row.qty){
    throw '填写的发放数量不能大于未发放数量'
  }
}

//订舱委托-修改船期--打开panel
actions.changeShippingDateOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=====changeShippingDateOpenPanel=====rows=============" + rows)
  var row=rows.length==1?rows[0]:common.hashMap(
      "m_vsl_voy",null,
      "f_vsl_voy",null,
      "bl_no",null,
      "booking_no",null,
      "early_pickup_date",null,
      "etd",null,
      "actual_sail_time",null,
      "eta",null,
      "epo",null,
      "epc",null,
      "destination_port_free_date2",null,
      "f_eta",null,
      "f_etd",null,
      "f_atd",null
  )
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'changeShippingDatePanel',
    'value': row
  })
  response.appendData(common.arrayList({
    'rawEventName': 'changeShippingDatePanel.showDialog',
    'rawEventData': 'data'
  }))
}
//订舱委托--修改船期
actions.changeShippingDatePanelSubmit = function($,namespace, request, response) {
  logmsg("=======changeShippingDatePanelSubmit========");
  // var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======aux========" + aux);
  var changeShippingDatePanel = aux.changeShippingDatePanel;
  var rows = aux.rows;
  logmsg("=======changeShippingDatePanel========" + changeShippingDatePanel);
  logmsg("=======rows========" + rows);
  common.check_time_by_order($,changeShippingDatePanel)
  //校验勾选数据是否为一条
  if (scpListIsNullOrEmpty(rows)) {
    throw '请勾选订舱委托单进行操作'
  }
  if(rows.length>1){
    if (!common.isNullOrEmpty(changeShippingDatePanel.bl_no)){
      throw '提单号选中多条时不能修改'
    }
    if (!common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
      throw '托书号/订舱号选中多条时不能修改'
    }
  }
  if (rows.length==1){
    if (common.isNullOrEmpty(changeShippingDatePanel.bl_no) && common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
      throw '提单号和托书号/订舱号不能同时为空'
    }
  }

  //构造更新语句
  var update_map = common.hashMap();
  /* update_map.put("ship_name",changeShippingDatePanel.ship_name); //船名
   update_map.put("voyage_number",changeShippingDatePanel.voyage_number); //航次*/
  update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy); //船名船次
  update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy); //驳船船名船次
  update_map.put("bl_no",changeShippingDatePanel.bl_no); //提单号
  update_map.put("booking_no",changeShippingDatePanel.booking_no); //托书号/订舱号
  update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date); //预计提货时间
  update_map.put("etd",changeShippingDatePanel.etd); //预计开船时间
  update_map.put("actual_sail_time",changeShippingDatePanel.actual_sail_time); //实际开船时间
  update_map.put("eta",changeShippingDatePanel.eta); //预计到港时间
  update_map.put("epo",changeShippingDatePanel.epo); //预计开港时间
  update_map.put("epc",changeShippingDatePanel.epc); //预计截港时间
  update_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2); //目的港免堆期
  update_map.put("f_etd",changeShippingDatePanel.f_etd); //驳船预计开船时间
  update_map.put("f_eta",changeShippingDatePanel.f_eta); //驳船预计到港时间
  update_map.put("f_atd",changeShippingDatePanel.f_atd); //驳船实际开船时间



  //23-03-15 gaoyang 增加校验-订舱提单号不能重复
  if (!_isNullOrEmpty(changeShippingDatePanel.booking_no)) {
    var check_booking_no_sql = "select count(1) as countt from tri_order_base where booking_no = '"+ changeShippingDatePanel.booking_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
    logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
    var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
    if (check_booking_no_list[0].countt > 0) {
      throw '填写的托书号/订舱号['+ changeShippingDatePanel.booking_no +']已存在于其他基础订单'
    }
  }
  if (!_isNullOrEmpty(changeShippingDatePanel.bl_no)) {
    var check_bl_no_sql = "select count(1) as countt from tri_order_base where bl_no = '"+ changeShippingDatePanel.bl_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
    logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
    var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
    if (check_bl_no_list[0].countt > 0) {
      throw '填写的提单号['+ changeShippingDatePanel.bl_no +']已存在于其他基础订单'
    }
  }

  //更新基础订单
  logmsg("=======更新基础数据了========");
  /*var update = $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid);
  for (var key in update_map) {
    update.set(key,update_map[key]);
  }
  update.update();*/
  /*update_map.put("order_base_gid",rows[0].order_base_gid)
  update_map.put("inspection_number",rows[0].inspection_number)
  $.queryService.update("order_base",update_map,"m_vsl_voy","f_vsl_voy","bl_no","booking_no","early_pickup_date",
      "etd","actual_sail_time","eta","epo","epc","inspection_number")*/
  var ob_xid_str = '';
  var ob_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      ob_xid_str = rows[i].order_base_xid;
    }else {
      ob_xid_str = ob_xid_str + ',' + rows[i].order_base_xid;
    }
    ob_gid_list.add(rows[i].order_base_gid);
  }
  var update = $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list);
  var old_list=$.queryService.select("order_base").in("order_base_gid",ob_gid_list).findAll()
  for (var key in update_map) {
    if (ob_gid_list.size() > 1) {
      if (!_isNullOrEmpty(update_map[key])) {
        update.set(key,update_map[key]);
      }
    }else {
      update.set(key,update_map[key]);
    }
  }
  update.update();
  var new_list=$.queryService.select("order_base_query").in("order_base_gid",ob_gid_list).findAll()
  var re_push_list=common.arrayList()
  var shipping_date_log_list=common.arrayList()
  old_list.forEach(function (ol) {
    var shipping_date_log_map=common.hashMap()
    shipping_date_log_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy)
    shipping_date_log_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
    shipping_date_log_map.put("bl_no",changeShippingDatePanel.bl_no);
    shipping_date_log_map.put("booking_no",changeShippingDatePanel.booking_no);
    shipping_date_log_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
    shipping_date_log_map.put("etd",changeShippingDatePanel.etd);
    shipping_date_log_map.put("atd",changeShippingDatePanel.actual_sail_time);
    shipping_date_log_map.put("eta",changeShippingDatePanel.eta);
    shipping_date_log_map.put("epo",changeShippingDatePanel.epo);
    shipping_date_log_map.put("epc",changeShippingDatePanel.epc);
    shipping_date_log_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2);
    shipping_date_log_map.put("f_etd",changeShippingDatePanel.f_etd);
    shipping_date_log_map.put("f_eta",changeShippingDatePanel.f_eta);
    shipping_date_log_map.put("f_atd",changeShippingDatePanel.f_atd);
    shipping_date_log_map.put("order_base_gid",ol.order_base_gid);
    shipping_date_log_map.put("data_source","manual");
    var email_change_message=''
    new_list.forEach(function (nl) {
      if (nl.whether_subscribed=='1' && ol.order_base_gid==nl.order_base_gid && (ol.bl_no != nl.bl_no || ol.inspection_number!=nl.inspection_number)){
        re_push_list.add(nl)
      }
      if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no && ol.order_base_gid==nl.order_base_gid){
        //如果已推送cms并且更新的订舱号,更新推送标识为0
        logmsg("=====更新了订舱号")
        $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list).set("push_cms","0").set("feedback_status",null).update()
      }
      //判断哪些字段修改,更新对应的是否更新字段的值以及拼接邮件中的更新信息
      if (ol.order_base_gid==nl.order_base_gid){
        //同一单,开始判断
        var map=common.hashMap(
            "m_vsl_voy","船名船次",
            "f_vsl_voy","驳船船名船次",
            "bl_no","提单号",
            "booking_no","托数号/订舱号",
            "early_pickup_date","预计提货时间",
            "etd","预计开船时间",
            "actual_sail_time","实际开船时间",
            "eta","预计到港时间",
            "epo","预计开港时间",
            "epc","预计截港时间",
            "f_etd","驳船预计开船时间",
            "f_eta","驳船预计到港时间",
            "f_atd","驳船实际开船时间"
        )
        email_change_message=common.compare_change($,ol,nl,map,shipping_date_log_map)
        $.queryService.createUpdate("order_base").eq("order_base_gid",nl.order_base_gid).set("change_message",email_change_message).update()

        logmsg("===========更新记录为"+email_change_message)
        logmsg("===========更新map为"+common.toJson(update_map))
      }
    })
    shipping_date_log_map.put("change_message",email_change_message);
    shipping_date_log_list.add(shipping_date_log_map)
  })
  //调用发布订阅公共方法
  if (re_push_list.length){
    try {
      common.elaneOceanSubscribeCommon($, re_push_list)
    } catch (e) {
      logmsg("============批量更新修改重新发起订阅报错"+e)
    }
  }

  var order_release_list=$.queryService.select("order_release").in("ob_gid",ob_gid_list).findAll("ob_gid")
  if (order_release_list.length>0){
    //更新运输订单
    order_release_list.forEach(function (order) {
      var or_update_map = common.hashMap();
      or_update_map.put("loc_confirming_number",changeShippingDatePanel.m_vsl_voy);
      or_update_map.put("loc_number",changeShippingDatePanel.f_vsl_voy);
      or_update_map.put("attribute12",common.isNullOrEmpty(changeShippingDatePanel.bl_no)?changeShippingDatePanel.booking_no:changeShippingDatePanel.bl_no);
      or_update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
      or_update_map.put("attribute_date4",changeShippingDatePanel.etd); //预计开船时间
      var update = $.queryService.createUpdate("order_release").eq("ob_gid",order.ob_gid);
      for (var key in or_update_map) {
        if (rows.length==1){
          update.set(key,or_update_map[key]);
        }else{
          if (!common.isNullOrEmpty(or_update_map[key])){
            update.set(key,or_update_map[key]);
          }
        }
      }
      update.update();
    })
  }

  var shipment_list=$.queryService.select("shipment").in("order_base_gid",ob_gid_list).findAll("shipment_gid","attribute_date8")
  if (shipment_list.length>0){
    //更新运单
    //var update_list=common.arrayList()
    shipment_list.forEach(function (ship) {
      var or_update_map = common.hashMap();
      or_update_map.put("attribute8",changeShippingDatePanel.m_vsl_voy);
      or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
      or_update_map.put("attribute1",changeShippingDatePanel.bl_no);
      or_update_map.put("attribute12",changeShippingDatePanel.booking_no);
      or_update_map.put("attribute_date2",changeShippingDatePanel.early_pickup_date);
      or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
      or_update_map.put("attribute_date8_ori",ship.attribute_date8); //原预计到港时间
      or_update_map.put("attribute_date8",changeShippingDatePanel.eta); //预计到港时间
      or_update_map.put("shipment_gid",ship.shipment_gid); //运单号
      var update = $.queryService.createUpdate("shipment").eq("shipment_gid",ship.shipment_gid)
      for (var key in or_update_map) {
        if (rows.length==1){
          update.set(key,or_update_map[key]);
        }else{
          if (!common.isNullOrEmpty(or_update_map[key])){
            update.set(key,or_update_map[key]);
          }
        }
      }
      update.update();
      //update_list.add(or_update_map)
    })
    // $.queryService.batchUpdate("shipment", update_list,"attribute8","f_vsl_voy","attribute1","attribute12","attribute_date2","m_etd","attribute_date8","attribute_date8_ori")
  }

  //插入修改记录表
  logmsg("====修改记录表长度"+shipping_date_log_list.length)
  if(shipping_date_log_list.length){
    $.queryService.batchInsert("shipping_date_log",shipping_date_log_list);
  }


  // 触发更新eta超过三天预警
  common.overseaEtaChangeEmailSend($,null,ob_gid_list,null);

  var obs=$.queryService.select("order_base_query").in("order_base_gid",ob_gid_list).findAll()
  //重新触发报关同步接口
  var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
  obs.forEach(function (ob) {
    var shipment=$.queryService.select("shipment_query").eq("order_base_gid",ob.order_base_gid).findAll("shipment_gid")
    if (shipment.length){
      var list=common.arrayList()
      list.add(ob)
      var result=adapterProtocolService.outputs(null, "blInformationSync", list);
      var updateMjtPanel=common.hashMap()
      updateMjtPanel.put("total_count",ob.total_count)
      updateMjtPanel.put("total_weight",ob.total_weight)
      updateMjtPanel.put("jmt_file",ob.jmt_file)
      updateMjtPanel.put("total_volume",ob.total_volume)
      var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
      if(JSON.parse(result).Success==false){
        var message=JSON.parse(result).ErrorMessage.replaceAll("\\s*","")
        if (message.indexOf("订舱号已存在")<=0){
          logmsg("=====推送cms标识为"+ob.push_cms)
          logmsg("===========ob为"+common.toJson(ob))
        }
      }else{
        if (ob.change_message!=null && ob.change_message.indexOf("订舱号")>=0){
          //修改记录不为空才发送邮件
          //判断订舱号是否更新，更新发送邮件
          common.sendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,ob.push_cms,true,null,"修改船期",null,ob.change_message)
        }
      }
    }
  })

  //返回信息
  response.code = "none";
  response.message = "修改成功";
}

//订舱委托-查看船期修改你记录-打开panel
actions.ShippingDateLogOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  //构造panel的空数组数据
  var list=$.queryService.select("shipping_date_log").eq("order_base_gid",row.order_base_gid).orderBy("insert_date", "DESC").findAll();

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'ShippingDateLogOpenPanel',
    'value': {
      rows: list
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'ShippingDateLogOpenPanel.showDialog',
    'rawEventData': 'data'
  }))
}

//基础订单-按车次发放-打开panel
actions.obInlandReleaseToOrByModelOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=====obInlandReleaseToOrByModelOpenPanel=====rows=============" + rows)
  logmsg("=====obInlandReleaseToOrByModelOpenPanel=====aux=============" + aux)

  var linesData = aux.linesData;
  var map = common.hashMap();

  if (_isNullOrEmpty(linesData) || linesData.length <= 0) {
    var ob_gid_str = '';
    for (var i = 0; i < rows.length; i++) {
      if (i == 0) {
        ob_gid_str = "'" + rows[0].order_base_gid + "'";
      }else {
        ob_gid_str = ob_gid_str + ",'" + rows[i].order_base_gid + "'";
      }
    }
    var sql = "select * from tri_order_base_line where scp_deleted!='Y' and order_base_gid in ("+ ob_gid_str +")";
    logmsg("============sql=============" + sql)
    linesData = $.queryService.jdbcTemplate.queryForList(sql)
  }

  if (linesData.size() <= 0) {
    throw '根据勾选的基础订单，未查到明细数据，请刷新后重试'
  }else {
    for (var i = 0; i < linesData.length; i++) {
      if (linesData[i].unreleased_qty > 0 && linesData[0].type != linesData[i].type) {
        throw '操作的明细数据中，有多种产品，不能按车次发放'
      }
    }
  }
  var equipment_group_xid = rows[0].equipment__equipment_group_xid;
  var equipment_group_gid = rows[0].equipment_group_gid;
  var model_load_configQuery = $.queryService.select("model_load_configQuery").eq("packaged_item_xid",linesData[0].type).eq("equipment_group_xid",equipment_group_xid).findAll();
  var pallets_num = 0;
  if (model_load_configQuery.size() > 0) {
    pallets_num = model_load_configQuery[0].pallets;
  }
  map.put("packaged_item_xid",linesData[0].type);
  map.put("equipment_group_xid",equipment_group_xid);
  map.put("equipment_group_gid",equipment_group_gid);
  map.put("pallets",pallets_num);
  map.put("qty_per_pallets",0);

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'obInlandReleaseToOrByModelPanel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'obInlandReleaseToOrByModelOpenPanel1.showDialog',
    'rawEventData': 'data'
  }))
}

// 基础订单-按车次发放
actions.obReleaseToOrByModelSubmit = function($,namespace, request, response) {
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  logmsg("==========obReleaseToOrByModelSubmit========")
  var aux = request.body.aux;
  var rows = aux.rows;
  var type_check_map = common.hashMap();
  var obInlandReleaseToOrByModelPanel = aux.obInlandReleaseToOrByModelPanel;
  var linesData = aux.linesData;
  var selectAll = aux.selectAll;
  var obl_gid_str = '';
  // logmsg("===========aux==========" + aux);
  // logmsg("===========rows==========" + rows);
  // logmsg("===========obInlandReleaseToOrByModelPanel==========" + obInlandReleaseToOrByModelPanel);
  // logmsg("===========linesData==========" + linesData);

  // 1、校验所填数据是否有值
  var packaged_item_xid = obInlandReleaseToOrByModelPanel.packaged_item_xid;  //产品
  var equipment_group_xid = obInlandReleaseToOrByModelPanel.equipment_group_xid;  //车型
  var equipment_group_gid = obInlandReleaseToOrByModelPanel.equipment_group_gid;  //车型
  var pallets = obInlandReleaseToOrByModelPanel.pallets;  //托盘数
  var qty_per_pallets = obInlandReleaseToOrByModelPanel.qty_per_pallets;  //每托片数
  if (_isNullOrEmpty(packaged_item_xid)) {
    throw '产品不能为空，请勾选产品不为空的明细数据，再操作'
  }else if (_isNullOrEmpty(equipment_group_xid) || _isNullOrEmpty(equipment_group_gid)) {
    throw '车型不能为空'
  }else if (_isNullOrEmpty(pallets) || pallets == 0) {
    throw '托盘数未维护或未填写'
  }else if (pallets < 0) {
    throw '托盘数不能小于0'
  }

  if (rows.size() <= 0) {
    throw '请勾选基础订单后操作'
  }else if (rows.size() > 1) {
    throw '请勾选一条基础订单后操作'
  }else {
    // 23-02-15 gaoyang 校验是否需要订舱委托且是否订舱委托完成
    if (rows[0].booking_status == 'unbooking' || rows[0].booking_status == 'booking_commission' || _isNullOrEmpty(rows[0].booking_status)) {
      // 未订舱委托，则校验是否需要订舱委托--海运非FOB
      if (rows[0].inco_term_gid != 'FOB' && rows[0].inco_term_gid != 'FCA') {
        if (_isNullOrEmpty(rows[0].transport_mode)) {
          throw '基础订单['+ rows[0].order_base_xid +']未填写运输方式'
        }else {
          if (rows[0].transport_mode == '2' || rows[0].transport_mode == '3') {
            throw '基础订单['+ rows[0].order_base_xid +']未完成订舱委托'
          }
        }
      }
    }
    var booking_no_str = rows[0].bl_no;
    if (_isNullOrEmpty(booking_no_str)) {
      booking_no_str = rows[0].booking_no;
    }
    if (_isNullOrEmpty(booking_no_str)) {
      throw '基础订单['+ rows[0].order_base_xid +']的托书号/订舱号和提单号不能全部为空'
    }
    rows[0].booking_no_str = booking_no_str;
    if (_isNullOrEmpty(rows[0].early_pickup_date)) {
      throw '基础订单['+ rows[0].order_base_xid +']未填写预计提货时间'
    }
    rows[0].equipment_group_gid = equipment_group_gid;
    // 2、按托盘数分割明细数据
    logmsg("=====pallets===" + pallets)
    logmsg("=====linesData=======1===========" + linesData)
    // 2023-07-25 gaoyang 若勾选了全部明细，则重新获取明细数据
    if (selectAll) {
      var obl_gid_list = common.arrayList();
      for (var i = 0; i < linesData.length; i++) {
        obl_gid_list.add(linesData[i].order_base_line_gid);
      }
      var linesDataOther = $.queryService.select("order_base_line_query").eq("order_base_gid",rows[0].order_base_gid).notIn("order_base_line_gid",obl_gid_list).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      if (linesDataOther.length > 0) {
        linesData.addAll(linesDataOther);
      }
      logmsg("=====linesData.length=====2=====" + linesData.length);
    }
    if (linesData.size() <= 0) {
      // var sql = "select * from tri_order_base_line where order_base_gid = '"+ rows[0].order_base_gid +"' and unreleased_qty > 0";
      // logmsg("=============sql=============" + sql);
      // linesData = $.queryService.jdbcTemplate.queryForList(sql);
      var linesDataList = $.queryService.select("order_base_line").eq("order_base_gid",rows[0].order_base_gid).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      linesData = linesDataList;
    }
    logmsg("=====linesData=======2=========" + linesData)
    if (linesData.size() <= 0) {
      throw '根据勾选的基础订单，未查询到有效的基础订单明细'
    }else {
      for (var i = 0; i < linesData.length; i++) {
        if (linesData[i].scp_deleted=='Y'){
          throw "基础订单行号为"+linesData[i].order_base_line_xid+"的明细已存在删除标识,不能发放"
        }
        // 230508 gaoyang 组件无柜号发放校验逻辑增加--料件产品不能通过按车次发放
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
          if (item_type == "料件") {
            throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']为料件，不能按车次发放'
          }
        }else {
          if (linesData[i].item_type.indexOf("料件")>=0) {
            throw '基础订单['+ linesData[i].order_base_gid.toString().replace("TRINA.","") +']的产品['+ linesData[i].type +']为料件，不能按车次发放'
          }
        }
        // 组件无柜号不能发放
        if (_isNullOrEmpty(linesData[i].lot_no) && rows[0].order_type.indexOf("组件")>=0) {
          throw '组件业务，没有柜号的基础订单不能发放'
        }
        // if (obl_gid_str == '') {
        //   obl_gid_str = "'" + linesData[i].order_base_line_gid + "'";
        // }else {
        //   obl_gid_str = obl_gid_str+ ",'" + linesData[i].order_base_line_gid + "'";
        // }
        if (linesData[0].inco_term_gid != linesData[i].inco_term_gid) {
          throw '不能选择不同贸易条款的基础订单明细'
        }
        if (linesData[0].ac_set != linesData[i].ac_set) {
          throw '不能选择不同账套的基础订单明细'
        }

        if (_isNullOrEmpty(linesData[i].qty_per_pallet) || linesData[i].qty_per_pallet <= 0) {
          throw '勾选的基础订单明细['+ linesData[i].order_base_line_xid +']的每托片数为空或小于等于0，不能按车次发放'
        }
        if (_isNullOrEmpty(linesData[i].pallets) || linesData[i].pallets <= 0) {
          throw '勾选的基础订单明细['+ linesData[i].order_base_line_xid +']的托盘数为空或小于等于0，不能按车次发放'
        }
        if (_isNullOrEmpty(linesData[i].unreleased_pallets) || linesData[i].unreleased_pallets <= 0) {
          throw '勾选的基础订单明细['+ linesData[i].order_base_line_xid +']的未发放托盘数为空或小于等于0，不能按车次发放'
        }
        var multiple = linesData[i].unreleased_qty/linesData[i].qty_per_pallet;
        var multiple_ceil = Math.ceil(linesData[i].unreleased_qty/linesData[i].qty_per_pallet);
        if (multiple != multiple_ceil) {
          throw '勾选的基础订单明细['+ linesData[i].order_base_line_xid +']的发放数量不是每托片数的整数倍，不能按车次发放'
        }
        if (multiple > linesData[i].unreleased_pallets) {
          throw '根据勾选的基础订单明细['+ linesData[i].order_base_line_xid +']的发放数量,计算出的托盘数大于未发放托盘数，不能按车次发放'
        }
        var total_released_qty = linesData[i].unreleased_qty + linesData[i].released_qty;
        if (total_released_qty > linesData[i].qty) {
          throw '勾选的基础订单明细['+ linesData[i].order_base_line_xid +']，填写的发放数量不能大于未发放数量'
        }

        // 校验完成后，更新发放托数和发放片数
        $.queryService.createUpdate("order_base_line").eq("order_base_line_gid",linesData[i].order_base_line_gid).set("unreleased_qty",(linesData[i].qty-(linesData[i].released_qty+linesData[i].unreleased_qty))).set("released_qty",(linesData[i].released_qty+linesData[i].unreleased_qty)).set("unreleased_pallets",(linesData[i].pallets-(multiple+linesData[i].released_pallets))).set("released_pallets",(multiple+linesData[i].released_pallets)).update();
        linesData[i].unreleased_pallets = multiple;
      }
    }

    // var linesDataMap = splitLinesDateByPallet(pallets,linesData);
    var linesDataMap = common.splitLinesDateByPallet1(pallets,linesData);
    logmsg("=====linesDataMap===" + linesDataMap)
    curvalue = common.getCurvalue($);
    if (rows[0].order_type.indexOf("海外") >= 0) {
      // 海外操作
      curvalue = obOverseaReleaseToOrByModel($,rows[0],linesDataMap,curvalue);
    }else if (rows[0].order_type.indexOf("国内") >= 0) {
      // 国内操作
      curvalue = obInlandReleaseToOrByModel($,rows[0],linesDataMap,curvalue);
    }
    //2023-04-10 gaoyang 新增免费片数需求
    var orgid_str = '';
    for (var i = 0; i < linesData.length; i++) {
      var lineDataFree = linesData[i];

      var check_is_free_qty_sql = "select count(1) as countt from order_release_line where is_free_qty = 1 and obl_gid = '"+ lineDataFree.order_base_line_gid +"'";
      logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
      var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
      if (check_is_free_qty_list[0].countt <= 0) {
        if ((lineDataFree.unreleased_qty + lineDataFree.released_qty) == lineDataFree.qty) {
          if (!_isNullOrEmpty(lineDataFree.free_qty) && lineDataFree.free_qty > 0) {
            // 1、分别找到基础订单明细对应的某一条运输订单明细，并更新至免费片数、
            // 2、更新运输订单头上的免费片数字段
            var select_free_qty_sql = "select order_release_gid,order_release_line_gid,obl_gid from order_release_line where obl_gid = '"+ lineDataFree.obl_gid +"' order by insert_date desc";
            var select_free_qty_list = $.queryService.jdbcTemplate.queryForList(select_free_qty_sql);
            if (select_free_qty_list.size() > 0) {
              // 更新第一条的免费片数
              $.queryService.createUpdate("order_release_line").eq("order_release_line_gid",select_free_qty_list[0].order_release_line_gid).set("free_qty",lineDataFree.free_qty).set("is_free_qty",1).update();
              // 清空其他数据的免费片数
              $.queryService.createUpdate("order_release_line").eq("obl_gid",lineDataFree.obl_gid).ne("order_release_line_gid",select_free_qty_list[0].order_release_line_gid).set("free_qty",0).set("is_free_qty",0).update();
              for (var j = 0; j < select_free_qty_list.length; j++) {
                if (j == 0) {
                  orgid_str = "'" + select_free_qty_list[0].order_base_gid + "'";
                }else {
                  orgid_str = orgid_str + ",'" + select_free_qty_list[j].order_base_gid + "'";
                }
              }
            }
          }
        }
      }
    }
    // 更新头上的免费片数
    if (orgid_str != '') {
      var orgid_str_sql = "SELECT SUM(nvl(free_qty,0)) as sum_free_qty,order_release_gid FROM order_release_line WHERE order_release_gid in ("+ orgid_str +") group by order_release_gid";
      logmsg("======orgid_str_sql======" + orgid_str_sql);
      var orgid_str_list = $.queryService.jdbcTemplate.queryForList(orgid_str_sql);
      for (var i = 0; i < orgid_str_list.length; i++) {
        $.queryService.createUpdate("order_release").eq("order_release_gid",orgid_str_list[i].order_release_gid).set("free_qty",orgid_str_list[i].sum_frsum_free_qty).update();
      }
    }

    common.setCurvalue($,curvalue);

    // 更新基础订单状态及数量
    // if (obl_gid_str != '') {
    //   var update_obl_sql = "update tri_order_base_line set unreleased_qty = 0,released_qty = qty where order_base_line_gid in ("+ obl_gid_str +")";
    //   // logmsg("=========update_obl_sql==========" + update_obl_sql);
    //   $.queryService.jdbcTemplate.update(update_obl_sql);
    // }

    var check_sql = "SELECT SUM(QTY) as sum_qty,SUM(UNRELEASED_QTY) as sum_unreleased_qty FROM TRI_ORDER_BASE_LINE WHERE scp_deleted!='Y' and ORDER_BASE_GID = '"+ rows[0].order_base_gid +"'";
    // logmsg("=========check_sql==========" + check_sql);
    var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
    // logmsg("=========check_list==========" + check_list);
    // logmsg("=========check_list[0].sum_qty==========" + check_list[0].sum_qty);
    // logmsg("=========check_list[0].sum_unreleased_qty==========" + check_list[0].sum_unreleased_qty);
    if (check_list.size() < 0) {
      throw '出错，请联系管理员处理'
    }else {
      if (check_list[0].sum_unreleased_qty.toString() == '0') {
        // 全部发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid).set("status","released").update();
      }else if (parseFloat(check_list[0].sum_qty.toString()) > parseFloat(check_list[0].sum_unreleased_qty.toString())) {
        // 部分发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid).set("status","partial_released").update();
      }else {
        // 取消发放
        $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid).set("status","new").update();
      }
    }
  }

  response.code = 'none';
  response.message = '发放成功';
}

// 基础订单-按车次发放-海外
function obOverseaReleaseToOrByModel($,row,linesDataMap,curvalue) {
  logmsg("==========obOverseaReleaseToOrByModel========")
  var linesDataSplitListA = linesDataMap.linesDataSplitListA; //分别发放
  var linesDataSplitListB = linesDataMap.linesDataSplitListB; //合并发放
  logmsg("==========linesDataSplitListA.length========" + linesDataSplitListA.length);
  logmsg("==========linesDataSplitListB.length========" + linesDataSplitListB.length);
  var check_data = false;
  var check_map = common.hashMap();

  var head = row;
  head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
  head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
  head.f_etd = createTimeStr(head.f_etd);
  head.f_eta = createTimeStr(head.f_eta);
  head.m_etd = createTimeStr(head.m_etd);
  head.m_eta = createTimeStr(head.m_eta);
  head.arrange_date = createTimeStr(head.arrange_date);
  head.early_pickup_date = createTimeStr(head.early_pickup_date);

  var is_refnum = true;
  // 230602 gaoyang 检查参考号-TRINA.RATE_ORDER是否已存在
  if (!_isNullOrEmpty(head.booking_no_str)) {//attribute12
    var check_refnum_sql = "select count(1) as countt from ORDER_RELEASE_REFNUM where ORDER_RELEASE_REFNUM_QUAL_GID = 'TRINA.RATE_ORDER' and order_release_gid in (select order_release_gid from order_release where attribute12 = '"+ head.booking_no_str +"')";
    logmsg("=============check_refnum_sql===========" + check_refnum_sql);
    var check_refnum_list = $.queryService.jdbcTemplate.queryForList(check_refnum_sql);
    logmsg("=============check_refnum_list===========" + check_refnum_list);
    if (!_isNullOrEmpty(check_refnum_list[0].countt) && check_refnum_list[0].countt > 0) {
      is_refnum = false;
    }
  }

  if (linesDataSplitListA.size() > 0) {
    // 分别发放-类比按明细发放
    var cost_center = obSeaReleaseToBatchCheck($,head,linesDataSplitListA,check_map)
    for (var i = 0; i < linesDataSplitListA.length; i++) {
      if (i>0) {
        is_refnum = false;
      }
      var lineDataList = common.arrayList();
      lineDataList.add(linesDataSplitListA[i]);
      // 校验数据完整性并返回成本中心
      // 有未发放数量时，才发放
      if (linesDataSplitListA[i].unreleased_qty > 0) {
        // 1.2、插表
        var order_release_xid = createSeaOrderRelease($,head,cost_center,linesDataSplitListA[i],head.booking_no_str,curvalue,false);
        curvalue++;
        // 2、插入or物料中间表，用于FOB陆运和海外料件第二段费用查询成本中心
        if (head.order_release_type == '海外料件' || (head.transport_mode == '1' && head.inco_term_gid == 'FOB')) {
          // 23-02-09 gaoyang 产品取值从基础订单表头更改为基础订单明细
          // createSeaOrPackagedItem($,head.module_type,order_release_xid);
          createSeaOrPackagedItem($,linesDataSplitListA[i].type,order_release_xid);
        }
        // 3、插入OR状态和OR参考号
        createSeaOrStatausAndRefnum($,head,'TRINA.'+order_release_xid,is_refnum);
        // 4、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
        createSeaOrderReleaseLineAndPiRefnum($,lineDataList,order_release_xid);
        // 5、update 汇总行至OR重量体积,件数等
        var update_total_or_sql = "UPDATE ORDER_RELEASE SET"
            //          +" SET TOTAL_WEIGHT             = TOTAL_WEIGHT + NVL(P_D_TOTAL_WEIGHT, '0'),"
            //              +" TOTAL_WEIGHT_BASE        = NVL(TOTAL_WEIGHT_BASE, '0') + 0," //暂不处理
            //              +" TOTAL_VOLUME             = TOTAL_VOLUME + NVL(P_D_TOTAL_VOLUME, '0'),"
            //              +" TOTAL_VOLUME_BASE        = NVL(TOTAL_VOLUME_BASE, '0') + 0," //暂不处理
            +" TOTAL_ITEM_PACKAGE_COUNT = NVL(TOTAL_ITEM_PACKAGE_COUNT, '0') + NVL("+ linesDataSplitListA[i].unreleased_qty +", '0'),"
            //              +" TOTAL_NET_WEIGHT         = NVL(TOTAL_NET_WEIGHT, '0') + NVL(P_D_TOTAL_WEIGHT, '0'),"
            //              +" TOTAL_NET_WEIGHT_BASE    = NVL(TOTAL_NET_WEIGHT_BASE, '0') + 0," //暂不处理
            //              +" TOTAL_NET_VOLUME         = NVL(TOTAL_NET_VOLUME, '0') + NVL(P_D_TOTAL_VOLUME, '0'),"
            //              +" TOTAL_NET_VOLUME_BASE    = TOTAL_NET_VOLUME_BASE + 0," //暂不处理
            +" TOTAL_SHIP_UNIT_COUNT    = NVL(TOTAL_SHIP_UNIT_COUNT, '0') + NVL("+ linesDataSplitListA[i].unreleased_pallets +", '0'),"
            +" ATTRIBUTE_NUMBER1        = NVL(ATTRIBUTE_NUMBER1, '0') + NVL("+ linesDataSplitListA[i].unreleased_qty +", '0'),"
            //              +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL(P_D_ATTRIBUTE2, '0')"
            +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ ((linesDataSplitListA[i].unreleased_qty * linesDataSplitListA[i].power)/1000000).toFixed(4) +", '0')"
            +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
        $.queryService.jdbcTemplate.update(update_total_or_sql);
      }
    }
  }else {
    check_data = true;
  }

  if (linesDataSplitListB.size() > 0) {
    // 分别发放-类比按数量发放
    // 1、循环listB
    for (var i = 0; i < linesDataSplitListB.length; i++) {
      if (i>0) {
        is_refnum = false;
      }
      var list = linesDataSplitListB[i];

      var cost_center = obSeaReleaseToBatchCheck($,head,list,check_map)
      // 3.2、插表
      var order_release_xid = createSeaOrderRelease($,head,cost_center,list[0],head.booking_no_str,curvalue,false);
      curvalue++;
      // 4、插入or物料中间表，用于FOB陆运和海外料件第二段费用查询成本中心
      if (head.order_release_type == '海外料件' || (head.transport_mode == '1' && head.inco_term_gid == 'FOB')) {
        createSeaOrPackagedItem($,head.module_type,order_release_xid);
      }
      // 5、插入OR状态和OR参考号
      createSeaOrStatausAndRefnum($,head,'TRINA.'+order_release_xid,is_refnum);
      // 6、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
      createSeaOrderReleaseLineAndPiRefnum($,list,order_release_xid);
      // 7、记录托数和片数
      var pallets_count = 0;
      var qty_count = 0;
      var power_count = 0;
      for (var j = 0; j < list.length; j++) {
        // pallets_count = pallets_count + list[j].unreleased_pallets;
        // qty_count = qty_count + list[j].unreleased_qty;
        pallets_count = pallets_count + (_isNullOrEmpty(list[j].unreleased_pallets) ? 0 : list[j].unreleased_pallets);
        qty_count = qty_count + (_isNullOrEmpty(list[j].unreleased_qty) ? 0 : list[j].unreleased_qty);
        power_count = (_isNullOrEmpty(list[j].unreleased_qty) ? 0 : list[j].unreleased_qty) * (_isNullOrEmpty(list[j].power) ? 0 : list[j].power);
      }
      power_count = (power_count==0) ? 0 : (power_count/1000000).toFixed(4);
      // 8、update 汇总行至OR重量体积,件数等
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
          +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ power_count +", '0')"
          +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
      $.queryService.jdbcTemplate.update(update_total_or_sql);
    }
  }else {
    if (check_data) {
      throw '出错，请刷新后重试'
    }
  }
  return curvalue;
}
// 基础订单-按车次发放-国内
function obInlandReleaseToOrByModel($,row,linesDataMap,curvalue) {
  logmsg("==========obInlandReleaseToOrByModel========")
  var linesDataSplitListA = linesDataMap.linesDataSplitListA; //分别发放
  var linesDataSplitListB = linesDataMap.linesDataSplitListB; //合并发放
  logmsg("==========linesDataSplitListA.length========" + linesDataSplitListA.length);
  logmsg("==========linesDataSplitListB.length========" + linesDataSplitListB.length);
  var check_data = false;
  var check_map = common.hashMap();

  var head = row;
  head.estimated_pickup_time = createTimeStr(head.estimated_pickup_time);
  head.estimated_delivery_time = createTimeStr(head.estimated_delivery_time);
  head.arrange_date = createTimeStr(head.arrange_date);
  head.early_pickup_date = createTimeStr(head.early_pickup_date);

  if (linesDataSplitListA.size() > 0) {
    // 分别发放-类比按明细发放
    // 1、校验数据
    var cost_center = common.obInlandReleaseToBatchCheck($,head,linesDataSplitListA,check_map);
    // 2、循环生成
    for (var i = 0; i < linesDataSplitListA.length; i++) {
      var lineDataList = common.arrayList();
      lineDataList.add(linesDataSplitListA[i]);
      // 有未发放数量时，才发放
      if (linesDataSplitListA[i].unreleased_qty > 0) {
        // 1.2、插表
        var order_release_xid = common.createInlandOrderRelease($,head,cost_center,linesDataSplitListA[i],head.booking_no_str,curvalue,false);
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
            +" TOTAL_ITEM_PACKAGE_COUNT = NVL(TOTAL_ITEM_PACKAGE_COUNT, '0') + NVL("+ linesDataSplitListA[i].unreleased_qty +", '0'),"
            //              +" TOTAL_NET_WEIGHT         = NVL(TOTAL_NET_WEIGHT, '0') + NVL(P_D_TOTAL_WEIGHT, '0'),"
            //              +" TOTAL_NET_WEIGHT_BASE    = NVL(TOTAL_NET_WEIGHT_BASE, '0') + 0," //暂不处理
            //              +" TOTAL_NET_VOLUME         = NVL(TOTAL_NET_VOLUME, '0') + NVL(P_D_TOTAL_VOLUME, '0'),"
            //              +" TOTAL_NET_VOLUME_BASE    = TOTAL_NET_VOLUME_BASE + 0," //暂不处理
            +" TOTAL_SHIP_UNIT_COUNT    = NVL(TOTAL_SHIP_UNIT_COUNT, '0') + NVL("+ linesDataSplitListA[i].unreleased_pallets +", '0')," //托数
            +" ATTRIBUTE_NUMBER1        = NVL(ATTRIBUTE_NUMBER1, '0') + NVL("+ linesDataSplitListA[i].unreleased_qty +", '0'),"
            // +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL(P_D_ATTRIBUTE2, '0')"
            +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ ((linesDataSplitListA[i].unreleased_qty * linesDataSplitListA[i].power)/1000000).toFixed(4) +", '0')"
            +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
        $.queryService.jdbcTemplate.update(update_total_or_sql);
      }
    }
  }else {
    check_data = true;
  }

  if (linesDataSplitListB.size() > 0) {
    // 分别发放-类比按数量发放
    // 1、循环listB
    for (var i = 0; i < linesDataSplitListB.length; i++) {
      var list = linesDataSplitListB[i];
      // 2、校验数据
      var cost_center = common.obInlandReleaseToBatchCheck($,head,list,check_map);
      // 3、插表
      var order_release_xid = common.createInlandOrderRelease($,head,cost_center,list[0],head.booking_no_str,curvalue,false);
      curvalue++;
      // 4、插入OR状态
      common.createInlandOrStataus($,head,'TRINA.'+order_release_xid);
      // 5、构造运输订单明细 orl/su/sul 和 pi明细插入order_release_refnum
      common.createInlandOrderReleaseLineAndPiRefnum($,list,order_release_xid);
      // 记录托数和片数
      var pallets_count = 0;
      var qty_count = 0;
      var power_count = 0;
      for (var j = 0; j < list.length; j++) {
        // pallets_count = pallets_count + list[j].unreleased_pallets;
        // qty_count = qty_count + list[j].unreleased_qty;

        pallets_count = pallets_count + (_isNullOrEmpty(list[j].unreleased_pallets) ? 0 : list[j].unreleased_pallets);
        qty_count = qty_count + (_isNullOrEmpty(list[j].unreleased_qty) ? 0 : list[j].unreleased_qty);
        power_count = (_isNullOrEmpty(list[j].unreleased_qty) ? 0 : list[j].unreleased_qty) * (_isNullOrEmpty(list[j].power) ? 0 : list[j].power);
      }
      // 6、update 汇总行至OR重量体积,件数等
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
          +" ATTRIBUTE_NUMBER2        = NVL(ATTRIBUTE_NUMBER2, '0') + NVL("+ power_count +", '0')"
          +" WHERE ORDER_RELEASE_GID = 'TRINA."+ order_release_xid +"'";
      $.queryService.jdbcTemplate.update(update_total_or_sql);
    }
  }else {
    if (check_data) {
      throw '出错，请刷新后重试'
    }
  }
  return curvalue;
}

/*
if-listlength == 1，则add，break；
if-listlength > 1,
	if
	首+尾 > num 则 add尾，remove
	elseif
	首+尾 == num，则add首尾，remove
	else
	首+尾 < num，则
		if-list.length > 3
			if-尾+尾2 > num, add首尾，remove
			elseif-尾+尾2 = num, add尾+尾2，remove
			else-尾+尾2 < num
				if-首+尾+尾2 > num，add尾+尾2，remove
				elseif-首+尾+尾2 == num，add首+尾+尾2，remove
				else-首+尾+尾2 < num，add首+尾+尾2，remove
		else-listlength = 2，则add首尾，remove
*/
// 基础订单-按车次发放-按托盘拆分-颗粒度为三个明细
function splitLinesDateByPallet(pallets_number,linesData) {
  logmsg("==========splitLinesDateByPallet========")
  // logmsg("==========splitLinesDateByPallet====pallets_number====" + pallets_number)
  // logmsg("==========splitLinesDateByPallet====linesData====" + linesData)
  var linesDataMap = common.hashMap(); //切割后map
  var linesDataSplitListA = common.arrayList();  //切割后list-数量均为标准托盘
  var linesDataSplitListB = common.arrayList();  //切割后list-数量均小于标准托盘-组合

  var surplusLinesData = common.arrayList();  //托盘号小于标准托盘数的line
  var surplus_sum = 0;  //未匹配托盘数
  // 开始分割
  for (var i = 0; i < linesData.length; i++) {
    var line = linesData[i];
    // // 1、校验是否基础订单明细是否填写托盘数
    // if (_isNullOrEmpty(line.pallets) || line.pallets <= 0) {
    //   throw '基础订单明细['+ line.order_base_line_xid +']未填写托盘数，不能按车次发放'
    // }
    // 2、判断基础订单明细托盘数和标准托盘数大小，并按情况分割
    if (line.unreleased_pallets == pallets_number) {
      // 2.1、托盘数一致
      linesDataSplitListA.add(line);
    }else if (line.unreleased_pallets > pallets_number) {
      // 2.2、托盘数大于标准托盘数
      // 2.2.1、如果托盘数大于标准托盘数，则添加标准托盘数及对应的片数的line数据至切割后list
      logmsg("==========while1=========")
      while (line.unreleased_pallets > pallets_number) {
        // var line_split = line;
        var line_split = common.hashMap();
        for (var key in line) {
          line_split.put(key,line.get(key))
        }
        line_split.unreleased_pallets = pallets_number;
        line_split.unreleased_qty = pallets_number*line_split.qty_per_pallet;
        logmsg("==========line====1=====" + line)
        logmsg("==========line_split=========" + line_split)
        linesDataSplitListA.add(line_split);
        line.unreleased_pallets = line.unreleased_pallets - pallets_number;
        line.unreleased_qty = line.unreleased_qty - pallets_number*line_split.qty_per_pallet;
        logmsg("==========line====2=====" + line)
      }
      // 2.2.2、剩余未匹配标准托盘数的line数据
      if (line.unreleased_pallets == pallets_number) {
        linesDataSplitListA.add(line);
      }else {
        surplusLinesData.add(line);
        surplus_sum = surplus_sum + line.unreleased_pallets;
      }
    }else {
      // 2.3、托盘数小于标准托盘数
      surplusLinesData.add(line);
      surplus_sum = surplus_sum + line.unreleased_pallets;
    }
  }
  // 3、处理所有小于标准托盘数的line数据
  if (surplusLinesData.size() > 1) {
    // 3.1、数量大于1时，进行排序
    // logmsg("=========surplusLinesData====1=====" + surplusLinesData);
    sort(surplusLinesData);
    // logmsg("=========surplusLinesData====2=====" + surplusLinesData);
    // 3.1.1、循环处理所有数据-颗粒度为[最多三单明细]
    var while_count = 0;
    while (surplusLinesData.length > 0) {
      while_count++;
      // logmsg("===========while_count========" + while_count);
      var length = surplusLinesData.length;
      var list = common.arrayList();
      if (surplusLinesData.length == 1) {
        // I、需要处理的数据仅为一条时，直接添加即可，无需匹配标准托盘数
        var line = surplusLinesData[0];
        linesDataSplitListA.add(line);
        surplusLinesData.clear();
      }else {
        // II、需要处理的数据大于一条时，需要进行判断
        if (surplusLinesData[0].unreleased_pallets + surplusLinesData[length-1].unreleased_pallets > pallets_number) {
          // a、首尾相加大于标准托盘数时，直接add尾，然后remove、
          var line = surplusLinesData[length-1];
          linesDataSplitListA.add(line);
          surplusLinesData.remove(length-1);
        }else if ((surplusLinesData[0].unreleased_pallets + surplusLinesData[length-1].unreleased_pallets) == pallets_number) {
          // b、首尾相加等于标准托盘数时，直接add首尾，然后remove
          list.add(surplusLinesData[length-1]);
          list.add(surplusLinesData[0]);
          linesDataSplitListB.add(list);
          surplusLinesData.remove(length-1);
          surplusLinesData.remove(0);
        }else {
          // c、首尾相加小于标准托盘数
          if (surplusLinesData.length > 2) {
            // c.1、需要处理的条数大于2
            if (surplusLinesData[length-2].unreleased_pallets + surplusLinesData[length-1].unreleased_pallets > pallets_number) {
              // c.1.1、尾+尾2大于标准托盘数，则add首尾，然后remove
              list.add(surplusLinesData[length-1]);
              list.add(surplusLinesData[0]);
              linesDataSplitListB.add(list);
              surplusLinesData.remove(length-1);
              surplusLinesData.remove(0);
            }else if ((surplusLinesData[length-2].unreleased_pallets + surplusLinesData[length-1].unreleased_pallets) == pallets_number) {
              // c.1.2、尾+尾2==标准托盘数，则add尾尾2，然后remove
              list.add(surplusLinesData[length-1]);
              list.add(surplusLinesData[length-2]);
              linesDataSplitListB.add(list);
              surplusLinesData.remove(length-1);
              surplusLinesData.remove(length-2);
            }else {
              // c.1.3、尾+尾2小于标准托盘数
              if ((surplusLinesData[0].unreleased_pallets + surplusLinesData[length-2].unreleased_pallets + surplusLinesData[length-1].unreleased_pallets) > pallets_number) {
                // 1)、首+尾+尾2大于标准托盘数，则add尾尾2，然后remove
                list.add(surplusLinesData[length-1]);
                list.add(surplusLinesData[length-2]);
                linesDataSplitListB.add(list);
                surplusLinesData.remove(length-1);
                surplusLinesData.remove(length-2);
              }else {
                // 2)、首+尾+尾2小于等于标准托盘数，则add首尾尾2，然后remove
                list.add(surplusLinesData[length-1]);
                list.add(surplusLinesData[length-2]);
                list.add(surplusLinesData[0]);
                linesDataSplitListB.add(list);
                surplusLinesData.remove(length-1);
                surplusLinesData.remove(length-2);
                surplusLinesData.remove(0);
              }
            }
          }else {
            // c.2、需要处理的条数=2，直接add首尾，然后clear
            list.add(surplusLinesData[length-1]);
            list.add(surplusLinesData[0]);
            linesDataSplitListB.add(list);
            surplusLinesData.clear();
          }
        }
      }
    }
  }else if (surplusLinesData.size() == 1) {
    // 3.2、数量为1时直接add，无需其他操作
    linesDataSplitListA.add(surplusLinesData[0]);
  }
  // 返回分割好的明细数据
  linesDataMap.put("linesDataSplitListA",linesDataSplitListA);
  linesDataMap.put("linesDataSplitListB",linesDataSplitListB);
  return linesDataMap;
}

// 鸡尾酒排序算法for基础订单明细
function sort(arr) {
  var length = arr.length;
  // 记录右侧最后一次交换位置
  var lastRightExchangeIndex = 0;
  // 记录左侧最后一次交换位置
  var lastLeftExchangeIndex = 0;
  // 无序数列的右边界，每次比较只需要比到这里为止
  var rightSortBorder = length - 1;
  // 无序数列的左边界，每次比较只需要比到这里为止
  var leftSortBorder = 0;

  for (var i = 0; i < length / 2; i++) {
    var isSorted = true;
    for (var j = i; j < rightSortBorder; j++) {
      if (arr[j].unreleased_pallets > arr[j + 1].unreleased_pallets) {
        // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j+1];
        arr[j+1] = middle
        isSorted = false;
        lastRightExchangeIndex = j;
      }
    }
    rightSortBorder = lastRightExchangeIndex;
    if (isSorted) {
      break;
    }
    for (var j = length - i - 1; j > leftSortBorder; j--) {
      if (arr[j - 1].unreleased_pallets > arr[j].unreleased_pallets) {
        // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j-1];
        arr[j-1] = middle
        isSorted = false;
        lastLeftExchangeIndex = j;
      }
    }
    leftSortBorder = lastLeftExchangeIndex;
    if (isSorted) {
      break;
    }
  }
}
//运单--进度更新
actions.shipment_event_update = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  //更新运单和节点
  /*rows.forEach(function (row) {
    if (row.attribute_number4=='3'){//海运运单
      if (!(aux.bl_event_code=='truck_entry'||aux.bl_event_code=='loaded_on_vessel'||aux.bl_event_code=='vessel_departure'
      || aux.bl_event_code=='vessel_arrival'|| aux.bl_event_code=='out_gate' || aux.bl_event_code=='empty_committed' || aux.bl_event_code=='exception_feedback' )){
        throw '运单号'+row.shipment_xid+'为海运运单,不能更新公路节点'
      }
    }else if(row.attribute_number4=='2'){//公路运单
      if (!(aux.bl_event_code=='truck_vehicle_dispatching'||aux.bl_event_code=='empty_equipment_dispatched'||aux.bl_event_code=='truck_arrive'
          || aux.bl_event_code=='truck_departure'|| aux.bl_event_code=='truck_entry' || aux.bl_event_code=='exception_feedback')){
        throw '运单号'+row.shipment_xid+'为陆运运单,不能更新海运节点'
      }
    }else if(row.attribute_number4=='1'){//国内运单
      if (!(aux.bl_event_code=='truck_vehicle_dispatching'||aux.bl_event_code=='empty_equipment_dispatched'||aux.bl_event_code=='truck_arrive'
          || aux.bl_event_code=='truck_departure'|| aux.bl_event_code=='truck_entry' || aux.bl_event_code=='customer_signature' || aux.bl_event_code=='exception_feedback')){
        throw '运单号'+row.shipment_xid+'为国内运单,不能更新海运节点'
      }
    }
  })*/
  common.sp_update_progress($,rows,aux,"manual")

  //返回信息
  response.code = "none";
  response.message = "更新成功";
}
//基础订单更新公共方法
common.ob_update_progress=function($,rows,aux,data_source){
  // 构造更新数据
  var update_map = common.hashMap();

  if (scpStrIsNullOrEmpty(aux.bl_event_code)) {
    throw '请选择事件类型';
  }else if (aux.bl_event_code == 'booking_confirmed') { //订舱确认
    // 校验是否填写字段
    bl_event_check_for_layout($,aux,aux.bl_event_code,rows)
    update_map.put("m_vsl_voy",aux.m_vsl_voy); //船名船次
    update_map.put("f_vsl_voy",aux.f_vsl_voy); //驳船船名船次
    update_map.put("booking_no",aux.booking_no); //托书号/订舱号
    update_map.put("bl_no",aux.bl_no); //提单号
    update_map.put("etd",aux.etd); //预计开船时间
    update_map.put("eta",aux.eta); //预计到港时间
    update_map.put("epo",aux.epo); //预计开港时间
    update_map.put("epc",aux.epc); //预计截港时间
    update_map.put("f_etd",aux.f_etd); //驳船预计开船时间
    update_map.put("f_eta",aux.f_eta); //驳船预计到港时间

    update_map.put("booking_status","booking_completed"); //基础订单-订舱状态-订舱完成
    update_map.put("current_node",aux.bl_event_code); //基础订单-当前节点-订舱确认
    update_map.put("inspection_number",aux.inspection_number); //船公司
    if (!common.isNullOrEmpty(aux.destination_port_free_date)){
      update_map.put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
    }
    if (!common.isNullOrEmpty(aux.destination_port_free_date2)){
      update_map.put("destination_port_free_date2",aux.destination_port_free_date2); //目的港免堆期
    }
    if(!common.isNullOrEmpty(aux.estimated_pack_time)){
      //为空时不更新
      update_map.put("early_pickup_date",aux.estimated_pack_time); //预计装箱时间
    }
    update_map.put("booking_confirmation_remark",aux.remark); //备注

    if(rows.length>1 && aux.bl_event_code == 'booking_confirmed' ){
      /*if (!common.isNullOrEmpty(aux.bl_no)){
        throw '提单号选中多条时不能更新'
      }
      if (!common.isNullOrEmpty(aux.booking_no)){
        throw '托书号/订舱号选中多条时不能更新'
      }*/
      throw '订舱确认节点只能选择一条数据!'
    }
    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!_isNullOrEmpty(aux.booking_no)) {
      var check_booking_no_sql = "select count(1) as countt from tri_order_base where booking_no = '"+ aux.booking_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
      logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
      var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
      if (check_booking_no_list[0].countt > 0) {
        throw '填写的托书号/订舱号['+ aux.booking_no +']已存在于其他基础订单'
      }
    }
    if (!_isNullOrEmpty(aux.bl_no)) {
      var check_bl_no_sql = "select count(1) as countt from tri_order_base where bl_no = '"+ aux.bl_no +"' and order_base_gid <> '"+ rows[0].order_base_gid +"'";
      logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
      var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
      if (check_bl_no_list[0].countt > 0) {
        throw '填写的提单号['+ aux.bl_no +']已存在于其他基础订单'
      }
    }

  }else if (aux.bl_event_code == 'customs_clearance') {
    bl_event_check_for_layout($,aux,aux.bl_event_code,rows)
    update_map.put("current_node",aux.bl_event_code);  //节点更新
    update_map.put("actual_clearance_time",aux.actual_clearance_time);  //清关时间
  }

  // 记录基础订单号
  var ob_gid_list = common.arrayList();
  //海外组件运单列表
  var oversea_zj_list = common.arrayList();
  //节点明细map
  var bl_update_map=common.hashMap();
  rows.forEach(function (row) {
    ob_gid_list.add(row.order_base_gid)
  })
  if (aux.bl_event_code == 'booking_confirmed'){
    //订舱确认时,添加判断已推送并且更新提单号
    var ob_data=$.queryService.select("order_base").eq("order_base_gid",rows[0].order_base_gid).findAll("push_cms","bl_no","booking_no")[0]
    var confirm_list=$.queryService.select("bl_event").eq("order_base_gid",rows[0].order_base_gid).eq("bl_event_code","booking_confirmed").orderBy("insert_date",false).findAll()
    if(((ob_data.push_cms=="1"||ob_data.push_cms=="4") && aux.booking_no!=ob_data.booking_no) || (confirm_list.length>0 && confirm_list[0].booking_no!=aux.booking_no)){
      $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid).set("push_cms","0").set("feedback_status",null).update()
    }

  }
  var update = $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
  for (var key in update_map) {
    update.set(key,update_map.get(key))
  }
  update.update();
  // 循环基础订单list进行处理
  for (var i = 0; i < rows.length; i++) {
    // 1、分别插入事件表
    if(aux.bl_event_code == 'booking_confirmed'){
      bl_update_map.put("fob",rows[i].servprov_gid);
      bl_update_map.put("fob_code",scpStrIsNullOrEmpty(rows[i].servprov_gid)?null:($.queryService.select("location").eq("location_gid",rows[i].servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",rows[i].servprov_gid).findAll("location_xid")[0].location_xid:null));
      bl_update_map.put("port_of_departure",rows[i].port_of_load_location_gid);
      bl_update_map.put("port_of_load_location_gid",scpStrIsNullOrEmpty(rows[i].port_of_load_location_gid)?null:($.queryService.select("location").eq("location_gid",rows[i].port_of_load_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",rows[i].port_of_load_location_gid).findAll("location_xid")[0].location_xid:null));
      bl_update_map.put("destination_port",rows[i].port_of_dis_location_gid);
      bl_update_map.put("destination_port_code",scpStrIsNullOrEmpty(rows[i].port_of_dis_location_gid)?null:($.queryService.select("location").eq("location_gid",rows[i].port_of_dis_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",rows[i].port_of_dis_location_gid).findAll("location_xid")[0].location_xid:null));
      bl_update_map.put("inspection_number",rows[i].inspection_number);
      bl_update_map.put("scac",scpStrIsNullOrEmpty(rows[i].inspection_number)?null:($.queryService.select("location").eq("location_gid",rows[i].inspection_number).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",rows[i].inspection_number).findAll("location_xid")[0].location_xid:null));
      bl_update_map.put("m_vsl_voy",aux.m_vsl_voy);
      bl_update_map.put("f_vsl_voy",aux.f_vsl_voy);
      bl_update_map.put("bl_no",aux.bl_no);
      bl_update_map.put("booking_no",aux.booking_no);
      bl_update_map.put("destination_port_free_date",aux.destination_port_free_date);
      bl_update_map.put("estimated_pack_time",aux.estimated_pack_time);
      bl_update_map.put("etd",aux.etd);
      bl_update_map.put("eta",aux.eta);
      bl_update_map.put("epo",aux.epo);
      bl_update_map.put("epc",aux.epc);
      bl_update_map.put("business_type","3");
      if(rows[i].order_type=='海外组件' && rows[i].transport_mode!='3' ){
        oversea_zj_list.add(rows[i].order_base_gid)
      }
    }else if(aux.bl_event_code == 'customs_clearance'){
      bl_update_map.put("actual_clearance_time",aux.actual_clearance_time);
      bl_update_map.put("business_type","3");
    }
    bl_update_map.put("order_base_gid",rows[i].order_base_gid);
    bl_update_map.put("data_source",data_source);
    bl_update_map.put("identify",$.userName);
    bl_update_map.put("bl_event_code",aux.bl_event_code);
    bl_update_map.put("event_date",common.now());
    $.queryService.insert("bl_event",bl_update_map);
    // 发送发货通知反馈接口
    if (aux.bl_event_code == "customs_clearance") {
      // 清关完成取清关完成时间
      common.shipping_advice_transport_feedback_send($,rows,"",aux.bl_event_code,"",aux.actual_clearance_time);
    }else {
      common.shipping_advice_transport_feedback_send($,rows,"",aux.bl_event_code,"",common.now());
    }
    // 2、记录基础订单号
    //ob_gid_list.add(rows[i].order_base_gid);
  }
  /*//判断船公司和提单号是否修改
  var re_order_list=common.arrayList()
  var database_ob_list= $.queryService.select("order_base").in("order_base_gid",ob_gid_list).findAll()
  database_ob_list.forEach(function (ob) {
      if (ob.bl_no!=aux.bl_no || ob.inspection_number!=aux.inspection_number){
        //提单号或船公司修改
        re_order_list.add(ob)
      }
  })
  if (re_order_list.length){
    //重新发布订阅
    try {
      common.elaneOceanSubscribeCommon($, re_order_list)
    } catch (e) {

    }
  }*/
  // 更新节点数据
  /*var update = $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
  for (var key in update_map) {
    update.set(key,update_map.get(key))
  }
  update.update();*/

  var message=""
  //海外组件并且非空运订舱确认时调用【公路+海运】订阅接口
  /*if(oversea_zj_list.length>0){
    var update_list=$.queryService.select("order_base").in("order_base_gid",oversea_zj_list).findAll()
    try {
      common.elaneOceanSubscribeCommon($, update_list)
    } catch (e) {
      logmsg("=======订阅调用失败"+e)
      message+=e
    }
  }*/
  /*if (aux.bl_event_code == 'booking_confirmed'){
    //订舱确认给关务发送邮箱
    logmsg("==========给关务发送订舱确认邮箱开始")
    common.sendEmailToCustomsAffairs($,rows,aux)
  }*/
  return message

}
//运单更新公共方法
common.sp_update_progress=function($,rows,aux,data_source){

  // 构造更新数据
  var update_map = common.hashMap();
  var sort_map=get_event_sort_all($).get("sort_map")
  sort_map.put(null,-1)
  if (scpStrIsNullOrEmpty(aux.bl_event_code)) {
    throw '请选择事件类型';
  }else if (aux.bl_event_code == 'truck_vehicle_dispatching') { //派车
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("attribute11",aux.car_number);  //车牌号
    update_map.put("attribute9",aux.driver); //司机
    update_map.put("attribute10",aux.driver_tel); //司机电话
    update_map.put("attribute_date2",aux.attribute_date2); //预计提货时间
  }else if (aux.bl_event_code == 'empty_equipment_dispatched') { //已提空箱
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("attribute13",aux.container_no);  //箱号
    update_map.put("attribute16",aux.lead_seal_number); //封号
    update_map.put("empty_container_address",aux.empty_container_address); //提箱地点
    update_map.put("empty_container_finish_time",aux.estimated_pickup_time); //提箱时间
  }else if (aux.bl_event_code == 'truck_arrive') { //已到厂
    update_map.put("current_node",aux.bl_event_code);
    update_map.put("actual_arrival_factory_time",aux.actual_arrival_time);  //实际到厂时间
  }else if (aux.bl_event_code == 'truck_departure') { //仓库已发货
    update_map.put("current_node",aux.bl_event_code);
    update_map.put("attribute_date3",aux.actual_delivery_time);  //实际发货时间
  }else if (aux.bl_event_code == 'truck_entry') { //进港(到目的地)
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("attribute_date5",aux.actual_dest_port_time);  //实际进港时间
  }else if (aux.bl_event_code == 'loaded_on_vessel') { //装船完成
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("actual_shipment_time",aux.actual_shipment_time);  //实际装船完成时间
  }else if (aux.bl_event_code == 'vessel_departure') { //开船
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("m_atd",aux.actual_sail_time);  //实际开船时间
  }else if (aux.bl_event_code == 'vessel_arrival') { //到达目的港
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("attribute_date9",aux.actual_arrive_port_time);  //实际到港时间
  }else if (aux.bl_event_code == 'customs_clearance') { //清关完成
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("actual_clearance_time",aux.actual_clearance_time);  //清关完成时间
  }else if (aux.bl_event_code == 'out_gate') { //已提重箱
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("destination_pickup_time",aux.destination_pickup_time);  //提重箱时间
  }else if (aux.bl_event_code == 'customer_signature') { //仓库/客户签收
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("customer_sign_time",aux.customer_sign_time);  //签收时间
    update_map.put("pod_file",aux.pod_file);  //pod文件
  }else if (aux.bl_event_code == 'empty_committed') { //已还箱
    update_map.put("current_node",aux.bl_event_code);  //当前节点
    update_map.put("back_empty_box_time",aux.back_empty_box_time);  //还空箱时间
  }else if (aux.bl_event_code == 'exception_feedback') { //异常反馈
    //update_map.put("current_node",aux.bl_event_code);  //当前节点
  }
  // 校验是否填写字段
  bl_event_check_for_layout($,aux,aux.bl_event_code,rows);
  //先对运单根据基础订单号分组
  var map = rows.stream().collect(Collectors.groupingBy(function (row) {
    return row.order_base_gid==null?"":row.order_base_gid
  }));
  var interface_list=common.arrayList()
  map.forEach(function (key,rows) {
    // 记录运单号
    var shipment_gid_list = common.arrayList();
    var update_sp_flag=true;
    var insert_event_flag=true;
    for (var i = 0; i < rows.length; i++) {
      update_sp_flag=true;
      insert_event_flag=true;
      var event_update_map = common.hashMap();
      // 1、分别插入事件表(根据节点不同，节点信息不同)
      if(aux.bl_event_code == 'empty_equipment_dispatched'){//已提空箱
        event_update_map.put("car_number",rows[i].attribute11);
        event_update_map.put("driver",rows[i].attribute9);
        event_update_map.put("driver_tel",rows[i].attribute10);
        event_update_map.put("container_no",aux.container_no);
        event_update_map.put("lead_seal_number",aux.lead_seal_number);
        event_update_map.put("pickup_empty_box_time",aux.estimated_pickup_time);
        event_update_map.put("pickup_empty_box_place",aux.empty_container_address);
        event_update_map.put("remark",rows[i].attribute14);
      }else if(aux.bl_event_code == 'truck_vehicle_dispatching'){ //派车
        event_update_map.put("car_number",aux.car_number);
        event_update_map.put("driver",aux.driver);
        event_update_map.put("driver_tel",aux.driver_tel);
        event_update_map.put("early_pickup_date",aux.attribute_date2);
      }else if(aux.bl_event_code == 'truck_arrive'){ //已到厂
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_arrival_time",aux.actual_arrival_time);
      }else if(aux.bl_event_code == 'truck_departure'){ //仓库已发货
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_delivery_time",aux.actual_delivery_time);
      }else if(aux.bl_event_code == 'truck_entry'){ //进港(起运港)
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_dest_port_time",aux.actual_dest_port_time);
      }else if(aux.bl_event_code == 'loaded_on_vessel'){ //装船完成
        event_update_map.put("event_date",common.now());
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_shipment_time",aux.actual_shipment_time);
      }else if(aux.bl_event_code == 'vessel_departure'){ //开船
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_sail_time",aux.actual_sail_time);
      }else if(aux.bl_event_code == 'vessel_arrival'){ //到达目的港
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_arrive_port_time",aux.actual_arrive_port_time);
      }else if(aux.bl_event_code == 'customs_clearance'){ //清关完成
        event_update_map.put("actual_clearance_time",aux.actual_clearance_time);
      }else if(aux.bl_event_code == 'out_gate'){ //已提重箱
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("destination_pickup_time",aux.destination_pickup_time);
      }else if(aux.bl_event_code == 'arrive_destination'){ //已到目的地
        event_update_map.put("actual_dest_port_time",aux.arrive_dest_time);
      }else if(aux.bl_event_code == 'customer_signature'){ //仓库/客户签收
        event_update_map.put("customer_sign_time",aux.customer_sign_time);
      }else if(aux.bl_event_code == 'empty_committed'){ //已还箱
        event_update_map.put("back_empty_box_time",aux.back_empty_box_time);
      }else if(aux.bl_event_code == 'exception_feedback'){ //异常反馈
        event_update_map.put("shipment_gid",rows[i].shipment_gid);
        event_update_map.put("exception_type",aux.exception_type);
        event_update_map.put("exception_description",aux.exception_description);
        event_update_map.put("exception_image_addr",aux.exception_image_addr);
      }
      //补充公共节点信息
      event_update_map.put("order_base_gid",rows[i].order_base_gid);
      event_update_map.put("bl_event_code_simple",aux.bl_event_code);
      event_update_map.put("bl_event_code",aux.bl_event_code);
      event_update_map.put("event_date",common.now());
      //如果是异常反馈节点,不更新运单信息
      if (aux.bl_event_code == 'exception_feedback'){
        update_sp_flag=false
        //记录异常反馈信息
        $.queryService.insert("exception",event_update_map);
      }else{
        //不是异常反馈信息需要插入节点明细,补充公共节点信息
        event_update_map.put("data_source",data_source);
        event_update_map.put("business_type",rows[i].attribute_number4);
        event_update_map.put("identify",$.userName);
        event_update_map.put("shipment_gid",rows[i].shipment_gid);
        if (insert_event_flag){
          $.queryService.insert("ship_event",event_update_map);
        }
      }
      //记录要更新的运单号
      if (update_sp_flag){
        shipment_gid_list.add(rows[i].shipment_gid);
        if (aux.bl_event_code == 'truck_entry' || (aux.bl_event_code == 'empty_equipment_dispatched' && rows[i].attribute_number4=="2") || (aux.bl_event_code == 'truck_vehicle_dispatching' && rows[i].attribute_number4=="2")){
          //如果为进港节点需要查对应的海运或者陆运运单
          var order_release_gid=$.queryService.select("order_movement").eq("shipment_gid",rows[i].shipment_gid).find()
          var other_shipment_gid=$.queryService.select("order_movement_query").eq("order_release_gid",order_release_gid.order_release_gid).ne("shipment_gid",rows[i].shipment_gid).ne("sm__attribute_number4","4").find()
          //添加对应的海运/陆运单号
          //logmsg("========对应的陆运或海运运单号为"+other_shipment_gid.shipment_gid)
          //获取所有节点的排序信息
          //var sort_map=get_event_sort_all($).get("sort_map")
          if(!common.isNullOrEmpty(other_shipment_gid) && !common.isNullOrEmpty(other_shipment_gid.shipment_gid)){
            //如果对应的海运/陆运单号不为空并且节点在当前要更新的节点之前则添加到要更新的列表中
            if(aux.bl_event_code == 'truck_entry'){
              var current_node= $.queryService.select("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).find("current_node")
              if (sort_map.get(current_node.current_node)< sort_map.get(aux.bl_event_code)){
                shipment_gid_list.add(other_shipment_gid.shipment_gid);
              }
            }else if(aux.bl_event_code == 'empty_equipment_dispatched'){
              //如果为已提空箱则把箱号、封号、提箱地点、提箱时间赋值给海运运单
              shipment_gid_list.add(other_shipment_gid.shipment_gid);
              //$.queryService.createUpdate("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).set("attribute13",aux.container_no ).set("attribute16",aux.lead_seal_number).set("empty_container_address",aux.empty_container_address).set("empty_container_finish_time",aux.estimated_pickup_time).update()
            }else if(aux.bl_event_code == 'truck_vehicle_dispatching'){
              //$.queryService.createUpdate("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).set("attribute11",aux.car_number).set("attribute9",aux.driver).set("attribute10",aux.driver_tel).set("plan_arrival_time",aux.plan_arrival_time).update()
              shipment_gid_list.add(other_shipment_gid.shipment_gid);
            }
          }
        }
        //更新节点为派车或者已提空箱,记录更新日志
        if(aux.bl_event_code == 'truck_vehicle_dispatching' || aux.bl_event_code == 'empty_equipment_dispatched'){
          var insert_log_map=common.hashMap(
              "shipment_gid",rows[i].shipment_gid,
              "attribute11",aux.car_number,
              "attribute9",aux.driver,
              "attribute10",aux.driver_tel,
              "attribute13",aux.container_no,
              "attribute16",aux.lead_seal_number,
              "empty_container_finish_time",aux.estimated_pickup_time,
              "empty_container_address",aux.empty_container_address
          )
          $.queryService.insert("bs_dispatch_change_log",insert_log_map);
        }
      }
    }
    if (shipment_gid_list.length>0){
      //要更新节点的运单列表
      var total_list=$.queryService.select("shipment_query").in("shipment_gid",shipment_gid_list).findAll("shipment_gid","is_outgoing")
      //可以更新车牌号、集装箱号、铅封号的运单号列表
      var shipment_gid_list_all=common.arrayList()
      //因为wms出库结果为是的所以不可以更新车牌号、集装箱号、铅封号的运单号列表(但可以正常更新除这三个字段之外的信息)
      var shipment_gid_list_part=common.arrayList()
      total_list.forEach(function (total) {
        if (total.is_outgoing=="1"){
          shipment_gid_list_part.add(total.shipment_gid)
        }else{
          shipment_gid_list_all.add(total.shipment_gid)
        }
      })
      //批量更新运单
      if (shipment_gid_list_all.length){
        var update = $.queryService.createUpdate("shipment").in("shipment_gid",shipment_gid_list_all)
        for (var k in update_map) {
          if (k=="attribute11"){
            //更新车牌号时,同时更新对应订单的车牌号
            common.update_or_attribute19($,shipment_gid_list_all,update_map[k])
          }
          update.set(k,update_map.get(k))
        }
        update.update();
      }
      if (aux.bl_event_code == 'truck_vehicle_dispatching' && shipment_gid_list.length==1 && aux.attribute_date2){
        //国内运单修改派车节点,且更新了预计提货日期
        common.update_attribute_date4($,shipment_gid_list[0])
      }
      if(shipment_gid_list_part.length){
        var update_part=$.queryService.createUpdate("shipment").in("shipment_gid",shipment_gid_list_part)
        for (var k in update_map) {
          if (!(k =='attribute11' || k =='attribute13' || k =='attribute16')){
            update_part.set(k,update_map.get(k))
          }
        }
        update_part.update();
      }
      var shipment_list=$.queryService.select("shipment_query").in("shipment_gid",shipment_gid_list).findAll()
      shipment_list.forEach(function (item) {
        //如果为派车或者已提空箱节点并且为运单类型为1或3,自动触发装车计划接口
        if((aux.bl_event_code == 'truck_vehicle_dispatching' || aux.bl_event_code == 'empty_equipment_dispatched' ) && (item.attribute_number4=='1' || item.attribute_number4=='3')){
          interface_list.add(item)
        }
      })
      //判断是否要更新基础订单,如果基础订单为空直接跳过
      if(!common.isNullOrEmpty(key)){
        //根据节点查找其他的运单来判断是否要更新基础订单
        var list=null
        if (aux.bl_event_code == 'truck_entry'){//进港节点
          list=$.queryService.select("shipment").eq("order_base_gid",key).notIn("shipment_gid",shipment_gid_list).ne("attribute_number4","4").findAll("current_node")
        }else if(aux.bl_event_code == 'truck_vehicle_dispatching' || aux.bl_event_code == 'empty_equipment_dispatched' || aux.bl_event_code =='truck_arrive' ||
            aux.bl_event_code == 'truck_departure'){ //公路节点
          list=$.queryService.select("shipment").eq("order_base_gid",key).notIn("shipment_gid",shipment_gid_list).in("attribute_number4","1,2").findAll("current_node")
        }else if(aux.bl_event_code =='loaded_on_vessel' || aux.bl_event_code == 'vessel_departure' || aux.bl_event_code =='vessel_arrival' || aux.bl_event_code == 'empty_committed'
            || aux.bl_event_code == 'out_gate'|| aux.bl_event_code == 'customs_clearance'){ //海运节点
          list=$.queryService.select("shipment").eq("order_base_gid",key).notIn("shipment_gid",shipment_gid_list).in("attribute_number4","3,1").findAll("current_node")
        }else if(aux.bl_event_code == 'customer_signature'){//仓库客户签收节点只有国内运单
          list=$.queryService.select("shipment").eq("order_base_gid",key).notIn("shipment_gid",shipment_gid_list).eq("attribute_number4","1").findAll("current_node")
        }
        if (aux.bl_event_code == 'empty_equipment_dispatched'){//已提空箱
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"estimated_empty_pickup_time",aux.estimated_pickup_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'truck_arrive'){//已到厂
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_pack_time",aux.actual_arrival_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'truck_departure'){//仓库已发货
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"attribute_date3",aux.actual_delivery_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'truck_entry'){//进港(起运港)
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_arrival_time",aux.actual_dest_port_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'loaded_on_vessel'){//装船完成
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_shipment_time",aux.actual_shipment_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'vessel_departure'){//开船
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_sail_time",aux.actual_sail_time,event_update_map,sort_map,data_source)
        }else if(aux.bl_event_code == 'vessel_arrival'){//到达目的港
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_arrive_port_time",aux.actual_arrive_port_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'out_gate'){//已提重箱
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"estimated_pickup_time",aux.destination_pickup_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'empty_committed'){//已还箱
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"estimated_return_box_time",aux.back_empty_box_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'truck_vehicle_dispatching'){//派车
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"plan_arrival_time",aux.plan_arrival_time,event_update_map,sort_map)
        }else if(aux.bl_event_code == 'customs_clearance'){//清关完成
          common.check_whether_update_order_base($,list,key,aux.bl_event_code,"actual_clearance_time",aux.actual_clearance_time,event_update_map,sort_map)
        }
      }
    }
  })
  if (interface_list.length){
    //执行装车计划接口和公路订阅接口
    logmsg("=============派车组件需要调用装车计划和公路订阅接口的参数为:"+common.toJson(interface_list))
    try {
      common.resolve_loading_plan_result($, interface_list)
      logmsg("========调用公路订阅接口的参数为"+common.toJson(interface_list))
      /*var subscrib_list=common.arrayList();
      interface_list.forEach(function (item) {
        if(item.attribute_number4 == "1"){
          //国内的运单才调用公路订阅接口
          subscrib_list.add(item)
        }
      })*/
      //common.elaneRoadSubscribeCommon($, interface_list)
    } catch (e) {
      logmsg("============派车组件需要调用装车计划和公路订阅接口报错信息为"+e)
    }

  }
}

//运单进度更新提供给接口使用的公共方法
common.sp_update_progress_for_interface=function($,rows,data_source){
  //记录节点明细
  var ship_event_list = common.arrayList();

  var update_sp_flag=true;
  var insert_event_flag=true;

  var sort_map=get_event_sort_all($).get("sort_map")
  sort_map.put(null,-1)
  //对运单遍历
  logmsg("=======要更新的运单列表之前为"+common.toJson(rows))
  for (var i = 0; i < rows.length; i++) {
    // 构造更新数据
    var update_map = common.hashMap();
    //同一个基础订单号的运单
    var sp_list=$.queryService.select("shipment_query").eq("order_base_gid",rows[i].order_base_gid).findAll()
    logmsg("=======同一个基础订单号的运单为"+common.toJson(sp_list))
    //查询该运单对应的海运运单或公路运单号
    var sql = "SELECT SHIPMENT_GID FROM ORDER_MOVEMENT om2 WHERE ORDER_RELEASE_GID =(SELECT ORDER_RELEASE_GID FROM ORDER_MOVEMENT om WHERE SHIPMENT_GID ='"+rows[i].shipment_gid+"') and om2.shipment_gid!= '"+rows[i].shipment_gid+"'"
    var other_shipment_gid_list = $.queryService.jdbcTemplate.queryForList(sql);
    var other_shipment_gid=other_shipment_gid_list.length>0?other_shipment_gid_list[0].SHIPMENT_GID:null
    var other_current_node_list =$.queryService.select("shipment_query").eq("shipment_gid",other_shipment_gid).findAll("current_node")
    var other_current_node=other_current_node_list.length>0?other_current_node_list[0].current_node:null
    logmsg("=======对应海运/公路单运单运单号为"+other_shipment_gid)
    logmsg("=======对应海运/公路单运单的节点为"+other_current_node)
    update_sp_flag=true;
    insert_event_flag=true;
    //明细声明
    var lines=rows[i].traceDetails
    logmsg("=======该运单号为:"+rows[i].shipment_gid)
    logmsg("=======该运单号节点明细为:"+common.toJson(lines))
    // 1、分别插入事件表(根据节点不同，节点信息不同)
    for (var j = 0; j <lines.length ; j++) {
      var event_update_map = common.hashMap();
      var aux=lines[j]
      event_update_map.put("container_status",aux.container_status);
      event_update_map.put("elane_event_code",aux.elane_event_code);
      event_update_map.put("event_type",aux.event_type);
      event_update_map.put("location_code",aux.location_code);
      event_update_map.put("location_name",aux.location_name);
      event_update_map.put("time_type",aux.time_type);
      event_update_map.put("event_status",aux.event_status);
      logmsg("=======该节点aux为:"+common.toJson(aux))
      if (aux.bl_event_code == 'empty_equipment_dispatched'){//已提空箱
        event_update_map.put("car_number",rows[i].attribute11);
        event_update_map.put("driver",rows[i].attribute9);
        event_update_map.put("driver_tel",rows[i].attribute10);
        event_update_map.put("container_no",aux.container_no);
        event_update_map.put("lead_seal_number",aux.lead_seal_number);
        event_update_map.put("pickup_empty_box_time",aux.estimated_pickup_time);
        event_update_map.put("pickup_empty_box_place",aux.empty_container_address);
        event_update_map.put("remark",rows[i].attribute14);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("attribute13",aux.container_no);  //箱号
        if(!common.isNullOrEmpty(aux.lead_seal_number)){
          update_map.put("attribute16",aux.lead_seal_number); //封号
        }
        update_map.put("empty_container_address",aux.empty_container_address); //提箱地点
        update_map.put("empty_container_finish_time",aux.estimated_pickup_time); //提箱时间
      }else if(aux.bl_event_code == 'truck_vehicle_dispatching'){ //派车
        event_update_map.put("car_number",aux.car_number);
        event_update_map.put("driver",aux.driver);
        event_update_map.put("driver_tel",aux.driver_tel);
        event_update_map.put("early_pickup_date",_isNullOrEmpty(aux.early_pickup_date)?null:aux.early_pickup_date);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("attribute11",aux.car_number);  //车牌号
        update_map.put("attribute9",aux.driver); //司机
        update_map.put("attribute10",aux.driver_tel); //司机电话
        update_map.put("attribute_date2",aux.early_pickup_date); //预计提货时间
      }else if(aux.bl_event_code == 'truck_arrive'){ //已到厂
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_arrival_time",aux.actual_arrival_time);
        update_map.put("current_node",aux.bl_event_code);
        update_map.put("actual_arrival_factory_time",aux.actual_arrival_time);  //实际到厂时间
      }else if(aux.bl_event_code == 'truck_departure'){ //仓库已发货
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_delivery_time",aux.actual_delivery_time);
        update_map.put("current_node",aux.bl_event_code);
        update_map.put("attribute_date3",aux.actual_delivery_time);  //实际发货时间
      }else if(aux.bl_event_code == 'truck_entry'){ //进港(起运港)
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_dest_port_time",aux.actual_dest_port_time);
        event_update_map.put("image",aux.dest_image_addr);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("attribute_date5",aux.actual_dest_port_time);  //实际进港时间
      }else if(aux.bl_event_code == 'loaded_on_vessel'){ //装船完成
        event_update_map.put("event_date",common.now());
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_shipment_time",aux.actual_shipment_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("actual_shipment_time",aux.actual_shipment_time);  //实际装船
      }else if(aux.bl_event_code == 'vessel_departure'){ //开船
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_sail_time",aux.actual_sail_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("m_atd",aux.actual_sail_time);  //实际开船时间
      }else if(aux.bl_event_code == 'vessel_arrival'){ //到达目的港
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("actual_arrive_port_time",aux.actual_arrive_port_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("attribute_date9",aux.actual_arrive_port_time);  //实际到港时
      }else if(aux.bl_event_code == 'out_gate'){ //已提重箱
        event_update_map.put("container_no",rows[i].attribute13);
        event_update_map.put("destination_pickup_time",aux.destination_pickup_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("destination_pickup_time",aux.destination_pickup_time);  //提重箱时间
      }else if(aux.bl_event_code == 'customs_clearance'){ //清关完成
        event_update_map.put("actual_clearance_time",aux.actual_clearance_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("actual_clearance_time",aux.actual_clearance_time);  //清关完成时间
      }else if(aux.bl_event_code == 'arrive_destination'){ //已到目的地
        event_update_map.put("actual_dest_port_time",aux.arrive_dest_time);
        event_update_map.put("image",_isNullOrEmpty(aux.image)?null:aux.image);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("arrive_dest_time",aux.arrive_dest_time);  //实际到达时间
      }else if(aux.bl_event_code == 'customer_signature'){ //仓库/客户签收
        event_update_map.put("customer_sign_time",aux.customer_sign_time);
        event_update_map.put("sign_number",_isNullOrEmpty(aux.sign_number)?null:aux.sign_number);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("customer_sign_time",aux.customer_sign_time);  //签收时间
        update_map.put("pod_file",aux.pod_file);  //pod文件
      }else if(aux.bl_event_code == 'empty_committed'){ //已还箱
        event_update_map.put("back_empty_box_time",aux.back_empty_box_time);
        event_update_map.put("is_second_pass",_isNullOrEmpty(aux.is_second_pass)?null:aux.is_second_pass);
        event_update_map.put("longitude",_isNullOrEmpty(aux.longitude)?null:aux.longitude);
        event_update_map.put("latitude",_isNullOrEmpty(aux.latitude)?null:aux.latitude);
        event_update_map.put("addr_description",_isNullOrEmpty(aux.addr_description)?null:aux.addr_description);
        event_update_map.put("remark",_isNullOrEmpty(aux.remark)?null:aux.remark);
        update_map.put("current_node",aux.bl_event_code);  //当前节点
        update_map.put("back_empty_box_time",aux.back_empty_box_time);  //还空箱时间
      }else if(aux.bl_event_code == 'exception_feedback'){ //异常反馈
        event_update_map.put("shipment_gid",rows[i].shipment_gid);
        event_update_map.put("exception_type",aux.exception_type);
        event_update_map.put("exception_description",aux.exception_description);
        event_update_map.put("exception_image_addr",aux.exception_image_addr);
        //update_map.put("current_node",aux.bl_event_code);  //当前节点
      }
      if (data_source!="follow_interface" && data_source!="fob_interface"){
        bl_event_check($,aux,aux.bl_event_code,rows,'interface',rows[i]);
      }
      logmsg("=======运单号为"+rows[i].shipment_gid+"的更新运单map为"+common.toJson(update_map))
      logmsg("=======运单号为"+rows[i].shipment_gid+"的节点map为"+common.toJson(event_update_map))
      event_update_map.put("business_type",rows[i].attribute_number4);
      /*if (event_update_map.get("business_type")=='2'){
        logmsg("=======运单号为"+rows[i].shipment_gid+"的运单类型"+event_update_map.get("business_type"))
        //如果为公路节点
        if (rows[i].user_defined1_icon_gid=='TRINA.BS_CANCEL' || rows[i].current_node=='truck_entry'){
          update_sp_flag=false;
        }
        if (aux.bl_event_code == 'truck_entry'){
          var current_flag=false
          sp_list.forEach(function (sp) {
            if (sp.attribute13==rows[i].attribute13 && sp.attribute_number4=='3' && sp.user_defined1_icon_gid=='TRINA.BS_CONFIRMED'){
              current_flag=true
            }
          })
          //并且节点为进港
          /!*var list= $.queryService.select("shipment")
          if(rows[i].attribute13==null){
            list.isNull("attribute13")
          }else{
            list.eq("attribute13",rows[i].attribute13)
          }
          if(rows[i].order_base_gid==null){
            list.isNull("order_base_gid")
          }else{
            list.eq("order_base_gid",rows[i].order_base_gid)
          }
          list=list.eq("attribute_number4","3").findAll("user_defined1_icon_gid")*!/
          if (current_flag){
            update_sp_flag=true;
          }

        }
      }else if(event_update_map.get("business_type")=='3'){
        //海运节点
        var current_flag=false
        sp_list.forEach(function (sp) {
          if (sp.attribute13==rows[i].attribute13 && sp.attribute_number4=='3' && sp.user_defined1_icon_gid=='TRINA.BS_CONFIRMED'){
            current_flag=true
          }
        })
        /!*var list= $.queryService.select("shipment")
        if(rows[i].attribute13==null){
          list.isNull("attribute13")
        }else{
          list.eq("attribute13",rows[i].attribute13)
        }
        if(rows[i].order_base_gid==null){
          list.isNull("order_base_gid")
        }else{
          list.eq("order_base_gid",rows[i].order_base_gid)
        }
        list=list.eq("attribute_number4","3").findAll("user_defined1_icon_gid")*!/
        //能查到且不为确认状态
        if (current_flag){
          update_sp_flag=false;
          insert_event_flag=false;
        }else{
          update_sp_flag=true;
          insert_event_flag=true;
        }
      }*/
      logmsg("=======运单号为"+rows[i].shipment_gid+"的运单是否更新为"+update_sp_flag)
      logmsg("=======运单号为"+rows[i].shipment_gid+"的运单是否插入节点明细为"+insert_event_flag)
      event_update_map.put("order_base_gid",rows[i].order_base_gid);
      event_update_map.put("bl_event_code_simple",aux.bl_event_code);
      event_update_map.put("bl_event_code",aux.bl_event_code);
      event_update_map.put("event_date",common.now());
      if (aux.bl_event_code == 'exception_feedback'){
        update_sp_flag=false
        $.queryService.insert("exception",event_update_map);
      }else{
        event_update_map.put("data_source",data_source);
        event_update_map.put("identify","TRINA.EDI");
        event_update_map.put("shipment_gid",rows[i].shipment_gid);
        if (insert_event_flag){
          ship_event_list.add(event_update_map)
        }
      }
      //更新运单信息
      if(update_sp_flag){
        var shipment_gid_list=common.arrayList()
        shipment_gid_list.add(rows[i].shipment_gid)
        logmsg("=======判断后要更新的运单列表为"+common.toJson(shipment_gid_list))
        //获取所有节点的排序信息
        logmsg("=======更新前的运单节点顺序为"+sort_map.get(rows[i].current_node))
        logmsg("=======要更新的节点顺序为"+sort_map.get(aux.bl_event_code))
        var new_current_node=$.queryService.select("shipment_query").eq("shipment_gid",rows[i].shipment_gid).findAll("current_node")
        if(sort_map.get(new_current_node[0].current_node) > sort_map.get(aux.bl_event_code)){
          //如果要更新的节点在运单当前节点之前,那么不更新该运单节点
          update_map.put("current_node",new_current_node[0].current_node);  //当前节点
        }
        /*
                if (aux.bl_event_code == 'truck_entry' || (aux.bl_event_code == 'empty_equipment_dispatched' && rows[i].attribute_number4=="2") || (aux.bl_event_code == 'truck_vehicle_dispatching' && rows[i].attribute_number4=="2")){
                  //如果为进港节点需要查对应的海运或者陆运运单
                  //var order_release_gid=$.queryService.select("order_movement").eq("shipment_gid",rows[i].shipment_gid).find("order_release_gid")
                  //var other_shipment_gid=$.queryService.select("order_movement_query").eq("order_release_gid",order_release_gid.order_release_gid).ne("shipment_gid",rows[i].shipment_gid).ne("sm__attribute_number4","4").find("shipment_gid")
                  //添加对应的海运/陆运单号
                  //logmsg("========对应的陆运或海运运单号为"+other_shipment_gid.shipment_gid)
                  if(!common.isNullOrEmpty(other_shipment_gid)){
                    //如果对应的海运/陆运单号不为空并且节点在当前要更新的节点之前则添加到要更新的列表中
                    if(aux.bl_event_code == 'truck_entry'){
                      //var current_node= $.queryService.select("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).find("current_node")
                      if (sort_map.get(other_current_node)< sort_map.get(aux.bl_event_code)){
                        shipment_gid_list.add(other_shipment_gid);
                      }
                    }else{
                      //如果为已提空箱则把箱号、封号、提箱地点、提箱时间赋值给海运运单
                      //$.queryService.createUpdate("shipment").eq("shipment_gid",other_shipment_gid).set("attribute13",aux.container_no ).set("attribute16",aux.lead_seal_number).set("empty_container_address",aux.empty_container_address).set("empty_container_finish_time",aux.estimated_pickup_time).update()
                      shipment_gid_list.add(other_shipment_gid);
                    }
                  }
                }
        */
        //更新节点为派车或者已提空箱,记录更新日志
        if(aux.bl_event_code == 'truck_vehicle_dispatching' || aux.bl_event_code == 'empty_equipment_dispatched'){
          var insert_log_map=common.hashMap(
              "shipment_gid",rows[i].shipment_gid,
              "attribute11",aux.car_number,
              "attribute9",aux.driver,
              "attribute10",aux.driver_tel,
              "attribute13",aux.container_no,
              "attribute16",aux.lead_seal_number,
              "empty_container_finish_time",aux.estimated_pickup_time,
              "empty_container_address",aux.empty_container_address
          )
          $.queryService.insert("bs_dispatch_change_log",insert_log_map);
        }
        //批量更新运单
        var update = $.queryService.createUpdate("shipment").in("shipment_gid",shipment_gid_list)
        for (var k in update_map) {
          update.set(k,update_map.get(k))
        }
        update.update();
        logmsg("=======更新了运单"+common.toJson(shipment_gid_list))
        sp_list=$.queryService.select("shipment_query").eq("order_base_gid",rows[i].order_base_gid).findAll()
        //判断是否需要更新对应的订单和插入订单的节点明细
        if(!common.isNullOrEmpty(rows[i].order_base_gid)){
          //var list=null;
          var list=common.arrayList();
          if (aux.bl_event_code == 'truck_entry'){//进港节点
            //list=$.queryService.select("shipment").eq("order_base_gid",rows[i].order_base_gid).notIn("shipment_gid",shipment_gid_list).ne("attribute_number4","4").findAll("current_node")
            sp_list.forEach(function (sp) {
              shipment_gid_list.forEach(function (shipment) {
                if (sp.shipment_gid!=shipment.shipment_gid && sp.attribute_number4!='4'){
                  list.add(common.hashMap(
                      "current_node",sp.current_node
                  ))
                }
              })
            })
          }else if(aux.bl_event_code == 'truck_vehicle_dispatching' || aux.bl_event_code == 'empty_equipment_dispatched' || aux.bl_event_code =='truck_arrive' ||
              aux.bl_event_code == 'truck_departure'){ //公路节点
            //list=$.queryService.select("shipment").eq("order_base_gid",rows[i].order_base_gid).notIn("shipment_gid",shipment_gid_list).in("attribute_number4","1,2").findAll("current_node")
            sp_list.forEach(function (sp) {
              shipment_gid_list.forEach(function (shipment) {
                if (sp.shipment_gid!=shipment.shipment_gid && (sp.attribute_number4=='1' || sp.attribute_number4=='2')){
                  list.add(common.hashMap(
                      "current_node",sp.current_node
                  ))
                }
              })
            })
          }else if(aux.bl_event_code =='loaded_on_vessel' || aux.bl_event_code == 'vessel_departure' || aux.bl_event_code =='vessel_arrival' || aux.bl_event_code == 'empty_committed'
              || aux.bl_event_code == 'out_gate' || aux.bl_event_code == 'customs_clearance'){ //海运节点
            //list=$.queryService.select("shipment").eq("order_base_gid",rows[i].order_base_gid).notIn("shipment_gid",shipment_gid_list).eq("attribute_number4","3").findAll("current_node")
            sp_list.forEach(function (sp) {
              shipment_gid_list.forEach(function (shipment) {
                if (sp.shipment_gid!=shipment.shipment_gid && (sp.attribute_number4=='3' || sp.attribute_number4=='1')){
                  list.add(common.hashMap(
                      "current_node",sp.current_node
                  ))
                }
              })
            })
          }else if(aux.bl_event_code == 'customer_signature'){//仓库客户签收节点只有国内运单
            //list=$.queryService.select("shipment").eq("order_base_gid",rows[i].order_base_gid).notIn("shipment_gid",shipment_gid_list).eq("attribute_number4","1").findAll("current_node")
            sp_list.forEach(function (sp) {
              shipment_gid_list.forEach(function (shipment) {
                if (sp.shipment_gid!=shipment.shipment_gid && sp.attribute_number4=='1'){
                  list.add(common.hashMap(
                      "current_node",sp.current_node
                  ))
                }
              })
            })
          }
          logmsg("=======更新基础订单前的list"+common.toJson(list))
          if (aux.bl_event_code == 'empty_equipment_dispatched'){//已提空箱
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"estimated_empty_pickup_time",aux.estimated_pickup_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'truck_arrive'){//已到厂
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_pack_time",aux.actual_arrival_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'truck_departure'){//仓库已发货
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"attribute_date3",aux.actual_delivery_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'truck_entry'){//进港(起运港)
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_arrival_time",aux.actual_dest_port_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'loaded_on_vessel'){//装船完成
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_shipment_time",aux.actual_shipment_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'vessel_departure'){//开船
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_sail_time",aux.actual_sail_time,event_update_map,sort_map,data_source)
          }else if(aux.bl_event_code == 'vessel_arrival'){//到达目的港
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_arrive_port_time",aux.actual_arrive_port_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'out_gate'){//已提重箱
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"estimated_pickup_time",aux.destination_pickup_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'arrive_destination'){//已到目的地
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"attribute_date5",aux.arrive_dest_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'empty_committed'){//已还箱
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"estimated_return_box_time",aux.back_empty_box_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'truck_vehicle_dispatching'){//派车
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"plan_arrival_time",aux.plan_arrival_time,event_update_map,sort_map)
          }else if(aux.bl_event_code == 'customs_clearance'){//清关完成
            common.check_whether_update_order_base($,list,rows[i].order_base_gid,aux.bl_event_code,"actual_clearance_time",aux.actual_clearance_time,event_update_map,sort_map)
          }

        }

      }
    }
  }
  //插入节点信息
  if (ship_event_list.length>0){
    $.queryService.batchInsert("ship_event", ship_event_list);
  }
}

// 发货通知关闭开启功能
actions.shut_shipping_advice = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  var sd_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    sd_gid_list.add(rows[i].shipping_advice_gid);
  }
  /*if (rows[0].is_shut == 'open') {
    $.queryService.createUpdate("shipping_advice").in("shipping_advice_gid",sd_gid_list).set("is_shut","close").update();
  }else if (rows[0].is_shut == 'close') {
    $.queryService.createUpdate("shipping_advice").in("shipping_advice_gid",sd_gid_list).set("is_shut","open").update();
  }else {
    throw '出错，请刷新后重试'
  }*/
  $.queryService.createUpdate("shipping_advice").in("shipping_advice_gid",sd_gid_list).set("is_shut","close").set("is_scp_update","0").update();


  response.code = 'none';
  response.message = '操作成功';
}
//获取所有节点的顺序
function get_event_sort_all($) {
  var result_map=common.hashMap()
  var sort_map=common.hashMap()
  var label_map=common.hashMap()
  var list=$.queryService.select("choice").eq("category","bl_event_code").findAll("value","seq","label")
  list.forEach(function (item) {
    sort_map.put(item.value,item.seq)
    label_map.put(item.value,item.label)
  })
  result_map.put("sort_map",sort_map)
  result_map.put("label_map",label_map)
  return result_map
}

//运输任务同步功能
actions.transport_task_sync = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  common.transport_task_synchronization($,rows)
  response.code = 'none';
  response.message = '同步完成';
}

// 发起订舱委托确认-自动发送邮件给货代和关务
common.designateServprovCreateEmailFunc = function($,rows,aux){
// function designateServprovCreateEmailFunc($,rows,aux) {
  var require_etd = _isNullOrEmpty(aux.require_etd) ? '' : common.getDateStr(aux.require_etd);
  var require_eta = _isNullOrEmpty(aux.require_eta) ? '' : common.getDateStr(aux.require_eta);
  var serv_attribute4 = aux.serv_attribute4;
  var otmHost = $.preferenceService.getString("OtmHost", null, null);
  // 1、构造excel数据
  var ob_gid_str = '';
  var ob_gids_list=common.arrayList()
  for (var i = 0; i < rows.length; i++) {
    /*if (i == 0) {
      ob_gid_str = "'" + rows[0].order_base_gid + "'";
    }else {
      ob_gid_str = ob_gid_str + ",'" + rows[i].order_base_gid + "'";
    }*/
    ob_gid_str = "'" + rows[i].order_base_gid + "'";
    ob_gids_list.add(rows[i].order_base_gid)
    var select_sql = "select ob.plan_arrange_date,ob.opi_number,ob.booking_remark,ob.booking_no as booking_no,ob.terminal_customer as head_terminal_customer,ob.bl_no as bl_no,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,obl.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where obl.scp_deleted!='Y' and  ob.order_base_gid in ("+ ob_gid_str +")"+"order by obl.gpi_no";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    logmsg("=========查到的数据为"+common.toJson(data))
    data=common.sort_by_gpi($,data)
    logmsg("=========排序后的数据为"+common.toJson(data))
    var box_sql = "select ob.order_base_xid,b.container_mode,b.container_quantity from tri_box_volume_line b left join tri_order_base ob on ob.order_base_gid = b.order_base_gid where b.order_base_gid in ("+ ob_gid_str +")";
    var box_data = $.queryService.jdbcTemplate.queryForList(box_sql);

    var log_work_group_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
      throw '未查到基础订单数据，请刷新后重试'
    }else {
      for (var j = 0; j < data.length; j++) {
        data[j].put("require_etd",require_etd); //要求ETD
        data[j].put("require_eta",require_eta); //要求ETA
        data[j].put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
        data[j].put("servprov_xid",aux.servprov_xid); //委托货代
        data[j].put("f_etd",aux.f_etd); //驳船ETD
        log_work_group_list.add(data[j].region);
        work_group_list.add(data[j].log_work_group);
      }
    }

    // 2、构造邮件
    // 2.1、标题
    var bl_event_list=$.queryService.select("bl_event").in("order_base_gid",ob_gids_list).eq("bl_event_code","booking_cancel").findAll("bl_event_code");
    var servprov_xid = common.isNullOrEmpty(aux.servprov_gid)?aux.servprov_xid: aux.servprov_gid.toString().replace('TRINA.','');
    var dc_time=common.formatDateTime(common.now(), 'yyyy-MM-dd').toString()
    var title="订舱委托("+ servprov_xid + "/" + rows[i].inco_term_gid + "/" + rows[i].portofd__location_xid + "/" + rows[i].opi_number + "/" + rows[i].customer +")"+"/"+dc_time+(bl_event_list.length>0?"[更新]":"");
    if (otmHost.indexOf('otm.trinasolar')<0) {
      title="订舱委托("+ servprov_xid + "/" + rows[i].inco_term_gid + "/" + rows[i].portofd__location_xid + "/" + rows[i].opi_number + "/"+ rows[i].customer +")(测试)"+"/"+dc_time+(bl_event_list.length>0?"[更新]":"");
    }
    // 2.2、正文
    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
    content += "<h4>订舱备注:"+(common.isNullOrEmpty(data[0].booking_remark)?"":data[0].booking_remark)+"</h4>"
    content += "<h4>订舱委托邮件提醒，具体信息如下：</h4>"
    // var content = "订舱委托邮件提醒，具体信息如下：\n\t"
    /*content = content + "<table cellspacing='0' cellpadding='0' border='0.5px'><tr><th>基础订单号</th><th>销售区域</th><th>销售类型</th><th>客户名称</th><th>合同PI</th><th>物流工作组</th><th>贸易条款</th><th>起运港</th><th>目的港</th><th>要求ETA</th><th>要求ETD</th><th>要求免箱期</th><th>委托货代</th><th>明细行号</th><th>LotNo</th><th>CTR</th><th>Type</th><th>Power</th><th>Qty</th><th>发货地名称</th><th>发货省份</th><th>发货城市</th><th>发货详细地址</th><th>发货联系人</th><th>发货联系人电话</th></tr>"
    for (var k = 0; k < data.length; k++) {
       content = content + "<tr><td>"+ data[k].order_base_xid +"</td><td>"+ data[k].sales_area +"</td><td>"+ data[k].channel +"</td><td>"+ data[k].customer +"</td><td>"+ data[k].pi_number +"</td><td>"+ data[k].log_work_group +"</td><td>"+ data[k].inco_term_gid +"</td><td>"+ data[k].s_port +"</td><td>"+ data[k].d_port +"</td><td>"+ data[k].require_etd +"</td><td>"+ data[k].require_eta +"</td><td>"+ data[k].destination_port_free_date +"</td><td>"+ data[k].servprov_xid +"</td><td>"+ data[k].order_base_line_xid +"</td><td>"+ data[k].lot_no +"</td><td>"+ data[k].ctr +"</td><td>"+ data[k].type +"</td><td>"+ data[k].power +"</td><td>"+ data[k].qty +"</td><td>"+ data[k].location_xid +"</td><td>"+ data[k].province_code +"</td><td>"+ data[k].city +"</td><td>"+ data[k].description +"</td><td>"+ data[k].attribute2 +"</td><td>"+ data[k].attribute3 +"</td></tr>";
    }
    content = content + "</table>"*/
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI到行</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>托书号/订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>供应商</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>航程(ETD起运港ETA目的港)</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>客户名</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>贸易方式</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>免用箱</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>物流操作人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>end  coustmer</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>预计提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>UTILITY  OR DISTRIBUTION</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>计划放货日期</th></tr>"
    var user_map = common.hashMap();
    for (var k = 0; k < data.length; k++) {
      var user = data[k].update_user.toString().replace("TRINA.","");
      if (!user_map.get(data[k].update_user)) {
        // var user_list = $.queryService.select("gl_user").eq("gl_user_gid",data[k].update_user).findAll();
        var user_list = $.queryService.select("choice").eq("category","user_id").eq("value",data[k].update_user).findAll();
        if (user_list.length > 0) {
          // user_map.put(data[k].update_user,user_list[0].username);
          // user = user_list[0].username;
          user_map.put(data[k].update_user,user_list[0].label);
          user = user_list[0].label;
        }
      }else {
        user = user_map.get(data[k].update_user);
      }

      data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
      data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : data[k].early_pickup_date.toString().substring(0,10);
      data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : data[k].require_etd.toString().substring(0,10);
      data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : data[k].require_eta.toString().substring(0,10);
      data[k].port_of_load_location_gid = _isNullOrEmpty(data[k].port_of_load_location_gid) ? '' : data[k].port_of_load_location_gid.toString().replace('TRINA.','');
      data[k].port_of_dis_location_gid = _isNullOrEmpty(data[k].port_of_dis_location_gid) ? '' : data[k].port_of_dis_location_gid.toString().replace('TRINA.','');

      data[k].customer = _isNullOrEmpty(data[k].customer) ? '' : data[k].customer;
      data[k].booking_no = _isNullOrEmpty(data[k].booking_no) ? '' : data[k].booking_no;
      data[k].booking_remark = _isNullOrEmpty(data[k].booking_remark) ? '' : data[k].booking_remark;
      data[k].terminal_customer = _isNullOrEmpty(data[k].terminal_customer) ? (_isNullOrEmpty(data[k].head_terminal_customer)?'':data[k].head_terminal_customer ): data[k].terminal_customer;
      data[k].plan_arrange_date = _isNullOrEmpty(data[k].plan_arrange_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].plan_arrange_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')

      data[k].f_etd = _isNullOrEmpty(data[k].f_etd) ? '' : data[k].f_etd.toString().substring(0,10);


      content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].region +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].gpi_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].BL_NO +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].booking_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].new_ac_set +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].servprov_xid +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ ((_isNullOrEmpty(data[k].require_etd) && _isNullOrEmpty(data[k].require_eta)) ? '' : (data[k].require_etd +"("+ data[k].port_of_load_location_gid +")/"+ data[k].require_eta+"("+ data[k].port_of_dis_location_gid +")"))+"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].f_etd +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].customer +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].INCO_TERM_GID +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].destination_port_free_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ user +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].terminal_customer +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].CHANNEL +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].plan_arrange_date +"</td></tr>";
    }
    content = content + "</table>"


    content += "<META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>箱型箱量信息如下：</h4>"

    //正文新增箱型箱量
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>基础订单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th></tr>"
    for (var b = 0; b < box_data.length; b++) {
      box_data[b].order_base_xid = _isNullOrEmpty(box_data[b].order_base_xid) ? '' : box_data[b].order_base_xid;
      box_data[b].container_mode = _isNullOrEmpty(box_data[b].container_mode) ? '' : box_data[b].container_mode;
      box_data[b].container_quantity = _isNullOrEmpty(box_data[b].container_quantity) ? '' : box_data[b].container_quantity;
      content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].order_base_xid +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_mode +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_quantity +"</td></tr>";
    }
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    //
    // emailList.add("ian.gao@greaconsulting.com");//gaoyang
    // emailList.add("winfield.zhou@greaconsulting.com");//zhouwenfei
    if (log_work_group_list.size() <= 0) {
      throw '未查询到销售区域，无法发送关务邮件，请检查基础订单销售区域数据是否完善'
    }else {
      var log_work_group_list1 = common.arrayList();
      log_work_group_list.forEach(function(setr){
        log_work_group_list1.add(setr)
      })
      logmsg("======log_work_group_list====" + log_work_group_list);
      logmsg("======log_work_group_list1====" + log_work_group_list1);
      var basemodel_list = $.queryService.select("basemodel").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",log_work_group_list1).findAll();
      if (basemodel_list.size() <= 0) {
        throw '未查询到区域'+ log_work_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
      }else {
        for (var k = 0; k < basemodel_list.length; k++) {
          if (!common.isNullOrEmpty(basemodel_list[k].des)){
            emailList.add(basemodel_list[k].des);
          }
        }
      }
    }
    if (!_isNullOrEmpty(serv_attribute4)) {
      var servprov_email_list = serv_attribute4.split(',');
      for (var m = 0; m < servprov_email_list.length; m++) {
        logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
        if (common.checkSpecialStr(servprov_email_list[m].toString())) {
          throw '承运商['+ servprov_xid +']维护的邮箱数据['+serv_attribute4+']存在特殊字符，请重新维护'
        }
        if (!common.isNullOrEmpty(servprov_email_list[m])){
          logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
          emailList.add(servprov_email_list[m])
        }
      }
      //emailList.addAll(servprov_email_list);
    }
    var work_group_list1=common.arrayList()
    work_group_list.forEach(function (work_group) {
      work_group_list1.add(work_group)
    })
    var basemodel_list = $.queryService.select("basemodel").eq("query_type","WORK_GROUP").in("des",work_group_list1).findAll();
    var basemodel_id_list=common.arrayList()
    if (basemodel_list.length){
      basemodel_list.forEach(function (basemodel) {
        basemodel_id_list.add(basemodel.id)
      })
      var user_list=$.queryService.select("basemodel_line").in("basemodel_id",basemodel_id_list).findAll("gl_user_gid")
      if (user_list.length){
        var user_id_list=common.arrayList()
        user_list.forEach(function (user) {
          user_id_list.add(user.gl_user_gid)
        })
        var user_email_list=$.queryService.select("basemodel").eq("query_type","user_email").in("sou1",user_id_list).findAll("des")
        if (user_email_list.length){
          user_email_list.forEach(function (user_email) {
            emailList.add(user_email.des)
          })
        }
        logmsg("========物流工作组对应的邮件为"+common.toJson(user_email_list))
      }
    }
    var workGroupList = $.queryService.select("basemodel").eq("query_type","WORK_GROUP_TO_LOG_EMAIL").in("sou1",work_group_list1).findAll();
    if (workGroupList.size() <= 0) {
      throw '未查询到区域'+ log_work_group_list1 +'对应的物流工作组邮箱，请先维护[WORK_GROUP_TO_LOG_EMAIL]基础数据'
    }else {
      for (var k = 0; k < workGroupList.length; k++) {
        emailList.add(workGroupList[k].des);
      }
      logmsg("workGroupList=========="+workGroupList);
    }
    logmsg("emailList=========="+emailList);

    var file_return = common.designateServprovCreateEmail($,data,ob_gid_str);

    var fileName = "订舱委托("+ aux.servprov_xid +").xls"
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","生成订舱委托")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("email_log",email_log_map);
    common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
  }

}

//基础订单--取消订舱委托
actions.designateServprovCancel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=========rows=========" + rows);
  logmsg("=========aux=========" + aux);
  var ob_gid_list = common.arrayList();
  //调用订舱委托接口到承运商
  rows.forEach(function (row) {
    row.sync_identifier='D'
    var datas=common.arrayList()
    datas.add(row)
    aux.servprov_xid=row.serv__location_xid
    common.build_booking_commission_jsonObject($,datas,aux)
  })

  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1 = user
  }
  var operate_log_list=common.arrayList()
  // 0、校验
  for (var i = 0; i < rows.length; i++) {
    ob_gid_list.add(rows[i].order_base_gid);
    //变更理由拼接
    if(aux.cancel_reason != null && aux.cancel_reason != ""){
      if(rows[i].cancel_reason != null && rows[i].cancel_reason != ""){
        rows[i].cancel_reason = rows[i].cancel_reason+'\n'+user1+":"+aux.cancel_reason
      }else {
        rows[i].cancel_reason = user1+":"+aux.cancel_reason
      }
      $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
          .set("cancel_reason",rows[i].cancel_reason)
          .update();
      var booking_operate_log=common.hashMap(
          "type","取消订舱委托",
          "order_base_gid",rows[i].order_base_gid,
          "cancel_reason",aux.cancel_reason
      )
      operate_log_list.add(booking_operate_log)
    }
  }
  logmsg("===========操作列表为"+common.toJson(operate_log_list))
  if (operate_log_list.length){
    $.queryService.batchInsert("booking_operate_log",operate_log_list)
  }
  // 1、更新货代等信息为空
  $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
      .set("servprov_gid",null)
      .set("servprov_email",null)
      .set("require_etd",null)
      .set("require_eta",null)
      .set("destination_port_free_date",null)
      .set("booking_remark",null)
      .set("booking_commission_date",null)
      .set("booking_status","unbooking")  //未订舱
      .set("current_node",null) //初始状态
      .set("inspection_number",null) //船公司
      .set("bl_no",null) //提单号
      .set("booking_no",null) //订舱号
      .set("m_vsl_voy",null) //船名船次
      .set("f_vsl_voy",null) //驳船船名船次
      .set("etd",null) //预计开船时间
      .set("destination_port_free_date",null) //目的港免箱期
      .set("estimated_pack_time",null) //预计装箱时间
      .set("eta",null) //预计到港时间
      .set("epo",null) //预计开港日期
      .set("epc",null) //预计截港日期
      .set("remark",null) //备注
      .update();

  // 2、插入节点事件
  var insert_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var bl_event_map = common.hashMap();
    bl_event_map.put("bl_event_code","booking_cancel"); //取消订舱委托
    bl_event_map.put("bl_event_code_simple","booking_cancel"); //节点名称
    // bl_event_map.put("business_type","3");  //业务类型
    bl_event_map.put("fob",row.servprov_gid);  //fob
    bl_event_map.put("fob_code",scpStrIsNullOrEmpty(row.servprov_gid)?null:($.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid")[0].location_xid:null));  //fob代码
    bl_event_map.put("order_base_gid",row.order_base_gid); //对应基础订单
    bl_event_map.put("data_source","manual"); //数据来源
    bl_event_map.put("identify",$.userName); //身份验证
    // $.queryService.insert("bl_event",bl_event_map);
    insert_list.add(bl_event_map);
  }
  if (insert_list.length>0){
    $.queryService.batchInsert("bl_event", insert_list);
  }

  //待开发--发送邮件和同步接口
  // 1、构造原货代数据
  // 1.1、按货代分组
  var map_by_serv = common.hashMap();
  for (var i = 0; i < rows.length; i++) {
    if (!map_by_serv[rows[i].servprov_gid]) {
      var list1 = common.arrayList();
      list1.add(rows[i])
      map_by_serv[rows[i].servprov_gid] = list1;
    }else {
      map_by_serv[rows[i].servprov_gid].add(rows[i])
    }
  }
  // 1.2、分别发送取消邮件
  for (var key in map_by_serv) {
    var map = common.hashMap();
    map_by_serv.get(key)[0].require_etd = _isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
    map_by_serv.get(key)[0].require_eta = _isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
    map.put("servprov_gid",map_by_serv.get(key)[0].servprov_gid);
    map.put("servprov_xid",map_by_serv.get(key)[0].serv__location_xid);
    map.put("serv_attribute4",map_by_serv.get(key)[0].servprov_email);
    map.put("require_etd",map_by_serv.get(key)[0].require_etd);
    map.put("require_eta",map_by_serv.get(key)[0].require_eta);
    map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
    map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
    var cancel_reason = aux.cancel_reason;
    common.designateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason);
  }

  response.code = 'none';
  response.message = '取消成功'
}
/*前面的时间不能晚于后面的时间*/
common.check_time_by_order=function ($,data) {
  var attribute_map=common.hashMap(
      "early_pickup_date","预计提货时间",
      "epo","预计开港时间",
      "epc","预计截港时间",
      "etd","预计开船时间",
      "eta","预计到港时间"
  )
  var list=common.arrayList()
  list.add("early_pickup_date")
  list.add("epo")
  list.add("epc")
  list.add("etd")
  list.add("eta")
  for (var i = 0; i < list.length-1; i++) {
    if(!_isNullOrEmpty(data[list[i]]) && !_isNullOrEmpty(data[list[i+1]])){
      if(data[list[i]].toString().substring(0,10) > data[list[i+1]].toString().substring(0,10)){
        throw attribute_map[list[i]] +"不能晚于" +attribute_map[list[i+1]]
      }
    }
  }

}

// 发货通知-自提车辆登记
actions.exw_register_truck = function($,namespace, request, response) {
  logmsg("==========exw_register_truck===========");
  var aux = request.body.aux;
  var rows = aux.rows;
  var shipping_advice_gid = rows[0].shipping_advice_gid;
  $.queryService.delete("pickup_vehicle").eq("shipping_advice_gid",shipping_advice_gid).execute();
  var pickup_vehicle_data = aux.pickup_vehicle_data.rows;
  var pickup_vehicle_list = common.arrayList();
  logmsg("==========aux===========" + aux.pickup_vehicle_data.rows);
  pickup_vehicle_data.forEach(function(line){
    var insert_map = common.hashMap()
    // var truck_no = line.truck_no;
    // var driver = line.driver;
    // var driver_tel = line.driver_tel;
    // var early_pickup_date = line.early_pickup_date;
    // var remark = line.remark;
    insert_map.put("truck_no",line.truck_no);
    insert_map.put("driver",line.driver);
    insert_map.put("driver_tel",line.driver_tel);
    insert_map.put("early_pickup_date",line.early_pickup_date);
    insert_map.put("remark",line.remark);
    insert_map.put("shipping_advice_gid",rows[0].shipping_advice_gid)
    pickup_vehicle_list.add(insert_map)

    if (_isNullOrEmpty(line.truck_no)) {
      throw '车牌号不能为空'
    }else {
      // 车牌号校验
      if (!common.checkTruckNo(line.truck_no)) {
        throw '填写的车牌号不合规'
      }
    }
  })


  // 校验勾选的数据中是否有非EXW业务的数据
  // 1、分组查询所有勾选的发货通知下的贸易条款
  var sql = "select shipping_advice_gid,inco_term_gid from tri_shipping_advice_line where inco_term_gid  = 'EXW' and scp_deleted != 'Y' and shipping_advice_gid = '"+ shipping_advice_gid +"' group by shipping_advice_gid,inco_term_gid";
  var list = $.queryService.jdbcTemplate.queryForList(sql);
  // logmsg("==========sql==========" + sql);
  // logmsg("==========list==========" + list);
  if (list.size() <= 0) {
    throw '勾选的发货通知找不到贸易条款为EXW的明细数据，无法登记'
  }else {
    // 没问题，直接更新
    $.queryService.batchInsert("pickup_vehicle",pickup_vehicle_list);
    response.code = 'none';
    response.message = '登记成功'
  }
  // 发送邮件
  pickupVehicleEmailFunc($,rows,aux)
  //更新发送自提邮箱标记
  $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid", shipping_advice_gid).set("zt_status", "1").set("is_send_email", "1").set("is_scp_update","0").update()
}

// 发货通知-自提车辆登记导入
actions.exw_truckQueryImport = function($,namespace, request, response) {
  var rows = request.body.selectedRows
  var error_msg = '';

  if (_isNullOrEmpty(rows)) {
    throw '系统未读取到数据，请将导入的文件和系统提供的模板保持一致，删除无用的行或列';
  }
  var sd_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var header = rows[i].header;
    var line = rows[i].line.rows;
    logmsg("=======header=======" + header);
    logmsg("=======line=======" + line);
    var shipping_advice_xid = header.shipping_advice_xid
    var shipping_advice_gid = "TRINA." + header.shipping_advice_xid
    // 1、校验是否存在，且是否有存在无EXW业务明细的发货通知
    sd_gid_list.add(shipping_advice_gid);
  }
  var head_check_list = $.queryService.select("shipping_advice").in("shipping_advice_gid",sd_gid_list).findAll("shipping_advice_xid");
  var true_gid_list = common.arrayList();
  var fail_xid_list = common.arrayList();
  if (head_check_list.size < rows.length) {
    for (var i = 0; i < rows.length; i++) {
      var flag = false;
      for (var j = 0; j < head_check_list.length; j++) {
        if (rows[i].header.shipping_advice_xid == head_check_list[j].shipping_advice_xid) {
          flag = true;
          break;
        }
      }
      if (flag) {
        true_gid_list.add(rows[i])
      }else {
        fail_xid_list.add(rows[i].header.shipping_advice_xid)
      }
    }
  }else {
    true_gid_list.addAll(rows)
  }
  if (fail_xid_list.length > 0) {
    error_msg = '发货通知:' + fail_xid_list + '不存在，导入失败；'
  }

  // 2、循环存在的发货通知，检查是否存在无EXW业务明细的发货通知
  sd_gid_list = common.arrayList();
  var sd_gid_str = '';
  logmsg("=======sd_gid_list===1====" + sd_gid_list);
  for (var i = 0; i < true_gid_list.length; i++) {
    var header = true_gid_list[i].header;
    var line = true_gid_list[i].line.rows;
    logmsg("=======header=======" + header);
    logmsg("=======line=======" + line);
    var shipping_advice_xid = header.shipping_advice_xid
    var shipping_advice_gid = "TRINA." + header.shipping_advice_xid
    // 1、校验是否存在，且是否有存在无EXW业务明细的发货通知
    sd_gid_list.add(shipping_advice_gid);
    if (i == 0) {
      sd_gid_str = "'" + shipping_advice_gid;
    }else {
      sd_gid_str = sd_gid_str + "','" + shipping_advice_gid
    }
  }
  if (sd_gid_list.length <= 0) {
    throw error_msg;
  }else {
    sd_gid_str = sd_gid_str + "'";
  }
  logmsg("=======sd_gid_list===2====" + sd_gid_list);
  var check_list_sql = "select shipping_advice_gid,inco_term_gid from tri_shipping_advice_line where inco_term_gid  = 'EXW' and scp_deleted!='Y' and shipping_advice_gid in ("+ sd_gid_str +") group by shipping_advice_gid,inco_term_gid"
  var check_list = $.queryService.jdbcTemplate.queryForList(check_list_sql);
  logmsg("=======check_list_sql=======" + check_list_sql);
  logmsg("=======check_list=======" + check_list);
  if (check_list.size() <= 0) {
    throw error_msg + sd_gid_str + '没有EXW条款的明细数据，无法导入。'
  }else {
    if (check_list.size() >= sd_gid_list.length) {
      // 只可能小于等于，不可能大于
      // 全部数据均可录入--true_gid_list操作插表
      var pickup_vehicle_list = common.arrayList();
      var msg_xid_list = common.arrayList()
      var delete_gid_list = common.arrayList();
      for (var i = 0; i < true_gid_list.length; i++) {
        var header = true_gid_list[i].header;
        var line = true_gid_list[i].line.rows;
        for (var j = 0; j < line.length; j++) {
          var insert_map = common.hashMap();
          insert_map.put("truck_no",line[j].truck_no);
          insert_map.put("driver",line[j].driver);
          insert_map.put("driver_tel",line[j].driver_tel);
          insert_map.put("early_pickup_date",line[j].early_pickup_date);
          insert_map.put("remark",line[j].remark);
          insert_map.put("shipping_advice_gid",'TRINA.'+header.shipping_advice_xid)
          if (_isNullOrEmpty(line[j].truck_no)) {
            error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行车牌号不能为空;'
          }else {
            // 车牌号校验
            if (!common.checkTruckNo(line[j].truck_no)) {
              error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行填写的车牌号不合规;'
            }else {
              pickup_vehicle_list.add(insert_map)
              delete_gid_list.add('TRINA.'+header.shipping_advice_xid);
              msg_xid_list.add(header.shipping_advice_xid);
            }
          }
        }
      }
      if (pickup_vehicle_list.length > 0) {
        $.queryService.delete("pickup_vehicle").in("shipping_advice_gid",delete_gid_list).execute();
        $.queryService.batchInsert("pickup_vehicle",pickup_vehicle_list);
        // 发送邮件
        pickupVehicleEmailFunc($,pickup_vehicle_list)
        response.code = 'error';
        response.message = msg_xid_list + '导入成功;' + error_msg;
      }else {
        throw error_msg;
      }
    }else {
      // 存在无exw明细的数据
      var true_gid_list1 = common.arrayList();
      var fail_xid_list1 = common.arrayList();
      for (var i = 0; i < true_gid_list.length; i++) {
        var flag = false;
        for (var j = 0; j < check_list.length; j++) {
          logmsg("=======check_list[j].shipping_advice_gid=======" + check_list[j].shipping_advice_gid);
          logmsg("=======true_gid_list[i].header.shipping_advice_xid=======" + true_gid_list[i].header.shipping_advice_xid);
          logmsg("=======12333=======" + (check_list[j].shipping_advice_gid == ("TRINA."+true_gid_list[i].header.shipping_advice_xid)));
          if (check_list[j].shipping_advice_gid == ("TRINA."+true_gid_list[i].header.shipping_advice_xid)){
            flag = true;
            break;
          }
        }
        if (flag) {
          true_gid_list1.add(true_gid_list[i])
        }else {
          fail_xid_list1.add(true_gid_list[i].header.shipping_advice_xid)
        }
      }
      logmsg("=======true_gid_list1=======" + true_gid_list1);
      logmsg("=======fail_xid_list1=======" + fail_xid_list1);
      if (fail_xid_list1.length > 0) {
        error_msg = error_msg + '发货通知:' + fail_xid_list1 + '没有贸易条款为EXW明细数据，无法导入;'
      }
      if (true_gid_list1.length <= 0) {
        throw error_msg;
      }
      var pickup_vehicle_list = common.arrayList();
      var delete_gid_list = common.arrayList();
      var msg_xid_list = common.arrayList();
      for (var i = 0; i < true_gid_list1.length; i++) {
        var header = true_gid_list1[i].header;
        var line = true_gid_list1[i].line.rows;
        for (var j = 0; j < line.length; j++) {
          var insert_map = common.hashMap();
          insert_map.put("truck_no",line[j].truck_no);
          insert_map.put("driver",line[j].driver);
          insert_map.put("driver_tel",line[j].driver_tel);
          insert_map.put("early_pickup_date",line[j].early_pickup_date);
          insert_map.put("remark",line[j].remark);
          insert_map.put("shipping_advice_gid",'TRINA.'+header.shipping_advice_xid)
          logmsg()
          if (_isNullOrEmpty(line[j].truck_no)) {
            error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行车牌号不能为空;'
          }else {
            // 车牌号校验
            if (!common.checkTruckNo(line[j].truck_no)) {
              error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行填写的车牌号不合规;'
            }else {
              delete_gid_list.add('TRINA.'+header.shipping_advice_xid);
              msg_xid_list.add(header.shipping_advice_xid);
              pickup_vehicle_list.add(insert_map)
            }
          }
        }
      }
      if (pickup_vehicle_list.length > 0) {
        $.queryService.delete("pickup_vehicle").in("shipping_advice_gid",delete_gid_list).execute();
        $.queryService.batchInsert("pickup_vehicle",pickup_vehicle_list);
        // 发送邮件
        pickupVehicleEmailFunc($,pickup_vehicle_list)
        response.code = 'error';
        response.message = msg_xid_list + '导入成功;' + error_msg;
      }else {
        throw error_msg;
      }
    }
    //更新发货通知发邮件标志
    $.queryService.createUpdate("shipping_advice").in("shipping_advice_gid", sd_gid_list).set("zt_status","1").set("is_send_email","1").set("is_scp_update","0").update()
  }
}
/*国内基础订单*/
common.check_inland_param=function($,aux){
  var attribute_map=common.hashMap(
      "early_pickup_date","预计提货时间",
      "transport_mode","运输方式",
      "sales_area","销售区域",
      "booking_no","托书号/订舱号"
  )
  attribute_map.forEach(function (key,value) {
    if (common.isNullOrEmpty(aux[key])){
      throw value+"不能为空"
    }
  })
}
common.check_oversea_param=function($,aux){
  var attribute_map=common.hashMap(
      "quotation_form","报价形式",
      "equipment__equipment_group_xid","车厢车型")
  attribute_map.forEach(function (key,value) {
    if (common.isNullOrEmpty(aux[key])){
      throw value+"不能为空"
    }
  })
}
//自提车辆登记--打开panel
actions.pickup_vehicle_open_panel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  var datas=$.queryService.select("pickup_vehicle").eq("shipping_advice_gid",row.shipping_advice_gid).findAll()
  logmsg("----------datas------"+datas)
  var count=1;
  datas.forEach(function (item) {
    item.put("_TX_CODE","I")
    item.put("seq_id",count)
    count++
  })
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'pickup_vehicle_data',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'pickup_vehicle_data.showDialog',
    'rawEventData': 'data'
  }))
}

//自提车辆通知邮件
function pickupVehicleEmailFunc($,rows,aux) {
  var otmHost = $.preferenceService.getString("OtmHost", null, null);
  // 1、构造excel数据
  var s_gid_str = '';
  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      s_gid_str = "'" + rows[0].shipping_advice_gid + "'";
    }else {
      s_gid_str = s_gid_str + ",'" + rows[i].shipping_advice_gid + "'";
    }
  }

  var select_sql = "select s.shipping_advice_xid,s.order_type,s.sales_area,s.region,s.channel,s.rr_quarter,s.create_date,s.salesman_responsible_area,s.customer,s.transport_mode,s.pi_number,s.log_work_group,s.plan_arrange_date,s.saler,sl.shipping_advice_line_xid,sl.reservoir_area,sl.type,sl.power,sl.lot_no,sl.ctr,sl.qty,sl.ac_set,sl.destination_port,sl.bu,sl.inco_term_gid,sl.customer_inco_term_gid,sl.ori_receiving_warehouse,sl.out_so,sl.out_so_line_no,sl.so,sl.so_line_no,sl.acid,sl.sales_path,sl.required_delivery_date,sl.sign,sl.tel,sl.max_model,sl.arrival_quantity,sl.is_mixed,sl.bonded_status,sl.customer_pi_number,sl.lcl_no,sl.actual_source_location,s.remark,sl.busbar,sl.color,sl.current_grading,sl.terminal,sl.pcs_source,sl.inbound_pi,sl.receiving_province,sl.receiving_city,sl.destination,sl.qty_per_pallet,sl.pallets,sl.package,sl.free_qty from tri_shipping_advice s left join tri_shipping_advice_line sl on s.shipping_advice_gid=sl.shipping_advice_gid where s.shipping_advice_gid in ("+ s_gid_str +") and sl.scp_deleted!= 'Y'"
  var data = $.queryService.jdbcTemplate.queryForList(select_sql);
  logmsg("======搜索====="+ common.toJson(data))

  data.forEach(function(da){
    // logmsg("======要求放货日期为====="+ da.required_delivery_date)
    // logmsg("======要求放货日期string为====="+ da.required_delivery_date.toString().substring(0,19))
    // logmsg("======转换时间为====="+  common.parseDateTime(da.required_delivery_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8))
    da.create_date = _isNullOrEmpty(da.create_date) ? da.create_date : common.formatDateTime(common.parseDateTime(da.create_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss')
    da.plan_arrange_date = _isNullOrEmpty(da.plan_arrange_date) ? da.plan_arrange_date : common.formatDateTime(common.parseDateTime(da.plan_arrange_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss')
    da.required_delivery_date = _isNullOrEmpty(da.required_delivery_date) ? da.required_delivery_date : common.formatDateTime(common.parseDateTime(da.required_delivery_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss')
    //kq_list.add(da.RESERVOIR_AREA)
    da.transport_mode=="1"?da.transport_mode='陆运':(da.transport_mode=="2"?da.transport_mode='海运':da.transport_mode='空运')
  })
  var map = data.stream().collect(Collectors.groupingBy(function (or) {
    return or.RESERVOIR_AREA==null?"":or.RESERVOIR_AREA
  }));
  map.forEach(function (key,list) {
    // 2、构造邮件
    // 2.1、标题
    var title="发货通知——自提车辆邮件提醒";
    if (otmHost.indexOf('otm.trinasolar')<0) {
      title="发货通知——自提车辆邮件提醒(测试)";
    }
    // 2.2、正文
    var content = "发货通知——自提车辆邮件提醒，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
    content = content + "谢谢！"

    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表

    //添加要发送的邮箱
    var email_list=$.queryService.select("email_group").eq("classification_one",key).eq("classification","仓库工厂").findAll()
    email_list.forEach(function (email) {
      emailList.add(email.email)
    })
    //emailList.add("ian.gao@greaconsulting.com");//gaoyang
    //emailList.add("winfield.zhou@greaconsulting.com");//zhouwenfei
    //emailList.add("zhaoxin.bian@trinasolar.com");//bianzhaoxin

    var file_return = common.pickupVehicleEmail($,list,s_gid_str);

    var fileName = "发货通知_"+ rows[0].shipping_advice_xid +".xls"
    common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
  })

}

// 基础订单-按车次发放-230425-gaoyang-同业务讨论后调整逻辑
/*
  1、将零散预先将零散、正好整车的柜拼起来-两两拼车；
  2、剩余的仅剩下：a、托盘数大于标准托盘数；b、小于标准托盘数
  3、按库区分组，并按托盘总数从大到小排序，内部优先拼整车，不足则下一个库区向上补全
*/
common.splitLinesDateByPallet1 = function(pallets_number,linesData) {
  logmsg("==========splitLinesDateByPallet1========")
  // logmsg("==========splitLinesDateByPallet1====pallets_number====" + pallets_number)
  // logmsg("==========splitLinesDateByPallet1====linesData====" + linesData)
  var linesDataMap = common.hashMap(); //切割后map
  var linesDataSplitListA = common.arrayList();  //切割后list-数量均为标准托盘
  var linesDataSplitListB = common.arrayList();  //切割后list-数量均小于标准托盘-组合

  var surplusLinesData = common.arrayList();  //托盘号小于标准托盘数的line
  var surplusLinesData2 = common.arrayList();  //托盘号小于标准托盘数的line

  // 1、按托盘数从小到大排序，零散能拼整车的，先合并
  var lines_data = common.arrayList();
  for (var i = 0; i < linesData.length; i++) {
    lines_data.add(linesData[i]);
  }
  sortDesc(lines_data);
  for (var i = 0; i < lines_data.length; i++) {
    if (lines_data[i].unreleased_pallets == pallets_number) {
      linesDataSplitListA.add(lines_data[i]);
    }else if (lines_data[i].unreleased_pallets < pallets_number) {
      var flag = false;
      for (var j = i+1; j < lines_data.length; j++) {
        if ((lines_data[j].unreleased_pallets + lines_data[i].unreleased_pallets) == pallets_number) {
          flag = true;
          break;
        }
      }
      if (flag) {
        var list = common.arrayList();
        list.add(lines_data[i]);
        list.add(lines_data[j]);
        linesDataSplitListB.add(list);
        lines_data.remove(j);
      }else {
        surplusLinesData.add(lines_data[i]);
      }
    }else {
      surplusLinesData.add(lines_data[i]);
    }
  }
  logmsg("==========linesDataSplitListA========" + linesDataSplitListA);
  logmsg("==========linesDataSplitListB========" + linesDataSplitListB);
  logmsg("==========surplusLinesData========" + surplusLinesData);

  // 2、将剩余未配载明细数据进行按库区分组，并按库区数量排序
  // 2.1、按库区分组
  if (surplusLinesData.length > 0) {
    var map_by_wh = common.hashMap();
    for (var i = 0; i < surplusLinesData.length; i++) {
      if (!map_by_wh[surplusLinesData[i].reservoir_area]) {
        var map = common.hashMap();
        var list = common.arrayList();
        list.add(surplusLinesData[i])
        map.put("unreleased_pallets",surplusLinesData[i].unreleased_pallets);
        map.put("list",list);
        map_by_wh[surplusLinesData[i].reservoir_area] = map
      }else {
        map_by_wh[surplusLinesData[i].reservoir_area].list.add(surplusLinesData[i]);
        map_by_wh[surplusLinesData[i].reservoir_area].unreleased_pallets = map_by_wh[surplusLinesData[i].reservoir_area].unreleased_pallets + surplusLinesData[i].unreleased_pallets
      }
    }
    logmsg("==========map_by_wh=====1===" + map_by_wh);
    sortDesc(map_by_wh)
    logmsg("==========map_by_wh=====2===" + map_by_wh);
    //2.2、按库区排序
    for (var key in map_by_wh) {
      sortDesc(map_by_wh.get(key).list);
      surplusLinesData2.add(map_by_wh.get(key));
    }
    logmsg("=======surplusLinesData2=====1===" + surplusLinesData2);
    sortDesc(surplusLinesData2);
    logmsg("=======surplusLinesData2=====2===" + surplusLinesData2);

    //3、循环处理
    var surplusLinesData3 = common.arrayList();
    for (var i = 0; i < surplusLinesData2.length; i++) {
      surplusLinesData3.addAll(surplusLinesData2[i].list)
    }
    logmsg("=======surplusLinesData3========" + surplusLinesData3);
    var last_line = common.arrayList(); //上一柜剩余未配载数量；
    for (var i = 0; i < surplusLinesData3.length; i++) {
      if (surplusLinesData3[i].unreleased_pallets == pallets_number) {
        // 3.1、正好满车，则直接add进Alist--理论上不会进入本判断
        logmsg("========正好满车，则直接add进Alist--理论上不会进入本判断==========")
        linesDataSplitListA.add(line);
      }else if (surplusLinesData3[i].unreleased_pallets > pallets_number) {
        // 3.2、大于，则优先补全上一车，剩余数量再优先满载，最后剩余数量进入下一柜
        var line = surplusLinesData3[i];
        logmsg("========大于==========")
        var last_flag = true;
        if (last_line.length <= 0) {
          // 3.2.1、上一柜没有剩余数量，做满载标记
          last_flag = false;
        }
        if (last_flag) {
          // 3.2.2、上一柜有剩余数量，则先优先满载上一柜
          var sum_unreleased_pallets = 0; //计算上一柜剩余数量
          for (var j = 0; j < last_line.length; j++) {
            sum_unreleased_pallets = sum_unreleased_pallets + last_line[j].unreleased_pallets;
          }
          if ((sum_unreleased_pallets + line.unreleased_pallets) < pallets_number) {
            // 理论上不可能进入本判断1
            logmsg("========理论上不可能进入本判断1==========")
            last_line.add(line);
            continue;
          }else if ((sum_unreleased_pallets + line.unreleased_pallets) == pallets_number) {
            // 理论上不可能进入本判断2
            logmsg("========理论上不可能进入本判断2==========")
            var listb = common.arrayList();
            listb.add(line);
            for (var j = 0; j < last_line.length; j++) {
              listb.add(last_line[j]);
            }
            linesDataSplitListB.add(listb)
            last_line.clear();
            continue;
          }else {
            //累加大于标准托盘数，则拼柜补全上一柜
            var line_split = common.hashMap();
            for (var key in line) {
              line_split.put(key,line.get(key))
            }
            line_split.unreleased_pallets = (pallets_number - sum_unreleased_pallets);
            line_split.unreleased_qty = (pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet;
            line.unreleased_pallets = line.unreleased_pallets - (pallets_number - sum_unreleased_pallets);
            line.unreleased_qty = line.unreleased_qty - ((pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet);
            var listb = common.arrayList();
            listb.add(line_split);
            for (var j = 0; j < last_line.length; j++) {
              listb.add(last_line[j]);
            }
            linesDataSplitListB.add(listb)
            last_line.clear();
            last_flag = false;
          }
        }
        //处理完毕后，处理剩余托盘数
        if (!last_flag) {
          while (surplusLinesData3[i].unreleased_pallets > pallets_number) {
            var line_split = common.hashMap();
            for (var key in line) {
              line_split.put(key,line.get(key))
            }
            line_split.unreleased_pallets = pallets_number;
            line_split.unreleased_qty = pallets_number*line_split.qty_per_pallet;
            logmsg("==========line====1=====" + line)
            logmsg("==========line_split=========" + line_split)
            linesDataSplitListA.add(line_split);
            line.unreleased_pallets = line.unreleased_pallets - pallets_number;
            line.unreleased_qty = line.unreleased_qty - pallets_number*line_split.qty_per_pallet;
            logmsg("==========line====2=====" + line)
          }
          logmsg("==========大于======剩余数据====" + line);
        }
        if (line.unreleased_pallets > 0) {
          last_line.add(line);
        }
      }else {
        // 3.3、发放托盘数小于标准托盘数
        var line = surplusLinesData3[i];
        if (last_line.length <= 0) {
          // 3.3.1、无上一柜数据，则直接add本条line
          last_line.add(line)
        }else {
          // 3.3.2、有上一柜数据，则判断累加本条line托盘数后，是否满载
          var sum_unreleased_pallets = 0;
          for (var j = 0; j < last_line.length; j++) {
            sum_unreleased_pallets = sum_unreleased_pallets + last_line[j].unreleased_pallets;
          }
          if ((sum_unreleased_pallets + line.unreleased_pallets) < pallets_number) {
            // 不能满载，add本条line进入下一次循环
            logmsg("========不能满载，add本条line进入下一次循环==========")
            last_line.add(line);
            continue;
          }else if ((sum_unreleased_pallets + line.unreleased_pallets) == pallets_number) {
            // 刚好满载，直接Blist.add本条及上一条柜
            logmsg("========刚好满载，直接Blist.add本条及上一条柜==========")
            var listb = common.arrayList();
            listb.add(line);
            for (var j = 0; j < last_line.length; j++) {
              listb.add(last_line[j]);
            }
            linesDataSplitListB.add(listb)
            last_line.clear();
            continue;
          }else {
            //累加大于标准托盘数，则拼柜补全上一柜，剩余的托盘数由下一柜补齐
            var line_split = common.hashMap();
            for (var key in line) {
              line_split.put(key,line.get(key))
            }
            line_split.unreleased_pallets = (pallets_number - sum_unreleased_pallets);
            line_split.unreleased_qty = (pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet;
            line.unreleased_pallets = line.unreleased_pallets - (pallets_number - sum_unreleased_pallets);
            line.unreleased_qty = line.unreleased_qty - ((pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet);
            var listb = common.arrayList();
            listb.add(line_split);
            for (var j = 0; j < last_line.length; j++) {
              listb.add(last_line[j]);
            }
            linesDataSplitListB.add(listb)
            last_line.clear();
            last_line.add(line);
          }
        }
      }
    }
    if (last_line.length > 0) {
      //剩余有未能满载的数据，则拼成一车
      var listb = common.arrayList();
      for (var j = 0; j < last_line.length; j++) {
        listb.add(last_line[j]);
      }
      linesDataSplitListB.add(listb)
      last_line.clear();
    }
  }

  // 返回分割好的明细数据
  linesDataMap.put("linesDataSplitListA",linesDataSplitListA);
  linesDataMap.put("linesDataSplitListB",linesDataSplitListB);
  return linesDataMap;
}

// 鸡尾酒排序算法for基础订单明细-倒序
function sortDesc(arr) {
  var length = arr.length;
  // 记录右侧最后一次交换位置
  var lastRightExchangeIndex = 0;
  // 记录左侧最后一次交换位置
  var lastLeftExchangeIndex = 0;
  // 无序数列的右边界，每次比较只需要比到这里为止
  var rightSortBorder = length - 1;
  // 无序数列的左边界，每次比较只需要比到这里为止
  var leftSortBorder = 0;

  for (var i = 0; i < length / 2; i++) {
    var isSorted = true;
    for (var j = i; j < rightSortBorder; j++) {
      if (arr[j].unreleased_pallets < arr[j + 1].unreleased_pallets) {
        // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j+1];
        arr[j+1] = middle
        isSorted = false;
        lastRightExchangeIndex = j;
      }
    }
    rightSortBorder = lastRightExchangeIndex;
    if (isSorted) {
      break;
    }
    for (var j = length - i - 1; j > leftSortBorder; j--) {
      if (arr[j - 1].unreleased_pallets < arr[j].unreleased_pallets) {
        // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j-1];
        arr[j-1] = middle
        isSorted = false;
        lastLeftExchangeIndex = j;
      }
    }
    leftSortBorder = lastLeftExchangeIndex;
    if (isSorted) {
      break;
    }
  }
}

// 基础订单-FOB条款发送邮件给操作人和货代
actions.fobSendEmailToServ = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  var servprov_gid = aux.servprov_gid;
  var servprov_xid = aux.servprov_xid;
  var serv_attribute4 = aux.serv_attribute4;  //货代邮箱
  var etd = aux.etd;
  var fob_cut_off_time = aux.fob_cut_off_time;  //FOB截单时间
  var booking_remark = aux.booking_remark;

  if (rows.length <= 0) {
    throw '请勾选数据'
  }
  if (_isNullOrEmpty(servprov_gid)) {
    throw '请选择货代'
  }
  // 1、校验货代是否有邮箱
  if (_isNullOrEmpty(serv_attribute4)) {
    throw '选择的货代['+ servprov_xid +']未维护邮箱，请维护货代邮箱'
  }
  // 2、循环基础订单，获取ob_gid_list，并更新货代等信息
  var ob_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    ob_gid_list.add(rows[i].order_base_gid);
  }
  $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list).set("servprov_gid",servprov_gid).set("etd",etd).set("booking_remark",booking_remark).set("fob_cut_off_time",fob_cut_off_time).set("servprov_email",serv_attribute4).update();

  common.fobServprovCreateEmailFunc($,rows,aux);

  // 3、返回成功信息
  response.code = 'none';
  response.message = '发送成功'
}

// 发起订舱委托确认-自动发送邮件给货代和关务
common.fobServprovCreateEmailFunc = function($,rows,aux){
  var otmHost = $.preferenceService.getString("OtmHost", null, null);

  // 0、获取操作用户的中文名和邮箱
  var user_name = $.userName;
  var user = user_name.toString().replace("TRINA.","");
  var user_email = '';
  //var user_list = $.queryService.select("gl_user").eq("gl_user_gid",user_name).findAll();
  var user_list = $.queryService.select("choice").eq("category", "user_id").eq("value", user_name).findAll()
  var user_email_list = $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1",user_name).findAll();
  if (user_list.length > 0) {
    user = user_list[0].label;
  }
  if (user_email_list.length > 0) {
    if (_isNullOrEmpty(user_email_list[0].des)) {
      throw '用户['+ user_name +']未维护邮箱基础数据，请联系IT处理'
    }else {
      if (common.checkSpecialStr(user_email_list[0].des.toString())) {
        throw '用户['+ user_name +']维护的邮箱基础数据['+ user_email_list[0].des +']存在特殊字符，请重新维护'
      }else {
        user_email = user_email_list[0].des;
      }
    }
  }
  var serv_attribute4 = aux.serv_attribute4;
  // 1、构造excel数据
  var ob_gid_str = '';
  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      ob_gid_str = "'" + rows[0].order_base_gid + "'";
    }else {
      ob_gid_str = ob_gid_str + ",'" + rows[i].order_base_gid + "'";
    }
  }

  var select_sql = "select ob.plan_arrange_date,ob.bl_no,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,obl.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date  from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where obl.scp_deleted!='Y' and ob.order_base_gid in ("+ ob_gid_str +")";
  logmsg("============select_sql=============" + select_sql)
  var data = $.queryService.jdbcTemplate.queryForList(select_sql);
  var box_sql = "select ob.order_base_xid,b.container_mode,b.container_quantity from tri_box_volume_line b left join tri_order_base ob on ob.order_base_gid = b.order_base_gid where b.order_base_gid in ("+ ob_gid_str +")";
  var box_data = $.queryService.jdbcTemplate.queryForList(box_sql);
  // 2、构造邮件
  // 2.1、标题
  var servprov_xid = aux.servprov_gid.toString().replace('TRINA.','');
  var dc_time=common.formatDateTime(common.now(), 'yyyy-MM-dd').toString()
  var title="订舱委托("+ servprov_xid + "/" + rows[0].inco_term_gid + "/" + rows[0].portofd__location_xid + "/" + rows[0].opi_number + "/" + rows[0].customer +")"+dc_time;
  if (otmHost.indexOf('otm.trinasolar')<0) {
    title="订舱委托("+ servprov_xid + "/" + rows[0].inco_term_gid + "/" + rows[0].portofd__location_xid + "/" + rows[0].opi_number + "/" + rows[0].customer +")(测试)"+dc_time;
  }
  // 2.2、正文
  var content="订舱备注:"+(common.isNullOrEmpty(aux.booking_remark)?"":aux.booking_remark)+"<br/>"
  content += "订舱委托邮件提醒，具体信息如下：\n\t"
  content = content + "<table cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI到行</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>供应商</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>客户名</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>贸易方式</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>物流操作人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>预计提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>UTILITY  OR DISTRIBUTION</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>截单时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap; ' bgcolor='#FFFF00'>计划放货日期</th></tr>"
  var user_map = common.hashMap();
  var gw_list=new java.util.HashSet();
  var log_work_group_list=new java.util.HashSet();
  for (var k = 0; k < data.length; k++) {
    data[k].put("servprov_xid",aux.servprov_xid); //委托货代
    data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
    data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : data[k].early_pickup_date.toString().substring(0,10);
    data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : data[k].require_etd.toString().substring(0,10);
    data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : data[k].require_eta.toString().substring(0,10);
    data[k].port_of_load_location_gid = _isNullOrEmpty(data[k].port_of_load_location_gid) ? '' : data[k].port_of_load_location_gid.toString().replace('TRINA.','');
    data[k].port_of_dis_location_gid = _isNullOrEmpty(data[k].port_of_dis_location_gid) ? '' : data[k].port_of_dis_location_gid.toString().replace('TRINA.','');
    data[k].plan_arrange_date = _isNullOrEmpty(data[k].plan_arrange_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].plan_arrange_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')

    gw_list.add(data[k].region)
    log_work_group_list.add(data[k].log_work_group)
    var etd = _isNullOrEmpty(aux.etd) ? '' : common.formatDateTime(aux.etd, 'yyyy-MM-dd');
    var fob_cut_off_time = _isNullOrEmpty(aux.fob_cut_off_time) ? '' : common.getDateStr(aux.fob_cut_off_time);
    content = content + "<tr><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].bl_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].region +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].gpi_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].new_ac_set +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ servprov_xid +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ (_isNullOrEmpty(data[k].customer) ? '' : data[k].customer) +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].INCO_TERM_GID +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ user +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].CHANNEL +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ etd +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ fob_cut_off_time +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].plan_arrange_date +"</td></tr>";
  }
  content = content + "</table>"
  content += "<META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>箱型箱量信息如下：</h4>"

  //正文新增箱型箱量
  content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>基础订单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th></tr>"
  for (var b = 0; b < box_data.length; b++) {
    box_data[b].order_base_xid = _isNullOrEmpty(box_data[b].order_base_xid) ? '' : box_data[b].order_base_xid;
    box_data[b].container_mode = _isNullOrEmpty(box_data[b].container_mode) ? '' : box_data[b].container_mode;
    box_data[b].container_quantity = _isNullOrEmpty(box_data[b].container_quantity) ? '' : box_data[b].container_quantity;
    content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].order_base_xid +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_mode +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_quantity +"</td></tr>";
  }
  content = content + "</table>"
  content = content + "谢谢！"

  // 2.3、邮箱列表
  var emailList = common.arrayList();//接收邮箱列表
  if(!_isNullOrEmpty(user_email)){
    emailList.add(user_email);
  }

  if (!_isNullOrEmpty(serv_attribute4)) {
    var servprov_email_list = serv_attribute4.split(',');
    for (var m = 0; m < servprov_email_list.length; m++) {
      logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
      if (common.checkSpecialStr(servprov_email_list[m].toString())) {
        throw '承运商['+ servprov_xid +']维护的邮箱数据['+serv_attribute4+']存在特殊字符，请重新维护'
      }
    }
    emailList.addAll(servprov_email_list);
  }
  logmsg("emailList=========="+emailList);
  var gw_list1=common.arrayList()
  gw_list.forEach(function (gw) {
    gw_list1.add(gw)
  })
  var basemodel_list = $.queryService.select("basemodel").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",gw_list1).findAll();
  if (basemodel_list.size() <= 0) {
    throw '未查询到区域'+ gw_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
  }else {
    for (var m = 0; m < basemodel_list.length; m++) {
      emailList.add(basemodel_list[m].des);
    }
  }
  var log_work_group_list1=common.arrayList()
  log_work_group_list.forEach(function (log_work_group) {
    log_work_group_list1.add(log_work_group)
  })
  var basemodel_list = $.queryService.select("basemodel").eq("query_type","WORK_GROUP").in("des",log_work_group_list1).findAll();
  var basemodel_id_list=common.arrayList()
  if (basemodel_list.length){
    basemodel_list.forEach(function (basemodel) {
      basemodel_id_list.add(basemodel.id)
    })
    var user_list=$.queryService.select("basemodel_line").in("basemodel_id",basemodel_id_list).findAll("gl_user_gid")
    if (user_list.length){
      var user_id_list=common.arrayList()
      user_list.forEach(function (user) {
        user_id_list.add(user.gl_user_gid)
      })
      var user_email_list=$.queryService.select("basemodel").eq("query_type","user_email").in("sou1",user_id_list).findAll("des")
      if (user_email_list.length){
        user_email_list.forEach(function (user_email) {
          emailList.add(user_email.des)
        })
      }
      logmsg("========物流工作组对应的邮件为"+common.toJson(user_email_list))
    }
  }



  var file_return = common.designateServprovCreateEmail($,data,ob_gid_str);

  var fileName = "订舱委托_"+ servprov_xid +".xls"
  //记录邮件发送日志
  var email_log_map=common.hashMap()
  email_log_map.put("email_type","FOB邮件")
  email_log_map.put("email_from","mail.trinasolar.com")
  email_log_map.put("email_to",emailList)
  email_log_map.put("email_title",title)
  email_log_map.put("email_text",content)
  email_log_map.put("insert_user",user_name)
  $.queryService.insert("email_log",email_log_map);
  common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
}

//修改件毛体打开panel
actions.openUpdateJmt = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  //2023-08-11新增校验：报关状态为已使用台账、放行、检验不能修改件毛体。
  if(rows[0].feedback_status=='已使用台账'  ){
    throw '该订单已使用台账，不能修改件毛体，如需修改请联系关务人员'
  }else if(rows[0].feedback_status=='放行'){
    throw'该订单已放行，不能修改件毛体，如需修改请联系关务人员'
  }else if(rows[0].feedback_status=='查验'){
    throw'该订单处于查验状态，不能修改件毛体，如需修改请联系关务人员'
  }
  var row=rows.length==1?rows[0]:common.hashMap(
      "total_count",null,
      "total_weight",null,
      "total_volume",null
  )
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'updateMjtPanel',
    'value': row
  })
  response.appendData(common.arrayList({
    'rawEventName': 'updateMjtPanel.showDialog',
    'rawEventData': 'data'
  }))
}


//修改件毛体确认
actions.updateMjtPanelSubmit = function($,namespace, request, response) {

  var aux = request.body.aux;
  var updateMjtPanel = aux.updateMjtPanel;
  check_jmtinfo($,updateMjtPanel)
  var rows = aux.rows;
  var order_base_gid_list=common.arrayList()
  rows.forEach(function (row) {
    order_base_gid_list.add(row.order_base_gid)
  })
  var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
  var push_cms=$.queryService.select("order_base").in("order_base_gid", order_base_gid_list).findAll("push_cms")[0].push_cms
  //更新总重量、总体积、总重量
  $.queryService.createUpdate("order_base").in("order_base_gid", order_base_gid_list)
      .set("total_count", updateMjtPanel.total_count)
      .set("total_weight",updateMjtPanel.total_weight)
      .set("jmt_file",updateMjtPanel.jmt_file)
      .set("zx_user",$.userName)
      .set("total_volume",updateMjtPanel.total_volume).update()
  //common.sendEmailToGuAndWorkGroup($,rows,updateMjtPanel,image_code,jmt_file)
  var message=null
  var shipment_list=$.queryService.select("shipment").eq("order_base_gid",rows[0].order_base_gid).findAll();
  if (shipment_list.length){
    var list=$.queryService.select("order_base_query").in("order_base_gid", order_base_gid_list).findAll()
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    //调用报关信息同步接口生成
    try {
      var result=adapterProtocolService.outputs(null, "blInformationSync", list);
      result=JSON.parse(result)
      if (result.Success==false){
        if (result.ErrorMessage.indexOf("订舱号已存在")>=0){

        }else{
          logmsg("==========接口调用失败了")
          message=result.ErrorMessage
          //common.sendEmailToGuAndWorkGroup($,rows,updateMjtPanel,image_code,push_cms,false,result.ErrorMessage)
        }
      }else{
        //发送邮件
        common.sendEmailToGuAndWorkGroup($,rows,updateMjtPanel,image_code,push_cms,true,null,null,updateMjtPanel.remark)
      }
    } catch (e) {
      logmsg("========修改件毛体调用报关同步接口报错为"+e)
    }
  }else{
    message="该基础订单未生成运单,不能推送到CMS"
  }

  //返回信息
  response.code = "none";
  if(message==null){
    response.message = "修改成功";
  }else{
    response.message = message;
  }
}
//件毛体校验
function check_jmtinfo($,updateMjtPanel) {
  if(common.isNullOrEmpty(updateMjtPanel.total_count)){
    throw '总数量不能为空'
  }
  if(common.isNullOrEmpty(updateMjtPanel.total_weight)){
    throw '总重量不能为空'
  }
  if(common.isNullOrEmpty(updateMjtPanel.total_volume)){
    throw '总体积不能为空'
  }
  if(typeof updateMjtPanel.total_count=='string'){
    updateMjtPanel.total_count=updateMjtPanel.total_count.trim()
  }
  if(typeof updateMjtPanel.total_weight=='string'){
    updateMjtPanel.total_weight=updateMjtPanel.total_weight.trim()
  }
  if(typeof updateMjtPanel.total_volume=='string'){
    updateMjtPanel.total_volume=updateMjtPanel.total_volume.trim()
  }
  if(isNaN(updateMjtPanel.total_count)){
    throw '总数量必须为数字'
  }
  if(isNaN(updateMjtPanel.total_weight)){
    throw '总重量必须为数字'
  }
  if(isNaN(updateMjtPanel.total_volume)){
    throw '总体积必须为数字'
  }
  if(common.isNullOrEmpty(updateMjtPanel.jmt_file)){
    throw '文件附件不能为空'
  }
}


//查看基础订单跳转到基础订单页面
actions.go_to_order_base = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  var obl_gid_list=$.queryService.select("order_base_line").eq("shipping_advice_gid",row.shipping_advice_gid).findAll("order_base_gid")
  //var url='/#/l/order_base_search_main?order_base_gidin'
  var otmHost = $.preferenceService.getString("OtmHost", null, null);
  if (otmHost.indexOf('otm.trinasolar')<0) {
    otmHost="http://10.32.140.217:7778"
  }
  var LogwireHost=$.queryService.select("preference").eq("key", "Logwire1Host").find().value
  var url = otmHost+ "/GC3/bridge.jsp?to="+LogwireHost+"/otm/l/order_base_search_main_jump" + "?order_base_gidin";
  if(obl_gid_list.length){
    obl_gid_list.forEach(function (obl) {
      url+=""+obl.order_base_gid+",";
    })
    //url=url.substring(0,url.length-1)
    response.code = "open";
    response.data = {
      url: url
    }
    logmsg("=======跳转连接为"+url)
  }else{
    throw '该发货通知未发放到基础订单'
  }



}

//生成订舱委托单打开panel
actions.opendesignateServprov = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows.length==1?rows[0]:common.hashMap(
      "ori_serv",null,
      "servprov_xid",null,
      "require_etd",null,
      "require_eta",null,
      "destination_port_free_date",null,
      "booking_remark",null,
      "_TX_CODE","I"
  )
  var ob_gid_list=common.arrayList()
  rows.forEach(function (row) {
    ob_gid_list.add(row.order_base_gid)
    row._TX_CODE="I"
  })
  var box_volume_lines=$.queryService.select("box_volume_line").in("order_base_gid",ob_gid_list).findAll("container_mode","container_quantity","order_base_gid")
  box_volume_lines.forEach(function (box) {
    box.order_base_xid=box.order_base_gid.replace("TRINA.","")
    box._TX_CODE="I"
  })
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    "name": "testData",
    'value': {
      rows: box_volume_lines
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'generate_booking_del1.showDialog',
    'rawEventData': 'data'
  }))
  var map1 = {
    'name': 'generate_booking_del',
    'value': row
  };
  response.appendData(map1);
  response.appendCode('dataset');
}


//基础订单--生成订舱委托单（新）确认按钮
actions.generate_booking_delSubmit = function($,namespace, request, response) {

  var aux1 = request.body.aux;
  var rows = aux1.rows; //选中的基础订单
  var box_volume_lines = aux1.testData.rows
  var aux = aux1.generate_booking_del
  logmsg("=========rows=========" + rows);
  logmsg("=========aux=========" + aux);
  logmsg("=========box_volume_lines=========" + box_volume_lines);
  var ob_gid_list = common.arrayList();
  var operate_log_list=common.arrayList()
  // 0、校验
  for (var i = 0; i < rows.length; i++) {
    if (scpStrIsNullOrEmpty(rows[i].transport_mode)) {
      throw '运输方式不能为空';
    }
    if (rows[i].order_type != rows[0].order_type) {
      throw '勾选的数据中订单类型不一致';
    }
    ob_gid_list.add(rows[i].order_base_gid);
    var booking_operate_log=common.hashMap(
        "type","生成订舱委托",
        "order_base_gid",rows[i].order_base_gid,
        "servprov_xid",aux.servprov_xid,
        "servprov_gid",aux.servprov_gid,
        "require_etd",aux.require_etd,
        "require_eta",aux.require_eta,
        "f_eta",aux.f_eta,
        "f_etd",aux.f_etd,
        "destination_port_free_date",aux.destination_port_free_date,
        "booking_remark",aux.booking_remark
    )
    operate_log_list.add(booking_operate_log)
  }
  logmsg("===========操作列表为"+common.toJson(operate_log_list))
  if (operate_log_list.length){
    $.queryService.batchInsert("booking_operate_log",operate_log_list)
  }
  //$.queryService.delete("box_volume_line").in("order_base_gid",ob_gid_list).execute()
  if(box_volume_lines.length){
    var insert_box_volume_list=common.arrayList()
    box_volume_lines.forEach(function (box_volume) {
      rows.forEach(function (row) {
        if(common.isNullOrEmpty(box_volume.order_base_gid)){
          var map=common.hashMap()
          map.put("order_base_gid",row.order_base_gid)
          map.put("container_mode",box_volume.container_mode)
          map.put("container_quantity",box_volume.container_quantity)
          insert_box_volume_list.add(map)
        }
      })
    })
    $.queryService.batchInsert("box_volume_line", insert_box_volume_list);
  }
  // 1、更新货代和要求信息及订舱状态
  // $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid)
  $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
      .set("servprov_gid","TRINA."+aux.servprov_xid)
      .set("servprov_email",aux.serv_attribute4)
      .set("require_etd",aux.require_etd)
      .set("require_eta",aux.require_eta)
      .set("f_etd",aux.f_etd)
      .set("f_eta",aux.f_eta)
      .set("destination_port_free_date",aux.destination_port_free_date)
      .set("booking_remark",aux.booking_remark)
      .set("booking_commission_date",common.now())
      .set("booking_status","booking_commission")
      .set("current_node","booking_commission")
      .update();
  //调用订舱委托同步接口
  common.build_booking_commission_jsonObject($,rows,aux)

  // 2、插入节点事件
  var insert_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var bl_event_map = common.hashMap();
    bl_event_map.put("bl_event_code","booking_commission"); //发起订舱委托
    bl_event_map.put("bl_event_code_simple","booking_commission"); //节点名称
    bl_event_map.put("eventdate",common.now());  //要求船期
    bl_event_map.put("business_type","3");  //业务类型
    bl_event_map.put("fob",row.servprov_gid);  //fob
    bl_event_map.put("fob_code",scpStrIsNullOrEmpty(row.servprov_gid)?null:($.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid")[0].location_xid:null));  //fob代码
    bl_event_map.put("port_of_departure",row.port_of_load_location_gid);  //起运港
    bl_event_map.put("port_of_load_location_gid",scpStrIsNullOrEmpty(row.port_of_load_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid")[0].location_xid:null));  //起运港代码
    bl_event_map.put("destination_port",row.port_of_dis_location_gid);  //目的港
    bl_event_map.put("destination_port_code",scpStrIsNullOrEmpty(row.port_of_dis_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid")[0].location_xid:null));  //目的港代码
    bl_event_map.put("etd",aux.require_etd);  //预计开船时间
    bl_event_map.put("eta",aux.require_eta);  //预计到港时间
    // bl_event_map.put("f_eta",aux.f_etd);  //驳船预计开船时间
    // bl_event_map.put("f_etd",aux.f_etd);  //驳船预计到港时间
    bl_event_map.put("destination_port_free_date",aux.destination_port_free_date);  //目的港免箱期
    bl_event_map.put("event_received_date",common.now()); //发起订舱委托时间
    bl_event_map.put("remark","货代:"+aux.servprov_xid+";订舱备注:"+aux.booking_remark); //订舱备注
    bl_event_map.put("order_base_gid",row.order_base_gid); //对应基础订单
    bl_event_map.put("data_source","manual"); //数据来源
    bl_event_map.put("identify",$.userName); //身份验证
    // $.queryService.insert("bl_event",bl_event_map);
    insert_list.add(bl_event_map);
  }
  if (insert_list.length>0){
    $.queryService.batchInsert("bl_event", insert_list);
  }

  // 23-03-17 gaoyang 增加发送订舱委托邮件功能
  // common.designateServprovCreateEmailFunc($,rows,aux);
  var msg = '';
  if (!_isNullOrEmpty(aux.serv_attribute4)) {
    common.designateServprovCreateEmailFunc($,rows,aux);
  }else {
    throw '选择的承运商未维护邮箱地址'
  }

  // 发送发货通知反馈接口
  common.shipping_advice_transport_feedback_send($,rows,"","booking_commission","",common.now());

  //返回信息
  response.code = "none";
  response.message = "操作成功";
}


//异步导出下载链接
actions.go_downloadFile = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  var code=row.task_key
  var otmHost = $.preferenceService.getString("OtmHost", null, null);
  var LogwireHost=$.queryService.select("preference").eq("key", "LogwireHost").find().value
  var url=LogwireHost+"/handler/fileDownload?path="+code
  response.code = "open";
  response.data = {
    url: url
  }
}


// //发货通知-换单匹配功能
// actions.changeOrderMatching = function($,namespace, request, response) {
//   logmsg("===========changeOrderMatching=========")
//   var rows = request.body.selectedRows;
//   var aux = request.body.aux;
//   logmsg("===========rows=========" + rows)
//   logmsg("===========aux=========" + aux)
//
//   if (rows.length <= 0) {
//     throw '请勾选原发货通知后再操作'
//   }else if (rows.length > 1) {
//     throw '仅能勾选一条发货通知进行操作'
//   }
//
//   var old_shipping_advice_xid = rows[0].shipping_advice_xid;
//   var old_shipping_advice_gid = rows[0].shipping_advice_gid;
//   var new_shipping_advice_xid = aux.shipping_advice_xid;
//   var new_shipping_advice_gid = _isNullOrEmpty(aux.shipping_advice_gid) ? ('TRINA.'+new_shipping_advice_xid) : aux.shipping_advice_gid;
//   var scpChangeOrderData = common.hashMap();
//   scpChangeOrderData.put("old_shipping_advice_xid",old_shipping_advice_xid);
//   scpChangeOrderData.put("old_shipping_advice_gid",old_shipping_advice_gid);
//   scpChangeOrderData.put("new_shipping_advice_xid",new_shipping_advice_xid);
//   scpChangeOrderData.put("new_shipping_advice_gid",new_shipping_advice_gid);
//   logmsg("===========scpChangeOrderData=========" + scpChangeOrderData)
//
//   // 1、第一轮根据柜号匹配
//   var sql1 = "select sdl1.shipping_advice_line_xid as old_shipping_advice_line_xid,sdl1.lot_no as old_lot_no,sdl1.qty as old_qty,sdl1.qty as old_matching_qty,sdl2.shipping_advice_line_xid as new_shipping_advice_line_xid,sdl2.lot_no as new_lot_no,sdl2.qty as new_qty,sdl2.qty as new_matching_qty from tri_shipping_advice_line sdl1 left join tri_shipping_advice_line sdl2 on sdl2.lot_no = sdl1.lot_no where sdl1.shipping_advice_gid = '"+ old_shipping_advice_gid +"' and sdl2.shipping_advice_gid = '"+ new_shipping_advice_gid +"' and sdl1.lot_no is not null and sdl1.lot_no not like '%更新%'";
//   logmsg("=========sql1========" + sql1);
//   var list1 = $.queryService.jdbcTemplate.queryForList(sql1);
//   logmsg("=========list1=======111==" + list1);
//
//   // 2、第二轮根据数量匹配(若原发货通知明细有根据柜号未能匹配的柜信息行，才进行数量匹配)
//   var new_line_id_list = common.arrayList();  //记录已匹配上的新发货通知明细id
//   var new_line_id_str = common.arrayList();  //记录已匹配上的新发货通知明细id
//   var no_matching_old_line_id_list = common.arrayList();  //记录未匹配上的原发货通知明细id
//   // 2.1、记录按柜号匹配的结果
//   for (var i = 0; i < list1.length; i++) {
//     if (list1[i].new_shipping_advice_line_xid) {
//       new_line_id_list.add(list1[i].new_shipping_advice_line_xid)
//     }else {
//       no_matching_old_line_id_list.add(list1[i].old_shipping_advice_line_xid)
//     }
//   }
//   // 2.2、若有未匹配成功的原发货通知明细，则继续按照数量匹配一次
//   var select1 = $.queryService.select("shipping_advice_line").eq("shipping_advice_gid",new_shipping_advice_gid)
//   if (new_line_id_list.length > 0) {
//     select1.notIn("shipping_advice_line_gid",new_line_id_list)
//   }
//   var new_line_other_id_list = select1.findAll("shipping_advice_line_xid","lot_no","qty")
//   if (no_matching_old_line_id_list.length > 0) {
//     for (var i = 0; i < list1.length; i++) {
//       if (_isNullOrEmpty(list1[i].new_shipping_advice_line_xid)) {
//         for (var j = 0; j < new_line_other_id_list.length; j++) {
//           if (parseFloat(new_line_other_id_list[j].qty) == parseFloat(list1[i].old_qty)) {
//             //有数量一致的情况，则匹配上
//             list1[i].new_shipping_advice_line_xid = new_line_other_id_list[j].shipping_advice_line_xid;
//             list1[i].new_lot_no = new_line_other_id_list[j].lot_no;
//             list1[i].new_qty = new_line_other_id_list[j].qty;
//             list1[i].new_matching_qty = new_line_other_id_list[j].qty;
//             new_line_other_id_list.remove(j)
//             break;
//           }
//         }
//       }
//     }
//   }
//
//   var count = 0;
//   list1.forEach(function (item) {
//     item.put("_TX_CODE","I")
//     // item.put("seq_id",parseInt(count))
//     count++
//   })
//   logmsg("=========list1=======222==" + list1);
//   response.setCode('dataset')
//   response.appendCode('raw_event')
//   response.appendData({
//     'name': 'scpChangeOrderMatching',
//     'value': {
//       rows: list1
//     }
//   })
//   response.appendData(common.arrayList({
//     'rawEventName': 'scpChangeOrderMatching.showDialog',
//     'rawEventData': 'data'
//   }))
//
//
//   //新老发货通知gid存储
//   var map1 = {
//     "name": "scpChangeOrderData",
//     "value": scpChangeOrderData
//   };
//   response.appendData(map1);
//   response.appendCode('dataset');
// }

// 基础订单换单备注--打开panel
actions.obRemarkListOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var datas = common.arrayList();
  var row=rows[0]
  datas=$.queryService.select("order_base_remark").eq("order_base_gid",row.order_base_gid).orderBy("insert_date", true).findAll()
  var count=1;
  datas.forEach(function (item) {
    item.put("_TX_CODE","I")
    item.put("seq_id",count)
    count++
  })
  response.setCode('dataset')
  response.appendCode('raw_event')
  //国内运力登记
  response.appendData({
    'name': 'obRemarkData',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'obRemarkData.showDialog',
    'rawEventData': 'data'
  }))
}

// 基础订单换单备注确认按钮
actions.obRemarkDataSubmit = function($,namespace, request, response) {
  var aux = request.body.aux;
  var remarkList = aux.testData.rows;  //备注信息
  var rows = aux.rows   //勾选的基础订单
  logmsg("remarkList===========" + remarkList);

  if (rows.length <= 0) {
    throw '请勾选一条基础订单进行操作';
  }else if (rows.length > 1) {
    throw '请勾选一条基础订单进行操作';
  }

  var order_base_gid = rows[0].order_base_gid;
  var insertList = common.arrayList();
  var scp_onload_remark = "";

  remarkList.forEach(function (remark) {
    var insertMap = common.hashMap();
    insertMap.put("order_base_gid",order_base_gid)
    insertMap.put("scp_change_code",remark.scp_change_code)
    insertMap.put("remark",remark.remark)
    insertList.add(insertMap);

    scp_onload_remark = (scp_onload_remark == "") ? (remark.scp_change_code + ":" + remark.remark +";") : (scp_onload_remark + "\n\t" + (remark.scp_change_code + ":" + remark.remark) +";");
  })

  if (remarkList.length <= 0 || insertList.length > 0) {
    var delete_sql = "delete from tri_order_base_remark where order_base_gid = '"+ order_base_gid +"'";
    logmsg("delete_sql===========" + delete_sql);
    $.queryService.jdbcTemplate.update(delete_sql)
  }
  if (insertList.length > 0) {
    $.queryService.batchInsert("order_base_remark",insertList);
  }

  $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("scp_onload_remark",scp_onload_remark).update();

  response.code = 'none';
  response.message = '操作成功'
}

// 运单换单备注--打开panel
actions.shipRemarkListOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var datas = common.arrayList();
  if (rows.length > 0) {
    var row=rows[0]
    datas=$.queryService.select("shipment_remark").eq("shipment_gid",row.shipment_gid).orderBy("insert_date", true).findAll()
  }
  var count=1;
  datas.forEach(function (item) {
    item.put("_TX_CODE","I")
    item.put("seq_id",count)
    count++
  })
  response.setCode('dataset')
  response.appendCode('raw_event')
  //国内运力登记
  response.appendData({
    'name': 'shipRemarkData',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'shipRemarkData.showDialog',
    'rawEventData': 'data'
  }))
}

// 运单换单备注确认按钮
actions.shipRemarkDataSubmit = function($,namespace, request, response) {
  var aux = request.body.aux;
  var remarkList = aux.testData.rows;  //备注信息
  var rows = aux.rows   //勾选的运单
  logmsg("remarkList===========" + remarkList);

  if (rows.length <= 0) {
    throw '请勾选运单进行操作';
  }

  var insertList = common.arrayList();
  var deleteStr = '';

  for (var i = 0; i < rows.length; i++) {
    if (i == 0) {
      deleteStr = "'" + rows[0].shipment_gid + "'";
    }else {
      deleteStr = deleteStr + ",'" + rows[i].shipment_gid + "'";
    }

    var scp_onload_remark = "";
    var shipment_gid = rows[i].shipment_gid;
    remarkList.forEach(function (remark) {
      var insertMap = common.hashMap();
      insertMap.put("shipment_gid",shipment_gid)
      insertMap.put("scp_change_code",remark.scp_change_code)
      insertMap.put("remark",remark.remark)
      insertList.add(insertMap);

      scp_onload_remark = (scp_onload_remark == "") ? (remark.scp_change_code + ":" + remark.remark +";") : (scp_onload_remark + "\n\t" + (remark.scp_change_code + ":" + remark.remark) +";");
    })
    $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("scp_onload_remark",scp_onload_remark).update();
  }

  if (remarkList.length <= 0 || insertList.length > 0) {
    logmsg("deleteStr===========" + deleteStr);
    var delete_sql = "delete from tri_shipment_remark where shipment_gid in ("+ deleteStr +")";
    logmsg("delete_sql===========" + delete_sql);
    $.queryService.jdbcTemplate.update(delete_sql)
  }

  if (insertList.length > 0) {
    $.queryService.batchInsert("shipment_remark",insertList);
  }


  response.code = 'none';
  response.message = '操作成功'
}

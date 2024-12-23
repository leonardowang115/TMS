function logmsg(msg) {
    common.getLogger("**********ob_test.js**********").info(msg);
}


//基础订单-按车次发放-打开panel
actions.tmObInlandReleaseToOrByModelOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=====tmObInlandReleaseToOrByModelOpenPanel=====rows=============" + rows)
  logmsg("=====tmObInlandReleaseToOrByModelOpenPanel=====aux=============" + aux)

  var linesData = aux.linesData;
  var map = common.hashMap();

  if (_isNullOrEmpty(linesData) || linesData.length <= 0) {
    var obIdList = common.arrayList()
    for (var i = 0; i < rows.length; i++) {
      obIdList.add(rows[i].id)
    }
    linesData = $.queryService.select("tm_order_base_line").isIn("order_base_id",obIdList).ne("scp_deleted","Y").findAll();
  }

  if (linesData.size() <= 0) {
    throw '根据勾选的基础订单，未查到明细数据，请刷新后重试'
  }else {
    for (var i = 0; i < linesData.length; i++) {
      if (linesData[i].unreleased_qty > 0 && linesData[0].product_code != linesData[i].product_code) {
        throw '操作的明细数据中，有多种产品，不能按车次发放'
      }
    }
  }
  var equipment_group = rows[0].equipment_group;
  var md_model_load_configQuery = $.queryService.select("md_model_load_configQuery").eq("product_code",linesData[0].product_code).eq("equipment_group",equipment_group).findAll();
  var pallets_num = 0;
  if (md_model_load_configQuery.size() > 0) {
    pallets_num = md_model_load_configQuery[0].pallets;
  }
  map.put("product_code",linesData[0].product_code);
  map.put("equipment_group",equipment_group);
  map.put("pallets",pallets_num);
  map.put("qty_per_pallets",0);

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'tmObInlandReleaseToOrByModelPanel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'tmObInlandReleaseToOrByModelOpenPanel1.showDialog',
    'rawEventData': 'data'
  }))
}

// 基础订单-按车次发放
actions.tmObReleaseToOrByModelSubmit = function($,namespace, request, response) {
  // $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  logmsg("==========tmObReleaseToOrByModelSubmit========")
  var aux = request.body.aux;
  var rows = aux.rows;
  var type_check_map = common.hashMap();
  var check_map = common.hashMap();
  var tmObInlandReleaseToOrByModelPanel = aux.tmObInlandReleaseToOrByModelPanel;
  var linesData = aux.linesData;
  var selectAll = aux.selectAll;
  // logmsg("===========aux==========" + aux);
  // logmsg("===========rows==========" + rows);
  // logmsg("===========tmObInlandReleaseToOrByModelPanel==========" + tmObInlandReleaseToOrByModelPanel);
  // logmsg("===========linesData==========" + linesData);

  // 1、校验所填数据是否有值
  var product_code = tmObInlandReleaseToOrByModelPanel.product_code;  //产品
  var equipment_group = tmObInlandReleaseToOrByModelPanel.equipment_group;  //车型
  var pallets = tmObInlandReleaseToOrByModelPanel.pallets;  //托盘数
  var qty_per_pallets = tmObInlandReleaseToOrByModelPanel.qty_per_pallets;  //每托片数
  if (_isNullOrEmpty(product_code)) {
    throw '产品不能为空，请勾选产品不为空的明细数据，再操作'
  }else if (_isNullOrEmpty(equipment_group)) {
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
    var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[0].id).find();
    if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[0].version) {
      //基础订单[{0}]已被他人更新，请刷新后重试
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
    }
    tmOrderBaseDataBase.equipment_group = equipment_group;
    // 2、按托盘数分割明细数据
    logmsg("=====pallets===" + pallets)
    logmsg("=====linesData=======1===========" + linesData)
    // 若勾选了全部明细，则重新获取明细数据
    if (selectAll) {
      var oblIdList = common.arrayList();
      for (var i = 0; i < linesData.length; i++) {
        oblIdList.add(linesData[i].id);
      }
      var linesDataOther = $.queryService.select("tm_order_base_line_query").eq("order_base_id",rows[0].id).notIn("id",oblIdList).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      if (linesDataOther.length > 0) {
        linesData.addAll(linesDataOther);
      }
      logmsg("=====linesData.length=====2=====" + linesData.length);
    }
    if (linesData.size() <= 0) {
      // var sql = "select * from tri_order_base_line where order_base_gid = '"+ rows[0].order_base_gid +"' and unreleased_qty > 0";
      // logmsg("=============sql=============" + sql);
      // linesData = $.queryService.jdbcTemplate.queryForList(sql);
      var linesDataList = $.queryService.select("tm_order_base_line").eq("order_base_id",rows[0].id).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      linesData = linesDataList;
    }
    logmsg("=====linesData=======2=========" + linesData)
    if (linesData.size() <= 0) {
      throw '根据勾选的基础订单，未查询到有效的基础订单明细'
    }else {
      // if (tmOrderBaseDataBase.order_type.indexOf("国内") >= 0) {
      //   // 国内操作
      //   var returnMap = common.tmObInlandCheckToReleaseCmbu($,tmOrderBaseDataBase,linesData,check_map,type_check_map);
      //   var cost_center = returnMap.get("cost_center");
      //   var booking_no_str = returnMap.get("booking_no_str");
      // }
      for (var i = 0; i < linesData.length; i++) {

        if (linesData[0].inco_term != linesData[i].inco_term) {
          throw '不能选择不同贸易条款的基础订单明细'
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
        $.queryService.createUpdate("tm_order_base_line").eq("id",linesData[i].id).set("unreleased_qty",(linesData[i].qty-(linesData[i].released_qty+linesData[i].unreleased_qty))).set("released_qty",(linesData[i].released_qty+linesData[i].unreleased_qty)).set("unreleased_pallets",(linesData[i].pallets-(multiple+linesData[i].released_pallets))).set("released_pallets",(multiple+linesData[i].released_pallets)).update();
        linesData[i].unreleased_pallets = multiple;
      }
    }

    // var linesDataMap = splitLinesDateByPallet(pallets,linesData);
    var linesDataMap = common.tmSplitLinesDateByPallet1(pallets,linesData);
    logmsg("=====linesDataMap===" + linesDataMap)
    if (tmOrderBaseDataBase.order_type.indexOf("海外") >= 0) {
      // 海外操作
      tmObOverseaReleaseToOrByModel($,tmOrderBaseDataBase,linesDataMap);
    }else if (tmOrderBaseDataBase.order_type.indexOf("国内") >= 0) {
      // 国内操作
      tmObInlandReleaseToOrByModel($,tmOrderBaseDataBase,linesDataMap);
    }
    //2023-04-10 gaoyang 新增免费片数需求
    var orgid_str = '';
    for (var i = 0; i < linesData.length; i++) {
      var lineDataFree = linesData[i];

      var check_is_free_qty_sql = "select count(1) as countt from tri_tm_order_release_line where is_free_qty = 1 and order_base_line_id = '"+ lineDataFree.id +"'";
      logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
      var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
      if (check_is_free_qty_list[0].countt <= 0) {
        if ((lineDataFree.unreleased_qty + lineDataFree.released_qty) == lineDataFree.qty) {
          if (!_isNullOrEmpty(lineDataFree.free_qty) && lineDataFree.free_qty > 0) {
            // 1、分别找到基础订单明细对应的某一条运输订单明细，并更新至免费片数、
            // 2、更新运输订单头上的免费片数字段
            var select_free_qty_sql = "select order_release_id,id,order_base_line_id from tri_tm_order_release_line where order_base_line_id = '"+ lineDataFree.id +"' order by insert_date desc";
            var select_free_qty_list = $.queryService.jdbcTemplate.queryForList(select_free_qty_sql);
            if (select_free_qty_list.size() > 0) {
              // 更新第一条的免费片数
              $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_id",select_free_qty_list[0].order_base_line_id).set("free_qty",lineDataFree.free_qty).set("is_free_qty",1).update();
              // 清空其他数据的免费片数
              $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_id",lineDataFree.id).ne("order_base_line_id",select_free_qty_list[0].order_base_line_id).set("free_qty",0).set("is_free_qty",0).update();
              for (var j = 0; j < select_free_qty_list.length; j++) {
                if (j == 0) {
                  orgid_str = "'" + select_free_qty_list[0].order_release_id + "'";
                }else {
                  orgid_str = orgid_str + ",'" + select_free_qty_list[j].order_release_id + "'";
                }
              }
            }
          }
        }
      }
    }
    // 更新头上的免费片数
    if (orgid_str != '') {
      var orgid_str_sql = "SELECT SUM(nvl(free_qty,0)) as sum_free_qty,order_release_id FROM tri_tm_order_release_line WHERE order_release_id in ("+ orgid_str +") group by order_release_id";
      logmsg("======orgid_str_sql======" + orgid_str_sql);
      var orgid_str_list = $.queryService.jdbcTemplate.queryForList(orgid_str_sql);
      for (var i = 0; i < orgid_str_list.length; i++) {
        $.queryService.createUpdate("tm_order_release").eq("id",orgid_str_list[i].order_release_id).set("free_qty",orgid_str_list[i].sum_free_qty).update();
      }
    }

    var check_sql = "SELECT SUM(QTY) as sum_qty,SUM(UNRELEASED_QTY) as sum_unreleased_qty FROM TRI_TM_ORDER_BASE_LINE WHERE scp_deleted!='Y' and ORDER_BASE_ID = '"+ rows[0].id +"'";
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
        $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("status","released").update();
      }else if (parseFloat(check_list[0].sum_qty.toString()) > parseFloat(check_list[0].sum_unreleased_qty.toString())) {
        // 部分发放
        $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("status","partial_released").update();
      }else {
        // 取消发放
        $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("status","new").update();
      }
    }
  }

  response.code = 'none';
  response.message = '发放成功';
}

// 基础订单-按车次发放-海外
function tmObOverseaReleaseToOrByModel($,row,linesDataMap) {
  logmsg("==========tmObOverseaReleaseToOrByModel========")
  var linesDataSplitListA = linesDataMap.linesDataSplitListA; //分别发放
  var linesDataSplitListB = linesDataMap.linesDataSplitListB; //合并发放
  logmsg("==========linesDataSplitListA.length========" + linesDataSplitListA.length);
  logmsg("==========linesDataSplitListB.length========" + linesDataSplitListB.length);
  var check_data = false;
  var check_map = common.hashMap();

  var head = row;

  if (linesDataSplitListA.size() > 0) {
    //3.2.2、构造头明细数据插表
    //3.2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",head.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }
    //3.2.2.2、循环基础订单明细分别构造数据
    for (var k = 0; k < linesDataSplitListA.length; k++) {
      if (k > 0) {
        is_rate_bs_flag = 0;
      }
      if (linesDataSplitListA[k].unreleased_qty > 0) {
        //有发放数量的明细数据才参与发放
        var releaseLines = common.arrayList();
        releaseLines.add(linesDataSplitListA[k]);
        // 国际数据校验
        var returnMap = common.tmObSeaCheckToReleaseCmbu($,head,releaseLines,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");

        var order_release_id = createTmCmbuOrderRelease($,head,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
      }
    }
  }else {
    check_data = true;
  }

  if (linesDataSplitListB.size() > 0) {
    // 分别发放-类比按数量发放
    //3.2.2、构造头明细数据插表
    //3.2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",head.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }

    // 国际数据校验
    var returnMap = common.tmObSeaCheckToReleaseCmbu($,head,linesDataSplitListB,check_map,type_check_map);
    var cost_center = returnMap.get("cost_center");
    var booking_no_str = returnMap.get("booking_no_str");

    var order_release_id = createTmCmbuOrderRelease($,head,cost_center,linesDataSplitListB,booking_no_str,is_rate_bs_flag,check_map)
  }else {
    if (check_data) {
      throw '出错，请刷新后重试'
    }
  }
}
// 基础订单-按车次发放-国内
function tmObInlandReleaseToOrByModel($,row,linesDataMap) {
  logmsg("==========tmObInlandReleaseToOrByModel========")
  var linesDataSplitListA = linesDataMap.linesDataSplitListA; //分别发放
  var linesDataSplitListB = linesDataMap.linesDataSplitListB; //合并发放
  logmsg("==========linesDataSplitListA.length========" + linesDataSplitListA.length);
  logmsg("==========linesDataSplitListB.length========" + linesDataSplitListB.length);
  var check_data = false;
  var check_map = common.hashMap();

  var head = row;

  if (linesDataSplitListA.size() > 0) {
    // 分别发放-类比按明细发放
    //3.2.2、构造头明细数据插表
    //3.2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",head.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }
    //3.2.2.2、循环基础订单明细分别构造数据
    for (var k = 0; k < linesDataSplitListA.length; k++) {
      if (k > 0) {
        is_rate_bs_flag = 0;
      }
      if (linesDataSplitListA[k].unreleased_qty > 0) {
        //有发放数量的明细数据才参与发放
        var releaseLines = common.arrayList();
        releaseLines.add(linesDataSplitListA[k]);
        // 国内数据校验
        var returnMap = common.tmObInlandCheckToReleaseCmbu($,head,releaseLines,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");

        var order_release_id = createTmCmbuOrderRelease($,head,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
      }
    }
  }else {
    check_data = true;
  }

  if (linesDataSplitListB.size() > 0) {
    // 分别发放-类比按数量发放
    //3.2.2、构造头明细数据插表
    //3.2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",head.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }

    // 国际数据校验
    var returnMap = common.tmObInlandCheckToReleaseCmbu($,head,linesDataSplitListB,check_map,type_check_map);
    var cost_center = returnMap.get("cost_center");
    var booking_no_str = returnMap.get("booking_no_str");

    var order_release_id = createTmCmbuOrderRelease($,head,cost_center,linesDataSplitListB,booking_no_str,is_rate_bs_flag,check_map)
  }else {
    if (check_data) {
      throw '出错，请刷新后重试'
    }
  }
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

// 基础订单-按车次发放-230425-gaoyang-同业务讨论后调整逻辑
/*
  1、将零散预先将零散、正好整车的柜拼起来-两两拼车；
  2、剩余的仅剩下：a、托盘数大于标准托盘数；b、小于标准托盘数
  3、按库区分组，并按托盘总数从大到小排序，内部优先拼整车，不足则下一个库区向上补全
*/
common.tmSplitLinesDateByPallet1 = function(pallets_number,linesData) {
  logmsg("==========tmSplitLinesDateByPallet1========")
  // logmsg("==========tmSplitLinesDateByPallet1====pallets_number====" + pallets_number)
  // logmsg("==========tmSplitLinesDateByPallet1====linesData====" + linesData)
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

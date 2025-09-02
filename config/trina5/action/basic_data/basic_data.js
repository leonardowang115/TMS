function logmsg(msg) {
    common.getLogger("**********basic_data.js**********").info(msg);
}

// 基础数据失效启用
actions.active_md_base_data = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (!common.isNullOrEmpty(rows[0].is_active)) {
        // 启用
        $.queryService.createUpdate("md_base_data").in("id",ids_list).set("is_active",null).update();
    }else {
        // 失效
        $.queryService.createUpdate("md_base_data").in("id",ids_list).set("is_active","失效").update();
    }
    response.code = 'none';
    response.message = '操作成功'
}

// 车辆拉入黑名单
actions.tm_join_black = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        ids_list.add(rows[i].id);
    }
    $.queryService.createUpdate("md_facility").in("id",ids_list).set("is_black","1").update();
    response.code = 'none';
    response.message = '操作成功'
}

//司机拉入黑名单
actions.tm_join_black_driver = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        ids_list.add(rows[i].id);
    }
    $.queryService.createUpdate("md_player").in("id",ids_list).set("is_black","1").update();
    response.code = 'none';
    response.message = '操作成功'
}


// 欧洲费用项基础数据导入
actions.md_base_cost_type_category_import = function ($, namespace, request, response) {
  logmsg("==================md_base_cost_type_category_import========start=========");
  var rows = request.body.selectedRows;//获取从excel导入的数据
  var responseMessage = '';
  var wrongCount = 0;
  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    throw '未读取到数据'
  }

  //一、获取用于下文校验的基础数据和声明必要变量
  //1、获取现有费用项基础数据
  var sysDataList = $.queryService.select("mdBaseCostTypeCategoryQuery").findAll();
  var sysDataMap = common.hashMap();
  for (var i = 0; i < sysDataList.length; i++) {
    var key = sysDataList[i].sou1 + '_' + sysDataList[i].execute_bu
    sysDataMap.put(key, sysDataList[i]);
  }
  //二、循环导入的数据分批处理
  var updateList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i].header
    var rowNum = row._row_num + 1;
    var rowMessage = '';

    var sou1 = row.sou1;//费用项
    var sou_order_type = row.sou_order_type;//业务类型
    var sou_shipment_type = row.sou_shipment_type;//运输段类型
    var sou_pricing_method = row.sou_pricing_method;//计价方式
    var execute_bu = row.execute_bu;//所属BU

    //1、数据校验
    if (common.isNullOrEmpty(sou1)) {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '费用项不能为空';
    }
    if (common.isNullOrEmpty(execute_bu)) {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '所属BU不能为空';
    }

    var key = sou1 + '_' + execute_bu;
    var updateMap = sysDataMap.get(key);
    if (common.isNullOrEmpty(updateMap)) {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '根据所属BU['+ execute_bu +']和费用项['+ sou1 +']未查询到参数配置数据，无法维护';
    }

    if (!common.isNullOrEmpty(sou_order_type) && sou_order_type != '国内物流' && sou_order_type != '国际物流') {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '业务类型仅可填写[国内物流][国际物流]或空';
    }
    if (!common.isNullOrEmpty(sou_shipment_type) && sou_shipment_type.indexOf('陆运运输')<0 && sou_shipment_type.indexOf('拖车段')<0 && sou_shipment_type.indexOf('海运段')<0 && sou_shipment_type.indexOf('空运段')<0 && sou_shipment_type.indexOf('铁运段')<0 && sou_shipment_type.indexOf('国际陆运')<0 && sou_shipment_type.indexOf('海外当地')<0) {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '运输段类型仅可填写[陆运运输][拖车段][海运段][空运段][铁运段][国际陆运][海外当地]中的一种或多种，或为空';
    }
    if (!common.isNullOrEmpty(sou_pricing_method) && sou_pricing_method != '按票' && sou_pricing_method != '按柜') {
      rowMessage = (rowMessage=='' ? '' : (rowMessage+'、')) + '计价方式仅可填写[按票]、[按柜]或空';
    }

    //2、更新信息
    if (!common.isNullOrEmpty(updateMap)) {
      updateMap.put("sou_order_type", sou_order_type);
      updateMap.put("sou_shipment_type", sou_shipment_type);
      updateMap.put("sou_pricing_method", sou_pricing_method);
    }

    //3、信息拼接
    if (rowMessage == '') {
      $.queryService.update("mdBaseCostTypeCategoryQuery", updateMap);
      updateList.add(updateMap);
    }else {
      responseMessage = responseMessage + '第['+ rowNum +']行的' + rowMessage + ';';
      wrongCount++;
    }
  }

  // responseMessage = (responseMessage=='') ? '导入成功' : ('导入成功，其中出错：'+responseMessage);
  if (updateList.length > 0 && responseMessage!='') {
    responseMessage = '导入成功，其中出错：'+responseMessage;
  }else if (responseMessage == '') {
    responseMessage = '导入成功';
  }else{
    responseMessage = '导入失败：'+responseMessage;
  }
  var responseCode = (responseMessage=='') ? 'none' : 'error';
  response.code = responseCode;
  response.message = responseMessage;
  logmsg("==================md_base_cost_type_category_import=========end==========");
}

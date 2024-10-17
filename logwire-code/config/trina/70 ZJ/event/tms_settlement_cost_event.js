function logmsg(msg){
  common.getLogger("********tms_settlement_cost_event.js********").info(msg)
}

// 支架运单费用明细插入前事件
eventHandlers.tms_settlement_cost_insert_before = function ($, event) {
  logmsg("========tms_settlement_cost_insert_before============start=========")
  var data = event.data.data;

  // 1、判断本条费用的会计科目、erp费用类型是否为空，是则继续
  var shipment_gid = data.shipment_gid; //运单号
  var accounting_subject = data.accounting_subject; //会计科目
  var erp_cost_type = data.erp_cost_type; //ERP费用类型
  // 2、查询运单成本中心属性数据，根据费用类型判断会计科目等信息
  if (_isNullOrEmpty(accounting_subject) || _isNullOrEmpty(erp_cost_type)) {
    var shipmentData = $.queryService.select("tms_settlement").eq("shipment_gid",shipment_gid).find();
    if (_isNullOrEmpty(shipmentData)) {
      throw '根据运单号['+shipment_gid+']查询不到运单数据，请刷新后重试'
    }else {
      var cost_attribute_basemodel_map = common.get_cost_attribute($)
      logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
      var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(shipmentData.cost_center)
      //成本中心属性
      logmsg("=====成本中心属性为"+cost_attribute)
      var map=common.get_cost_erp_type(data.rate_item,cost_attribute,cost_attribute_basemodel_map,data.cost_gid)
      logmsg("=========会计科目和erp类型的map为"+common.toJson(map))
      data.accounting_subject = map.accounting_subject
      data.erp_cost_type = map.erp_cost_type
      if (_isNullOrEmpty(data.tax_rate)) {
        data.tax_rate = map.tax_rate
      }
    }
  }
  logmsg("========tms_settlement_cost_insert_before=============end==========")
}

// 支架运单费用明细更新前事件
eventHandlers.tms_settlement_cost_update_before = function ($, event) {
  logmsg("========tms_settlement_cost_update_before============start=========")
  var data = event.data.data;

  // 1、判断原大类是否为基础费用，是则报错
  var id = data.id;
  var tms_settlement_cost = $.queryService.select("tms_settlement_cost").eq("id",id).find();
  if (_isNullOrEmpty(tms_settlement_cost)) {
    throw '出错，请刷新后重试'
  }else {
    if (tms_settlement_cost.cost_classification == 'basic') {
      throw '不能更新基础费用'
    }
  }
  // 2、检查费用类型是否变更，是则重新匹配会计科目
  var shipment_gid = data.shipment_gid; //运单号
  var shipmentData = $.queryService.select("tms_settlement").eq("shipment_gid",shipment_gid).find();
  //校验、非承运商阶段不能编辑
  if (shipmentData.user_defined6_icon_gid != 'TRINA.SER_AUDIT' && tms_settlement_cost.cost_classification != 'difference') {
    throw '当前处理阶段不是承运商，无法更新费用'
  }
  if (tms_settlement_cost.cost_classification == 'difference' && tms_settlement_cost.user_defined6_icon_gid != 'TRINA.SER_AUDIT') {
    throw '该条补差费用当前审批阶段不是承运商，无法更新'
  }
  if (data.rate_item != tms_settlement_cost.rate_item) {
    if (_isNullOrEmpty(shipmentData)) {
      throw '根据运单号['+shipment_gid+']查询不到运单数据，请刷新后重试'
    }else {
      var cost_attribute_basemodel_map = common.get_cost_attribute($)
      logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
      var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(shipmentData.cost_center)
      //成本中心属性
      logmsg("=====成本中心属性为"+cost_attribute)
      var map=common.get_cost_erp_type(data.rate_item,cost_attribute,cost_attribute_basemodel_map,data.cost_gid)
      logmsg("=========会计科目和erp类型的map为"+common.toJson(map))
      data.accounting_subject = map.accounting_subject
      data.erp_cost_type = map.erp_cost_type
      if (_isNullOrEmpty(data.tax_rate)) {
        data.tax_rate = map.tax_rate
      }
    }
  }
  // 3、检查是否生成对账单，是则报错
  if (tms_settlement_cost.checkbook == '1') {
    throw '该条费用已生成对账单，无法更新'
  }
  logmsg("========tms_settlement_cost_update_before=============end==========")
}

// 支架运单费用明细插入/更新后事件
eventHandlers.tms_settlement_cost_after = function ($, event) {
  logmsg("========tms_settlement_cost_after============start=========")
  var data = event.data.data;

  var shipment_gid = data.shipment_gid;

  var shipmentGidList = common.arrayList();
  shipmentGidList.add(shipment_gid);
  var map = common.calculateSettlementTotalCost($,shipmentGidList);

  var exchange_rate_map = map.get(shipment_gid).exchange_rate_map
  var total_amount = map.get(shipment_gid).total_amount
  var total_basic_expenses = map.get(shipment_gid).total_basic_expenses
  $.queryService.createUpdate("tms_settlement")
            .eq("shipment_gid",shipment_gid)
            .set("total_amount",total_amount)
            .set("total_basic_expenses",total_basic_expenses)
            .update();
  $.queryService.createUpdate("tms_shipment")
            .eq("shipment_gid",shipment_gid)
            .set("total_amount",total_amount)
            .set("total_basic_expenses",total_basic_expenses)
            .update();
  if (data.id) {
    var updateSql = "update tri_tms_settlement_cost set exchange_rate = "+exchange_rate_map.get(data.cost_gid)+" where id = '"+ data.id +"'";
    logmsg("=======updateSql======" + updateSql);
    $.queryService.jdbcTemplate.update(updateSql);
  }
  logmsg("========tms_settlement_cost_after=============end==========")
}

// 支架运单费用明细删除前事件
eventHandlers.tms_settlement_cost_delete_before = function ($, event) {
  logmsg("========tms_settlement_cost_delete_before============start=========")
  var data = event.data.data;

  // 1、判断原大类是否为基础费用，是则报错
  if (data.cost_classification == 'basic') {
    throw '不能删除基础费用'
  }
  // 2、检查费用是否已生成对账单，是则报错
  if (data.checkbook == '1') {
    throw '该条费用已生成对账单，无法删除'
  }
  // 3、是否已审批
  if (data.user_defined6_icon_gid != 'TRINA.SER_AUDIT') {
    throw '该条费用已开始审批，无法删除'
  }
  logmsg("========tms_settlement_cost_delete_before=============end==========")
}

common.calculateSettlementTotalCost =function ($,shipmentGidList) {
  var returnMap = common.hashMap();
  for (var k = 0; k < shipmentGidList.length; k++) {
    shipment_gid = shipmentGidList[k];
    var total_amount = 0;
    var total_basic_expenses = 0;
    var exchange_rate_map = common.hashMap();
    var tms_settlement = $.queryService.select("tms_settlement").eq("shipment_gid",shipment_gid).find();
    if (_isNullOrEmpty(tms_settlement)) {
      throw '根据运单号['+ shipment_gid +']查询不到运单信息，请刷新后重试'
    }else {
      var currency = tms_settlement.currency;
      if (_isNullOrEmpty(currency)) {
        throw '根据运单号['+ shipment_gid +']查询不到币种信息，请联系管理员处理'
      }else {
        var costDatasSql = "select sum(cost) as cost_sum,cost_gid,cost_classification from tri_tms_settlement_cost where shipment_gid = '"+ shipment_gid +"' group by cost_gid,cost_classification";
        var costDatas = $.queryService.jdbcTemplate.queryForList(costDatasSql);
        for (var i = 0; i < costDatas.length; i++) {
          if (costDatas[i].cost_gid == tms_settlement.currency) {
            exchange_rate_map.put(tms_settlement.currency,1);
            total_amount = total_amount + parseFloat(costDatas[i].cost_sum);
            if (costDatas[i].cost_classification == 'basic') {
              total_basic_expenses = total_basic_expenses + parseFloat(costDatas[i].cost_sum);
            }
          }else {
            if (!exchange_rate_map.get(costDatas[i].cost_gid)) {
              //查询正向汇率
              var v_exchange_rate_p_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = '"+ currency +"' AND FROM_CURRENCY_GID = '"+ costDatas[i].cost_gid +"' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND";
              if (!_isNullOrEmpty(tms_settlement.early_pickup_date)) {
                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ tms_settlement.early_pickup_date.toString().split('.')[0].replace('T','').replace('+08:00','') +"','yyyy-mm-dd hh24:mi:ss')";
              }else {
                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
              }
              v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
              logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
              var v_exchange_rate_p_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
              logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
              if (v_exchange_rate_p_list.length > 0) {
                exchange_rate_map.put(costDatas[i].cost_gid,v_exchange_rate_p_list[0].EXCHANGE_RATE);
              }else {
                throw '根据运单['+ shipment_gid +']的币种['+ currency +']查询不到明细币种['+ costDatas[i].cost_gid +']的汇率，请联系管理员处理'
              }
            }
            var exchange_rate = exchange_rate_map.get(costDatas[i].cost_gid);
            total_amount = total_amount + parseFloat(costDatas[i].cost_sum*exchange_rate);
            if (costDatas[i].cost_classification == 'basic') {
              total_basic_expenses = total_basic_expenses + parseFloat(costDatas[i].cost_sum*exchange_rate);
            }
          }
        }
      }
    }
    var map = common.hashMap();
    map.put("exchange_rate_map",exchange_rate_map);
    map.put("total_amount",total_amount);
    map.put("total_basic_expenses",total_basic_expenses);
    returnMap.put(shipment_gid,map);
  }
  return returnMap;
}

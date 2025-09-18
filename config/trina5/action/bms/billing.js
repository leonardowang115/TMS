// var ActionContext = Java.type('logwire.web.service.ActionContext');
// var TaskContext = Java.type("logwire.web.service.task.TaskContext");
// var RateContent = Java.type("logwire.web.service.bms.RateContent");
// var RateTask = Java.type("logwire.web.service.bms.batch.RateTask");
// var RateCache = Java.type("logwire.web.service.bms.cache.RateCache");

function logmsg(msg) {
    common.getLogger("**********billing.js**********").info(msg);
}

// 重新计费功能1--数据检查
actions.tm_shipment_rebms1 = function($,namespace, request, response) {
  logmsg("=======tm_shipment_rebms1======start=======")
  var shipmentList = request.body.selectedRows;

  //计费运单数据的BU一致性检查
  if (shipmentList == null || shipmentList.length <= 0) {
    throw '请勾选运单进行计费'
  }
  var execute_bu = shipmentList[0].execute_bu;
  for (var i = 0; i < shipmentList.length; i++) {
    if (common.isNullOrEmpty(shipmentList[i].execute_bu)) {
      throw '勾选的数据中存在无执行BU的数据，请联系管理员处理'
    }
    if (shipmentList[i].execute_bu != execute_bu) {
      throw '请勾选同一BU的数据进行计费'
    }
  }
  logmsg("=======tm_shipment_rebms1=======end========")
}

// 重新计费功能2--计费
actions.tm_shipment_rebms2 = function($,namespace, request, response) {
  logmsg("=======tm_shipment_rebms2======start=======")
  var rows = request.body.selectedRows;
  logmsg("====进来的数据为"+common.toJson(rows))
  var responseMessage = '计费成功';
  logmsg("=======responseMessage000=======" + responseMessage)
  responseMessage=common.tm_shipment_billing($,rows)

  if (responseMessage != '计费成功') {
    logmsg("=======responseMessage222=======" + responseMessage)
    response.messageType = 'error';
  }
  response.code = 'none';
  response.message = responseMessage;
  logmsg("=======tm_shipment_rebms2=======end========")
}

// 自动计费公共方法
common.trina5BsBms = function($,shipmentList,settlementDataMap){
  logmsg("==========trina5BsBms==========start==========")
  var shipmentCostList = common.arrayList();
  var settlementCostList = common.arrayList();
  var createSettlementBsIdList = common.arrayList();
  var returnShipmentMap = common.hashMap();
  var errorShipmentIdList = common.arrayList();
  var errorShipmentNoList = common.arrayList();
  var successShipmentNoList = common.arrayList();

  var execute_bu = shipmentList[0].execute_bu;

  // 循环运单列表，进行计费处理
  for (var i = 0; i < shipmentList.length; i++) {
    //计费
    logmsg("======shipmentList[i]=========" + shipmentList[i])
    var id = shipmentList[i].id;
    var shipment_no = shipmentList[i].shipment_no;
    logmsg("======shipment_no=========" + shipment_no)
    var shipment_type = shipmentList[i].shipment_type;
    var inco_term = shipmentList[i].inco_term;
    var is_rate_bs = shipmentList[i].is_rate_bs;

    // 查询费率币种
    var land_rate_id = shipmentList[i].land_rate_id; //国内陆运费率
    var trailer_rate_id = shipmentList[i].trailer_rate_id; //拖车费率
    var local_charge_rate_id = shipmentList[i].local_charge_rate_id; //localCharge费率
    var ocean_rate_id = shipmentList[i].ocean_rate_id; //海运费率
    var ocean_dest_rate_id = shipmentList[i].ocean_dest_rate_id; //国际目的段费率id

    // 记录费率明细的币种
    var rate_line_currency_map = common.hashMap();
    // 记录BMS费用代码的费用名称
    var bill_rate_item_map = common.hashMap();
    // 记录各费率及费用明细币种
    var rate_head_check_map = common.hashMap();

    var land_rate_line_check_map = common.hashMap();
    var trailer_rate_line_check_map = common.hashMap();
    var local_charge_rate_line_check_map = common.hashMap();
    var ocean_rate_line_check_map = common.hashMap();
    var ocean_dest_rate_line_check_map = common.hashMap();

    if (!common.isNullOrEmpty(land_rate_id)) {
      if (rate_head_check_map.get(land_rate_id) == null || land_rate_line_check_map.get(land_rate_id) == null) {
        var list = $.queryService.select("line_rate_rule_query").eq("basic_rate_id",land_rate_id).findAll();
        if (list.length > 0) {
          if (common.isNullOrEmpty(list[0].head__currency)) {
            throw '费率['+ list[0].head__rate_mark +']无币种信息，请联系管理员处理'
          }
          rate_head_check_map.put(land_rate_id,list[0].head__currency);
        }
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].equipment_id,list[j])
        }
        land_rate_line_check_map.put(land_rate_id,map);
      }
    }

    if (!common.isNullOrEmpty(trailer_rate_id)) {
      if (rate_head_check_map.get(trailer_rate_id) == null || trailer_rate_line_check_map.get(trailer_rate_id) == null) {
        var list = $.queryService.select("line_rate_rule_query").eq("basic_rate_id",trailer_rate_id).findAll();
        if (list.length > 0) {
          if (common.isNullOrEmpty(list[0].head__currency)) {
            throw '费率['+ list[0].head__rate_mark +']无币种信息，请联系管理员处理'
          }
          rate_head_check_map.put(trailer_rate_id,list[0].head__currency);
        }
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].equipment_id,list[j])
        }
        trailer_rate_line_check_map.put(trailer_rate_id,map);
      }
    }

    if (!common.isNullOrEmpty(local_charge_rate_id)) {
      if (rate_head_check_map.get(local_charge_rate_id) == null || local_charge_rate_line_check_map.get(local_charge_rate_id) == null) {
        var list = $.queryService.select("line_rate_rule_query").eq("basic_rate_id",local_charge_rate_id).findAll();
        if (list.length > 0) {
          if (common.isNullOrEmpty(list[0].head__currency)) {
            throw '费率['+ list[0].head__rate_mark +']无币种信息，请联系管理员处理'
          }
          rate_head_check_map.put(local_charge_rate_id,list[0].head__currency);
        }
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].cost_type,list[j])
        }
        local_charge_rate_line_check_map.put(local_charge_rate_id,map);
      }
    }

    if (!common.isNullOrEmpty(ocean_rate_id)) {
      if (rate_head_check_map.get(ocean_rate_id) == null || ocean_rate_line_check_map.get(ocean_rate_id) == null) {
        var list = $.queryService.select("line_rate_rule_query").eq("basic_rate_id",ocean_rate_id).findAll();
        if (list.length > 0) {
          if (common.isNullOrEmpty(list[0].head__currency)) {
            throw '费率['+ list[0].head__rate_mark +']无币种信息，请联系管理员处理'
          }
          rate_head_check_map.put(ocean_rate_id,list[0].head__currency);
        }
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].cost_type,list[j])
        }
        ocean_rate_line_check_map.put(ocean_rate_id,map);
      }
    }

    if (!common.isNullOrEmpty(ocean_dest_rate_id)) {
      if (rate_head_check_map.get(ocean_dest_rate_id) == null || ocean_dest_rate_line_check_map.get(ocean_dest_rate_id) == null) {
        var list = $.queryService.select("line_rate_rule_query").eq("basic_rate_id",ocean_dest_rate_id).findAll();
        if (list.length > 0) {
          if (common.isNullOrEmpty(list[0].head__currency)) {
            throw '费率['+ list[0].head__rate_mark +']无币种信息，请联系管理员处理'
          }
          rate_head_check_map.put(ocean_dest_rate_id,list[0].head__currency);
        }
        var map = common.hashMap();
        for (var j = 0; j < list.length; j++) {
          map.put(list[j].cost_type,list[j])
        }
        ocean_dest_rate_line_check_map.put(ocean_dest_rate_id,map);
      }
    }

    //调用计费事务
    var bms_return;//调用计费事务返回结果
    var bms_return_flag = true;//计费事务、计费过程是否失败
    if (execute_bu == 'TBU') {
      bms_return = $.getSpringBean("batchRateService").rate($, "TBU计费事务", id, true);
    }else if (execute_bu == 'CMBU') {
      logmsg("====查询的id为"+id)
      bms_return = $.getSpringBean("batchRateService").rate($, "CMBU计费事务", id, true);
    }else if (execute_bu == 'MMBU') {
      bms_return = $.getSpringBean("batchRateService").rate($, "MMBU计费事务", id, true);
    }else if (execute_bu == 'ESBU') {
      bms_return = $.getSpringBean("batchRateService").rate($, "ESBU计费事务", id, true);
    }else {
      throw execute_bu+'暂未配置计费事务或计费规则'
    }
    //获取计费事务批次号
    var bmsReturnTransactionBatchNo = bms_return.batchNo;
    logmsg("======bmsReturnTransactionBatchNo=========" + bmsReturnTransactionBatchNo)
    //根据计费事务批次号查询[计费批次监控]执行情况
    var rate_batch = $.queryService.select("rate_batch").eq("batch_no",bmsReturnTransactionBatchNo).find();
    logmsg("======rate_batch.success_bills=========" + rate_batch.success_bills)
    if (!rate_batch) {
      bms_return_flag = false;
    }else {
      if (rate_batch.success_bills != 1) {
        bms_return_flag = false;
      }
    }
    if (bms_return_flag) {
      //根据计费事务批次号查询[计费日志]执行情况
      var rate_log = $.queryService.select("rate_log").eq("batch_no",bmsReturnTransactionBatchNo).find();
      logmsg("======rate_log.success=========" + rate_log.success)
      if (!rate_log) {
        bms_return_flag = false;
      }else {
        if (!rate_log.success) {
          bms_return_flag = false;
        }
      }
    }

    if (bms_return_flag) {
      //查询计费结果
      var rateCostBillList = $.queryService.select("rate_cost_bill").eq("bill_id",id).findAll();
      logmsg("======rateCostBillList=========" + rateCostBillList)
      logmsg("======rateCostBillList.length=========" + rateCostBillList.length)
      if (rateCostBillList.length <= 0) {
        bms_return_flag = false;
      }
    }

    //2、检查是否计费失败
    if (!bms_return_flag) {
      // 2.1、计费失败，记录单号;
      errorShipmentIdList.add(id);
      errorShipmentNoList.add(shipment_no);
      //hss 处理失败也删除原计费
      $.queryService.delete("tm_shipment_cost").eq("shipment_id",shipmentList[i].id).execute();
      $.queryService.delete("tm_settlement_cost").eq("shipment_no",shipmentList[i].shipment_no).eq("cost_classification","basic").execute();
    }else {
      //2.2、计费成功，处理插表数据数据-币种
      //2.2.0、判断运单状态是否为已完成，且无结算单，是则自动生成结算单数据
      if ((common.isNullOrEmpty(settlementDataMap.get(shipmentList[i].shipment_no)) || settlementDataMap.get(shipmentList[i].shipment_no).length <= 0) && shipmentList[i].complete_status == 'COMPLETED') {
        createSettlementBsIdList.add(shipmentList[i].id);
      }
      for (var j = 0; j < rateCostBillList.length; j++) {
        //a、获取计费结果信息
        var bill_rate_item_code = rateCostBillList[j].rate_item;//费用名称
        var price = common.isNullOrEmpty(rateCostBillList[j].amount) ? rateCostBillList[j].price : rateCostBillList[j].amount;  //计费价格
        var rate_pricing = rateCostBillList[j].rate_pricing;  //费率ID
        // logmsg("======rate_pricing=========" + rate_pricing)

        //b、获取费率信息
        if (common.isNullOrEmpty(rate_pricing)) {
          throw '出错，计费结果的费率明细ID为空，请刷新后重试'
        }
        if (rate_line_currency_map.get(rate_pricing) == null) {
          var rate_line_data = $.queryService.select("tm_basic_line_rate").eq("id",rate_pricing).find();
          // logmsg("======rate_line_data=========" + rate_line_data)
          if (!rate_line_data) {
            throw '出错，根据ID['+rate_pricing+']找不到对应费率明细，请联系管理员处理'
          }else {
            rate_line_currency_map.put(rate_pricing,rate_line_data)
          }
        }

        //c、根据计费结果的费率代码获取BMS费用名称
        if (common.isNullOrEmpty(bill_rate_item_code)) {
          throw '出错，计费结果找不到费用名称，请刷新后重试'
        }
        if (!bill_rate_item_map.get(bill_rate_item_code)) {
          var bill_rate_item_data = $.queryService.select("rate_item").eq("code",bill_rate_item_code).find();
          if (!bill_rate_item_data) {
            throw '出错，根据费用名称代码['+bill_rate_item_code+']找不到对应的费用名称，请联系管理员处理'
          }else {
            bill_rate_item_map.put(bill_rate_item_code,bill_rate_item_data)
          }
        }

        //d、根据费率信息获取计费方式并计算金额

        var shipmentCostMap = common.hashMap();
        shipmentCostMap.put("shipment_id",shipmentList[i].id);
        shipmentCostMap.put("shipment_no",shipmentList[i].shipment_no);
        shipmentCostMap.put("rate_item",bill_rate_item_map.get(bill_rate_item_code).name);
        shipmentCostMap.put("cost",price);
        shipmentCostMap.put("execute_bu",execute_bu);//执行BU
        shipmentCostMap.put("currency",rate_line_currency_map.get(rate_pricing).currency);//币种
        shipmentCostMap.put("pricing_method",rate_line_currency_map.get(rate_pricing).custom_arg1);//计价方式
        shipmentCostMap.put("cost_classification",'basic');//费用分类
        shipmentCostList.add(shipmentCostMap);

        var settlementDataList = settlementDataMap.get(shipmentList[i].shipment_no);
        if (!common.isNullOrEmpty(settlementDataList) && settlementDataList.length > 0) {
          var settlementCostMap = common.hashMap();
          for (var kk = 0; kk < settlementDataList.length; kk++) {
            settlementDataList[kk]
            settlementCostMap.put("settlement_id",settlementDataList[kk].id);
            settlementCostMap.put("shipment_no",settlementDataList[kk].shipment_no);
            settlementCostMap.put("rate_item",bill_rate_item_map.get(bill_rate_item_code).name);
            settlementCostMap.put("cost",price);
            settlementCostMap.put("execute_bu",execute_bu);//执行BU
            settlementCostMap.put("currency",rate_line_currency_map.get(rate_pricing).currency);//币种
            settlementCostMap.put("pricing_method",rate_line_currency_map.get(rate_pricing).custom_arg1);//计价方式
            settlementCostMap.put("cost_classification",'basic');//费用分类
            settlementCostList.add(settlementCostMap);
          }
        }
      }
      //2.3、获取运单币种
      if (shipment_type == '1') {
        //国内业务按国内陆运费率币种
        if (!common.isNullOrEmpty(land_rate_id)) {
          shipmentList[i].currency = rate_head_check_map.get(land_rate_id);
        }
      }else if (shipment_type == '2') {
        //国际业务的国内拖车段按拖车费率币种
        if (!common.isNullOrEmpty(local_charge_rate_id)) {
          shipmentList[i].currency = rate_head_check_map.get(local_charge_rate_id);
        }
        if (!common.isNullOrEmpty(trailer_rate_id)) {
          shipmentList[i].currency = rate_head_check_map.get(trailer_rate_id);
        }
      }else if (shipment_type == '4') {
        //国际业务的海外当地段按海外当地费率币种
        if (!common.isNullOrEmpty(ocean_dest_rate_id)) {
          shipmentList[i].currency = rate_head_check_map.get(ocean_dest_rate_id);
        }
      }else {
        //国际业务的国际运输段按海运费率费率币种
        if (!common.isNullOrEmpty(ocean_rate_id)) {
          shipmentList[i].currency = rate_head_check_map.get(ocean_rate_id);
        }
      }
      //2.4、删除原费用明细
      $.queryService.delete("tm_shipment_cost").eq("shipment_id",shipmentList[i].id).execute();
      $.queryService.delete("tm_settlement_cost").eq("shipment_no",shipmentList[i].shipment_no).eq("cost_classification","basic").execute();
      successShipmentNoList.add(shipmentList[i].shipment_no)
    }
  }

  //插入费用明细表
  $.queryService.batchInsert("tm_shipment_cost",shipmentCostList);
  $.queryService.batchInsert("tm_settlement_cost",settlementCostList);
  //更新运单币种
  $.queryService.batchUpdate("tm_shipment",shipmentList,"currency");
  //生成结算单
  if (createSettlementBsIdList.length > 0) {
    var base_manage_list= common.arrayList();
    if (execute_bu == 'TBU') {
      base_manage_list = $.queryService.select("tm_base_active_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
    }
    common.tm_generate_settlement($,execute_bu,createSettlementBsIdList,base_manage_list,null)
  }
  logmsg("==========trina5BsBms===========end===========")
  returnShipmentMap.put("errorShipmentIdList",errorShipmentIdList);
  returnShipmentMap.put("errorShipmentNoList",errorShipmentNoList);
  returnShipmentMap.put("successShipmentNoList",successShipmentNoList);
  return returnShipmentMap;
}

// 计算运单、结算单总费用公共方法
common.calculateTotalCost =function ($,bsData,objectType,queryServiceA){
  var returnMap = common.hashMap();
  if (!common.isNullOrEmpty($)) {
    queryServiceA = $.queryService
  }
  if (objectType == 'shipment') {
    for (var i = 0; i < bsData.length; i++) {
      var bsNo = bsData[i];
      var exchange_rate_map = common.hashMap();
      var total_actual_cost = 0;//总费用
      var total_base_cost = 0;//基础费用总和
      var total_extra_cost = 0;//额外费用总和
      var total_adjustment_cost = 0;//补差费用总和
      var total_abnormal_cost = 0;//异常费用总和

      var shipment = queryServiceA.select("tm_shipment").eq("shipment_no",bsNo).find();
      if (common.isNullOrEmpty(shipment)) {
        throw '根据运单号['+ bsNo +']查询不到运单信息，请刷新后重试'
      }
      var settlement = queryServiceA.select("tm_settlement").eq("shipment_no",bsNo).find();

      var currency = shipment.currency;
      var shipment_type = shipment.shipment_type;
      if (common.isNullOrEmpty(currency)) {
        throw '根据运单号['+ bsNo +']查询不到币种信息，请联系管理员处理'
      }else {
        var costDatasSql = "select sum(cost) as cost_sum,currency,cost_classification from tri_tm_shipment_cost where shipment_no = '"+ bsNo +"' group by currency,cost_classification";
        if (settlement) {
          costDatasSql = "select sum(cost) as cost_sum,currency,cost_classification from tri_tm_settlement_cost where shipment_no = '"+ bsNo +"' group by currency,cost_classification";
        }
        var costDatas = queryServiceA.jdbcTemplate.queryForList(costDatasSql);
        for (var j = 0; j < costDatas.length; j++) {
          if (costDatas[j].currency == currency) {
            exchange_rate_map.put(currency,1);
            total_actual_cost = total_actual_cost + parseFloat(costDatas[j].cost_sum);//总费用
            if (costDatas[j].cost_classification == 'basic') {
              total_base_cost = total_base_cost + parseFloat(costDatas[j].cost_sum);//基础费用总和
            }else if (costDatas[j].cost_classification == 'addition') {
              total_extra_cost = total_extra_cost + parseFloat(costDatas[j].cost_sum);//额外费用总和
            }else if (costDatas[j].cost_classification == 'difference') {
              total_adjustment_cost = total_adjustment_cost + parseFloat(costDatas[j].cost_sum);//补差费用总和
            }else if (costDatas[j].cost_classification == 'exception') {
              total_abnormal_cost = total_abnormal_cost + parseFloat(costDatas[j].cost_sum);//异常费用总和
            }
          }else {
            //币种不一致，查询正向汇率计算
            if (!exchange_rate_map.get(costDatas[j].currency)) {
              //查询正向汇率
              var currencyb = (currency == 'CNY') ? 'RMB' : currency;
              var currencya = (costDatas[j].currency == 'CNY') ? 'RMB' : costDatas[j].currency;
              var v_exchange_rate_p_sql = "SELECT rate FROM (SELECT T.id, T.EFFECTIVE_DATE, T.rate FROM tri_rate_currency_exchange T WHERE currencyb = '"+ currencyb +"' AND currencya = '"+ currencya +"' AND";
              var checkDate = shipment.early_pickup_date;//预计提货时间
              if (shipment_type == '4') {
                checkDate = shipment.m_eta;//预计到港时间
              }else if (shipment_type == '3') {
                checkDate = shipment.m_etd;//预计开船时间
              }
              if (!common.isNullOrEmpty(checkDate)) {
                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ checkDate.toString().split('.')[0].replace('T','').replace('+08:00','') +"','yyyy-mm-dd hh24:mi:ss')";
              }else {
                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
              }
              v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
              logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
              var v_exchange_rate_p_list = queryServiceA.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
              logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
              if (v_exchange_rate_p_list.length > 0) {
                exchange_rate_map.put(costDatas[j].currency,v_exchange_rate_p_list[0].rate);
              }else {
                throw '根据运单['+ bsNo +']的币种['+ currency +']查询不到明细币种['+ costDatas[j].currency +']的汇率，请联系管理员处理'
              }
            }
            var exchange_rate = exchange_rate_map.get(costDatas[j].currency);
            total_actual_cost = total_actual_cost + parseFloat(costDatas[j].cost_sum*exchange_rate);
            if (costDatas[j].cost_classification == 'basic') {
              total_base_cost = total_base_cost + parseFloat(costDatas[j].cost_sum*exchange_rate);//基础费用总和
            }else if (costDatas[j].cost_classification == 'addition') {
              total_extra_cost = total_extra_cost + parseFloat(costDatas[j].cost_sum*exchange_rate);//额外费用总和
            }else if (costDatas[j].cost_classification == 'difference') {
              total_adjustment_cost = total_adjustment_cost + parseFloat(costDatas[j].cost_sum*exchange_rate);//补差费用总和
            }else if (costDatas[j].cost_classification == 'exception') {
              total_abnormal_cost = total_abnormal_cost + parseFloat(costDatas[j].cost_sum*exchange_rate);//异常费用总和
            }
          }
        }
      }
      var map = common.hashMap();
      map.put("exchange_rate_map",exchange_rate_map);
      map.put("total_actual_cost",total_actual_cost);
      map.put("total_base_cost",total_base_cost);
      map.put("total_extra_cost",total_extra_cost);
      map.put("total_adjustment_cost",total_adjustment_cost);
      map.put("total_abnormal_cost",total_abnormal_cost);
      map.put("currency",currency);
      returnMap.put(bsNo,map);
    }
  }
  return returnMap;
}

// 查看对账单费用明细--打开panel
actions.tmShipmentCostSearchOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  if (rows.length <= 0) {
    throw '请勾选运单'
  }
  var shipmentIdList = common.arrayList()
  for (var i = 0; i < rows.length; i++) {
    shipmentIdList.add(rows[i].id)
  }
  var datas = common.arrayList();
  datas = $.queryService.select("tm_shipment_cost").in("shipment_id",shipmentIdList).findAll();

	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
   'name': 'costData',
   'value': {
		   rows: datas
	   }
  })
	response.appendData(common.arrayList({
  'rawEventName': 'costData.showDialog',
  'rawEventData': 'data'
  }))
}
/*运单计费的公共方法,参数运单list*/
common.tm_shipment_billing=function ($,rows){
  var responseMessage="计费成功!";
  // 1、计费
  // 1.1、获取对应结算单ID
  var settlementDataMap = common.hashMap();
  var shipmentNoList = common.arrayList();
  var shipmentNoClosedList = common.arrayList();//已关闭的运单不计费
  for (var i = 0; i < rows.length; i++) {
    if (!common.isNullOrEmpty(rows[i].shipment_no)) {
      if (rows[i].complete_status == 'CLOSED') {
        shipmentNoClosedList.add(rows[i].shipment_no);
        rows.remove(i);
        i--;
      }else {
        shipmentNoList.add(rows[i].shipment_no)
      }
    }
  }
  var auditedSettlementNoList = common.arrayList();//已经被承运商提交的结算单号信息
  if (shipmentNoList.length > 0) {
    var settlementList = $.queryService.select("tm_settlement").in("shipment_no",shipmentNoList).findAll();
    for (var i = 0; i < settlementList.length; i++) {
      if (!common.isNullOrEmpty(settlementList[i].shipment_no)) {
        if (settlementList[i].settlement_stage != 'TRINA.SER_AUDIT') {
          auditedSettlementNoList.add(settlementList[i].shipment_no);
        }else {
          if (!settlementDataMap.get(settlementList[i].shipment_no)) {
            var list = common.arrayList();
            list.add(settlementList[i]);
            settlementDataMap.put(settlementList[i].shipment_no, list)
          }else {
            settlementDataMap.get(settlementList[i].shipment_no).add(settlementList[i]);
          }
        }
      }
    }
  }
  if (auditedSettlementNoList.length > 0) {
    throw '以下运单对应的结算单已被承运商提交审批，无法重新计费' + auditedSettlementNoList;
  }

  if (rows.length > 0) {
    // 1.2、执行计费
    var returnShipmentMap = common.trina5BsBms($,rows,settlementDataMap);
    var errorShipmentIdList = returnShipmentMap.errorShipmentIdList;
    var errorShipmentNoList = returnShipmentMap.errorShipmentNoList;
    var successShipmentNoList = returnShipmentMap.successShipmentNoList;

    logmsg("=======successShipmentNoList.length=======" + successShipmentNoList.length)
    logmsg("=======errorShipmentNoList.length=======" + errorShipmentNoList.length)
    if (successShipmentNoList.length <= 0) {
      responseMessage = '计费失败:'+errorShipmentNoList+';'
    }else if (successShipmentNoList.length > 0 && errorShipmentNoList.length > 0) {
      responseMessage = '操作成功，其中成功['+successShipmentNoList.length+']条，失败['+ errorShipmentNoList.length +']条;失败运单号为'+errorShipmentNoList+';';
    }
    logmsg("=======responseMessage111=======" + responseMessage)
    var totleList = common.arrayList();
    if(successShipmentNoList.size()>0){
      totleList.addAll(successShipmentNoList);

    }else{
      totleList.addAll(errorShipmentNoList);
    }

    // 2、更新运单金额数据
    var map = common.calculateTotalCost($,totleList,'shipment');
    for (var key1 in map) {
      logmsg("=========key1=======" + key1);
      var exchange_rate_map = map.get(key1).exchange_rate_map
      var currency = map.get(key1).currency
      var total_actual_cost = map.get(key1).total_actual_cost
      var total_base_cost = map.get(key1).total_base_cost
      var total_extra_cost = map.get(key1).total_extra_cost
      var total_adjustment_cost = map.get(key1).total_adjustment_cost
      var total_abnormal_cost = map.get(key1).total_abnormal_cost
      $.queryService.createUpdate("tm_shipment")
      .eq("shipment_no",key1)
      .set("total_actual_cost",total_base_cost)
      .set("total_base_cost",total_base_cost)
      .update();
      $.queryService.createUpdate("tm_settlement")
      .eq("shipment_no",key1)
      .set("currency",currency)
      .set("total_actual_cost",total_actual_cost)
      .set("total_base_cost",total_base_cost)
      .set("total_extra_cost",total_extra_cost)
      .set("total_adjustment_cost",total_adjustment_cost)
      .set("total_abnormal_cost",total_abnormal_cost)
      .update();
      for (var key2 in exchange_rate_map) {
        logmsg("=========key2=======" + key2);
        $.queryService.createUpdate("tm_shipment_cost")
        .eq("shipment_no",key1)
        .eq("currency",key2)
        .set("exchange_rate",exchange_rate_map.get(key2))
        .update();
        $.queryService.createUpdate("tm_settlement_cost")
        .eq("shipment_no",key1)
        .eq("currency",key2)
        .set("exchange_rate",exchange_rate_map.get(key2))
        .update();
      }
    }
  }

  if (shipmentNoClosedList.length > 0) {
    responseMessage = responseMessage + '其中已关闭运单不参与计费'+ shipmentNoClosedList +';'
  }
  return responseMessage
}

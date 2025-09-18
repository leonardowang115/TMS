function logmsg(msg) {
    common.getLogger("**********billing2.js**********").info(msg);
}



//直接调用计费事务进行计费
common.tm_shipment_billing2=function ($,rows){
  logmsg("=======tm_shipment_billing2======start=======")
  var responseMessage="计费成功!";
  // 1、计费
  // 1.1、获取对应结算单ID
  var settlementDataMap = common.hashMap();
  var shipmentNoList = common.arrayList();
  var shipmentNoClosedList = common.arrayList();//已关闭的运单不计费
  var shipmentNoRateIdList = common.arrayList();//无费率的运单不计费
  var shipmentNoBmsIdList=common.arrayList();//没计费但可能生成结算单的id
  var execute_bu=rows[0].execute_bu
  for (var i = 0; i < rows.length; i++) {
    if (!common.isNullOrEmpty(rows[i].shipment_no)) {
      if (rows[i].complete_status == 'CLOSED') {
        shipmentNoClosedList.add(rows[i].shipment_no);
        shipmentNoBmsIdList.add(rows[i].id)
        rows.remove(i);
        i--;
      }else {
        //无费率的不计费
        if (common.isNullOrEmpty(rows[i].land_rate_id) && common.isNullOrEmpty(rows[i].trailer_rate_id) && common.isNullOrEmpty(rows[i].local_charge_rate_id) && common.isNullOrEmpty(rows[i].ocean_rate_id) && common.isNullOrEmpty(rows[i].ocean_dest_rate_id)) {
          shipmentNoRateIdList.add(rows[i].shipment_no);
          if(rows[i].complete_status == 'COMPLETED'){
            shipmentNoBmsIdList.add(rows[i].id)
          }
          rows.remove(i);
          i--;
        }else {
          shipmentNoList.add(rows[i].shipment_no)
        }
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

  var totleList = common.arrayList();
  if (rows.length > 0) {
    // 1.2、执行计费
    var returnShipmentMap = common.trina5BsBms2($,rows);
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
    if(successShipmentNoList.size()>0){
      totleList.addAll(successShipmentNoList);
    }
    if (errorShipmentNoList.size()>0) {
      totleList.addAll(errorShipmentNoList);
    }


    if (errorShipmentIdList.length > 0) {
      //计费失败，清空计费标识
      $.queryService.createUpdate("tm_shipment").in("id", errorShipmentIdList).set("rate1", "F").update();
    }
    if (successShipmentNoList.length > 0) {
      $.queryService.createUpdate("tm_shipment").in("shipment_no", successShipmentNoList).set("rate_exception1", null).update();
    }
  }

  if (shipmentNoClosedList.size()>0) {
    totleList.addAll(shipmentNoClosedList);
    //删除无需计费的费用明细
    $.queryService.delete("tm_shipment_cost").in("shipment_no",shipmentNoClosedList).execute();
    $.queryService.delete("tm_settlement_cost").in("shipment_no",shipmentNoClosedList).eq("cost_classification","basic").execute();
    $.queryService.delete("tm_settlement_cost_share").in("shipment_no",shipmentNoClosedList).eq("cost_classification","basic").execute();
  }
  if (shipmentNoRateIdList.size()>0) {
    totleList.addAll(shipmentNoRateIdList);
    $.queryService.delete("tm_shipment_cost").in("shipment_no",shipmentNoRateIdList).execute();
    $.queryService.delete("tm_settlement_cost").in("shipment_no",shipmentNoRateIdList).eq("cost_classification","basic").execute();
    $.queryService.delete("tm_settlement_cost_share").in("shipment_no",shipmentNoRateIdList).eq("cost_classification","basic").execute();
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

  if (shipmentNoClosedList.length > 0) {
    responseMessage = responseMessage + '其中已关闭运单不参与计费'+ shipmentNoClosedList +';'
    //删除费用明细
    $.queryService.delete("tm_settlement_cost").eq("cost_classification","basic").in("shipment_no", shipmentNoClosedList).execute();
  }
  if (shipmentNoRateIdList.length > 0) {
    responseMessage = responseMessage + '其中无费率的运单不参与计费'+ shipmentNoRateIdList +';'
    //删除费用明细
    $.queryService.delete("tm_settlement_cost").eq("cost_classification","basic").in("shipment_no", shipmentNoRateIdList).execute();
  }
  if(shipmentNoBmsIdList.size()>0){
    //查询是否生成结算单
    var stId=common.arrayList()
    var settlement_ids=$.queryService.select("tm_settlement").in("id",shipmentNoBmsIdList).findAll("id");
    if(settlement_ids.size()>0){
       settlement_ids.forEach(function (settlement){
         stId.add(settlement.id)
       })
      shipmentNoBmsIdList.removeAll(stId)
    }
    if(shipmentNoBmsIdList.size()>0){
      var base_manage_list= common.arrayList();
      if (execute_bu == 'TBU') {
        base_manage_list = $.queryService.select("tm_base_active_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
      }
      common.tm_generate_settlement($,execute_bu,shipmentNoBmsIdList,base_manage_list,null)
    }
  }
  return responseMessage

  logmsg("=======tm_shipment_billing2=======end========")
}

//计费事务执行后公共方法
common.rate_transaction_after=function (rateCostBillList){
  logmsg("=======rate_transaction_after======start=======")
  var QueryService = Java.type('logwire.web.service.query.QueryService')
  var AdapterProtocolService = Java.type('logwire.web.service.adapter.AdapterProtocolService')
	var applicationContext = Java.type("logwire.core.support.ApplicationContextHelper").getApplicationContext();
	var queryService =  applicationContext.getBean(QueryService.class);

  var shipmentCostList = common.arrayList();
  var settlementCostList = common.arrayList();
  var createSettlementBsIdList = common.arrayList();

  //1、第一次循环，获取变量信息
  var bill_id = '';//运单ID
  var bill_no = '';//运单号
  var rate_line_currency_map = common.hashMap();  //费率数据
  var rate_line_currency_list = common.arrayList();
  var bill_rate_item_map = common.hashMap();  //费率名称数据
  var bill_rate_item_list = common.arrayList();

  logmsg("====rateCostBillList.length=============" + rateCostBillList.length);
  if (rateCostBillList.length > 0) {
    bill_id = rateCostBillList[0].value.bill_id
    bill_no = rateCostBillList[0].value.bill_no

    rateCostBillList.forEach(function(rateCostBill){
      var rateCostBillValue = rateCostBill.value;
      if (!common.isNullOrEmpty(rateCostBillValue.rate_pricing)) {
        rate_line_currency_list.add(rateCostBillValue.rate_pricing)
      }
      if (!common.isNullOrEmpty(rateCostBillValue.rate_item)) {
        bill_rate_item_list.add(rateCostBillValue.rate_item)
      }
    })

    var shipmentData = queryService.select("tm_shipment").eq("id",bill_id).find();
    var settlementList = queryService.select("tm_settlement").eq("shipment_no",bill_no).findAll();
    execute_bu = shipmentData.execute_bu
    var order_base_id=shipmentData.order_base_id
    if (rate_line_currency_list.length > 0) {
      var rate_line_data = queryService.select("tm_basic_line_rate").in("id",rate_line_currency_list).findAll();
      if (rate_line_data.length > 0) {
        for (var i = 0; i < rate_line_data.length; i++) {
          rate_line_currency_map.put(rate_line_data[i].id, rate_line_data[i]);
        }
      }
    }

    if (bill_rate_item_list.length > 0) {
      var bill_rate_item_data = queryService.select("rate_item").in("code",bill_rate_item_list).findAll();
      if (bill_rate_item_data.length > 0) {
        for (var i = 0; i < bill_rate_item_data.length; i++) {
          bill_rate_item_map.put(bill_rate_item_data[i].code, bill_rate_item_data[i]);
        }
      }
    }

    //2、第二次循环构造费用明细数据
    rateCostBillList.forEach(function(rateCostBill){
      var rateCostBillValue = rateCostBill.value;
      logmsg("====rateCostBillValue=============" + rateCostBillValue);
      //a、获取计费结果信息
      var bill_rate_item_code = rateCostBillValue.rate_item;//费用名称
      var price = common.isNullOrEmpty(rateCostBillValue.amount) ? rateCostBillValue.price : rateCostBillValue.amount;  //计费价格
      var rate_pricing = rateCostBillValue.rate_pricing;  //费率ID
      logmsg("======bill_rate_item_code=========" + bill_rate_item_code)
      logmsg("======price=========" + price)
      logmsg("======rate_pricing=========" + rate_pricing)

      //d、根据费率信息获取计费方式并计算金额
      var shipmentCostMap = common.hashMap();
      shipmentCostMap.put("shipment_id",shipmentData.id);
      shipmentCostMap.put("shipment_no",shipmentData.shipment_no);
      shipmentCostMap.put("rate_item",bill_rate_item_map.get(bill_rate_item_code).name);
      shipmentCostMap.put("cost",price);
      shipmentCostMap.put("execute_bu",execute_bu);//执行BU
      shipmentCostMap.put("currency",rate_line_currency_map.get(rate_pricing).currency);//币种
      shipmentCostMap.put("pricing_method",rate_line_currency_map.get(rate_pricing).custom_arg1);//计价方式
      shipmentCostMap.put("cost_classification",'basic');//费用分类
      shipmentCostList.add(shipmentCostMap);

      if (!common.isNullOrEmpty(settlementList) && settlementList.length > 0) {
        var settlementCostMap = common.hashMap();
        for (var kk = 0; kk < settlementList.length; kk++) {
          settlementCostMap.put("settlement_id",settlementList[kk].id);
          settlementCostMap.put("shipment_no",settlementList[kk].shipment_no);
          settlementCostMap.put("rate_item",bill_rate_item_map.get(bill_rate_item_code).name);
          settlementCostMap.put("cost",price);
          settlementCostMap.put("execute_bu",execute_bu);//执行BU
          settlementCostMap.put("currency",rate_line_currency_map.get(rate_pricing).currency);//币种
          settlementCostMap.put("pricing_method",rate_line_currency_map.get(rate_pricing).custom_arg1);//计价方式
          settlementCostMap.put("cost_classification",'basic');//费用分类
          settlementCostList.add(settlementCostMap);
        }
      }
    });

    //3、获取头部币种
    var rateData;
    if (shipmentData.shipment_type == '1') {
      //国内业务按国内陆运费率币种
      if (!common.isNullOrEmpty(shipmentData.land_rate_id)) {
        var rateData = queryService.select("tm_basic_rate").eq("id", shipmentData.land_rate_id).find();
      }
    }else if (shipmentData.shipment_type == '2') {
      //国际业务的国内拖车段按拖车费率币种
      if (!common.isNullOrEmpty(shipmentData.trailer_rate_id)) {
        var rateData = queryService.select("tm_basic_rate").eq("id", shipmentData.trailer_rate_id).find();
      }else if (!common.isNullOrEmpty(shipmentData.local_charge_rate_id)) {
        var rateData = queryService.select("tm_basic_rate").eq("id", shipmentData.local_charge_rate_id).find();
      }
    }else if (shipmentData.shipment_type == '4') {
      //国际业务的海外当地段按海外当地费率币种
      if (!common.isNullOrEmpty(shipmentData.ocean_dest_rate_id)) {
        var rateData = queryService.select("tm_basic_rate").eq("id", shipmentData.ocean_dest_rate_id).find();
      }
    }else {
      //国际业务的国际运输段按海运费率费率币种
      if (!common.isNullOrEmpty(shipmentData.ocean_rate_id)) {
        var rateData = queryService.select("tm_basic_rate").eq("id", shipmentData.ocean_rate_id).find();
      }
    }
    if (!common.isNullOrEmpty(rateData) && !common.isNullOrEmpty(rateData.currency)) {
      var rateDataCurrency = (rateData.currency == 'CNY') ? 'RMB' : rateData.currency;
      if (rateDataCurrency != shipmentData.currency) {
        queryService.createUpdate("tm_shipment").eq("id", shipmentData.id).set("currency", rateDataCurrency).update();
      }
    }

    //4、计费数据处理
    queryService.delete("tm_shipment_cost").eq("shipment_id",shipmentData.id).execute();
    queryService.delete("tm_settlement_cost").eq("shipment_no",shipmentData.shipment_no).eq("cost_classification","basic").execute();
    queryService.batchInsert("tm_shipment_cost",shipmentCostList);
    queryService.batchInsert("tm_settlement_cost",settlementCostList);

    //5、检查是否生成结算按
    if (settlementList.length <= 0 && shipmentData.complete_status == 'COMPLETED') {
      createSettlementBsIdList.add(shipmentData.id);
    }
    if (createSettlementBsIdList.length > 0) {
      var base_manage_list= common.arrayList();
      if (execute_bu == 'TBU') {
        base_manage_list = queryService.select("tm_base_active_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
      }
      common.tm_generate_settlement(null,execute_bu,createSettlementBsIdList,base_manage_list, queryService)
    }
    if(!common.isNullOrEmpty(order_base_id)){
      var ob=queryService.select("tm_cmbu_order_base_query").eq("id",order_base_id).find()
      logmsg("====计费进来的ob为"+common.toJson(ob))
      //存在CMBU的ob并且全部发放的且没有推送标识的
      if(!common.isNullOrEmpty(ob) && ob.status=='released'){
        //查询所有未调度的or
        var ors=queryService.select("tm_cmbu_oversea_order_release_query").eq("order_base_id",ob.id).findAll("id","dispatch_status","ocean_rate_id")
        logmsg("====计费进来的ors为"+common.toJson(ors))
        if(ors.size()>0){
          var not_planned_flag=true
          var not_dispatch_or_ids=common.arrayList()
          ors.forEach(function (or){
             if(or.dispatch_status!='OR_PLANNED'){
               not_planned_flag=false
             }
             if(common.isNullOrEmpty(or.ocean_rate_id)){
               //海运费率为空的
               not_dispatch_or_ids.add(or.id)
             }
          })
          if(not_planned_flag){
            logmsg("====计费全部调度了")
            //全部调度了
            var shipment_list=common.arrayList()
            var shipmentFlag=false
            if(not_dispatch_or_ids.size()>0){
              shipment_list=queryService.select("tm_shipment").in("shipment_type","3,5,6").eq("bl_no",ob.bl_no).notIn("order_release_id",not_dispatch_or_ids).findAll()
              if(shipment_list.size()<=0){
                shipmentFlag = true
              }
            }else{
              shipment_list=queryService.select("tm_shipment").in("shipment_type","3,5,6").eq("bl_no",ob.bl_no).findAll()
            }
            logmsg("====计费进来的运单为"+common.toJson(shipment_list))
            if(shipment_list.size()>0 || shipmentFlag){
              var count=0
              shipment_list.forEach(function (shipment){
                if(common.isNullOrEmpty(shipment.rate1)){
                   count++
                }
              })
              logmsg("====没计费的数量为"+count)
              if(count==0){
                //该计费的全部计费了,然后去查询是否全部有海运费
                logmsg("===该计费的都计费了,可以发接口了‘")
                //全部生成海运费了,可以去自动执行cms接口
                var list=common.arrayList()
                var necessary=true
                //校验必填项
                var check_map=common.hashMap(
                    "bl_no","提单号",
                    "carrier","承运商",
                    "early_pickup_date","预计提货时间",
                    "transport_mode","运输方式",
                    "sales_area","销售区域"
                )
                check_map.forEach(function (key,value) {
                  if (common.isNullOrEmpty(ob[key])){
                    necessary=false
                  }
                })
                //校验是否有运单并且生成费用
                list.add(ob)
                try {
                  if (necessary){
                    var adapterProtocolService=applicationContext.getBean(AdapterProtocolService.class);
                    var ob_lines=queryService.select("tm_order_base_line_query").eq("order_base_id",ob.id).findAll()
                    logmsg("----所有的明细为"+common.toJson(ob_lines))
                    var final_list=common.arrayList()
                    ob_lines.forEach(function (obl){
                      if(obl.bg_cms!="1" && obl.feedback_status!='已使用台账' &&  obl.feedback_status!='放行' && obl.feedback_status!='查验'){
                        final_list.add(obl)
                      }
                    })
                    if(final_list.size()>0){
                      var result=adapterProtocolService.outputs(null, "blInformationSync", final_list);
                      var err_message=JSON.parse(result).ErrorMessage
                      var split_list=err_message.split(";")
                      logmsg("====返回的数量为"+split_list.length)
                      var success_gd_no_list=common.arrayList()
                      for (var i = 0; i < split_list.length; i++) {
                        if(!common.isNullOrEmpty(split_list[i])){
                          split_list[i]=split_list[i].replace(" ","").replaceAll("\\s*","")
                          if(split_list[i].indexOf("成功")>=0){
                            success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                          }
                        }
                      }
                      logmsg("====成功的关单号为"+success_gd_no_list)
                      if(success_gd_no_list.size()>0){
                        //报关同步成功可以发送邮件
                        common.tmSendEmailToGuAndWorkGroup(null,list,success_gd_no_list,null,null,null,queryService)
                        //然后触发提单柜号信息同步接口
                        try {
                          //调用提单柜号信息同步接口
                          var success_gd_nos=queryService.select("tm_order_base_line_query").in("gd_no",success_gd_no_list).findAll()
                          adapterProtocolService.outputs(null, "bl_lot_info_to_cms", success_gd_nos);
                        } catch (e) {
                          logmsg("=====提单柜号信息同步报错"+e)
                        }
                      }
                    }
                  }
                } catch (e) {
                  logmsg("====调度之后同步报错为"+e)
                }
              }
            }
          }
        }

      }
    }
  }else {
    throw '计费成功，无计费结果';
  }
  logmsg("=======rate_transaction_after=======end========")
}

// 自动计费公共方法
common.trina5BsBms2 = function($,shipmentList){
  logmsg("==========trina5BsBms2==========start==========")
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
    //调用计费事务
    var bms_return;//调用计费事务返回结果
    var bms_return_flag = true;//计费事务、计费过程是否失败
    if (execute_bu == 'TBU') {
      try {
        bms_return = $.getSpringBean("batchRateService").rate($, "TBU计费事务", id, true);
      } catch (e) {
        bms_return_flag = false
      }
    }else if (execute_bu == 'CMBU') {
      try {
        bms_return = $.getSpringBean("batchRateService").rate($, "CMBU计费事务", id, true);
      } catch (e) {
        logmsg("======e=========" + e)
        bms_return_flag = false
      }
    }else if (execute_bu == 'MMBU') {
      try {
        bms_return = $.getSpringBean("batchRateService").rate($, "MMBU计费事务", id, true);
      } catch (e) {
        bms_return_flag = false
      }
    }else if (execute_bu == 'ESBU') {
      try {
        bms_return = $.getSpringBean("batchRateService").rate($, "ESBU计费事务", id, true);
      } catch (e) {
        bms_return_flag = false
      }
    }else {
      throw execute_bu+'暂未配置计费事务或计费规则'
    }

    //2、检查是否计费失败
    logmsg("======bms_return_flag====111=====" + bms_return_flag)
    if (bms_return_flag) {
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
    }
    logmsg("======bms_return_flag====222=====" + bms_return_flag)
    if (!bms_return_flag) {
      // 2.1、计费失败，记录单号;
      errorShipmentIdList.add(id);
      errorShipmentNoList.add(shipment_no);
      //hss 处理失败也删除原计费
      $.queryService.delete("tm_shipment_cost").eq("shipment_id",shipmentList[i].id).execute();
      $.queryService.delete("tm_settlement_cost").eq("shipment_no",shipmentList[i].shipment_no).eq("cost_classification","basic").execute();
    }else {
      successShipmentNoList.add(shipmentList[i].shipment_no)
    }
  }
  logmsg("==========trina5BsBms2===========end===========")
  returnShipmentMap.put("errorShipmentIdList",errorShipmentIdList);
  returnShipmentMap.put("errorShipmentNoList",errorShipmentNoList);
  returnShipmentMap.put("successShipmentNoList",successShipmentNoList);
  return returnShipmentMap;
}

// 重新计费功能3--计费-事务执行后方式
actions.tm_shipment_rebms3 = function($,namespace, request, response) {
  logmsg("=======tm_shipment_rebms3======start=======")
  var rows = request.body.selectedRows;
  logmsg("====进来的数据为"+common.toJson(rows))
  var responseMessage = '计费成功';
  logmsg("=======responseMessage000=======" + responseMessage)
  responseMessage=common.tm_shipment_billing2($,rows)

  if (responseMessage != '计费成功') {
    logmsg("=======responseMessage222=======" + responseMessage)
    response.messageType = 'error';
  }
  response.code = 'none';
  response.message = responseMessage;
  logmsg("=======tm_shipment_rebms3=======end========")
}

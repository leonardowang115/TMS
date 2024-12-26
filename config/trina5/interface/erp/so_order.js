var CronExpression = Java.type("org.quartz.CronExpression");

/**
* 国际so订单头接口--据时间和org_id获取
* 描述: TMS->ERP; TMS请求ERP的国际so订单头数据
* @param $ 
* @auth hss 20241127
*/
common.so_order_header_to_erp = function ($, orgId,  numbers , length) {
  logger.info("=========so_order_header_to_erp=============");
   //获取系统参数最新时间
   var headTime = $.queryService.select("preference").eq("key", "headMaxTime").find();
   var headNextTime = $.queryService.select("preference").eq("key", "headNextTime").find();
   var time = new Date(headTime.value);
    // 添加几个小时
    var endUpdate = time.getTime() + headNextTime.value * 60 * 60 * 1000;
    // 将时间转换回字符串
    var newTimeString = common.TimeStampToDataStr(endUpdate);
  logger.info("=========newTimeString============="+newTimeString);
   var rowMap = common.hashMap();
       rowMap.put("lastUpdateDateFrom",headTime.value);//"2024-04-01 09:10:44"
       rowMap.put("pageSize",1000);
       rowMap.put("orgId", orgId);
       rowMap.put("pageNum",1);
       rowMap.put("lastUpdateDateTo",newTimeString);
       logger.info("=========rowMap============="+common.toJson(rowMap));
       //调用接口
     var result = $.getSpringBean("AdapterProtocolService").output("", "so_order_interface",rowMap);
      result= JSON.parse(result);
      logger.info("=========result============="+result.bizcode);
     if(result.bizcode ==10000){
        var dataList = result.data;//获取数组
        if(result.total_records>0){
            //===循环处理提交记录====
          dataList.forEach(function(row){  
            var oreMap = common.hashMap();
                oreMap.put("header_id",row.headerId);//订单头id
                oreMap.put("org_id",row.orgId);//订单org_id
                oreMap.put("ou_name",row.ouName);//账套/业务实体
                oreMap.put("order_type_id",row.orderTypeId);//订单类型id
                oreMap.put("order_type",row.orderType);//订单类型
                oreMap.put("creation_date",row.creationDate==null?"":common.parseDateTime(row.creationDate, "yyyy-MM-dd HH:mm:ss"));//上游订单创建时间
                oreMap.put("last_update_date",row.lastUpdateDate==null?"":common.parseDateTime(row.lastUpdateDate, "yyyy-MM-dd HH:mm:ss"));//上游订单最后更新时间
                oreMap.put("order_number",row.orderNumber!=null?row.orderNumber.toString():"");//销售订单号
                oreMap.put("sold_to_org_id",row.soldToOrgId);//客户orgid(天合内部客户)
                oreMap.put("party_id",row.partyId);//客户party_id
                oreMap.put("party_number",row.partyNumber);//客户号
                oreMap.put("party_name",row.partyName);//客户名称
                oreMap.put("account_number",row.accountNumber);//MDM编码
                oreMap.put("booked_flag",row.bookedFlag);//订单状态
                oreMap.put("ordered_date",row.orderedDate==null?"":common.parseDateTime(row.orderedDate, "yyyy-MM-dd HH:mm:ss"));//登记时间
                oreMap.put("open_flag",row.openFlag);//openFlag
                oreMap.put("flow_status_code",row.flowStatusCode);//flowStatusCode
                oreMap.put("flow_status",row.flowStatus);//flowStatus
                oreMap.put("salesrep_id",row.salesrepId);//销售人员id
                oreMap.put("salers_name",row.salersName);//销售名称
                oreMap.put("cust_po_number",row.custPoNumber);//合同号
                oreMap.put("price_list_id",row.priceListId);//价目表id
                oreMap.put("price_list_name",row.priceListName);//价目表
                oreMap.put("currency_code",row.currencyCode);//币种
                oreMap.put("payment_term_id",row.paymentTermId);//付款条件id
                oreMap.put("term_name",row.termName);//付款条件
                oreMap.put("fob_point_code",row.fobPointCode);//贸易条款
                oreMap.put("ship_to_org_id",row.shipToOrgId);//客户收货方地址id
                oreMap.put("ship_to_adress",row.shipToAdress);//客户收货方地址
                oreMap.put("bill_to_org_id",row.billToOrgId);//客户开单方地址id
                oreMap.put("bill_to_adress",row.billToAdress);//客户开单方地址
                oreMap.put("shipping_method_code",row.shippingMethodCode===undefined?"":row.shippingMethodCode);//shippingMethodCode
                oreMap.put("conversion_type_code",row.conversionTypeCode);//conversionTypeCode
                oreMap.put("ship_from_org_code",row.shipFromOrgCode===undefined?"":row.shipFromOrgCode);//销售发货方
                oreMap.put("ship_from_org_name",row.shipFromOrgName===undefined?"":row.shipFromOrgName);//销售发货方账套名
                oreMap.put("data_source","ERP");//数据来源
                oreMap.put("execute_bu",orgId);//执行BU
            //查询数据是否存在，存在则更新数据。
            var oreDate = $.queryService.select("tm_so_order").eq("header_id", row.headerId).find();
            if(oreDate ==null){
              $.queryService.insert("tm_so_order", oreMap); 
            }else{
              $.queryService.createUpdate("tm_so_order").set(oreMap).eq("header_id", row.headerId).update(); 
            }
          });  
        }
        result.code=200;
       //更新首选最新时间
       if(numbers == (length-1)){
         $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "headMaxTime").update();  
       } 
       
     } 
   //调用过公共日志接口方法   
  common.insertInterfaceLogCommon ($,"tm_interface_log","so_order_header_to_erp","SO订单头接口",common.toJson(rowMap),result,"ERP")   
}


/**
* 国际so订单明细接口--据时间和org_id获取
* 描述: TMS->ERP; TMS请求ERP的国际so订单明细数据
* @param $ 
* @auth hss 20241127
*/
common.so_order_line_to_erp = function ($, orgId) {
  logger.info("=========so_order_line_to_erp=============");
   //获取系统参数最新时间
   //var lineTime = $.getStringPreference('lineMaxTime', '');//最后执行时间
    //更新首选最新时间
    var lineTime;
    if(orgId == "4209"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime4209").find();

    }else if(orgId == "1930"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime1930").find(); 

    }else if(orgId == "626"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime626").find(); 

    }else if(orgId == "624"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime624").find();

    }else if(orgId == "634"){
      lineTime = $.queryService.select("preference").eq("key", "lineStrTime634").find();

    }else if(orgId == "632"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime632").find(); 

    }else if(orgId == "630"){
       lineTime = $.queryService.select("preference").eq("key", "lineStrTime630").find();

    }
   //var lineTime = $.queryService.select("preference").eq("key", "lineMaxTime").find();
   var lineNextTime = $.queryService.select("preference").eq("key", "lineNextTime").find();
   var time = new Date(lineTime.value);
   // 添加几个小时
   var endUpdate = time.getTime() + lineNextTime.value * 60 * 60 * 1000;
   // 将时间转换回字符串
   var newTimeString = common.TimeStampToDataStr(endUpdate);
   var rowMap = common.hashMap();
       rowMap.put("lastUpdateDateFrom",lineTime.value);//"2024-04-01 09:10:44"
       rowMap.put("pageSize",1000);
       rowMap.put("orgId",orgId);
       rowMap.put("pageNum",1);
       rowMap.put("lastUpdateDateTo",newTimeString);//"2024-04-03 09:10:44"
       logger.info("=========rowMap============="+common.toJson(rowMap));
       //调用接口
     var result = $.getSpringBean("AdapterProtocolService").output("", "so_order_line_interface",rowMap);
      result= JSON.parse(result);
    if(result.bizcode ==10000){
      var dataList = result.data;//获取数组
      if(result.total_records>0){ 
          //===循环处理提交记录====
          dataList.forEach(function(row){  
            var lineMap = common.hashMap();
                lineMap.put("line_id",row.lineId);//订单行id
                lineMap.put("org_id",row.orgId===undefined?"":row.orgId);//订单行org_id
                lineMap.put("header_id",row.headerId);//订单头id
                lineMap.put("creation_date",row.creationDate==null?"":common.parseDateTime(row.creationDate, "yyyy-MM-dd HH:mm:ss"));//上游订单创建时间
                lineMap.put("last_update_date",row.lastUpdateDate==null?"":common.parseDateTime(row.lastUpdateDate, "yyyy-MM-dd HH:mm:ss"));//上游订单最后更新时间
                lineMap.put("inventory_item_id",row.inventoryItemId);//物料id
                lineMap.put("item_num",row.itemNum);//物料号
                lineMap.put("item_desc",row.itemDesc);//物料描述
                lineMap.put("line_number",row.lineNumber);//行号
                lineMap.put("shipment_number",row.shipmentNumber);//发运行号
                lineMap.put("line_type_id",row.lineTypeId);//行类型id
                lineMap.put("line_type_name",row.lineTypeName);//行类型
                lineMap.put("ordered_quantity",common.isNullOrEmptyNew(row.orderedQuantity)==true?0:row.orderedQuantity);//行数量
                lineMap.put("shipped_quantity",common.isNullOrEmptyNew(row.shippedQuantity)==true?0:row.shippedQuantity);
                lineMap.put("cancelled_quantity",row.cancelledQuantity);//取消数量
                lineMap.put("invoiced_quantity",common.isNullOrEmptyNew(row.invoicedQuantity)==true?0:row.invoicedQuantity);
                lineMap.put("unit_selling_price",row.unitSellingPrice);//行价格
                lineMap.put("order_quantity_uom",row.orderQuantityUom);//单位
                lineMap.put("customer_production_line",common.isNullOrEmptyNew(row.customerProductionLine)==true?"":row.customerProductionLine);//W数量
                lineMap.put("useritem_description",common.isNullOrEmptyNew(row.userItemDescription)==true?"":row.userItemDescription);//W单价
                lineMap.put("request_date",row.requestDate==null?"":common.parseDateTime(row.requestDate, "yyyy-MM-dd HH:mm:ss"));//需求日期
                lineMap.put("schedule_ship_date",row.scheduleShipDate==null?"":common.parseDateTime(row.scheduleShipDate, "yyyy-MM-dd HH:mm:ss"));//计划发运日期
                lineMap.put("schedule_arrival_date",row.scheduleArrivalDate==null?"":common.parseDateTime(row.scheduleArrivalDate, "yyyy-MM-dd HH:mm:ss"));//计划到达日期
                lineMap.put("cust_po_number",row.custPoNumber);//合同号
                lineMap.put("cancelled_flag",row.cancelledFlag);//取消状态
                lineMap.put("booked_flag",row.bookedFlag);//登记状态
                lineMap.put("open_flag",row.openFlag);//openFlag
                lineMap.put("flow_status_code",row.flowStatusCode);//行状态CODE
                lineMap.put("flow_status",row.flowStatus);//行状态
                lineMap.put("ship_from_org_code",common.isNullOrEmptyNew(row.shipFromOrgCode)==true?"":row.shipFromOrgCode);//销售发货方
                lineMap.put("ship_from_org_name",common.isNullOrEmptyNew(row.shipFromOrgName)==true?"":row.shipFromOrgName);//销售发货方账套名
                lineMap.put("attribute1",common.isNullOrEmptyNew(row.attribute1)==true?"":row.attribute1);//W功率
                lineMap.put("tp_attribute1",common.isNullOrEmptyNew(row.tpAttribute1)==true?"":row.tpAttribute1);//SFid
                lineMap.put("attribute5",common.isNullOrEmptyNew(row.attribute5)==true?"":row.attribute5);//attribute5
                lineMap.put("first_oe_line_id",row.firstOeLineId);//订单行id
                lineMap.put("last_oe_line_id",row.lastOeLineId);//订单行id
                lineMap.put("data_source","ERP");//数据来源
                lineMap.put("execute_bu",orgId);//执行BU
            //查询数据是否存在，存在则更新数据。
            var lineDate = $.queryService.select("tm_so_order_line").eq("line_id", row.lineId).find();
            if(lineDate ==null){
              $.queryService.insert("tm_so_order_line", lineMap); 
            }else{
              $.queryService.createUpdate("tm_so_order_line").set(lineMap).eq("line_id", row.lineId).update(); 
            }
        });  
      }
      result.code=200;
      //更新首选最新时间
      if(orgId == "4209"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime4209").update(); 

      }else if(orgId == "1930"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime1930").update(); 

      }else if(orgId == "626"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime626").update(); 

      }else if(orgId == "624"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime624").update(); 

      }else if(orgId == "634"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime634").update(); 

      }else if(orgId == "632"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime632").update(); 

      }else if(orgId == "630"){
        $.queryService.createUpdate("preference").set("value",newTimeString).eq("key", "lineStrTime630").update(); 

      }

    }
   //调用过公共日志接口方法   
  common.insertInterfaceLogCommon ($,"tm_interface_log","so_order_line_to_erp","SO订单明细接口",common.toJson(rowMap),result,"ERP")
   
}  


/**
* 头表定时任务: 定时执行获取so订单头信息
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_header_task = function ($, taskContext, args) {
  logger.info("=========so_order_header_task=============");
    //调用头公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
       //循环调用
       common.so_order_header_to_erp($, orgId, i, paramsList.length); 
    }
   
}  
tasks.so_order_header_task.transaction = true;//加入事务控制


/**
* 明细定时任务: 定时执行获取so订单明细信息---4209
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task4209 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
       if(orgId == "4209"){
        logger.info("=========orgId============="+orgId);
        common.so_order_line_to_erp($, orgId); 
       }
    }
}  
tasks.so_order_line_task4209.transaction = true;//加入事务控制


/**
* 明细定时任务: 定时执行获取so订单明细信息--1930
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task1930 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
       if(orgId == "1930"){
        logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId); 
      }
    }
}  
tasks.so_order_line_task1930.transaction = true;//加入事务控制



/**
* 明细定时任务: 定时执行获取so订单明细信息--626
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task626 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
      if(orgId == "626"){
        logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId); 
    }
  }
}  
tasks.so_order_line_task626.transaction = true;//加入事务控制


/**
* 明细定时任务: 定时执行获取so订单明细信息--624
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task624 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
      if(orgId == "624"){
        logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId); 
      }
    }
}  
tasks.so_order_line_task624.transaction = true;//加入事务控制


/**
* 明细定时任务: 定时执行获取so订单明细信息--634
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task634 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
      if(orgId == "634"){
        logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId); 
      }
    }
}  
tasks.so_order_line_task634.transaction = true;//加入事务控制


/**
* 明细定时任务: 定时执行获取so订单明细信息--632
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task632 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
      if(orgId == "632"){
        logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId);
    }
  } 
}  
tasks.so_order_line_task632.transaction = true;//加入事务控制



/**
* 明细定时任务: 定时执行获取so订单明细信息--630
* @param $ 
* @auth hss 20241128
*/
tasks.so_order_line_task630 = function ($, taskContext, args) {
  logger.info("=========so_order_line_task=============");
    //调用明细公共方法
    var orgIdList = $.getStringPreference('orgId', '');//订单ORG_ID
    var paramsList = orgIdList.split(',');

    for (var i = 0; i < paramsList.length; i++) {
       var orgId = paramsList[i]; // 输出每个参数
     if(orgId == "630"){
      logger.info("=========orgId============="+orgId);
       common.so_order_line_to_erp($, orgId); 
     }
  }
}  
tasks.so_order_line_task630.transaction = true;//加入事务控制


/**
* 获取so明细
* 描述: 根据头获取明细数据
* @param $
* @auth hss 20241025
*/
actions.obtain_so_order_line = function($, namespace, request, response) {
  logger.info("===================开始执行》获取so明细========================")
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
   var headerIdList = common.arrayList();
    //===循环处理提交记录====
    rows.forEach(function(row){
      headerIdList.add(row.header_id);
    });
    //===调用公共方法====
    common.so_order_line_header_list($, headerIdList);
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



/**
* 获取so头信息
* 描述: 获取so部信息
* @param $
* @auth hss 20241025
*/
actions.obtain_so_order_head = function($, namespace, request, response) {
  logger.info("===================开始执行》获取so头部========================")
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;//获取弹出框数据
  //调用获取头公共方法
   common.so_order_header_order_number($, aux.orderNumber);
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



/**
* 国际so订单头接口--根据so销售订单号获取
* 描述: TMS->ERP; TMS请求ERP的国际so订单头数据
* @param $ 
* @auth hss 20241127
*/
common.so_order_header_order_number = function ($, orderNumber) {
  logger.info("=========so_order_header_order_number=============");
   var retuenMap =common.hashMap();
   //获取系统参数
   var rowMap = common.hashMap();
       rowMap.put("pageSize",1000);
       rowMap.put("orderNumber", orderNumber);
       rowMap.put("pageNum",1);
       logger.info("=========rowMap============="+common.toJson(rowMap));
       //调用接口
     var result = $.getSpringBean("AdapterProtocolService").output("", "so_order_interface",rowMap);
      result= JSON.parse(result);
      logger.info("=========result============="+result.bizcode);
     if(result.bizcode ==10000){
        var dataList = result.data;//获取数组
        if(result.total_records>0){
            //===循环处理提交记录====
          dataList.forEach(function(row){
            var oreMap = common.hashMap();
                oreMap.put("header_id",row.headerId);//订单头id
                oreMap.put("org_id",row.orgId);//订单org_id
                oreMap.put("ou_name",row.ouName);//账套/业务实体
                oreMap.put("order_type_id",row.orderTypeId);//订单类型id
                oreMap.put("order_type",row.orderType);//订单类型
                oreMap.put("creation_date",row.creationDate==null?"":common.parseDateTime(row.creationDate, "yyyy-MM-dd HH:mm:ss"));//上游订单创建时间
                oreMap.put("last_update_date",row.lastUpdateDate==null?"":common.parseDateTime(row.lastUpdateDate, "yyyy-MM-dd HH:mm:ss"));//上游订单最后更新时间
                oreMap.put("order_number",row.orderNumber!=null?row.orderNumber.toString():"");//销售订单号
                oreMap.put("sold_to_org_id",row.soldToOrgId);//客户orgid(天合内部客户)
                oreMap.put("party_id",row.partyId);//客户party_id
                oreMap.put("party_number",row.partyNumber);//客户号
                oreMap.put("party_name",row.partyName);//客户名称
                oreMap.put("account_number",row.accountNumber);//MDM编码
                oreMap.put("booked_flag",row.bookedFlag);//订单状态
                oreMap.put("ordered_date",row.orderedDate==null?"":common.parseDateTime(row.orderedDate, "yyyy-MM-dd HH:mm:ss"));//登记时间
                oreMap.put("open_flag",row.openFlag);//openFlag
                oreMap.put("flow_status_code",row.flowStatusCode);//flowStatusCode
                oreMap.put("flow_status",row.flowStatus);//flowStatus
                oreMap.put("salesrep_id",row.salesrepId);//销售人员id
                oreMap.put("salers_name",row.salersName);//销售名称
                oreMap.put("cust_po_number",row.custPoNumber);//合同号
                oreMap.put("price_list_id",row.priceListId);//价目表id
                oreMap.put("price_list_name",row.priceListName);//价目表
                oreMap.put("currency_code",row.currencyCode);//币种
                oreMap.put("payment_term_id",row.paymentTermId);//付款条件id
                oreMap.put("term_name",row.termName);//付款条件
                oreMap.put("fob_point_code",row.fobPointCode);//贸易条款
                oreMap.put("ship_to_org_id",row.shipToOrgId);//客户收货方地址id
                oreMap.put("ship_to_adress",row.shipToAdress);//客户收货方地址
                oreMap.put("bill_to_org_id",row.billToOrgId);//客户开单方地址id
                oreMap.put("bill_to_adress",row.billToAdress);//客户开单方地址
                oreMap.put("shipping_method_code",row.shippingMethodCode===undefined?"":row.shippingMethodCode);//shippingMethodCode
                oreMap.put("conversion_type_code",row.conversionTypeCode);//conversionTypeCode
                oreMap.put("ship_from_org_code",row.shipFromOrgCode===undefined?"":row.shipFromOrgCode);//销售发货方
                oreMap.put("ship_from_org_name",row.shipFromOrgName===undefined?"":row.shipFromOrgName);//销售发货方账套名
                oreMap.put("data_source","ERP");//数据来源
                oreMap.put("execute_bu",row.orgId);//执行BU
            //查询数据是否存在，存在则更新数据。
            var oreDate = $.queryService.select("tm_so_order").eq("header_id", row.headerId).find();
            if(oreDate ==null){
              $.queryService.insert("tm_so_order", oreMap); 
            }else{
              $.queryService.createUpdate("tm_so_order").set(oreMap).eq("header_id", row.headerId).update(); 
            }
            retuenMap.put("headerId",row.headerId);
          });  
        }
        result.code=200; 
     } 
   //调用过公共日志接口方法   
  common.insertInterfaceLogCommon ($,"tm_interface_log","so_order_header_to_erp","SO订单头接口",common.toJson(rowMap),result,"ERP"); 
  //返回参数
  return retuenMap;
}


/**
* 国际so订单明细接口---根据so订单头id获取
* 描述: TMS->ERP; TMS请求ERP的国际so订单明细数据
* @param $ 
* @auth hss 20241226
*/
common.so_order_line_header_list = function ($,  headerIdList) {
  logger.info("=========so_order_line_header_list=============");
  var retuenMap =common.hashMap();
   //获取系统参数
    var rowMap = common.hashMap();
        rowMap.put("pageSize",1000);
        rowMap.put("headerIdList",headerIdList);
        rowMap.put("pageNum",1);
       logger.info("=========rowMap============="+common.toJson(rowMap));
       //调用接口
     var result = $.getSpringBean("AdapterProtocolService").output("", "so_order_line_interface",rowMap);
      result= JSON.parse(result);
    if(result.bizcode ==10000){
      var dataList = result.data;//获取数组
      if(result.total_records>0){ 
          //===循环处理提交记录====
          dataList.forEach(function(row){  
            var lineMap = common.hashMap();
                lineMap.put("line_id",row.lineId);//订单行id
                lineMap.put("org_id",row.orgId===undefined?"":row.orgId);//订单行org_id
                lineMap.put("header_id",row.headerId);//订单头id
                lineMap.put("creation_date",row.creationDate==null?"":common.parseDateTime(row.creationDate, "yyyy-MM-dd HH:mm:ss"));//上游订单创建时间
                lineMap.put("last_update_date",row.lastUpdateDate==null?"":common.parseDateTime(row.lastUpdateDate, "yyyy-MM-dd HH:mm:ss"));//上游订单最后更新时间
                lineMap.put("inventory_item_id",row.inventoryItemId);//物料id
                lineMap.put("item_num",row.itemNum);//物料号
                lineMap.put("item_desc",row.itemDesc);//物料描述
                lineMap.put("line_number",row.lineNumber);//行号
                lineMap.put("shipment_number",row.shipmentNumber);//发运行号
                lineMap.put("line_type_id",row.lineTypeId);//行类型id
                lineMap.put("line_type_name",row.lineTypeName);//行类型
                lineMap.put("ordered_quantity",common.isNullOrEmptyNew(row.orderedQuantity)==true?0:row.orderedQuantity);//行数量
                lineMap.put("shipped_quantity",common.isNullOrEmptyNew(row.shippedQuantity)==true?0:row.shippedQuantity);
                lineMap.put("cancelled_quantity",row.cancelledQuantity);//取消数量
                lineMap.put("invoiced_quantity",common.isNullOrEmptyNew(row.invoicedQuantity)==true?0:row.invoicedQuantity);
                lineMap.put("unit_selling_price",row.unitSellingPrice);//行价格
                lineMap.put("order_quantity_uom",row.orderQuantityUom);//单位
                lineMap.put("customer_production_line",common.isNullOrEmptyNew(row.customerProductionLine)==true?"":row.customerProductionLine);//W数量
                lineMap.put("useritem_description",common.isNullOrEmptyNew(row.userItemDescription)==true?"":row.userItemDescription);//W单价
                lineMap.put("request_date",row.requestDate==null?"":common.parseDateTime(row.requestDate, "yyyy-MM-dd HH:mm:ss"));//需求日期
                lineMap.put("schedule_ship_date",row.scheduleShipDate==null?"":common.parseDateTime(row.scheduleShipDate, "yyyy-MM-dd HH:mm:ss"));//计划发运日期
                lineMap.put("schedule_arrival_date",row.scheduleArrivalDate==null?"":common.parseDateTime(row.scheduleArrivalDate, "yyyy-MM-dd HH:mm:ss"));//计划到达日期
                lineMap.put("cust_po_number",row.custPoNumber);//合同号
                lineMap.put("cancelled_flag",row.cancelledFlag);//取消状态
                lineMap.put("booked_flag",row.bookedFlag);//登记状态
                lineMap.put("open_flag",row.openFlag);//openFlag
                lineMap.put("flow_status_code",row.flowStatusCode);//行状态CODE
                lineMap.put("flow_status",row.flowStatus);//行状态
                lineMap.put("ship_from_org_code",common.isNullOrEmptyNew(row.shipFromOrgCode)==true?"":row.shipFromOrgCode);//销售发货方
                lineMap.put("ship_from_org_name",common.isNullOrEmptyNew(row.shipFromOrgName)==true?"":row.shipFromOrgName);//销售发货方账套名
                lineMap.put("attribute1",common.isNullOrEmptyNew(row.attribute1)==true?"":row.attribute1);//W功率
                lineMap.put("tp_attribute1",common.isNullOrEmptyNew(row.tpAttribute1)==true?"":row.tpAttribute1);//SFid
                lineMap.put("attribute5",common.isNullOrEmptyNew(row.attribute5)==true?"":row.attribute5);//attribute5
                lineMap.put("first_oe_line_id",row.firstOeLineId);//订单行id
                lineMap.put("last_oe_line_id",row.lastOeLineId);//订单行id
                lineMap.put("data_source","ERP");//数据来源
                lineMap.put("execute_bu",row.orgId===undefined?"":row.orgId);//执行BU
            //查询数据是否存在，存在则更新数据。
            var lineDate = $.queryService.select("tm_so_order_line").eq("line_id", row.lineId).find();
            if(lineDate ==null){
              $.queryService.insert("tm_so_order_line", lineMap); 
            }else{
              $.queryService.createUpdate("tm_so_order_line").set(lineMap).eq("line_id", row.lineId).update(); 
            }
            //===合并求和====
            var headerId = row.headerId;
            var orderedQuantity =common.isNullOrEmptyNew(row.orderedQuantity)==true?0:row.orderedQuantity;
            // 如果headerId不存在于headerMap中，初始化
            if (!retuenMap[headerId]) {
              retuenMap[headerId] = 0;
            }
            // 累加orderedQuantity
            retuenMap[headerId] += orderedQuantity;
        });  
      }
      result.code=200;
    }
   //调用过公共日志接口方法   
  common.insertInterfaceLogCommon ($,"tm_interface_log","so_order_line_to_erp","SO订单明细接口",common.toJson(rowMap),result,"ERP");
   //返回参数
  //for (var key in headerMap) {logger.info("===333===="+headerMap[key] ) } 
  return retuenMap;
}  
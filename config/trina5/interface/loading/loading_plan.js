/**
* TMS装车计划下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS装车计划下发WMS数据
* @param $ shipmentList 运单数组；
* @auth hss 20241227
*/
common.loading_plan_to_wms = function ($,  shipmentList, syncIdentifier) {
    var wmsList = common.arrayList();
    var sendMap = common.hashMap();
  //===运单信息
  shipmentList.forEach(function(row){ 
     //===根据运单查询托盘信息
     var lineList =$.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
     lineList.forEach(function(aux){ 
         var productList =$.queryService.select("tm_shipment_line").eq("shipment_line_id", aux.id).findAll();
         productList.forEach(function(line){ 
            var map = common.hashMap();//传输数据MAP
            //运单相关维度
            map.put("syncIdentifier", syncIdentifier);//同步标识
            map.put("sourceSystem","TMS");//上游系统名称
            map.put("externorderkey","");//预配编号(预配运单号)
            map.put("STOTREKEY","");//货主
            map.put("BOLNUMBER",row.shipment_no);//运单号
            map.put("executeBu",row.execute_bu);//BU
            map.put("orderType",row.order_type);//订单类型
            map.put("TYPE",row.business_type);//业务类型
            map.put("ORDERDATE","");//装箱日期
            map.put("C_CONTAINERS",1);//集装箱数
            map.put("C_TYPE","");//集装箱型
            map.put("REF09",row.container_no);//集装箱号
            map.put("REF14",row.seal_no);//铅封号
            map.put("REF25","");//箱重
            map.put("REF17",row.truck_no);//车牌号
            map.put("TrailerOwner",row.driver_name);//司机姓名
            map.put("CarrierPhone",row.driver_tel);//司机联系电话
          //明细托盘
            map.put("srmNum",aux.pallet_number);//上游单据号（托盘号）
            map.put("C_PROJECTCODE",row.project_code);//项目编码
            map.put("C_PROJECTNAME","");//项目名称
            map.put("C_VOLUME1",row.volume_per_pallet);//单件体积1.76
            map.put("C_VOLUME2",row.length+'*'+row.width+'*'+row.height);//单件长宽高
            map.put("C_WEIGHT",row.weight_per_pallet);//单件毛重
            map.put("C_FROMSUPPLIER","");//供应商编码
            map.put("C_FROMNAME","");//发出
            map.put("C_FROMADDRESS","");//发货地址
            map.put("C_SHIPPER","");//发货人
            map.put("C_SHIPPHONE","");//发出方电话
            map.put("C_TOSUPPLIER","");//接收方
            map.put("C_TONAME","");//接收方简称
            map.put("C_CONTACT1","");//接收方联系人
            map.put("C_TOPHONE","");//接收方电话
            map.put("C_ADDRESS1","");//收货地址
  
        //托盘下的物料相关维度
          map.put("EXTERNLINENO2",line.line_id);//物料行号
          map.put("SKU",line.product_name);//料号
          map.put("C_PARTNO",line.item_goods);//零件号
          map.put("C_SPECATIONS",line.packing_specification);//规格
          map.put("ORIGINALQTY",line.qty);//物料数量
          map.put("C_KGPCS",line.weight_per);//单支重量
          wmsList.add(map);
         });
       });
    }); 
    sendMap.put("application","TMS");
    sendMap.put("code","TMS_LOADING_PLAN");
    sendMap.put("data",wmsList);
    var result = $.getSpringBean("AdapterProtocolService").output("", "loading_plan_interface", wmsList); 
    result= JSON.parse(result);
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","loading_plan_to_wms","TMS装车计划下发WMS接口", common.toJson(wmsList), result, "WMS")
  
    return result; 
}

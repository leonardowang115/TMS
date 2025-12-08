/**
* TMS装车计划下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS装车计划下发WMS数据
* @param $ shipmentList 运单数组；
* @auth hss 20241227
*/
common.loading_plan_to_wms = function ($,  shipmentList, syncIdentifier) {
   
  //===运单信息
  shipmentList.forEach(function(row){ 
     var sendMap = common.hashMap();
     var dataList =common.arrayList(); 
      //如果已经作业,则不允许发送wms, 只要有更新就发送wms,wms系统自己判断更新逻辑
      /*if(row.wms_status=="1"){
        return;
      }*/
      var shipmentMap =common.hashMap();
      var wmsList = common.arrayList();
        //运单相关维度
        shipmentMap.put("sourceSystem","TMS");//上游系统名称
        shipmentMap.put("externorderkey",row.srm_box_no);//预配编号(预配运单号)
        shipmentMap.put("stotrekey","");//货主
        shipmentMap.put("bolnumber",row.shipment_no);//运单号
        shipmentMap.put("shipment_type",row.shipment_type);//运输段类型
        shipmentMap.put("executeBu",row.execute_bu);//BU
        shipmentMap.put("cOrderType1",row.order_type);//订单类型
        shipmentMap.put("cOrderType2",row.business_type);//业务类型
        shipmentMap.put("orderdate",row.early_pickup_date);//装箱日期(要求提货日期)
        shipmentMap.put("cContainers",1);//集装箱数
        shipmentMap.put("cContype","");//集装箱型
        shipmentMap.put("ref09",row.container_no);//集装箱号
        shipmentMap.put("ref14",row.seal_no);//铅封号
        shipmentMap.put("ref16",row.weight);//箱重
        shipmentMap.put("ref17",row.truck_no);//车牌号
       /* var location_list=$.queryService.select("tm_order_release").eq("id", row.order_release_id).findAll("dest_location_contact","dest_location_contact_phone");
        if(location_list.size()>0){
            //取从发货通知带过来订单上的的联系人电话
            shipmentMap.put("trailerowner",location_list[0].dest_location_contact);//联系人
            shipmentMap.put("carrierphone",location_list[0].dest_location_contact_phone);//联系电话
        }else{
            shipmentMap.put("trailerowner",row.driver_name);//司机姓名
            shipmentMap.put("carrierphone",row.driver_tel);//司机联系电话
        }*/
        shipmentMap.put("trailerowner",row.driver_name);//司机姓名
        shipmentMap.put("carrierphone",row.driver_tel);//司机联系电话
     //===根据运单查询托盘信息
     var lineList =$.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
     lineList.forEach(function(aux){ 
       //查询客户和供应商
        var suppler = $.queryService.select("md_supplier_query").eq("name",aux.supplier).findAll();
        var customers;//销售业务无收货供应商，故用客户代替
        if(row.business_type.indexOf("调拨业务")>=0){
          customers = $.queryService.select("md_supplier_contact").eq("name",aux.dest_supplier).findAll();
        }else{
          customers = $.queryService.select("md_customer_contact").eq("name",aux.customer).findAll();
        }
       
        //查询物料明细
         var productList =$.queryService.select("tm_shipment_item").eq("shipment_line_id", aux.id).findAll();
         productList.forEach(function(line){ 
            var map = common.hashMap();//传输数据MAP
            map.put("syncIdentifier", syncIdentifier);//同步标识
          //明细托盘
            map.put("externlineno",aux.pallet_number);//上游单据号（托盘号）
            map.put("cProjectcode",aux.project_code);//项目编码
            map.put("cProjectname",common.isNullOrEmpty(aux.site_no)?aux.project_name:(aux.project_name+"-"+aux.site_no));//项目名称
            map.put("ref12",aux.customer_pi);//合同编码
            map.put("cBatch",aux.batch_no);//项目批次
            var volumes=aux.length*aux.width*aux.height;
            map.put("cVolume1",aux.volume_per_pallet==null?volumes:0);//单件体积1.76
            map.put("cVolume2",aux.length);//长
            map.put("cVolume3",aux.width);//宽
            map.put("cVolume4",aux.height);//高
            map.put("cWeight",aux.weight_per_pallet);//单件毛重
            //装车计划推送WMS,若供应商编码为56027(开拓者)、41030(开拓者光伏)则把供应商编码转换成ZJGC
            var supplerCode = suppler.size()>0?suppler.get(0).code:"";
            var supplerName=suppler.size()>0?suppler.get(0).name:"";
            if(supplerCode=="56027" || supplerCode=="41030"){
                supplerCode="ZJGC";
                supplerName="支架工厂";
            }
            //原始供应商
            var cFromsupplierCode="";
            if(!common.isNullOrEmpty(aux.initial_supplier_code)){
                cFromsupplierCode=aux.initial_supplier_code;
            }else{
                cFromsupplierCode=suppler.size()>0?suppler.get(0).code:"";
            }
            if(cFromsupplierCode=="56027" || cFromsupplierCode=="41030"){
                cFromsupplierCode="ZJGC";
            }
            map.put("cFromsupplier",supplerCode);//发出方编码-供应商编码
            map.put("carrieraddress1",aux.source_location_description);//发货地址(详细地址)
            map.put("cFromname",supplerName);//发出方名称
            var tosupplier=customers.size()>0?customers.get(0).code:""
             if(tosupplier=="56027" || tosupplier=="41030"){
                 tosupplier='ZJGC'
             }
            map.put("cTosupplier",tosupplier);//接收方编码（客户）
            if(row.order_type.indexOf("国内")>=0){
                map.put("cCompany",aux.customer);//接收方名称
                map.put("cContact1",aux.dest_contact);//接收方联系人
                map.put("cPhone1",aux.dest_phone);//接收方电话
            }else{
                map.put("cCompany",customers.size()>0?customers.get(0).name:"");//接收方名称
                map.put("cContact1",customers.size()>0?customers.get(0).contant__name:"");//接收方联系人
                map.put("cPhone1",customers.size()>0?customers.get(0).contant__phone:"");//接收方电话
            }
            map.put("cAddress1",row.dest_location_description);//收货地址
            map.put("cFromsupplier1",cFromsupplierCode);//生产供应商
            map.put("cabinetNumber",aux.srm_box_no);//虚拟箱号
        //托盘下的物料相关维度
        //调整: hss 20240328 曹龙要求调整截取行号后面5位数
         var lineIds;
          if(!common.isNullOrEmptyNew(line.line_id)){
            var index = line.line_id.lastIndexOf('-');
            lineIds = index !== -1 ? line.line_id.substring(index + 1) : line.line_id;
          }
          logger.info("lineIds=="+lineIds);
          map.put("externlineno2",lineIds);//物料行号
          map.put("sku",line.product_name);//料号
          map.put("cPartno",line.item_goods);//零件号
          map.put("cSpecations",line.packing_specification);//规格
          map.put("originalqty",line.qty);//物料数量
          map.put("cKgpcs",line.weight_per);//单支重量
          map.put("cChinaname","");//中文品名
          map.put("cRemark","");//订单备注
          map.put("cStorequre",aux.storage_require);//存放要求
          wmsList.add(map);
         });
       });
       shipmentMap.put("details",wmsList);
       dataList.add(shipmentMap);

    sendMap.put("application","TMS");
    sendMap.put("code","TMS_LOADING_PLAN");
    sendMap.put("data",dataList);
    logger.info("sendMap===="+common.toJson(sendMap))
    var result = $.getSpringBean("AdapterProtocolService").output("", "loading_plan_interface", sendMap); 
    result= JSON.parse(result);
    //{"success":false,"code":500,"message":"cProjectcode:项目号cProjectcode不能为空 ","data":null}
    //{"success":true,"code":200,"message":"成功","data":null}
    //返回信息更新状态
    if(result.code==200){
      $.queryService.createUpdate("tm_shipment").set("push_wms_flag","1").set("wms_load_reason",null).eq("id", row.id).update();
    }else{
      $.queryService.createUpdate("tm_shipment").set("push_wms_flag","0").set("wms_load_reason",result.message).eq("id", row.id).update();
    }
   // $.queryService.batchUpdate('tm_shipment', shipmentList, "push_wms_flag","wms_load_reason");
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","loading_plan_to_wms","TBU-装车计划下发WMS接口", common.toJson(sendMap), result, "WMS")
  }); 
    
}




//测试接口按钮
actions.loading_plan_interface_test = function($, namespace, request, response) {
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;

  //===循环处理车次信息====
  common.loading_plan_to_wms ($,  rows, "I");
}

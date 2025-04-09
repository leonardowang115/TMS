/**
* TMS签收结果下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS签收结果下发WMS数据
* @param $ signList 签收数组;type是整单签收,明细list
* @auth hss 20250102;提单号>=运单>=出库单>=托盘>=物料
*/
common.sign_result_to_wms = function ($,  signList, syncIdentifier, type, detailData) {
    var sendMap = common.hashMap();
    var wmsList = common.arrayList();
   //===签收信息
   signList.forEach(function(row){ 
        var list = common.arrayList();
        var deteMap = common.hashMap();
          var palletList=common.arrayList();
          if(type=="整单签收"){
            palletList= $.queryService.select("tm_tbu_order_pallet_query").eq("lw_pod_id",row.id).findAll()
          }else{
            palletList= detailData;
          }
          palletList.forEach(function(aux){
            if(aux.line__sign_qty>0){//签收数量必须大于零
                var map=common.hashMap();
                map.put("orderType",aux.pallet_no);//orderType:上游单据号（托盘号）
                map.put("outboundNum",row.pod_no);//出库单号(回单号)
                map.put("cProjectcode",aux.project);//项目编码
                map.put("cFromsupplier",aux.shipper_no);//发出方编码
                map.put("cTosupplier",aux.recipient_no);//接收方编码
                map.put("externlineno",aux.pallet_no);//SRM中托维度的单据号
                map.put("externlineno2",aux.line__line_id);//物料行号
                map.put("sku",common.isNullOrEmptyNew(aux.line__product_code)==true?aux.product_code:aux.line__product_code);//料号
                map.put("shippedQty",common.isNullOrEmptyNew(aux.line__qty)==true?aux.qty:aux.line__qty);//天合发货数量
                map.put("cReceivedqty",aux.line__sign_qty);//客户签收数量
          
               list.add(map)
             }    
           });
        //签收相关维度
        deteMap.put("syncIdentifier", syncIdentifier);//同步标识
        deteMap.put("sourceSystem","TMS");//上游系统名称
        deteMap.put("externorderkey",row.shipment_no);//运单号
        deteMap.put("bolnumber",row.shipment_no);//运单号
        deteMap.put("details",list);
        wmsList.add(deteMap);
     });
      
    sendMap.put("application","TMS");
    sendMap.put("code","TMS_SIGN_RESULT");
    sendMap.put("data",wmsList);
    logger.info("sendMap============"+common.toJson(sendMap));
   
    var result = $.getSpringBean("AdapterProtocolService").output("", "sign_result_to_wms", sendMap); 
    logger.info("result============"+common.toJson(result));

    result= JSON.parse(result);
    if(result.code==200){
      signList.forEach(function(self){ 
        var map=common.hashMap();
        if(self.sign_qty==self.pod_count){
           if(syncIdentifier=="D"){
            map.put("push_wms_flag","0")
           }else{
            map.put("push_wms_flag","1")
           }
            //更新推送标识
            $.queryService.createUpdate("tm_lw_pod").set(map).eq("id",self.id).update();
        }
      })
    }
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","sign_result_to_wms","TBU-签收结果下发WMS接口", common.toJson(sendMap), result, "WMS")
    return result; 
}


//测试接口按钮
actions.sign_result_to_wms_ac = function($, namespace, request, response) {
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var sendList =common.arrayList();
  //===循环处理车次信息====
  rows.forEach(function (row) {   
     //发送wms签收数据
    if(row.data_source!='input'){
        sendList.add(row)
    }
 })
  common.sign_result_to_wms($, sendList, "I", "整单签收", common.arrayList());
  
}

/**
* TMS签收结果下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS签收结果下发WMS数据
* @param $ signList 签收数组；
* @auth hss 20250102
*/
common.sign_result_to_wms = function ($,  signList, syncIdentifier) {
    var wmsList = common.arrayList();
    var deteMap = common.hashMap();
    var sendMap = common.hashMap();
  //===签收信息
  signList.forEach(function(row){ 
            var map = common.hashMap();//传输数据MAP
            //签收相关维度
            map.put("syncIdentifier", syncIdentifier);//同步标识
            map.put("sourceSystem","TMS");//上游系统名称
            map.put("EXTERNORDERKEY",row.shipment_no);//运单号

            map.put("srmNum",row.srm_num);//上游单据号（托盘号）
            map.put("outboundNum",row.out_no);//出库单号
            map.put("cProjectcode",row.project);//项目编码
            map.put("cFromsupplier",row.shipper_no);//发出方编码
            map.put("cTosupplier",row.recipient_no);//接收方编码
            map.put("externlineno","");//SRM中托维度的单据号
            map.put("externlineno2","");//物料行号
            map.put("sku","");//料号
            map.put("shippedQty","");//天合发货数量
            map.put("cReceivedqty","");//客户签收数量
          wmsList.add(map);

    }); 
    deteMap.put("application","TMS");
    deteMap.put("application","TMS");
    deteMap.put("application","TMS");
    
    sendMap.put("application","TMS");
    sendMap.put("code","TMS_SIGN_RESULT");
    sendMap.put("data",wmsList);
    var result = $.getSpringBean("AdapterProtocolService").output("", "sign_result_interface", wmsList); 
    result= JSON.parse(result);
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","sign_result_to_wms","TMS签收结果下发WMS接口", common.toJson(wmsList), result, "WMS")
  
    return result; 
}
